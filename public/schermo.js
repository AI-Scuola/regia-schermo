const $ = id => document.getElementById(id);
const video = $('tv'), cal = $('cal');
let state = null, events = [], clientId = null, tvReady = false;

// ---------- Transizioni ----------
// Ogni transizione descrive il calendario nascosto e visibile; "tv" muove anche il video.
const SLATS = 8;
const slats = open => {
  const points = [];
  for (let i = 0; i < SLATS; i++) {
    const left = i * 100 / SLATS, right = left + (open ? 100 / SLATS + .1 : 0);
    points.push(`${left}% 100%`, `${left}% 0%`, `${right}% 0%`, `${right}% 100%`);
  }
  return `polygon(${points.join(',')})`;
};
const transitions = {
  cerchio: {
    hidden: { clipPath: 'circle(0% at 50% 50%)' },
    shown: { clipPath: 'circle(75% at 50% 50%)' },
  },
  lamelle: { hidden: { clipPath: slats(false) }, shown: { clipPath: slats(true) } },
  scorrimento: {
    hidden: { transform: 'translateY(100%)' }, shown: { transform: 'translateY(0)' },
    tv: [{ transform: 'translateY(0)' }, { transform: 'translateY(-100%)' }],
  },
  diagonale: {
    hidden: { clipPath: 'polygon(-40% 0%, -40% 0%, -80% 100%, -80% 100%)' },
    shown: { clipPath: 'polygon(-40% 0%, 140% 0%, 100% 100%, -80% 100%)' },
  },
};
// Le posizioni pari e dispari si scambiano, così ognuna si vede sia in entrata sia in uscita.
const ORDER = ['cerchio', 'lamelle', 'scorrimento', 'diagonale', 'lamelle', 'cerchio', 'diagonale', 'scorrimento'];
let calShown = true, turn = 0, running = [];

function showCalendar(show) {
  if (show === calShown) return;
  calShown = show;
  const t = transitions[ORDER[turn++ % ORDER.length]];
  const options = { duration: 1100, easing: 'cubic-bezier(.7, 0, .25, 1)', fill: 'both' };
  const ordered = frames => show ? frames : [...frames].reverse();
  for (const a of running) a.cancel();
  cal.classList.add('on');
  const main = cal.animate(ordered([t.hidden, t.shown]), options);
  running = [main];
  if (t.tv) running.push(video.animate(ordered(t.tv), options));
  const mine = running;
  main.onfinish = () => {
    cal.classList.toggle('on', show);
    for (const a of mine) a.cancel();
  };
}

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
    hls.on(Hls.Events.ERROR, (_, d) => { if (d.fatal) failTv(); });
    hls.loadSource(data.url);
    hls.attachMedia(video);
  } catch { failTv(); }
}
function failTv() {
  setTv(false);
  clearTimeout(retry);
  retry = setTimeout(startTv, 8000);
}
function setTv(ok) {
  if (tvReady !== ok) { tvReady = ok; applyScene(); }
  report();
}
let reported = null;
function report() {
  const tv = tvReady ? 'ok' : 'errore';
  if (!clientId || reported === tv) return;
  reported = tv;
  fetch('/api/report', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: clientId, tv }) })
    .catch(() => { reported = null; });
}
// Sorveglia la riproduzione: se l'immagine si ferma, richiede un nuovo indirizzo alla Rai.
setInterval(() => {
  if (video.currentTime !== lastTime) {
    lastTime = video.currentTime;
    lastMove = Date.now();
    if (video.readyState >= 3) setTv(true);
  } else if (Date.now() - lastMove > 20000) {
    setTv(false);
    startTv();
  }
}, 1000);

// ---------- Calendario ----------
const pad = n => String(n).padStart(2, '0');
const hhmm = d => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
const dayKey = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const longDate = d => d.toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' });
const minutes = t => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
const el = (tag, text, cls) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
};
const row = (...children) => { const li = el('li'); li.append(...children); return li; };

function inWords(min) {
  if (min < 60) return min <= 1 ? 'un minuto' : `${min} minuti`;
  const h = Math.floor(min / 60), m = min % 60;
  return (h === 1 ? 'un’ora' : `${h} ore`) + (m ? ` e ${m} min` : '');
}

/** Riduce i testi finché entrano; se non basta toglie le ultime righe e dice quante sono. */
function fitText(box, list = box) {
  const overflows = () => box.scrollHeight > box.clientHeight + 1;
  box.style.setProperty('--f', 1);
  for (let f = 1; overflows() && f > .62; f -= .04) box.style.setProperty('--f', f.toFixed(2));
  let hidden = 0, more = null;
  while (overflows() && list.children.length > (more ? 2 : 1)) {
    (more ? more.previousElementSibling : list.lastElementChild).remove();
    hidden++;
    if (!more) list.append(more = el('li'));
    more.textContent = hidden === 1 ? 'e un altro impegno' : `e altri ${hidden} impegni`;
  }
}

