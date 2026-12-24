// End-to-end check for the TurnAround launcher and auto-updater.
//
// It serves fake GitHub releases from a local HTTP server and runs the real launcher
// (source or built executable) against the real app payload. It checks:
//   - first install from a release
//   - automatic update when a newer release appears, on the same port
//   - rejection of a download with a bad SHA-256 checksum
//   - rollback when a release cannot start, keeping the old version running
//   - a later good release installing normally
//
// Usage: node scripts/check-launcher.mjs [--binary] [--payload <zip>] [--verbose] [--keep]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import crypto from 'node:crypto';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import AdmZip from 'adm-zip';
import { LAUNCHER_VERSION } from '../launcher/version.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const useBinary = args.includes('--binary');
const verbose = args.includes('--verbose');
const keepTemp = args.includes('--keep');
const isWindows = process.platform === 'win32';

function argValue(name) {
  const index = args.indexOf(name);
  return index >= 0 && args[index + 1] ? args[index + 1] : null;
}

function assetNameFor(platform, arch) {
  const label = platform === 'win32' ? 'win' : platform === 'darwin' ? 'mac' : platform;
  return `TurnAround-${label}-${arch}.zip`;
}

const assetName = assetNameFor(process.platform, process.arch);
const payloadPath = path.resolve(root, argValue('--payload') || path.join('build', assetName));
const launcherSourcePath = path.join(root, 'build', isWindows ? 'TurnAround.exe' : 'TurnAround');
const launcherPath = useBinary ? launcherSourcePath : path.join(root, 'launcher', 'main.mjs');
const launcherAssetName = isWindows ? 'TurnAround.exe' : `TurnAround-${process.platform}-${process.arch}`;
const platformKey = `${process.platform}-${process.arch}`;

if (!fs.existsSync(payloadPath)) {
  console.error(`Missing payload zip: ${payloadPath}\nRun "npm run build" and "npm run build:payload" first.`);
  process.exit(1);
}
if (!fs.existsSync(launcherPath)) {
  console.error(`Missing launcher: ${launcherPath}\nRun "npm run build:launcher" first.`);
  process.exit(1);
}

const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'turnaround-check-'));
const home = path.join(tempRoot, 'home');
const fixturesDir = path.join(tempRoot, 'fixtures');
fs.mkdirSync(fixturesDir, { recursive: true });

// The built launcher replaces its own executable during the self-update check, so run a
// copy in the temporary folder and leave build/ untouched.
let launcherRunPath = launcherPath;
if (useBinary) {
  const binDir = path.join(tempRoot, 'bin');
  fs.mkdirSync(binDir, { recursive: true });
  launcherRunPath = path.join(binDir, isWindows ? 'TurnAround.exe' : 'TurnAround');
  fs.copyFileSync(launcherPath, launcherRunPath);
  if (!isWindows) fs.chmodSync(launcherRunPath, 0o755);
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function sha256File(file) {
  return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
}

function readJsonFile(file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return null;
  }
}

function assert(condition, message) {
  if (!condition) throw new Error(`Assertion failed: ${message}`);
}

function addMarker(zip, text) {
  const data = Buffer.from(text);
  if (zip.getEntry('test-marker.txt')) zip.updateFile('test-marker.txt', data);
  else zip.addFile('test-marker.txt', data);
}

function makeVariant(name, mutate) {
  const zip = new AdmZip(payloadPath);
  mutate(zip);
  const file = path.join(fixturesDir, `${name}.zip`);
  zip.writeZip(file);
  return { file, sha256: sha256File(file), size: fs.statSync(file).size };
}

const variants = {
  one: makeVariant('one', (zip) => addMarker(zip, 'one')),
  two: makeVariant('two', (zip) => addMarker(zip, 'two')),
  three: makeVariant('three', (zip) => addMarker(zip, 'three')),
  broken: makeVariant('broken', (zip) => {
    zip.updateFile('server.mjs', Buffer.from("throw new Error('Simulated broken release');\n"));
    addMarker(zip, 'broken');
  }),
  five: makeVariant('five', (zip) => addMarker(zip, 'five')),
};

