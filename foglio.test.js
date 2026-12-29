import test from 'node:test';
import assert from 'node:assert/strict';
import { leggiCalendario, dividiVoci, leggiVoce, linkFoglio } from './foglio.js';

const voce = t => { const v = leggiVoce(t); return [v.title, v.location, v.start, v.end]; };
const GIORNI = ',LUNEDÌ,MARTEDÌ,MERCOLEDÌ,GIOVEDÌ,VENERDÌ,SABATO,DOMENICA';

test('griglia mensile: date, celle con più righe, numero dimenticato e anno sbagliato', () => {
  const csv = [',TITOLO,,,,,,', ',2027,febbraio,,,,,', GIORNI,
    ',22,23,24,25,,27,28', ',,"- Coro ore 14:30 - 16:30\n- ""Debate"", ore 15-17",,,Gita,,',
    ',Note:,,,,,,', ',,,,,,,', ',2026,agosto,,,,,', GIORNI, ',2,3,4,5,6,7,8', ',Esami,,,,,,'].join('\r\n');
  assert.deepEqual(leggiCalendario(csv).map(e => [e.date, e.title, e.start]), [
    ['2027-02-23', 'Coro', '14:30'], ['2027-02-23', '"Debate"', '15:00'], ['2027-02-26', 'Gita', null], ['2027-08-02', 'Esami', null],
  ]);
  assert.throws(() => leggiCalendario('a,b\n1,2'), /non trovo i mesi/);
});

test('divisione delle voci in una cella', () => {
  const n = t => dividiVoci(t).length;
  assert.equal(n('- Coro ore 14:30 - 16:30          - SCACCHI ore 14:10 - 16:00\n - Gara'), 3);
  assert.equal(n('- OLIMPIADI, aula magna, ore 8:10-10:00 - LABORATORIO ore 14:30 -16:30'), 2);
  assert.equal(n('LABORATORIO, ore 14:30-17:30, aula Info 2\nCORSO, ORE 15-17'), 2);
  assert.equal(n('Conferenza\nore 9:00 - 11:00\naula magna\nclassi quinte'), 1);
  assert.equal(n('- 5A, 5C - conferenza, ore 9:00 - 11:00'), 1);
});

test('orari scritti in modi diversi', () => {
  const o = t => { const v = leggiVoce(t); return [v.start, v.end]; };
  assert.deepEqual(o('LAB ore 14.30 - 16:30'), ['14:30', '16:30']);
  assert.deepEqual(o('Open day ore 17.00/19.30'), ['17:00', '19:30']);
  assert.deepEqual(o('CORSO, ORE 15-17, AULA Info 1'), ['15:00', '17:00']);
  assert.deepEqual(o('teatro, 11.30-13.30, Polivalente'), ['11:30', '13:30']);
  assert.deepEqual(o('Spettacolo 11-13 al Polivalente'), ['11:00', '13:00']);
  assert.deepEqual(o('conferenza, dalle ore 9 alle ore 10.10'), ['09:00', '10:10']);
  assert.deepEqual(o('1A ore 10.05-11.50 e 12.10-14,00: conferenza'), ['10:05', '14:00']);
  assert.deepEqual(o('4A-4C-4D-4E - MARE - dal 3 al 6 MAGGIO'), [null, null]);
  assert.deepEqual(o('Uscita, classi 3C-3D-3E'), [null, null]);
});

test('titoli leggibili e luoghi separati', () => {
  assert.deepEqual(voce('CORSO DI INGLESE B1 PRELIMINARY FOR SCHOOLS, locale 41, ore 14:40 -16:40'), ['Corso di inglese B1 preliminary for schools', 'Locale 41', '14:40', '16:40']);
  assert.deepEqual(voce('Corso di inglese C1 Advanced, locale53, ore 14:30- 17:00'), ['Corso di inglese C1 Advanced', 'Locale 53', '14:30', '17:00']);
  assert.deepEqual(voce('UNITRE - CORSO DI INFORMATICA, ORE 15-17, AULA Info 1'), ['UNITRE - corso di informatica', 'Aula Info 1', '15:00', '17:00']);
  assert.deepEqual(voce('LABORATORIO Mind the AI, ore 14:30-17:30, aula Info 2'), ['Laboratorio Mind the AI', 'Aula Info 2', '14:30', '17:30']);
  assert.deepEqual(voce('LABORATORIO DI INGLESE “LET’S PLAY”  ore 14:30 -16:30'), ['Laboratorio di inglese “Let’s play”', '', '14:30', '16:30']);
  assert.deepEqual(voce('Incontro con i biologi in aula magna, classi 4C LSA, ore 10.00 - 12.00'), ['Incontro con i biologi, classi 4C LSA', 'Aula magna', '10:00', '12:00']);
  assert.equal(leggiVoce('4A ore 8-11; 4E ore 11-14, STAR BENE').title, '4A ore 8-11; 4E ore 11-14, star bene');
});

test('accetta solo link di fogli Google', () => {
  const id = 'a'.repeat(33);
  assert.deepEqual(linkFoglio(`https://docs.google.com/spreadsheets/d/${id}/edit?pli=1&gid=12#gid=12`), { id, gid: '12' });
  assert.deepEqual(linkFoglio(`https://docs.google.com/spreadsheets/d/${id}/edit?usp=sharing`), { id, gid: null });
  assert.equal(linkFoglio(`https://example.com/spreadsheets/d/${id}/edit`), null);
});

test('CSV salvato da Excel: punto e virgola o tabulazione', () => {
  const griglia = [['', 2027, 'febbraio'], GIORNI.split(','), ['', 1, 2, 3, 4, 5, 6, 7], ['', '"Gita, tutto il giorno; pranzo al sacco"']];
  for (const s of [';', '\t']) {
    const [impegno, ...altri] = leggiCalendario(griglia.map(r => r.join(s)).join('\r\n'));
    assert.equal(impegno.date, '2027-02-01');
    assert.match(impegno.title, /^Gita, tutto il giorno; pranzo/);
    assert.equal(altri.length, 0);
  }
});
