// Crea dist/web: la webapp, fatta solo di file statici da pubblicare su un sito https.
import fs from 'node:fs';

const OUT = 'dist/web';
fs.rmSync(OUT, { recursive: true, force: true });
fs.cpSync('web', OUT, { recursive: true });
fs.cpSync('public/font', `${OUT}/font`, { recursive: true });
for (const f of ['public/stile.css', 'public/logo.png', 'public/schermo.css', 'public/calendario.js', 'foglio.js']) {
  fs.copyFileSync(f, `${OUT}/${f.split('/').pop()}`);
}
// calendario.html è schermo.html con il solo calendario.
const schermo = fs.readFileSync('web/schermo.html', 'utf8');
const calendario = schermo.replace(/<body[\s\S]*?(?=<main)/, '<body>\n').replace('schermo.js', 'solo-calendario.js').replace('Regia Schermo: schermo', 'Regia Schermo: calendario');
if (calendario.includes('id="tv"') || !calendario.includes('solo-calendario.js')) throw new Error('schermo.html è cambiato: aggiornare crea-web.js');
fs.writeFileSync(`${OUT}/calendario.html`, calendario);
console.log(`${OUT}: ${fs.readdirSync(OUT).length} elementi`);
