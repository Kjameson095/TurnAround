// Build the TurnAround launcher executable for the current platform.
// On Windows this creates build/TurnAround.exe. On Linux/macOS it creates build/TurnAround
// so the same launcher and update flow can be tested locally.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import * as ResEdit from 'resedit';
import { LAUNCHER_VERSION } from '../launcher/version.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const isWindows = process.platform === 'win32';
const outFile = path.join(root, 'build', isWindows ? 'TurnAround.exe' : 'TurnAround');
const launcherDir = path.join(root, 'build', 'launcher');
const bundleFile = path.join(launcherDir, 'launcher.cjs');
const blobFile = path.join(launcherDir, 'sea-prep.blob');
const seaConfigFile = path.join(launcherDir, 'sea-config.json');
const postjectCli = path.join(root, 'node_modules', 'postject', 'dist', 'cli.js');
const reseditCli = path.join(root, 'node_modules', 'resedit-cli', 'dist', 'cli.js');
const iconFile = path.join(root, 'public', 'turnaround.ico');
const fuse = 'NODE_SEA_FUSE_fce680ab2cc467b6e072b8b5df1996b2';

if (!fs.existsSync(postjectCli)) {
  throw new Error('postject is not installed. Run "npm install" first.');
}

// Replace the Node.js icon and add Windows file properties before the SEA blob is injected.
// The resource edit happens before injection so the blob stays at the end of the executable.
function applyWindowsResources(exePath) {
  if (!fs.existsSync(reseditCli)) {
    throw new Error('resedit-cli is not installed. Run "npm install" first.');
  }
  if (!fs.existsSync(iconFile)) {
    throw new Error('The logo icon is missing: public/turnaround.ico.');
  }
  const parts = LAUNCHER_VERSION.replace(/^v/, '')
    .split('.')
    .map((part) => Number.parseInt(part, 10));
  if (parts.length !== 3 || parts.some((part) => !Number.isInteger(part) || part < 0 || part > 65_535)) {
    throw new Error(`LAUNCHER_VERSION must look like 1.2.3: ${LAUNCHER_VERSION}`);
  }
  const version = `${parts.join('.')}.0`;
  const edited = path.join(launcherDir, 'TurnAround-res.exe');
  fs.rmSync(edited, { force: true });
  console.log('Adding the TurnAround logo, version and Windows file details...');
  execFileSync(
    process.execPath,
    [
      reseditCli,
      exePath,
      edited,
      '--ignore-signed',
      // Replacing group 1 and adding group 100 keeps the resource section from shrinking,
      // which postject needs for a clean injection. Group 100 becomes the default icon.
      '--delete-groupicon',
      '1',
      '--icon',
      `100,${iconFile}`,
      '--product-name',
      'TurnAround',
      '--file-description',
      'TurnAround airline career launcher',
      '--product-version',
      version,
      '--file-version',
      version,
      '--company-name',
      'TurnAround',
      '--original-filename',
      'TurnAround.exe',
      '--internal-name',
      'TurnAround',
      '--lang',
      '1033',
    ],
    { cwd: root, stdio: ['ignore', 'inherit', 'inherit'] },
  );
  verifyWindowsResources(edited, version);
  fs.copyFileSync(edited, exePath);
  fs.rmSync(edited, { force: true });
}

// Confirm the icon group and version strings are really in the executable before the
// SEA blob is injected. This catches a Node.js layout change that the CLI ignores.
function verifyWindowsResources(exePath, version) {
  const exe = ResEdit.NtExecutable.from(fs.readFileSync(exePath), { ignoreCert: true });
  const resources = ResEdit.NtExecutableResource.from(exe);
  const entries = resources.entries || [];
  const groups = entries.filter((entry) => entry.type === 14);
  const icons = entries.filter((entry) => entry.type === 3);
  const versionEntry = entries.find((entry) => entry.type === 16);
  if (groups.length !== 1 || groups[0].id !== 100) {
    throw new Error(
      `Expected one TurnAround icon group (100) in the launcher, found: ${groups.map((entry) => entry.id).join(', ') || 'none'}.`,
    );
  }
  if (icons.length < 7) {
    throw new Error(`Expected at least 7 icon sizes in the launcher, found ${icons.length}.`);
  }
  if (!versionEntry) {
    throw new Error('The launcher is missing its Windows version details.');
  }
  const versionBin = Buffer.from(versionEntry.bin);
  for (const text of ['TurnAround', 'TurnAround airline career launcher', version]) {
    if (!versionBin.includes(Buffer.from(text, 'utf16le'))) {
      throw new Error(`The launcher version details do not contain "${text}".`);
    }
  }
  console.log('Verified the TurnAround icon and Windows file details in the launcher.');
}

