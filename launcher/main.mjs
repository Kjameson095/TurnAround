// TurnAround launcher and auto-updater.
//
// One executable has two roles:
//   1. Launcher: installs releases from GitHub, installs itself locally with Desktop and
//      Start Menu shortcuts, starts the local server and applies updates.
//   2. Server: when started by the launcher with TURNAROUND_SERVER_MODE=1, it imports the
//      installed app's server.mjs using the same bundled Node runtime.
//
// This file is bundled to CommonJS by scripts/build-launcher.mjs and embedded in the
// executable with Node's single executable application support.

import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import net from 'node:net';
import crypto from 'node:crypto';
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { Readable, Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { pathToFileURL } from 'node:url';
import AdmZip from 'adm-zip';
import { isSea } from 'node:sea';
import { LAUNCHER_VERSION } from './version.mjs';

const DEFAULT_REPO = 'Kjameson095/TurnAround';
const DEFAULT_UPDATE_INTERVAL_MS = 10 * 60 * 1000;
const START_TIMEOUT_MS = 30_000;
const HEALTH_TIMEOUT_MS = 1_200;

const IS_WINDOWS = process.platform === 'win32';
const ASSET_NAME = IS_WINDOWS
  ? 'TurnAround-win-x64.zip'
  : `TurnAround-${process.platform}-${process.arch}.zip`;
const CHECKSUM_ASSET = 'SHA256SUMS.txt';
const LAUNCHER_MANIFEST_ASSET = 'launcher.json';

function launcherAssetName() {
  if (IS_WINDOWS) return 'TurnAround.exe';
  return `TurnAround-${process.platform}-${process.arch}`;
}

// ───────────────────────────── Small helpers ─────────────────────────────

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isAlive(pid) {
  const numeric = Number(pid);
  if (!Number.isInteger(numeric) || numeric <= 0) return false;
  try {
    process.kill(numeric, 0);
    return true;
  } catch (error) {
    return error?.code === 'EPERM';
  }
}

function readJson(file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return null;
  }
}

function writeJson(file, value) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const temp = `${file}.tmp-${process.pid}`;
  fs.writeFileSync(temp, JSON.stringify(value, null, 2));
  try {
    fs.renameSync(temp, file);
  } catch {
    fs.rmSync(file, { force: true });
    fs.renameSync(temp, file);
  }
}

function formatBytes(bytes) {
  const numeric = Number(bytes);
  if (!Number.isFinite(numeric) || numeric <= 0) return '';
  if (numeric < 1024) return `${numeric} B`;
  if (numeric < 1024 * 1024) return `${(numeric / 1024).toFixed(0)} KB`;
  return `${(numeric / (1024 * 1024)).toFixed(1)} MB`;
}

function formatInterval(ms) {
  if (ms >= 60_000) {
    const minutes = Math.round(ms / 60_000);
    return `${minutes} minute${minutes === 1 ? '' : 's'}`;
  }
  const seconds = Math.max(1, Math.round(ms / 1000));
  return `${seconds} second${seconds === 1 ? '' : 's'}`;
}

function safeTagName(tag) {
  const cleaned = String(tag).trim().replace(/[^A-Za-z0-9._-]+/g, '_').replace(/^[._-]+/, '').slice(0, 64);
  return cleaned || 'release';
}

async function waitFor(check, timeoutMs, stepMs = 200) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (await check()) return true;
    await delay(stepMs);
  }
  return Boolean(await check());
}

function defaultHome() {
  if (IS_WINDOWS) {
    const base = process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local');
    return path.join(base, 'TurnAround');
  }
  if (process.platform === 'darwin') {
    return path.join(os.homedir(), 'Library', 'Application Support', 'TurnAround');
  }
  const base = process.env.XDG_DATA_HOME || path.join(os.homedir(), '.local', 'share');
  return path.join(base, 'TurnAround');
}

function createConfig() {
  const env = process.env;
  const repo = (env.TURNAROUND_REPO || DEFAULT_REPO).trim() || DEFAULT_REPO;
  const customApi = typeof env.TURNAROUND_API_URL === 'string' && env.TURNAROUND_API_URL.trim() !== '';
  const updateInterval = Number(env.TURNAROUND_UPDATE_INTERVAL_MS);
  const preferredPort = env.TURNAROUND_PORT !== undefined && env.TURNAROUND_PORT !== ''
    ? Number(env.TURNAROUND_PORT)
    : 3000;
  return {
    repo,
    apiUrl: customApi ? env.TURNAROUND_API_URL.trim() : `https://api.github.com/repos/${repo}/releases/latest`,
    customApi,
    token: (env.TURNAROUND_GITHUB_TOKEN || '').trim(),
    assetName: ASSET_NAME,
    home: path.resolve(env.TURNAROUND_HOME || defaultHome()),
    preferredPort: Number.isInteger(preferredPort) && preferredPort >= 0 && preferredPort <= 65535 ? preferredPort : 3000,
    updateIntervalMs: Number.isFinite(updateInterval) && updateInterval > 0
      ? Math.max(250, updateInterval)
      : DEFAULT_UPDATE_INTERVAL_MS,
    noBrowser: env.TURNAROUND_NO_BROWSER === '1',
    noShortcut: env.TURNAROUND_NO_SHORTCUT === '1',
    noPause: env.TURNAROUND_NO_PAUSE === '1' || !process.stdin.isTTY,
    startedAt: new Date().toISOString(),
  };
}

function createLogger(home) {
  const logFile = path.join(home, 'launcher.log');
  try {
    const stat = fs.statSync(logFile);
    if (stat.size > 2 * 1024 * 1024) {
      fs.rmSync(`${logFile}.1`, { force: true });
      fs.renameSync(logFile, `${logFile}.1`);
    }
  } catch {
    // No log file yet.
  }
  const append = (level, message) => {
    try {
      fs.appendFileSync(logFile, `${new Date().toISOString()} ${level} ${message}\n`);
    } catch {
      // Logging must never stop the launcher.
    }
  };
  return {
    info(message) {
      console.log(`[TurnAround] ${message}`);
      append('INFO', message);
    },
    warn(message) {
      console.log(`[TurnAround] ${message}`);
      append('WARN', message);
    },
    error(message) {
      console.error(`[TurnAround] ${message}`);
      append('ERROR', message);
    },
    fileOnly(line) {
      append('INFO', line);
    },
  };
}

// ───────────────────────────── Server role ─────────────────────────────

async function runServerRole() {
  const appDir = process.env.TURNAROUND_APP_DIR;
  if (!appDir) {
    console.error('TurnAround server mode needs TURNAROUND_APP_DIR.');
    process.exit(2);
  }
  try {
    process.chdir(appDir);
    await import(pathToFileURL(path.join(appDir, 'server.mjs')).href);
  } catch (error) {
    console.error(error?.stack || error?.message || String(error));
    process.exit(1);
  }
}

// ───────────────────────────── Context and lock files ─────────────────────────────

function createContext(cfg, logger) {
  const ctx = {
    cfg,
    logger,
    current: null,
    appDir: null,
    port: null,
    server: null,
    lockOwned: false,
    stopping: false,
    exitCode: 0,
    instanceId: crypto.randomBytes(8).toString('hex'),
    failedAssets: new Set(),
    failedLauncherVersions: new Set(),
    selfUpdatedTo: null,
    updateTask: null,
    recentServerLog: [],
    resolveDone: null,
    donePromise: null,
  };
  ctx.donePromise = new Promise((resolve) => {
    ctx.resolveDone = resolve;
  });
  ctx.paths = {
    versionsDir: path.join(cfg.home, 'versions'),
    downloadsDir: path.join(cfg.home, 'downloads'),
    stateFile: path.join(cfg.home, 'state.json'),
    lockFile: path.join(cfg.home, 'launcher.lock'),
    runtimeFile: path.join(cfg.home, 'runtime.json'),
  };
  return ctx;
}

