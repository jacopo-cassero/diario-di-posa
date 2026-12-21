// Ripristino di una copia dei dati: legge il file, lo confronta con i dati di adesso e prepara le modifiche.
// Qui non si salva niente: sono solo calcoli, così si possono provare senza database (prove/ripristino.test.mjs).

export const TIPI_COPIA = [['lavori', 'Pose'], ['interventi', 'Interventi'], ['preventivi', 'Preventivi'], ['clienti', 'Clienti'], ['movimenti', 'Entrate e uscite'],
  ['magazzino', 'Magazzino'], ['eventi', 'Impegni'], ['moduli', 'Moduli compilati'], ['modelli', 'Modelli dei moduli'], ['cartelle', 'Cartelle di lavoro'], ['cfg', 'Impostazioni']];
const NOMI_CFG = { furgone: 'Furgone', listino: 'Listino prezzi', azienda: 'Dati azienda e condizioni', impostazioni: 'Impostazioni e notifiche', prezziMat: 'Prezzi dei materiali', documentiRiv: 'Documenti per i rivenditori', listinoPrec: 'Listino precedente' };
const KINDS = TIPI_COPIA.map(t => t[0]);
const ammesso = (kind, id) => KINDS.includes(kind) && (kind !== 'cfg' || Object.hasOwn(NOMI_CFG, id));
const oggetto = v => !!v && typeof v === 'object' && !Array.isArray(v);
const idValido = id => typeof id === 'string' && /^[\w.:-]{1,120}$/.test(id);
const chiave = r => r.kind + '/' + r.id;
const errore = t => Object.assign(new Error(t), { userMsg: t });
const senzaId = d => { const { id, ...r } = d; void id; return r; };
/** Testo sempre uguale per dati uguali: il database può cambiare l'ordine dei campi. */
const stabile = v => JSON.stringify(v, (k, x) => oggetto(x) ? Object.fromEntries(Object.keys(x).sort().map(c => [c, x[c]])) : x);
const uguali = (a, b) => stabile(a) === stabile(b);

/** Legge una copia: quella notturna (tutte le righe del database) o quella scaricata dall'app. */
export function leggiCopia(testo) {
  let j;
  try { j = JSON.parse(testo); } catch { throw errore('Questo file non è una copia dei dati, oppure è rovinato'); }
  if (!oggetto(j) || j.app !== 'Diario di Posa' || !(Array.isArray(j.records) || oggetto(j.dati))) throw errore('Questo file non è una copia del Diario di Posa');
  if (j.versione !== 1) throw errore('Questa copia è di una versione dell\'app che non conosco');
  const righe = new Map(); let scartate = 0;
  const aggiungi = (kind, id, data) => {
    if (!idValido(id) || !oggetto(data)) { scartate++; return; }
    if (ammesso(kind, id)) righe.set(kind + '/' + id, { kind, id, data });
  };
  let coperti;
  if (Array.isArray(j.records)) {
    coperti = null;   // la copia notturna contiene tutto: quello che manca non c'era
    for (const r of j.records) { if (!oggetto(r)) scartate++; else if (!r.deleted) aggiungi(r.kind, r.id, r.data); }
  } else {
    coperti = new Set();
    for (const kind of KINDS.filter(k => k !== 'cfg')) {
      if (!Array.isArray(j.dati[kind])) continue;
      coperti.add(kind);
      for (const x of j.dati[kind]) { if (oggetto(x)) aggiungi(kind, x.id, senzaId(x)); else scartate++; }
    }
    for (const id of Object.keys(NOMI_CFG)) {
      if (!(id in j.dati)) continue;
      coperti.add('cfg/' + id);
      if (oggetto(j.dati[id]) && Object.keys(j.dati[id]).length) aggiungi('cfg', id, j.dati[id]);
    }
  }
  if (!righe.size) throw errore('Questa copia è vuota: non c\'è niente da ripristinare');
  return { creato: typeof j.creato === 'string' && !isNaN(Date.parse(j.creato)) ? j.creato : '', titolare: typeof j.titolare === 'string' ? j.titolare : '', righe: [...righe.values()], coperti, scartate };
}

const firmato = d => !!(d.firmato || d.firmatoLink || d.stato === 'firmato' || d.stato === 'accettato' || d.esitoCons?.esito === 'accettato' || d.consFirmaRiv);

/** Confronta la copia con i dati di adesso ([{kind, id, data}]). */
export function confrontaCopia(copia, attuali) {
  const ora = new Map(attuali.filter(r => ammesso(r.kind, r.id)).map(r => [chiave(r), r]));
  const nella = new Set(copia.righe.map(chiave));
  const tornano = [], cambiano = [], soloOra = []; let uguale = 0;
  for (const r of copia.righe) {
    const o = ora.get(chiave(r));
    if (!o) { tornano.push({ kind: r.kind, id: r.id, dopo: r.data }); continue; }
    let dopo = r.data;
    // il link d'invito e il calendario in abbonamento restano quelli di adesso: un link vecchio, cambiato apposta, non deve tornare valido
    if (r.kind === 'cfg' && r.id === 'impostazioni') for (const k of ['accessi', 'calendario']) if (k in o.data) dopo = { ...dopo, [k]: o.data[k] };
    if (uguali(senzaId(o.data), senzaId(dopo))) { uguale++; continue; }
    cambiano.push({ kind: r.kind, id: r.id, prima: o.data, dopo, perdeFirma: firmato(o.data) && !firmato(dopo) });
  }
  for (const [k, o] of ora) {
    if (nella.has(k)) continue;
    if (copia.coperti && !copia.coperti.has(o.kind === 'cfg' ? k : o.kind)) continue;   // la copia non dice niente su questa parte
    soloOra.push({ kind: o.kind, id: o.id, prima: o.data });
  }
  return { tornano, cambiano, soloOra, uguale };
}

