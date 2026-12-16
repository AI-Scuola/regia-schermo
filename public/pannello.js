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
  for (const b of $$('[data-mode]')) b.setAttribute('aria-pressed', b.dataset.mode === mode);
  for (const f of $$('fieldset')) {
    if (f.contains(document.activeElement)) continue;
    const v = state[f.dataset.key];
    f.querySelector('.m').value = Math.floor(v / 60);
    f.querySelector('.s').value = v % 60;
  }
  setValue($('audio'), state.audio);
  setValue($('volume'), state.volume);
  setValue($('title'), state.title);
  $('calendars').replaceChildren(...(state.calendars.length ? state.calendars.map(c => {
    const li = document.createElement('li'), info = document.createElement('div'), small = document.createElement('small');
    const s = c.status;
    small.textContent = !s ? 'Lettura in corso…' : s.ok ? `Collegato: ${s.count === 1 ? '1 impegno' : `${s.count} impegni`} nei prossimi giorni` : s.error;
    small.classList.toggle('bad', !!s && !s.ok);
    info.append(c.name, small);
    const del = document.createElement('button');
    del.textContent = 'Scollega';
    del.setAttribute('aria-label', `Scollega ${c.name}`);
    del.onclick = () => post('/api/calendars/remove', { id: c.id });
    li.append(info, del);
    return li;
  }) : [Object.assign(document.createElement('li'), { textContent: 'Nessun calendario collegato: lo schermo mostra impegni di esempio.' })]));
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
$('title').onchange = e => post('/api/settings', { title: e.target.value });

$('add').onsubmit = async e => {
  e.preventDefault();
  const button = e.target.querySelector('button');
  button.disabled = true;
  if (await post('/api/calendars/add', { name: $('cal-name').value, url: $('cal-url').value })) e.target.reset();
  button.disabled = false;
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
stream.onerror = () => { $('link').textContent = 'Regia non raggiungibile: riavvia “Avvia Regia”'; };
