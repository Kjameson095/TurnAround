// Write build/launcher.json. Existing TurnAround.exe launchers read this asset from the
// latest GitHub release and replace themselves when launcherVersion is newer.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { LAUNCHER_VERSION } from '../launcher/version.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = path.resolve(root, process.argv[2] || 'build');
const manifest = {
  schema: 1,
  launcherVersion: LAUNCHER_VERSION,
  assets: {
    'win32-x64': 'TurnAround.exe',
    'linux-x64': 'TurnAround-linux-x64',
  },
};

fs.mkdirSync(outDir, { recursive: true });
const outFile = path.join(outDir, 'launcher.json');
fs.writeFileSync(outFile, `${JSON.stringify(manifest, null, 2)}\n`);
console.log(`Wrote ${path.relative(root, outFile)} (launcher ${LAUNCHER_VERSION})`);
