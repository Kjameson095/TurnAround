// Windows desktop smoke test for the built installer.
// Installs release/TurnAround-Setup.exe, seeds a career file in the normal data folder,
// starts the installed app, and checks that:
//   - the installer and Start Menu/Desktop shortcuts work,
//   - the app window is visible and shows the stored pilot name from career.json,
//   - no console window and no web browser open for the app,
//   - the local server stops when the window closes.
// Run on a clean Windows runner (for example GitHub Actions). It refuses to overwrite
// an existing career file on a normal PC.
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CareerStore } from '../server/career-store.mjs';
import { ReceiptAuthority } from '../server/receipts.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const installer = path.join(root, 'release', 'TurnAround-Setup.exe');
const PILOT_NAME = 'Smoke Test Pilot';
const BROWSER_NAMES = ['msedge.exe', 'chrome.exe', 'firefox.exe', 'brave.exe', 'opera.exe', 'iexplore.exe'];
const CONSOLE_NAMES = [
  'cmd.exe',
  'conhost.exe',
  'openconsole.exe',
  'powershell.exe',
  'pwsh.exe',
  'wt.exe',
  'windowsterminal.exe',
];

if (process.platform !== 'win32') {
  console.error('This check runs on Windows only.');
  process.exit(1);
}
if (!fs.existsSync(installer)) {
  console.error('release/TurnAround-Setup.exe is missing. Build it with "npm run build:installer" first.');
  process.exit(1);
}

const localAppData = process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local');
const appData = process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming');
const dataDir = path.join(localAppData, 'TurnAround', 'data');
const careerFile = path.join(dataDir, 'career.json');
const logDir = path.join(appData, 'TurnAround');
const logFile = path.join(logDir, 'main.log');
const installedDir = path.join(localAppData, 'Programs', 'TurnAround');

if (fs.existsSync(careerFile) || fs.existsSync(logFile)) {
  if (process.env.GITHUB_ACTIONS === 'true') {
    fs.rmSync(path.join(localAppData, 'TurnAround'), { recursive: true, force: true });
    fs.rmSync(logDir, { recursive: true, force: true });
    fs.rmSync(installedDir, { recursive: true, force: true });
  } else {
    console.error(
      'An existing TurnAround career or log was found. Run this check on a clean Windows account or CI runner so it does not replace real data.',
    );
    process.exit(1);
  }
}

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitFor(check, timeoutMs, stepMs = 250, label = 'condition') {
  const deadline = Date.now() + timeoutMs;
  let lastError = null;
  while (Date.now() < deadline) {
    try {
      const value = await check();
      if (value) return value;
    } catch (error) {
      lastError = error;
    }
    await delay(stepMs);
  }
  throw new Error(`Timed out waiting for ${label}${lastError ? ` (${lastError.message})` : ''}.`);
}

function runPowerShell(script) {
  const result = spawnSync(
    'powershell.exe',
    ['-NoLogo', '-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', script],
    { encoding: 'utf8', timeout: 60_000 },
  );
  if (result.error) throw result.error;
  if (result.status !== 0) {
    throw new Error(`PowerShell failed: ${(result.stderr || result.stdout || '').trim().slice(0, 500)}`);
  }
  return result.stdout.trim();
}

function parseJsonList(text) {
  const trimmed = String(text || '').trim();
  if (!trimmed) return [];
  const parsed = JSON.parse(trimmed);
  if (Array.isArray(parsed)) return parsed;
  return parsed ? [parsed] : [];
}

function listProcesses() {
  const output = runPowerShell(
    'Get-CimInstance Win32_Process | Select-Object ProcessId,ParentProcessId,Name,CommandLine | ConvertTo-Json -Compress',
  );
  return parseJsonList(output).map((proc) => ({
    pid: Number(proc.ProcessId),
    parentPid: Number(proc.ParentProcessId),
    name: String(proc.Name || '').toLowerCase(),
    commandLine: String(proc.CommandLine || ''),
  }));
}