function readLock(ctx) {
  const info = readJson(ctx.paths.lockFile);
  if (!info || !Number.isInteger(Number(info.pid))) return null;
  return {
    pid: Number(info.pid),
    port: Number.isInteger(Number(info.port)) && Number(info.port) > 0 ? Number(info.port) : null,
    instanceId: typeof info.instanceId === 'string' ? info.instanceId : null,
    startedAt: typeof info.startedAt === 'string' ? info.startedAt : null,
    updatedAt: typeof info.updatedAt === 'string' ? info.updatedAt : null,
  };
}

function writeLock(ctx) {
  if (!ctx.lockOwned) return;
  writeJson(ctx.paths.lockFile, {
    pid: process.pid,
    port: ctx.port || null,
    instanceId: ctx.instanceId,
    startedAt: ctx.cfg.startedAt,
    updatedAt: new Date().toISOString(),
  });
}

/** Health data belongs to the launcher named in the lock or runtime file. */
function healthMatchesInstance(info, health) {
  if (!health) return false;
  if (!info.instanceId) return true;
  return health.instanceId === info.instanceId;
}

async function isLockActive(ctx, info) {
  if (!info || info.pid === process.pid) return false;
  if (!isAlive(info.pid)) return false;
  if (info.port) {
    const health = await fetchHealth(info.port, 1000);
    if (healthMatchesInstance(info, health)) return true;
  }
  // A live PID with an old lock (or old runtime) that does not answer on its port may be
  // a reused PID after a crash. Treat it as stale instead of blocking or killing it.
  const stamp = Date.parse(info.updatedAt || info.startedAt || '');
  if (Number.isFinite(stamp) && Date.now() - stamp > 5 * 60_000) return false;
  return true;
}

async function acquireLock(ctx) {
  for (let attempt = 0; attempt < 4; attempt += 1) {
    try {
      const fd = fs.openSync(ctx.paths.lockFile, 'wx');
      const now = new Date().toISOString();
      try {
        fs.writeFileSync(
          fd,
          JSON.stringify({
            pid: process.pid,
            port: null,
            instanceId: ctx.instanceId,
            startedAt: ctx.cfg.startedAt,
            updatedAt: now,
          }),
        );
      } finally {
        fs.closeSync(fd);
      }
      ctx.lockOwned = true;
      return true;
    } catch (error) {
      if (error?.code !== 'EEXIST') throw error;
      let info = readLock(ctx);
      if (!info) {
        // Another launcher may be writing the file right now; give it a moment.
        await delay(120);
        info = readLock(ctx);
      }
      if (info && (await isLockActive(ctx, info))) return false;
      if (!info) {
        try {
          if (Date.now() - fs.statSync(ctx.paths.lockFile).mtimeMs < 5000) continue;
        } catch {
          continue;
        }
      }
      try {
        fs.rmSync(ctx.paths.lockFile, { force: true });
      } catch {
        // Try again.
      }
    }
  }
  const info = readLock(ctx);
  return !(info && (await isLockActive(ctx, info)));
}

function releaseLock(ctx) {
  if (!ctx.lockOwned) return;
  try {
    const info = readLock(ctx);
    if (!info || info.pid === process.pid) fs.rmSync(ctx.paths.lockFile, { force: true });
  } catch {
    // Ignore.
  }
  ctx.lockOwned = false;
}

function writeRuntime(ctx, child) {
  try {
    writeJson(ctx.paths.runtimeFile, {
      serverPid: child.pid,
      port: ctx.port,
      instanceId: ctx.instanceId,
      tag: ctx.current?.tag || null,
      startedAt: new Date().toISOString(),
    });
  } catch {
    // Not critical.
  }
}

function removeRuntime(ctx) {
  try {
    fs.rmSync(ctx.paths.runtimeFile, { force: true });
  } catch {
    // Ignore.
  }
}

// ───────────────────────────── Network helpers ─────────────────────────────

async function fetchHealth(port, timeoutMs = HEALTH_TIMEOUT_MS) {
  try {
    const response = await fetch(`http://127.0.0.1:${Number(port)}/api/health`, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!response.ok) return null;
    const data = await response.json();
    if (!data || data.ok !== true || data.service !== 'TurnAround') return null;
    return data;
  } catch {
    return null;
  }
}

