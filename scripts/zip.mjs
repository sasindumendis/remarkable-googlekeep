import { spawnSync } from 'node:child_process';
import { mkdir, readFile, rm } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pkg = JSON.parse(await readFile(path.join(root, 'package.json'), 'utf8'));
const releases = path.join(root, 'releases');
await mkdir(releases, { recursive: true });

const outfile = path.join(releases, `remarkable-googlekeep-${pkg.version}.zip`);
await rm(outfile, { force: true });
const result = spawnSync('zip', ['-r', '-q', outfile, '.'], {
  cwd: path.join(root, 'dist'),
  stdio: 'inherit',
});

if (result.status !== 0) {
  console.error('Failed to create zip. Is the `zip` command available?');
  process.exit(result.status ?? 1);
}

console.log(`[zip] ${path.relative(root, outfile)}`);
