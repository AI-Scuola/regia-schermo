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
  sole: {
    hidden: { clipPath: 'circle(0% at var(--sx) var(--sy))' },
    shown: { clipPath: 'circle(150% at var(--sx) var(--sy))' },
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
const ORDER = ['sole', 'lamelle', 'scorrimento', 'diagonale', 'lamelle', 'sole', 'diagonale', 'scorrimento'];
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
const HOUR = 3600e3;
const pad = n => String(n).padStart(2, '0');
const hhmm = d => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
const dayKey = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const cap = s => s[0].toUpperCase() + s.slice(1);
const el = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
};
const color = e => `c${Math.max(0, e.cal ?? 0) % 5}`;

function inWords(ms) {
  const min = Math.max(1, Math.round(ms / 60000));
  if (min < 60) return min === 1 ? 'un minuto' : `${min} minuti`;
  const h = Math.floor(min / 60), m = min % 60;
  return (h === 1 ? 'un’ora' : `${h} ore`) + (m ? ` e ${m} min` : '');
}

function eventsOn(day) {
  const key = dayKey(day), from = day, to = addDays(day, 1);
  return events.filter(e => e.allDay
    ? e.start <= key && e.end > key
    : new Date(e.start) < to && (new Date(e.end) > from || (e.start === e.end && new Date(e.start) >= from)));
}

function render() {
  const now = new Date(), today = addDays(now, 0);
  const h = now.getHours();
  cal.dataset.sky = h >= 6 && h < 12 ? 'mattina' : h >= 12 && h < 17 ? 'pomeriggio' : h >= 17 && h < 20 ? 'tramonto' : 'notte';

  $('title').textContent = state?.title ?? '';
  $('demo').hidden = !state?.demo;
  $('clock').textContent = hhmm(now);
  $('date').textContent = cap(now.toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' }));

  const all = eventsOn(today);
  const timed = all.filter(e => !e.allDay)
    .map(e => ({ ...e, s: new Date(e.start), e: new Date(e.end) }))
    .sort((a, b) => a.s - b.s || b.e - a.e);
  $('allday').replaceChildren(...all.filter(e => e.allDay).slice(0, 3).map(e => {
    const li = el('li', color(e), e.title);
    li.style.cssText = 'overflow:hidden;text-overflow:ellipsis;white-space:nowrap';
    return li;
  }));

  // In primo piano: ciò che è in corso, altrimenti il prossimo impegno.
  const current = timed.filter(e => e.s <= now && e.e > now).at(-1);
  const upcoming = timed.find(e => e.s > now);
  const main = current ?? upcoming;
  let what, when, where = '';
  if (main) {
    what = main.title;
    when = current ? `In corso, finisce tra ${inWords(main.e - now)}` : `Alle ${hhmm(main.s)}, tra ${inWords(main.s - now)}`;
    where = main.location.replace(/https?:\/\/\S+/g, '').trim(); // niente link di riunioni su uno schermo pubblico
  } else {
    when = timed.length ? 'Impegni di oggi conclusi' : 'Oggi';
    what = timed.length ? 'A domani' : 'Giornata libera';
  }
  $('when').textContent = when;
  $('what').textContent = what;
  $('what').classList.toggle('long', what.length > 26);
  $('where').textContent = where;

  // Linea del giorno: dalle 8 alle 18, più larga se serve.
  const dayEnd = +addDays(today, 1);
  let from = 8, to = 18;
  for (const e of timed) {
    from = Math.min(from, e.s < today ? 0 : e.s.getHours());
    to = Math.max(to, +e.e >= dayEnd ? 24 : Math.ceil(e.e.getHours() + e.e.getMinutes() / 60));
  }
  const hours = d => +d >= dayEnd ? 24 : d < today ? 0 : d.getHours() + d.getMinutes() / 60;
  const W = 1740, x = v => (v - from) / (to - from) * W;

  // Impegni sovrapposti: ogni gruppo si divide in righe.
  const lanes = [];
  let group = [], groupEnd = 0;
  const close = () => { for (const g of group) g.rows = lanes.length; group = []; lanes.length = 0; };
  for (const e of timed) {
    if (group.length && +e.s >= groupEnd) close();
    let i = lanes.findIndex(end => end <= +e.s);
    if (i < 0) i = lanes.length;
    lanes[i] = +e.e;
    e.row = i;
    groupEnd = group.length ? Math.max(groupEnd, +e.e) : +e.e;
    group.push(e);
  }
  close();

  const nodes = timed.map(e => {
    const left = x(hours(e.s)), width = Math.max(x(hours(e.e)) - left - 6, 14);
    const height = 180 / e.rows;
    const box = el('div', `ev ${color(e)}${e.e <= now ? ' past' : ''}`);
    box.style.cssText = `left:${left}px;width:${width}px;top:${e.row * height}px;height:${height - (e.row < e.rows - 1 ? 6 : 0)}px;--lines:${e.rows > 1 ? 1 : 3}`;
    if (width < 190) box.classList.add('narrow');
    if (e.rows > 2) { box.style.fontSize = '22px'; box.style.paddingBlock = '2px'; }
    if (width >= 90) {
      box.append(el('span', '', e.title));
      if (e.rows < 3 && width >= 150) box.append(el('small', '', `${hhmm(e.s)}–${hhmm(e.e)}`));
    }
    return box;
  });
  const step = to - from > 14 ? 2 : 1;
  for (let i = from; i <= to; i += step) {
    const t = el('span', 'hour', i);
    t.style.left = `${x(i)}px`;
    nodes.push(t);
  }
  const t = h + now.getMinutes() / 60, visible = t >= from && t <= to;
  if (visible) {
    const line = el('div');
    line.id = 'now';
    line.style.left = `${x(t)}px`;
    nodes.push(line);
  }
  $('day').replaceChildren(...nodes);

  // Il sole sta sopra l'ora attuale e percorre un arco durante la giornata.
  const p = Math.min(1, Math.max(0, (t - from) / (to - from)));
  const sx = 90 + p * W, sy = 590 - Math.sin(p * Math.PI) * 260;
  $('sun').style.left = `${sx}px`;
  $('sun').style.top = `${sy}px`;
  const k = Math.min(innerWidth / 1920, innerHeight / 1080);
  cal.style.setProperty('--sx', `${innerWidth / 2 + (sx - 960) * k}px`);
  cal.style.setProperty('--sy', `${innerHeight / 2 + (sy - 540) * k}px`);

  // Prossimi quattro giorni
  $('next').replaceChildren(...[1, 2, 3, 4].map(n => {
    const day = addDays(now, n), box = el('div'), ul = el('ul');
    const list = eventsOn(day).sort((a, b) => b.allDay - a.allDay || a.start.localeCompare(b.start));
    box.append(el('h3', '', n === 1 ? 'Domani' : cap(day.toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric' }))), ul);
    const max = list.length > 4 ? 3 : 4;
    for (const e of list.slice(0, max)) {
      const li = el('li');
      if (!e.allDay && new Date(e.start) >= day) li.append(el('time', '', hhmm(new Date(e.start))));
      li.append(el('span', '', e.title));
      ul.append(li);
    }
    if (list.length > max) ul.append(el('li', '', `e altri ${list.length - max}`));
    if (!list.length) ul.append(el('li', '', 'Nessun impegno'));
    return box;
  }));
}

function fit() {
  const k = Math.min(innerWidth / 1920, innerHeight / 1080);
  $('stage').style.transform = `scale(${k}) translate(-50%, -50%)`;
  render();
}
addEventListener('resize', fit);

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
setInterval(render, 5000);
startTv();
