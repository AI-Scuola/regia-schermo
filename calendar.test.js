import test from 'node:test';
import assert from 'node:assert/strict';
import { parseCalendar } from './calendar.js';

const ROME = `BEGIN:VTIMEZONE
TZID:Europe/Rome
BEGIN:DAYLIGHT
TZOFFSETFROM:+0100
TZOFFSETTO:+0200
TZNAME:CEST
DTSTART:19700329T020000
RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU
END:DAYLIGHT
BEGIN:STANDARD
TZOFFSETFROM:+0200
TZOFFSETTO:+0100
TZNAME:CET
DTSTART:19701025T030000
RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU
END:STANDARD
END:VTIMEZONE`;
const cal = body => `BEGIN:VCALENDAR\nVERSION:2.0\n${ROME}\n${body}\nEND:VCALENDAR`.replace(/\n/g, '\r\n');
const from = new Date(2026, 11, 14), to = new Date(2026, 11, 20);

test('ricorrenza settimanale iniziata con l’ora legale, con spostata, annullata ed esclusa', () => {
  const list = parseCalendar(cal(`BEGIN:VEVENT
UID:a
SUMMARY:Lezione
DTSTART;TZID=Europe/Rome:20260914T090000
DTEND;TZID=Europe/Rome:20260914T100000
RRULE:FREQ=WEEKLY;BYDAY=MO,TU,WE,TH
EXDATE;TZID=Europe/Rome:20261217T090000
END:VEVENT
BEGIN:VEVENT
UID:a
SUMMARY:Lezione spostata
RECURRENCE-ID;TZID=Europe/Rome:20261215T090000
DTSTART;TZID=Europe/Rome:20261215T150000
DTEND;TZID=Europe/Rome:20261215T160000
END:VEVENT
BEGIN:VEVENT
UID:a
SUMMARY:Lezione
STATUS:CANCELLED
RECURRENCE-ID;TZID=Europe/Rome:20261216T090000
DTSTART;TZID=Europe/Rome:20261216T090000
DTEND;TZID=Europe/Rome:20261216T100000
END:VEVENT`), from, to);
  assert.deepEqual(list.map(e => [e.title, e.start]).sort((a, b) => a[1].localeCompare(b[1])), [
    ['Lezione', '2026-12-14T08:00:00.000Z'],
    ['Lezione spostata', '2026-12-15T14:00:00.000Z'],
  ]);
});

test('evento di più giorni già iniziato e occorrenza portata nella finestra da fuori', () => {
  const list = parseCalendar(cal(`BEGIN:VEVENT
UID:b
SUMMARY:Gita
DTSTART;VALUE=DATE:20261212
DTEND;VALUE=DATE:20261215
END:VEVENT
BEGIN:VEVENT
UID:c
SUMMARY:Consiglio
DTSTART:20261223T140000Z
DTEND:20261223T150000Z
RRULE:FREQ=WEEKLY
END:VEVENT
BEGIN:VEVENT
UID:c
SUMMARY:Consiglio anticipato
RECURRENCE-ID:20261223T140000Z
DTSTART:20261218T140000Z
DTEND:20261218T150000Z
END:VEVENT`), from, to);
  assert.deepEqual(list.map(e => e.title).sort(), ['Consiglio anticipato', 'Gita']);
  assert.equal(list.find(e => e.title === 'Gita').end, '2026-12-15');
});
