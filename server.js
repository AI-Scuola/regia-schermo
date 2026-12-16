import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn, execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';
import { parseCalendar, demoEvents } from './calendar.js';

// Nella versione .exe i file dell'app sono dentro l'eseguibile e i dati stanno accanto a esso.
const sea = process.getBuiltinModule?.('node:sea');
const IS_EXE = sea?.isSea() ?? false;
const ROOT = IS_EXE ? path.dirname(process.execPath) : path.dirname(fileURLToPath(import.meta.url));
const readAppFile = file => IS_EXE ? Buffer.from(sea.getAsset(file)) : fs.readFileSync(path.join(ROOT, file));
const PORT = Number(process.env.PORT) || 4321;
const DATA = process.env.REGIA_DATA || path.join(ROOT, 'dati');
const CONFIG_FILE = path.join(DATA, 'config.json');
const TV_RELINKER = 'https://mediapolis.rai.it/relinker/relinkerServlet.htm?cont=1&output=16';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0 Safari/537.36';
const CALENDAR_REFRESH = 5 * 60_000;

// ---------- Configurazione ----------
fs.mkdirSync(DATA, { recursive: true });
const config = {
  tvSeconds: 300, calSeconds: 60,
  audio: 'tv',           // 'tv' = solo quando si vede la TV, 'sempre', 'muto'
  volume: 80, title: '',
  calendars: [],         // { id, name, url }
};
if (fs.existsSync(CONFIG_FILE)) Object.assign(config, JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf8')));
const saveConfig = () => fs.writeFileSync(CONFIG_FILE, JSON.stringify(config, null, 2));

// ---------- Regia: quale sorgente è in onda ----------
let scene = 'tv', mode = 'auto', until = null, timer = null;

function schedule() {
  clearTimeout(timer);
  until = null;
  if (mode !== 'auto') return;
  const ms = (scene === 'tv' ? config.tvSeconds : config.calSeconds) * 1000;
  until = Date.now() + ms;
  timer = setTimeout(switchScene, ms);
}
function switchScene() {
  scene = scene === 'tv' ? 'cal' : 'tv';
  schedule();
  pushState();
}

// ---------- Calendario ----------
let events = demoEvents(), calendarStatus = {}, refreshing = 0;

async function refreshCalendars() {
  const run = ++refreshing;
  const now = new Date();
  if (!config.calendars.length) {
    events = demoEvents(now);
    calendarStatus = {};
  } else {
    const from = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const to = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 6);
    const status = {}, old = events;
    const lists = await Promise.all(config.calendars.map(async c => {
      try {
        const r = await fetch(c.url, { signal: AbortSignal.timeout(20_000) });
        if (!r.ok) throw new Error(r.status === 404 ? 'Indirizzo non trovato: ricopialo da Google Calendar' : `Google ha risposto ${r.status}`);
        const list = parseCalendar(await r.text(), from, to);
        status[c.id] = { ok: true, count: list.length, at: Date.now() };
        return list.map(e => ({ ...e, calId: c.id }));
      } catch (err) {
        // Senza rete si tengono gli ultimi impegni letti.
        const network = err.name === 'TimeoutError' || err.message === 'fetch failed';
        status[c.id] = { ok: false, error: network ? 'Google Calendar non raggiungibile' : err.message };
        return old.filter(e => e.calId === c.id);
      }
    }));
    if (run !== refreshing) return; // nel frattempo è partita una lettura più recente
    events = lists.flat().map(e => ({ ...e, cal: config.calendars.findIndex(c => c.id === e.calId) }));
    calendarStatus = status;
  }
  events.sort((a, b) => a.start.localeCompare(b.start));
  pushEvents();
  pushState();
}

/** Accetta solo indirizzi iCal di Google Calendar. */
function checkCalendarUrl(value) {
  let u;
  try { u = new URL(String(value).trim().replace(/^webcal:/i, 'https:')); } catch { return null; }
  const ok = u.protocol === 'https:' && u.hostname === 'calendar.google.com'
    && u.pathname.startsWith('/calendar/ical/') && u.pathname.endsWith('.ics');
  return ok ? u.href : null;
}

// ---------- TV ----------
/** Il relinker Rai restituisce un indirizzo a scadenza: va richiesto ogni volta. */
async function resolveTv() {
  const r = await fetch(TV_RELINKER, {
    redirect: 'manual', headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(15_000),
  });
  const url = r.headers.get('location');
  if (!url || !url.includes('.m3u8')) throw new Error('Rai non ha fornito la diretta (disponibile solo dall’Italia)');
  return url;
}