function canBind(port) {
  return new Promise((resolve) => {
    const server = net.createServer();
    server.unref();
    server.once('error', () => resolve(false));
    server.listen({ port, host: '127.0.0.1', exclusive: true }, () => {
      server.close(() => resolve(true));
    });
  });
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

async function choosePort(ctx) {
  const preferred = ctx.cfg.preferredPort;
  if (preferred === 0) return getFreePort();
  if (await canBind(preferred)) return preferred;
  for (let port = preferred + 1; port <= Math.min(preferred + 30, 65535); port += 1) {
    if (await canBind(port)) {
      ctx.logger.warn(
        `Port ${preferred} is in use by another app. Using port ${port} instead. ` +
          `Your career is saved for the address you open, so free port ${preferred} to use your earlier save.`,
      );
      return port;
    }
  }
  const fallback = await getFreePort();
  ctx.logger.warn(`Port ${preferred} is in use by another app. Using port ${fallback} instead.`);
  return fallback;
}

function appUrl(ctx) {
  return `http://localhost:${ctx.port}`;
}

function findEdge() {
  const localAppData = process.env.LOCALAPPDATA || '';
  const candidates = [
    process.env['ProgramFiles(x86)'] && path.join(process.env['ProgramFiles(x86)'], 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
    process.env.ProgramFiles && path.join(process.env.ProgramFiles, 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
    localAppData && path.join(localAppData, 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
  ].filter(Boolean);
  return candidates.find((candidate) => {
    try {
      return fs.existsSync(candidate);
    } catch {
      return false;
    }
  }) || null;
}

function openBrowser(ctx, url) {
  if (ctx.cfg.noBrowser) return;
  const warn = () => ctx.logger.warn(`Could not open the TurnAround window automatically. Open ${url} yourself.`);
  if (IS_WINDOWS) {
    // Prefer an Edge app window: no tabs or address bar, so TurnAround runs like a desktop app.
    const edge = findEdge();
    if (edge) {
      try {
        const child = spawn(edge, [`--app=${url}`, '--no-first-run', '--no-default-browser-check', '--window-size=1280,900'], {
          detached: true,
          stdio: 'ignore',
          windowsHide: false,
        });
        child.on('error', () => {
          try {
            const fallback = spawn('cmd.exe', ['/d', '/c', 'start', '', url], { detached: true, stdio: 'ignore', windowsHide: true });
            fallback.on('error', warn);
            fallback.unref();
          } catch {
            warn();
          }
        });
        child.unref();
        return;
      } catch {
        // Fall back to the default browser below.
      }
    }
  }
  let command;
  let args;
  if (IS_WINDOWS) {
    command = 'cmd.exe';
    args = ['/d', '/c', 'start', '', url];
  } else if (process.platform === 'darwin') {
    command = 'open';
    args = [url];
  } else {
    command = 'xdg-open';
    args = [url];
  }
  try {
    const child = spawn(command, args, { detached: true, stdio: 'ignore', windowsHide: true });
    child.on('error', warn);
    child.unref();
  } catch {
    warn();
  }
}

// ───────────────────────────── Local install and shortcuts ─────────────────────────────

function quoteWindowsArg(value) {
  return `"${String(value).replace(/"/g, '\\"')}"`;
}

function quoteDesktopArg(value) {
  return `"${String(value).replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/`/g, '\\`').replace(/\$/g, '\\$')}"`;
}

/** Copy the launcher executable into the local install folder so shortcuts keep working. */
function ensureLocalLauncher(ctx) {
  if (!isSea()) {
    return { target: process.execPath, args: [path.resolve(process.argv[1])], installed: false };
  }
  const target = path.join(ctx.cfg.home, IS_WINDOWS ? 'TurnAround.exe' : 'TurnAround');
  const source = process.execPath;
  if (path.resolve(source) === path.resolve(target)) {
    return { target, args: [], installed: false };
  }
  try {
    fs.mkdirSync(ctx.cfg.home, { recursive: true });
    const temp = `${target}.installing-${process.pid}`;
    fs.copyFileSync(source, temp);
    if (!IS_WINDOWS) fs.chmodSync(temp, 0o755);
    try {
      fs.renameSync(temp, target);
    } catch {
      fs.rmSync(target, { force: true });
      fs.renameSync(temp, target);
    }
    return { target, args: [], installed: true };
  } catch (error) {
    ctx.logger.warn(`Could not copy the launcher to ${target}: ${error?.message || 'unknown error'}`);
    return { target: source, args: [], installed: false };
  }
}

function createWindowsShortcuts(ctx, launcher) {
  const script = [
    "$ErrorActionPreference = 'Stop'",
    "$desktop = if ($env:TA_DESKTOP_DIR) { $env:TA_DESKTOP_DIR } else { [Environment]::GetFolderPath('Desktop') }",
    "$programs = if ($env:TA_START_MENU_DIR) { $env:TA_START_MENU_DIR } else { [Environment]::GetFolderPath('Programs') }",
    'New-Item -ItemType Directory -Force -Path $desktop, $programs | Out-Null',
    '$ws = New-Object -ComObject WScript.Shell',
    'function Save-TurnAroundShortcut($file) {',
    '  $s = $ws.CreateShortcut($file)',
    '  $s.TargetPath = $env:TA_LAUNCHER_TARGET',
    '  $s.Arguments = $env:TA_LAUNCHER_ARGS',
    '  $s.WorkingDirectory = $env:TA_LAUNCHER_WORKDIR',
    '  $s.IconLocation = $env:TA_LAUNCHER_ICON + ",0"',
    "  $s.Description = 'TurnAround - Airline Career Companion'",
    '  $s.Save()',
    '}',
    "Save-TurnAroundShortcut (Join-Path $desktop 'TurnAround.lnk')",
    "Save-TurnAroundShortcut (Join-Path $programs 'TurnAround.lnk')",
    "Write-Output (Join-Path $desktop 'TurnAround.lnk')",
    "Write-Output (Join-Path $programs 'TurnAround.lnk')",
  ].join('\r\n');
  const env = {
    ...process.env,
    TA_LAUNCHER_TARGET: launcher.target,
    TA_LAUNCHER_ARGS: launcher.args.map(quoteWindowsArg).join(' '),
    TA_LAUNCHER_WORKDIR: ctx.cfg.home,
    TA_LAUNCHER_ICON: launcher.target,
  };
  delete env.TA_DESKTOP_DIR;
  delete env.TA_START_MENU_DIR;
  if (process.env.TURNAROUND_DESKTOP_DIR) env.TA_DESKTOP_DIR = process.env.TURNAROUND_DESKTOP_DIR;
  if (process.env.TURNAROUND_START_MENU_DIR) env.TA_START_MENU_DIR = process.env.TURNAROUND_START_MENU_DIR;
  const result = spawnSync(
    'powershell.exe',
    ['-NoLogo', '-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', script],
    { env, encoding: 'utf8', windowsHide: true, timeout: 20_000 },
  );
  if (result.error) throw result.error;
  if (result.status !== 0) {
    throw new Error((result.stderr || result.stdout || 'PowerShell could not create the shortcuts.').trim());
  }
  return result.stdout
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
}

function localLinuxIcon(ctx) {
  const source = ctx.appDir ? path.join(ctx.appDir, 'dist', 'logo.svg') : '';
  if (!source || !fs.existsSync(source)) return '';
  try {
    // Keep the icon outside version folders so updates and pruning cannot remove it.
    const target = path.join(ctx.cfg.home, 'turnaround.svg');
    fs.mkdirSync(ctx.cfg.home, { recursive: true });
    fs.copyFileSync(source, target);
    return target;
  } catch (error) {
    ctx.logger.warn(`Could not copy the TurnAround icon: ${error?.message || 'unknown error'}`);
    return '';
  }
}

function createLinuxShortcuts(ctx, launcher) {
  const homeDir = os.homedir();
  const dataHome = process.env.XDG_DATA_HOME || path.join(homeDir, '.local', 'share');
  const appsDir = process.env.TURNAROUND_APPS_DIR || path.join(dataHome, 'applications');
  const desktopOverride = process.env.TURNAROUND_DESKTOP_DIR;
  const desktopDir = desktopOverride || path.join(homeDir, 'Desktop');
  const icon = localLinuxIcon(ctx) || 'applications-games';
  const exec = [launcher.target, ...launcher.args].map(quoteDesktopArg).join(' ');
  const entry = [
    '[Desktop Entry]',
    'Type=Application',
    'Version=1.0',
    'Name=TurnAround',
    'Comment=Airline career companion for Microsoft Flight Simulator',
    `Exec=${exec}`,
    `Icon=${icon}`,
    'Terminal=false',
    'Categories=Game;Simulation;',
    'StartupNotify=true',
    '',
  ].join('\n');
  const created = [];
  fs.mkdirSync(appsDir, { recursive: true });
  const appFile = path.join(appsDir, 'turnaround.desktop');
  fs.writeFileSync(appFile, entry, { mode: 0o644 });
  fs.chmodSync(appFile, 0o644);
  created.push(appFile);
  if (desktopOverride || fs.existsSync(desktopDir)) {
    fs.mkdirSync(desktopDir, { recursive: true });
    const desktopFile = path.join(desktopDir, 'TurnAround.desktop');
    fs.writeFileSync(desktopFile, entry, { mode: 0o755 });
    fs.chmodSync(desktopFile, 0o755);
    created.push(desktopFile);
  }
  return created;
}

/** Install the launcher locally once and add Desktop and app menu shortcuts. */
function installLocalShortcuts(ctx, { force = false } = {}) {
  const markerFile = path.join(ctx.cfg.home, 'shortcuts.json');
  if (!force && ctx.cfg.noShortcut) return null;
  if (!force && fs.existsSync(markerFile)) return null;
  if (!IS_WINDOWS && process.platform !== 'linux') {
    ctx.logger.warn('Desktop shortcuts are supported on Windows and Linux only.');
    return null;
  }
  const launcher = ensureLocalLauncher(ctx);
  const shortcuts = IS_WINDOWS ? createWindowsShortcuts(ctx, launcher) : createLinuxShortcuts(ctx, launcher);
  if (launcher.installed) ctx.logger.info(`Installed TurnAround launcher at ${launcher.target}`);
  ctx.logger.info(`Local install shortcuts: ${shortcuts.join(', ')}`);
  writeJson(markerFile, { installedAt: new Date().toISOString(), launcher: launcher.target, shortcuts });
  return { launcher, shortcuts };
}

// ───────────────────────────── GitHub releases ─────────────────────────────

function githubHeaders(ctx) {
  const headers = {
    Accept: 'application/vnd.github+json',
    'User-Agent': `TurnAround-Launcher/${LAUNCHER_VERSION}`,
    'X-GitHub-Api-Version': '2022-11-28',
  };
  if (ctx.cfg.token) headers.Authorization = `Bearer ${ctx.cfg.token}`;
  return headers;
}

async function fetchLatestRelease(ctx) {
  let response;
  try {
    response = await fetch(ctx.cfg.apiUrl, {
      headers: githubHeaders(ctx),
      signal: AbortSignal.timeout(15_000),
    });
  } catch {
    throw new Error('Could not reach GitHub. Check your internet connection and try again.');
  }
  if (response.status === 404) {
    if (ctx.cfg.customApi) throw new Error(`No release list was found at ${ctx.cfg.apiUrl}.`);
    throw new Error(
      `No published release exists for ${ctx.cfg.repo} yet. If the repository is private, set TURNAROUND_GITHUB_TOKEN. ` +
        'Otherwise push to main and wait for the Release workflow to finish.',
    );
  }
  if (response.status === 403 || response.status === 429) {
    const remaining = response.headers.get('x-ratelimit-remaining');
    if (response.status === 429 || remaining === '0') {
      throw new Error('GitHub API rate limit reached. TurnAround will try again later.');
    }
    throw new Error(`GitHub returned HTTP ${response.status}. TurnAround will try again later.`);
  }
  if (!response.ok) throw new Error(`GitHub returned HTTP ${response.status} while checking for updates.`);
  let release;
  try {
    release = await response.json();
  } catch {
    throw new Error('GitHub returned an unreadable release response.');
  }
  if (!release || typeof release !== 'object' || typeof release.tag_name !== 'string' || !release.tag_name.trim()) {
    throw new Error('GitHub returned a release with no version tag.');
  }
  if (release.draft) throw new Error('The latest GitHub release is still a draft.');
  return release;
}

function releaseAssets(release) {
  return Array.isArray(release?.assets) ? release.assets : [];
}

function findAsset(release, name) {
  return (
    releaseAssets(release).find(
      (asset) => asset && asset.name === name && (!asset.state || asset.state === 'uploaded'),
    ) || null
  );
}

function requirePayloadAsset(ctx, release) {
  const asset = findAsset(release, ctx.cfg.assetName);
  if (!asset) {
    throw new Error(
      `Release ${release.tag_name} does not include ${ctx.cfg.assetName}. Wait for the release to finish, then try again.`,
    );
  }
  return asset;
}

function needsUpdate(state, release, asset) {
  if (!state) return true;
  if (String(state.releaseId ?? '') !== String(release.id ?? '')) return true;
  if (String(state.tag ?? '') !== String(release.tag_name)) return true;
  if (String(state.assetId ?? '') !== String(asset.id ?? '')) return true;
  const digest = typeof asset.digest === 'string' ? asset.digest.toLowerCase() : '';
  if (digest && state.assetDigest && digest !== String(state.assetDigest).toLowerCase()) return true;
  return false;
}

function assetRequest(ctx, asset) {
  const useApi = Boolean(ctx.cfg.token) && typeof asset.url === 'string' && asset.url !== '';
  const url = useApi ? asset.url : asset.browser_download_url;
  if (typeof url !== 'string' || !/^https?:\/\//i.test(url)) {
    throw new Error(`Release asset ${asset.name || 'unknown'} has no download URL.`);
  }
  const headers = {
    'User-Agent': `TurnAround-Launcher/${LAUNCHER_VERSION}`,
    Accept: useApi ? 'application/octet-stream' : '*/*',
  };
  if (useApi) headers.Authorization = `Bearer ${ctx.cfg.token}`;
  return { url, headers };
}

async function downloadAsset(ctx, asset, destPath) {
  const request = assetRequest(ctx, asset);
  let response;
  try {
    response = await fetch(request.url, {
      headers: request.headers,
      redirect: 'follow',
      signal: AbortSignal.timeout(180_000),
    });
  } catch {
    throw new Error('The download did not start. Check your internet connection and try again.');
  }
  if (!response.ok || !response.body) {
    throw new Error(`GitHub returned HTTP ${response.status} while downloading ${asset.name}.`);
  }
  const hash = crypto.createHash('sha256');
  let bytes = 0;
  const meter = new Transform({
    transform(chunk, _encoding, callback) {
      hash.update(chunk);
      bytes += chunk.length;
      callback(null, chunk);
    },
  });
  try {
    await pipeline(Readable.fromWeb(response.body), meter, fs.createWriteStream(destPath));
  } catch (error) {
    fs.rmSync(destPath, { force: true });
    throw new Error(`The download was interrupted (${error?.message || 'network error'}).`);
  }
  return { bytes, sha256: hash.digest('hex') };
}

async function downloadSmallText(ctx, asset) {
  const request = assetRequest(ctx, asset);
  let response;
  try {
    response = await fetch(request.url, {
      headers: request.headers,
      redirect: 'follow',
      signal: AbortSignal.timeout(15_000),
    });
  } catch {
    throw new Error(`Could not download ${asset.name} from GitHub.`);
  }
  if (!response.ok) throw new Error(`GitHub returned HTTP ${response.status} for ${asset.name}.`);
  const text = await response.text();
  return text.slice(0, 64 * 1024);
}

async function resolveExpectedChecksum(ctx, release, asset) {
  const digest = typeof asset.digest === 'string' ? asset.digest.trim().toLowerCase() : '';
  if (/^sha256:[0-9a-f]{64}$/.test(digest)) {
    return { sha256: digest.slice('sha256:'.length), source: 'GitHub asset digest' };
  }
  const sumsAsset = findAsset(release, CHECKSUM_ASSET);
  if (sumsAsset) {
    const text = await downloadSmallText(ctx, sumsAsset);
    for (const line of text.split(/\r?\n/)) {
      const match = /^([0-9a-f]{64})\s+\*?(.+?)\s*$/i.exec(line.trim());
      if (match && match[2] === asset.name) {
        return { sha256: match[1].toLowerCase(), source: CHECKSUM_ASSET };
      }
    }
  }
  throw new Error(`Release ${release.tag_name} has no SHA-256 checksum for ${asset.name}. The update was not installed.`);
}

// ───────────────────────────── Launcher self-update ─────────────────────────────

function parseVersion(value) {
  const match = /^v?(\d+)\.(\d+)\.(\d+)/.exec(String(value || '').trim());
  return match ? [Number(match[1]), Number(match[2]), Number(match[3])] : null;
}

function isNewerVersion(remote, current) {
  const a = parseVersion(remote);
  const b = parseVersion(current);
  if (!a || !b) return false;
  for (let index = 0; index < 3; index += 1) {
    if (a[index] !== b[index]) return a[index] > b[index];
  }
  return false;
}

async function fetchLauncherManifest(ctx, release) {
  const asset = findAsset(release, LAUNCHER_MANIFEST_ASSET);
  if (!asset) return null;
  const text = await downloadSmallText(ctx, asset);
  let manifest;
  try {
    manifest = JSON.parse(text);
  } catch {
    throw new Error('the launcher manifest is not valid JSON');
  }
  if (!manifest || typeof manifest.launcherVersion !== 'string' || !parseVersion(manifest.launcherVersion)) {
    throw new Error('the launcher manifest has no valid version');
  }
  const platformKey = `${process.platform}-${process.arch}`;
  const assetName =
    (manifest.assets && typeof manifest.assets[platformKey] === 'string' && manifest.assets[platformKey]) ||
    launcherAssetName();
  return { version: manifest.launcherVersion.trim(), assetName };
}

/**
 * Rename-then-replace works while the old executable is running: Windows allows a running
 * image to be renamed within the same folder, then the original path is free for the new
 * copy. The running process keeps using the retired image until this window closes.
 */
function replaceRunningExecutable(ctx, newFile, version) {
  const exePath = process.execPath;
  const oldPath = `${exePath}.old-${Date.now()}`;
  let movedAside = false;
  try {
    fs.renameSync(exePath, oldPath);
    movedAside = true;
    fs.copyFileSync(newFile, exePath);
    if (!IS_WINDOWS) fs.chmodSync(exePath, 0o755);
  } catch (error) {
    if (movedAside) {
      try {
        fs.rmSync(exePath, { force: true });
        fs.renameSync(oldPath, exePath);
      } catch {
        // Nothing more can be done; the user still has the running window.
      }
    }
    throw new Error(
      `could not replace ${exePath} (${error?.code || error?.message || 'file error'}). ` +
        'Download the latest TurnAround.exe from GitHub if this keeps happening.',
    );
  }
  ctx.selfUpdatedTo = version;
  ctx.logger.info(`Launcher updated to ${version}. The new launcher starts at the next launch.`);
  // On Windows the retired image stays locked until this process exits; the next launch cleans it.
  const timer = setTimeout(() => {
    try {
      fs.rmSync(oldPath, { force: true });
    } catch {
      // Windows keeps the running image until exit.
    }
  }, 500);
  if (typeof timer.unref === 'function') timer.unref();
}

async function maybeSelfUpdate(ctx, release) {
  if (!isSea()) return;
  let manifest;
  try {
    manifest = await fetchLauncherManifest(ctx, release);
  } catch (error) {
    ctx.logger.warn(`Launcher self-update skipped: ${error?.message || 'unknown error'}`);
    return;
  }
  if (!manifest) return;
  if (ctx.selfUpdatedTo && !isNewerVersion(manifest.version, ctx.selfUpdatedTo)) return;
  if (!isNewerVersion(manifest.version, LAUNCHER_VERSION)) return;

  const versionKey = `launcher:${manifest.version}`;
  if (ctx.failedLauncherVersions.has(versionKey)) return;
  const asset = findAsset(release, manifest.assetName);
  if (!asset) {
    ctx.failedLauncherVersions.add(versionKey);
    ctx.logger.warn(`Launcher self-update skipped: release ${release.tag_name} has no ${manifest.assetName} asset.`);
    return;
  }

  // Windows can only run an executable with an .exe extension, so keep it on the download name.
  const dest = path.join(
    ctx.paths.downloadsDir,
    `launcher-${safeTagName(manifest.version)}${IS_WINDOWS ? '.exe' : '.download'}`,
  );
  try {
    const expected = await resolveExpectedChecksum(ctx, release, asset);
    fs.rmSync(dest, { force: true });
    ctx.logger.info(
      `Downloading TurnAround launcher ${manifest.version}${asset.size ? ` (${formatBytes(asset.size)})` : ''}...`,
    );
    const download = await downloadAsset(ctx, asset, dest);
    if (download.sha256 !== expected.sha256) {
      throw new Error(`the download did not match its SHA-256 checksum from ${expected.source}`);
    }
    if (!IS_WINDOWS) fs.chmodSync(dest, 0o755);

    // Make sure the new file is a working TurnAround launcher before we touch the current one.
    let versionOutput = '';
    try {
      versionOutput = execFileSync(dest, ['--version'], {
        encoding: 'utf8',
        timeout: 30_000,
        windowsHide: true,
        stdio: ['ignore', 'pipe', 'pipe'],
      }).trim();
    } catch {
      throw new Error('the downloaded launcher did not run');
    }
    if (!/^TurnAround launcher\s+\S+/.test(versionOutput)) {
      throw new Error(`the downloaded file is not a TurnAround launcher (${versionOutput || 'no output'})`);
    }

    replaceRunningExecutable(ctx, dest, manifest.version);
  } catch (error) {
    ctx.failedLauncherVersions.add(versionKey);
    ctx.logger.warn(`Launcher self-update skipped: ${error?.message || 'unknown error'}`);
  } finally {
    try {
      fs.rmSync(dest, { force: true });
    } catch {
      // Ignore.
    }
  }
}

/** Remove retired TurnAround.exe.old-* images left next to the launcher by an earlier update. */
function cleanupRetiredLaunchers() {
  if (!isSea()) return;
  const exePath = process.execPath;
  const dir = path.dirname(exePath);
  const prefix = `${path.basename(exePath)}.old-`;
  try {
    for (const name of fs.readdirSync(dir)) {
      if (!name.startsWith(prefix)) continue;
      try {
        fs.rmSync(path.join(dir, name), { force: true });
      } catch {
        // Still running or no permission; try again next launch.
      }
    }
  } catch {
    // Ignore.
  }
}

// ───────────────────────────── Release archive handling ─────────────────────────────

function extractZip(zipPath, destDir) {
  const zip = new AdmZip(zipPath);
  const entries = zip.getEntries();
  if (entries.length === 0) throw new Error('The release archive is empty.');
  if (entries.length > 20_000) throw new Error('The release archive has too many files.');
  let totalBytes = 0;
  for (const entry of entries) {
    const rawName = String(entry.entryName || '');
    const name = rawName.replace(/\\/g, '/');
    if (
      !name ||
      name.includes('\0') ||
      name.startsWith('/') ||
      /^[A-Za-z]:/.test(name) ||
      name.split('/').includes('..')
    ) {
      throw new Error('The release archive contains an unsafe file path.');
    }
    const mode = ((entry.header?.attr || 0) >>> 16) & 0xffff;
    if ((mode & 0o170000) === 0o120000) {
      throw new Error('The release archive contains an unsupported link.');
    }
    totalBytes += Number(entry.header?.size || 0);
    if (totalBytes > 500 * 1024 * 1024) throw new Error('The release archive is too large.');
  }
  fs.mkdirSync(destDir, { recursive: true });
  zip.extractAllTo(destDir, true);
}

function isValidAppDir(dir) {
  if (!dir) return false;
  return [
    'server.mjs',
    'package.json',
    path.join('dist', 'index.html'),
    path.join('node_modules', 'express', 'package.json'),
  ].every((relative) => fs.existsSync(path.join(dir, relative)));
}

function loadInstalledState(ctx) {
  const state = readJson(ctx.paths.stateFile);
  if (!state || state.schema !== 1 || typeof state.dir !== 'string' || typeof state.tag !== 'string') return null;
  if (typeof state.releaseId !== 'number' && typeof state.releaseId !== 'string') return null;
  const dir = path.resolve(ctx.cfg.home, state.dir);
  const homePrefix = ctx.cfg.home.endsWith(path.sep) ? ctx.cfg.home : `${ctx.cfg.home}${path.sep}`;
  if (!dir.startsWith(homePrefix)) return null;
  if (!isValidAppDir(dir)) return null;
  return state;
}

function writeState(ctx, state) {
  writeJson(ctx.paths.stateFile, state);
}

function pruneVersions(ctx, keepExtraDir) {
  let entries = [];
  try {
    entries = fs.readdirSync(ctx.paths.versionsDir, { withFileTypes: true });
  } catch {
    return;
  }
  const keep = new Set();
  if (ctx.appDir) keep.add(path.basename(ctx.appDir));
  if (keepExtraDir) keep.add(path.basename(keepExtraDir));
  const dirs = [];
  for (const entry of entries) {
    const full = path.join(ctx.paths.versionsDir, entry.name);
    if (entry.name.startsWith('.staging-')) {
      try {
        fs.rmSync(full, { recursive: true, force: true });
      } catch {
        // A new server may still lock a file on Windows; it will be removed next time.
      }
      continue;
    }
    if (!entry.isDirectory()) continue;
    let mtimeMs = 0;
    try {
      mtimeMs = fs.statSync(full).mtimeMs;
    } catch {
      // Ignore.
    }
    dirs.push({ name: entry.name, full, mtimeMs });
  }
  dirs.sort((a, b) => b.mtimeMs - a.mtimeMs);
  if (keep.size < 2) {
    for (const dir of dirs) {
      if (!keep.has(dir.name)) {
        keep.add(dir.name);
        break;
      }
    }
  }
  for (const dir of dirs) {
    if (!keep.has(dir.name)) {
      try {
        fs.rmSync(dir.full, { recursive: true, force: true });
      } catch {
        // Ignore.
      }
    }
  }
}

function cleanupDownloads(ctx) {
  let entries = [];
  try {
    entries = fs.readdirSync(ctx.paths.downloadsDir, { withFileTypes: true });
  } catch {
    return;
  }
  const cutoff = Date.now() - 24 * 60 * 60 * 1000;
  for (const entry of entries) {
    const full = path.join(ctx.paths.downloadsDir, entry.name);
    try {
      if (fs.statSync(full).mtimeMs < cutoff) fs.rmSync(full, { recursive: true, force: true });
    } catch {
      // Ignore.
    }
  }
}

// ───────────────────────────── Server process management ─────────────────────────────

function serverInvocation() {
  if (isSea()) return { command: process.execPath, args: [] };
  return { command: process.execPath, args: [path.resolve(process.argv[1])] };
}

function killTree(pid) {
  const numeric = Number(pid);
  if (!Number.isInteger(numeric) || numeric <= 0) return;
  if (IS_WINDOWS) {
    spawnSync('taskkill', ['/PID', String(numeric), '/T', '/F'], { stdio: 'ignore', windowsHide: true });
    return;
  }
  try {
    process.kill(numeric, 'SIGKILL');
  } catch {
    // Already gone.
  }
}

function childHasExited(child) {
  return Boolean(child?.exitInfo) || child?.exitCode !== null || child?.signalCode !== null;
}

async function terminateChild(child) {
  if (!child) return;
  if (childHasExited(child)) return;
  try {
    child.kill();
  } catch {
    // Try the tree kill below.
  }
  const exited = await waitFor(() => childHasExited(child), 5000, 100);
  if (!exited) {
    killTree(child.pid);
    await waitFor(() => childHasExited(child) || !isAlive(child.pid), 4000, 100);
  }
}

async function stopServer(ctx) {
  const child = ctx.server;
  ctx.server = null;
  if (child) await terminateChild(child);
  // Only the instance that owns the lock may remove runtime.json. A second launcher
  // window that attached to a running instance must leave its files alone.
  if (child || ctx.lockOwned) removeRuntime(ctx);
  if (child && ctx.port) {
    await waitFor(() => canBind(ctx.port), 5000, 120);
  }
}

function serverLogSnippet(ctx) {
  const lines = ctx.recentServerLog.map((line) => line.trim()).filter(Boolean);
  if (lines.length === 0) return '';
  const important = lines.filter((line) => /error|exception|cannot|failed|EADDRINUSE|not found|syntax/i.test(line));
  const picked = important.length ? important.slice(0, 2) : lines.slice(-3);
  const text = picked.join(' ').replace(/\s+/g, ' ').trim().slice(0, 300);
  return text ? ` ${text}` : '';
}

async function launchServer(ctx, tag, appDir) {
  const { command, args } = serverInvocation();
  const env = {
    ...process.env,
    PORT: String(ctx.port),
    HOST: '127.0.0.1',
    NODE_ENV: 'production',
    TURNAROUND_VERSION: tag,
    TURNAROUND_INSTANCE_ID: ctx.instanceId,
    TURNAROUND_SERVER_MODE: '1',
    TURNAROUND_APP_DIR: appDir,
    TURNAROUND_HOME: ctx.cfg.home,
  };
  // The app server never needs the GitHub token.
  delete env.TURNAROUND_GITHUB_TOKEN;
  delete env.TURNAROUND_API_URL;

  const recent = [];
  ctx.recentServerLog = recent;
  let child;
  try {
    child = spawn(command, args, {
      cwd: appDir,
      env,
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: true,
    });
  } catch (error) {
    throw new Error(`Could not start TurnAround: ${error?.message || 'spawn failed'}.`);
  }

  const consume = (chunk) => {
    const text = String(chunk);
    for (const rawLine of text.split(/\r?\n/)) {
      const line = rawLine.trimEnd();
      if (!line) continue;
      recent.push(line);
      if (recent.length > 30) recent.shift();
      ctx.logger.fileOnly(`[server:${tag}] ${line}`);
    }
  };
  child.stdout?.setEncoding('utf8');
  child.stderr?.setEncoding('utf8');
  child.stdout?.on('data', consume);
  child.stderr?.on('data', consume);
  child.on('error', (error) => {
    child.spawnError = error;
  });
  child.on('exit', (code, signal) => {
    child.exitInfo = { code, signal };
    if (ctx.server === child && !ctx.stopping) {
      ctx.logger.error(`TurnAround server stopped unexpectedly (exit ${code ?? signal ?? 'unknown'}).${serverLogSnippet(ctx)}`);
      ctx.server = null;
      removeRuntime(ctx);
      requestStop(ctx, 1);
    }
  });

  try {
    const deadline = Date.now() + START_TIMEOUT_MS;
    while (Date.now() < deadline) {
      if (child.spawnError) {
        throw new Error(`Could not start TurnAround: ${child.spawnError.message}`);
      }
      if (child.exitInfo) {
        throw new Error(
          `TurnAround server stopped before it was ready (exit ${child.exitInfo.code ?? child.exitInfo.signal ?? 'unknown'}).${serverLogSnippet(ctx)}`,
        );
      }
      const health = await fetchHealth(ctx.port, 1000);
      if (
        health &&
        (!health.version || health.version === tag) &&
        (!health.instanceId || health.instanceId === ctx.instanceId)
      ) {
        ctx.server = child;
        writeRuntime(ctx, child);
        writeLock(ctx);
        return child;
      }
      await delay(250);
    }
    throw new Error(`TurnAround server did not answer within ${Math.round(START_TIMEOUT_MS / 1000)} seconds.${serverLogSnippet(ctx)}`);
  } catch (error) {
    await terminateChild(child);
    removeRuntime(ctx);
    throw error;
  }
}

// ───────────────────────────── Install and update ─────────────────────────────

async function prepareRelease(ctx, release, asset) {
  const tag = String(release.tag_name).trim();
  const assetId = String(asset.id ?? '').trim();
  if (!assetId) throw new Error(`Release ${tag} has no asset ID.`);
  const expected = await resolveExpectedChecksum(ctx, release, asset);
  const safeTag = safeTagName(tag);
  const zipPath = path.join(ctx.paths.downloadsDir, `${safeTag}-${assetId}.zip`);
  const stagingDir = path.join(
    ctx.paths.versionsDir,
    `.staging-${process.pid}-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
  );
  const finalDir = path.join(ctx.paths.versionsDir, `${safeTag}-${assetId}`);

  ctx.logger.info(`Downloading ${asset.name}${asset.size ? ` (${formatBytes(asset.size)})` : ''}...`);
  fs.rmSync(zipPath, { force: true });
  let download;
  try {
    download = await downloadAsset(ctx, asset, zipPath);
  } catch (error) {
    fs.rmSync(zipPath, { force: true });
    throw error;
  }
  if (download.sha256 !== expected.sha256) {
    fs.rmSync(zipPath, { force: true });
    throw new Error(
      `Downloaded file did not match its SHA-256 checksum from ${expected.source}. The update was not installed.`,
    );
  }
  ctx.logger.info(`Downloaded ${formatBytes(download.bytes)} and verified its SHA-256 checksum.`);
  try {
    extractZip(zipPath, stagingDir);
    if (!isValidAppDir(stagingDir)) {
      throw new Error('the archive is missing app files');
    }
  } catch (error) {
    fs.rmSync(stagingDir, { recursive: true, force: true });
    fs.rmSync(zipPath, { force: true });
    throw new Error(`Could not unpack the release: ${error?.message || 'unknown archive error'}.`);
  }
  return {
    stagingDir,
    finalDir,
    zipPath,
    expectedDigest: `sha256:${expected.sha256}`,
  };
}

function cleanupPreparation(prepared) {
  if (!prepared) return;
  try {
    fs.rmSync(prepared.stagingDir, { recursive: true, force: true });
  } catch {
    // Renamed staging directories no longer exist.
  }
  try {
    fs.rmSync(prepared.zipPath, { force: true });
  } catch {
    // Ignore.
  }
}

async function applyUpdate(ctx, release, asset, { initial = false } = {}) {
  const prepared = await prepareRelease(ctx, release, asset);
  const previous = { state: ctx.current, appDir: ctx.appDir };
  try {
    // Keep the lock timestamp fresh so a second launch does not mistake the short server
    // restart for a stale lock.
    writeLock(ctx);
    if (ctx.server) {
      ctx.logger.info(initial ? 'Stopping the running server...' : `Installing ${release.tag_name}...`);
      await stopServer(ctx);
    } else if (!initial) {
      ctx.logger.info(`Installing ${release.tag_name}...`);
    }
    fs.rmSync(prepared.finalDir, { recursive: true, force: true });
    fs.renameSync(prepared.stagingDir, prepared.finalDir);

    const newState = {
      schema: 1,
      tag: String(release.tag_name),
      releaseId: release.id ?? null,
      assetId: asset.id ?? null,
      assetDigest: prepared.expectedDigest,
      assetName: asset.name,
      dir: path.relative(ctx.cfg.home, prepared.finalDir).split(path.sep).join('/'),
      installedAt: new Date().toISOString(),
    };

    if (!initial) ctx.logger.info(`Starting ${release.tag_name}...`);
    try {
      await launchServer(ctx, newState.tag, prepared.finalDir);
    } catch (startError) {
      try {
        fs.rmSync(prepared.finalDir, { recursive: true, force: true });
      } catch {
        // Ignore.
      }
      throw startError;
    }

    writeState(ctx, newState);
    ctx.current = newState;
    ctx.appDir = prepared.finalDir;
    if (!initial) {
      ctx.logger.info(`Updated to ${newState.tag}. Open TurnAround tabs reload automatically.`);
    }
    pruneVersions(ctx, previous.appDir);
    return newState;
  } catch (error) {
    error.updateFailed = true;
    if (initial) throw error;

    ctx.logger.error(`Update ${release.tag_name} failed: ${error?.message || 'unknown error'}`);
    await stopServer(ctx);
    if (ctx.appDir === prepared.finalDir) ctx.appDir = previous.appDir;
    try {
      if (prepared.finalDir !== previous.appDir) fs.rmSync(prepared.finalDir, { recursive: true, force: true });
    } catch {
      // Ignore.
    }

    if (previous.state && previous.appDir && isValidAppDir(previous.appDir)) {
      ctx.logger.info(`Rolling back to ${previous.state.tag}...`);
      try {
        ctx.current = previous.state;
        ctx.appDir = previous.appDir;
        await launchServer(ctx, previous.state.tag, previous.appDir);
        writeState(ctx, previous.state);
        ctx.logger.info(`Rolled back to ${previous.state.tag}. TurnAround is still running.`);
      } catch (rollbackError) {
        ctx.server = null;
        ctx.current = null;
        ctx.appDir = null;
        ctx.logger.error(`Rollback failed: ${rollbackError?.message || 'unknown error'}`);
        ctx.logger.error('TurnAround could not restart. Close this window and run TurnAround.exe again.');
      }
    }
    throw error;
  } finally {
    cleanupPreparation(prepared);
  }
}

async function checkForUpdate(ctx) {
  if (ctx.stopping || !ctx.current) return;
  let release;
  try {
    release = await fetchLatestRelease(ctx);
  } catch (error) {
    ctx.logger.warn(`Update check failed: ${error?.message || 'unknown error'}`);
    return;
  }
  if (ctx.stopping) return;

  // The launcher executable can update itself too. This is independent of the app update below.
  await maybeSelfUpdate(ctx, release);
  if (ctx.stopping) return;

  const asset = findAsset(release, ctx.cfg.assetName);
  if (!asset) {
    ctx.logger.warn(`Release ${release.tag_name} has no ${ctx.cfg.assetName} yet. TurnAround will check again.`);
    return;
  }
  if (!needsUpdate(ctx.current, release, asset)) return;

  const assetKey = String(asset.id ?? `${release.tag_name}:${asset.digest ?? asset.name}`);
  if (ctx.failedAssets.has(assetKey)) return;

  ctx.logger.info(`Update available: ${ctx.current.tag} -> ${release.tag_name}`);
  try {
    await applyUpdate(ctx, release, asset, { initial: false });
  } catch (error) {
    ctx.logger.warn(`Update to ${release.tag_name} skipped: ${error?.message || 'unknown error'}`);
    if (error?.updateFailed) {
      ctx.failedAssets.add(assetKey);
      if (!ctx.server) requestStop(ctx, 1);
    }
  }
}

async function sleepInterruptible(ctx, ms) {
  if (ctx.stopping) return;
  let timer;
  await Promise.race([
    new Promise((resolve) => {
      timer = setTimeout(resolve, ms);
    }),
    ctx.donePromise,
  ]);
  clearTimeout(timer);
}

async function updateLoop(ctx) {
  await sleepInterruptible(ctx, 1200);
  while (!ctx.stopping) {
    await checkForUpdate(ctx);
    if (ctx.stopping) break;
    await sleepInterruptible(ctx, ctx.cfg.updateIntervalMs);
  }
}

// ───────────────────────────── Main launcher flow ─────────────────────────────

function requestStop(ctx, code = 0) {
  if (code && !ctx.exitCode) ctx.exitCode = code;
  if (ctx.stopping) return;
  ctx.stopping = true;
  if (ctx.resolveDone) ctx.resolveDone();
}

function registerSignals(ctx) {
  const stop = () => {
    if (ctx.stopping) return;
    ctx.logger.info('Stopping TurnAround...');
    requestStop(ctx, 0);
  };
  for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) {
    try {
      process.on(signal, stop);
    } catch {
      // Not all signals exist on every platform.
    }
  }
}

async function cleanupStaleServer(ctx) {
  const runtime = readJson(ctx.paths.runtimeFile);
  const pid = Number(runtime?.serverPid);
  const port = Number(runtime?.port);
  if (Number.isInteger(pid) && pid > 0 && isAlive(pid) && Number.isInteger(port) && port > 0) {
    const health = await fetchHealth(port, 1000);
    // Verify the PID still serves our TurnAround instance before ending it. After a crash
    // or reboot the PID can belong to an unrelated program.
    const matches =
      healthMatchesInstance({ instanceId: runtime?.instanceId }, health) &&
      (!runtime?.tag || health.version === runtime.tag);
    if (matches) {
      ctx.logger.info('Cleaning up a TurnAround server left by the last run...');
      killTree(pid);
      await waitFor(() => !isAlive(pid), 4000, 100);
      await waitFor(async () => !(await fetchHealth(port, 600)), 3000, 150);
    }
  }
  removeRuntime(ctx);
}

async function attachToRunning(ctx) {
  ctx.logger.info('TurnAround is already running. Opening its app window...');
  const deadline = Date.now() + 30_000;
  let lastPort = null;
  while (Date.now() < deadline) {
    const info = readLock(ctx);
    if (info?.port) {
      lastPort = info.port;
      const health = await fetchHealth(lastPort, 800);
      if (healthMatchesInstance(info, health)) {
        const url = `http://localhost:${lastPort}`;
        ctx.logger.info(`TurnAround is ready at ${url}`);
        openBrowser(ctx, url);
        return true;
      }
    }
    await delay(350);
  }
  if (lastPort) {
    ctx.logger.warn(`TurnAround did not answer at http://localhost:${lastPort}.`);
  } else {
    ctx.logger.warn('The other TurnAround window is still starting. Try again in a moment.');
  }
  return false;
}

