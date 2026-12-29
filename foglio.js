// Legge un calendario mensile a griglia da un foglio esportato in CSV:
// una riga con anno e mese, una con i giorni della settimana, poi coppie di righe numeri/testi.

const MESI = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
const pad = n => String(n).padStart(2, '0');
export const chiaveGiorno = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export function leggiCsv(testo, separatore = ',') {
  const righe = [[]];
  let campo = '', virgolette = false;
  for (let i = 0; i < testo.length; i++) {
    const c = testo[i];
    if (virgolette) {
      if (c !== '"') campo += c;
      else if (testo[i + 1] === '"') { campo += '"'; i++; }
      else virgolette = false;
    } else if (c === '"') virgolette = true;
    else if (c === separatore) { righe.at(-1).push(campo); campo = ''; }
    else if (c === '\n') { righe.at(-1).push(campo); campo = ''; righe.push([]); }
    else if (c !== '\r') campo += c;
  }
  righe.at(-1).push(campo);
  return righe;
}

// L'anno scritto nel foglio può essere sbagliato: vale quello in cui il giorno cade nella colonna giusta.
function dataValida(anno, mese, giorno, colonna) {
  for (const a of [anno, anno + 1, anno - 1]) {
    const d = new Date(a, mese, giorno);
    if (d.getMonth() === mese && (d.getDay() + 6) % 7 === colonna) return chiaveGiorno(d);
  }
  return null;
}

const haMesi = righe => righe.some(r => r.some((c, i) => i > 0 && MESI.includes(c.trim().toLowerCase()) && /^20\d\d$/.test(r[i - 1].trim())));

/** Restituisce tutti gli impegni: { date, title, location, start, end } con orari "HH:MM" o null. */
export function leggiCalendario(csv) {
  const testo = csv.replace(/^\uFEFF/, '');
  // Google separa con la virgola, Excel in italiano con il punto e virgola.
  const righe = [',', ';', '\t'].map(s => leggiCsv(testo, s)).find(haMesi) ?? [];
  const impegni = [];
  let mese = null, prima = 0, mesi = 0;
  for (let r = 0; r < righe.length; r++) {
    const celle = righe[r].map(c => c.trim());
    const m = celle.findIndex(c => MESI.includes(c.toLowerCase()));
    if (m > 0 && /^20\d\d$/.test(celle[m - 1])) {
      mese = { anno: Number(celle[m - 1]), indice: MESI.indexOf(celle[m].toLowerCase()) };
      prima = m - 1; // colonna del lunedì
      mesi++;
      continue;
    }
    if (!mese) continue;
    const settimana = Array.from({ length: 7 }, (_, i) => celle[prima + i] ?? '');
    const numeri = settimana.map(c => /^\d{1,2}$/.test(c) ? Number(c) : null);
    const noti = numeri.filter(n => n !== null).length;
    if (!noti || settimana.some((c, i) => c && numeri[i] === null)) continue;
    const rif = numeri.findIndex(n => n !== null);
    const testi = righe[r + 1] ?? [];
    for (let i = 0; i < 7; i++) {
      const testo = (testi[prima + i] ?? '').trim();
      if (!testo) continue;
      const giorno = numeri[i] ?? numeri[rif] + i - rif; // numero dimenticato: si ricava dai vicini
      const date = dataValida(mese.anno, mese.indice, giorno, i);
      if (date) for (const voce of dividiVoci(testo)) impegni.push({ date, ...leggiVoce(voce) });
    }
    r++;
  }
  if (!mesi) throw new Error('Nel foglio non trovo i mesi: controlla che sia la scheda del calendario');
  return impegni;
}

const ORA = String.raw`(\d{1,2})(?:[:.,](\d{2}))?`;
const INTERVALLO = new RegExp([
  String.raw`(?:dalle\s+)?(?:\b(?:ore|orario)\s+)${ORA}\s*(?:[-–/]|alle(?:\s+ore)?)\s*${ORA}(?!\d|[A-Za-z])`,
  String.raw`\bdalle\s+${ORA}\s+alle\s+(?:ore\s+)?${ORA}(?!\d|[A-Za-z])`,
  String.raw`\b(\d{1,2})[:.,](\d{2})\s*[-–/]\s*(\d{1,2})[:.,](\d{2})(?!\d)`,
  String.raw`(?<![\w-])(\d{1,2})()[-–](\d{1,2})()(?![\w-])`,
].join('|'), 'gi');
const INIZIO = /\b(?:ore|orario)\s+(\d{1,2})(?:[:.,](\d{2}))?(?!\d|[A-Za-z])/i;

function intervalli(testo) {
  const trovati = [];
  for (const m of testo.matchAll(INTERVALLO)) {
    const k = [1, 5, 9, 13].find(i => m[i] !== undefined);
    const da = Number(m[k]) * 60 + Number(m[k + 1] || 0), a = Number(m[k + 2]) * 60 + Number(m[k + 3] || 0);
    if (da >= 7 * 60 && a > da && a <= 24 * 60) trovati.push({ da, a, testo: m[0], indice: m.index });
  }
  return trovati;
}

/** Una cella contiene più impegni, separati da trattini, spazi o a capo. */
export function dividiVoci(testo) {
  const voci = [];
  const pezzi = testo.replace(/\r/g, '')
    .replace(/(\d{1,2}[:.,]\d{2}) - (?=[A-ZÀ-Ù])/g, '$1\n- ')
    .split(/(?:^|\n|\s{2,})\s*-\s+/);
  for (const pezzo of pezzi) {
    let voce = '';
    for (const riga of pezzo.split('\n').map(x => x.trim()).filter(Boolean)) {
      // Senza trattino una riga è un nuovo impegno solo se entrambe hanno un orario.
      if (voce && intervalli(voce).length && intervalli(riga).length) { voci.push(voce); voce = riga; }
      else voce = voce ? `${voce}${/[,:;]$/.test(voce) ? '' : ','} ${riga}` : riga;
    }
    if (voce) voci.push(voce);
  }
  return voci;
}

