// Impostazioni e calendario, conservati solo in questo browser e condivisi tra pannello e schermo.
import { leggiCalendario, linkFoglio, impegniDiEsempio, prossimiGiorni } from './foglio.js';

// Il prefisso serve perché sullo stesso indirizzo possono esserci altre app.
const IMPOSTAZIONI = 'regia-schermo.impostazioni', CALENDARIO = 'regia-schermo.calendario';
// La sorgente predefinita è Rai News 24 (rai.js); questa è quella di YouTube.
// Euronews in italiano: trasmette sempre e consente di essere incorporata in altri siti.
export const EURONEWS = { nome: 'Euronews', canale: 'UC1mX9vuLOYf8fhaXS_KcDRg' };
/** Da un link di YouTube ricava il video o il canale da trasmettere. */
export function linkDiretta(link) {
  let u;
  try { u = new URL(String(link).trim()); } catch { return null; }
  const host = u.hostname.replace(/^(www|m)\./, '');
  if (u.protocol !== 'https:' || !['youtube.com', 'youtu.be'].includes(host)) return null;
  const canale = u.pathname.match(/^\/channel\/(UC[\w-]{22})/)?.[1];
  const video = host === 'youtu.be' ? u.pathname.slice(1) : u.searchParams.get('v') ?? u.pathname.match(/^\/(?:live|embed)\/([^/]+)/)?.[1];
  if (canale) return { nome: 'Diretta', canale };
  return /^[\w-]{11}$/.test(video ?? '') ? { nome: 'Diretta', video } : null;
}

const leggi = chiave => { try { return JSON.parse(localStorage.getItem(chiave)); } catch { return null; } };
const scrivi = (chiave, valore) => localStorage.setItem(chiave, JSON.stringify(valore));

export const canale = new BroadcastChannel('regia-schermo');
/** Avvisa quando l'altra finestra cambia qualcosa. */
export const alCambio = f => addEventListener('storage', e => { if (!e.key || e.key.startsWith('regia-schermo.')) f(); });

export const impostazioni = () => ({ tvSeconds: 300, calSeconds: 60, mode: 'auto', audio: 'tv', volume: 80, sorgente: 'rai', diretta: EURONEWS, foglio: null, ...leggi(IMPOSTAZIONI) });
export const salva = modifiche => scrivi(IMPOSTAZIONI, { ...impostazioni(), ...modifiche });

/** Impegni dei prossimi giorni e stato della lettura. */
export function calendario() {
  const { foglio } = impostazioni(), c = leggi(CALENDARIO) ?? {};
  let impegni = null;
  if (c.csv) try { impegni = leggiCalendario(c.csv); } catch { /* copia inutilizzabile: si comporta come se non ci fosse */ }
  const source = impegni ? (foglio && !c.error && !c.caricata ? 'foglio' : 'copia') : foglio ? 'nessuno' : 'esempio';
  return {
    source, at: c.at, error: c.error ?? null, count: impegni?.length ?? 0, linked: !!foglio,
    // Con un foglio collegato ma illeggibile non si mostrano impegni finti.
    events: prossimiGiorni(impegni ?? (foglio ? [] : impegniDiEsempio())),
  };
}

async function scarica({ id, gid }) {
  let r;
  try {
    r = await fetch(`https://docs.google.com/spreadsheets/d/${id}/export?format=csv&gid=${gid}`, { credentials: 'omit', cache: 'no-store', signal: AbortSignal.timeout(20_000) });
  } catch {
    // Il browser non dice perché la lettura è fallita: un foglio riservato dà lo stesso errore di un link sbagliato.
    throw new Error(navigator.onLine
      ? 'Non riesco a leggere il foglio. Controlla che sia condiviso con “Chiunque abbia il link: Visualizzatore” e che il link sia giusto'
      : 'Questo computer non è connesso a Internet');
  }
  if (!r.ok || !r.headers.get('content-type')?.startsWith('text/csv')) {
    throw new Error('Il foglio è riservato o non esiste. Va condiviso con “Chiunque abbia il link: Visualizzatore”');
  }
  return r.text();
}

export async function aggiornaFoglio() {
  const { foglio } = impostazioni();
  if (!foglio) return;
  let esito;
  try {
    const csv = await scarica(foglio);
    leggiCalendario(csv); // se non è un calendario si ferma qui e resta l'ultima copia buona
    esito = { csv, at: Date.now() };
  } catch (err) { esito = { ...leggi(CALENDARIO), error: err.message }; }
  const ora = impostazioni().foglio;
  if (ora?.id === foglio.id && ora.gid === foglio.gid) scrivi(CALENDARIO, esito); // nel frattempo può essere cambiato
}

export async function collegaFoglio(link) {
  const foglio = linkFoglio(link);
  if (!foglio) throw new Error('Serve il link di un foglio Google, quello che inizia con https://docs.google.com/spreadsheets/');
  const prima = impostazioni().foglio;
  if (prima && (prima.id !== foglio.id || prima.gid !== foglio.gid)) localStorage.removeItem(CALENDARIO);
  salva({ foglio });
  await aggiornaFoglio();
}
export function caricaCopia(csv) {
  if (!leggiCalendario(csv).length) throw new Error('Nel file non ci sono impegni');
  scrivi(CALENDARIO, { csv, at: Date.now(), caricata: true });
}
export function scollega() {
  salva({ foglio: null });
  localStorage.removeItem(CALENDARIO);
}