async function runOwned(ctx) {
  fs.mkdirSync(ctx.paths.versionsDir, { recursive: true });
  fs.mkdirSync(ctx.paths.downloadsDir, { recursive: true });
  cleanupRetiredLaunchers();
  await cleanupStaleServer(ctx);
  cleanupDownloads(ctx);

  let state = loadInstalledState(ctx);
  ctx.current = state;
  ctx.appDir = state ? path.resolve(ctx.cfg.home, state.dir) : null;
  pruneVersions(ctx, null);

  let started = false;
  if (state) {
    ctx.port = await choosePort(ctx);
    writeLock(ctx);
    ctx.logger.info(`Starting TurnAround ${state.tag} at ${appUrl(ctx)}...`);
    try {
      await launchServer(ctx, state.tag, ctx.appDir);
      started = true;
    } catch (error) {
      ctx.logger.warn(`The installed copy did not start: ${error?.message || 'unknown error'}`);
      ctx.logger.info('Fetching a fresh copy from GitHub...');
      await stopServer(ctx);
      ctx.current = null;
      ctx.appDir = null;
    }
  }

  if (!started) {
    if (!state) ctx.logger.info('First run: looking for the latest TurnAround release on GitHub...');
    let release;
    try {
      release = await fetchLatestRelease(ctx);
    } catch (error) {
      throw new Error(`Could not get the latest release from GitHub. ${error?.message || 'unknown error'}`);
    }
    const asset = requirePayloadAsset(ctx, release);
    if (!ctx.port) {
      ctx.port = await choosePort(ctx);
      writeLock(ctx);
    }
    if (!state) ctx.logger.info(`Installing TurnAround ${release.tag_name}...`);
    try {
      await applyUpdate(ctx, release, asset, { initial: true });
    } catch (error) {
      throw new Error(`Could not install TurnAround ${release.tag_name}. ${error?.message || 'unknown error'}`);
    }
    started = true;
  }

  try {
    installLocalShortcuts(ctx);
  } catch (error) {
    ctx.logger.warn(`Could not add Desktop shortcuts: ${error?.message || 'unknown error'}`);
  }

  ctx.logger.info(`TurnAround ${ctx.current.tag} is running at ${appUrl(ctx)}`);
  openBrowser(ctx, appUrl(ctx));
  ctx.logger.info('Keep this window open while you fly. Closing it stops TurnAround.');
  ctx.logger.info(`Updates are checked every ${formatInterval(ctx.cfg.updateIntervalMs)}.`);

  ctx.updateTask = updateLoop(ctx).catch((error) => {
    ctx.logger.error(`Update checker stopped: ${error?.message || 'unknown error'}`);
  });
  await ctx.donePromise;
}

