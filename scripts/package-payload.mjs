// Package the built TurnAround app into the small zip that the launcher installs.
// The zip contains the server, built web app and production dependencies only.
// Node itself is provided by the launcher executable, so it is not included here.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import AdmZip from 'adm-zip';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);

function argValue(name) {
  const index = args.indexOf(name);
  return index >= 0 && args[index + 1] ? args[index + 1] : null;
}

function platformAssetName(platform, arch) {
  const label = platform === 'win32' ? 'win' : platform === 'darwin' ? 'mac' : platform;
  return `TurnAround-${label}-${arch}.zip`;
}

const assetName = platformAssetName(process.platform, process.arch);
const outArg = argValue('--out');
const outFile = outArg ? path.resolve(root, outArg) : path.join(root, 'build', assetName);
const stageDir = path.join(root, 'build', `.payload-stage-${process.pid}`);

function copy(relative) {
  const source = path.join(root, relative);
  if (!fs.existsSync(source)) throw new Error(`Missing build input: ${relative}. Run "npm run build" first.`);
  fs.cpSync(source, path.join(stageDir, relative), { recursive: true });
}

function runNpmCi() {
  const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
  const result = spawnSync(npm, ['ci', '--omit=dev', '--ignore-scripts', '--no-audit', '--no-fund'], {
    cwd: stageDir,
    stdio: 'inherit',
    shell: process.platform === 'win32',
    env: {
      ...process.env,
      NODE_ENV: 'production',
    },
  });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`npm ci --omit=dev failed with exit code ${result.status}.`);
}

try {
  if (!fs.existsSync(path.join(root, 'dist', 'index.html'))) {
    throw new Error('dist/index.html is missing. Run "npm run build" first.');
  }
  fs.rmSync(stageDir, { recursive: true, force: true });
  fs.mkdirSync(stageDir, { recursive: true });

  for (const relative of ['dist', 'server', 'server.mjs', 'package.json', 'package-lock.json']) {
    copy(relative);
  }

  console.log('Installing production dependencies into the payload...');
  runNpmCi();
  // npm ci needs the lockfile; it is not needed when the server runs.
  fs.rmSync(path.join(stageDir, 'package-lock.json'), { force: true });

  const zip = new AdmZip();
  zip.addLocalFolder(stageDir);
  fs.mkdirSync(path.dirname(outFile), { recursive: true });
  fs.rmSync(outFile, { force: true });
  zip.writeZip(outFile);

  const entries = zip.getEntries();
  const size = fs.statSync(outFile).size;
  const files = entries.filter((entry) => !entry.isDirectory).length;
  console.log(`Packaged ${path.relative(root, outFile)} (${files} files, ${(size / 1024).toFixed(1)} KB)`);
} finally {
  fs.rmSync(stageDir, { recursive: true, force: true });
}