// ───────────────────────────── Fake GitHub release server ─────────────────────────────

const servedVariants = new Map();
let latestRelease = null;
let baseUrl = '';
let launcherManifest = {
  schema: 1,
  launcherVersion: LAUNCHER_VERSION,
  assets: { [platformKey]: launcherAssetName },
};
let servedLauncher = null;

function manifestAsset(assetId) {
  const body = Buffer.from(JSON.stringify(launcherManifest));
  return {
    id: assetId,
    name: 'launcher.json',
    size: body.length,
    state: 'uploaded',
    browser_download_url: `${baseUrl}/assets/launcher.json`,
    url: `${baseUrl}/assets/launcher.json`,
  };
}

const mockServer = http.createServer((request, response) => {
  const url = new URL(request.url || '/', baseUrl || 'http://127.0.0.1');
  if (url.pathname === '/releases/latest') {
    response.writeHead(200, { 'Content-Type': 'application/json' });
    response.end(JSON.stringify(latestRelease));
    return;
  }
  if (url.pathname === '/assets/launcher.json') {
    response.writeHead(200, { 'Content-Type': 'application/json' });
    response.end(JSON.stringify(launcherManifest));
    return;
  }
  if (url.pathname === '/assets/launcher-file' && servedLauncher) {
    const size = fs.statSync(servedLauncher.file).size;
    response.writeHead(200, { 'Content-Type': 'application/octet-stream', 'Content-Length': size });
    fs.createReadStream(servedLauncher.file).pipe(response);
    return;
  }
  const variant = servedVariants.get(url.pathname);
  if (variant) {
    const size = fs.statSync(variant.file).size;
    response.writeHead(200, { 'Content-Type': 'application/zip', 'Content-Length': size });
    fs.createReadStream(variant.file).pipe(response);
    return;
  }
  response.writeHead(404, { 'Content-Type': 'text/plain' });
  response.end('not found');
});

function publish({ id, tag, assetId, variant, digest }) {
  servedVariants.set(`/assets/release-${id}.zip`, variant);
  latestRelease = {
    id,
    tag_name: tag,
    name: `TurnAround ${tag}`,
    draft: false,
    prerelease: false,
    published_at: new Date().toISOString(),
    assets: [
      {
        id: assetId,
        name: assetName,
        size: variant.size,
        state: 'uploaded',
        digest: `sha256:${digest || variant.sha256}`,
        browser_download_url: `${baseUrl}/assets/release-${id}.zip`,
        url: `${baseUrl}/assets/release-${id}.zip`,
      },
      manifestAsset(assetId + 50_000),
    ],
  };
}

/** Add a newer launcher manifest and a new TurnAround executable built from the current copy plus a marker. */
function publishLauncherUpdate(version, marker) {
  const fixturePath = path.join(fixturesDir, `launcher-${version}${isWindows ? '.exe' : ''}`);
  fs.copyFileSync(launcherSourcePath, fixturePath);
  fs.appendFileSync(fixturePath, `\n${marker}\n`);
  if (!isWindows) fs.chmodSync(fixturePath, 0o755);
  const sha256 = sha256File(fixturePath);
  const size = fs.statSync(fixturePath).size;
  servedLauncher = { file: fixturePath };
  launcherManifest = {
    schema: 1,
    launcherVersion: version,
    assets: { [platformKey]: launcherAssetName },
  };
  latestRelease.assets = latestRelease.assets.filter(
    (asset) => asset.name !== 'launcher.json' && asset.name !== launcherAssetName,
  );
  latestRelease.assets.push(
    {
      id: 90_001,
      name: launcherAssetName,
      size,
      state: 'uploaded',
      digest: `sha256:${sha256}`,
      browser_download_url: `${baseUrl}/assets/launcher-file`,
      url: `${baseUrl}/assets/launcher-file`,
    },
    manifestAsset(90_002),
  );
  return { fixturePath, sha256, size };
}