async function shutdown(ctx) {
  ctx.stopping = true;
  if (ctx.resolveDone) ctx.resolveDone();
  if (ctx.updateTask) {
    await Promise.race([ctx.updateTask.catch(() => {}), delay(10_000)]);
  }
  await stopServer(ctx);
  releaseLock(ctx);
}

function printHelp() {
  console.log(
    [
      `TurnAround launcher ${LAUNCHER_VERSION}`,
      '',
      'Starts TurnAround, installs the latest GitHub release and applies updates automatically.',
      '',
      'Usage:',
      '  TurnAround.exe                     Start TurnAround and check for updates',
      '  TurnAround.exe --install-shortcut  Add Desktop and Start Menu shortcuts again',
      '  TurnAround.exe --version           Show the launcher version',
      '  TurnAround.exe --help              Show this help',
      '',
      'Environment:',
      `  TURNAROUND_REPO             GitHub repository (default: ${DEFAULT_REPO})`,
      '  TURNAROUND_HOME             Install folder (default: local app data folder)',
      '  TURNAROUND_PORT             Local port (default: 3000)',
      '  TURNAROUND_GITHUB_TOKEN     Token for a private repository',
      '  TURNAROUND_NO_BROWSER=1     Do not open the TurnAround window',
      '  TURNAROUND_NO_SHORTCUT=1    Do not add Desktop or Start Menu shortcuts',
      '  TURNAROUND_UPDATE_INTERVAL_MS  Update check interval in milliseconds',
      '',
      'App files are kept in TURNAROUND_HOME. Your career is saved in TURNAROUND_HOME\\data.',
    ].join('\n'),
  );
}

