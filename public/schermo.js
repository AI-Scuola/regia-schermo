import { showCalendar, setCalendar } from './calendario.js';

const $ = id => document.getElementById(id);
const video = $('tv');
let state = null, events = [], clientId = null, tvReady = false;

// ---------- Regia ----------
function applyScene() {
  if (!state) return;
  // Se la TV non è disponibile resta visibile il calendario: mai uno schermo nero.
  const showCal = state.scene === 'cal' || !tvReady;
  showCalendar(showCal);
  video.volume = state.volume / 100;
  const silent = state.audio === 'muto' || (state.audio === 'tv' && showCal);
  video.muted = silent || soundBlocked;
  $('sound').hidden = silent || !soundBlocked;
}

// ---------- TV ----------
let hls = null, retry = null, lastTime = 0, lastMove = Date.now(), soundBlocked = false;

async function play() {
  try { await video.play(); } catch (err) {
    if (err.name !== 'NotAllowedError') return;
    soundBlocked = true; // il browser chiede un clic prima di far sentire l'audio
    video.muted = true;
    applyScene();
    video.play().catch(() => {});
  }
}
$('sound').onclick = () => { soundBlocked = false; applyScene(); play(); };

async function startTv() {
  clearTimeout(retry);
  hls?.destroy();
  hls = null;
  lastMove = Date.now();
  try {
    const r = await fetch('/api/tv');
    const data = await r.json();
    if (!r.ok) throw new Error(data.error);
    hls = new Hls({ backBufferLength: 30, liveSyncDurationCount: 3 });
    hls.on(Hls.Events.MANIFEST_PARSED, play);
    hls.on(Hls.Events.ERROR, (_, d) => { if (d.fatal) failTv(true); });
    hls.loadSource(data.url);
    hls.attachMedia(video);
  } catch { failTv(); }
}
function failTv(video = false) {
  videoBloccato = video;
  setTv(false);
  clearTimeout(retry);
  retry = setTimeout(startTv, 8000);
}
function setTv(ok) {
  if (tvReady !== ok) { tvReady = ok; applyScene(); }
  report();
}
let reported = null, videoBloccato = false;
function report() {
  const tv = tvReady ? 'ok' : 'errore', esito = tv + videoBloccato;
  if (!clientId || reported === esito) return;
  reported = esito;
  fetch('/api/report', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: clientId, tv, video: videoBloccato }) })
    .catch(() => { reported = null; });
}
// Sorveglia la riproduzione: se l'immagine si ferma, richiede un nuovo indirizzo alla Rai.
setInterval(() => {
  if (video.currentTime !== lastTime) {
    lastTime = video.currentTime;
    lastMove = Date.now();
    if (video.readyState >= 3) { videoBloccato = false; setTv(true); }
  } else if (Date.now() - lastMove > 20000) {
    setTv(false);
    startTv();
  }
}, 1000);

// ---------- Collegamento con la regia ----------
const stream = new EventSource('/api/stream?role=schermo');
stream.addEventListener('hello', e => { clientId = JSON.parse(e.data).id; reported = null; report(); });
stream.addEventListener('state', e => { state = JSON.parse(e.data); applyScene(); setCalendar(events, state.calendar.source); });
stream.addEventListener('events', e => { events = JSON.parse(e.data); setCalendar(events, state?.calendar.source); });

startTv();
