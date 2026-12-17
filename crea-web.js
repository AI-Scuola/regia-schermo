// Crea dist/web: la webapp, fatta solo di file statici da pubblicare su un sito https.
import fs from 'node:fs';

const OUT = 'dist/web';
fs.rmSync(OUT, { recursive: true, force: true });
fs.cpSync('web', OUT, { recursive: true });
fs.cpSync('public/font', `${OUT}/font`, { recursive: true });
for (const f of ['public/stile.css', 'public/logo.png', 'public/schermo.css', 'public/calendario.js', 'foglio.js']) {
  fs.copyFileSync(f, `${OUT}/${f.split('/').pop()}`);
}
console.log(`${OUT}: ${fs.readdirSync(OUT).length} elementi`);