function descendantsOf(processes, rootPid) {
  const result = [];
  const queue = [rootPid];
  const seen = new Set();
  while (queue.length > 0) {
    const parent = queue.shift();
    for (const proc of processes) {
      if (proc.parentPid !== parent || seen.has(proc.pid)) continue;
      seen.add(proc.pid);
      result.push(proc);
      queue.push(proc.pid);
    }
  }
  return result;
}

function listVisibleWindows() {
  const script = `
Add-Type -TypeDefinition @'
using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using System.Text;
public class TaWinEnum {
  delegate bool EnumProc(IntPtr hWnd, IntPtr lParam);
  [DllImport("user32.dll")] static extern bool EnumWindows(EnumProc cb, IntPtr lParam);
  [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr hWnd);
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] static extern int GetWindowText(IntPtr hWnd, StringBuilder text, int max);
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] static extern int GetClassName(IntPtr hWnd, StringBuilder text, int max);
  [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint pid);
  public static string[] List() {
    var rows = new List<string>();
    EnumWindows((h, l) => {
      if (!IsWindowVisible(h)) return true;
      uint pid;
      GetWindowThreadProcessId(h, out pid);
      var title = new StringBuilder(512);
      GetWindowText(h, title, 512);
      var cls = new StringBuilder(256);
      GetClassName(h, cls, 256);
      rows.Add(pid + "\\t" + cls.ToString() + "\\t" + title.ToString());
      return true;
    }, IntPtr.Zero);
    return rows.ToArray();
  }
}
'@
[TaWinEnum]::List() | ConvertTo-Json -Compress
`;
  return parseJsonList(runPowerShell(script)).map((row) => {
    const [pid, className, ...rest] = String(row).split('\t');
    return { pid: Number(pid), className, title: rest.join('\t') };
  });
}

function browserPids() {
  const output = runPowerShell(
    "$names = @('msedge','chrome','firefox','brave','opera','iexplore'); @(Get-Process -Name $names -ErrorAction SilentlyContinue | Select-Object -ExpandProperty Id) | ConvertTo-Json -Compress",
  );
  return parseJsonList(output).map(Number);
}

function readShortcuts() {
  const output = runPowerShell(`
$ws = New-Object -ComObject WScript.Shell
$desktop = Join-Path ([Environment]::GetFolderPath('Desktop')) 'TurnAround.lnk'
$menu = Join-Path ([Environment]::GetFolderPath('Programs')) 'TurnAround.lnk'
@($desktop, $menu) | ForEach-Object {
  if (Test-Path $_) {
    $shortcut = $ws.CreateShortcut($_)
    [pscustomobject]@{ Path = $_; Target = $shortcut.TargetPath; Icon = $shortcut.IconLocation }
  }
} | ConvertTo-Json -Compress
`);
  return parseJsonList(output);
}

function getFreePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.unref();
    server.once('error', reject);
    server.listen({ port: 0, host: '127.0.0.1', exclusive: true }, () => {
      const address = server.address();
      const port = typeof address === 'object' && address ? address.port : 0;
      server.close(() => resolve(port));
    });
  });
}

function cdpEvaluate(wsUrl, expression) {
  return new Promise((resolve, reject) => {
    const socket = new WebSocket(wsUrl);
    const timer = setTimeout(() => {
      try {
        socket.close();
      } catch {
        // Ignore.
      }
      reject(new Error('DevTools evaluation timed out.'));
    }, 10_000);
    socket.addEventListener('open', () => {
      socket.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { expression, returnByValue: true } }));
    });
    socket.addEventListener('message', (event) => {
      let message;
      try {
        message = JSON.parse(event.data);
      } catch {
        return;
      }
      if (message.id !== 1) return;
      clearTimeout(timer);
      socket.close();
      if (message.error) reject(new Error(message.error.message || 'DevTools evaluation failed.'));
      else if (message.result?.exceptionDetails) {
        reject(new Error(message.result.exceptionDetails.text || 'DevTools evaluation threw.'));
      } else resolve(message.result?.result?.value);
    });
    socket.addEventListener('error', () => {
      clearTimeout(timer);
      reject(new Error('DevTools connection failed.'));
    });
  });
}