async function maybePause() {
  if (!process.stdin.isTTY) return;
  console.log('Press Enter to close this window...');
  await new Promise((resolve) => {
    const timer = setTimeout(resolve, 30_000);
    process.stdin.resume();
    process.stdin.once('data', () => {
      clearTimeout(timer);
      resolve();
    });
  });
}

async function main() {
  const args = process.argv.slice(2);
  if (args.includes('--version') || args.includes('-v')) {
    console.log(`TurnAround launcher ${LAUNCHER_VERSION}`);
    return;
  }
  if (args.includes('--help') || args.includes('-h')) {
    printHelp();
    return;
  }

  const cfg = createConfig();
  if (args.includes('--install-shortcut')) {
    fs.mkdirSync(cfg.home, { recursive: true });
    const logger = createLogger(cfg.home);
    const ctx = createContext(cfg, logger);
    const state = loadInstalledState(ctx);
    ctx.current = state;
    ctx.appDir = state ? path.resolve(cfg.home, state.dir) : null;
    try {
      const result = installLocalShortcuts(ctx, { force: true });
      if (!result) {
        logger.error('Desktop shortcuts are not supported on this platform.');
        process.exitCode = 1;
      }
    } catch (error) {
      logger.error(`Could not create shortcuts: ${error?.message || String(error)}`);
      process.exitCode = 1;
    }
    return;
  }
  fs.mkdirSync(cfg.home, { recursive: true });
  const logger = createLogger(cfg.home);
  const ctx = createContext(cfg, logger);
  let exitCode = 0;

  try {
    if (!(await acquireLock(ctx))) {
      const opened = await attachToRunning(ctx);
      if (!opened) {
        logger.error('TurnAround is already running but did not answer. Close the other TurnAround window and try again.');
        exitCode = 1;
      }
    } else {
      registerSignals(ctx);
      await runOwned(ctx);
      exitCode = ctx.exitCode || 0;
    }
  } catch (error) {
    logger.error(error?.message || String(error));
    exitCode = 1;
  } finally {
    await shutdown(ctx);
  }

  if (exitCode !== 0 && !cfg.noPause) await maybePause();
  process.exit(exitCode);
}

if (process.env.TURNAROUND_SERVER_MODE === '1') {
  void runServerRole();
} else {
  void main();
}