// ---------- Schermo esterno ----------
let screenProcess = null;
const browsers = [
  [process.env.ProgramFiles, 'Google/Chrome/Application/chrome.exe'],
  [process.env['ProgramFiles(x86)'], 'Google/Chrome/Application/chrome.exe'],
  [process.env.LOCALAPPDATA, 'Google/Chrome/Application/chrome.exe'],
  [process.env['ProgramFiles(x86)'], 'Microsoft/Edge/Application/msedge.exe'],
  [process.env.ProgramFiles, 'Microsoft/Edge/Application/msedge.exe'],
].filter(([base]) => base).map(p => path.join(...p));

function listScreens() {
  const ps = 'Add-Type -AssemblyName System.Windows.Forms; ConvertTo-Json -Compress -InputObject @([System.Windows.Forms.Screen]::AllScreens | ForEach-Object { @{ primary=$_.Primary; x=$_.Bounds.X; y=$_.Bounds.Y; width=$_.Bounds.Width; height=$_.Bounds.Height } })';
  return new Promise((resolve, reject) => execFile('powershell.exe', ['-NoProfile', '-Command', ps], { windowsHide: true },
    (err, stdout) => { try { err ? reject(err) : resolve(JSON.parse(stdout)); } catch (e) { reject(e); } }));
}

async function openScreen(index) {
  const screens = await listScreens();
  const s = screens[index] ?? screens.find(x => !x.primary) ?? screens[0];
  const exe = browsers.find(b => fs.existsSync(b));
  if (!exe) throw new Error('Non trovo né Chrome né Edge su questo computer');
  closeScreen();
  const child = spawn(exe, [
    `--user-data-dir=${path.join(DATA, 'browser-schermo')}`,
    '--no-first-run', '--no-default-browser-check', '--disable-session-crashed-bubble',
    '--autoplay-policy=no-user-gesture-required',
    '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding',
    `--window-position=${s.x},${s.y}`, `--window-size=${s.width},${s.height}`,
    '--kiosk', `http://localhost:${PORT}/schermo`,
  ], { stdio: 'ignore' });
  screenProcess = child;
  child.on('error', () => {});
  child.on('exit', () => { if (screenProcess === child) screenProcess = null; });
}
function closeScreen() {
  screenProcess?.kill();
  screenProcess = null;
}

// ---------- Aggiornamenti in tempo reale ----------
const clients = new Map(); // risposta SSE -> { role, tv }

function publicState() {
  const displays = [...clients.values()].filter(c => c.role === 'schermo');
  return {
    scene, mode, until, now: Date.now(),
    tvSeconds: config.tvSeconds, calSeconds: config.calSeconds,
    audio: config.audio, volume: config.volume, title: config.title,
    demo: !config.calendars.length,
    // L'indirizzo segreto non esce mai dal server.
    calendars: config.calendars.map(c => ({ id: c.id, name: c.name, status: calendarStatus[c.id] ?? null })),
    displays: displays.length, tv: displays[0]?.tv ?? null,
  };
}
const send = (res, type, data) => res.write(`event: ${type}\ndata: ${JSON.stringify(data)}\n\n`);
const broadcast = (type, data) => { for (const res of clients.keys()) send(res, type, data); };
const pushState = () => broadcast('state', publicState());
const pushEvents = () => broadcast('events', events);

// ---------- HTTP ----------
const FONT = 'node_modules/@fontsource-variable/bricolage-grotesque/files/bricolage-grotesque-latin-standard-normal.woff2';
const files = {
  '/': ['public/pannello.html', 'text/html; charset=utf-8'],
  '/schermo': ['public/schermo.html', 'text/html; charset=utf-8'],
  '/schermo.css': ['public/schermo.css', 'text/css; charset=utf-8'],
  '/schermo.js': ['public/schermo.js', 'text/javascript; charset=utf-8'],
  '/pannello.css': ['public/pannello.css', 'text/css; charset=utf-8'],
  '/pannello.js': ['public/pannello.js', 'text/javascript; charset=utf-8'],
  '/hls.js': ['node_modules/hls.js/dist/hls.min.js', 'text/javascript; charset=utf-8'],
  '/font.woff2': [FONT, 'font/woff2'],
};
const allowedHosts = new Set([`localhost:${PORT}`, `127.0.0.1:${PORT}`]);

class UserError extends Error {}
const clampInt = (v, min, max, label) => {
  const n = Math.round(Number(v));
  if (!Number.isFinite(n) || n < min || n > max) throw new UserError(`${label}: valore non valido`);
  return n;
};

