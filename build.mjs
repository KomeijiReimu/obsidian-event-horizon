import { build } from 'esbuild';
import { copyFile, mkdir, readFile, rm } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';

if (process.argv.includes('--package')) {
  const { id, version } = JSON.parse(await readFile('manifest.json', 'utf8'));
  const dir = `dist/${id}`;
  await rm(dir, { recursive: true, force: true });
  await mkdir(dir, { recursive: true });
  const shared = ['manifest.json', 'styles.css', 'LICENSE', 'NOTICE'];
  for (const file of ['main.js', ...shared]) {
    await copyFile(file, `${dir}/${file}`);
  }
  // Keep the corresponding source and build instructions with each installable ZIP.
  execFileSync('zip', ['-qr', `${dir}/source.zip`, ...shared, 'build.mjs', 'package.json',
    'package-lock.json', 'tsconfig.json', 'README.md', 'README.en.md', 'src', 'tests', 'assets']);
  const zip = `${id}-${version}.zip`;
  await rm(`dist/${zip}`, { force: true });
  execFileSync('zip', ['-r', zip, id], { cwd: 'dist', stdio: 'inherit' });
} else {
  const base = { bundle: true, target: 'chrome116', loader: { '.frag': 'text' }, minify: true };
  const display = await build({ ...base, entryPoints: ['src/display.ts'], write: false, format: 'iife' });
  const notice = await readFile('NOTICE', 'utf8');
  await build({ ...base, entryPoints: ['src/main.ts'], format: 'cjs', outfile: 'main.js',
    banner: { js: `/*!\n${notice.trimEnd()}\n*/` },
    external: ['obsidian'], define: { __DISPLAY_SCRIPT__: JSON.stringify(display.outputFiles[0].text) } });
}
