// Calendario a sé, che il pannello apre sopra la finestra di RaiPlay e poi chiude.
import { showCalendar, setCalendar } from './calendario.js';
import { calendario, aggiornaFoglio, alCambio } from './dati.js';

const leggi = () => { const c = calendario(); setCalendar(c.events, c.source); };
showCalendar(true);
leggi();
alCambio(leggi);
aggiornaFoglio().then(leggi);
setInterval(leggi, 60_000);
setInterval(() => aggiornaFoglio().then(leggi), 5 * 60_000);

// Ricorda dove è stata messa la finestra, per riaprirla nello stesso posto.
const { screenX, screenY } = window;
setInterval(() => {
  if (window.screenX === screenX && window.screenY === screenY) return;
  localStorage.setItem('regia-schermo.posto', JSON.stringify({ left: window.screenX, top: window.screenY, width: outerWidth, height: outerHeight }));
}, 500);
