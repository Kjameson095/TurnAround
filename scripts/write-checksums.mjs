// Write a SHA256SUMS.txt file for release assets.
// Usage: node scripts/write-checksums.mjs <file> [file...]
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const files = process.argv.slice(2);
if (files.length === 0) {
  console.error('Usage: node scripts/write-checksums.mjs <file> [file...]');
  process.exit(1);
}

const lines = [];
for (const file of files) {
  const full = path.resolve(file);
  if (!fs.existsSync(full)) {
    console.error(`Missing release file: ${file}`);
    process.exit(1);
  }
  const hash = crypto.createHash('sha256').update(fs.readFileSync(full)).digest('hex');
  lines.push(`${hash}  ${path.basename(full)}`);
  console.log(`SHA-256 ${path.basename(full)}: ${hash}`);
}

const outDir = path.dirname(path.resolve(files[0]));
const outFile = path.join(outDir, 'SHA256SUMS.txt');
fs.writeFileSync(outFile, `${lines.join('\n')}\n`);
console.log(`Wrote ${path.relative(process.cwd(), outFile) || outFile}`);