async function currentHealth(port) {
  try {
    const response = await fetch(`http://127.0.0.1:${port}/api/health`, {
      signal: AbortSignal.timeout(1200),
    });
    if (!response.ok) return null;
    return await response.json();
  } catch {
    return null;
  }
}

async function waitFor(check, description, timeoutMs = 30_000) {
  const deadline = Date.now() + timeoutMs;
  let lastError = null;
  while (Date.now() < deadline) {
    try {
      if (await check()) return;
    } catch (error) {
      lastError = error;
    }
    await sleep(150);
  }
  throw new Error(`Timed out waiting for ${description}${lastError ? `: ${lastError.message}` : ''}`);
}

let launcher = null;
let launcherLog = '';
let port = null;
let portExited = false;

function stopLauncherTree() {
  if (!launcher || launcher.exitCode !== null) return;
  if (isWindows) {
    spawnSync('taskkill', ['/PID', String(launcher.pid), '/T', '/F'], { stdio: 'ignore', windowsHide: true });
  } else {
    try {
      launcher.kill('SIGKILL');
    } catch {
      // Already gone.
    }
  }
}

function fail(message) {
  const tail = launcherLog.trim().split(/\r?\n/).slice(-30).join('\n');
  console.error(`\nLauncher check failed: ${message}`);
  if (tail) console.error(`\nLast launcher output:\n${tail}`);
  console.error(`Temporary files: ${tempRoot}`);
  process.exitCode = 1;
}