const LUOGO = /(?:,\s*|\s+-\s+|\s+in\s+|\s+al\s+|\s+|^)(aula\s+magna|aula\s+info(?:\s*\d+)?|aula\s+\d\w*|locale\s*\d+|polivalente(?:\s+di)?(?:\s+bussoleno)?|on\s?line)\b/i;
const SIGLE = new Set(['UNITRE', 'UNITO', 'PNRR', 'PCTO', 'INVALSI', 'CLIL']);
const PAROLINE = new Set(['DI', 'IN', 'IL', 'LA', 'LE', 'LO', 'DEL', 'DEI', 'AL', 'AI', 'DA', 'CON', 'PER', 'FOR', 'E', 'SUL', 'UN']);

function minuscole(testo) {
  return testo.replace(/[A-ZÀ-Ù]+(?:[’'][A-ZÀ-Ù]+)?(?![\wà-ù])/g, (p, i) => {
    if (/[\wà-ù]/.test(testo[i - 1] ?? '') || SIGLE.has(p)) return p;
    if (p === 'AI' && /the\s$/i.test(testo.slice(0, i))) return p; // "Mind the AI"
    if (p.length < 4 && !PAROLINE.has(p)) return p;
    const m = p.toLowerCase();
    return /[“"«]$/.test(testo.slice(0, i)) ? m[0].toUpperCase() + m.slice(1) : m;
  });
}
const ore = min => `${pad(Math.floor(min / 60))}:${pad(min % 60)}`;

export function leggiVoce(voce) {
  let testo = voce.replace(/\s+/g, ' ').trim();
  const orari = intervalli(testo);
  let start = null, end = null;
  if (orari.length) {
    start = ore(Math.min(...orari.map(o => o.da)));
    end = ore(Math.max(...orari.map(o => o.a)));
    // Con più orari (per esempio classi a turni) il testo resta intero, altrimenti si perde chi va quando.
    if (orari.length === 1) testo = testo.slice(0, orari[0].indice) + ' ' + testo.slice(orari[0].indice + orari[0].testo.length);
  } else {
    const m = testo.match(INIZIO);
    if (m && Number(m[1]) >= 7 && Number(m[1]) < 24) {
      start = ore(Number(m[1]) * 60 + Number(m[2] || 0));
      testo = testo.replace(m[0], ' ');
    }
  }
  let location = '';
  const l = testo.match(LUOGO);
  if (l) {
    const nome = l[1].replace(/\s+/g, ' ').replace(/(locale)(\d)/i, '$1 $2').toLowerCase()
      .replace(/info/, 'Info').replace(/bussoleno/, 'Bussoleno').replace(/(\d)([a-z])/, (_, n, c) => n + c.toUpperCase());
    location = nome[0].toUpperCase() + nome.slice(1);
    testo = testo.replace(l[0], l[0].startsWith(',') ? ',' : ' ');
  }
  testo = minuscole(testo).replace(/\(\s*\)/g, '').replace(/\s+/g, ' ')
    .replace(/\s+([,;:.)])/g, '$1').replace(/([,:;])(?:\s*[,;:])+/g, '$1').replace(/,\s*circa\b/i, '').replace(/\s+circa$/i, '')
    .replace(/^[\s,;:–-]+|[\s,;:–-]+$/g, '');
  const title = testo ? testo[0].toUpperCase() + testo.slice(1) : 'Impegno';
  return { title, location, start, end };
}

/** Trasforma il link di un foglio Google nell'indirizzo della scheda in CSV. */
export function linkFoglio(valore) {
  let u;
  try { u = new URL(String(valore).trim()); } catch { return null; }
  const id = u.pathname.match(/^\/spreadsheets\/(?:u\/\d+\/)?d\/([\w-]{20,})/)?.[1];
  if (u.protocol !== 'https:' || u.hostname !== 'docs.google.com' || !id) return null;
  const gid = (u.hash + u.search).match(/gid=(\d+)/)?.[1] ?? null; // null: la prima scheda, che non ha per forza il numero 0
  return { id, gid };
}

/** Allo schermo arrivano solo i giorni che servono: oggi, domani e il successivo per il cambio di mezzanotte. */
export function prossimiGiorni(impegni) {
  const ora = new Date();
  const giorni = [0, 1, 2].map(n => chiaveGiorno(new Date(ora.getFullYear(), ora.getMonth(), ora.getDate() + n)));
  return impegni.filter(e => giorni.includes(e.date))
    .sort((x, y) => (x.start ?? '99').localeCompare(y.start ?? '99') || (x.end ?? '').localeCompare(y.end ?? ''));
}

/** Impegni finti, mostrati finché non si collega un foglio. */
export function impegniDiEsempio(ora = new Date()) {
  const giorno = n => chiaveGiorno(new Date(ora.getFullYear(), ora.getMonth(), ora.getDate() + n));
  const imp = (n, start, end, title, location = '') => ({ date: giorno(n), title, location, start, end });
  return [0, 1, 2].flatMap(n => [
    imp(n, '08:00', '09:50', 'Laboratorio di fisica', 'Aula 12'),
    imp(n, '10:10', '11:00', 'Ricevimento famiglie', 'Sala colloqui'),
    imp(n, '11:00', '13:00', 'Progetto robotica', 'Laboratorio 2'),
    imp(n, '14:30', '16:30', 'Corso di teatro', 'Aula magna'),
    imp(n, '17:00', '18:30', 'Collegio docenti', 'Aula magna'),
  ]);
}
