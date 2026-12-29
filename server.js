import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import tls from 'node:tls';
import { spawn, execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';
import { leggiCalendario, linkFoglio, impegniDiEsempio, prossimiGiorni } from './foglio.js';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 4321;
const DATA = process.env.REGIA_DATA || path.join(ROOT, 'dati');
const CONFIG_FILE = path.join(DATA, 'config.json');
const TV_RELINKER = 'https://mediapolis.rai.it/relinker/relinkerServlet.htm?cont=1&output=16';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0 Safari/537.36';
const CALENDAR_REFRESH = 5 * 60_000;
const COPIA = path.join(DATA, 'foglio.csv'); // ultima versione letta: serve se manca la rete

// ---------- Rete ----------
// Le reti scolastiche spesso controllano il traffico con un proprio certificato, installato in Windows
// ma sconosciuto a Node.js: senza questa riga ogni collegamento verrebbe rifiutato.
try { tls.setDefaultCACertificates([...tls.getCACertificates('default'), ...tls.getCACertificates('system')]); } catch { /* Node.js meno recente: resta curl */ }

/** Legge un indirizzo. Se Node.js non riesce a collegarsi riprova con il curl di Windows, che usa la rete come l'installazione. */
async function leggiRete(url, { segui = true } = {}) {
  try {
    const r = await fetch(url, { redirect: segui ? 'follow' : 'manual', headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(15_000) });
    return { status: r.status, type: r.headers.get('content-type') ?? '', location: r.headers.get('location') ?? '', text: await r.text() };
  } catch (err) {
    const motivo = err.cause?.code ?? err.name;
    try { return await leggiConCurl(url, segui); } catch (c) { throw new Error(`${motivo}, curl ${c.code ?? c.message}`); }
  }
}
function leggiConCurl(url, segui) {
  const args = ['--ssl-no-revoke', '-sS', '-m', '20', '-A', UA, ...(segui ? ['-L'] : []), '-w', '\n%{http_code}|%{content_type}|%{redirect_url}', url];
  return new Promise((resolve, reject) => execFile('curl.exe', args, { windowsHide: true, maxBuffer: 20_000_000 }, (err, out) => {
    if (err) return reject(err);
    const i = out.lastIndexOf('\n'), [status, type, ...location] = out.slice(i + 1).split('|');
    resolve({ status: Number(status), type, location: location.join('|'), text: out.slice(0, i) });
  }));
}

// ---------- Configurazione ----------
fs.mkdirSync(DATA, { recursive: true });
const config = {
  tvSeconds: 300, calSeconds: 60,
  audio: 'tv',           // 'tv' = solo quando si vede la TV, 'sempre', 'muto'
  volume: 80,
  foglio: null,          // { id, gid } del foglio Google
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
let events = impegniDiEsempio(), calendarStatus = { source: 'esempio' }, refreshing = 0;

/** Legge il foglio senza accesso: deve essere visibile a chiunque abbia il link. */
async function scaricaFoglio({ id, gid }) {
  const indirizzo = `https://docs.google.com/spreadsheets/d/${id}/export?format=csv`;
  let r;
  try {
    r = await leggiRete(gid ? `${indirizzo}&gid=${gid}` : indirizzo);
    // 400: quella scheda non esiste. Si legge la prima.
    if (r.status === 400 && gid) r = await leggiRete(indirizzo);
  } catch (err) { throw new Error(`Google Fogli non raggiungibile (${err.message})`); }
  if (r.status === 401 || r.status === 403 || (r.status === 200 && !r.type.startsWith('text/csv'))) {
    throw new Error('Il foglio è riservato: va condiviso con “Chiunque abbia il link: Visualizzatore”');
  }
  if (r.status !== 200) throw new Error(r.status === 404 ? 'Foglio non trovato: ricontrolla il link' : `Google ha risposto ${r.status}`);
  return r.text;
}

async function refreshCalendar() {
  const run = ++refreshing;
  let status = { source: 'esempio' }, error = null, impegni = null;
  if (config.foglio) {
    try {
      const csv = await scaricaFoglio(config.foglio);
      impegni = leggiCalendario(csv);
      if (run !== refreshing) return; // nel frattempo è partita una lettura più recente
      fs.writeFileSync(COPIA, csv);
      status = { source: 'foglio', at: Date.now() };
    } catch (err) { error = err.message; }
  }
  if (run !== refreshing) return;
  if (!impegni && fs.existsSync(COPIA)) {
    try {
      impegni = leggiCalendario(fs.readFileSync(COPIA, 'utf8'));
      status = { source: 'copia', at: fs.statSync(COPIA).mtimeMs };
    } catch (err) { error ??= err.message; }
  }
  // Con un foglio collegato ma illeggibile non si mostrano impegni finti.
  if (!impegni && config.foglio) { impegni = []; status = { source: 'nessuno' }; }
  events = prossimiGiorni(impegni ?? impegniDiEsempio());
  calendarStatus = { ...status, error, count: impegni?.length ?? 0 };
  pushEvents();
  pushState();
}

// ---------- TV ----------
/** Il relinker Rai restituisce un indirizzo a scadenza: va richiesto ogni volta. */
async function resolveTv() {
  let r;
  try { r = await leggiRete(TV_RELINKER, { segui: false }); } catch (err) {
    throw new Error(`Questo computer non riesce a collegarsi a mediapolis.rai.it (${err.message})`);
  }
  if (!r.location.includes('.m3u8')) {
    throw new Error(`Al posto del link della diretta è arrivata un’altra risposta (codice ${r.status}): la rete può bloccare mediapolis.rai.it, oppure il collegamento non risulta dall’Italia`);
  }
  return r.location;
}

// ---------- Schermo esterno ----------
let tvError = ''; // perché la diretta non parte, da mostrare nel pannello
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
    audio: config.audio, volume: config.volume,
    calendar: { linked: !!config.foglio, ...calendarStatus },
    displays: displays.length, tv: displays[0]?.tv ?? null, tvError,
  };
}
const send = (res, type, data) => res.write(`event: ${type}\ndata: ${JSON.stringify(data)}\n\n`);
const broadcast = (type, data) => { for (const res of clients.keys()) send(res, type, data); };
const pushState = () => broadcast('state', publicState());
const pushEvents = () => broadcast('events', events);

