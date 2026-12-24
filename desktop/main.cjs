// TurnAround desktop app. Starts the local server and shows the app in its own window.
// No browser and no console window are used.
const { app, BrowserWindow, Menu, dialog, shell } = require('electron');
const { autoUpdater } = require('electron-updater');
const { spawn, spawnSync } = require('node:child_process');
const crypto = require('node:crypto');
const fs = require('node:fs');
const net = require('node:net');
const path = require('node:path');

const APP_NAME = 'TurnAround';
const DEFAULT_PORT = 3000;
const START_TIMEOUT_MS = 30_000;
const UPDATE_INTERVAL_MS = 10 * 60 * 1000;

app.setName(APP_NAME);
try {
  const userData = path.join(app.getPath('appData'), APP_NAME);
  fs.mkdirSync(userData, { recursive: true });
  app.setPath('userData', userData);
} catch {
  // Keep the default user data folder.
}

let mainWindow = null;
let serverChild = null;
let serverPort = null;
let updateTimer = null;

function logLine(level, message) {
  const line = `${new Date().toISOString()} ${level} ${message}`;
  try {
    const dir = app.getPath('userData');
    fs.mkdirSync(dir, { recursive: true });
    const file = path.join(dir, 'main.log');
    try {
      if (fs.statSync(file).size > 1024 * 1024) fs.renameSync(file, `${file}.1`);
    } catch {
      // No log file yet.
    }
    fs.appendFileSync(file, `${line}\n`);
  } catch {
    // Logging must never stop the app.
  }
  if (level === 'ERROR') console.error(`[${APP_NAME}] ${message}`);
  else console.log(`[${APP_NAME}] ${message}`);
}

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function canBind(port) {
  return new Promise((resolve) => {
    const probe = net.createServer();
    probe.unref();
    probe.once('error', () => resolve(false));
    probe.listen({ port, host: '127.0.0.1', exclusive: true }, () => {
      probe.close(() => resolve(true));
    });
  });
}

function getFreePort() {
  return new Promise((resolve, reject) => {
    const probe = net.createServer();
    probe.unref();
    probe.once('error', reject);
    probe.listen({ port: 0, host: '127.0.0.1', exclusive: true }, () => {
      const address = probe.address();
      const port = typeof address === 'object' && address ? address.port : 0;
      probe.close(() => resolve(port));
    });
  });
}

async function choosePort() {
  if (await canBind(DEFAULT_PORT)) return DEFAULT_PORT;
  for (let port = DEFAULT_PORT + 1; port <= DEFAULT_PORT + 30; port += 1) {
    if (await canBind(port)) {
      logLine('INFO', `Port ${DEFAULT_PORT} is in use. Using port ${port}.`);
      return port;
    }
  }
  return getFreePort();
}

function stopServer() {
  const child = serverChild;
  serverChild = null;
  if (!child) return;
  if (child.exitCode === null && child.signalCode === null) {
    try {
      child.kill();
    } catch {
      // Try the tree kill below.
    }
    if (process.platform === 'win32' && child.pid) {
      try {
        spawnSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], {
          stdio: 'ignore',
          windowsHide: true,
          timeout: 5000,
        });
      } catch {
        // The process already stopped.
      }
    }
  }
}

function serverLogSnippet(lines) {
  const picked = lines.filter((line) => line.trim()).slice(-3).join(' ').replace(/\s+/g, ' ').trim();
  return picked ? ` ${picked.slice(0, 300)}` : '';
}

async function startServer() {
  const port = await choosePort();
  const root = app.getAppPath();
  const instanceId = crypto.randomBytes(8).toString('hex');
  const env = {
    ...process.env,
    ELECTRON_RUN_AS_NODE: '1',
    PORT: String(port),
    HOST: '127.0.0.1',
    NODE_ENV: 'production',
    TURNAROUND_VERSION: `v${app.getVersion()}`,
    TURNAROUND_INSTANCE_ID: instanceId,
  };
  delete env.TURNAROUND_GITHUB_TOKEN;
  delete env.TURNAROUND_API_URL;

  let child;
  try {
    child = spawn(process.execPath, [path.join(root, 'server.mjs')], {
      cwd: root,
      env,
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: true,
    });
  } catch (error) {
    throw new Error(`Could not start the TurnAround server: ${error?.message || 'spawn failed'}.`);
  }
  serverChild = child;

  const recent = [];
  let spawnError = null;
  const consume = (chunk) => {
    for (const rawLine of String(chunk).split(/\r?\n/)) {
      const line = rawLine.trimEnd();
      if (!line) continue;
      recent.push(line);
      if (recent.length > 40) recent.shift();
      logLine('INFO', `[server] ${line}`);
    }
  };
  child.stdout?.setEncoding('utf8');
  child.stderr?.setEncoding('utf8');
  child.stdout?.on('data', consume);
  child.stderr?.on('data', consume);
  child.on('error', (error) => {
    spawnError = error;
  });
  child.on('exit', (code, signal) => {
    if (serverChild !== child) return;
    serverChild = null;
    const detail = `exit ${code ?? signal ?? 'unknown'}.${serverLogSnippet(recent)}`;
    logLine('ERROR', `TurnAround server stopped unexpectedly (${detail})`);
    if (app.isReady()) {
      dialog.showErrorBox('TurnAround stopped', `The local TurnAround server stopped unexpectedly (${detail})`);
    }
    app.quit();
  });

  try {
    const deadline = Date.now() + START_TIMEOUT_MS;
    while (Date.now() < deadline) {
      if (spawnError) throw new Error(`Could not start the TurnAround server: ${spawnError.message}.`);
      if (child.exitCode !== null || child.signalCode !== null) {
        throw new Error(
          `The TurnAround server stopped before it was ready (exit ${child.exitCode ?? child.signalCode ?? 'unknown'}).` +
            serverLogSnippet(recent),
        );
      }
      try {
        const response = await fetch(`http://127.0.0.1:${port}/api/health`, {
          headers: { Accept: 'application/json' },
          signal: AbortSignal.timeout(1000),
        });
        if (response.ok) {
          const health = await response.json();
          if (health && health.ok === true && health.service === 'TurnAround' && health.instanceId === instanceId) {
            serverPort = port;
            return port;
          }
        }
      } catch {
        // Server is still starting.
      }
      await delay(200);
    }
    throw new Error(
      `The TurnAround server did not answer within ${Math.round(START_TIMEOUT_MS / 1000)} seconds.` + serverLogSnippet(recent),
    );
  } catch (error) {
    stopServer();
    throw error;
  }
}

