// Prove del ripristino con dati inventati. Si lanciano con: node --test
import test from 'node:test';
import assert from 'node:assert/strict';
import { leggiCopia, confrontaCopia, modificheDa, stessoConfronto, creaCopia, differenze } from '../ripristino.js';

const rec = (kind, id, data, deleted = false) => ({ user_id: 'u1', kind, id, data, deleted });
const notturna = (records, extra = {}) => JSON.stringify({ app: 'Diario di Posa', versione: 1, creato: '2026-01-10T02:41:00Z', titolare: 'u1', records, ...extra });
const applica = (attuali, mod) => { const m = new Map(attuali.map(r => [r.kind + '/' + r.id, r])); for (const x of mod) { const k = x.kind + '/' + x.id; if (x.deleted) m.delete(k); else m.set(k, { kind: x.kind, id: x.id, data: x.data }); } return [...m.values()]; };

test('rifiuta i file che non sono copie valide', () => {
  for (const t of ['ciao', '[]', 'null', '{}', '{"app":"Altro","versione":1,"records":[]}', notturna([]), notturna([rec('lavori', 'a', {})], { versione: 2 })]) assert.throws(() => leggiCopia(t), e => !!e.userMsg);
});

test('copia notturna: tornano, cambiano, solo adesso, uguali', () => {
  const copia = leggiCopia(notturna([rec('lavori', 'a', { cliente: 'Rossi', importo: 100 }), rec('lavori', 'b', { y: 2, x: 1 }), rec('clienti', 'c', { nome: 'Verdi' }), rec('clienti', 'morto', { nome: 'X' }, true), rec('cfg', 'notifiche-log', { z: 1 })]));
  const ora = [{ kind: 'lavori', id: 'a', data: { cliente: 'Rossi', importo: 80 } }, { kind: 'lavori', id: 'b', data: { x: 1, y: 2 } }, { kind: 'eventi', id: 'n', data: { titolo: 'Nuovo' } }, { kind: 'cfg', id: 'notifiche-log', data: {} }];
  const c = confrontaCopia(copia, ora);
  assert.deepEqual([c.tornano.map(x => x.id), c.cambiano.map(x => x.id), c.soloOra.map(x => x.id), c.uguale], [['c'], ['a'], ['n'], 1]);
  assert.equal(modificheDa(c).some(m => m.deleted), false);
  assert.deepEqual(modificheDa(c, true).filter(m => m.deleted).map(m => m.id), ['n']);
  assert.deepEqual(differenze(c.cambiano[0].prima, c.cambiano[0].dopo), ['importo: da «80» a «100»']);
});

test('copia scaricata dall\'app: le parti che non contiene non si toccano', () => {
  const copia = leggiCopia(JSON.stringify({ app: 'Diario di Posa', versione: 1, creato: '2026-01-10T10:00:00Z', dati: { lavori: [{ id: 'a', cliente: 'Rossi' }], clienti: [], furgone: {}, listino: null } }));
  const c = confrontaCopia(copia, [{ kind: 'lavori', id: 'a', data: { cliente: 'Rossi' } }, { kind: 'moduli', id: 'm', data: {} }, { kind: 'clienti', id: 'c', data: {} }, { kind: 'cfg', id: 'azienda', data: { a: 1 } }, { kind: 'cfg', id: 'furgone', data: { targa: 'AA' } }]);
  assert.equal(c.uguale, 1);
  assert.deepEqual(c.soloOra.map(x => x.id), ['c', 'furgone']);
});

test('link d\'invito e calendario restano quelli di adesso', () => {
  const copia = leggiCopia(notturna([rec('cfg', 'impostazioni', { ore: 8, accessi: { codice: 'VECCHIO' }, calendario: { path: 'vecchio' } })]));
  const c = confrontaCopia(copia, [{ kind: 'cfg', id: 'impostazioni', data: { ore: 9, accessi: { codice: '' }, calendario: null } }]);
  assert.deepEqual(modificheDa(c)[0].data, { ore: 8, accessi: { codice: '' }, calendario: null });
});

test('avvisa se una firma andrebbe persa', () => {
  const c = confrontaCopia(leggiCopia(notturna([rec('preventivi', 'p', { stato: 'inviato' })])), [{ kind: 'preventivi', id: 'p', data: { stato: 'accettato', firmato: { path: 'x' } } }]);
  assert.equal(c.cambiano[0].perdeFirma, true);
});

test('scarta le schede con un codice non valido e lo dice', () => {
  const copia = leggiCopia(notturna([rec('lavori', '"><img src=x>', {}), rec('lavori', 'ok', {}), null, rec('lavori', 'y', [])]));
  assert.deepEqual([copia.righe.length, copia.scartate], [1, 3]);
});

test('con la copia di sicurezza si torna esattamente a prima', () => {
  const prima = [{ kind: 'lavori', id: 'a', data: { importo: 80 } }, { kind: 'eventi', id: 'n', data: { titolo: 'Nuovo' } }];
  const c1 = confrontaCopia(leggiCopia(notturna([rec('lavori', 'a', { importo: 100 }), rec('clienti', 'c', { nome: 'Verdi' })])), prima);
  const dopo = applica(prima, modificheDa(c1, true));
  const c2 = confrontaCopia(leggiCopia(JSON.stringify(creaCopia(prima, 'u1', '2026-01-11T00:00:00Z'))), dopo);
  const tornato = applica(dopo, modificheDa(c2, true));
  assert.deepEqual(new Set(tornato.map(r => JSON.stringify(r))), new Set(prima.map(r => JSON.stringify(r))));
  assert.equal(stessoConfronto(c1, c2), false); assert.equal(stessoConfronto(c1, c1), true);
});