function stopProcessTree(pid) {
  if (!pid) return;
  try {
    spawnSync('taskkill', ['/PID', String(pid), '/T', '/F'], {
      stdio: 'ignore',
      windowsHide: true,
      timeout: 10_000,
    });
  } catch {
    // Already gone.
  }
}

console.log('Installing TurnAround-Setup.exe (silent)...');
const browsersBeforeInstall = new Set(browserPids());
const install = spawnSync(installer, ['/S'], { timeout: 180_000, encoding: 'utf8' });
assert.equal(install.status, 0, `The installer exited with ${install.status}: ${(install.stderr || install.stdout || '').trim()}`);

const shortcuts = await waitFor(
  () => {
    const found = readShortcuts();
    return found.length >= 2 ? found : null;
  },
  60_000,
  500,
  'Desktop and Start Menu shortcuts',
);
for (const shortcut of shortcuts) {
  assert.ok(shortcut.Target && fs.existsSync(shortcut.Target), `Shortcut target is missing: ${shortcut.Path} -> ${shortcut.Target}`);
}
const installedExe = shortcuts.find((shortcut) => /\.exe$/i.test(shortcut.Target))?.Target;
assert.ok(installedExe, 'No installed TurnAround.exe target was found in the shortcuts.');
console.log(`Installed app: ${installedExe}`);

// Seed a valid career in the normal Windows data folder the app reads.
const receipts = new ReceiptAuthority({ dataDir });
const store = new CareerStore({ dataDir, receipts });
const now = new Date().toISOString();
const career = {
  version: 1,
  pilot: {
    name: PILOT_NAME,
    focus: 'passenger',
    path: 'cadet',
    employerId: null,
    baseIata: '',
    rankIndex: 0,
    hours: 0,
    flights: 0,
    priorHours: 0,
    priorFlights: 0,
    balance: 42000,
    xp: 0,
    ratingIds: [],
    landingSum: 0,
    landingCount: 0,
    createdAt: now,
    hiredAt: null,
    preferredRegions: [],
    applications: [],
  },
  log: [],
  ledger: [{ id: 'led_smoke', timestamp: now, type: 'opening', description: 'Cadet training fund', amount: 42000 }],
  activeFlight: null,
};
store.write(career);
assert.ok(fs.existsSync(careerFile), 'The seeded career file was not written.');
console.log(`Seeded career for ${PILOT_NAME} in ${dataDir}`);

const debugPort = await getFreePort();
const browsersBeforeLaunch = new Set(browserPids());
let child = null;
let appUrl = null;
let appPid = null;

