// Finestra per lo schermo esterno: decide lei quando alternare, perché è l'unica sempre visibile.
import { showCalendar, setCalendar } from './calendario.js';
import { impostazioni, calendario, aggiornaFoglio, alCambio, canale } from './dati.js';

const $ = id => document.getElementById(id);
let pronto = false, scena = 'tv', fine = null, regole = '';

// ---------- Diretta ----------
let lettore = null, attiva = '', tvPronta = false, ultimoMovimento = Date.now(), ultimoAvvio = 0, motivo = '';

function caricaDiretta() {
  const { diretta } = impostazioni();
  attiva = JSON.stringify(diretta);
  ultimoAvvio = ultimoMovimento = Date.now();
  motivo = '';
  try { lettore?.destroy(); } catch { /* lettore non ancora pronto */ }
  lettore = null;
  $('tv').innerHTML = '<div id="lettore"></div>';
  segna(false);
  if (!window.YT?.Player) return; // ci pensa onYouTubeIframeAPIReady
  const questo = new YT.Player('lettore', {
    host: 'https://www.youtube-nocookie.com', width: '100%', height: '100%',
    videoId: diretta.video ?? 'live_stream',
    playerVars: { ...(diretta.canale && { channel: diretta.canale }), autoplay: 1, mute: 1, controls: 0, disablekb: 1, fs: 0, rel: 0, playsinline: 1, iv_load_policy: 3, hl: 'it', origin: location.origin },
    events: {
      onReady: () => { lettore = questo; questo.playVideo(); regolaAudio(); },
      onError: ({ data }) => {
        motivo = [101, 150].includes(data) ? 'Il canale non consente di mostrare questa diretta fuori da YouTube: scegline un’altra dal pannello' : 'La diretta non è disponibile in questo momento';
        segna(false);
      },
    },
  });
}
window.onYouTubeIframeAPIReady = caricaDiretta;

function segna(ok) {
  if (ok !== tvPronta) { tvPronta = ok; mostra(); racconta(); }
  const ferma = !ok && Date.now() - ultimoMovimento > 8000;
  $('avviso').textContent = motivo || 'In attesa della diretta: se c’è una pubblicità puoi premere “Salta”. Puoi anche avviare subito: intanto si vedrà il calendario';
  $('avviso').hidden = ok || !(motivo || ferma);
}
let silenzioForzato = false;
function regolaAudio() {
  if (!lettore) return;
  const { audio, volume } = impostazioni();
  lettore.setVolume(volume);
  // Prima dell'avvio resta muta: il browser consente l'audio solo dopo un clic.
  const muto = !pronto || silenzioForzato || audio === 'muto' || (audio === 'tv' && calendarioInOnda());
  if (muto) lettore.mute(); else lettore.unMute();
}
let tempo = -1;
setInterval(() => {
  if (lettore?.getPlayerState) {
    const ora = lettore.getCurrentTime(), stato = lettore.getPlayerState();
    if (stato === 1 && ora !== tempo) { ultimoMovimento = Date.now(); motivo = ''; segna(true); }
    if (stato === 2) { // fermata dal browser: riparte senza audio piuttosto che restare immobile
      if (pronto && !lettore.isMuted()) silenzioForzato = true;
      regolaAudio();
      lettore.playVideo();
    }
    tempo = ora;
  }
  const fermaDa = Date.now() - ultimoMovimento;
  if (fermaDa > 8000) segna(false);
  // Durante la pubblicità di YouTube il tempo della diretta è fermo: ricaricare presto ne farebbe partire altra.
  const attesa = motivo ? 30_000 : 600_000;
  if (fermaDa > 20_000 && Date.now() - ultimoAvvio > attesa) { const m = motivo; caricaDiretta(); motivo = m; }
}, 1000);

// ---------- Regia ----------

// Se la diretta non è disponibile resta visibile il calendario: mai uno schermo nero.
function calendarioInOnda() { return scena === 'cal' || !tvPronta; }
function mostra() { if (pronto) showCalendar(calendarioInOnda()); regolaAudio(); }
const durata = () => impostazioni()[scena === 'tv' ? 'tvSeconds' : 'calSeconds'] * 1000;

function vai(nuova) {
  scena = nuova;
  fine = impostazioni().mode === 'auto' ? Date.now() + durata() : null;
  mostra();
  racconta();
}
function racconta() {
  canale.postMessage({ tipo: 'stato', pronto, scena, tvPronta, fine: pronto ? fine : null, totale: durata() });
}
function applicaRegole() {
  const { mode, tvSeconds, calSeconds } = impostazioni(), nuove = JSON.stringify([mode, tvSeconds, calSeconds]);
  if (!pronto || nuove === regole) return;
  regole = nuove;
  vai(mode === 'auto' ? scena : mode);
}
function leggi() {
  const c = calendario();
  setCalendar(c.events, c.source);
}

function prepara(si) {
  if (pronto === !si) return;
  pronto = !si;
  document.body.classList.toggle('preparazione', si);
  if (si) return racconta();
  regole = '';
  silenzioForzato = false;
  scena = 'tv';
  applicaRegole();
  leggi();
}
$('avvia').onclick = () => {
  // Se il browser non concede lo schermo intero si prosegue in finestra.
  document.documentElement.requestFullscreen({ navigationUI: 'hide' }).catch(() => {});
  prepara(false);
};
document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement) prepara(true); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') prepara(true); });

addEventListener('online', () => { caricaDiretta(); aggiornaFoglio().then(leggi); });

canale.onmessage = ({ data }) => {
  if (data.tipo === 'cambia' && pronto) vai(scena === 'tv' ? 'cal' : 'tv');
  if (data.tipo === 'chiudi') close();
};
alCambio(() => {
  if (JSON.stringify(impostazioni().diretta) !== attiva) caricaDiretta();
  applicaRegole();
  regolaAudio();
  leggi();
});

setInterval(() => {
  if (pronto && fine && Date.now() >= fine) vai(scena === 'tv' ? 'cal' : 'tv');
}, 250);
setInterval(racconta, 1000);
setInterval(leggi, 60_000); // per il cambio di giorno
setInterval(() => aggiornaFoglio().then(leggi), 5 * 60_000);

const api = document.createElement('script');
api.src = 'https://www.youtube.com/iframe_api';
document.head.append(api);

showCalendar(false);
leggi();
racconta();
aggiornaFoglio().then(leggi);
