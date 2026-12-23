// Build the TurnAround launcher executable for the current platform.
// On Windows this creates build/TurnAround.exe. On Linux/macOS it creates build/TurnAround
// so the same launcher and update flow can be tested locally.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const isWindows = process.platform === 'win32';
const outFile = path.join(root, 'build', isWindows ? 'TurnAround.exe' : 'TurnAround');
const launcherDir = path.join(root, 'build', 'launcher');
const bundleFile = path.join(launcherDir, 'launcher.cjs');
const blobFile = path.join(launcherDir, 'sea-prep.blob');
const seaConfigFile = path.join(launcherDir, 'sea-config.json');
const postjectCli = path.join(root, 'node_modules', 'postject', 'dist', 'cli.js');
const fuse = 'NODE_SEA_FUSE_fce680ab2cc467b6e072b8b5df1996b2';

if (!fs.existsSync(postjectCli)) {
  throw new Error('postject is not installed. Run "npm install" first.');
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