try {
  console.log('Starting the installed app...');
  child = spawn(installedExe, [`--remote-debugging-port=${debugPort}`, '--remote-allow-origins=*'], {
    stdio: 'ignore',
    windowsHide: false,
  });
  appPid = child.pid;
  child.on('exit', (code, signal) => {
    if (code !== null || signal) console.log(`App process exited during check: ${code ?? signal}`);
  });

  appUrl = await waitFor(
    () => {
      try {
        const text = fs.readFileSync(logFile, 'utf8');
        const matches = [...text.matchAll(/started at (http:\/\/127\.0\.0\.1:\d+)/g)];
        return matches.length ? matches[matches.length - 1][1] : null;
      } catch {
        return null;
      }
    },
    30_000,
    250,
    'the app start log',
  );
  console.log(`App server URL: ${appUrl}`);

  const health = await waitFor(
    async () => {
      const response = await fetch(`${appUrl}/api/health`, { signal: AbortSignal.timeout(1000) });
      if (!response.ok) return null;
      const data = await response.json();
      return data.ok === true && data.service === 'TurnAround' ? data : null;
    },
    15_000,
    250,
    'the app health response',
  );
  assert.equal(health.mode, 'production', 'The installed app should run in production mode.');

  const careerResponse = await fetch(`${appUrl}/api/career`, { signal: AbortSignal.timeout(3000) });
  assert.equal(careerResponse.status, 200, 'The app did not return the stored career file.');
  const careerData = await careerResponse.json();
  assert.equal(careerData?.career?.pilot?.name, PILOT_NAME, 'The career API did not return the stored pilot.');

  const target = await waitFor(
    async () => {
      try {
        const response = await fetch(`http://127.0.0.1:${debugPort}/json/list`, { signal: AbortSignal.timeout(1000) });
        if (!response.ok) return null;
        const targets = await response.json();
        return targets.find((item) => item.type === 'page' && String(item.url).startsWith(appUrl)) || null;
      } catch {
        return null;
      }
    },
    30_000,
    300,
    'the app window page',
  );

  const bodyText = await waitFor(
    async () => {
      const text = await cdpEvaluate(target.webSocketDebuggerUrl, 'document.body.innerText');
      return typeof text === 'string' && text.includes(PILOT_NAME) ? text : null;
    },
    20_000,
    400,
    'the stored pilot name in the app window',
  );
  const pageTitle = await cdpEvaluate(target.webSocketDebuggerUrl, 'document.title');
  assert.match(String(pageTitle), /TurnAround/i, `Unexpected app window title: ${pageTitle}`);
  assert.ok(bodyText.length > 0, 'The app window body is empty.');
  console.log(`App window loaded with title "${pageTitle}" and pilot "${PILOT_NAME}".`);

  // Give the browser process check a moment to catch anything started late.
  await delay(1000);

  const processes = listProcesses();
  const appTree = [processes.find((proc) => proc.pid === appPid) || { pid: appPid, name: 'turnaround.exe', parentPid: 0 }, ...descendantsOf(processes, appPid)];
  const appPids = new Set(appTree.map((proc) => proc.pid));
  const treeNames = appTree.map((proc) => proc.name);
  assert.ok(
    appTree.some((proc) => proc.name === 'turnaround.exe' && proc.commandLine.includes('server.mjs')),
    'The local server was not running as a hidden child of the app.',
  );
  for (const proc of appTree) {
    assert.ok(!BROWSER_NAMES.includes(proc.name), `A web browser process was started by the app: ${proc.name}`);
    assert.ok(!CONSOLE_NAMES.includes(proc.name), `A console process was started by the app: ${proc.name}`);
  }

  const browsersAfter = browserPids();
  const newBrowsers = browsersAfter.filter((pid) => !browsersBeforeLaunch.has(pid) && !browsersBeforeInstall.has(pid));
  assert.deepEqual(newBrowsers, [], `A web browser opened during install or app start (PIDs: ${newBrowsers.join(', ')}).`);

  const windows = listVisibleWindows();
  const appWindows = windows.filter((item) => appPids.has(item.pid));
  assert.ok(appWindows.length > 0, 'The app has no visible top-level window.');
  assert.ok(
    appWindows.some((item) => /TurnAround/i.test(item.title)),
    `No visible TurnAround window was found (windows: ${JSON.stringify(appWindows)}).`,
  );
  for (const item of appWindows) {
    assert.ok(
      !/^ConsoleWindowClass$|^CASCADIA_HOSTING_WINDOW_CLASS$/i.test(item.className),
      `A console window is visible for the app (${item.className} "${item.title}").`,
    );
    assert.ok(
      !/command prompt|cmd\.exe|powershell/i.test(item.title),
      `A console window title is visible for the app ("${item.title}").`,
    );
  }
  console.log(`Visible app windows: ${appWindows.map((item) => `"${item.title}"`).join(', ')}`);

  // Close the app window and confirm the hidden server stops with it.
  console.log('Closing the app window...');
  runPowerShell(`$p = Get-Process -Id ${appPid} -ErrorAction SilentlyContinue; if ($p) { [void]$p.CloseMainWindow() }`);
  await waitFor(
    () => {
      const remaining = listProcesses().filter((proc) => proc.pid === appPid);
      return remaining.length === 0;
    },
    20_000,
    300,
    'the app to close',
  );
  await waitFor(
    async () => {
      try {
        await fetch(`${appUrl}/api/health`, { signal: AbortSignal.timeout(500) });
        return false;
      } catch {
        return true;
      }
    },
    10_000,
    300,
    'the local server to stop after closing the window',
  );
  console.log('Desktop check passed: no console window, no browser, and the career loaded in the app window.');
} finally {
  if (child && child.exitCode === null) stopProcessTree(appPid);
  stopProcessTree(appPid);
}