function heroOne(status, detail, title, place) {
  const s = el('p', null, 'status');
  if (status) s.append(el('b', status));
  s.append(detail);
  const t = el('p', title, 'big');
  t.style.setProperty('--size', `${title.length <= 22 ? 148 : title.length <= 45 ? 112 : title.length <= 80 ? 84 : 66}px`);
  $('hero').replaceChildren(s, t, ...(place ? [el('p', place, 'place')] : []));
  fitText($('hero'));
}
function heroMany(status, detail, list, note) {
  const s = el('p', null, 'status'), ul = el('ul', null, 'many');
  s.append(el('b', status), detail);
  ul.append(...list.map(e => {
    const side = el('span', e.location ? `${e.location} ` : '');
    if (note(e)) side.append(el('i', note(e)));
    return row(el('strong', e.title), side);
  }));
  $('hero').replaceChildren(s, ul);
  fitText($('hero'), ul);
}

let drawn = '';
function render() {
  const now = new Date(), t = now.getHours() * 60 + now.getMinutes();
  $('clock').textContent = hhmm(now);
  const signature = JSON.stringify([dayKey(now), t, events, state?.calendar]);
  if (signature === drawn) return;
  drawn = signature;

  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  $('today-date').textContent = longDate(now);
  $('tomorrow-date').textContent = longDate(next);
  $('demo').hidden = state?.calendar.source !== 'esempio';

  const today = events.filter(e => e.date === dayKey(now));
  const untimed = today.filter(e => !e.start);
  const timed = today.filter(e => e.start).map(e => ({ ...e, from: minutes(e.start), to: e.end ? minutes(e.end) : minutes(e.start) + 60 }));
  const current = timed.filter(e => e.from <= t && e.to > t);
  const future = timed.filter(e => e.from > t);
  let later = future;

  // La lista in basso va riempita prima: lo spazio che resta è del riquadro principale.
  const upNext = !current.length && future.length ? future.filter(e => e.from === future[0].from) : [];
  if (upNext.length) later = future.slice(upNext.length);
  const soloUntimed = !current.length && !future.length && untimed.length > 0;
  $('later').replaceChildren(
    ...later.map(e => row(el('b', e.start), el('strong', e.title), el('span', e.location))),
    ...(soloUntimed ? [] : untimed.map(e => row(el('b', 'In giornata'), el('strong', e.title), el('span', e.location)))));
  fitText($('later'));

  if (current.length === 1) {
    const e = current[0];
    heroOne('In corso', e.end ? `finisce alle ${e.end}` : `dalle ${e.start}`, e.title, e.location);
  } else if (current.length) {
    heroMany('In corso', `${current.length} attività`, current, e => e.end && `fino alle ${e.end}`);
  } else if (upNext.length === 1) {
    const e = upNext[0];
    heroOne(`Alle ${e.start}`, `tra ${inWords(e.from - t)}`, e.title, [e.location, e.end && `fino alle ${e.end}`].filter(Boolean).join(', '));
  } else if (upNext.length) {
    heroMany(`Alle ${upNext[0].start}`, `tra ${inWords(upNext[0].from - t)}`, upNext, e => e.end && `fino alle ${e.end}`);
  } else if (untimed.length === 1) {
    heroOne('In giornata', '', untimed[0].title, untimed[0].location);
  } else if (untimed.length) {
    heroMany('In giornata', '', untimed, () => '');
  } else if (timed.length) {
    heroOne('', 'Impegni di oggi conclusi', 'A domani', '');
  } else if (state?.calendar.source === 'nessuno') {
    heroOne('', 'Calendario non disponibile', 'Torna tra poco', '');
  } else {
    heroOne('', 'In calendario', 'Nessun impegno', '');
  }

  const tomorrow = events.filter(e => e.date === dayKey(next));
  $('tomorrow-list').replaceChildren(...(tomorrow.length ? tomorrow.map(e => {
    const li = el('li');
    li.append(el('p', e.start ?? 'In giornata'), e.title);
    return li;
  }) : [el('li', state?.calendar.source === 'nessuno' ? 'Calendario non disponibile' : 'Nessun impegno')]));
  fitText($('tomorrow-list'));
}

function fit() {
  const k = Math.min(innerWidth / 1920, innerHeight / 1080);
  $('stage').style.transform = `scale(${k}) translate(-50%, -50%)`;
}
addEventListener('resize', fit);
document.fonts.ready.then(() => { drawn = ''; render(); }); // le misure dipendono dal carattere

// ---------- Collegamento con la regia ----------
const stream = new EventSource('/api/stream?role=schermo');
stream.addEventListener('hello', e => { clientId = JSON.parse(e.data).id; reported = null; report(); });
stream.addEventListener('state', e => { state = JSON.parse(e.data); applyScene(); render(); });
stream.addEventListener('events', e => { events = JSON.parse(e.data); render(); });

// Evita che lo schermo si spenga
const keepAwake = () => document.visibilityState === 'visible' && navigator.wakeLock?.request('screen').catch(() => {});
document.addEventListener('visibilitychange', keepAwake);
keepAwake();

fit();
render();
setInterval(render, 1000);
startTv();