function appIcon() {
  const name = process.platform === 'win32' ? 'turnaround.ico' : 'apple-touch-icon.png';
  const file = path.join(app.getAppPath(), 'public', name);
  return fs.existsSync(file) ? file : undefined;
}

function createWindow(port) {
  const baseUrl = `http://127.0.0.1:${port}`;
  const isLocalUrl = (target) => {
    try {
      const url = new URL(target);
      return url.origin === baseUrl || url.origin === `http://localhost:${port}`;
    } catch {
      return false;
    }
  };

  mainWindow = new BrowserWindow({
    width: 1280,
    height: 900,
    minWidth: 960,
    minHeight: 640,
    title: APP_NAME,
    icon: appIcon(),
    backgroundColor: '#101418',
    show: false,
    autoHideMenuBar: true,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
    },
  });
  mainWindow.setMenuBarVisibility(false);

  mainWindow.once('ready-to-show', () => {
    if (mainWindow) mainWindow.show();
  });
  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  const openExternal = (target) => {
    if (/^https?:\/\//i.test(target)) {
      shell.openExternal(target).catch(() => {});
    }
  };
  mainWindow.webContents.setWindowOpenHandler(({ url: target }) => {
    if (!isLocalUrl(target)) openExternal(target);
    return { action: 'deny' };
  });
  mainWindow.webContents.on('will-navigate', (event, target) => {
    if (!isLocalUrl(target)) {
      event.preventDefault();
      openExternal(target);
    }
  });
  mainWindow.webContents.on('did-fail-load', (_event, code, description) => {
    logLine('ERROR', `TurnAround window failed to load (${code} ${description})`);
    if (mainWindow && !mainWindow.isVisible()) mainWindow.show();
  });

  mainWindow.loadURL(baseUrl);
}

function setupUpdates() {
  if (!app.isPackaged) return;
  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.on('error', (error) => {
    logLine('WARN', `Update check failed: ${error?.message || error}`);
  });
  autoUpdater.on('update-downloaded', (info) => {
    const choice = dialog.showMessageBoxSync(mainWindow, {
      type: 'info',
      buttons: ['Restart now', 'Later'],
      defaultId: 0,
      cancelId: 1,
      title: 'TurnAround update ready',
      message: `TurnAround ${info.version} is ready to install.`,
      detail: 'Restart TurnAround to use the new version. Your career file is kept.',
    });
    if (choice === 0) {
      stopServer();
      setImmediate(() => autoUpdater.quitAndInstall());
    }
  });
  const check = () => {
    autoUpdater.checkForUpdates().catch((error) => {
      logLine('WARN', `Update check failed: ${error?.message || error}`);
    });
  };
  setTimeout(check, 8000);
  updateTimer = setInterval(check, UPDATE_INTERVAL_MS);
}

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (!mainWindow) return;
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.show();
    mainWindow.focus();
  });

  app.whenReady().then(async () => {
    if (process.platform === 'win32') app.setAppUserModelId('com.turnaround.app');
    Menu.setApplicationMenu(null);
    try {
      const port = await startServer();
      logLine('INFO', `TurnAround ${app.getVersion()} started at http://127.0.0.1:${port}`);
      createWindow(port);
      setupUpdates();
    } catch (error) {
      const message = error?.message || String(error);
      logLine('ERROR', message);
      dialog.showErrorBox('TurnAround could not start', `${message}\n\nLog file: ${path.join(app.getPath('userData'), 'main.log')}`);
      app.quit();
    }
  });

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0 && serverPort) createWindow(serverPort);
  });
  app.on('window-all-closed', () => {
    app.quit();
  });
  app.on('before-quit', () => {
    if (updateTimer) clearInterval(updateTimer);
    stopServer();
  });
  app.on('will-quit', () => {
    stopServer();
  });
  process.on('exit', () => {
    stopServer();
  });
}
