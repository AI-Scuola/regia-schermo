const $ = id => document.getElementById(id);
const $$ = sel => document.querySelectorAll(sel);
let state = null, skew = 0, toastTimer;

function toast(msg) {
  $('toast').textContent = msg;
  $('toast').hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { $('toast').hidden = true; }, 6000);
}
async function post(url, body = {}) {
  try {
    const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    if (r.ok) return true;
    toast((await r.json()).error);
  } catch { toast('La regia non risponde: controlla che sia avviata.'); }
  return false;
}
const setValue = (input, v) => { if (document.activeElement !== input) input.value = v; };

function show() {
  const { scene, mode, displays, tv } = state;
  $('onair').dataset.scene = scene;
  $('scene').textContent = scene === 'tv' ? 'Rai News 24' : 'Calendario';
  $('link').textContent = !displays ? 'Nessuno schermo collegato'
    : scene === 'tv' && tv !== 'ok' ? 'Schermo collegato. La TV non è pronta: intanto si vede il calendario'
    : 'In onda sullo schermo';
  $('tv-error').textContent = state.tvError;
  $('tv-error').hidden = !state.tvError;
  for (const b of $$('[data-mode]')) b.setAttribute('aria-pressed', b.dataset.mode === mode);
  for (const f of $$('fieldset')) {
    if (f.contains(document.activeElement)) continue;
    const v = state[f.dataset.key];
    f.querySelector('.m').value = Math.floor(v / 60);
    f.querySelector('.s').value = v % 60;
  }
  setValue($('audio'), state.audio);
  setValue($('volume'), state.volume);
  const c = state.calendar;
  const when = c.at && new Date(c.at).toLocaleString('it-IT', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
  $('cal-status').textContent = {
    esempio: 'Nessun foglio collegato: lo schermo mostra impegni di esempio.',
    foglio: `Foglio collegato: ${c.count === 1 ? "un impegno" : `${c.count} impegni`}, letti il ${when}.`,
    copia: `In uso la copia del ${when}: ${c.count === 1 ? "un impegno" : `${c.count} impegni`}.`,
    nessuno: 'Foglio collegato, ma non ancora leggibile.',
  }[c.source];
  $('cal-error').textContent = c.error && c.source === 'copia' ? `Il foglio collegato non si aggiorna: ${c.error}. Intanto lo schermo usa la copia.` : c.error ?? '';
  $('cal-error').hidden = !c.error;
  $('refresh').hidden = !c.linked;
  $('unlink').hidden = c.source === 'esempio';
  tick();
}
function tick() {
  if (!state) return;
  const bar = document.querySelector('#bar i');
  if (!state.until) {
    $('countdown').textContent = 'Fisso, finché non scegli Alterna';
    bar.style.transform = 'scaleX(1)';
    return;
  }
  const left = Math.max(0, state.until - Date.now() - skew), s = Math.ceil(left / 1000);
  const total = (state.scene === 'tv' ? state.tvSeconds : state.calSeconds) * 1000;
  $('countdown').textContent = `${state.scene === 'tv' ? 'Calendario' : 'Rai News 24'} tra ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  bar.style.transform = `scaleX(${Math.min(1, left / total)})`;
}
setInterval(tick, 250);

for (const b of $$('[data-mode]')) b.onclick = () => post('/api/mode', { mode: b.dataset.mode });
$('switch').onclick = () => post('/api/switch');
for (const f of $$('fieldset')) f.onchange = async () => {
  const total = Number(f.querySelector('.m').value) * 60 + Number(f.querySelector('.s').value);
  if (total < 5) return toast('La durata minima è 5 secondi');
  post('/api/settings', { [f.dataset.key]: total });
};
$('audio').onchange = e => post('/api/settings', { audio: e.target.value });
$('volume').onchange = e => post('/api/settings', { volume: e.target.value });

$('sheet').onsubmit = async e => {
  e.preventDefault();
  if (await post('/api/calendar/link', { url: $('url').value })) e.target.reset();
};
$('refresh').onclick = () => post('/api/calendar/refresh');
$('unlink').onclick = () => post('/api/calendar/unlink');
$('copy').onchange = async e => {
  const file = e.target.files[0];
  if (!file) return;
  let esito = 'La regia non risponde: controlla che sia avviata.', ok = false;
  try {
    const dati = await file.arrayBuffer();
    if (/\.xls[xm]?$/i.test(file.name) || new TextDecoder().decode(dati.slice(0, 2)) === 'PK') {
      esito = 'Questo è un file Excel, non un CSV. Aprilo, scegli "Salva con nome" e il formato CSV, poi carica quello.';
    } else {
      let csv;
      try { csv = new TextDecoder('utf-8', { fatal: true }).decode(dati); }
      catch { csv = new TextDecoder('windows-1252').decode(dati); } // CSV salvato da Excel
      const r = await fetch('/api/calendar/copy', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ csv }) });
      const risposta = await r.json();
      ok = r.ok;
      esito = ok ? `Copia caricata: ${risposta.count === 1 ? "un impegno" : `${risposta.count} impegni`} da "${file.name}".` : `"${file.name}" non caricato. ${risposta.error}.`;
    }
  } catch { /* resta il messaggio predefinito */ }
  $('copy-result').textContent = esito;
  $('copy-result').classList.toggle('ko', !ok);
  $('copy-result').hidden = false;
  e.target.value = '';
};

async function loadScreens() {
  try {
    const r = await fetch('/api/screens');
    if (!r.ok) throw 0;
    const list = await r.json(), sel = $('screens'), chosen = sel.value;
    sel.replaceChildren(...list.map((s, i) => new Option(`${s.primary ? 'Schermo principale' : 'Schermo esterno'} (${s.width}×${s.height})`, i)));
    const ext = list.findIndex(s => !s.primary);
    sel.value = chosen && list[chosen] && list.length > 1 ? chosen : Math.max(ext, 0);
    $('screens-hint').textContent = ext >= 0
      ? 'Lo schermo si apre direttamente sul monitor scelto. Per uscire: Chiudi qui, oppure Alt+F4.'
      : 'Vedo un solo schermo. Collega quello esterno, premi Windows+P e scegli “Estendi”.';
  } catch { $('screens-hint').textContent = `Apri ${location.origin}/schermo sul monitor esterno e premi F11.`; }
}
addEventListener('focus', loadScreens);
loadScreens();
$('open').onclick = () => post('/api/screen/open', { index: Number($('screens').value) });
$('close').onclick = () => post('/api/screen/close');

const stream = new EventSource('/api/stream?role=pannello');
stream.addEventListener('state', e => { state = JSON.parse(e.data); skew = state.now - Date.now(); show(); });
stream.onerror = () => { $('link').textContent = 'Regia non raggiungibile: riavvia Regia Schermo'; };