function findSigntool() {
  if (!isWindows) return null;
  try {
    const result = spawnSync('where', ['signtool.exe'], { encoding: 'utf8', timeout: 10_000 });
    if (result.status === 0) {
      const found = result.stdout
        .split(/\r?\n/)
        .map((line) => line.trim())
        .find((line) => line && fs.existsSync(line));
      if (found) return found;
    }
  } catch {
    // Look in the Windows SDK folders below.
  }
  const programFiles = process.env['ProgramFiles(x86)'] || process.env.ProgramFiles;
  if (!programFiles) return null;
  const binRoot = path.join(programFiles, 'Windows Kits', '10', 'bin');
  if (!fs.existsSync(binRoot)) return null;
  let versions = [];
  try {
    versions = fs.readdirSync(binRoot).sort().reverse();
  } catch {
    return null;
  }
  for (const version of versions) {
    for (const arch of ['x64', 'x86', 'arm64']) {
      const candidate = path.join(binRoot, version, arch, 'signtool.exe');
      if (fs.existsSync(candidate)) return candidate;
    }
  }
  return null;
}

fs.rmSync(launcherDir, { recursive: true, force: true });
fs.mkdirSync(launcherDir, { recursive: true });

console.log('Bundling launcher...');
await build({
  entryPoints: [path.join(root, 'launcher', 'main.mjs')],
  outfile: bundleFile,
  bundle: true,
  platform: 'node',
  format: 'cjs',
  target: 'node20',
  logLevel: 'warning',
  banner: {
    js: '// TurnAround launcher bundle. Built from launcher/main.mjs.',
  },
});

const seaConfig = {
  main: bundleFile,
  output: blobFile,
  disableExperimentalSEAWarning: true,
  useSnapshot: false,
  useCodeCache: false,
};
fs.writeFileSync(seaConfigFile, JSON.stringify(seaConfig, null, 2));

console.log('Creating Node single executable blob...');
execFileSync(process.execPath, ['--experimental-sea-config', seaConfigFile], {
  cwd: root,
  stdio: ['ignore', 'inherit', 'inherit'],
});

console.log(`Building ${path.relative(root, outFile)}...`);
fs.mkdirSync(path.dirname(outFile), { recursive: true });
fs.copyFileSync(process.execPath, outFile);
if (!isWindows) fs.chmodSync(outFile, 0o755);

// The official node.exe is Authenticode-signed. postject changes the file, which leaves
// that signature invalid. Remove it first so the result is a cleanly unsigned executable
// (Windows Application Control can refuse a binary with a corrupted signature).
if (isWindows) {
  const signtool = findSigntool();
  if (signtool) {
    console.log('Removing the Node.js signature before injection...');
    try {
      execFileSync(signtool, ['remove', '/s', outFile], { stdio: ['ignore', 'inherit', 'inherit'] });
    } catch {
      console.warn('Could not remove the Node.js signature with signtool; continuing with postject.');
    }
  } else {
    console.warn('signtool was not found; postject will strip or invalidate the Node.js signature.');
  }
  applyWindowsResources(outFile);
}

console.log('Injecting the launcher blob...');
execFileSync(
  process.execPath,
  [postjectCli, outFile, 'NODE_SEA_BLOB', blobFile, '--sentinel-fuse', fuse],
  { cwd: root, stdio: ['ignore', 'inherit', 'inherit'] },
);

// A --version run proves the embedded script starts in the new executable.
const versionOutput = execFileSync(outFile, ['--version'], {
  cwd: root,
  encoding: 'utf8',
  timeout: 30_000,
}).trim();
if (!/^TurnAround launcher /.test(versionOutput)) {
  throw new Error(`The built launcher did not answer --version correctly: ${versionOutput || '(no output)'}`);
}

const size = fs.statSync(outFile).size;
console.log(`Built ${path.relative(root, outFile)} (${(size / (1024 * 1024)).toFixed(1)} MB): ${versionOutput}`);
