import { context } from 'esbuild';
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { watch as fsWatch } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outdir = path.join(root, 'dist');
const watch = process.argv.includes('--watch');

const pkg = JSON.parse(await readFile(path.join(root, 'package.json'), 'utf8'));

/** Copy static assets and write the manifest with the package version. */
async function copyStatic() {
  await mkdir(path.join(outdir, 'icons'), { recursive: true });

  const manifest = JSON.parse(await readFile(path.join(root, 'src/manifest.json'), 'utf8'));
  manifest.version = pkg.version;
  manifest.description = pkg.description;
  await writeFile(path.join(outdir, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`);

  await cp(path.join(root, 'src/content/content.css'), path.join(outdir, 'content.css'));
  await cp(path.join(root, 'src/popup/popup.html'), path.join(outdir, 'popup.html'));
  await cp(path.join(root, 'src/popup/popup.css'), path.join(outdir, 'popup.css'));
  await cp(path.join(root, 'src/icons'), path.join(outdir, 'icons'), { recursive: true });
}

const copyPlugin = {
  name: 'copy-static',
  setup(build) {
    build.onEnd(async (result) => {
      if (result.errors.length > 0) return;
      await copyStatic();
      console.log('[build] static files copied');
    });
  },
};

const options = {
  absWorkingDir: root,
  bundle: true,
  format: 'iife',
  target: ['chrome120', 'firefox121'],
  minify: !watch,
  sourcemap: watch ? 'inline' : false,
  logLevel: 'info',
};

await rm(outdir, { recursive: true, force: true });
await mkdir(outdir, { recursive: true });

const contexts = await Promise.all([
  context({
    ...options,
    entryPoints: ['src/content/index.ts'],
    outfile: 'dist/content.js',
    plugins: [copyPlugin],
  }),
  context({ ...options, entryPoints: ['src/popup/popup.ts'], outfile: 'dist/popup.js' }),
]);

if (watch) {
  await Promise.all(contexts.map((ctx) => ctx.watch()));
  // esbuild does not watch files that are only copied; watch them here.
  for (const file of ['src/manifest.json', 'src/content/content.css', 'src/popup/popup.html', 'src/popup/popup.css']) {
    fsWatch(path.join(root, file), () => {
      void copyStatic();
    });
  }
  console.log('[build] watching for changes…');
} else {
  await Promise.all(contexts.map((ctx) => ctx.rebuild()));
  await Promise.all(contexts.map((ctx) => ctx.dispose()));
  console.log('[build] done → dist/');
}