const actions = {
  '/api/settings'(b) {
    const next = {};
    if ('tvSeconds' in b) next.tvSeconds = clampInt(b.tvSeconds, 5, 86400, 'Durata TV');
    if ('calSeconds' in b) next.calSeconds = clampInt(b.calSeconds, 5, 86400, 'Durata calendario');
    if ('volume' in b) next.volume = clampInt(b.volume, 0, 100, 'Volume');
    if ('audio' in b) {
      if (!['tv', 'sempre', 'muto'].includes(b.audio)) throw new UserError('Audio: valore non valido');
      next.audio = b.audio;
    }
    if ('title' in b) next.title = String(b.title).trim().slice(0, 60);
    const timing = ['tvSeconds', 'calSeconds'].some(k => k in next && next[k] !== config[k]);
    Object.assign(config, next);
    saveConfig();
    if (timing) schedule();
    pushState();
  },
  '/api/mode'(b) {
    if (!['auto', 'tv', 'cal'].includes(b.mode)) throw new UserError('Modalità non valida');
    mode = b.mode;
    if (mode !== 'auto') scene = mode;
    schedule();
    pushState();
  },
  '/api/switch'() {
    mode = 'auto';
    switchScene();
  },
  async '/api/calendars/add'(b) {
    const url = checkCalendarUrl(b.url);
    if (!url) throw new UserError('Serve l’indirizzo in formato iCal di Google Calendar, quello che finisce con .ics');
    if (config.calendars.some(c => c.url === url)) throw new UserError('Questo calendario è già collegato');
    config.calendars.push({ id: randomUUID(), name: String(b.name || '').trim().slice(0, 40) || `Calendario ${config.calendars.length + 1}`, url });
    saveConfig();
    await refreshCalendars();
  },
  async '/api/calendars/remove'(b) {
    config.calendars = config.calendars.filter(c => c.id !== b.id);
    saveConfig();
    await refreshCalendars();
  },
  '/api/calendars/refresh': () => refreshCalendars(),
  '/api/screen/open': b => openScreen(b.index),
  '/api/screen/close': () => closeScreen(),
  '/api/report'(b) {
    for (const c of clients.values()) if (c.id === b.id) c.tv = b.tv === 'ok' ? 'ok' : 'errore';
    pushState();
  },
};

async function readJson(req) {
  let body = '';
  for await (const chunk of req) {
    body += chunk;
    if (body.length > 20_000) throw new UserError('Richiesta troppo grande');
  }
  try { return JSON.parse(body || '{}') ?? {}; } catch { throw new UserError('Richiesta non valida'); }
}

const server = http.createServer(async (req, res) => {
  const json = (code, data) => {
    res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify(data));
  };
  try {
    // Altri siti aperti nel browser non devono poter leggere o comandare l'app.
    if (!allowedHosts.has(req.headers.host)) return json(403, { error: 'Host non ammesso' });
    const url = new URL(req.url, `http://${req.headers.host}`);

    if (req.method === 'POST') {
      const origin = req.headers.origin;
      if ((origin && origin !== url.origin) || !req.headers['content-type']?.startsWith('application/json')) {
        return json(403, { error: 'Richiesta non ammessa' });
      }
      if (!Object.hasOwn(actions, url.pathname)) return json(404, { error: 'Non trovato' });
      await actions[url.pathname](await readJson(req));
      return json(200, { ok: true });
    }
    if (url.pathname === '/api/stream') {
      res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', Connection: 'keep-alive' });
      const client = { role: url.searchParams.get('role'), id: randomUUID(), tv: null };
      clients.set(res, client);
      req.on('close', () => { clients.delete(res); pushState(); });
      send(res, 'hello', { id: client.id });
      send(res, 'events', events);
      return pushState();
    }
    if (url.pathname === '/api/tv') return json(200, { url: await resolveTv() });
    if (url.pathname === '/api/screens') return json(200, await listScreens());
    if (Object.hasOwn(files, url.pathname)) {
      const [file, type] = files[url.pathname];
      res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-cache' });
      return res.end(readAppFile(file));
    }
    json(404, { error: 'Non trovato' });
  } catch (err) {
    if (!(err instanceof UserError)) console.error(err.message);
    if (!res.headersSent) json(err instanceof UserError ? 400 : 502, { error: err.message });
  }
});

const openPanel = () => {
  if (!IS_EXE && !process.argv.includes('--apri')) return;
  spawn('cmd', ['/c', 'start', '', `http://localhost:${PORT}/`], { stdio: 'ignore', windowsHide: true })
    .on('error', () => {}); // se il browser non si apre, l'indirizzo è scritto nella finestra
};
server.on('error', err => {
  if (err.code !== 'EADDRINUSE') throw err;
  console.log('La regia è già avviata (oppure la porta è occupata).');
  openPanel();
  setTimeout(() => process.exit(1), 1000);
});
server.listen(PORT, '127.0.0.1', () => {
  console.log(`\n  Regia Schermo è attiva.\n\n  Pannello:  http://localhost:${PORT}/\n  Schermo:   http://localhost:${PORT}/schermo\n\n  Per spegnere tutto chiudi questa finestra.\n`);
  openPanel();
  schedule();
  refreshCalendars();
  setInterval(refreshCalendars, CALENDAR_REFRESH);
});
