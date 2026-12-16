// Crea dist/RegiaSchermo.exe: un solo file con Node.js, librerie e pagine dell'app.
// Serve Node.js 25.5 o successivo, solo per chi compila.
import { build } from 'esbuild';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';

const font = [400, 600, 700].map(p => `node_modules/@fontsource/titillium-web/files/titillium-web-latin-${p}-normal.woff2`);
const pages = fs.readdirSync('public').map(f => `public/${f}`);
const assets = Object.fromEntries([...pages, 'node_modules/hls.js/dist/hls.min.js', ...font].map(f => [f, f]));

fs.mkdirSync('dist', { recursive: true });
await build({
  entryPoints: ['server.js'], outfile: 'dist/server.cjs',
  bundle: true, platform: 'node', format: 'cjs', target: 'node20',
  logOverride: { 'empty-import-meta': 'silent' }, // import.meta non si usa nell'exe
});
fs.writeFileSync('dist/sea.json', JSON.stringify({
  main: 'dist/server.cjs', output: 'dist/RegiaSchermo.exe', assets, disableExperimentalSEAWarning: true,
}));
execFileSync(process.execPath, ['--build-sea', 'dist/sea.json'], { stdio: 'inherit' });
console.log(`dist/RegiaSchermo.exe: ${Math.round(fs.statSync('dist/RegiaSchermo.exe').size / 1e6)} MB`);