async function main() {
  await new Promise((resolve) => mockServer.listen(0, '127.0.0.1', resolve));
  const address = mockServer.address();
  baseUrl = `http://127.0.0.1:${address.port}`;

  publish({ id: 1, tag: 'v1.0.1', assetId: 101, variant: variants.one });

  const env = {
    ...process.env,
    TURNAROUND_HOME: home,
    TURNAROUND_API_URL: `${baseUrl}/releases/latest`,
    TURNAROUND_PORT: '0',
    TURNAROUND_NO_BROWSER: '1',
    TURNAROUND_NO_PAUSE: '1',
    TURNAROUND_UPDATE_INTERVAL_MS: '500',
    TURNAROUND_DESKTOP_DIR: path.join(tempRoot, 'desktop'),
    TURNAROUND_APPS_DIR: path.join(tempRoot, 'applications'),
    TURNAROUND_START_MENU_DIR: path.join(tempRoot, 'start-menu'),
  };
  delete env.TURNAROUND_GITHUB_TOKEN;
  delete env.TURNAROUND_REPO;

  // Leave a stale lock that names a live PID (this test process) and a port with no
  // TurnAround server. This is the PID-reuse case: the launcher must treat it as stale
  // and must not wait for or kill the unrelated process.
  fs.mkdirSync(home, { recursive: true });
  fs.writeFileSync(
    path.join(home, 'launcher.lock'),
    JSON.stringify({
      pid: process.pid,
      port: 9,
      instanceId: 'stale-lock',
      startedAt: '2000-01-01T00:00:00.000Z',
      updatedAt: '2000-01-01T00:00:00.000Z',
    }),
  );

  const command = useBinary ? launcherRunPath : process.execPath;
  const commandArgs = useBinary ? [] : [launcherPath];
  console.log(`Starting ${useBinary ? 'built launcher' : 'launcher source'} against a fake GitHub server...`);
  launcher = spawn(command, commandArgs, {
    cwd: root,
    env,
    stdio: ['ignore', 'pipe', 'pipe'],
    windowsHide: true,
  });
  launcher.on('exit', () => {
    portExited = true;
  });
  const capture = (chunk) => {
    const text = chunk.toString();
    launcherLog += text;
    if (verbose) process.stdout.write(text);
  };
  launcher.stdout?.on('data', capture);
  launcher.stderr?.on('data', capture);

  const stateFile = path.join(home, 'state.json');
  const lockFile = path.join(home, 'launcher.lock');
  const versionsDir = path.join(home, 'versions');

  // 1. First install.
  await waitFor(() => {
    if (portExited) throw new Error(`launcher exited early with code ${launcher.exitCode}`);
    const lock = readJsonFile(lockFile);
    if (lock && Number(lock.port) > 0 && Number(lock.pid) === launcher.pid) {
      port = Number(lock.port);
      return true;
    }
    return false;
  }, 'the launcher to choose a local port');

  await waitFor(async () => {
    if (portExited) throw new Error(`launcher exited early with code ${launcher.exitCode}`);
    return (await currentHealth(port))?.version === 'v1.0.1';
  }, 'first install to serve v1.0.1');
  await waitFor(() => readJsonFile(stateFile)?.tag === 'v1.0.1', 'state.json to record v1.0.1');

  let state = readJsonFile(stateFile);
  assert(state?.tag === 'v1.0.1', 'state.json has tag v1.0.1');
  let appDir = path.resolve(home, state.dir);
  assert(fs.readFileSync(path.join(appDir, 'test-marker.txt'), 'utf8') === 'one', 'first install has marker "one"');
  const indexResponse = await fetch(`http://127.0.0.1:${port}/`);
  assert(indexResponse.ok, 'web app index responds');
  assert((await indexResponse.text()).includes('id="root"'), 'web app index has the app root');
  console.log('  ok  first install');

  // 1b. Local install and Desktop / Start Menu shortcuts.
  const desktopShortcut = isWindows
    ? path.join(tempRoot, 'desktop', 'TurnAround.lnk')
    : path.join(tempRoot, 'desktop', 'TurnAround.desktop');
  const menuShortcut = isWindows
    ? path.join(tempRoot, 'start-menu', 'TurnAround.lnk')
    : path.join(tempRoot, 'applications', 'turnaround.desktop');
  await waitFor(() => fs.existsSync(desktopShortcut), 'desktop shortcut', 10_000);
  assert(fs.existsSync(menuShortcut), 'app menu shortcut exists');
  const shortcutMeta = readJsonFile(path.join(home, 'shortcuts.json'));
  assert(shortcutMeta && shortcutMeta.shortcuts.includes(desktopShortcut), 'shortcuts.json records the desktop shortcut');
  if (useBinary) {
    const localLauncher = path.join(home, isWindows ? 'TurnAround.exe' : 'TurnAround');
    assert(fs.existsSync(localLauncher), 'launcher is copied into the local install folder');
    assert(shortcutMeta.launcher === localLauncher, 'shortcut target is the local launcher copy');
  } else {
    assert(shortcutMeta.launcher === process.execPath, 'source launcher shortcut target is Node');
  }
  let linuxIconPath = '';
  if (!isWindows) {
    const entryText = fs.readFileSync(desktopShortcut, 'utf8');
    assert(
      entryText.includes('[Desktop Entry]') && entryText.includes('Exec=') && entryText.includes('Name=TurnAround'),
      'Linux desktop entry is valid',
    );
    const iconLine = entryText.split(/\r?\n/).find((line) => line.startsWith('Icon='));
    assert(iconLine && iconLine !== 'Icon=applications-games', 'Linux desktop entry uses the TurnAround icon');
    linuxIconPath = iconLine.slice('Icon='.length);
    assert(
      path.isAbsolute(linuxIconPath) && linuxIconPath.startsWith(`${path.resolve(home)}${path.sep}`) && fs.existsSync(linuxIconPath),
      'Linux icon is copied to the stable install folder',
    );
  }
  fs.rmSync(desktopShortcut, { force: true });
  const shortcutRun = spawnSync(command, [...commandArgs, '--install-shortcut'], {
    cwd: root,
    env,
    encoding: 'utf8',
    windowsHide: true,
    timeout: 30_000,
  });
  assert(shortcutRun.status === 0, `--install-shortcut exits with code 0 (got ${shortcutRun.status}): ${shortcutRun.stderr || shortcutRun.stdout}`);
  assert(fs.existsSync(desktopShortcut), '--install-shortcut recreates the desktop shortcut');
  console.log('  ok  local install and desktop shortcuts');

  // 2. Normal automatic update.
  publish({ id: 2, tag: 'v1.0.2', assetId: 102, variant: variants.two });
  await waitFor(async () => (await currentHealth(port))?.version === 'v1.0.2', 'automatic update to v1.0.2');
  await waitFor(() => readJsonFile(stateFile)?.tag === 'v1.0.2', 'state.json to record v1.0.2');
  state = readJsonFile(stateFile);
  appDir = path.resolve(home, state.dir);
  assert(fs.readFileSync(path.join(appDir, 'test-marker.txt'), 'utf8') === 'two', 'v1.0.2 has marker "two"');
  assert(Number(readJsonFile(lockFile)?.port) === port, 'update kept the same local port');
  console.log('  ok  automatic update');

  // 3. Bad checksum: the running version must stay in place.
  publish({ id: 3, tag: 'v1.0.3', assetId: 103, variant: variants.three, digest: '0'.repeat(64) });
  await waitFor(() => launcherLog.includes('did not match its SHA-256 checksum'), 'checksum rejection log');
  await sleep(1200);
  assert((await currentHealth(port))?.version === 'v1.0.2', 'v1.0.2 still serves after a bad checksum');
  assert(readJsonFile(stateFile)?.tag === 'v1.0.2', 'state.json still has v1.0.2 after a bad checksum');
  console.log('  ok  bad checksum rejected');

  // 4. Broken release: stop the old server, fail to start the new one, roll back.
  publish({ id: 4, tag: 'v1.0.4', assetId: 104, variant: variants.broken });
  await waitFor(() => launcherLog.includes('Rolled back to v1.0.2'), 'rollback log');
  await waitFor(async () => (await currentHealth(port))?.version === 'v1.0.2', 'v1.0.2 to serve again after rollback');
  await waitFor(() => launcherLog.includes('Update to v1.0.4 skipped'), 'skipped update log');
  await sleep(1000);
  assert(readJsonFile(stateFile)?.tag === 'v1.0.2', 'state.json still has v1.0.2 after rollback');
  assert((await currentHealth(port))?.version === 'v1.0.2', 'v1.0.2 remains healthy after rollback');
  console.log('  ok  broken release rolled back');

  // 5. A later good release updates normally.
  publish({ id: 5, tag: 'v1.0.5', assetId: 105, variant: variants.five });
  await waitFor(async () => (await currentHealth(port))?.version === 'v1.0.5', 'automatic update to v1.0.5');
  await waitFor(() => readJsonFile(stateFile)?.tag === 'v1.0.5', 'state.json to record v1.0.5');
  state = readJsonFile(stateFile);
  appDir = path.resolve(home, state.dir);
  assert(fs.readFileSync(path.join(appDir, 'test-marker.txt'), 'utf8') === 'five', 'v1.0.5 has marker "five"');
  assert(Number(readJsonFile(lockFile)?.port) === port, 'second update kept the same local port');
  await waitFor(() => launcherLog.includes('Updated to v1.0.5'), 'update completion log');
  const listVersionDirs = () =>
    fs
      .readdirSync(versionsDir, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name);
  await waitFor(() => {
    const dirs = listVersionDirs();
    return dirs.length <= 2 && dirs.every((name) => !name.startsWith('.staging-'));
  }, 'old versions to be pruned');
  const versionDirs = listVersionDirs();
  assert(versionDirs.length <= 2, `at most two installed versions are kept (found ${versionDirs.length})`);
  assert(versionDirs.every((name) => !name.startsWith('.staging-')), 'no staging folders remain');
  if (!isWindows) assert(fs.existsSync(linuxIconPath), 'Linux icon survives version pruning');
  console.log('  ok  later release installed');

  // 5b. A second launcher window must hand off to the running one and leave its files alone.
  const runtimeFile = path.join(home, 'runtime.json');
  assert(fs.existsSync(runtimeFile), 'runtime.json exists while the server runs');
  const second = spawn(command, commandArgs, {
    cwd: root,
    env,
    stdio: ['ignore', 'pipe', 'pipe'],
    windowsHide: true,
  });
  let secondLog = '';
  second.stdout?.on('data', (chunk) => {
    secondLog += chunk.toString();
  });
  second.stderr?.on('data', (chunk) => {
    secondLog += chunk.toString();
  });
  const secondExit = await Promise.race([
    new Promise((resolve) => second.once('exit', (code) => resolve(code))),
    sleep(15_000).then(() => 'timeout'),
  ]);
  if (secondExit === 'timeout') {
    if (isWindows) spawnSync('taskkill', ['/PID', String(second.pid), '/T', '/F'], { stdio: 'ignore' });
    else second.kill('SIGKILL');
  }
  assert(secondExit === 0, `second launcher exits with code 0 (got ${secondExit}): ${secondLog.trim()}`);
  assert(secondLog.includes('already running'), 'second launcher reports the running instance');
  assert(fs.existsSync(runtimeFile), 'second launcher keeps runtime.json');
  assert(fs.existsSync(lockFile), 'second launcher keeps launcher.lock');
  assert(Number(readJsonFile(lockFile)?.pid) === launcher.pid, 'lock still belongs to the first launcher');
  assert((await currentHealth(port))?.version === 'v1.0.5', 'first instance still serves after second launcher exits');
  console.log('  ok  second launch hands off');

  // 5c. A newer launcher in the release replaces the running executable in place.
  if (useBinary) {
    const newVersion = '9.9.9';
    const marker = 'turnaround-self-update-test';
    const fixture = publishLauncherUpdate(newVersion, marker);
    await waitFor(() => launcherLog.includes(`Launcher updated to ${newVersion}`), 'launcher self-update log', 60_000);
    await waitFor(
      () => fs.existsSync(launcherRunPath) && fs.statSync(launcherRunPath).size === fixture.size,
      'launcher executable replacement',
      15_000,
    );
    assert(sha256File(launcherRunPath) === fixture.sha256, 'replaced launcher matches the verified download');
    assert(fs.readFileSync(launcherRunPath).subarray(-120).toString().includes(marker), 'new launcher bytes are in place');
    assert((await currentHealth(port))?.version === 'v1.0.5', 'app still serves after launcher self-update');
    console.log('  ok  launcher self-update');
  } else {
    console.log('  skip launcher self-update (source mode)');
  }

  // 6. Graceful stop where signals work.
  if (!isWindows) {
    const exitPromise = new Promise((resolve) => launcher.once('exit', (code) => resolve(code)));
    launcher.kill('SIGTERM');
    const code = await Promise.race([exitPromise, sleep(10_000).then(() => 'timeout')]);
    assert(code === 0, `launcher exits with code 0 on SIGTERM (got ${code})`);
    await waitFor(() => !fs.existsSync(lockFile), 'lock file cleanup', 5000);
    await waitFor(async () => (await currentHealth(port)) === null, 'server shutdown', 5000);
    console.log('  ok  clean shutdown');
  }

  const mode = useBinary ? 'built launcher' : 'launcher source';
  console.log(
    `\nLauncher check passed (${mode}): install, update, checksum reject, rollback, retry, second launch${useBinary ? ', launcher self-update' : ''}.`,
  );
}

try {
  await main();
} catch (error) {
  fail(error?.message || String(error));
} finally {
  stopLauncherTree();
  if (isWindows && launcher?.pid) {
    // Give taskkill a moment before removing temp files.
    await sleep(400);
  }
  mockServer.closeAllConnections?.();
  await new Promise((resolve) => mockServer.close(resolve));
  if (!keepTemp) {
    try {
      fs.rmSync(tempRoot, { recursive: true, force: true, maxRetries: 8, retryDelay: 200 });
    } catch {
      // Best effort on Windows.
    }
  } else {
    console.log(`Kept temporary files: ${tempRoot}`);
  }
}

process.exit(process.exitCode || 0);