// ---------- HTTP ----------
const files = {
  '/': ['public/pannello.html', 'text/html; charset=utf-8'],
  '/schermo': ['public/schermo.html', 'text/html; charset=utf-8'],
  '/schermo.css': ['public/schermo.css', 'text/css; charset=utf-8'],
  '/schermo.js': ['public/schermo.js', 'text/javascript; charset=utf-8'],
  '/calendario.js': ['public/calendario.js', 'text/javascript; charset=utf-8'],
  '/pannello.css': ['public/pannello.css', 'text/css; charset=utf-8'],
  '/pannello.js': ['public/pannello.js', 'text/javascript; charset=utf-8'],
  '/hls.js': ['public/hls.min.js', 'text/javascript; charset=utf-8'],
  '/logo.png': ['public/logo.png', 'image/png'],
  ...Object.fromEntries([400, 600, 700].map(p => [`/font/titillium-${p}.woff2`, [`public/font/titillium-${p}.woff2`, 'font/woff2']])),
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
  async '/api/calendar/link'(b) {
    const foglio = linkFoglio(b.url);
    if (!foglio) throw new UserError('Serve il link di un foglio Google, quello che inizia con https://docs.google.com/spreadsheets/');
    // La copia di un altro foglio non deve restare in onda.
    if (config.foglio && config.foglio.id !== foglio.id) fs.rmSync(COPIA, { force: true });
    config.foglio = foglio;
    saveConfig();
    await refreshCalendar();
  },
  async '/api/calendar/copy'(b) {
    const csv = String(b.csv ?? '');
    let impegni;
    try { impegni = leggiCalendario(csv); } catch (err) { throw new UserError(err.message); }
    if (!impegni.length) throw new UserError('Nel file non ci sono impegni');
    fs.writeFileSync(COPIA, csv);
    await refreshCalendar();
    return { count: impegni.length };
  },
  async '/api/calendar/unlink'() {
    config.foglio = null;
    fs.rmSync(COPIA, { force: true });
    saveConfig();
    await refreshCalendar();
  },
  '/api/calendar/refresh': () => refreshCalendar(),
  '/api/screen/open': b => openScreen(b.index),
  '/api/screen/close': () => closeScreen(),
  '/api/report'(b) {
    for (const c of clients.values()) if (c.id === b.id) c.tv = b.tv === 'ok' ? 'ok' : 'errore';
    if (b.tv === 'ok') tvError = '';
    else if (b.video) tvError = 'Il link di Rai è arrivato, ma il video non si carica: la rete può bloccare akamaized.net';
    pushState();
  },
};

async function readJson(req) {
  let body = '';
  for await (const chunk of req) {
    body += chunk;
    if (body.length > 1_000_000) throw new UserError('Richiesta troppo grande');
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
      const extra = await actions[url.pathname](await readJson(req));
      return json(200, { ok: true, ...extra });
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
    if (url.pathname === '/api/tv') {
      try {
        const tv = await resolveTv();
        tvError = '';
        return json(200, { url: tv });
      } catch (err) { tvError = err.message; pushState(); throw err; }
    }
    if (url.pathname === '/api/screens') return json(200, await listScreens());
    if (Object.hasOwn(files, url.pathname)) {
      const [file, type] = files[url.pathname];
      res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-cache' });
      return res.end(fs.readFileSync(path.join(ROOT, file)));
    }
    json(404, { error: 'Non trovato' });
  } catch (err) {
    if (!(err instanceof UserError)) console.error(err.message);
    if (!res.headersSent) json(err instanceof UserError ? 400 : 502, { error: err.message });
  }
});

const openPanel = () => {
  if (!process.argv.includes('--apri')) return;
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
  refreshCalendar();
  setInterval(refreshCalendar, CALENDAR_REFRESH);
});