/** Le modifiche da salvare. Le schede nate dopo la copia si tolgono solo se richiesto. */
export function modificheDa(c, togli = false) {
  return [...[...c.tornano, ...c.cambiano].map(x => ({ kind: x.kind, id: x.id, data: x.dopo, deleted: false })),
    ...(togli ? c.soloOra.map(x => ({ kind: x.kind, id: x.id, data: x.prima, deleted: true })) : [])];
}
/** Vero se due confronti porterebbero alle stesse modifiche (i dati non sono cambiati mentre guardavi l'anteprima). */
export const stessoConfronto = (a, b) => ['tornano', 'cambiano', 'soloOra'].every(k => {
  const n = L => L.map(x => stabile([chiave(x), x.prima ?? null, x.dopo ?? null])).sort();
  return uguali(n(a[k]), n(b[k]));
});

/** La copia di sicurezza dei dati di adesso, nello stesso formato di quella notturna. */
export const creaCopia = (attuali, titolare, quando) => ({ app: 'Diario di Posa', versione: 1, creato: quando, copiaDa: 'prima del ripristino', titolare,
  records: attuali.filter(r => ammesso(r.kind, r.id)).map(r => ({ kind: r.kind, id: r.id, data: r.data, deleted: false })) });

/* ---------- testi per l'anteprima ---------- */
const giorno = s => /^\d{4}-\d{2}-\d{2}$/.test(s || '') ? s.split('-').reverse().join('/') : '';
const corto = (s, n = 60) => { s = String(s ?? '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1) + '…' : s; };
export function nomeScheda(kind, id, d) {
  const nomeCli = typeof d.cliente === 'object' ? d.cliente?.nome : d.cliente;
  const p = { lavori: [nomeCli, d.installato, giorno(d.data)], interventi: [nomeCli, d.descrizione, giorno(d.dataProg || d.data)], preventivi: [d.numero && 'N. ' + d.numero, nomeCli, giorno(d.data)],
    movimenti: [d.fornitore || d.cliente, d.descrizione, giorno(d.data)], eventi: [d.titolo || d.tipo, giorno(d.data)], moduli: [d.titolo || d.nome, nomeCli, giorno(d.data)], cfg: [NOMI_CFG[id]] }[kind] || [d.nome];
  return p.filter(Boolean).map(x => corto(x, 45)).join(' · ') || 'Senza nome';
}
const CAMPI = { cliente: 'cliente', nome: 'nome', data: 'data', dataFine: 'data di fine', dataProg: 'data programmata', indirizzo: 'indirizzo', telefono: 'telefono', email: 'email', importo: 'importo', costo: 'costo', ore: 'ore', pezzi: 'pezzi',
  installato: 'lavoro', descrizione: 'descrizione', note: 'note', nota: 'note', stato: 'stato', amm: 'stato del consuntivo', urgenza: 'urgenza', righe: 'voci', materiali: 'materiali', allegati: 'foto e allegati', numero: 'numero', titolo: 'titolo',
  cantiere: 'cantiere', riferimento: 'riferimento', firmato: 'firma', firmatoLink: 'firma', esitoCons: 'risposta del cliente', esitoRiv: 'risposta del rivenditore', giorniFatti: 'giorni fatti', diario: 'diario', valori: 'risposte del modulo',
  voci: 'voci', km: 'chilometri', lavoroSquadra: 'rapporti della squadra', fornitore: 'fornitore', qta: 'quantità', url: 'link', contatti: 'contatti', attivita: 'attività', assegnati: 'squadra' };
const valore = v => v == null || v === '' ? 'vuoto' : typeof v === 'boolean' ? (v ? 'sì' : 'no') : typeof v === 'number' ? new Intl.NumberFormat('it-IT').format(v) : giorno(v) || corto(v, 40);
/** Cosa cambia in una scheda, in parole: «importo: da 100 a 80». Gli elenchi si nominano soltanto. */
export function differenze(prima, dopo, etichette = {}) {
  const out = []; let altri = 0;
  for (const k of new Set([...Object.keys(prima), ...Object.keys(dopo)])) {
    if (k === 'id' || uguali(prima[k], dopo[k])) continue;
    if (!CAMPI[k]) { altri++; continue; }
    const t = v => etichette[k]?.[v] || valore(v);
    out.push([prima[k], dopo[k]].some(v => v && typeof v === 'object') ? CAMPI[k] : `${CAMPI[k]}: da «${t(prima[k])}» a «${t(dopo[k])}»`);
  }
  if (altri) out.push(altri === 1 ? 'un altro dato' : `altri ${altri} dati`);
  return [...new Set(out)];
}
