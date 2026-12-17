// Crea dist/RegiaSchermo.exe: un solo file con Node.js, librerie e pagine dell'app.
// Serve Node.js 25.5 o successivo, solo per chi compila.
import { build } from 'esbuild';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';

const pages = [...fs.readFileSync('server.js', 'utf8').matchAll(/\['(public\/[^']+)'/g)].map(m => m[1])
  .concat([400, 600, 700].map(p => `public/font/titillium-${p}.woff2`));
const assets = Object.fromEntries([...pages, 'node_modules/hls.js/dist/hls.min.js'].map(f => [f, f]));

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
