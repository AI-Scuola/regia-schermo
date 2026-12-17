// Regia di Rai News 24. Rai non consente di mostrarla dentro altri siti: si apre quindi la pagina
// ufficiale di RaiPlay in una finestra e, quando tocca al calendario, gli si apre sopra la nostra.
import { impostazioni } from './dati.js';

const PAGINA = 'https://www.raiplay.it/dirette/rainews24';
const PRIMA_PROVA = 10_000; // il primo calendario arriva presto: se il browser lo blocca, lo si scopre subito
let diretta = null, calendario = null, esterno = null, regole = '';

export const stato = { aperta: false, pronto: false, scena: 'tv', tvPronta: true, fine: null, errore: '' };

const attuali = () => { const { mode, tvSeconds, calSeconds } = impostazioni(); return JSON.stringify([mode, tvSeconds, calSeconds]); };
const posto = p => `popup,left=${p.left},top=${p.top},width=${p.width},height=${p.height}`;
function postoCalendario() {
  if (esterno) return esterno;
  // Senza permesso sugli schermi vale l'ultimo posto in cui il calendario è stato trascinato.
  try { const p = JSON.parse(localStorage.getItem('regia-schermo.posto')); if (p?.width) return p; } catch { /* mai salvato */ }
  return { left: 0, top: 0, width: screen.availWidth, height: screen.availHeight };
}

export function apri(monitor) {
  esterno = monitor && { left: monitor.left, top: monitor.top, width: monitor.width, height: monitor.height };
  diretta = open(PAGINA, 'regia-rai', posto(esterno ?? { left: 0, top: 0, width: 1280, height: 800 }));
  Object.assign(stato, { aperta: !!diretta, pronto: false, scena: 'tv', fine: null, errore: '' });
  return stato.aperta;
}

export function vai(scena) {
  const i = impostazioni();
  stato.errore = '';
  if (scena === 'cal') {
    if (!calendario || calendario.closed) calendario = open('calendario.html', 'regia-calendario', posto(postoCalendario()));
    if (!calendario) {
      stato.errore = 'Il browser ha bloccato il calendario. Premi l’icona dei popup nella barra degli indirizzi, scegli di consentirli sempre per questo sito: riprovo tra pochi secondi';
      Object.assign(stato, { scena: 'tv', fine: Date.now() + 15_000 });
      return;
    }
  } else { calendario?.close(); calendario = null; }
  Object.assign(stato, { scena, fine: i.mode === 'auto' ? Date.now() + i[scena === 'tv' ? 'tvSeconds' : 'calSeconds'] * 1000 : null });
}

export function avvia() {
  stato.pronto = true;
  regole = attuali();
  const { mode } = impostazioni();
  vai(mode === 'cal' ? 'cal' : 'tv');
  if (mode === 'auto') stato.fine = Math.min(stato.fine, Date.now() + PRIMA_PROVA);
}

export function chiudi() {
  calendario?.close();
  diretta?.close();
  diretta = calendario = null;
  Object.assign(stato, { aperta: false, pronto: false, scena: 'tv', fine: null, errore: '' });
}

function controlla() {
  if (!stato.aperta) return;
  if (diretta.closed) return chiudi();
  if (!stato.pronto) return;
  if (regole !== attuali()) {
    regole = attuali();
    const { mode } = impostazioni();
    return vai(mode === 'auto' ? stato.scena : mode);
  }
  // Calendario chiuso a mano: si torna alla diretta senza riaprirlo subito.
  if (stato.scena === 'cal' && calendario?.closed) { vai('tv'); return; }
  if (stato.fine && Date.now() >= stato.fine) vai(stato.scena === 'tv' ? 'cal' : 'tv');
}
// In un worker il tempo resta preciso anche con il pannello ridotto a icona.
new Worker(URL.createObjectURL(new Blob(['setInterval(() => postMessage(0), 250)']))).onmessage = controlla;

addEventListener('beforeunload', e => { if (stato.pronto) e.preventDefault(); });
addEventListener('pagehide', () => calendario?.close());
