import { EURONEWS, linkDiretta, impostazioni, salva, calendario, collegaFoglio, aggiornaFoglio, caricaCopia, scollega, alCambio, canale } from './dati.js';
import * as rai from './rai.js';

const $ = id => document.getElementById(id);
const $$ = sel => document.querySelectorAll(sel);
let bloccata = ''; // avviso se il browser non lascia aprire lo schermo
let schermo = null, sentito = 0; // ultimo stato ricevuto dalla finestra dello schermo

// ---------- Schermo ----------
const conRai = () => impostazioni().sorgente === 'rai';
const nomeDiretta = () => conRai() ? 'Rai News 24' : impostazioni().diretta.nome;
function mostraSchermo() {
  if (conRai()) schermo = rai.stato;
  const aperto = conRai() ? rai.stato.aperta : schermo && Date.now() - sentito < 5000, inOnda = aperto && schermo.pronto;
  $('stato').textContent = inOnda ? (schermo.scena === 'tv' && !schermo.tvPronta ? 'La diretta non è pronta: intanto sullo schermo si vede il calendario' : 'In onda sullo schermo') : aperto ? 'Schermo aperto, da avviare' : 'Nessuno schermo aperto';
  $('scena').textContent = inOnda ? (schermo.scena === 'tv' ? nomeDiretta() : 'Calendario') : aperto ? 'Prepara lo schermo' : 'Schermo spento';
  let conto = '';
  if (inOnda && schermo.fine) {
    const s = Math.max(0, Math.ceil((schermo.fine - Date.now()) / 1000));
    conto = `${schermo.scena === 'tv' ? 'Calendario' : nomeDiretta()} tra ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  } else if (inOnda) conto = 'Fisso, finché non scegli di alternare';
  else if (aperto) conto = conRai() ? 'Avvia la diretta nella finestra di RaiPlay e premi F11, poi torna qui' : 'Nella finestra dello schermo premi “Avvia a tutto schermo”';
  $('conto').textContent = conto || bloccata;
  const errore = conRai() ? rai.stato.errore : '';
  if ($('schermo-errore').textContent !== errore) $('schermo-errore').textContent = errore;
  $('schermo-errore').hidden = !errore;
  $('avvia').hidden = !(conRai() && aperto && !inOnda);
  $('apri').hidden = aperto;
  $('chiudi').hidden = !aperto;
  $('cambia').hidden = !inOnda;
  $('guida').hidden = inOnda;
}
canale.onmessage = ({ data }) => {
  if (data.tipo !== 'stato' || conRai()) return;
  schermo = data;
  sentito = Date.now();
  mostraSchermo();
};
setInterval(mostraSchermo, 500);

$('apri').onclick = async () => {
  // Con il permesso del browser la finestra si apre già sul monitor esterno.
  let s = null;
  if (screen.isExtended && window.getScreenDetails) {
    try {
      const d = await getScreenDetails();
      s = d.screens.find(x => !x.isPrimary) ?? null;
    } catch { /* permesso negato: si trascina a mano */ }
  }
  bloccata = '';
  const riuscito = conRai() ? rai.apri(s) : apriSchermo(s);
  if (!riuscito) bloccata = 'Il browser ha bloccato la finestra: consenti i popup per questo sito e riprova';
  mostraSchermo();
};
function apriSchermo(s) {
  const dove = s ? `left=${s.availLeft},top=${s.availTop},width=${s.availWidth},height=${s.availHeight}` : 'width=1280,height=800';
  return !!open('schermo.html', 'regia-schermo', `popup,${dove}`);
}
$('avvia').onclick = () => { rai.avvia(); mostraSchermo(); };
function chiudiSchermo() { canale.postMessage({ tipo: 'chiudi' }); rai.chiudi(); sentito = 0; mostraSchermo(); }
$('chiudi').onclick = chiudiSchermo;
$('cambia').onclick = () => {
  if (conRai()) {
    const altra = rai.stato.scena === 'tv' ? 'cal' : 'tv';
    salva({ mode: 'auto' });
    mostraImpostazioni();
    rai.vai(altra);
    return mostraSchermo();
  }
  // "Cambia adesso" da una sorgente fissa riprende l'alternanza.
  if (impostazioni().mode !== 'auto') { salva({ mode: 'auto' }); mostraImpostazioni(); setTimeout(() => canale.postMessage({ tipo: 'cambia' }), 200); }
  else canale.postMessage({ tipo: 'cambia' });
};

// ---------- Impostazioni ----------
function mostraImpostazioni() {
  const i = impostazioni();
  const { nome, video } = i.diretta;
  $('diretta-stato').textContent = video || nome === 'Diretta' ? 'In uso una diretta di YouTube scelta da te.' : `In uso ${nome} in italiano, da YouTube.`;
  $('euronews').hidden = nome === EURONEWS.nome;
  for (const r of $$('[name=sorgente]')) r.checked = r.value === i.sorgente;
  for (const e of $$('[data-sorgente]')) e.hidden = e.dataset.sorgente !== i.sorgente;
  $('audio').value = i.audio;
  $('volume').value = i.volume;
  for (const r of $$('[name=modo]')) r.checked = r.value === i.mode;
  for (const f of $$('[data-chiave]')) {
    if (f.contains(document.activeElement)) continue;
    f.querySelector('.m').value = Math.floor(i[f.dataset.chiave] / 60);
    f.querySelector('.s').value = i[f.dataset.chiave] % 60;
  }
}
$('audio').onchange = e => salva({ audio: e.target.value });
$('volume').oninput = e => salva({ volume: Number(e.target.value) });
$('diretta').onsubmit = e => {
  e.preventDefault();
  const diretta = linkDiretta($('diretta-link').value);
  $('diretta-errore').textContent = diretta ? '' : 'Serve il link di un video di YouTube: apri la diretta, premi Condividi e copia il link';
  $('diretta-errore').hidden = !!diretta;
  if (!diretta) return;
  salva({ diretta });
  $('diretta-link').value = '';
  mostraImpostazioni();
};
$('euronews').onclick = () => { salva({ diretta: EURONEWS }); mostraImpostazioni(); };
$('sorgenti').onchange = e => { chiudiSchermo(); salva({ sorgente: e.target.value }); mostraImpostazioni(); mostraSchermo(); };
$('modi').onchange = e => salva({ mode: e.target.value });
for (const f of $$('[data-chiave]')) f.onchange = () => {
  const totale = Math.round(Number(f.querySelector('.m').value) * 60 + Number(f.querySelector('.s').value));
  const ok = totale >= 5 && totale <= 86_400;
  $('durata-errore').textContent = ok ? '' : 'Durata non salvata: scegli un valore tra 5 secondi e 24 ore';
  $('durata-errore').hidden = ok;
  if (ok) salva({ [f.dataset.chiave]: totale });
};

// ---------- Calendario ----------
function mostraCalendario(errore) {
  const c = calendario(), n = c.count === 1 ? 'un impegno' : `${c.count} impegni`;
  const quando = c.at && new Date(c.at).toLocaleString('it-IT', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
  $('cal-stato').textContent = {
    esempio: 'Nessun foglio collegato: lo schermo mostra impegni di esempio.',
    foglio: `Foglio collegato: ${n}, letti il ${quando}.`,
    copia: `In uso la copia del ${quando}: ${n}.`,
    nessuno: 'Foglio collegato, ma non ancora leggibile.',
  }[c.source];
  const testo = errore ?? c.error;
  $('cal-errore').textContent = testo ?? '';
  $('cal-errore').hidden = !testo;
  $('aggiorna').hidden = !c.linked;
  $('scollega').hidden = c.source === 'esempio';
}
async function prova(azione) {
  try { await azione(); mostraCalendario(); return true; } catch (err) { mostraCalendario(err.message); return false; }
}
$('foglio').onsubmit = async e => {
  e.preventDefault();
  $('cal-stato').textContent = 'Leggo il foglio…';
  if (await prova(() => collegaFoglio($('link').value))) $('link').value = '';
};
$('aggiorna').onclick = () => { $('cal-stato').textContent = 'Leggo il foglio…'; prova(aggiornaFoglio); };
$('scollega').onclick = () => prova(scollega);
$('copia').onchange = async e => {
  const file = e.target.files[0];
  if (file) await prova(async () => caricaCopia(await file.text()));
  e.target.value = '';
};

alCambio(() => { mostraImpostazioni(); mostraCalendario(); });
mostraImpostazioni();
mostraCalendario();
mostraSchermo();
