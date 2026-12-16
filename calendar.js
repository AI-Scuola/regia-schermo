import ICAL from 'ical.js';

const pad = n => String(n).padStart(2, '0');
export const localDay = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const icalDay = t => `${t.year}-${pad(t.month)}-${pad(t.day)}`;

/** Espande un file iCal negli eventi compresi tra due Date (ricorrenze incluse). */
export function parseCalendar(text, from, to) {
  const root = new ICAL.Component(ICAL.parse(text));
  for (const tz of root.getAllSubcomponents('vtimezone')) ICAL.TimezoneService.register(tz);

  const fromDay = localDay(from), toDay = localDay(to);
  const out = [];

  const add = (event, start, end) => {
    if (event.component.getFirstPropertyValue('status') === 'CANCELLED') return;
    const base = {
      title: event.summary?.trim() || 'Impegno',
      location: event.location?.trim() || '',
    };
    if (start.isDate) {
      const s = icalDay(start);
      let e = icalDay(end);
      if (e <= s) { const n = start.clone(); n.adjust(1, 0, 0, 0); e = icalDay(n); }
      if (e > fromDay && s < toDay) out.push({ ...base, allDay: true, start: s, end: e }); // fine esclusa
    } else {
      const s = start.toJSDate(), e = end.toJSDate();
      if (s < to && (e > from || (+s === +e && s >= from))) {
        out.push({ ...base, allDay: false, start: s.toISOString(), end: e.toISOString() });
      }
    }
  };

  const masters = [], overrides = new Map();
  for (const c of root.getAllSubcomponents('vevent')) {
    const ev = new ICAL.Event(c, { exceptions: [] });
    if (!ev.startDate) continue;
    if (c.hasProperty('recurrence-id')) {
      if (!overrides.has(ev.uid)) overrides.set(ev.uid, new Set());
      overrides.get(ev.uid).add(ev.recurrenceId.toUnixTime());
      add(ev, ev.startDate, ev.endDate); // occorrenza modificata: vale da sola
    } else masters.push(ev);
  }

  for (const ev of masters) {
    if (!ev.isRecurring()) { add(ev, ev.startDate, ev.endDate); continue; }
    const replaced = overrides.get(ev.uid);
    const it = ev.iterator();
    for (let next, i = 0; i < 20000 && (next = it.next()); i++) {
      if (next.toJSDate() >= to) break;
      if (replaced?.has(next.toUnixTime())) continue;
      const d = ev.getOccurrenceDetails(next);
      add(ev, d.startDate, d.endDate);
    }
  }
  return out;
}

/** Impegni finti, mostrati finché non si collega un calendario vero. */
export function demoEvents(now = new Date()) {
  const at = (day, h, m = 0) =>
    new Date(now.getFullYear(), now.getMonth(), now.getDate() + day, h, m).toISOString();
  const ev = (day, h1, m1, h2, m2, title, location = '', cal = 0) =>
    ({ title, location, cal, allDay: false, start: at(day, h1, m1), end: at(day, h2, m2) });
  const day = n => localDay(new Date(now.getFullYear(), now.getMonth(), now.getDate() + n));
  return [
    { title: 'Settimana della scienza', location: '', cal: 2, allDay: true, start: day(0), end: day(3) },
    ev(0, 8, 0, 9, 50, 'Laboratorio di fisica', 'Aula 12'),
    ev(0, 10, 10, 11, 0, 'Ricevimento famiglie', 'Sala colloqui', 1),
    ev(0, 11, 0, 13, 0, 'Progetto robotica', 'Laboratorio 2', 2),
    ev(0, 12, 0, 12, 45, 'Riunione di dipartimento', 'Biblioteca', 1),
    ev(0, 14, 30, 16, 30, 'Corso di teatro', 'Aula magna', 3),
    ev(0, 17, 0, 18, 30, 'Collegio docenti', 'Aula magna', 1),
    ev(1, 8, 30, 10, 0, 'Verifica di matematica', 'Aula 5'),
    ev(1, 11, 0, 12, 0, 'Incontro con l’autore', 'Biblioteca', 3),
    ev(2, 9, 0, 13, 0, 'Uscita al museo', 'Ritrovo all’ingresso', 2),
    ev(3, 10, 0, 11, 30, 'Prova di evacuazione', 'Tutto l’istituto', 1),
    ev(4, 15, 0, 17, 0, 'Coro d’istituto', 'Aula musica', 3),
  ];
}
