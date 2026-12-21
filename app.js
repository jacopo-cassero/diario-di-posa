import { MESI, AMM, STATI, URG, SCAD, oggi, pd, iso, daysBetween, n2, sum, slug, eur, promemoria, impostazioni, oreGiornata, orarioDi, testoOrario, TUTTO_GIORNO, kmFurgone, ritmoKm } from './logica.js';
import { LISTINO_BASE, AZIENDA_BASE, IVA, ivaOf, totali, totaleRiga, prezzoUnitario, rigaDaVoce, prossimoNumero, rigaSconto, baseSconto, maggMinimiDi } from './listino.js';
import { creaDocumento, docDaLavoro, creaListino, creaRapporto } from './documento.js';
import { MODELLI_BASE, TIPI_CAMPO, creaModulo, MODELLI_UFFICIALI, campiUfficiali, creaModuloUfficiale } from './moduli.js';
import { POSIZIONI } from './moduli-posizioni.js';
import { creaCalendario } from './calendario-ics.js';
import { testoPdf, leggiListino, confronta } from './listino-import.js';
import { createStore } from './store.js';
import { TIPI_COPIA, leggiCopia, confrontaCopia, modificheDa, stessoConfronto, creaCopia, nomeScheda, differenze } from './ripristino.js';
import { pdfFirmatoLink, jpegDaDataUrl, quandoIt, testoFattura } from './firma-pdf.js';

/* ---------- utilità ---------- */
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = (n, d = 1) => new Intl.NumberFormat('it-IT', { maximumFractionDigits: d }).format(+n || 0);
let TODAY = oggi();
// date in italiano: i formattatori e i risultati restano in memoria (sul telefono toLocaleDateString è lento)
const FMT_D = new Map(), FMT_R = new Map(), FMT_BASE = { day: 'numeric', month: 'short', year: 'numeric' };
const fmtD = (s, o = FMT_BASE) => {
  if (!s) return '—';
  const ko = o === FMT_BASE ? 'b' : JSON.stringify(o), kr = ko + '|' + s;
  let r = FMT_R.get(kr); if (r !== undefined) return r;
  let f = FMT_D.get(ko); if (!f) { f = new Intl.DateTimeFormat('it-IT', o); FMT_D.set(ko, f); }
  r = f.format(pd(s)); if (FMT_R.size > 20000) FMT_R.clear(); FMT_R.set(kr, r); return r;
};
const daysTo = s => Math.round((pd(s) - pd(TODAY)) / 864e5);
const addYears = (s, n) => { const d = pd(s || TODAY); d.setFullYear(d.getFullYear() + n); return iso(d); };
const monthName = k => { const [y, m] = k.split('-'); return MESI[+m - 1] + ' ' + y; };
const shiftMonth = (k, n) => { const [y, m] = k.split('-').map(Number); const d = new Date(y, m - 1 + n, 1); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); };
const ammOf = k => AMM.find(a => a[0] === (k || 'da_cons')) || AMM[0];
const isUrl = u => /^https?:\/\/\S+$/i.test(String(u || '').trim());
const ICON = {
  cal: '<path d="M4 6h16v14H4zM4 10h16M8 3v4M16 3v4"/>',
  int: '<path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.6 2.6-2.4-.6-.6-2.4z"/>',
  conti: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6M9 16h3"/>',
  van: '<path d="M2 7h11v9H2zM13 10h4l3 3v3h-7M6 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM17 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4z"/>',
  an: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  cam: '<path d="M4 8h3l2-3h6l2 3h3v11H4zM12 17a4 4 0 1 0 0-8 4 4 0 0 0 0 8z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  l: '<path d="M15 6l-6 6 6 6"/>', r: '<path d="M9 6l6 6-6 6"/>',
  win: '<path d="M5 3h14v18H5zM12 3v18M5 12h14"/>',
  box: '<path d="M3 8l9-5 9 5v8l-9 5-9-5zM3 8l9 5 9-5M12 13v8"/>',
  doc: '<path d="M6 3h9l4 4v14H6zM14 3v5h5"/>',
  fuel: '<path d="M4 21V5a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v16M3 21h12M14 9h2a2 2 0 0 1 2 2v5a1.5 1.5 0 0 0 3 0V8l-3-3"/>',
  folder: '<path d="M3 6h6l2 2h10v11H3z"/>',
  clip: '<path d="M21 11l-8.5 8.5a5 5 0 0 1-7-7L14 4a3.5 3.5 0 0 1 5 5l-8.5 8.5a2 2 0 0 1-3-3L15 7"/>',
  prev: '<path d="M6 3h9l4 4v14H6zM14 3v5h5M9 12h6M9 16h6"/>',
  cli: '<path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0"/>',
  bell: '<path d="M6 9a6 6 0 0 1 12 0c0 6 2 8 2 8H4s2-2 2-8zM10 21a2 2 0 0 0 4 0"/>',
  clock: '<path d="M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  pin: '<path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11zM12 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z"/>',
  tel: '<path d="M5 3h4l2 5-2.5 1.5a11 11 0 0 0 6 6L16 13l5 2v4a2 2 0 0 1-2 2A17 17 0 0 1 3 5a2 2 0 0 1 2-2z"/>',
  mail: '<path d="M3 5h18v14H3zM3 6l9 7 9-7"/>',
  chat: '<path d="M4 4h16v12H8l-4 4z"/>',
  check: '<path d="M4 12.5 9.5 18 20 6"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  swap: '<path d="M7 4 3 8l4 4M3 8h14M17 20l4-4-4-4M21 16H7"/>',
  clip2: '<path d="M8 4h8v3H8zM6 5H5v16h14V5h-1M8.5 12l2 2 4-4M8.5 17h7"/>',
};
const svg = (k, cls = '') => `<svg viewBox="0 0 24 24" class="${cls}" aria-hidden="true">${ICON[k]}</svg>`;

/* ---------- stato ---------- */
const CFG = window.DIARIO_CONFIG || {};
let renderPronto = 0;
const store = createStore(CFG, () => {
  // più cambi di fila (sincronizzazione, salvataggi) → un solo ridisegno
  if (!renderPronto) renderPronto = requestAnimationFrame(() => { renderPronto = 0; render(); });
  if (GESTORE()) { aggiornaCalendario(); caricaAccessi(); }
  else if (store.st.ruolo === 'rivenditore' && RIV.carico && Date.now() - (RIV.t || 0) > 30000) caricaRiv(true);
  else if (store.st.ruolo === 'dipendente' && DIP.carico && Date.now() - (DIP.t || 0) > 30000) caricaDip();
});
const S = store.S;
const UI = { tab: 'oggi', month: TODAY.slice(0, 7), day: TODAY, intFilter: 'aperti', prevFilter: 'aperti', sel: null, calCli: null, cerca: '', cliTipo: 'tutti', cliOrd: 'recenti', seg: 'mov', cMonth: TODAY.slice(0, 7), anYear: +TODAY.slice(0, 4), anMonth: 'all', authView: 'login', authMsg: '', authErr: '' };
const TABS = [['oggi', 'Oggi', 'clock'], ['cal', 'Calendario', 'cal'], ['int', 'Interventi', 'int'], ['prev', 'Preventivi', 'prev'], ['pose', 'Pose', 'win'], ['cons', 'Consuntivi', 'conti'], ['richieste', 'Richieste', 'bell']];
function readHash() {
  const h = location.hash.slice(1);
  if (TABS.some(t => t[0] === h) || ['set', 'listino', 'cantieri', 'moduli', 'accessi', 'documenti', 'rapportiriv', 'an', 'van', 'cli'].includes(h)) UI.tab = h;
  if (h === 'fatture' || h === 'conti') UI.tab = 'cons';
  if (h === 'magazzino') { UI.tab = 'an'; }
}
readHash();
window.addEventListener('hashchange', () => { readHash(); render(); });

/* =====================================================================
   ACCESSI: titolari, rivenditori e dipendenti
   ===================================================================== */
const PROFILI_RIV = [['titolare', 'Titolare dell\'azienda', 'vede tutto, di tutte le sedi; accetta e firma preventivi e consuntivi'], ['logistica', 'Logistica / commerciale', 'calendario, cantieri, date e preventivi con i prezzi; non vede i consuntivi; mette in calendario i preventivi firmati'], ['amministrazione', 'Amministrazione', 'solo preventivi e consuntivi che mandi; firma i consuntivi; senza sede vale per tutte le sedi']];
const profiloDi = m => m?.profilo || 'titolare';
const radioProfilo = (nome, val) => `<div class="fieldset" data-prof><span class="fs-t">Ruolo nell'azienda del rivenditore</span>${PROFILI_RIV.map(([k, l, d]) => `<label class="radiorow"><input type="radio" name="${nome}" value="${k}" ${k === val ? 'checked' : ''}><span><b>${l}</b><small>${d}</small></span></label>`).join('')}</div>`;
const RUOLI = [['titolare', 'Titolare', 'vede e modifica tutto, come te'], ['rivenditore', 'Rivenditore', 'vede solo libero/occupato e prenota le giornate libere'], ['dipendente', 'Dipendente', 'vede solo i lavori assegnati a lui, senza prezzi']];
const nomeRuolo = k => (RUOLI.find(r => r[0] === k) || [k, k])[1];
const GESTORE = () => ['proprietario', 'titolare'].includes(store.st.ruolo);
const piuGiorni = (k, n) => iso(new Date(pd(k).getTime() + n * 864e5));
const INVITO = (() => { let c = ''; try { c = new URLSearchParams(location.search).get('invito') || ''; if (c) localStorage.setItem('ddp:invito', c); else c = localStorage.getItem('ddp:invito') || ''; } catch {} return c; })();
if (INVITO && !location.hash) UI.authView = 'richiesta';
const linkApp = codice => `${location.origin}${location.pathname}${codice ? `?invito=${codice}` : ''}`;
const telWa = t => { let d = String(t || '').replace(/\D/g, ''); if (d.startsWith('00')) d = d.slice(2); if (d.length === 10 && d.startsWith('3')) d = '39' + d; return d; };

/* festività nazionali italiane (giorni chiusi per i rivenditori) */
function festivi(y) {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mese = Math.floor((h + l - 7 * m + 114) / 31), giorno = ((h + l - 7 * m + 114) % 31) + 1;
  const pasquetta = iso(new Date(y, mese - 1, giorno + 1));
  return new Set(['01-01', '01-06', '04-25', '05-01', '06-02', '08-15', '11-01', '12-08', '12-25', '12-26'].map(x => `${y}-${x}`).concat(pasquetta));
}

/* ---------- scheda cantiere compilata dal rivenditore ---------- */
const SCHEDA = [
  ['referente', 'Referente in cantiere', 'testo'], ['telReferente', 'Telefono referente', 'tel'],
  ['email', 'Email del cliente', 'email'],
  ['piano', 'Piano', ['Piano terra', '1° piano', '2° piano', '3° piano', '4° piano', '5° piano o più', 'Su più piani']],
  ['ascensore', 'Ascensore', ['Sì', 'No']],
  ['tiro', 'Tiro al piano', ['Non serve', 'Serve, con le scale', 'Serve gru o montacarichi', 'Da valutare']],
  ['parcheggio', 'Parcheggio', ['Comodo, davanti al cantiere', 'Vicino', 'Difficile', 'ZTL o serve permesso']],
  ['materialeDove', 'Il materiale', ['È già in cantiere', 'Arriva con il rivenditore', 'Da ritirare in magazzino']],
  ['smaltimento', 'Smaltimento vecchi serramenti', ['Sì', 'No']],
  ['orari', 'Orari o vincoli di accesso', 'testo'],
];
const TIPI_MAT = POSIZIONI['verbale-collaudo'].campi.prod1_tipo.opz;
function schedaTesto(p) {
  const s = p.scheda || {};
  const mat = (s.materiale || []).filter(r => r.tipo || r.qta).map(r => `${n2(r.qta) || ''} ${r.tipo || ''}${r.note ? ' (' + r.note + ')' : ''}`.trim());
  return [
    s.modo === 'affiancamento' ? 'AFFIANCAMENTO A ORE (giornata a tariffa oraria, con i ragazzi del rivenditore)' : s.modo === 'preventivo' ? 'DA PREVENTIVARE' : s.modo === 'esistente' ? `POSA DEL PREVENTIVO GIÀ FATTO${s.preventivoTitolo ? ': ' + s.preventivoTitolo : ''}` : '',
    s.modo === 'affiancamento' && s.ragazzi && `Ragazzi del rivenditore: ${s.ragazzi}`, s.modo === 'affiancamento' && s.orario && `Orario: ${s.orario}`,
    s.forse && 'Data: FORSE, non ancora sicura', p.cliente && `Cliente finale: ${p.cliente}`, p.telefono && `Tel. ${p.telefono}`,
    ...SCHEDA.filter(([k]) => s[k]).map(([k, l]) => `${l}: ${s[k]}`),
    mat.length && `Materiale: ${mat.join(', ')}`, s.misure && `Misure e dettagli: ${s.misure}`,
    s.descrizione && `Lavoro: ${s.descrizione}`, s.note && `Note: ${s.note}`,
  ].filter(Boolean).join('\n');
}
const rigaMat = (r = {}) => `<div class="matr g3"><select name="pm_tipo" aria-label="Tipologia"><option value="">Tipologia…</option>${TIPI_MAT.map(o => `<option ${o === r.tipo ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select><input name="pm_qta" type="number" inputmode="numeric" placeholder="Q.tà" value="${esc(r.qta || '')}" aria-label="Quantità"><input name="pm_note" placeholder="Note (misure, colore…)" value="${esc(r.note || '')}" aria-label="Note"></div>`;

/* ---------- stato condiviso per chi gestisce ---------- */
const ACC = { membri: [], richieste: [], pren: [], t: 0, ok: null, err: '' };
async function caricaAccessi(forza) {
  if (store.st.auth !== 'in' || !GESTORE() || store.st.mode === 'demo') return;
  if (!forza && Date.now() - ACC.t < 30000) return;
  ACC.t = Date.now();
  try {
    const [m, r, p] = await Promise.all([
      store.tabella('membri').select('*').order('creato'),
      store.tabella('richieste_accesso').select('*').eq('stato', 'nuova').order('creato'),
      store.tabella('prenotazioni').select('*').gte('data_fine', piuGiorni(TODAY, -60)).order('data'),
    ]);
    for (const x of [m, r, p]) if (x.error) throw x.error;
    ACC.membri = m.data; ACC.richieste = r.data; ACC.pren = p.data; ACC.ok = true; ACC.err = '';
    await caricaRichiestePrev();
  } catch (e) { console.warn(e); ACC.ok = false; ACC.err = /relation|does not exist|schema cache|not find/i.test(e.message || '') ? 'manca' : 'rete'; }
  render();
}
store.onAccessi = () => caricaAccessi(true);
const dipendenti = () => ACC.membri.filter(m => m.ruolo === 'dipendente' && m.stato === 'attivo');
const nomeMembro = id => { const m = ACC.membri.find(x => x.user_id === id); return m ? (m.nome || m.email) : 'Dipendente'; };
const nRichieste = () => ACC.pren.filter(p => p.stato === 'richiesta').length + ACC_PREV.L.filter(richDaGuardare).length;

/** Avviso in cima al calendario quando ci sono richieste da guardare. */
function avvisoAccessi() {
  const r = ACC.richieste.length, p = ACC.pren.filter(x => x.stato === 'richiesta').length, q = ACC_PREV.L.filter(richDaGuardare).length;
  if (!r && !p && !q) return '';
  return (p || q ? `<button type="button" class="notice accnote" data-act="menuGo" data-arg="richieste">${svg('cal', 'i')} <span>${[p && `<b>${p}</b> ${p === 1 ? 'prenotazione' : 'prenotazioni'} da confermare`, q && `<b>${q}</b> ${q === 1 ? 'richiesta' : 'richieste'} di preventivo`].filter(Boolean).join(' · ')}</span><span class="go">›</span></button>` : '')
    + (r ? `<button type="button" class="notice accnote" data-act="menuGo" data-arg="accessi">${svg('cli', 'i')} <span><b>${r}</b> ${r === 1 ? 'richiesta' : 'richieste'} di accesso</span><span class="go">›</span></button>` : '');
}

/* ---------- squadra sui lavori ---------- */
function campoSquadra(x = {}) {
  const dip = dipendenti(); const sc = new Set(x.assegnati || []);
  const vecchi = [...sc].filter(id => !dip.some(d => d.user_id === id));
  if (!dip.length && !vecchi.length) return '';
  return `<div class="fieldset"><span class="fs-t">Squadra</span>
    <div class="squadra">${[...dip.map(d => [d.user_id, d.nome || d.email]), ...vecchi.map(id => [id, nomeMembro(id)])].map(([id, n]) => `<label class="chipcheck"><input type="checkbox" name="squadra" value="${esc(id)}" ${sc.has(id) ? 'checked' : ''}><span>${esc(n)}</span></label>`).join('')}</div>
    <div class="small muted">I dipendenti scelti vedono questo lavoro nel loro calendario (senza prezzi).</div>
    ${rapportiSquadra(x)}</div>`;
}
function rapportiSquadra(x) {
  const R = Object.values(x.lavoroSquadra || {});
  if (!R.length) return '';
  return `<div class="stack">${R.map(r => `<div class="squadrar"><div class="row between"><b>${esc(r.nome || 'Dipendente')}</b>${r.fatto ? '<span class="chip ok">Fatto</span>' : '<span class="chip">In corso</span>'}</div>
    <div class="small muted">${[n2(r.ore) ? num(r.ore, 2) + ' ore' : '', r.aggiornato ? 'aggiornato ' + new Date(r.aggiornato).toLocaleString('it-IT', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : ''].filter(Boolean).join(' · ')}</div>
    ${r.note ? `<div class="small">${esc(r.note)}</div>` : ''}
    ${(r.foto || []).length ? `<div class="thumbs">${r.foto.map(f => `<a href="#" data-act="apriFile" data-arg="${esc(f)}"><img data-file="${esc(f)}" alt="Foto dal cantiere"></a>`).join('')}</div>` : ''}</div>`).join('')}</div>`;
}
/** Tiene i dati scritti dai dipendenti quando il titolare salva il lavoro. */
function conSquadra(kind, id, d, fd) {
  d.assegnati = fd.getAll('squadra').map(String);
  const cur = id && S[kind].find(x => x.id === id);
  if (cur?.lavoroSquadra) d.lavoroSquadra = cur.lavoroSquadra;
  if (cur?.prenotazioneId) { d.prenotazioneId = cur.prenotazioneId; d.clienteFinale = cur.clienteFinale; }
  for (const k of ['gruppoCons', 'importoCons', 'consAgg', 'giorniFatti', 'preventivoId']) if (cur && cur[k] != null && d[k] == null) d[k] = cur[k];
  if (fd.has('sede')) { const sd = String(fd.get('sede') || '').trim(); if (sd) d.sede = sd; else { d.sede = ''; } }
  // tutto quello che il modulo non mostra resta com'era (diario, passaggi, consuntivo dal rapporto, note e file del rivenditore…)
  if (cur) for (const k of Object.keys(cur)) if (k !== 'id' && !(k in d)) d[k] = cur[k];
  return d;
}

/* ---------- pagina Accessi (titolare) ---------- */
function rAccessi() {
  const a = S.impostazioni?.accessi || {};
  if (store.st.mode === 'demo') return `<h2>Accessi</h2><div class="empty">Gli accessi funzionano dopo il collegamento al database.</div>`;
  if (ACC.ok === false && ACC.err === 'manca') return `<h2>Accessi</h2><div class="notice"><b>Manca un passaggio su Supabase.</b> Lancia lo script <code>accessi.sql</code> nel SQL Editor del progetto (te l'ho mandato in chat), poi riapri questa pagina.</div>`;
  if (ACC.ok === null) { caricaAccessi(true); return `<h2>Accessi</h2><div class="empty">Caricamento…</div>`; }
  const link = a.codice ? linkApp(a.codice) : '';
  const rich = ACC.richieste;
  const prenR = ACC.pren.filter(p => p.stato === 'richiesta');
  const prenC = ACC.pren.filter(p => p.stato === 'confermata' && p.data_fine >= TODAY);
  const perRuolo = RUOLI.map(([k, l]) => [k, l, ACC.membri.filter(m => m.ruolo === k)]);
  return `<div class="row between"><h2>Accessi</h2><button class="btn primary" data-act="accNuovo" type="button">${svg('plus')} Persona</button></div>
  ${ACC.ok === false ? `<div class="notice small">Non riesco a leggere gli accessi: controlla la rete.</div>` : ''}
  ${prenR.length || ACC_PREV.L.length ? `<button type="button" class="notice accnote" data-act="menuGo" data-arg="richieste">${svg('cal', 'i')} <span>Prenotazioni e preventivi dei rivenditori sono nella pagina <b>Richieste</b></span><span class="go">›</span></button>` : ''}
  ${rich.length ? `<section class="stack"><h3>Richieste di accesso</h3>${rich.map(r => `<div class="card"><div class="row between"><span class="t">${esc(r.nome)}${r.azienda ? ' · ' + esc(r.azienda) : ''}</span><span class="chip">${r.ruolo === 'altro' ? 'da decidere' : nomeRuolo(r.ruolo)}</span></div>
      <div class="small muted">${esc(r.email)}${r.telefono ? ' · ' + esc(r.telefono) : ''} · ${new Date(r.creato).toLocaleDateString('it-IT', { day: 'numeric', month: 'short' })}</div>
      ${r.messaggio ? `<div class="small">${esc(r.messaggio)}</div>` : ''}
      <div class="row"><button class="btn sm primary" data-act="accDai" data-id="${r.id}" type="button">Dai accesso</button><button class="btn sm" data-act="accRifiuta" data-id="${r.id}" type="button">Rifiuta</button></div></div>`).join('')}</section>` : ''}
  <section class="stack"><h3>Persone con accesso</h3>
    ${perRuolo.map(([k, l, L]) => L.length ? `<div class="panel"><div class="fs-t">${L.length > 1 ? { titolare: 'Titolari', rivenditore: 'Rivenditori', dipendente: 'Dipendenti' }[k] : l}</div>${L.map(m => `<div class="list-line" role="button" tabindex="0" data-act="accMembro" data-id="${m.user_id}"><div><b>${esc(m.nome || m.email)}</b>${m.ruolo === 'rivenditore' && m.profilo && m.profilo !== 'titolare' ? ` <span class="chip">${esc(PROFILI_RIV.find(x => x[0] === m.profilo)?.[1] || '')}</span>` : ''}<div class="small muted">${[m.azienda, m.email, m.telefono].filter(Boolean).map(esc).join(' · ')}</div></div><span class="chip ${m.stato === 'attivo' ? 'ok' : 'bad'}">${m.stato === 'attivo' ? (m.cambio_password ? 'primo accesso' : 'attivo') : 'sospeso'}</span></div>`).join('')}</div>` : '').join('') || `<div class="empty small">Ancora nessuno. Manda il link o tocca <b>+ Persona</b>.</div>`}
  </section>
  <h3>Link e impostazioni</h3>
  <section class="panel stack"><b>Link per scaricare l'app e chiedere l'accesso</b>
    ${link ? `<div class="small muted">Chi apre questo link può installare l'app e chiederti l'accesso. Entra solo chi approvi tu, con il ruolo che scegli.</div>
      <div class="linkbox num small">${esc(link)}</div>
      <div class="row"><button class="btn sm primary" data-act="accCondividi" type="button">Condividi link</button><button class="btn sm" data-act="accCopia" type="button">Copia</button><button class="btn sm" data-act="accLinkNuovo" type="button">Cambia link</button><button class="btn sm" data-act="accChiudi" type="button">Chiudi richieste</button></div>`
    : `<div class="small muted">Crea un link da mandare a rivenditori, dipendenti e soci: aprendolo possono installare l'app e chiederti l'accesso.</div><div class="row"><button class="btn sm primary" data-act="accApri" type="button">Crea il link</button></div>`}
    <div class="g2">${F('Preavviso minimo per le prenotazioni', selN('accPre', [[1, '1 giorno'], [2, '2 giorni'], [3, '3 giorni'], [5, '5 giorni'], [7, '1 settimana'], [14, '2 settimane']], a.preavviso ?? 2))}${F('I rivenditori vedono', selN('accMesi', [[1, '1 mese avanti'], [2, '2 mesi avanti'], [3, '3 mesi avanti'], [4, '4 mesi avanti'], [6, '6 mesi avanti'], [12, '1 anno avanti']], a.mesi ?? 4))}</div>
    <div class="small muted">Il listino che vedono i rivenditori si gestisce dalla pagina <button class="linkbtn" data-act="menuGo" data-arg="listino" type="button">Listino</button>.</div>
  </section>
`;
}
/* ---------- pagina Richieste: prenotazioni e preventivi dei rivenditori ---------- */
function rRichieste() {
  if (store.st.mode === 'demo') return `<h2>Richieste</h2><div class="empty">Le richieste dei rivenditori arrivano dopo il collegamento al database.</div>`;
  if (ACC.ok === false && ACC.err === 'manca') return `<h2>Richieste</h2><div class="notice">Manca lo script <code>accessi.sql</code> su Supabase.</div>`;
  if (ACC.ok === null) { caricaAccessi(true); return `<h2>Richieste</h2><div class="empty">Caricamento…</div>`; }
  const P = ACC.pren, Q = ACC_PREV.L;
  const nDa = P.filter(p => p.stato === 'richiesta').length, nQ = Q.filter(richDaGuardare).length;
  const seg = UI.richSeg || (!nDa && nQ ? 'prev' : 'pren'), f = UI.richFiltro || 'da';
  const filtri = [['da', 'Da confermare', p => p.stato === 'richiesta'], ['conf', 'Confermate', p => p.stato === 'confermata' && p.data_fine >= TODAY], ['arch', 'Archivio', p => !(p.stato === 'richiesta' || (p.stato === 'confermata' && p.data_fine >= TODAY))]];
  const [, lf, fn] = filtri.find(x => x[0] === f) || filtri[0];
  const L = P.filter(fn).sort((a, b) => f === 'arch' ? b.data.localeCompare(a.data) : a.data.localeCompare(b.data));
  return `<div class="row between"><h2>Richieste</h2><button class="btn sm" data-act="richAggiorna" type="button">Aggiorna</button></div>
  <div class="seg" role="tablist"><button type="button" data-act="richSeg" data-arg="pren" aria-pressed="${seg === 'pren'}">Prenotazioni${nDa ? ` <span class="badge">${nDa}</span>` : ''}</button><button type="button" data-act="richSeg" data-arg="prev" aria-pressed="${seg === 'prev'}">Preventivi${nQ ? ` <span class="badge">${nQ}</span>` : ''}</button></div>
  ${seg === 'pren' ? `
    <div class="chips">${filtri.map(([k, l, fx]) => `<button type="button" class="chipf" data-act="richFiltro" data-arg="${k}" aria-pressed="${f === k}">${l} <span class="num">${P.filter(fx).length}</span></button>`).join('')}</div>
    <section class="stack">${L.map(p => cardPren(p, p.stato === 'richiesta')).join('') || `<div class="empty small">${f === 'da' ? 'Nessuna prenotazione da confermare.' : f === 'conf' ? 'Nessuna prenotazione confermata in arrivo.' : 'Archivio vuoto.'}</div>`}</section>
    <div class="small muted">L'archivio mostra le prenotazioni degli ultimi due mesi: rifiutate, annullate dal rivenditore e già passate.</div>`
  : `<section class="stack">${Q.map(cardRichPrev).join('') || '<div class="empty small">Nessuna richiesta di preventivo aperta.</div>'}</section>
    <div class="small muted">Le richieste archiviate o con il preventivo già inviato non compaiono più qui.</div>`}`;
}
function cardPren(p, azioni) {
  const r = ACC.membri.find(m => m.user_id === p.rivenditore);
  const giorni = p.data_fine > p.data ? `dal ${fmtD(p.data, { day: 'numeric', month: 'short' })} al ${fmtD(p.data_fine, { day: 'numeric', month: 'short' })}` : fmtD(p.data, { weekday: 'long', day: 'numeric', month: 'long' });
  return `<div class="card"><div class="row between"><span class="t">${esc(conSede(r?.azienda || r?.nome || 'Rivenditore', r))}</span><span class="chipgrp">${p.scheda?.modo === 'affiancamento' ? '<span class="chip">Affiancamento a ore</span>' : p.scheda?.modo === 'preventivo' ? '<span class="chip">Da preventivare</span>' : p.scheda?.modo === 'esistente' ? '<span class="chip">Preventivo già fatto</span>' : ''}${p.scheda?.forse ? '<span class="chip forse">Forse</span>' : ''}<span class="chip ${p.stato === 'confermata' ? 'ok' : 'warn'}">${{ posa: 'Posa', intervento: 'Intervento', sopralluogo: 'Sopralluogo' }[p.tipo]}</span></span></div>
    <div class="small"><b>${giorni}</b>${p.cliente ? ' · ' + esc(p.cliente) : ''}${p.indirizzo ? ' · ' + esc(p.indirizzo) : ''}</div>
    ${p.stato === 'rifiutata' || p.stato === 'annullata' ? `<div class="small"><span class="chip ${p.stato === 'rifiutata' ? 'bad' : ''}">${p.stato === 'rifiutata' ? 'Rifiutata' : 'Annullata dal rivenditore'}</span>${p.risposta ? ' ' + esc(p.risposta) : ''}</div>` : ''}
    ${r?.telefono ? `<div class="small"><a href="tel:${esc(r.telefono)}">Chiama ${esc(r.nome || r.azienda || '')}</a></div>` : ''}
    ${schedaTesto(p) ? `<details class="small" ${azioni ? 'open' : ''}><summary>Scheda del cantiere</summary><div class="prewrap">${esc(schedaTesto(p))}</div></details>` : '<div class="small muted">Nessun dettaglio del cantiere.</div>'}
    ${p.rivenditore ? fileCantHtml([[p.rivenditore, p.id]], { titolo: 'Foto e documenti del rivenditore' }) : ''}
    ${azioni && p.scheda?.modo === 'preventivo' ? (() => { const pv = S.preventivi.find(x => x.prenotazioneId === p.id); return `<div class="row"><button class="btn sm primary" data-act="${pv ? 'editPrev' : 'prevDaPren'}" data-id="${pv ? esc(pv.id) : p.id}" type="button">${pv ? `Apri il preventivo ${esc(pv.numero || '')}` : 'Prepara il preventivo'}</button></div>${pv ? '' : '<div class="small muted">La data resta in forse per lui finché non accetti. Quando firma il preventivo, programmi la posa e la data si conferma da sola.</div>'}`; })() : ''}
    ${azioni && p.scheda?.modo === 'esistente' ? (() => { const pv = S.preventivi.find(x => x.id === p.scheda.preventivoId); return pv ? `<div class="small">Preventivo ${esc(pv.numero || '')} · ${eur(totPrev(pv).imponibile)} · <span class="chip ${pv.stato === 'accettato' ? 'ok' : ''}">${esc((STATI_PREV.find(x => x[0] === (pv.stato || 'bozza')) || [, pv.stato])[1])}</span> <button class="linkbtn" type="button" data-act="editPrev" data-id="${esc(pv.id)}">Apri</button></div>` : '<div class="small muted">Il preventivo scelto non c\'è più.</div>'; })() : ''}
    ${azioni ? `<div class="row"><button class="btn sm ${p.scheda?.modo === 'preventivo' ? '' : 'primary'}" data-act="prenConferma" data-id="${p.id}" type="button">Conferma e metti in calendario</button><button class="btn sm" data-act="prenRifiuta" data-id="${p.id}" type="button">Rifiuta</button></div>` : p.stato === 'confermata' ? `<div class="row">${p.lavoro_id ? `<button class="btn sm" data-act="prenApri" data-id="${p.id}" type="button">Apri nel calendario</button>` : ''}<button class="btn sm ghost" data-act="prenAnnulla" data-id="${p.id}" type="button">Annulla la data</button></div>` : ''}</div>`;
}
const pwProvvisoria = () => 'Posa-' + String(crypto.getRandomValues(new Uint32Array(1))[0] % 9000 + 1000) + '-' + Array.from(crypto.getRandomValues(new Uint8Array(3)), b => 'abcdefghjkmnpqrstuvwxyz'[b % 23]).join('');
function sheetDaiAccesso(r = {}) {
  openSheet(r.id ? 'Dai accesso' : 'Nuova persona', `
    <div class="g2">${F('Nome e cognome', inp('anome', r.nome, 'text', 'required'))}${F('Azienda', inp('aazienda', r.azienda))}</div>
    <div class="g2">${F('Email (per accedere)', inp('aemail', r.email, 'email', 'required'))}${F('Telefono', inp('atel', r.telefono, 'tel'))}</div>
    <div class="fieldset"><span class="fs-t">Che accesso gli dai</span>${RUOLI.map(([k, l, d]) => `<label class="radiorow"><input type="radio" name="aruolo" value="${k}" ${k === (['rivenditore', 'dipendente'].includes(r.ruolo) ? r.ruolo : 'rivenditore') ? 'checked' : ''}><span><b>${l}</b><small>${d}</small></span></label>`).join('')}</div>
    <div id="aProfBox">${radioProfilo('aprof', 'titolare')}</div>
    ${F('Password provvisoria', inp('apw', pwProvvisoria(), 'text', 'required minlength="8" autocomplete="off"'))}
    <div class="small muted">Al primo accesso gli chiede di sceglierne una sua. Dopo il salvataggio ti preparo il messaggio con email e password da mandargli.</div>`,
  async fd => {
    const email = String(fd.get('aemail')).trim().toLowerCase(), pw = String(fd.get('apw')).trim(), ruolo = fd.get('aruolo');
    if (pw.length < 8) throw Object.assign(new Error('pw'), { userMsg: 'La password provvisoria deve avere almeno 8 caratteri' });
    const acc = await store.creaAccount(email, pw);
    const nuovoId = await store.rpc('aggiungi_membro', { email, ruolo, nome: String(fd.get('anome')).trim(), azienda: String(fd.get('aazienda')).trim(), telefono: String(fd.get('atel')).trim(), provvisoria: !acc.esistente, richiesta: r.id || null });
    // l'account c'era già (per esempio creato prima e mai usato): se è solo un accesso alla tua app gli do questa password nuova
    let pwNuova = !acc.esistente;
    if (acc.esistente && !r.id && nuovoId) { try { await store.rpc('nuova_password_membro', { utente: nuovoId, pw }); pwNuova = true; } catch (e) { console.warn(e); } }
    if (ruolo === 'rivenditore' && nuovoId && fd.get('aprof') && fd.get('aprof') !== 'titolare') {
      const r3 = await store.tabella('membri').update({ profilo: fd.get('aprof') }).eq('user_id', nuovoId); if (r3.error) toast('Per i ruoli lancia prima lo script ruoli_rivenditore.sql');
    }
    await caricaAccessi(true);
    setTimeout(() => sheetCredenziali({ nome: String(fd.get('anome')).trim(), email, pw: pwNuova ? pw : '', ruolo, tel: String(fd.get('atel')).trim(), conferma: acc.conferma }), 50);
  }, { saveLabel: 'Crea accesso' });
  const mostraProf = () => { const b = $('#aProfBox'); if (b) b.hidden = document.querySelector('#sheetBody input[name="aruolo"]:checked')?.value !== 'rivenditore'; };
  document.querySelectorAll('#sheetBody input[name="aruolo"]').forEach(x => x.addEventListener('change', mostraProf)); mostraProf();
}
function sheetCredenziali(c) {
  const t = [`Ciao ${c.nome.split(' ')[0]}, ti ho dato l'accesso al Diario di Posa di ${AZ().ragioneSociale || 'Cassero Installazioni'} come ${nomeRuolo(c.ruolo).toLowerCase()}.`, '',
    `1. Apri: ${linkApp('')}`, `   Su iPhone: Condividi › Aggiungi alla schermata Home, così l'hai come app.`,
    c.conferma ? `2. Ti arriva un'email per confermare l'indirizzo: apri il link che contiene.` : '',
    `${c.conferma ? '3' : '2'}. Accedi con:`, `   Email: ${c.email}`, c.pw ? `   Password provvisoria: ${c.pw}` : `   la password che usi già con questa email`,
    c.pw ? `Al primo accesso ti chiede di sceglierne una tua. Poi resti collegato.` : ''].filter(x => x !== '').join('\n');
  openSheet(c.nuova ? 'Password nuova' : 'Accesso creato', `<div class="notice small">${c.nuova ? 'Password provvisoria cambiata: la vecchia non funziona più. Manda questo messaggio alla persona.' : c.pw ? 'Manda questo messaggio alla persona: contiene la password provvisoria.' : 'Questa email aveva già un account: entra con la password che usa già.'}</div>
    <pre class="cred" id="credTxt">${esc(t)}</pre>
    <div class="row">${navigator.share ? `<button type="button" class="btn primary" data-act="credShare">Invia…</button>` : ''}${c.tel ? `<a class="btn" href="https://wa.me/${telWa(c.tel)}?text=${encodeURIComponent(t)}" target="_blank" rel="noopener">WhatsApp</a>` : ''}<a class="btn" href="mailto:${esc(c.email)}?subject=${encodeURIComponent('Accesso al Diario di Posa')}&body=${encodeURIComponent(t)}">Email</a><button type="button" class="btn" data-act="credCopia">Copia</button></div>`, null);
}
function sheetMembro(m) {
  openSheet(m.nome || m.email, `
    <div class="small muted">${[m.azienda, m.email, m.telefono].filter(Boolean).map(esc).join(' · ')}</div>
    <div class="fieldset"><span class="fs-t">Accesso</span>${RUOLI.map(([k, l, d]) => `<label class="radiorow"><input type="radio" name="mruolo" value="${k}" ${k === m.ruolo ? 'checked' : ''}><span><b>${l}</b><small>${d}</small></span></label>`).join('')}</div>
    ${tog('mattivo', 'Accesso attivo', m.stato === 'attivo', 'spento: non vede più niente finché non lo riattivi')}
    ${m.ruolo === 'rivenditore' ? radioProfilo('mprof', profiloDi(m)) : ''}
    <div class="g2">${F('Nome', inp('mnome2', m.nome))}${F('Telefono', inp('mtel2', m.telefono, 'tel'))}</div>
    ${m.ruolo === 'rivenditore' ? `${F('Cliente della rubrica', `<select name="mcli" id="f_mcli"><option value="">Riconosci dal nome (${esc(m.azienda || m.nome || '')})</option>${[...S.clienti].sort((a, b) => a.nome.localeCompare(b.nome)).map(c => `<option value="${esc(c.id)}" ${m.cliente_id === c.id ? 'selected' : ''}>${esc(c.nome)}</option>`).join('')}</select>`)}<div class="small muted">Il rivenditore vede nel suo calendario tutte le pose e gli interventi di questo cliente, anche quelli segnati prima del suo accesso, e i rapporti di cantiere che pubblichi per lui.</div>` : ''}`,
  async fd => {
    const agg = { ruolo: fd.get('mruolo'), stato: fd.get('mattivo') ? 'attivo' : 'sospeso', nome: String(fd.get('mnome2')).trim(), telefono: String(fd.get('mtel2')).trim() };
    if (fd.get('mprof') && fd.get('mprof') !== profiloDi(m)) { const r4 = await store.tabella('membri').update({ profilo: fd.get('mprof') }).eq('user_id', m.user_id); if (r4.error) toast('Per i ruoli lancia prima lo script ruoli_rivenditore.sql'); }
    if (fd.has('msede')) { const sd = String(fd.get('msede') || '').trim().slice(0, 60); if (sd !== sedeDi(m)) { const r2 = await store.tabella('membri').update({ sede: sd || null }).eq('user_id', m.user_id); if (r2.error) toast('Per le sedi lancia prima lo script sedi_rivenditori.sql'); } }
    if (fd.has('mcli')) { const c = S.clienti.find(x => x.id === fd.get('mcli')); const r1 = await store.tabella('membri').update({ cliente_id: c?.id || null, cliente_nome: c?.nome || null }).eq('user_id', m.user_id); if (r1.error) toast('Per collegare il cliente lancia prima lo script area_rivenditore.sql'); }
    const { error } = await store.tabella('membri').update(agg).eq('user_id', m.user_id);
    if (error) throw Object.assign(error, { userMsg: 'Non sono riuscito a salvare' });
    toast('Accesso aggiornato'); caricaAccessi(true);
  }, { del: () => eliminaMembro(m) });
  if (m.ruolo === 'rivenditore' && 'sede' in m) {
    const altre = [...new Set(ACC.membri.filter(x => x.ruolo === 'rivenditore' && sedeDi(x) && chiaveGruppo({ ...x, sede: '' }) === chiaveGruppo({ ...m, sede: '' })).map(sedeDi))];
    $('#f_mtel2')?.closest('.g2')?.insertAdjacentHTML('afterend', `${F('Sede', `<input name="msede" id="f_msede" list="sediLista" value="${esc(sedeDi(m))}" maxlength="60" placeholder="Solo se l'azienda ha più sedi, es. Torino">`)}<datalist id="sediLista">${altre.map(x => `<option value="${esc(x)}">`).join('')}</datalist>
      <div class="small muted" style="margin-top:-6px">Ogni sede ha la sua cartella e vede solo i lavori della sua sede. Le sedi della stessa azienda non si vedono tra loro.</div>`);
  }
  $('#sheetBody').insertAdjacentHTML('beforeend', `<div class="fieldset"><span class="fs-t">Password</span><div class="small muted">Se ha perso il messaggio con la password provvisoria, o non riesce a entrare, gliene do una nuova (la vecchia smette di funzionare).</div><div class="row" style="margin-top:8px"><button type="button" class="btn sm" data-act="membroPw" data-id="${esc(m.user_id)}">Nuova password provvisoria</button></div></div><div class="small muted">«Elimina» cancella la persona con il suo account, le sue richieste, le prenotazioni e i documenti della sua cartella (se la sua azienda ha altri accessi, i documenti passano a loro). Lavori, preventivi e consuntivi nel tuo calendario restano. Se poi la ricrei, riceve una password provvisoria nuova.</div>`);
}
/** Elimina davvero un accesso: documenti spostati sugli altri accessi della stessa azienda (o tolti), poi accesso e account. */
async function eliminaMembro(m) {
  const altri = m.ruolo === 'rivenditore' ? ACC.membri.filter(x => x.user_id !== m.user_id && x.ruolo === 'rivenditore' && chiaveGruppo(x) === chiaveGruppo(m)) : [];
  const dest = altri.find(x => x.stato === 'attivo') || altri[0];
  const { data: docs } = await store.tabella('documenti_cliente').select('*').eq('rivenditore', m.user_id);
  for (const d of docs || []) {
    if (dest) {
      const np = d.path.replace(`/rivenditori/${m.user_id}/`, `/rivenditori/${dest.user_id}/`);
      const nid = d.id.endsWith('-' + m.user_id) ? d.id.slice(0, -m.user_id.length) + dest.user_id : `${d.id}-${dest.user_id.slice(0, 8)}`;
      if (np !== d.path && !(await store.moveFile(d.path, np))) store.removeFile(d.path).catch(() => {});
      const { error } = await store.tabella('documenti_cliente').upsert({ ...d, id: nid, rivenditore: dest.user_id, path: np });
      if (error) throw Object.assign(error, { userMsg: 'Non sono riuscito a spostare i documenti della sua cartella: non ho eliminato niente, riprova' });
      if (nid !== d.id) await store.tabella('documenti_cliente').delete().eq('id', d.id);
    } else store.removeFile(d.path).catch(() => {});
  }
  let solo = false;
  try { solo = await store.rpc('elimina_membro', { utente: m.user_id }); }
  catch (e) {
    if (!/elimina_membro|could not find|schema cache|does not exist/i.test(e.message || '')) throw e;
    const { error } = await store.tabella('membri').delete().eq('user_id', m.user_id);
    if (error) throw Object.assign(error, { userMsg: 'Non sono riuscito a togliere l\'accesso' });
    toast('Accesso tolto. Per cancellare anche il suo account lancia lo script elimina_accesso.sql'); RAPP.lista = null; caricaAccessi(true); return;
  }
  toast(solo ? 'Eliminato con il suo account: se lo ricrei avrà una password nuova' : 'Accesso eliminato');
  RAPP.lista = null; caricaAccessi(true);
}
/** Password provvisoria nuova per una persona (per esempio se il messaggio non gli è mai arrivato). */
async function nuovaPwMembro(m) {
  const pw = pwProvvisoria();
  await store.rpc('nuova_password_membro', { utente: m.user_id, pw });
  caricaAccessi(true);
  setTimeout(() => sheetCredenziali({ nome: m.nome || '', email: m.email, pw, ruolo: m.ruolo, tel: m.telefono || '', conferma: false, nuova: true }), 50);
}
async function confermaPren(p) {
  const r = ACC.membri.find(m => m.user_id === p.rivenditore) || {};
  const dcr = datiClienteRiv(r), chi = dcr.cliente.nome;
  const s = p.scheda || {};
  const testo = schedaTesto(p);
  const mat = (s.materiale || []).filter(x => x.tipo || x.qta).map(x => `${n2(x.qta) || ''} ${x.tipo || ''}`.trim()).join(', ');
  const base = { cliente: chi, indirizzo: p.indirizzo || '', telefono: p.telefono || '', prenotazioneId: p.id, clienteFinale: p.cliente || '', riferimento: p.cliente || '', amm: 'da_cons', ...(sedeDi(r) ? { sede: sedeDi(r) } : {}), ...(p.scheda?.forse ? { forse: true } : {}) };
  base.clienteId = dcr.id || assicuraCliente(chi, { tipo: 'rivenditore', telefono: r.telefono, email: r.email });
  if (base.clienteFinale && stessoCliente(base.clienteFinale, '', chi, '')) { base.clienteFinale = ''; base.riferimento = ''; }
  const intE = s.modo === 'intervento' && S.interventi.find(x => x.id === s.interventoId && !x.dataProg);
  if (intE) {
    store.put('interventi', intE.id, { ...stripId(intE), dataProg: p.data, stato: 'programmato', prenotazioneId: p.id, ...(p.scheda?.forse ? { forse: true } : {}), ...(s.note ? { note: [intE.note, `Dal rivenditore: ${s.note}`].filter(Boolean).join('\n') } : {}) });
    const { error } = await store.tabella('prenotazioni').update({ stato: 'confermata', lavoro_id: intE.id, aggiornato: new Date().toISOString() }).eq('id', p.id);
    if (error) { store.put('interventi', intE.id, stripId(intE)); throw Object.assign(error, { userMsg: 'Non sono riuscito a confermare, riprova' }); }
    toast('Confermata: intervento in calendario'); return;
  }
  let kind, d;
  const pvE = s.modo === 'esistente' && S.preventivi.find(x => x.id === s.preventivoId);
  if (p.tipo === 'posa' && pvE) { kind = 'lavori'; d = { ...datiDaPrev(pvE), ...base, cliente: pvE.cliente?.nome || base.cliente, indirizzo: pvE.cantiere || base.indirizzo, riferimento: pvE.riferimento || base.riferimento || '', data: p.data, dataFine: p.data_fine > p.data ? p.data_fine : '', soloFeriali: true, calcolo: 'pezzo', importo: totPrev(pvE).imponibile, note: [pvE.oggetto, s.note].filter(Boolean).join(' – ') }; }
  else if (p.tipo === 'posa') { kind = 'lavori'; const aff = s.modo === 'affiancamento'; d = { ...base, data: p.data, dataFine: p.data_fine > p.data ? p.data_fine : '', soloFeriali: true, calcolo: aff ? 'ore' : 'pezzo', righe: [], installato: aff ? `Affiancamento a ore${s.descrizione ? ': ' + s.descrizione : ''}` : mat ? `Da posare: ${mat}` : '', note: testo.replace(/\n/g, ' · '), ...(aff ? { affiancamento: true } : {}) }; }
  else { kind = 'interventi'; d = { ...base, data: TODAY, dataProg: p.data, stato: 'programmato', urgenza: 'normale', descrizione: `${p.tipo === 'sopralluogo' ? 'SOPRALLUOGO\n' : ''}${testo}` }; }
  const id = store.put(kind, null, d);
  if (pvE) store.put('preventivi', pvE.id, { ...stripId(pvE), lavoroId: id });
  const { error } = await store.tabella('prenotazioni').update({ stato: 'confermata', lavoro_id: id, aggiornato: new Date().toISOString() }).eq('id', p.id);
  if (error) { store.drop(kind, id); throw Object.assign(error, { userMsg: 'Non sono riuscito a confermare, riprova' }); }
  toast(`Confermata: ${p.tipo === 'posa' ? 'posa' : 'intervento'} in calendario`);
  await caricaAccessi(true);
  return { kind, id };
}

/** La posa nata da una prenotazione è stata tolta o spostata: il rivenditore lo deve vedere. */
const ANNULLATA_INST = 'Annullata dall\'installatore';
async function annullaPrenotazioniDi(lavoroId, motivo = '') {
  if (!GESTORE() || store.st.mode === 'demo' || !lavoroId) return;
  try {
    const { data } = await store.tabella('prenotazioni').update({ stato: 'rifiutata', risposta: motivo ? `${ANNULLATA_INST}: ${motivo}` : ANNULLATA_INST, aggiornato: new Date().toISOString() }).eq('lavoro_id', lavoroId).eq('stato', 'confermata').select('id');
    if (data?.length) toast('Data annullata anche per il rivenditore'); caricaAccessi(true);
  } catch (e) { console.warn(e); }
}
async function spostaPrenotazioniDi(lavoroId, da, a) {
  if (!GESTORE() || store.st.mode === 'demo' || !lavoroId || !da) return;
  try { await store.tabella('prenotazioni').update({ data: da, data_fine: a && a > da ? a : da, aggiornato: new Date().toISOString() }).eq('lavoro_id', lavoroId).eq('stato', 'confermata'); caricaAccessi(true); } catch (e) { console.warn(e); }
}
/* ---------- vista RIVENDITORE ---------- */
const RIV = { mese: TODAY.slice(0, 7), occ: new Set(), mesiCaricati: new Set(), mie: [], da: '', a: '', carico: false, err: '', listino: null, listinoCarico: false, listinoErr: '', prev: null };
async function caricaRiv(forza) {
  const A = store.st.accesso;
  if (forza) { RIV.mesiCaricati.clear(); RIV.occ.clear(); RIV.forseOcc?.clear(); }
  try {
    const da = RIV.mese + '-01', a = iso(new Date(+RIV.mese.slice(0, 4), +RIV.mese.slice(5, 7) + 1, 0));
    if (!RIV.mesiCaricati.has(RIV.mese)) {
      const occ = await store.rpc('disponibilita', { da, a: piuGiorni(a, 7) });
      (occ || []).forEach(g => RIV.occ.add(String(g).slice(0, 10)));
      // giorni tenuti «in forse» dall'installatore (se lo script date_forse.sql non è ancora lanciato, restano solo «occupato»)
      try { const fo = await store.rpc('giorni_forse', { da, a: piuGiorni(a, 7) }); RIV.forseOcc = RIV.forseOcc || new Set(); (fo || []).forEach(g => RIV.forseOcc.add(String(g).slice(0, 10))); } catch {}
      RIV.mesiCaricati.add(RIV.mese);
    }
    const { data, error } = await store.tabella('prenotazioni').select('*').order('data', { ascending: false }).limit(60);
    if (error) throw error;
    RIV.mie = data; RIV.err = '';
    // i lavori già segnati a suo nome nel calendario (anche quelli di prima del suo accesso)
    if (forza || !RIV.lavori) {
      try { RIV.lavori = await store.rpc('lavori_rivenditore', { da: piuGiorni(TODAY, -400), a: piuGiorni(TODAY, 400) }) || []; }
      catch { RIV.lavori = RIV.lavori || []; }
      try { RIV.daProg = await store.rpc('da_programmare_rivenditore') || []; } catch { RIV.daProg = RIV.daProg || []; }
    }
  } catch (e) { console.warn(e); RIV.err = e.userMsg || 'Non riesco a leggere il calendario: controlla la rete.'; }
  RIV.carico = true; RIV.t = Date.now(); render(); void A;
}
function statoGiorno(k) {
  const A = store.st.accesso, dow = pd(k).getDay();
  const LL = (RIV.lavori || []).filter(l => l.data && k >= l.data && k <= (l.dataFine && l.dataFine > l.data ? l.dataFine : l.data));
  if (LL.length) { const lav = LL[0], tipo = lav.kind === 'lavori' ? 'posa' : 'intervento', rif = String(lav.riferimento || '').trim();
    return ['lav', `${lav.forse ? 'Forse · tuo' : 'Tuo lavoro'} · ${tipo}${rif ? ' · ' + rif : ''}${LL.length > 1 ? ` (+${LL.length - 1})` : ''}`, (lav.forse ? '? ' : '') + (rif || (lav.forse ? 'Forse' : lav.kind === 'lavori' ? 'Posa' : 'Interv.')) + (LL.length > 1 ? ` +${LL.length - 1}` : ''), !!lav.forse && LL.every(x => x.forse)]; }
  const mia = RIV.mie.find(p => ['richiesta', 'confermata'].includes(p.stato) && k >= p.data && k <= p.data_fine);
  if (mia) return mia.stato === 'confermata' ? ['mia', 'Tua · confermata'] : ['mia', 'Tua richiesta · in forse finché non la accetto', '', true];
  if (!(A.giorni || [1, 2, 3, 4, 5]).includes(dow) || festivi(+k.slice(0, 4)).has(k)) return ['chiuso', 'Chiuso'];
  if (RIV.occ.has(k)) return RIV.forseOcc?.has(k) ? ['occ', 'Occupato da un altro lavoro, non ancora sicuro', '', true] : ['occ', 'Occupato'];
  if (k < piuGiorni(TODAY, A.preavviso ?? 2)) return ['no', k < TODAY ? '' : 'Preavviso troppo breve'];
  const max = new Date(pd(TODAY)); max.setMonth(max.getMonth() + (A.mesi ?? 4));
  if (k > iso(max)) return ['no', 'Non ancora prenotabile'];
  return ['lib', 'Libero'];
}
function rRivenditore() {
  const A = store.st.accesso;
  if (!RIV.carico) { caricaRiv(); return `<div class="empty">Caricamento del calendario…</div>`; }
  const [y, m] = RIV.mese.split('-').map(Number);
  const first = new Date(y, m - 1, 1), off = (first.getDay() + 6) % 7, dim = new Date(y, m, 0).getDate();
  let cells = ['L', 'M', 'M', 'G', 'V', 'S', 'D'].map(d => `<div class="dow">${d}</div>`).join('');
  for (let i = 0; i < off; i++) cells += '<div class="day blank"></div>';
  for (let d = 1; d <= dim; d++) {
    const k = `${RIV.mese}-${String(d).padStart(2, '0')}`; const [s, l, rifG, fo] = statoGiorno(k);
    const sel = RIV.da && (k === RIV.da || (RIV.a && k >= RIV.da && k <= RIV.a));
    cells += `<button class="day rv-${s} ${fo ? (s === 'lav' || s === 'mia' ? 'rv-forsemio' : 'rv-forseocc') : ''} ${sel ? 'sel' : ''} ${k === TODAY ? 'today' : ''}" data-act="rivGiorno" data-arg="${k}" ${s === 'lib' || s === 'lav' || sel ? '' : 'aria-disabled="true"'} aria-label="${fmtD(k)}: ${l}" title="${l}" type="button"><span class="n">${d}</span><span class="rvl${s === 'lav' ? ' rvrif' : ''}">${s === 'lav' ? esc(rifG) : s === 'lib' ? 'libero' : s === 'occ' ? (fo ? '? occ.' : 'occupato') : s === 'mia' ? (fo ? '? tua' : 'tua') : ''}</span></button>`;
  }
  const lavorative = RIV.da ? giorniLavorativi(RIV.da, RIV.a || RIV.da).length : 0;
  const attive = RIV.mie.filter(p => p.stato !== 'annullata' && p.data_fine >= TODAY);
  const vecchie = RIV.mie.filter(p => !attive.includes(p)).slice(0, 10);
  return `<div class="rivhead"><div><div class="small muted">Calendario di</div><h2>${esc(A.installatore || 'Cassero Installazioni')}</h2></div><div class="row"><button class="btn sm" data-act="rivAggiorna" type="button">Aggiorna</button>${A.telefonoInstallatore ? `<a class="btn sm" href="tel:${esc(A.telefonoInstallatore)}">Chiama</a>` : ''}</div></div>
  <div class="small muted">Ciao ${esc(conSede(A.azienda || A.nome || '', A))}: le giornate <b>libere</b> si possono prenotare. Tocca il primo giorno e, se ti servono più giorni, l'ultimo. Ogni prenotazione la confermo io.</div>
  ${RIV.err ? `<div class="notice small">${esc(RIV.err)}</div>` : ''}
  <section class="stack">
    <div class="cal-head"><button class="iconbtn" data-act="rivMese" data-arg="-1" aria-label="Mese precedente" type="button" ${RIV.mese <= piuGiorni(TODAY, -365).slice(0, 7) ? 'disabled' : ''}>${svg('l')}</button><h2>${monthName(RIV.mese)}</h2><button class="iconbtn" data-act="rivMese" data-arg="1" aria-label="Mese successivo" type="button">${svg('r')}</button></div>
    <div class="cal rivcal">${cells}</div>
    <div class="legend"><span><i class="lg rv-lib"></i> libero</span><span><i class="lg rv-occ"></i> occupato</span><span><i class="lg rv-occ rv-forseocc"></i> ? occupato (forse)</span><span><i class="lg rv-lav"></i> tuoi lavori</span><span><i class="lg rv-forsemio"></i> tue date in forse</span><span><i class="lg rv-mia"></i> tue prenotazioni</span><span><i class="lg rv-chiuso"></i> chiuso</span></div>
    ${RIV.da ? `<div class="selbar"><div><b>${RIV.a && RIV.a !== RIV.da ? `Dal ${fmtD(RIV.da, { day: 'numeric', month: 'short' })} al ${fmtD(RIV.a, { day: 'numeric', month: 'short' })}` : fmtD(RIV.da, { weekday: 'long', day: 'numeric', month: 'long' })}</b><div class="small">${lavorative} ${lavorative === 1 ? 'giornata' : 'giornate'} di lavoro${RIV.a ? '' : ' · tocca un altro giorno per prenderne di più'}</div></div><div class="row"><button class="btn sm" data-act="rivAnnullaSel" type="button">Annulla</button><button class="btn sm primary" data-act="rivPrenota" type="button">Prenota</button></div></div>` : ''}
  </section>
  ${['granted', 'unsupported', 'notready'].includes(pushState()) ? '' : `<section class="panel stack"><div><b>Avvisi sul telefono</b><div class="small muted">Ti arriva una notifica quando confermo, sposto o annullo una prenotazione e quando il tuo preventivo è pronto.</div></div>${statoDispositivo()}</section>`}
  ${listaLavoriRiv()}
  <section class="stack"><h3>Le tue prenotazioni</h3>
    ${attive.map(cardMiaPren).join('') || `<div class="empty small">Nessuna prenotazione in corso.</div>`}
    ${vecchie.length ? `<details><summary class="small muted">Precedenti e annullate</summary><div class="stack">${vecchie.map(cardMiaPren).join('')}</div></details>` : ''}
  </section>
  <div class="row between small muted"><span>${esc(store.st.email)}</span><button class="linkbtn" data-act="logout" type="button">Esci</button></div>`;
}
function cardLavRiv(l) {
  const quando = l.dataFine && l.dataFine > l.data ? `Dal ${fmtD(l.data, { day: 'numeric', month: 'short' })} al ${fmtD(l.dataFine, { day: 'numeric', month: 'short', year: 'numeric' })}` : fmtD(l.data, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
  const ora = testoOrario(l);
  const st = l.fatto ? ['ok', l.kind === 'lavori' ? 'Eseguita' : 'Completato'] : l.data < TODAY ? ['warn', 'In corso'] : ['in', 'In programma'];
  return `<div class="card tap" data-act="rivLav" data-id="${esc(l.id)}" data-arg="${esc(l.kind)}" role="button" tabindex="0"><div class="row between"><span class="t">${l.kind === 'lavori' ? 'Posa' : 'Intervento'}${l.riferimento ? ` <small class="rif">Rif. ${esc(l.riferimento)}</small>` : ''}</span><span class="chip ${st[0]}">${st[1]}</span></div>
    <div class="meta"><span>${svg('cal', 'i')} ${quando}${ora ? ' · ' + esc(ora) : ''}</span>${l.indirizzo ? `<span>${svg('pin', 'i')} ${esc(l.indirizzo)}</span>` : ''}</div>
    ${l.cosa ? `<div class="small prewrap">${esc(l.cosa)}</div>` : ''}
    ${(l.sospesi || []).length ? `<div class="sospcard"><b>Da completare</b><ul>${l.sospesi.map(t => `<li>${esc(t)}</li>`).join('')}</ul></div>` : ''}</div>`;
}
const lavDaFare = l => !l.fatto && (l.dataFine && l.dataFine > l.data ? l.dataFine : l.data) >= TODAY;
/** Il giorno toccato nel calendario: se c'è un solo lavoro si apre quello, altrimenti l'elenco. */
function sheetGiornoRiv(k) {
  const L = (RIV.lavori || []).filter(l => l.data && k >= l.data && k <= (l.dataFine && l.dataFine > l.data ? l.dataFine : l.data));
  if (L.length === 1) return sheetLavRiv(L[0]);
  openSheet(fmtD(k, { weekday: 'long', day: 'numeric', month: 'long' }), `<div class="stack">${L.map(cardLavRiv).join('')}</div>`, null);
}
/** Scheda di un lavoro del rivenditore: la programmazione e, se il lavoro è ancora da fare, la correzione di cliente, indirizzo e telefono. */
/* note, materiali e allegati dell'installatore che il rivenditore vede (il diario no) */
function allegatiInst(l) { const L = (l.allegati || []).filter(f => f && f.path); return { foto: L.filter(eImmagine), altri: L.filter(f => !eImmagine(f)) }; }
function notaInstHtml(l) {
  const { foto, altri } = allegatiInst(l), mats = (l.materiali || []).filter(m => m && m.nome);
  if (!l.note && !mats.length && !foto.length && !altri.length) return '';
  const rif = `data-id="${esc(l.id)}" data-kind="${esc(l.kind)}"`;
  return `<div class="fieldset"><span class="fs-t">Dall'installatore</span>
    ${l.note ? `<div class="small prewrap">${esc(l.note)}</div>` : ''}
    ${mats.length ? `<div class="small muted">Materiale: ${mats.map(m => esc(m.nome) + (n2(m.qta) ? ' ' + esc(num(n2(m.qta))) : '')).join(', ')}</div>` : ''}
    ${foto.length ? `<div class="small muted">Foto (${foto.length})</div><div class="thumbs">${foto.map((f, i) => `<button type="button" class="thumbbtn" data-act="rivAllFoto" ${rif} data-arg="${i}" aria-label="Apri la foto ${i + 1} di ${foto.length}"><img data-file="${esc(f.mini || f.path)}" alt=""></button>`).join('')}</div>` : ''}
    ${altri.length ? `<div class="files">${altri.map((f, i) => `<div class="file">${svg('doc', 'i')}<button type="button" class="open" data-act="rivAllFile" ${rif} data-arg="${i}">${esc(f.nome || 'File')}</button></div>`).join('')}</div>` : ''}
  </div>`;
}
/** Scheda del rivenditore a tendine: documenti e foto dell'installatore (anteprime grandi, si aprono a schermo intero), i suoi file, le note. */
function tendineRiv(l) {
  const { foto, altri } = allegatiInst(l), mats = (l.materiali || []).filter(m => m && m.nome);
  const rif = `data-id="${esc(l.id)}" data-kind="${esc(l.kind)}"`;
  const note = [l.note ? `<div><div class="small muted">Dall'installatore</div><div class="small prewrap">${esc(l.note)}</div></div>` : '',
    l.noteRiv ? `<div><div class="small muted">Le tue note per l'installazione</div><div class="small prewrap">${esc(l.noteRiv)}</div></div>` : '',
    (l.sospesi || []).length ? `<div class="sospcard"><b>Da completare</b><ul>${l.sospesi.map(t => `<li>${esc(t)}</li>`).join('')}</ul></div>` : ''].filter(Boolean);
  return tend('rdoc', 'Documenti', altri.length, altri.length ? `<div class="files">${altri.map((f, i) => `<div class="file">${svg('doc', 'i')}<button type="button" class="open" data-act="rivAllFile" ${rif} data-arg="${i}">${esc(f.nome || 'File')}</button></div>`).join('')}</div>` : '<div class="small muted">Nessun documento dall\'installatore.</div>', altri.length > 0)
    + tend('rfoto', 'Foto', foto.length, foto.length ? `<div class="thumbs big">${foto.map((f, i) => `<button type="button" class="thumbbtn" data-act="rivAllFoto" ${rif} data-arg="${i}" aria-label="Apri la foto ${i + 1} di ${foto.length}"><img data-file="${esc(f.mini || f.path)}" alt=""></button>`).join('')}</div><div class="small muted">Tocca una foto per vederla a schermo intero.</div>` : '<div class="small muted">Nessuna foto dall\'installatore.</div>', foto.length > 0)
    + tend('rmiei', 'Le tue foto e i tuoi documenti', 0, fileCantHtml([[store.uid(), chiaveCantRiv(l)]], { agg: l.stato === 'annullato' || soloGuarda() ? '' : chiaveCantRiv(l), tipo: l.kind, lavoro: l.id, titolo: 'Caricati da te' }))
    + (mats.length ? tend('rmat', 'Materiale', mats.length, `<div class="small">${mats.map(m => esc(m.nome) + (n2(m.qta) ? ' ' + esc(num(n2(m.qta))) : '')).join(' · ')}</div>`) : '')
    + (note.length ? tend('rnote', 'Note e cose da completare', note.length, note.join(''), true) : '');
}
const trovaLavRiv = (id, kind) => [...(RIV.lavori || []), ...(RIV.daProg || []), ...(RIV.vecchi || [])].find(x => x.id === id && x.kind === kind);
/** Chi può correggere: gli interventi sempre (anche fatti o da programmare), le pose solo finché sono da fare. */
const puoModRiv = l => RIV.lavModOk !== false && !soloGuarda() && l.stato !== 'annullato' && (l.kind === 'interventi' || lavDaFare(l));
function sheetLavRiv(l, modifica = false) {
  const nome = l.kind === 'lavori' ? 'Posa' : 'Intervento';
  const quando = !l.data ? (l.daProgrammare ? 'Da programmare: ancora senza data' : 'Senza data') : l.dataFine && l.dataFine > l.data ? `Dal ${fmtD(l.data, { weekday: 'short', day: 'numeric', month: 'short' })} al ${fmtD(l.dataFine, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}` : fmtD(l.data, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const ora = l.data ? testoOrario(l) : '', puo = puoModRiv(l);
  const mappa = l.indirizzo ? `https://maps.google.com/?q=${encodeURIComponent(l.indirizzo)}` : '';
  if (modifica && puo) {
    openSheet(`Correggi ${nome.toLowerCase()}`, `
      <div class="small muted">${esc(quando)}${ora ? ' · ' + esc(ora) : ''}. Inserisci o correggi i dati del cliente e le note: l'installatore riceve l'avviso e vede che cosa hai cambiato.${l.data ? ' Per le date usa «Le giornate» nella scheda.' : ''} Foto e documenti li aggiungi nella scheda.</div>
      ${F('Cliente finale', inp('lr_rif', l.riferimento || '', 'text', 'placeholder="Es. Sig. Rossi"'))}
      ${F('Indirizzo del cantiere', inp('lr_ind', l.indirizzo || '', 'text', 'placeholder="Comune e indirizzo"'))}
      ${campiTel(l, 'lr_')}
      ${'noteRiv' in l ? F('Note per l\'installazione', `<textarea name="lr_note" id="f_lr_note" rows="4" maxlength="2000" placeholder="Es. citofono Rossi, scarico dal cortile, vetri già in cantiere">${esc(l.noteRiv || '')}</textarea>`) : ''}`,
    async fd => {
      const dati = { riferimento: String(fd.get('lr_rif') || '').trim(), indirizzo: String(fd.get('lr_ind') || '').trim(), ...leggiTel(fd, 'lr_'), ...('noteRiv' in l ? { noteRiv: String(fd.get('lr_note') || '').trim() } : {}) };
      if (!dati.indirizzo && !l.daProgrammare) throw Object.assign(new Error('vuoto'), { userMsg: 'Scrivi l\'indirizzo del cantiere' });
      let esito;
      try { esito = await store.rpc('modifica_lavoro_rivenditore', { tipo: l.kind, lavoro: l.id, dati }); }
      catch (e) { if (/find the function|schema cache|does not exist/i.test(e.message || '')) { RIV.lavModOk = false; e.userMsg = 'La modifica dei lavori non è ancora attiva: avvisa l\'installatore.'; } else if (/già stato fatto|passato/.test(e.message || '')) e.userMsg = l.kind === 'interventi' ? 'Non è ancora attivo per gli interventi già fatti o da programmare: avvisa l\'installatore.' : e.message; throw e; }
      if (esito === 'uguale') { toast('Non hai cambiato niente'); return; }
      Object.assign(l, dati, { modificato: new Date().toISOString() });
      toast('Dati aggiornati: l\'installatore è avvisato'); caricaRiv(true);
    }, { saveLabel: 'Salva le modifiche' });
    return;
  }
  openSheet(nome, `
    <div class="stack">
      <div class="meta"><span>${svg('cal', 'i')} ${esc(quando)}${ora ? ' · ' + esc(ora) : ''}</span></div>
      ${l.forse && soloGuarda() ? '<div class="notice small"><span class="chip forse">Data in forse</span> Non è ancora sicura.</div>' : ''}
      ${l.forse && !soloGuarda() ? `<div class="notice small"><span class="chip forse">Data in forse</span> <b>Non è ancora sicura.</b> L'installatore ti tiene questa data. Se il lavoro c'è, conferma; ${l.dataForse ? 'se non serve, annullala e il giorno torna libero.' : 'per spostarla o toglierla chiama l\'installatore.'}
        <div class="row" style="margin-top:8px"><button class="btn sm primary" type="button" data-act="rivForse" data-arg="conferma" data-id="${esc(l.id)}" data-kind="${esc(l.kind)}">${svg('check', 'i')} Confermo la data</button>${l.dataForse ? `<button class="btn sm" type="button" data-act="rivForse" data-arg="annulla" data-id="${esc(l.id)}" data-kind="${esc(l.kind)}">Annulla questa data</button>` : ''}</div></div>` : ''}
      <div class="fieldset"><span class="fs-t">Cliente e cantiere</span>
        <div><div class="small muted">Cliente finale</div><b>${esc(l.riferimento || '—')}</b></div>
        <div><div class="small muted">Indirizzo</div>${l.indirizzo ? `<a href="${mappa}" target="_blank" rel="noopener">${esc(l.indirizzo)}</a>` : '—'}</div>
        <div><div class="small muted">Telefono</div>${telefoni(l).length ? `<div class="links">${telLinks(l)}</div>` : '—'}</div>
        ${l.modificato ? `<div class="small muted">Dati corretti da te il ${quandoMod(l.modificato)}</div>` : ''}
      </div>
      ${(l.voci || []).length || l.cosa ? `<div class="fieldset"><span class="fs-t">${l.kind === 'lavori' ? 'Cosa si posa' : 'Cosa si fa'}</span>
        ${(l.voci || []).length ? `<ul class="small">${l.voci.map(v => `<li>${v.qta != null && v.qta !== '' ? esc(num(n2(v.qta))) + (v.unita && v.unita !== 'pz' ? ' ' + esc(v.unita) : '') + ' × ' : ''}${esc(v.descr || '')}</li>`).join('')}</ul>` : ''}
        ${l.cosa ? `<div class="small prewrap">${esc(l.cosa)}</div>` : ''}</div>` : ''}
      ${tendineRiv(l)}
      ${puo && l.stato !== 'annullato' && (l.kind === 'interventi' ? (l.data || '') > TODAY : l.data > TODAY || (l.dataFine || '') > TODAY) ? giornateRivHtml(l) : ''}
      ${l.daProgrammare && !soloGuarda() && !intDataChiesta(l.id) ? `<button class="btn primary" data-act="rivPerInt" data-id="${esc(l.id)}" type="button">${svg('cal', 'i')} Scegli la data</button>` : ''}
      ${l.daProgrammare && intDataChiesta(l.id) ? '<div class="small muted">Hai già chiesto una data: aspetta che la confermi.</div>' : ''}
      ${puo ? `<button class="btn" data-act="rivLavMod" data-id="${esc(l.id)}" data-arg="${esc(l.kind)}" type="button">${'noteRiv' in l ? 'Inserisci o correggi cliente, indirizzo, telefono e note' : 'Correggi cliente, indirizzo o telefono'}</button>`
        : soloGuarda() ? '<div class="small muted">Solo consultazione: le modifiche le fa chi gestisce i cantieri.</div>' : lavDaFare(l) ? '' : '<div class="small muted">Lavoro già fatto: per correzioni chiama l\'installatore.</div>'}
    </div>`, null);
}
/** Le giornate del lavoro: cambia le date, stacca un giorno per un altro cantiere, toglie un giorno. */
function giornateRivHtml(l) {
  const multi = l.kind === 'lavori' && l.dataFine && l.dataFine > l.data;
  const G = multi ? giorniLavorativi(l.data, l.dataFine).filter(g => g > TODAY) : [];
  const rif = `data-id="${esc(l.id)}" data-kind="${esc(l.kind)}"`;
  return `<div class="fieldset"><span class="fs-t">Le giornate</span>
    ${multi ? `<div class="small muted">Ogni giorno lo puoi lasciare qui, usare per un altro cantiere o togliere: non devi cancellare e richiedere la data.</div>
    <div class="stack">${G.map(g => `<div class="row between giornorow"><span class="small"><b>${esc(fmtD(g, { weekday: 'short', day: 'numeric', month: 'short' }))}</b></span><span class="row"><button type="button" class="btn sm" data-act="rivDividi" ${rif} data-arg="${g}">Altro cantiere</button><button type="button" class="btn sm" data-act="rivTogliG" ${rif} data-arg="${g}">Non serve</button></span></div>`).join('')}</div>` : ''}
    <button type="button" class="btn sm" data-act="rivCambiaDate" ${rif}>${svg('cal', 'i')} Cambia le date</button>
  </div>`;
}
function sheetCambiaDate({ tipo, id, da, a, intervento = false, titolo = '' }) {
  const min = piuGiorni(TODAY, store.st.accesso?.preavviso ?? 2);
  openSheet('Cambia le date', `
    ${titolo ? `<div class="small"><b>${esc(titolo)}</b></div>` : ''}
    <div class="small muted">Scegli i giorni nuovi: devono essere liberi. L'installatore riceve l'avviso con le date di prima e quelle nuove.</div>
    <div class="g2">${F(intervento ? 'Giorno' : 'Dal', inp('cd_da', da >= min ? da : min, 'date', `required min="${min}"`))}${intervento ? '' : F('Al', inp('cd_a', a && a >= min ? a : (da >= min ? da : min), 'date', `min="${min}"`))}</div>`,
  async fd => {
    const d1 = String(fd.get('cd_da') || ''), d2 = intervento ? d1 : String(fd.get('cd_a') || '') || d1;
    if (!d1) throw Object.assign(new Error('d'), { userMsg: 'Scegli il giorno' });
    if (d2 < d1) throw Object.assign(new Error('d'), { userMsg: 'Il giorno di fine viene prima dell\'inizio' });
    try { await store.rpc('cambia_date_rivenditore', { tipo, id, da: d1, a: d2 }); }
    catch (e) { if (/find the function|schema cache|does not exist/i.test(e.message || '')) e.userMsg = 'Non è ancora attivo: avvisa l\'installatore.'; else e.userMsg = e.userMsg || e.message; throw e; }
    toast('Date cambiate: l\'installatore è avvisato'); await caricaRiv(true);
  }, { saveLabel: 'Cambia le date' });
}
function sheetDividiGiorno(l, g) {
  openSheet('Altro cantiere', `
    <div class="small"><b>${esc(fmtD(g, { weekday: 'long', day: 'numeric', month: 'long' }))}</b> esce da «${esc(l.riferimento || 'questa posa')}» e diventa una posa a sé.</div>
    ${F('Cliente finale del nuovo cantiere *', inp('dv_rif', '', 'text', 'required maxlength="120" placeholder="Es. Sig. Bianchi"'))}
    ${F('Indirizzo', inp('dv_ind', '', 'text', 'placeholder="Se lo lasci vuoto resta quello di prima"'))}
    ${F('Telefono del cliente', inp('dv_tel', '', 'tel'))}
    ${F('Cosa c\'è da fare', `<textarea name="dv_nota" id="f_dv_nota" rows="3" maxlength="2000" placeholder="Es. 2 porte interne da montare"></textarea>`)}`,
  async fd => {
    const rif = String(fd.get('dv_rif') || '').trim(); if (!rif) throw Object.assign(new Error('r'), { userMsg: 'Scrivi il cliente del nuovo cantiere' });
    try { await store.rpc('dividi_giorno_rivenditore', { lavoro: l.id, giorno: g, riferimento: rif, indirizzo: String(fd.get('dv_ind') || '').trim(), telefono: String(fd.get('dv_tel') || '').trim(), nota: String(fd.get('dv_nota') || '').trim() }); }
    catch (e) { if (/find the function|schema cache|does not exist/i.test(e.message || '')) e.userMsg = 'Non è ancora attivo: avvisa l\'installatore.'; else e.userMsg = e.userMsg || e.message; throw e; }
    toast('Fatto: quel giorno è un cantiere nuovo'); await caricaRiv(true);
  }, { saveLabel: 'Crea il cantiere' });
}
function listaLavoriRiv() {
  const L = RIV.lavori || []; if (!L.length) return listaDaProgRiv();
  const fine = l => l.dataFine && l.dataFine > l.data ? l.dataFine : l.data;
  const prossimi = L.filter(l => fine(l) >= TODAY).sort((a, b) => a.data.localeCompare(b.data));
  const passati = L.filter(l => fine(l) < TODAY).sort((a, b) => b.data.localeCompare(a.data));
  void passati;
  return `${listaDaProgRiv()}<section class="stack"><h3>I tuoi lavori in programma</h3>
    <div class="small muted">Le pose e gli interventi in programma a tuo nome nel mio calendario. Tocca un lavoro (o il giorno nel calendario) per vedere la programmazione e correggere cliente, indirizzo e telefono.</div>
    ${prossimi.map(cardLavRiv).join('') || '<div class="empty small">Nessun lavoro in programma.</div>'}
    ${passati.length ? `<div class="small muted">I lavori conclusi li trovi in «I tuoi documenti», con il rapporto in PDF.</div>` : ''}
  </section>`;
}
function giorniLavorativi(da, a) {
  const g = store.st.accesso.giorni || [1, 2, 3, 4, 5], out = [];
  for (let k = da; k <= a; k = piuGiorni(k, 1)) if (g.includes(pd(k).getDay()) && !festivi(+k.slice(0, 4)).has(k)) out.push(k);
  return out;
}
function cardMiaPren(p) {
  const st = String(p.risposta || '').startsWith(ANNULLATA_INST) ? ['bad', 'Annullata'] : { richiesta: ['warn', 'Da confermare'], confermata: ['ok', 'Confermata'], rifiutata: ['bad', 'Non disponibile'], annullata: ['', 'Annullata da te'] }[p.stato];
  return `<div class="card"><div class="row between"><span class="t">${p.data_fine > p.data ? `${fmtD(p.data, { day: 'numeric', month: 'short' })} – ${fmtD(p.data_fine, { day: 'numeric', month: 'short' })}` : fmtD(p.data, { weekday: 'short', day: 'numeric', month: 'short' })}</span><span class="chip ${st[0]}">${st[1]}</span></div>
    <div class="small muted">${p.scheda?.forse ? '<span class="chip forse">Data forse</span> ' : ''}${{ posa: 'Posa', intervento: 'Intervento', sopralluogo: 'Sopralluogo' }[p.tipo]} · ${esc(p.cliente || '')} · ${esc(p.indirizzo || '')}</div>
    ${p.risposta ? `<div class="small">Risposta: ${esc(p.risposta)}</div>` : ''}
    ${p.stato === 'richiesta' && !soloGuarda() ? `<div class="row"><button class="linkbtn small" data-act="rivCambiaPren" data-id="${p.id}" type="button">Cambia le date</button><button class="linkbtn small" data-act="rivAnnulla" data-id="${p.id}" type="button">Annulla la richiesta</button></div>` : ''}</div>`;
}
async function inviaPrenRiv(da, a, scheda, docs, tipo = 'posa', extra = {}) {
  const nuova = await store.rpc('prenota', { da, a, tipo, cliente: extra.cliente || '', indirizzo: extra.indirizzo || '', telefono: extra.telefono || '', scheda });
  RIV.da = RIV.a = '';
  let msg = 'Richiesta inviata: la data è in forse per te finché non la accetto';
  if (docs.length) {
    const perse = typeof nuova === 'string' && nuova ? await caricaFileCant(nuova, [], docs) : docs.length;
    msg = perse ? `Richiesta inviata, ma ${perse} file non sono stati caricati: aggiungili dal lavoro quando è confermato` : `Richiesta inviata con ${docs.length} file: la data è in forse per te`;
  }
  pDocs = []; RIV.perInt = ''; toast(msg);
  await caricaRiv(true);
}
/** Interventi da programmare (cose da completare): li vede il rivenditore, e chiede lui la data se vuole. */
const intDataChiesta = id => (RIV.mie || []).some(p => p.scheda?.interventoId === id && !['rifiutata', 'annullata', 'confermata'].includes(p.stato));
function listaDaProgRiv() {
  const L = RIV.daProg || []; if (!L.length) return '';
  return `<section class="stack"><h3>Da programmare (${L.length})</h3>
    <div class="small muted">Lavori da completare o interventi ancora senza data. Toccane uno per aprirlo e inserire dati, note, foto e documenti. Li metto io in calendario, oppure scegli tu il giorno.</div>
    ${L.map(l => `<div class="card tap" data-act="rivLav" data-id="${esc(l.id)}" data-arg="interventi" role="button" tabindex="0"><div class="row between"><span class="t">${esc(l.riferimento || 'Intervento')}</span>${intDataChiesta(l.id) ? '<span class="chip warn">Data chiesta</span>' : '<span class="chip in">Da programmare</span>'}</div>
      ${l.indirizzo ? `<div class="meta"><span>${svg('pin', 'i')} ${esc(l.indirizzo)}</span></div>` : ''}
      ${l.cosa ? `<div class="small prewrap">${esc(l.cosa)}</div>` : ''}${l.note ? `<div class="small muted prewrap">${esc(l.note)}</div>` : ''}
      ${!soloGuarda() && !intDataChiesta(l.id) ? `<div class="row"><button class="btn sm" data-act="rivPerInt" data-id="${esc(l.id)}" type="button">${svg('cal', 'i')} Scegli la data</button></div>` : ''}</div>`).join('')}
  </section>`;
}
/** I miei preventivi che posso mettere in calendario: non rifiutati e non ancora prenotati. */
function prevPrenotabili() {
  const giaPren = new Set((RIV.mie || []).filter(p => ['richiesta', 'confermata'].includes(p.stato)).map(p => p.scheda?.preventivoId).filter(Boolean));
  // tutti i preventivi che gli ho fatto, tranne quelli non accettati (quelli già diventati cantiere non sono più qui)
  return (RIV.prevDoc || []).filter(d => d.lavoro_id && d.esito !== 'rifiutato' && !giaPren.has(d.lavoro_id))
    .sort((a, b) => (b.esito === 'accettato') - (a.esito === 'accettato') || String(b.titolo).localeCompare(String(a.titolo)));
}
async function sheetPrenota() {
  const da = RIV.da, a = RIV.a || RIV.da;
  if (!RIV.listinoCarico) { try { await caricaListinoRiv(); } catch {} }
  const prevOk = prevPrenotabili(), intOk = (RIV.daProg || []).filter(l => !intDataChiesta(l.id)), perInt = intOk.some(l => l.id === RIV.perInt) ? RIV.perInt : '';
  svuotaRvFoto(); rvMax = MAX_FOTO_CANT; pDocs = [];
  openSheet('Chiedi la data', `
    <div class="notice small"><b>${a > da ? `Dal ${fmtD(da, { day: 'numeric', month: 'long' })} al ${fmtD(a, { day: 'numeric', month: 'long' })}` : fmtD(da, { weekday: 'long', day: 'numeric', month: 'long' })}</b> · la data resta <b>in forse per te</b> finché non la accetto: nessun altro la può chiedere.</div>
    <div class="fieldset"><span class="fs-t">Per cosa</span>
      ${intOk.length ? `<label class="radiorow"><input type="radio" name="pmodo" value="intervento" ${perInt ? 'checked' : ''}><span><b>Un lavoro da programmare</b><small>Una cosa da completare o un intervento che è già nella tua lista «Da programmare».</small></span></label>` : ''}
      <label class="radiorow"><input type="radio" name="pmodo" value="preventivo" ${perInt ? '' : 'checked'}><span><b>Un lavoro nuovo da preventivare</b><small>Scrivi cosa c'è da fare: ti preparo il preventivo per questa data.</small></span></label>
      ${prevOk.length ? `<label class="radiorow"><input type="radio" name="pmodo" value="esistente"><span><b>Un preventivo che ti ho già fatto</b><small>Scegli uno dei preventivi che ti ho mandato: diventa il cantiere di questa data.</small></span></label>` : ''}
      <label class="radiorow"><input type="radio" name="pmodo" value="affiancamento"><span><b>Affiancamento a ore</b><small>Vengo a lavorare insieme ai tuoi ragazzi: la giornata è a tariffa oraria.</small></span></label>
    </div>
    <div id="pInt" class="stack" ${perInt ? '' : 'hidden'}>
      ${F('Quale *', `<select id="f_pint" name="pint">${intOk.length > 1 ? '<option value="">Scegli…</option>' : ''}${intOk.map(l => `<option value="${esc(l.id)}" ${l.id === perInt ? 'selected' : ''}>${esc(l.riferimento || 'Intervento')}${l.cosa ? ' · ' + esc(l.cosa.replace(/\s+/g, ' ').slice(0, 60)) : ''}</option>`).join('')}</select>`)}
      ${F('Note (facoltative)', `<textarea id="f_pnotaint" name="pnotaint" rows="2" placeholder="Es. il cliente c'è solo al mattino"></textarea>`)}
    </div>
    <div id="pPrev" class="stack" ${perInt ? 'hidden' : ''}>
      ${F('Lavoro da fare *', `<textarea id="f_pdescr" name="pdescr" rows="4" placeholder="Es. 5 porte interne da montare in via Roma 12, smontaggio delle vecchie, coprifili…"></textarea>`)}
    </div>
    <div id="pEsist" class="stack" hidden>
      ${F('Preventivo *', `<select id="f_pprev" name="pprev"><option value="">Scegli…</option>${prevOk.map(d => `<option value="${esc(d.id)}">${esc(d.titolo || 'Preventivo')}${d.esito === 'accettato' ? (d.firma_path ? ' · firmato' : ' · accettato') : d.esito === 'variazione' ? ' · variazione chiesta' : ' · da firmare'}</option>`).join('')}</select>`)}
      <div class="notice small" id="pPrevNota" hidden>Questo preventivo non è ancora firmato. Puoi chiedere la data lo stesso: ${puoFirmare({ kind: 'preventivi' }) ? 'quando tocchi «Firma e chiedi la data» te lo apro: lo leggi, lo firmi e la richiesta parte da sola.' : 'lo deve firmare il titolare dalla sezione Documenti, così posso confermarla.'}</div>
      ${F('Note (facoltative)', `<textarea id="f_pnotaes" name="pnotaes" rows="2" placeholder="Es. il cliente è pronto, chiavi in portineria"></textarea>`)}
    </div>
    <div id="pAff" class="stack" hidden>
      ${F('Cosa farete insieme *', `<textarea id="f_paff" name="paff" rows="3" placeholder="Es. posa di 10 finestre con i miei due ragazzi, in via Roma 12"></textarea>`)}
      <div class="g2">${F('Quanti dei tuoi ragazzi', inp('pragazzi', '', 'number', 'min="0" max="20" inputmode="numeric"'))}${F('Orario indicativo', inp('porario', '', 'text', 'placeholder="Es. 8–17"'))}</div>
    </div>
    <div class="fieldset" id="pDocBox"><span class="fs-t">Documenti e foto (facoltativi)</span>
      <div class="small muted">Rilievo misure, foto del cantiere, documenti di trasporto, schede tecniche… (PDF, foto, Word, Excel; al massimo ${MAX_MB_DOC} MB l'uno)</div>
      <div class="stack doclist" id="pDocList"></div>
      <label class="btn sm" id="pDocPiu">${svg('doc', 'i')} Aggiungi documenti o foto<input type="file" id="pDocIn" accept="${ACCETTA_DOC},image/*" multiple hidden></label></div>
    <div class="small muted">* obbligatorio</div>`,
  async fd => {
    const modo = ['affiancamento', 'esistente', 'intervento'].includes(fd.get('pmodo')) ? fd.get('pmodo') : 'preventivo';
    const scheda = { modo };
    if (modo === 'intervento') {
      const l = intOk.find(x => x.id === fd.get('pint'));
      if (!l) throw Object.assign(new Error('int'), { userMsg: 'Scegli quale lavoro' });
      Object.assign(scheda, { interventoId: l.id, descrizione: l.cosa || 'Lavoro da completare', note: String(fd.get('pnotaint') || '').trim() });
      return inviaPrenRiv(da, a, scheda, [...pDocs], 'intervento', { cliente: l.riferimento || '', indirizzo: l.indirizzo || '' });
    }
    if (modo === 'preventivo') {
      scheda.descrizione = String(fd.get('pdescr') || '').trim();
      if (!scheda.descrizione) throw Object.assign(new Error('descr'), { userMsg: 'Scrivi il lavoro da fare: mi serve per il preventivo' });
    } else if (modo === 'esistente') {
      const d = prevOk.find(x => x.id === fd.get('pprev'));
      if (!d) throw Object.assign(new Error('prev'), { userMsg: 'Scegli il preventivo' });
      Object.assign(scheda, { preventivoId: d.lavoro_id, preventivoTitolo: d.titolo || '', descrizione: `Posa del ${d.titolo || 'preventivo'}`, note: String(fd.get('pnotaes') || '').trim() });
      // non ancora firmato: prima lo apre e lo firma, poi la richiesta parte da sola
      if (d.esito !== 'accettato' && puoFirmare(d)) {
        const docs = [...pDocs];
        RIV.dopoFirma = { id: d.id, fn: () => inviaPrenRiv(da, a, scheda, docs) };
        setTimeout(() => { apriPdfRiv(d); toast('Leggi il preventivo e firmalo: dopo la firma la richiesta della data parte da sola'); }, 80);
        return;
      }
    } else {
      scheda.descrizione = String(fd.get('paff') || '').trim(); scheda.ragazzi = String(fd.get('pragazzi') || '').trim(); scheda.orario = String(fd.get('porario') || '').trim();
      if (!scheda.descrizione) throw Object.assign(new Error('aff'), { userMsg: 'Scrivi cosa farete insieme' });
    }
    await inviaPrenRiv(da, a, scheda, [...pDocs]);
  }, { saveLabel: 'Invia la richiesta' });
  document.querySelectorAll('#sheetBody input[name="pmodo"]').forEach(r => r.addEventListener('change', () => {
    const m = document.querySelector('#sheetBody input[name="pmodo"]:checked')?.value;
    $('#pPrev').hidden = m !== 'preventivo'; $('#pAff').hidden = m !== 'affiancamento'; $('#pEsist').hidden = m !== 'esistente'; if ($('#pInt')) $('#pInt').hidden = m !== 'intervento';
  }));
  const etichetta = () => {
    const m = document.querySelector('#sheetBody input[name="pmodo"]:checked')?.value, d = prevOk.find(x => x.id === $('#f_pprev')?.value);
    const firma = m === 'esistente' && d && d.esito !== 'accettato';
    $('#pPrevNota').hidden = !firma; const sb = $('#saveBtn'); if (sb) sb.textContent = firma && puoFirmare(d) ? 'Firma e chiedi la data' : 'Invia la richiesta';
  };
  $('#f_pprev')?.addEventListener('change', etichetta);
  document.querySelectorAll('#sheetBody input[name="pmodo"]').forEach(r => r.addEventListener('change', etichetta));
}

/* ---------- vista DIPENDENTE ---------- */
const DIP = { lavori: [], moduli: [], carico: false, err: '' };
async function caricaDip() {
  try {
    const [l, m] = await Promise.all([store.rpc('miei_lavori', { da: piuGiorni(TODAY, -21), a: piuGiorni(TODAY, 180) }), store.rpc('miei_moduli')]);
    DIP.lavori = l || []; DIP.moduli = m || []; DIP.err = '';
  } catch (e) { console.warn(e); DIP.err = e.userMsg || 'Non riesco a leggere i lavori: controlla la rete.'; }
  DIP.carico = true; DIP.t = Date.now(); render();
}
const fineLav = x => x.dataFine && x.dataFine > x.data ? x.dataFine : x.data;
function rDipendente() {
  const A = store.st.accesso;
  if (!DIP.carico) { caricaDip(); return `<div class="empty">Caricamento dei tuoi lavori…</div>`; }
  const L = DIP.lavori;
  const oggiL = L.filter(x => x.data <= TODAY && fineLav(x) >= TODAY);
  const pross = L.filter(x => x.data > TODAY);
  const fatti = L.filter(x => fineLav(x) < TODAY).reverse();
  return `<div class="rivhead"><div><div class="small muted">Ciao ${esc((A.nome || '').split(' ')[0])}</div><h2>I tuoi lavori</h2></div><button class="btn sm" data-act="dipAggiorna" type="button">Aggiorna</button></div>
  ${DIP.err ? `<div class="notice small">${esc(DIP.err)}</div>` : ''}
  <section class="stack"><h3>Oggi</h3>${oggiL.map(cardDip).join('') || '<div class="empty small">Oggi niente in calendario per te.</div>'}</section>
  <section class="stack"><h3>Prossimi</h3>${pross.map(cardDip).join('') || '<div class="empty small">Nessun lavoro in programma.</div>'}</section>
  ${fatti.length ? `<section class="stack"><h3>Ultimi giorni</h3>${fatti.slice(0, 15).map(cardDip).join('')}</section>` : ''}
  <section class="stack"><div class="row between"><h3>Moduli</h3><button class="btn sm primary" data-act="dipModNuovo" type="button">${svg('plus')} Nuovo modulo</button></div>
    <div class="small muted">Rapporto di assistenza, scheda di manutenzione, verbale di corretta installazione, consenso foto e video: si compilano qui, si firmano sullo schermo e diventano PDF. Dal tasto Modulo di un lavoro i dati del cliente sono già scritti.</div>${DIP.moduli.map(m => `<div class="card" role="button" tabindex="0" data-act="dipMod" data-id="${esc(m.id)}"><div class="row between"><span class="t">${esc(m.titolo)}</span><span class="chip ${m.stato === 'firmato' ? 'ok' : ''}">${m.stato === 'firmato' ? 'Firmato' : 'Da firmare'}</span></div><div class="small muted">${esc(m.cliente || '')} · ${fmtD(m.data)}</div></div>`).join('') || '<div class="empty small">Ancora nessuno: li compili dal lavoro, con il tasto Modulo.</div>'}</section>
  <div class="row between small muted"><span>${esc(store.st.email)}</span><button class="linkbtn" data-act="logout" type="button">Esci</button></div>`;
}
function cardDip(x) {
  const mio = x.mio || {};
  const giorni = x.dataFine && x.dataFine > x.data ? `dal ${fmtD(x.data, { weekday: 'short', day: 'numeric', month: 'short' })} al ${fmtD(x.dataFine, { weekday: 'short', day: 'numeric', month: 'short' })}` : fmtD(x.data, { weekday: 'long', day: 'numeric', month: 'long' });
  const voci = (x.voci || []).filter(v => v.descr);
  const altri = (x.squadra || []).map(s => s.nome).filter(n => n && n !== store.st.accesso.nome);
  return `<div class="card dipcard"><div class="row between"><span class="t">${x.kind === 'lavori' ? 'Posa' : 'Intervento'} · ${esc(x.cliente || '')}${rifDi(x) ? `<small class="rif">Rif. ${esc(rifDi(x))}</small>` : ''}</span>${mio.fatto ? '<span class="chip ok">Fatto</span>' : x.urgente ? '<span class="chip bad">Urgente</span>' : ''}</div>
    <div class="small"><b>${giorni}</b></div>
    ${x.indirizzo ? `<div class="small">${svg('pin', 'i')} ${esc(x.indirizzo)}</div>` : ''}
    ${telefoni(x).length ? `<div class="small links">${telLinks(x)}</div>` : ''}
    ${voci.length ? `<div class="small">${voci.map(v => `${num(v.qta)} ${esc(v.unita || '')} ${esc(v.descr)}`).join(' · ')}</div>` : x.installato ? `<div class="small">${esc(x.installato)}</div>` : ''}
    ${x.descrizione ? `<div class="small prewrap">${esc(x.descrizione)}</div>` : ''}
    ${x.note ? `<div class="small muted">${esc(x.note)}</div>` : ''}
    ${(x.materiali || []).length ? `<div class="small muted">Materiale: ${x.materiali.map(m => `${esc(m.nome)} ${num(m.qta)}`).join(', ')}</div>` : ''}
    ${altri.length ? `<div class="small muted">Con: ${altri.map(esc).join(', ')}</div>` : ''}
    ${mio.ore || mio.note ? `<div class="small muted">Tu: ${mio.ore ? num(mio.ore, 2) + ' ore' : ''}${mio.note ? ' · ' + esc(mio.note) : ''}</div>` : ''}
    ${x.indirizzo ? bottoniNav(x.indirizzo) : ''}
    <div class="row"><button class="btn sm primary" data-act="dipSegna" data-arg="${x.kind}" data-id="${esc(x.id)}" type="button">Ore e foto</button><button class="btn sm" data-act="dipModulo" data-arg="${x.kind}" data-id="${esc(x.id)}" type="button">Modulo</button></div></div>`;
}
let dipFoto = [];
function sheetSegna(x) {
  const mio = x.mio || {};
  dipFoto = [...(mio.foto || [])];
  const ore = mio.ore ?? oreGiornata(store.st.accesso.giornata && store.st.accesso.giornata.inizio ? store.st.accesso.giornata : IMP().giornata);
  openSheet(`${x.cliente || 'Lavoro'}`, `
    <div class="g2">${F('Ore lavorate', inp('dore', ore, 'number'))}<div class="f"><span>&nbsp;</span>${tog('dfatto', 'Lavoro finito', !!mio.fatto)}</div></div>
    ${F('Note per il titolare', `<textarea id="f_dnote" name="dnote" rows="3" placeholder="Cosa hai fatto, cosa manca, problemi…">${esc(mio.note || '')}</textarea>`)}
    <div class="fieldset"><span class="fs-t">Foto del cantiere</span><div class="thumbs" id="dipThumbs">${dipFoto.map(f => `<img data-file="${esc(f)}" alt="">`).join('')}</div>
      <label class="btn sm">${svg('cam', 'i')} Aggiungi foto<input type="file" id="dipFotoIn" accept="image/*" multiple hidden></label></div>`,
  async fd => {
    await store.rpc('segna_lavoro', { k: x.kind, rid: x.id, dati: { ore: n2(fd.get('dore')), fatto: !!fd.get('dfatto'), note: String(fd.get('dnote') || '').trim(), foto: dipFoto } });
    toast('Inviato al titolare'); caricaDip();
  }, { saveLabel: 'Invia' });
}
async function aggiungiFotoDip(files) {
  for (const f of files) {
    try {
      toast('Carico la foto…');
      const blob = await rimpicciolisci(f);
      const p = await store.uploadFile(blob, 'foto.jpg'); dipFoto.push(p);
      $('#dipThumbs')?.insertAdjacentHTML('beforeend', `<img data-file="${esc(p)}" alt="">`);
      hydrateFiles($('#dipThumbs'));
    } catch (e) { toast(e.userMsg || 'Foto non caricata'); }
  }
  toast(`${files.length === 1 ? 'Foto pronta' : 'Foto pronte'}: tocca Invia`);
}
function rimpicciolisci(file) {
  return new Promise(res => {
    const im = new Image(); const u = URL.createObjectURL(file);
    im.onload = () => { const s = Math.min(1, 1600 / Math.max(im.width, im.height)); const c = document.createElement('canvas'); c.width = im.width * s; c.height = im.height * s; c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(u); c.toBlob(b => res(b || file), 'image/jpeg', 0.8); };
    im.onerror = () => res(file); im.src = u;
  });
}


/* ---------- listino e preventivi per i rivenditori ---------- */
const PIANI = ['Piano terra', '1° piano', '2° piano', '3° piano', '4° piano', '5° piano o più', 'Su più piani'];
const GRUPPI_ESCLUSI = ['Smontaggio, scarico, tiro al piano e tariffa oraria', 'Assistenza e manutenzione'];
const vociPrev = L => L.voci.filter(v => !GRUPPI_ESCLUSI.includes(v.gruppo) && (v.unita || 'pz') === 'pz');
const nomeVoce = v => v.variante ? `${v.nome} – ${v.variante}` : v.nome;
/** Stima del preventivo dai dati del rivenditore: posa + smontaggio/smuratura + tiro al piano. */
function stimaPrev(d, L) {
  const V = id => L.voci.find(v => v.id === id);
  const out = [];
  const add = (v, qta, descr) => { if (!v || !n2(qta)) return; const p = v.prezzo == null || v.prezzo === '' ? null : n2(v.prezzo); out.push({ voce: v.id, descr: descr || nomeVoce(v), qta: n2(qta), prezzo: p, tot: p == null ? 0 : p * n2(qta) }); };
  let smon = 0, smur = 0, tiro = 0;
  for (const r of d.righe || []) {
    const v = V(r.voce); if (!v || !n2(r.qta)) continue;
    add(v, r.qta);
    if (r.vecchio === 'smontaggio') smon += n2(r.qta);
    if (r.vecchio === 'smuratura') smur += n2(r.qta);
    if (d.tiro && v.id !== 'alz') tiro += n2(r.qta);
  }
  add(V('smon'), smon, 'Smontaggio vecchi serramenti');
  add(V('smur'), smur, 'Smuratura vecchio telaio');
  add(V('tiro'), tiro, 'Tiro al piano');
  return { righe: out, totale: out.reduce((s, r) => s + r.tot, 0), daConcordare: out.some(r => r.prezzo == null) };
}
const LISTINO_RIV = () => { const l = RIV.listino?.listino; return l && Array.isArray(l.voci) ? { ...LISTINO_BASE, ...l } : LISTINO_BASE; };
async function caricaListinoRiv() {
  try { RIV.listino = await store.rpc('listino_rivenditore'); RIV.listinoErr = ''; }
  catch (e) { RIV.listino = null; RIV.listinoErr = /find the function|does not exist/i.test(e.message || '') ? 'Il listino non è ancora disponibile.' : (e.userMsg || 'Non riesco a leggere il listino.'); }
  try { const { data, error } = await store.tabella('richieste_preventivo').select('*').order('creato', { ascending: false }).limit(40); if (!error) RIV.prev = data; } catch {}
  // i preventivi in PDF che l'installatore ha messo nella mia area
  try {
    let { data, error } = await store.tabella('documenti_cliente').select('id,titolo,path,lavoro_id,kind,esito,esito_quando,esito_nota,firma_path').eq('kind', 'preventivi');
    if (error) ({ data, error } = await store.tabella('documenti_cliente').select('id,titolo,path,lavoro_id,kind,esito,esito_quando,esito_nota').eq('kind', 'preventivi'));
    if (error) ({ data, error } = await store.tabella('documenti_cliente').select('id,titolo,path,lavoro_id').eq('kind', 'preventivi'));
    RIV.prevDoc = error ? [] : data || [];
  } catch { RIV.prevDoc = []; }
  RIV.listinoCarico = true; render();
}
/** Sotto un preventivo nella mia area: «Accetto» / «Non lo accetto», oppure la risposta già data. Senza lo script non compare. */
/* ===== Il rivenditore apre il PDF a schermo intero e lo firma ===== */
let PDFJS = null;
async function pdfjs() {
  if (!PDFJS) { PDFJS = await import('./vendor/pdfjs/pdf.min.js'); PDFJS.GlobalWorkerOptions.workerSrc = new URL('./vendor/pdfjs/pdf.worker.min.js', location.href).href; }
  return PDFJS;
}
async function bytesDi(path) {
  const u = await store.fileUrl(path); if (!u) throw new Error('url');
  const r = await fetch(u); if (!r.ok) throw new Error('http ' + r.status);
  return new Uint8Array(await r.arrayBuffer());
}
const VIS = { d: null, path: '', titolo: '', bytes: null };
const firmabile = d => !!d && (d.kind === 'preventivi' || !!d.consuntivo);
function azioniPdfRiv(d) {
  if (!firmabile(d)) return '';
  const cons = !!d.consuntivo, id = esc(d.id);
  if (!d.esito && !puoFirmare(d)) return `<span class="small muted">${cons ? 'Il consuntivo lo firmano il titolare o l\'amministrazione.' : 'Il preventivo lo accetta e lo firma il titolare: la data la puoi già chiedere: la confermo quando è firmato.'}</span>`;
  if (!d.esito) return `<button type="button" class="btn primary" data-act="rivFirma" data-id="${id}">${svg('check', 'i')} Accetto e firmo</button>
    <button type="button" class="btn" data-act="${cons ? 'rivConsEsito' : 'rivPrevEsito'}" data-arg="${cons ? 'variazione' : 'rifiutato'}" data-id="${id}">${cons ? 'Chiedo una variazione' : 'Non accetto'}</button>`;
  const ok = d.esito === 'accettato';
  return `<span class="chip ${ok ? 'ok' : d.esito === 'variazione' ? 'warn' : 'bad'}">${ok ? (d.firma_path ? 'Accettato e firmato' : 'Accettato') : d.esito === 'variazione' ? 'Variazione chiesta' : 'Non accettato'}</span>
    ${d.firma_path ? `<button type="button" class="btn" data-act="rivApriFirmato" data-id="${id}">Apri quello firmato</button>` : ''}`;
}
document.addEventListener('keydown', e => { if (e.key === 'Escape' && document.getElementById('pdfview') && $('#sheet').hidden) chiudiPdfRiv(); });
function chiudiPdfRiv() { document.getElementById('pdfview')?.remove(); document.body.classList.remove('noscroll'); }
async function apriPdfRiv(d, { path = d.path, titolo = d.titolo || 'Documento', azioni = true, bytes: dati = null } = {}) {
  if (dati) path = 'mem:' + Date.now();
  chiudiPdfRiv();
  const ov = document.createElement('div'); ov.id = 'pdfview'; ov.className = 'pdfview'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', titolo);
  const az = azioni ? azioniPdfRiv(d) : '';
  ov.innerHTML = `<header><button type="button" class="iconbtn" data-act="pdfvChiudi" aria-label="Chiudi">×</button><b>${esc(titolo)}</b><button type="button" class="btn sm" data-act="pdfvScarica">Scarica</button></header>
    <div class="pdfpagine"><div class="pdfcarico small muted">Apro il documento…</div></div>${az ? `<footer>${az}</footer>` : ''}`;
  document.body.appendChild(ov); document.body.classList.add('noscroll');
  Object.assign(VIS, { d, path, titolo, bytes: null });
  const box = ov.querySelector('.pdfpagine');
  try {
    const bytes = dati || await bytesDi(path); if (VIS.path !== path || !ov.isConnected) return; VIS.bytes = bytes;
    const lib = await pdfjs(); const doc = await lib.getDocument({ data: bytes.slice() }).promise;
    box.innerHTML = '';
    const dpr = Math.min(window.devicePixelRatio || 1, 2), W = Math.min(box.clientWidth - 16, 900);
    for (let i = 1; i <= doc.numPages; i++) {
      const pg = await doc.getPage(i), v1 = pg.getViewport({ scale: 1 }), v = pg.getViewport({ scale: (W * dpr) / v1.width });
      const cv = document.createElement('canvas'); cv.className = 'pdfpag'; cv.width = Math.round(v.width); cv.height = Math.round(v.height);
      cv.style.width = W + 'px'; cv.setAttribute('aria-label', `Pagina ${i} di ${doc.numPages}`); box.appendChild(cv);
      await pg.render({ canvasContext: cv.getContext('2d'), viewport: v }).promise;
      if (!ov.isConnected) return;
    }
  } catch (e) {
    console.warn(e);
    if (ov.isConnected) box.innerHTML = `<div class="empty small">Non riesco a mostrare il documento qui.<button type="button" class="btn sm" data-act="pdfvScarica">Scaricalo</button></div>`;
  }
}
const salvaFirmaKey = () => `ddp:firma:${store.uid?.() || ''}`;
const firmaSalvata = () => { try { return localStorage.getItem(salvaFirmaKey()) || ''; } catch { return ''; } };
async function sha256(bytes) { const h = await crypto.subtle.digest('SHA-256', bytes); return [...new Uint8Array(h)].map(b => b.toString(16).padStart(2, '0')).join(''); }
const winAnsi = t => String(t || '').replace(/[‘’]/g, "'").replace(/[“”«»]/g, '"').replace(/[–—]/g, '-').replace(/…/g, '...').replace(/[^\x20-\x7E -ÿ€]/g, '');
/** Il PDF originale, con «Firmato da…» in fondo a ogni pagina e una pagina finale con la firma. */
async function pdfFirmato(bytes, { titolo, firmatario, azienda, quando, hash, firmaJpeg, email }) {
  const { PDFDocument, StandardFonts, rgb } = await import('./vendor/pdf-lib/pdf-lib.esm.min.js');
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const font = await doc.embedFont(StandardFonts.Helvetica), bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const cod = hash.slice(0, 4).toUpperCase() + '-' + hash.slice(4, 8).toUpperCase();
  const piede = winAnsi(`Accettato e firmato da ${firmatario}${azienda ? ' (' + azienda + ')' : ''} il ${quando} - cod. ${cod}`);
  for (const pg of doc.getPages()) { const { width } = pg.getSize(); pg.drawText(piede, { x: 28, y: 12, size: 7, font, color: rgb(0.35, 0.35, 0.35), maxWidth: width - 56 }); }
  const pg = doc.addPage([595.28, 841.89]); let y = 780; const X = 56;
  const riga = (t, o = {}) => { pg.drawText(winAnsi(t), { x: X, y, size: o.size || 11, font: o.bold ? bold : font, color: rgb(0.1, 0.1, 0.1), maxWidth: 483, lineHeight: (o.size || 11) * 1.35 }); y -= o.gap || 20; };
  riga('ACCETTAZIONE E FIRMA', { size: 18, bold: true, gap: 34 });
  riga(`Documento: ${titolo}`, { bold: true });
  riga(`Firmato da: ${firmatario}${azienda ? ' - ' + azienda : ''}`);
  riga(`Data e ora: ${quando}`);
  riga(`Account: ${email}`, { gap: 30 });
  riga('Firma:', { bold: true, gap: 8 });
  const img = await doc.embedJpg(firmaJpeg); const sc = Math.min(260 / img.width, 110 / img.height);
  pg.drawRectangle({ x: X, y: y - 118, width: 276, height: 122, borderColor: rgb(0.75, 0.75, 0.75), borderWidth: 0.6 });
  pg.drawImage(img, { x: X + 8, y: y - 114 + (110 - img.height * sc) / 2, width: img.width * sc, height: img.height * sc }); y -= 150;
  riga('Impronta del documento originale (SHA-256):', { size: 9, bold: true, gap: 13 });
  riga(hash, { size: 8.5, gap: 28 });
  pg.drawText(winAnsi('Firma elettronica semplice apposta dall\'area riservata dell\'app Diario di Posa, dopo la verifica della password dell\'account indicato. L\'impronta permette di controllare che il documento firmato sia identico all\'originale ricevuto.'), { x: X, y, size: 8.5, font, color: rgb(0.35, 0.35, 0.35), maxWidth: 483, lineHeight: 12 });
  doc.setTitle(winAnsi(titolo + ' - firmato'));
  return await doc.save();
}
function sheetFirmaRiv(d) {
  const A = store.st.accesso || {}, salvata = firmaSalvata();
  openSheet('Accetto e firmo', `
    <div class="small"><b>${esc(d.titolo || 'Documento')}</b></div>
    <div class="small muted">Firmando accetti ${d.consuntivo ? 'il consuntivo' : 'il preventivo'}. Firma con il dito o, dal computer, con il mouse; oppure usa l'immagine della tua firma.</div>
    <div class="firma full"><div class="row between"><span class="fs-t">La tua firma</span><button type="button" class="linkbtn" data-act="firmaCancella" data-arg="firmaRiv">Cancella</button></div><canvas class="pad" data-for="firmaRiv" aria-label="Spazio per la firma"></canvas><input type="hidden" id="f_firmaRiv" name="firmaRiv" value=""><div class="small muted">Tocca il riquadro: si apre in grande.</div></div>
    <div class="row">${salvata ? '<button type="button" class="btn sm" data-act="firmaUsaSalvata">Usa la firma salvata</button>' : ''}<label class="btn sm filebtn">Carica l'immagine della firma<input type="file" id="f_firmaImg" accept="image/*" hidden></label></div>
    ${F('Nome e cognome di chi firma', inp('fr_nome', A.nome || '', 'text', 'required maxlength="120" autocomplete="name"'))}
    <label class="check small"><input type="checkbox" name="fr_salva" id="f_fr_salva" ${salvata ? '' : 'checked'}> Salva la firma su questo dispositivo, per la prossima volta</label>
    ${F('Nota per l\'installatore (facoltativa)', inp('fr_nota', '', 'text', 'maxlength="500"'))}
    ${F('La tua password, per conferma', inp('fr_pw', '', 'password', 'required autocomplete="current-password"'))}`,
  async fd => {
    const firma = String(fd.get('firmaRiv') || ''), nome = String(fd.get('fr_nome') || '').trim(), pw = String(fd.get('fr_pw') || '');
    if (!/^data:image\/jpeg;base64,/.test(firma)) throw Object.assign(new Error('firma'), { userMsg: 'Fai la firma nel riquadro (o usa l\'immagine)' });
    if (!nome) throw Object.assign(new Error('nome'), { userMsg: 'Scrivi il nome di chi firma' });
    if (!pw) throw Object.assign(new Error('pw'), { userMsg: 'Scrivi la tua password' });
    const email = await store.verificaPassword(pw);
    if (!email) throw Object.assign(new Error('pw'), { userMsg: 'Password sbagliata: riprova' });
    const orig = VIS.d?.id === d.id && VIS.bytes ? VIS.bytes : await bytesDi(d.path);
    const hash = await sha256(orig), ora = new Date();
    const quando = ora.toLocaleString('it-IT', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
    const jpeg = Uint8Array.from(atob(firma.split(',')[1]), c => c.charCodeAt(0));
    const out = await pdfFirmato(orig, { titolo: d.titolo || 'Documento', firmatario: nome, azienda: A.azienda || '', quando, hash, firmaJpeg: jpeg, email });
    const path = await store.caricaInCartella('firme', `${String(d.id).replace(/[^\w-]+/g, '-').slice(0, 80)}-${ora.getTime()}.pdf`, new Blob([out], { type: 'application/pdf' }));
    try { await store.rpc('firma_documento', { documento: d.id, firma: { path, nome, hash }, messaggio: String(fd.get('fr_nota') || '').trim() }); }
    catch (e) { if (/find the function|schema cache|does not exist/i.test(e.message || '')) e.userMsg = 'La firma non è ancora attiva: avvisa l\'installatore.'; throw e; }
    if (fd.get('fr_salva')) try { localStorage.setItem(salvaFirmaKey(), firma); } catch {}
    toast('Firmato: l\'installatore è avvisato'); chiudiPdfRiv();
    const dopo = RIV.dopoFirma?.id === d.id ? RIV.dopoFirma.fn : null; RIV.dopoFirma = null;
    if (dopo) { try { await dopo(); } catch (e) { console.warn(e); toast('Firmato, ma la richiesta della data non è partita: chiedila di nuovo dal calendario'); } }
    RIV.docCarico = false; RIV.listinoCarico = false; render();
  }, { saveLabel: 'Firma e accetta' });
  requestAnimationFrame(initFirme);
  $('#f_firmaImg')?.addEventListener('change', async e => {
    const f = e.target.files?.[0]; if (!f) return;
    try {
      const url = URL.createObjectURL(f), im = new Image(); await new Promise((ok, ko) => { im.onload = ok; im.onerror = ko; im.src = url; });
      const k = Math.min(900 / im.width, 400 / im.height, 1), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(im.width * k)); c.height = Math.max(1, Math.round(im.height * k));
      const x = c.getContext('2d'); x.fillStyle = '#ffffff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
      $('#f_firmaRiv').value = c.toDataURL('image/jpeg', 0.85); document.querySelector('canvas.pad[data-for="firmaRiv"]')?._mostra?.(); toast('Immagine della firma caricata');
    } catch { toast('Non riesco a leggere questa immagine: prova una foto JPG o PNG'); }
  });
}
function esitoPrevRiv(d) {
  if (!d || !('esito' in d)) return '';
  if (d.esito) return `<div class="small esitoriv"><span class="chip ${d.esito === 'accettato' ? 'ok' : 'bad'}">${d.esito === 'accettato' ? (d.firma_path ? 'Accettato e firmato' : 'Accettato') : 'Non accettato'}</span>${d.firma_path ? ` <button type="button" class="linkbtn" data-act="rivApriFirmato" data-id="${esc(d.id)}">PDF firmato</button>` : ''}${d.esito_quando ? ' il ' + esc(quandoMod(d.esito_quando)) : ''}${d.esito_nota ? ` · <span class="muted">${esc(corto(d.esito_nota, 120))}</span>` : ''}</div>`;
  if (!puoFirmare(d)) return '<div class="small muted esitoriv"><span class="chip">In attesa della firma del titolare</span> La data la puoi già chiedere: la confermo quando è firmato.</div>';
  return `<div class="row esitoriv"><button class="btn sm primary" data-act="rivFirmaApri" data-id="${esc(d.id)}" type="button">${svg('check', 'i')} Apri, accetto e firmo</button><button class="btn sm" data-act="rivPrevEsito" data-arg="rifiutato" data-id="${esc(d.id)}" type="button">Non lo accetto</button></div>`;
}
/** Sotto un consuntivo nella mia area: «Accetto» / «Chiedo una variazione di prezzo», oppure la risposta già data. */
function esitoConsRiv(d) {
  if (d.esito) return `<div class="small esitoriv"><span class="chip ${d.esito === 'accettato' ? 'ok' : 'warn'}">${d.esito === 'accettato' ? (d.firma_path ? 'Accettato e firmato' : 'Accettato') : 'Variazione chiesta'}</span>${d.firma_path ? ` <button type="button" class="linkbtn" data-act="rivApriFirmato" data-id="${esc(d.id)}">PDF firmato</button>` : ''}${d.esito_quando ? ' il ' + esc(quandoMod(d.esito_quando)) : ''}${d.esito_nota ? ` · <span class="muted">${esc(corto(d.esito_nota, 120))}</span>` : ''}${d.esito === 'variazione' ? '<div class="muted">L\'installatore corregge il consuntivo e te lo rimanda qui.</div>' : ''}</div>`;
  if (!puoFirmare(d)) return '<div class="small muted esitoriv">Lo firmano il titolare o l\'amministrazione.</div>';
  return `<div class="row esitoriv"><button class="btn sm primary" data-act="rivFirmaApri" data-id="${esc(d.id)}" type="button">${svg('check', 'i')} Apri, accetto e firmo</button><button class="btn sm" data-act="rivConsEsito" data-arg="variazione" data-id="${esc(d.id)}" type="button">Chiedo una variazione di prezzo</button></div>`;
}
function sheetEsitoCons(d, scelta) {
  const si = scelta === 'accettato';
  openSheet(si ? 'Accetti il consuntivo?' : 'Variazione di prezzo', `
    <div class="small"><b>${esc(d.titolo || 'Consuntivo')}</b></div>
    <div class="small muted">${si ? 'L\'installatore riceve subito l\'avviso e il consuntivo risulta accettato.' : 'Scrivi il prezzo che avete concordato o cosa va cambiato: l\'installatore riceve l\'avviso, corregge il consuntivo e te lo rimanda qui.'}</div>
    ${F(si ? 'Note per l\'installatore (facoltativo)' : 'Variazione che chiedi', `<textarea name="enota" id="f_enota" rows="3" maxlength="1000" ${si ? '' : 'required'} placeholder="${si ? 'Es. tutto ok, procedi con la fattura' : 'Es. come d\'accordo al telefono, 1.200 € invece di 1.350 €'}"></textarea>`)}`,
  async fd => {
    const nota = String(fd.get('enota') || '').trim();
    if (!si && !nota) throw Object.assign(new Error('vuoto'), { userMsg: 'Scrivi la variazione che chiedi' });
    let r;
    try { r = await store.rpc('rispondi_consuntivo', { documento: d.id, scelta, messaggio: nota }); }
    catch (e) { if (/find the function|schema cache|does not exist/i.test(e.message || '')) e.userMsg = 'Non è ancora attivo: avvisa l\'installatore.'; throw e; }
    toast(String(r || '').startsWith('gia:') ? 'Il consuntivo è già fatturato: per cambiarlo chiama l\'installatore' : si ? 'Consuntivo accettato: l\'installatore è avvisato' : 'Richiesta mandata all\'installatore');
    RIV.docCarico = false; render();
  }, { saveLabel: si ? 'Sì, accetto' : 'Manda la richiesta' });
}
function sheetEsitoPrev(d, scelta) {
  const si = scelta === 'accettato';
  openSheet(si ? 'Accetti il preventivo?' : 'Non accetti il preventivo?', `
    <div class="small"><b>${esc(d.titolo || 'Preventivo')}</b></div>
    <div class="small muted">${si ? 'L\'installatore riceve subito l\'avviso e il preventivo risulta accettato.' : 'L\'installatore riceve l\'avviso. Se vuoi, scrivi il motivo: lo aiuta a rifarlo meglio.'}</div>
    ${F(si ? 'Note per l\'installatore (facoltativo)' : 'Motivo (facoltativo)', `<textarea name="enota" id="f_enota" rows="3" maxlength="1000" placeholder="${si ? 'Es. procediamo, il cliente vuole iniziare a marzo' : 'Es. il cliente ha scelto un\'altra soluzione'}"></textarea>`)}`,
  async fd => {
    const r = await store.rpc('rispondi_preventivo', { documento: d.id, scelta, messaggio: String(fd.get('enota') || '').trim() });
    toast(String(r || '').startsWith('gia:') ? `L'installatore l'aveva già segnato come ${r.slice(4) === 'accettato' ? 'accettato' : 'non accettato'}` : si ? 'Preventivo accettato: l\'installatore è avvisato' : 'Risposta mandata all\'installatore');
    RIV.listinoCarico = false; RIV.docCarico = false; render();
  }, { saveLabel: si ? 'Sì, accetto' : 'Manda la risposta' });
}
/* ---------- documenti per i rivenditori ---------- */
const DOC_LISTA = () => S.documentiRiv?.lista || [];
const docScad = x => x.scadenza ? daysBetween(TODAY, x.scadenza) : null;
const docInScadenza = () => DOC_LISTA().filter(x => { const n = docScad(x); return n != null && n <= 30; }).length;
function chipScad(x, perRiv) {
  const n = docScad(x);
  if (n == null) return '';
  if (n < 0) return `<span class="chip bad">${perRiv ? 'Scaduto · in aggiornamento' : `Scaduto da ${-n} ${-n === 1 ? 'giorno' : 'giorni'}`}</span>`;
  if (n <= 30 && !perRiv) return `<span class="chip warn">Scade tra ${n} ${n === 1 ? 'giorno' : 'giorni'}</span>`;
  return `<span class="chip ok">Valido fino al ${fmtD(x.scadenza, { day: 'numeric', month: 'short', year: 'numeric' })}</span>`;
}
const pesoFile = b => b > 1e6 ? `${num(b / 1e6, 1)} MB` : `${Math.max(1, Math.round(b / 1e3))} KB`;
/** I rapporti di cantiere messi nelle aree dei rivenditori, divisi per rivenditore. */
const RAPP = { lista: null, err: '' };
/** Nome senza forma societaria, come lo calcola il database (_nome_base): «EDILCHIERI S.R.L.» = «edilchieri». */
const nomeBaseDb = t => String(t || '').toLowerCase().replace(/[.,'"&()\-]/g, ' ').replace(/\b(s ?r ?l ?s?|s ?p ?a|s ?n ?c|s ?a ?s|srls|di|ditta|impresa)\b/g, ' ').replace(/\s+/g, ' ').trim();
const sedeDi = m => String(m?.sede || '').trim();
/** «EDILCHIERI SRL · Torino» per gli accessi con una sede. */
const conSede = (nome, m) => sedeDi(m) ? `${nome} · ${sedeDi(m)}` : nome;
/** Stessa chiave della funzione _gruppo_riv su Supabase: azienda e, se c'è, sede (le sedi non si vedono tra loro). */
const chiaveGruppo = m => (m.cliente_id ? 'c:' + m.cliente_id : nomeBaseDb(m.cliente_nome || m.azienda || m.nome) ? 'n:' + nomeBaseDb(m.cliente_nome || m.azienda || m.nome) : 'u:' + m.user_id) + (sedeDi(m) ? '|s:' + sedeDi(m).toLowerCase() : '');
/** Le sedi di un cliente (dagli accessi dei suoi rivenditori). */
const sediDiCliente = (nome, id) => [...new Set(ACC.membri.filter(m => m.ruolo === 'rivenditore' && sedeDi(m) && (m.cliente_id ? m.cliente_id === id || (!id && stessoCliente(m.cliente_nome, null, nome, null)) : stessoCliente(m.cliente_nome || m.azienda || m.nome, null, nome, null))).map(sedeDi))].sort((a, b) => a.localeCompare(b));
/** I rivenditori raggruppati per azienda: chi ha più accessi ha una sola cartella. */
function gruppiRiv(tutti = false) {
  const G = new Map();
  for (const m of ACC.membri.filter(x => x.ruolo === 'rivenditore' && (tutti || x.stato === 'attivo'))) {
    const k = chiaveGruppo(m); if (!G.has(k)) G.set(k, { key: k, membri: [] }); G.get(k).membri.push(m);
  }
  for (const g of G.values()) {
    g.membri.sort((a, b) => String(a.user_id).localeCompare(b.user_id));
    g.primo = g.membri.find(m => m.stato === 'attivo')?.user_id || g.membri[0].user_id;   // la cartella vera è quella del primo accesso
    const cli = g.membri.find(m => m.cliente_id && S.clienti.find(c => c.id === m.cliente_id));
    const nomeM = g.membri.find(m => m.cliente_nome)?.cliente_nome || g.membri.find(m => m.azienda)?.azienda || g.membri[0].nome || 'Rivenditore';
    const rub = !cli && S.clienti.find(c => c.tipo === 'rivenditore' && stessoCliente(nomeM, '', c.nome, '')) || null;
    g.nome = conSede(cli ? S.clienti.find(c => c.id === cli.cliente_id).nome : rub ? rub.nome : nomeM, g.membri[0]); g.sede = sedeDi(g.membri[0]);
  }
  return [...G.values()].sort((a, b) => a.nome.localeCompare(b.nome));
}
const gruppoDi = rid => gruppiRiv(true).find(g => g.membri.some(m => m.user_id === rid));
/** Tipo di documento (sottocartella) di un PDF nell'area del rivenditore. */
function tipoDoc(d) {
  const cart = String(d.path || '').split('/').slice(-2, -1)[0] || '';
  if (cart === 'rapporti') return 'Rapporti di cantiere';
  if (cart === 'preventivi') return 'Preventivi';
  if (cart === 'consuntivi') return 'Consuntivi';
  if (cart === 'moduli') {
    const mid = String(d.path).split('/').pop().replace(/^mod-/, '').replace(/\.pdf$/, '');
    const m = S.moduli.find(x => x.id === mid), mod = m && nomeModelloDi(m);
    return mod?.nome || m?.titolo || String(d.titolo || 'Moduli').split(' · ')[0];
  }
  return 'Altri documenti';
}
const chiaveDoc = d => String(d.path || '').split('/').slice(-2).join('/');   // cartella/nome: uguale per tutti gli accessi della stessa azienda
async function caricaRapportiRiv() {
  RAPP.lista = [];
  try { await caricaAccessi(true); const { data, error } = await store.tabella('documenti_cliente').select('*').order('data', { ascending: false }).limit(500); if (error) throw error; RAPP.lista = data || []; RAPP.err = ''; }
  catch (e) { RAPP.err = /relation|does not exist|schema cache/i.test(e.message || '') ? 'Lancia prima lo script area_rivenditore.sql in Supabase.' : 'Non riesco a leggere i rapporti, riprova.'; }
  render();
}
function rRapportiRiv() {
  if (RAPP.lista === null) { caricaRapportiRiv(); return `<div class="empty">Caricamento…</div>`; }
  const G = gruppiRiv(true), gr = new Map(G.map(g => [g.key, g]));
  // un documento per azienda, anche se vecchie copie stanno negli altri accessi
  const visti = new Set(), docs = [];
  for (const d of RAPP.lista) { const g = gruppoDi(d.rivenditore), k = (g?.key || d.rivenditore) + '|' + chiaveDoc(d); if (visti.has(k)) continue; visti.add(k); docs.push({ ...d, g: g?.key || 'u:' + d.rivenditore, tipo: tipoDoc(d) }); }
  const nomeG = k => gr.get(k)?.nome || 'Rivenditore non più attivo';
  const sel = UI.rappG && docs.some(d => d.g === UI.rappG) ? UI.rappG : null, cat = sel && UI.rappT && docs.some(d => d.g === sel && d.tipo === UI.rappT) ? UI.rappT : null;
  const cartella = (act, arg, nome, n, sub = '') => `<button type="button" class="card folderc" data-act="${act}" data-arg="${esc(arg)}">${svg('folder')}<span class="mid"><b>${esc(nome)}</b>${sub ? `<span class="small muted">${esc(sub)}</span>` : ''}</span><span class="chip">${n}</span><span class="go">›</span></button>`;
  // stato della risposta del rivenditore (accettato e firmato, variazione, non accettato)
  const esitoDoc = d => !d.esito ? (d.kind === 'preventivi' || d.consuntivo ? '<span class="chip">In attesa di risposta</span>' : '')
    : d.esito === 'accettato' ? `<span class="chip ok">${d.firma_path ? 'Accettato e firmato' : 'Accettato'}</span>` : d.esito === 'variazione' ? '<span class="chip warn">Variazione chiesta</span>' : '<span class="chip bad">Non accettato</span>';
  const doc = d => `<div class="card"><div class="row between"><span class="t">${esc(d.titolo)}${d.firma_path ? ' · firmato' : ''}</span>${esitoDoc(d)}</div><div class="small muted">${d.data ? fmtD(d.data, { day: 'numeric', month: 'long', year: 'numeric' }) : ''}${d.firma_path && d.firma_nome ? ` · firmato da ${esc(d.firma_nome)}${d.firma_quando ? ' il ' + esc(quandoMod(d.firma_quando)) : ''}` : ''}</div>
    <div class="row"><button class="btn sm" data-act="rappApri" data-id="${esc(d.id)}" type="button">${svg('doc', 'i')} ${d.firma_path ? 'Apri quello firmato' : 'Apri'}</button>${d.firma_path ? `<button class="btn sm" data-act="rappApri" data-arg="originale" data-id="${esc(d.id)}" type="button">Originale</button>` : ''}${d.lavoro_id && S[d.kind || 'lavori']?.some(x => x.id === d.lavoro_id) ? `<button class="btn sm" data-act="${d.kind === 'preventivi' ? 'editPrev' : d.kind === 'interventi' ? 'editInt' : 'editLav'}" data-id="${esc(d.lavoro_id)}" type="button">${d.kind === 'preventivi' ? 'Vai al preventivo' : 'Vai al lavoro'}</button>` : ''}<button class="btn sm" data-act="rappTogli" data-id="${esc(d.id)}" type="button">Togli dalla cartella</button></div></div>`;
  const percorso = `<div class="crumbs small"><button type="button" class="linkbtn" data-act="rappVai" data-arg="">Tutti i rivenditori</button>${sel ? ` › ${cat ? `<button type="button" class="linkbtn" data-act="rappVai" data-arg="${esc(sel)}">${esc(nomeG(sel))}</button> › <b>${esc(cat)}</b>` : `<b>${esc(nomeG(sel))}</b>`}` : ''}</div>`;
  let corpo;
  if (!sel) {
    const conDoc = [...new Set(docs.map(d => d.g))];
    const vuoti = G.filter(g => !conDoc.includes(g.key) && g.membri.some(m => m.stato === 'attivo'));
    corpo = conDoc.sort((a, b) => nomeG(a).localeCompare(nomeG(b))).map(k => { const g = gr.get(k); return cartella('rappVai', k, nomeG(k), docs.filter(d => d.g === k).length, g && g.membri.length > 1 ? `${g.membri.length} accessi, una sola cartella` : ''); }).join('')
      + (vuoti.length ? `<div class="small muted">Cartelle ancora vuote: ${vuoti.map(g => esc(g.nome)).join(', ')}.</div>` : '')
      || '<div class="empty small">Nessun documento nelle cartelle dei rivenditori.</div>';
  } else if (!cat) {
    const T = [...new Set(docs.filter(d => d.g === sel).map(d => d.tipo))].sort((a, b) => ORD_TIPI(a) - ORD_TIPI(b) || a.localeCompare(b));
    const g = gr.get(sel);
    corpo = (g && g.membri.length > 1 ? `<div class="small muted">Accessi che vedono questa cartella: ${g.membri.map(m => esc(m.nome || m.email)).join(', ')}.</div>` : '') + T.map(t => cartella('rappTipo', t, t, docs.filter(d => d.g === sel && d.tipo === t).length)).join('');
  } else corpo = docs.filter(d => d.g === sel && d.tipo === cat).map(doc).join('');
  return `<div class="row between"><h2>Documenti dei rivenditori</h2><button class="btn sm" data-act="rappAgg" type="button">Aggiorna</button></div>
  ${percorso}
  ${!sel ? `<div class="small muted">Una cartella per ogni rivenditore (una sola anche se ha più accessi), divisa per tipo di documento. Il rivenditore la trova in «I tuoi documenti», in PDF non modificabili. Qualsiasi PDF che crei (rapporti, verbali, moduli, preventivi, consuntivi) ha il tasto «Metti nella cartella di…». Per i moduli puoi mandarli tutti insieme dalla pagina Moduli.</div>` : ''}
  ${RAPP.err ? `<div class="notice small">${esc(RAPP.err)}</div>` : ''}
  <div class="stack">${corpo}</div>`;
}
const ORD_TIPI = t => ({ 'Rapporti di cantiere': 0, 'Verbale di corretta installazione e conclusione cantiere': 1, Preventivi: 3, Consuntivi: 4, 'Altri documenti': 9 })[t] ?? 2;
function rDocumenti() {
  const L = [...DOC_LISTA()].sort((a, b) => String(a.titolo).localeCompare(b.titolo));
  return `<div class="row between"><h2>Documenti azienda</h2><button class="btn primary" data-act="docNuovo" type="button">${svg('plus')} Aggiungi</button></div>
  <div class="small muted">Quello che carichi qui lo vedono e lo scaricano tutti i rivenditori, nella pagina «Documenti» del loro accesso. Quando un documento scade, tocca «Aggiorna» e carica quello nuovo: il rivenditore trova subito la versione giusta. Ti avviso 30 giorni prima della scadenza.</div>
  <div class="stack">${L.map(x => `<div class="card"><div class="row between"><span class="t">${esc(x.titolo)}</span>${chipScad(x)}</div>
    <div class="small muted">${esc(x.nomeFile || '')}${x.peso ? ' · ' + pesoFile(x.peso) : ''} · caricato il ${fmtD(x.caricato, { day: 'numeric', month: 'short', year: 'numeric' })}</div>
    ${x.note ? `<div class="small">${esc(x.note)}</div>` : ''}
    <div class="row"><button class="btn sm" data-act="docApri" data-id="${esc(x.id)}" type="button">${svg('doc', 'i')} Apri</button><button class="btn sm" data-act="docModifica" data-id="${esc(x.id)}" type="button">Aggiorna</button></div></div>`).join('')
    || `<div class="empty">Nessun documento.<br><span class="small">Aggiungi per esempio visura camerale, DURC, polizza RC, certificazione di posa, schede tecniche.</span></div>`}</div>`;
}
function sheetDocRiv(x) {
  const isNew = !x; x = x || {};
  openSheet(isNew ? 'Nuovo documento' : 'Aggiorna documento', `
    ${F('Nome del documento', inp('titolo', x.titolo, 'text', 'required placeholder="Es. DURC, Polizza RC, Visura camerale" list="doctitoli"'))}
    <datalist id="doctitoli">${['DURC', 'Visura camerale', 'Polizza RC', 'Certificazione posatore UNI 11673-2', 'Attestato di formazione sicurezza', 'Documento di identità', 'Dati aziendali e IBAN', 'Schede tecniche'].map(t => `<option value="${t}">`).join('')}</datalist>
    ${F('Scadenza', inp('scadenza', x.scadenza, 'date'))}
    <div class="small muted">Lascia vuoto se non scade.</div>
    ${F(isNew ? 'File' : 'File nuovo (lascia vuoto per tenere quello attuale)', `<input type="file" id="f_docfile" name="docfile" ${isNew ? 'required' : ''} accept=".pdf,.jpg,.jpeg,.png,.heic,.doc,.docx,.xls,.xlsx,.zip,image/*,application/pdf">`)}
    ${x.nomeFile ? `<div class="small muted">Ora: ${esc(x.nomeFile)}</div>` : ''}
    ${F('Note per il rivenditore', inp('note', x.note, 'text', 'placeholder="facoltative"'))}`,
  async fd => {
    const f = $('#f_docfile')?.files?.[0];
    if (isNew && !f) { toast('Scegli il file'); return false; }
    const id = x.id || (crypto.randomUUID ? crypto.randomUUID() : 'd' + Date.now().toString(36));
    let path = x.path, nomeFile = x.nomeFile, peso = x.peso, tipo = x.tipo;
    if (f) {
      const pulito = (f.name || 'documento').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\w.\-]+/g, '_').slice(-80);
      try { toast('Carico il documento…'); path = await store.caricaFisso(`documenti-rivenditori/${id}-${Date.now().toString(36)}-${pulito}`, f.type ? f : new Blob([f], { type: 'application/octet-stream' })); }
      catch (e) { toast(e.userMsg || 'Caricamento non riuscito'); return false; }
      if (x.path && x.path !== path) store.removeFile(x.path).catch(() => {});
      nomeFile = f.name; peso = f.size; tipo = f.type || '';
    }
    const voce = { id, titolo: fd.get('titolo').trim(), scadenza: fd.get('scadenza') || '', note: String(fd.get('note') || '').trim(), path, nomeFile, peso, tipo, caricato: f ? TODAY : (x.caricato || TODAY) };
    const lista = DOC_LISTA().filter(d => d.id !== id).concat(voce);
    store.put('cfg', 'documentiRiv', { lista });
    toast(isNew ? 'Documento aggiunto: i rivenditori lo vedono già' : 'Documento aggiornato');
  }, { del: isNew ? null : async () => {
    store.put('cfg', 'documentiRiv', { lista: DOC_LISTA().filter(d => d.id !== x.id) });
    if (x.path) store.removeFile(x.path).catch(() => {});
    toast('Documento tolto');
  } });
}
/** Scarica un file della cartella online con il suo nome. */
const ePic = n => /\.(jpe?g|png|gif|webp|heic|heif|bmp)$/i.test(n || '');
const eVideo = n => /\.(mp4|mov|m4v|webm|3gp)$/i.test(n || '');
/** Apre un file per guardarlo: foto nel visore, video nel lettore, PDF nel visore PDF; gli altri si scaricano. */
async function guardaFile(path, nome) {
  if (ePic(nome)) { apriFoto([{ path, nome }], 0); return; }
  if (eVideo(nome)) {
    openSheet(nome || 'Video', `<div class="videobox"><div class="small muted">Carico il video…</div></div>`, null, { extra: `<button type="button" class="btn" data-act="fcScarica" data-arg="${esc(path)}" data-nome="${esc(nome || 'video.mp4')}">Scarica</button>` });
    const u = await store.fileUrl(path); const box = $('#sheet .videobox'); if (!box) return;
    box.innerHTML = u ? `<video controls playsinline preload="metadata" src="${esc(u)}"></video>` : '<div class="small muted">Video non disponibile, riprova.</div>';
    return;
  }
  scaricaFile(path, nome);
}
/** Salva un PDF sul telefono o sul computer: su iPhone e Android apre «Condividi» (Salva su File), altrove lo scarica. */
async function salvaSulDispositivo(bytes, nome) {
  const file = new File([bytes], nome, { type: 'application/pdf' });
  const mobile = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (mobile && navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file], title: nome }); return; }
  const u = URL.createObjectURL(file), l = Object.assign(document.createElement('a'), { href: u, download: nome });
  document.body.appendChild(l); l.click(); l.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000);
}
async function scaricaFile(path, nome) {
  try {
    toast('Scarico…');
    const u = await store.fileUrl(path); if (!u) throw new Error('url');
    const r = await fetch(u); if (!r.ok) throw new Error('http');
    const blob = await r.blob();
    if (/pdf$/i.test(blob.type) || /\.pdf$/i.test(nome || '')) { mostraPdf(new Uint8Array(await blob.arrayBuffer()), nome || 'documento.pdf', 'Documento', null); return; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nome || 'documento'; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  } catch { toast('Documento non disponibile, riprova'); }
}
async function caricaDocRiv() {
  RIV.docCarico = true;
  try { const { data, error } = await store.tabella('documenti_cliente').select('*').order('data', { ascending: false }).limit(200); RIV.mieiDoc = error ? [] : data || []; } catch { RIV.mieiDoc = []; }
  try { RIV.docs = await store.rpc('documenti_rivenditore') || []; RIV.docErr = ''; }
  catch (e) { RIV.docs = []; RIV.docErr = /function|schema cache/i.test(e.message || '') ? 'I documenti non sono ancora attivi: avvisa l\'installatore.' : 'Non riesco a caricare i documenti, riprova.'; }
  render();
}
/** Per il rivenditore il tipo si capisce dalla cartella e dal titolo (i moduli dell'installatore lui non li ha). */
const tipoDocRiv = d => { const c = String(d.path || '').split('/').slice(-2, -1)[0]; return c === 'moduli' ? String(d.titolo || 'Moduli').split(' · ')[0] : tipoDoc(d); };
function rRivMieiDoc() {
  if (!RIV.docCarico) { caricaDocRiv(); return `<div class="empty">Caricamento dei documenti…</div>`; }
  const visti = new Set(), M = (RIV.mieiDoc || []).filter(d => { const k = chiaveDoc(d); if (visti.has(k)) return false; visti.add(k); return true; }).map(d => ({ ...d, tipo: tipoDocRiv(d) }));
  // preventivi e consuntivi che aspettano la sua risposta: in cima, da soli; firmati e risposti restano nelle cartelle
  // la variazione chiesta resta qui finché non arriva il consuntivo corretto da firmare
  const inAttesa = d => puoFirmare(d) && (!d.esito || (d.consuntivo && d.esito === 'variazione')), daFirm = M.filter(inAttesa);
  const tipi = [...new Set(M.map(d => d.tipo))].sort((a, b) => ORD_TIPI(a) - ORD_TIPI(b) || a.localeCompare(b));
  const card0 = d => `<button type="button" class="card docriv" data-act="rivMioDoc" data-id="${esc(d.id)}"><div class="row between"><span class="t">${esc(d.titolo)}</span>${svg('doc', 'i')}</div><div class="small muted">${d.data ? fmtD(d.data, { day: 'numeric', month: 'long', year: 'numeric' }) + ' · ' : ''}PDF</div></button>`;
  const card = d => d.kind === 'preventivi' && esitoPrevRiv(d) ? `<div class="docesito">${card0(d)}${esitoPrevRiv(d)}</div>` : d.consuntivo ? `<div class="docesito">${card0(d)}${esitoConsRiv(d)}</div>` : card0(d);
  return `<div class="row between"><h2>I tuoi documenti</h2><button class="btn sm" data-act="rivDocAgg" type="button">Aggiorna</button></div>
  <div class="small muted">I documenti dei tuoi lavori in PDF: preventivi, rapporti di cantiere, verbali di fine lavori e moduli firmati.</div>
  ${daFirm.length ? `<section class="stack dafirmare"><div class="row between"><h3>Da firmare</h3><span class="chip warn">${daFirm.length}</span></div>${daFirm.map(card).join('')}</section>` : ''}
  ${M.length ? tipi.filter(t => M.some(d => d.tipo === t && !inAttesa(d))).map(t => { const L = M.filter(d => d.tipo === t && !inAttesa(d)); return `<details class="cartella" ${tipi.length === 1 && !daFirm.length ? 'open' : ''}><summary>${svg('folder', 'i')} <b>${esc(t)}</b> <span class="chip">${L.length}</span></summary><div class="stack">${L.map(card).join('')}</div></details>`; }).join('') : '<div class="empty small">Ancora nessun documento. Quando chiudo un tuo lavoro, il rapporto e i verbali compaiono qui.</div>'}`;
}
function rRivDocumenti() {
  if (!RIV.docCarico) { caricaDocRiv(); return `<div class="empty">Caricamento dei documenti…</div>`; }
  const L = [...(RIV.docs || [])].sort((a, b) => String(a.titolo).localeCompare(b.titolo));
  return `<div class="row between"><h2>Documenti azienda</h2><button class="btn sm" data-act="rivDocAgg" type="button">Aggiorna</button></div>
  ${RIV.docErr ? `<div class="notice small">${esc(RIV.docErr)}</div>` : ''}
  <div class="small muted">Documenti dell'azienda (DURC, visura, polizze, certificazioni…) da scaricare. Sono sempre le versioni più recenti.</div>
  <div class="stack">${L.map(x => `<button type="button" class="card docriv" data-act="rivDocApri" data-id="${esc(x.id)}"><div class="row between"><span class="t">${esc(x.titolo)}</span>${svg('doc', 'i')}</div>
    <div class="meta">${chipScad(x, true)}<span class="small muted">${esc(x.nomeFile || '')}${x.peso ? ' · ' + pesoFile(x.peso) : ''}</span></div>${x.note ? `<div class="small">${esc(x.note)}</div>` : ''}</button>`).join('')
    || `<div class="empty small">Nessun documento disponibile per ora.</div>`}</div>`;
}
/** Cantieri del rivenditore: le stesse cartelle che vedo io (cliente finale · indirizzo), con la posa e gli interventi. */
async function caricaCantRivVecchi() {
  if (RIV.vecchiCarico) return; RIV.vecchiCarico = 'in';
  const out = [];
  for (const [da, a] of [[-1201, -401], [-2002, -1202]]) { try { out.push(...(await store.rpc('lavori_rivenditore', { da: piuGiorni(TODAY, da), a: piuGiorni(TODAY, a) }) || [])); } catch {} }
  RIV.vecchi = out; RIV.vecchiCarico = true; if (UI.rivTab === 'cant') render();
}
function voceCantRiv(l, n) {
  const pos = l.kind === 'lavori';
  const quando = !l.data ? 'da programmare' : l.dataFine && l.dataFine > l.data ? `dal ${fmtD(l.data, { day: 'numeric', month: 'short' })} al ${fmtD(l.dataFine, { day: 'numeric', month: 'short', year: 'numeric' })}` : fmtD(l.data, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
  const st = l.fatto ? ['ok', pos ? 'Eseguita' : 'Completato'] : !l.data ? ['warn', 'Da programmare'] : l.data > TODAY ? ['in', 'In programma'] : ['warn', 'In corso'];
  const { foto, altri } = allegatiInst(l), rif = `data-id="${esc(l.id)}" data-kind="${esc(l.kind)}"`;
  const voci = (l.voci || []).filter(v => v && v.descr), mats = (l.materiali || []).filter(m => m && m.nome);
  return `<details class="cantvoce cantv ${!l.data || l.data > TODAY ? 'futuro' : ''}" data-cant="v:${esc(l.id)}" ${UI.cantAperti?.has('v:' + l.id) ? 'open' : ''}>
    <summary><span class="cv-t"><b>${pos ? (l.forse ? 'Posa (in forse)' : 'Posa') : 'Intervento ' + n}</b> <span class="small muted">· ${esc(quando)}</span></span><span class="chip ${st[0]}">${st[1]}</span></summary><div class="stack cv-c">
    ${l.cosa ? `<div class="small prewrap">${esc(l.cosa)}</div>` : ''}
    ${voci.length ? `<ul class="oggivoci small">${voci.map(v => `<li><span>${esc(v.descr)}</span>${n2(v.qta) ? `<b class="num">${num(v.qta, n2(v.qta) % 1 ? 2 : 0)}${v.unita && v.unita !== 'pz' ? ' ' + esc(v.unita) : ''}</b>` : ''}</li>`).join('')}</ul>` : ''}
    ${mats.length ? `<div class="small muted">Materiale: ${mats.map(m => esc(m.nome) + (n2(m.qta) ? ' ' + esc(num(n2(m.qta))) : '')).join(' · ')}</div>` : ''}
    ${(l.sospesi || []).length ? `<div class="sospcard small"><b>Da completare</b><ul>${l.sospesi.map(t => `<li>${esc(t)}</li>`).join('')}</ul></div>` : ''}
    ${l.note ? `<div class="small muted prewrap">${esc(l.note)}</div>` : ''}
    ${foto.length ? `<div class="thumbs">${foto.map((f, i) => `<button type="button" class="thumbbtn" data-act="rivAllFoto" ${rif} data-arg="${i}" aria-label="Apri la foto ${i + 1}"><img data-file="${esc(f.mini || f.path)}" alt=""></button>`).join('')}</div>` : ''}
    ${altri.length ? `<div class="files">${altri.map((f, i) => `<div class="file">${svg('doc', 'i')}<button type="button" class="open" data-act="rivAllFile" ${rif} data-arg="${i}">${esc(f.nome || 'Documento')}</button></div>`).join('')}</div>` : ''}
    <div class="row"><button type="button" class="btn sm" data-act="rivLav" data-id="${esc(l.id)}" data-arg="${esc(l.kind)}">Apri la scheda</button></div>
  </div></details>`;
}
function rRivCantieri() {
  if (!RIV.carico) { caricaRiv(); return `<div class="empty">Caricamento dei cantieri…</div>`; }
  caricaCantRivVecchi();
  const visti = new Set();
  const L = [...(RIV.lavori || []), ...(RIV.daProg || []), ...(RIV.vecchi || [])].filter(l => l && !visti.has(l.kind + l.id) && visti.add(l.kind + l.id)).map(x => ({ kind: x.kind, x }));
  // nelle prenotazioni gli interventi hanno la data in «data»: raggruppaCantieri la legge da dataProg
  const G = raggruppaCantieri(L.map(it => it.kind === 'interventi' ? { ...it, x: { ...it.x, dataProg: it.x.data || '' } } : it));
  UI.cantAperti ||= new Set();
  const cartella = g => {
    let nInt = 0;
    const pose = g.items.filter(it => it.kind === 'lavori').length, ints = g.items.length - pose;
    return `<details class="tend cantf" data-cant="${esc(g.key)}" data-q="${esc(normNome([g.rif, g.indirizzo].join(' ')))}" ${UI.cantAperti.has(g.key) ? 'open' : ''}><summary><span class="tend-t">${svg('folder', 'i')} ${esc([g.rif, g.indirizzo].filter(Boolean).join(' · ') || 'Senza indirizzo')}</span>${g.prossimo ? `<span class="chip in">${fmtD(g.prossimo, { day: 'numeric', month: 'short' })}</span>` : g.daProg ? '<span class="chip warn">da programmare</span>' : `<span class="chip">${g.items.length}</span>`}</summary>
      <div class="stack tend-c">
        <div class="small muted">${[pose ? (pose === 1 ? '1 posa' : pose + ' pose') : '', ints ? (ints === 1 ? '1 intervento' : ints + ' interventi') : '', g.ultimo ? 'ultima volta ' + fmtD(g.ultimo, { day: 'numeric', month: 'short', year: 'numeric' }) : ''].filter(Boolean).join(' · ')}</div>
        ${g.items.map(it => voceCantRiv(trovaLavRiv(it.x.id, it.kind) || (RIV.vecchi || []).find(v => v.id === it.x.id && v.kind === it.kind) || it.x, it.kind === 'interventi' ? ++nInt : 0)).join('')}
      </div></details>`;
  };
  return `<div class="row between"><h2>Cantieri</h2><button class="btn sm" data-act="rivAggiorna" type="button">Aggiorna</button></div>
  <div class="small muted">Una cartella per ogni cantiere (cliente finale e indirizzo): dentro trovi la posa e gli interventi, con quello che è stato fatto ogni volta, le foto e i documenti. Tocca «Apri la scheda» per correggere i dati o aggiungere foto e documenti.</div>
  ${G.length > 5 ? `<label class="f"><span class="sr">Cerca un cantiere</span><input id="cercaCantRiv" type="search" placeholder="Cerca per cliente finale o indirizzo…" autocomplete="off"></label>` : ''}
  <div class="stack">${G.map(cartella).join('') || '<div class="empty small">Ancora nessun cantiere.</div>'}</div>
  ${RIV.vecchiCarico === true ? '' : '<div class="small muted">Sto caricando anche i cantieri più vecchi…</div>'}`;
}
/** Ruolo dell'accesso del rivenditore: titolare, logistica / commerciale, amministrazione. */
const profRiv = () => store.st.accesso?.profilo || 'titolare';
const puoFirmare = d => d?.kind === 'preventivi' ? profRiv() === 'titolare' : d?.consuntivo ? profRiv() !== 'logistica' : false;
const soloGuarda = () => profRiv() === 'amministrazione';   // vede il calendario e i lavori, ma non cambia niente
const tabsRiv = () => profRiv() === 'amministrazione' ? [['miei', 'I tuoi documenti'], ['cal', 'Calendario'], ['cant', 'Cantieri'], ['prev', 'Preventivi'], ['listino', 'Listino'], ['doc', 'Documenti azienda']] : [['cal', 'Calendario'], ['cant', 'Cantieri'], ['prev', 'Preventivo'], ['listino', 'Listino'], ['miei', 'I tuoi documenti'], ['doc', 'Documenti azienda']];
const tabRiv = () => tabsRiv().some(([k]) => k === UI.rivTab) ? UI.rivTab : tabsRiv()[0][0];
function rRivTabs() {
  const t = tabRiv();
  return `<div class="seg rivtabs" role="tablist">${tabsRiv().map(([k, l]) => `<button type="button" data-act="rivTab" data-arg="${k}" aria-pressed="${t === k}">${l}</button>`).join('')}</div>`;
}
function rRivListino() {
  if (!RIV.listinoCarico) { caricaListinoRiv(); return `<div class="empty">Caricamento del listino…</div>`; }
  if (RIV.listinoErr) return `<div class="notice small">${esc(RIV.listinoErr)}</div>`;
  if (RIV.listino && RIV.listino.visibile === false) return `<div class="empty small">Il listino non è disponibile: chiedi i prezzi all'installatore.</div>`;
  const L = LISTINO_RIV();
  const gruppi = [...new Set(L.voci.map(v => v.gruppo))];
  return `<div class="row between"><h2>Listino ${esc(L.anno || '')}</h2><button class="btn primary" data-act="rivListinoPdf" type="button">${svg('doc', 'i')} PDF</button></div>
  <div class="small muted">Prezzi di posa IVA esclusa. Trasferta ${eur(L.euroKm ?? 1)}/km · urgenza +${num(L.urgenzaPct ?? 10)}%.</div>
  ${gruppi.map(g => `<section class="panel"><div class="fs-t">${esc(g)}</div>${L.voci.filter(v => v.gruppo === g).map(v => `<div class="list-line"><div><b>${esc(v.nome)}</b>${v.variante ? `<div class="small muted">${esc(v.variante)}</div>` : ''}${v.magg === 'blindato' ? `<div class="small muted">Blindato + ${eur(L.maggBlindato)}</div>` : v.magg === 'luce' ? `<div class="small muted">In luce + ${eur(L.maggLuce)}</div>` : ''}</div><div class="r"><b class="num">${v.prezzo == null || v.prezzo === '' ? 'da concordare' : eur(v.prezzo)}</b><div class="small muted">${{ pz: 'a pezzo', ora: 'a ora', corpo: 'a corpo' }[v.unita || 'pz'] || ''}</div></div></div>`).join('')}</section>`).join('')}`;
}
function rRivPreventivo() {
  if (!RIV.listinoCarico) { caricaListinoRiv(); return `<div class="empty">Caricamento…</div>`; }
  const P = RIV.prev || [];
  const ST = { nuova: ['warn', 'Inviata'], in_lavorazione: ['warn', 'In preparazione'], inviato: ['ok', 'Preventivo pronto'], chiusa: ['', 'Chiusa'] };
  const modAttiva = P.some(r => 'modifica_notificata' in r);   // il tasto compare quando l'installatore ha attivato la modifica (script modifica_richieste.sql)
  return `<div class="row between"><h2>Preventivi</h2><button class="btn primary" data-act="rivPrevNuovo" type="button">${svg('plus')} Richiedi</button></div>
  <div class="small muted">Scrivi tipologie e quantità, luogo, piano e se c'è da smontare o smurare: la richiesta arriva all'installatore, che ti manda il preventivo con il prezzo.</div>
  ${RIV.listinoErr && !RIV.prev ? `<div class="notice small">${esc(RIV.listinoErr)}</div>` : ''}
  <section class="stack">${P.map(r => { const riaperta = r.stato === 'in_lavorazione' && r.modificata && r.risposta; const st = riaperta ? ['warn', 'In aggiornamento'] : ST[r.stato] || ST.nuova; const pdf = r.preventivo_id && (RIV.prevDoc || []).find(d => d.lavoro_id === r.preventivo_id); const tot = (r.righe || []).reduce((s, x) => s + n2(x.qta), 0); const voci = righeRichTesto(r); return `<div class="card"><div class="row between"><span class="t">${esc(r.cliente || r.indirizzo || 'Richiesta')}</span><span class="chip ${st[0]}">${st[1]}</span></div>
    <div class="small muted">${new Date(r.creato).toLocaleDateString('it-IT', { day: 'numeric', month: 'short' })} · ${esc(r.indirizzo || '')}${r.piano ? ' · ' + esc(r.piano) : ''} · ${num(tot)} pz</div>
    ${voci ? `<div class="small">${esc(voci)}</div>` : ''}${r.note ? `<div class="small muted prewrap">${esc(corto(r.note, 200))}</div>` : ''}
    ${r.modificata ? `<div class="small muted">Modificata il ${quandoMod(r.modificata)}</div>` : ''}
    ${r.risposta ? `<div class="small">${r.stato === 'inviato' ? '' : 'Preventivo di prima: '}${esc(r.risposta)}</div>` : ''}
    ${fotoRichHtml(store.uid(), r.id, { aggiungi: !modAttiva && richAperta(r) })}
    ${fileCantHtml([[store.uid(), 'richieste/' + r.id]], { soloDoc: true, titolo: 'Video, PDF e altri file', togli: richAperta(r) })}
    ${pdf || (modAttiva && r.stato !== 'chiusa') ? `<div class="row">${pdf ? `<button class="btn sm primary" data-act="rivPrevPdf" data-id="${esc(pdf.id)}" type="button">${svg('doc', 'i')} ${r.stato === 'inviato' || r.stato === 'chiusa' ? 'Apri il preventivo' : 'Apri il preventivo di prima'}</button>` : ''}${modAttiva && r.stato !== 'chiusa' && pdf?.esito !== 'accettato' ? `<button class="btn sm" data-act="rivPrevMod" data-id="${esc(r.id)}" type="button">Modifica la richiesta</button>` : ''}</div>` : ''}${pdf && (r.stato === 'inviato' || r.stato === 'chiusa') ? esitoPrevRiv(pdf) : ''}</div>`; }).join('') || '<div class="empty small">Nessuna richiesta di preventivo.</div>'}</section>`;
}
const rigaPrevRiv = (L, r = {}) => {
  const gruppi = [...new Set(vociPrev(L).map(v => v.gruppo))];
  const fuori = r.voce && !vociPrev(L).some(v => v.id === r.voce) ? `<option value="${esc(r.voce)}" selected>${esc(r.descr || r.voce)}</option>` : '';   // tipologia che nel listino di oggi non c'è più
  return `<div class="prevriga"><select name="rv_voce" aria-label="Tipologia"><option value="">Tipologia…</option>${fuori}${gruppi.map(g => `<optgroup label="${esc(g)}">${vociPrev(L).filter(v => v.gruppo === g).map(v => `<option value="${esc(v.id)}" ${v.id === r.voce ? 'selected' : ''}>${esc(nomeVoce(v))}</option>`).join('')}</optgroup>`).join('')}</select>
    <input name="rv_qta" type="number" inputmode="numeric" min="0" placeholder="Q.tà" value="${esc(r.qta || '')}" aria-label="Quantità">
    <select name="rv_vecchio" aria-label="Vecchio serramento"><option value="">Nuovo, niente da togliere</option><option value="smontaggio" ${r.vecchio === 'smontaggio' ? 'selected' : ''}>Con smontaggio del vecchio</option><option value="smuratura" ${r.vecchio === 'smuratura' ? 'selected' : ''}>Con smuratura del vecchio telaio</option></select>
    <button type="button" class="iconbtn" data-act="rvRm" aria-label="Togli riga">×</button></div>`;
};
function leggiPrevRiv(fd, prima = []) {
  const v = fd.getAll('rv_voce'), q = fd.getAll('rv_qta'), o = fd.getAll('rv_vecchio');
  const righe = v.map((voce, i) => ({ voce, qta: n2(q[i]), vecchio: o[i] || '' })).filter(r => r.voce && r.qta > 0);
  const L = LISTINO_RIV();
  righe.forEach(r => { const vv = L.voci.find(x => x.id === r.voce); r.descr = vv ? nomeVoce(vv) : (prima || []).find(x => x.voce === r.voce)?.descr || r.voce; });
  return { cliente: String(fd.get('rv_cliente') || '').trim(), telefono: String(fd.get('rv_tel') || '').trim(), indirizzo: String(fd.get('rv_luogo') || '').trim(), piano: fd.get('rv_piano') || '', ascensore: fd.get('rv_asc') || '', tiro: !!fd.get('rv_tiro'), righe, note: String(fd.get('rv_note') || '').trim() };
}
function aggiornaStimaRiv() {
  const f = $('#sheetForm'), box = $('#stimaRiv'); if (!f || !box) return;
  const d = leggiPrevRiv(new FormData(f)), L = LISTINO_RIV(), s = stimaPrev(d, L);
  box.innerHTML = s.righe.length ? `${s.righe.map(r => `<div class="row between small"><span>${num(r.qta)} × ${esc(r.descr)}</span><span class="num">${r.prezzo == null ? 'da concordare' : eur(r.tot)}</span></div>`).join('')}
    <div class="row between stimatot"><b>Stima posa</b><b class="num">${eur(s.totale)}</b></div><div class="small muted">IVA esclusa${s.daConcordare ? ', voci da concordare escluse' : ''}. Trasferta (${eur(L.euroKm ?? 1)}/km) ed eventuali extra esclusi: il preventivo definitivo lo prepara l'installatore.</div>`
    : `<div class="small muted">Aggiungi tipologia e quantità per vedere la stima.</div>`;
}
/** Il rivenditore corregge una richiesta già mandata (o segnala che ha aggiunto foto). */
async function modificaRich(id, dati) {
  try { return await store.rpc('modifica_richiesta_preventivo', { richiesta: id, dati }); }
  catch (e) { if (/find the function|schema cache|does not exist/i.test(e.message || '')) e.userMsg = 'La modifica delle richieste non è ancora attiva: avvisa l\'installatore.'; throw e; }
}
/** Modulo della richiesta di preventivo: vuoto per una nuova, già compilato per modificarne una mandata. */
function sheetPrevRiv(r = null) {
  const L = LISTINO_RIV();
  const gia = r ? (FOTO_RICH.get(r.id)?.L.length || 0) : 0, liberi = Math.max(0, MAX_FOTO_RICH - gia);
  const piani = !r?.piano || PIANI.includes(r.piano) ? PIANI : [r.piano, ...PIANI];
  openSheet(r ? 'Modifica la richiesta' : 'Richiesta di preventivo', `
    ${!r ? '' : r.stato === 'inviato' ? `<div class="notice small">Per questa richiesta hai già ricevuto il preventivo. Se la modifichi, l'installatore viene avvisato, aggiorna lo stesso preventivo e te lo rimanda.</div>`
      : `<div class="small muted">Correggi, aggiungi o togli quello che serve: l'installatore viene avvisato e vede che cosa è cambiato. Non serve mandare una seconda richiesta.</div>`}
    <div class="fieldset"><span class="fs-t">Cantiere</span>
      ${F('Luogo del cantiere', inp('rv_luogo', r?.indirizzo || '', 'text', 'placeholder="Comune e indirizzo"'))}
      <div class="g2">${F('Cliente finale', inp('rv_cliente', r?.cliente || '', 'text', 'placeholder="Facoltativo"'))}${F('Telefono', inp('rv_tel', r?.telefono || '', 'tel', 'placeholder="Facoltativo"'))}</div>
      <div class="g2">${F('Piano', sel('rv_piano', piani.map(p => [p, p]), r?.piano || 'Piano terra'))}${F('Ascensore', sel('rv_asc', [['', '—'], ['Sì', 'Sì'], ['No', 'No']], r?.ascensore || ''))}</div>
      ${tog('rv_tiro', 'Serve il tiro al piano', !!r?.tiro)}
    </div>
    <div class="fieldset"><span class="fs-t">Tipologie e quantità</span>
      <div id="rvRighe" class="stack">${r?.righe?.length ? r.righe.map(x => rigaPrevRiv(L, x)).join('') : rigaPrevRiv(L) + rigaPrevRiv(L)}</div>
      <button type="button" class="btn sm" data-act="rvAdd">+ Tipologia</button>
    </div>
    ${F('Note (misure, colori, accessi…)', `<textarea id="f_rv_note" name="rv_note" rows="3">${esc(r?.note || '')}</textarea>`)}
    <div class="fieldset"><div class="row between"><span class="fs-t">${r ? 'Altre foto del cantiere' : 'Foto del cantiere'}</span><span class="small muted" id="rvFotoN"></span></div>
      <div class="thumbs" id="rvThumbs"></div>
      ${liberi ? `<label class="btn sm" id="rvFotoPiuBtn">${svg('cam', 'i')} Aggiungi foto<input type="file" id="rvFotoIn" accept="image/*" multiple hidden></label>` : ''}
      <div class="small muted">${!r ? `Facoltative, fino a ${MAX_FOTO_RICH}: i vani, i serramenti da togliere, gli accessi, i particolari. Con le foto il preventivo è più preciso.`
        : !liberi ? `Hai già mandato ${MAX_FOTO_RICH} foto, il massimo: per cambiarne una, toglila dalla scheda della richiesta.`
        : `${gia ? `Ne hai già ${gia === 1 ? 'mandata una' : 'mandate ' + gia}: le vedi e le togli dalla scheda della richiesta. ` : ''}Qui puoi aggiungerne ${liberi === 1 ? 'ancora una' : 'altre ' + liberi}.`}</div>
    </div>
    <div class="fieldset"><span class="fs-t">${r ? 'Altri video, PDF e file' : 'Video, PDF e altri file'}</span>
      <div class="small muted">Video del cantiere, rilievi, disegni, schede tecniche… (al massimo ${MAX_DOC_CANT} file da ${MAX_MB_DOC} MB l'uno)</div>
      ${r ? fileCantHtml([[store.uid(), 'richieste/' + r.id]], { soloDoc: true, titolo: 'Già mandati', togli: true, vuoto: 'Nessun file mandato finora.' }).replace('class="fieldset filecant"', 'class="filecant stack"') : ''}
      <div class="stack doclist" id="pDocList"></div>
      <label class="btn sm" id="pDocPiu">${svg('doc', 'i')} Aggiungi file<input type="file" id="pDocIn" accept="${ACCETTA_DOC}" multiple hidden></label></div>
    <div class="small muted">Nessun campo è obbligatorio. Il prezzo te lo manda l'installatore con il preventivo.</div>`,
  async fd => {
    const d = leggiPrevRiv(fd, r?.righe), docs = [...pDocs];
    await rvPronte;   // se sta ancora preparando le foto scelte, aspetto
    if (!d.righe.length && !d.indirizzo && !d.note && !d.cliente && !rvFoto.length && !docs.length && !gia) throw Object.assign(new Error('vuoto'), { userMsg: 'Scrivi almeno qualcosa: una tipologia, il luogo o una nota' });
    let msg;
    if (r) {
      const cambiata = diffRich(r, d).length > 0, n = rvFoto.length + docs.length;
      if (!cambiata && !n) { toast('Non hai cambiato niente: la richiesta resta com\'è'); return; }
      if (cambiata) await modificaRich(r.id, { ...d, ...(n ? { conFoto: true } : {}) });
      // da qui le modifiche sono salvate: se un file non si carica lo dico, senza far ripetere tutto
      const perse = (rvFoto.length ? await caricaFotoRich(r.id, rvFoto) : 0) + (docs.length ? await caricaFileCant('richieste/' + r.id, [], docs) : 0);
      if (!cambiata && perse < n) await modificaRich(r.id, { soloFoto: true }).catch(() => {});
      const foto = !n ? '' : perse ? (perse === 1 ? 'un file non è stato caricato: aggiungilo' : `${perse} file non sono stati caricati: aggiungili`) + ' dalla richiesta' : n === 1 ? 'un file aggiunto' : `${n} file aggiunti`;
      msg = !cambiata ? (perse === n ? 'File non caricati: controlla la rete e riprova' : perse ? `File aggiunti, ma ${foto}` : n === 1 ? 'Aggiunto alla richiesta' : `${n} file aggiunti alla richiesta`)
        : (r.stato === 'inviato' ? 'Richiesta modificata: l\'installatore aggiorna il preventivo e te lo rimanda' : 'Richiesta modificata: l\'installatore vede che cosa è cambiato') + (!n ? '' : perse ? `. Attenzione, ${foto}` : ` · ${foto}`);
    } else {
      const id = await store.rpc('chiedi_preventivo', { dati: d });
      // da qui la richiesta è partita: se una foto non si carica lo dico, ma non la mando due volte
      msg = 'Richiesta inviata: ti arriva il preventivo';
      const tot = rvFoto.length + docs.length;
      if (tot) {
        const ok = typeof id === 'string' && id;
        const perse = !ok ? tot : (rvFoto.length ? await caricaFotoRich(id, rvFoto) : 0) + (docs.length ? await caricaFileCant('richieste/' + id, [], docs) : 0);
        msg = perse ? `Richiesta inviata, ma ${perse === 1 ? 'un file non è stato caricato: aggiungilo' : `${perse} file non sono stati caricati: aggiungili`} modificando la richiesta` : `Richiesta inviata con ${tot === 1 ? 'un file' : tot + ' file'}`;
      }
    }
    svuotaRvFoto(); pDocs = [];
    toast(msg); RIV.listinoCarico = false; UI.rivTab = 'prev'; render();
  }, { saveLabel: r ? 'Salva le modifiche' : 'Invia richiesta' });
  svuotaRvFoto(); rvMax = liberi; pDocs = [];
  // il tiro al piano si segna da solo, ma non se in questa richiesta era stato scelto a mano
  if (r && !!r.tiro !== ((r.piano || 'Piano terra') !== 'Piano terra' && r.ascensore !== 'Sì')) $('#f_rv_tiro').dataset.toccato = '1';
}
/** Nella scheda di posa o intervento: che cosa ha corretto il rivenditore. */
/* ---------- il mio diario del cantiere: solo per me ----------
   Nel lavoro, campo «diario»: [{ id, data, testo }]. Non entra in rapporti, consuntivi, PDF, calendario,
   né in quello che vedono rivenditori e dipendenti (le loro funzioni leggono solo i campi che servono). */
const diarioDel = (x, g) => (x?.diario || []).filter(e => e.data === g);
function diarioHtml(kind, x) {
  const L = [...(x.diario || [])].sort((a, b) => (b.data + b.id).localeCompare(a.data + a.id));
  return `<div class="fieldset diario" id="diarioBox"><span class="fs-t">${svg('lock', 'i')} Il mio diario del cantiere</span>
    <div class="small muted">Lo vedi solo tu: non esce in rapporti, consuntivi o PDF e non lo vedono rivenditori né dipendenti.</div>
    <div class="diarioadd"><input type="date" id="diarioData" value="${TODAY}" aria-label="Giorno"><textarea id="diarioTesto" rows="2" placeholder="Cosa hai fatto, cosa resta, com'è andata…" aria-label="Cosa hai fatto"></textarea>
      <button type="button" class="btn sm primary" data-act="diarioAdd" data-arg="${kind}" data-id="${esc(x.id)}">Aggiungi al diario</button></div>
    ${L.length ? `<div class="stack diariolist">${L.map(e => `<div class="diariorow"><div class="mid"><b class="small">${esc(fmtD(e.data, { weekday: 'short', day: 'numeric', month: 'short', year: e.data.slice(0, 4) !== TODAY.slice(0, 4) ? 'numeric' : undefined }))}</b><div class="prewrap">${esc(e.testo)}</div></div><button type="button" class="iconbtn sm" data-act="diarioTogli" data-arg="${kind}" data-id="${esc(x.id)}" data-e="${esc(e.id)}" aria-label="Elimina questa nota">×</button></div>`).join('')}</div>` : ''}
  </div>`;
}
function ridisegnaDiario(kind, id) { const x = S[kind].find(r => r.id === id), box = $('#diarioBox'); if (x && box) box.outerHTML = diarioHtml(kind, x); }
/** Nella scheda di un mio lavoro: note, foto e documenti che il rivenditore ha aggiunto. */
function dalRivHtml(kind, x) {
  const src = sorgentiCant(kind, x), f = x.fileRiv;
  return `${x.noteRiv ? `<div class="notice small"><b>Note del rivenditore per l'installazione</b><div class="prewrap">${esc(x.noteRiv)}</div></div>` : ''}
    ${fileCantHtml(src, { titolo: `Dal rivenditore: foto e documenti${f?.quando ? ` · ultimi aggiunti ${quandoMod(f.quando)}` : ''}` })}`;
}
function modRivHtml(x, kind) {
  const m = x?.modRiv; if (!m || !x.id) return '';
  const p = m.prima || {}, t = v => String(v ?? '').trim();
  const L = [['riferimento', 'Cliente finale'], ['indirizzo', 'Indirizzo'], ['telefono', 'Telefono'], ['noteRiv', 'Note per l\'installazione']].filter(([k]) => t(p[k]) !== t(k === 'riferimento' ? x.riferimento ?? x.clienteFinale : x[k]))
    .map(([k, n]) => { const ora = t(k === 'riferimento' ? x.riferimento ?? x.clienteFinale : x[k]), prima = t(p[k]); return `<li class="cambia">${esc(n)}: ${esc(ora || '(tolto)')}${prima ? ` (prima: ${esc(prima)})` : ''}</li>`; });
  if (!L.length) return '';
  return `<div class="modrich stack"><div class="small"><b>Modificato da ${esc(m.chi || 'il rivenditore')}</b>${m.quando ? ' · ' + quandoMod(m.quando) : ''}</div>
    <ul class="difflist small">${L.join('')}</ul>
    <div class="row"><button class="btn sm" data-act="modRivVisto" data-id="${esc(x.id)}" data-arg="${kind}" type="button">Ho visto</button></div></div>`;
}
/* ---------- che cosa è cambiato in una richiesta modificata dal rivenditore ---------- */
const corto = (t, n = 160) => { t = String(t ?? '').trim(); return t.length > n ? t.slice(0, n).trimEnd() + '…' : t; };
const quandoMod = ts => new Date(ts).toLocaleString('it-IT', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const righeRichTesto = r => (r.righe || []).map(x => `${num(x.qta)} ${x.descr || x.voce}${x.vecchio ? ' (' + x.vecchio + ')' : ''}`).join(', ');
const CAMPI_RICH = [['indirizzo', 'Luogo'], ['cliente', 'Cliente finale'], ['telefono', 'Telefono'], ['piano', 'Piano'], ['ascensore', 'Ascensore'], ['note', 'Note', true]];
/** Differenze tra com'era una richiesta e com'è adesso: [{ tipo: 'piu' | 'meno' | 'cambia', testo }]. */
function diffRich(prima, dopo) {
  const out = [], t = v => String(v ?? '').trim();
  const nomeR = r => `${r.descr || r.voce}${r.vecchio ? ` (${r.vecchio})` : ''}`;
  const somma = L => { const M = new Map(); for (const r of L || []) { const k = `${r.voce}|${r.vecchio || ''}`; M.set(k, { ...r, qta: n2(r.qta) + (M.get(k)?.qta || 0) }); } return M; };
  const A = somma(prima.righe), B = somma(dopo.righe);
  for (const [k, r] of B) { const a = A.get(k); if (!a) out.push({ tipo: 'piu', testo: `Aggiunto: ${num(r.qta)} × ${nomeR(r)}` }); else if (a.qta !== r.qta) out.push({ tipo: 'cambia', testo: `${nomeR(r)}: da ${num(a.qta)} a ${num(r.qta)}` }); }
  for (const [k, r] of A) if (!B.has(k)) out.push({ tipo: 'meno', testo: `Tolto: ${num(r.qta)} × ${nomeR(r)}` });
  for (const [k, l, plur] of CAMPI_RICH) {
    const a = t(prima[k]), b = t(dopo[k]); if (a === b) continue;
    out.push(!a ? { tipo: 'piu', testo: `${l}: ${corto(b)} (prima non c'${plur ? 'erano' : 'era'})` }
      : !b ? { tipo: 'meno', testo: `${l} ${plur ? 'tolte' : 'tolto'} (${plur ? 'erano' : 'era'}: ${corto(a)})` }
      : { tipo: 'cambia', testo: `${l}: ${corto(b)} (prima: ${corto(a)})` });
  }
  if (!!prima.tiro !== !!dopo.tiro) out.push({ tipo: 'cambia', testo: dopo.tiro ? 'Ora serve il tiro al piano' : 'Il tiro al piano non serve più' });
  return out;
}
/** Le modifiche del rivenditore che l'installatore non ha ancora visto (null se non ce ne sono). */
function novitaRich(r) {
  if (!r?.precedente || typeof r.precedente !== 'object') return null;
  const d = diffRich(r.precedente, r), foto = !!r.precedente.foto;
  return d.length || foto ? { d, foto } : null;
}
const richDaGuardare = r => r.stato === 'nuova' || !!novitaRich(r);
function novitaHtml(r, nov, nelPreventivo = false) {
  return `<div class="modrich stack"><div class="small"><b>${nelPreventivo ? 'Il rivenditore ha modificato la richiesta' : 'Modificata dal rivenditore'}</b>${r.modificata ? ' · ' + quandoMod(r.modificata) : ''}</div>
    <ul class="difflist small">${nov.d.map(x => `<li class="${x.tipo}">${esc(x.testo)}</li>`).join('')}${nov.foto ? '<li class="piu">Nuove foto o file del cantiere</li>' : ''}</ul>
    ${nelPreventivo ? '<div class="small muted">Sistema le voci qui sotto. Quando salvi il preventivo come inviato, il rivenditore riceve l\'avviso che è pronto.</div>' : ''}
    <div class="row"><button class="btn sm" data-act="richPrevVista" data-id="${esc(r.id)}" type="button">Ho visto</button></div></div>`;
}
const novitaPrevHtml = id => { const r = ACC_PREV.L.find(x => x.id === id), nov = novitaRich(r); return nov ? novitaHtml(r, nov, true) : ''; };
/* ---------- foto del cantiere nelle richieste di preventivo ---------- */
// Le carica il rivenditore nella sua cartella: <rivenditore>/richieste/<id richiesta>/f-<n>.jpg (foto) e t-<n>.jpg (miniatura).
// L'installatore le legge da lì: non serve nessun dato in più nel database.
const MAX_FOTO_RICH = 12;
const FOTO_RICH = new Map();      // id richiesta → { t: quando le ho lette, L: [{ k, path, mini }] }
const FOTO_RICH_P = new Map();    // letture in corso, per non chiedere due volte la stessa cartella
const richAperta = r => ['nuova', 'in_lavorazione'].includes(r?.stato);
function fotoRichiesta(riv, id) {
  if (FOTO_RICH_P.has(id)) return FOTO_RICH_P.get(id);
  const p = (async () => {
    const per = new Map();
    for (const f of await store.elencoFile(`${riv}/richieste/${id}`)) {
      const m = f.nome.match(/^([ft])-(.+)\.jpe?g$/i); if (!m) continue;
      const o = per.get(m[2]) || { k: m[2] }; o[m[1].toLowerCase() === 'f' ? 'path' : 'mini'] = f.path; per.set(m[2], o);
    }
    const L = [...per.values()].filter(o => o.path).sort((a, b) => a.k.localeCompare(b.k));
    FOTO_RICH.set(id, { t: Date.now(), L });
    return L;
  })().finally(() => FOTO_RICH_P.delete(id));
  FOTO_RICH_P.set(id, p);
  return p;
}
function fotoRichDentro(id, L, aggiungi) {
  return `${L.length ? `<div class="small muted">Foto del cantiere (${L.length})</div><div class="thumbs">${L.map((f, i) => `<button type="button" class="thumbbtn" data-act="fotoRichApri" data-id="${esc(id)}" data-arg="${i}" aria-label="Apri la foto ${i + 1} di ${L.length}"><img data-file="${esc(f.mini || f.path)}" alt=""></button>`).join('')}</div>` : ''}
    ${aggiungi && L.length < MAX_FOTO_RICH ? `<label class="btn sm">${svg('cam', 'i')} ${L.length ? 'Aggiungi altre foto' : 'Aggiungi foto del cantiere'}<input type="file" class="rvFotoPiu" data-id="${esc(id)}" accept="image/*" multiple hidden></label>` : ''}`;
}
/** Riquadro con le foto di una richiesta: si riempie subito se le ho già lette, altrimenti appena arrivano. */
function fotoRichHtml(riv, id, { aggiungi = false } = {}) {
  if (!riv || !id || store.st.mode === 'demo') return '';
  const c = FOTO_RICH.get(id);
  return `<div class="fotorich stack" data-rich="${esc(id)}" data-riv="${esc(riv)}" ${aggiungi ? 'data-agg="1"' : ''}>${c ? fotoRichDentro(id, c.L, aggiungi) : ''}</div>`;
}
async function hydrateFotoRich(root) {
  await Promise.all([...root.querySelectorAll('.fotorich[data-rich]')].map(async box => {
    const id = box.dataset.rich, c = FOTO_RICH.get(id);
    if (c && Date.now() - c.t < 60000) return;
    let L; try { L = await fotoRichiesta(box.dataset.riv, id); } catch { return; }
    if (!box.isConnected || (c && JSON.stringify(c.L) === JSON.stringify(L))) return;
    box.innerHTML = fotoRichDentro(id, L, !!box.dataset.agg); hydrateFiles(box);
  }));
}
/* ---------- foto e documenti del cantiere caricati dal rivenditore ----------
   Nella cartella del rivenditore: <riv>/cantieri/<chiave>/f-<k>.jpg e t-<k>.jpg (foto e miniatura), d-<k>-<nome> (documenti).
   La chiave è l'id della prenotazione, oppure <tipo>-<id> per i lavori segnati dall'installatore. */
const MAX_FOTO_CANT = 30, MAX_DOC_CANT = 20, MAX_MB_DOC = 50;   // 50 MB: il limite di ogni file nello spazio di Supabase
const ACCETTA_DOC = '.pdf,.doc,.docx,.xls,.xlsx,.odt,.ods,.txt,.csv,.rtf,.dwg,.dxf,.zip,.heic,.mp4,.mov,.m4v,image/*,video/*,application/pdf';
const cartCant = c => c.includes('/') ? c : `cantieri/${c}`;   // «richieste/<id>» per le richieste di preventivo
const iconaFile = n => /\.(mp4|mov|m4v|webm|3gp|avi)$/i.test(n) ? 'cam' : 'doc';
const FCANT = new Map();   // "riv|chiave" → { t, foto: [{ k, path, mini }], doc: [{ path, nome }] }
const chiaveCantRiv = l => l.prenotazioneId || (RIV.mie || []).find(p => p.lavoro_id === l.id)?.id || `${l.kind}-${l.id}`;
/** Da quali cartelle leggo i file di un mio lavoro: la prenotazione da cui è nato e i rivenditori dello stesso cliente. */
function sorgentiCant(kind, x) {
  if (!x?.id || !ACC.membri.some(m => m.ruolo === 'rivenditore')) return [];
  const pren = x.prenotazioneId ? ACC.pren.find(p => p.id === x.prenotazioneId) : ACC.pren.find(p => p.lavoro_id === x.id);
  const chiavi = [...new Set([x.prenotazioneId || pren?.id, `${kind}-${x.id}`].filter(Boolean))];
  const riv = ACC.membri.filter(m => m.ruolo === 'rivenditore' && (m.user_id === pren?.rivenditore || stessoCliente(x.cliente, x.clienteId, m.cliente_nome || m.azienda || m.nome, m.cliente_id)));
  return riv.flatMap(m => chiavi.map(c => [m.user_id, c]));
}
async function leggiCant(riv, chiave) {
  const per = new Map(), doc = [];
  for (const f of await store.elencoFile(`${riv}/${cartCant(chiave)}`)) {
    const d = f.nome.match(/^d-[a-z0-9]+-(.+)$/i); if (d) { doc.push({ path: f.path, nome: d[1] }); continue; }
    const m = f.nome.match(/^([ft])-(.+)\.jpe?g$/i); if (!m) continue;
    const o = per.get(m[2]) || { k: m[2] }; o[m[1].toLowerCase() === 'f' ? 'path' : 'mini'] = f.path; per.set(m[2], o);
  }
  const v = { t: Date.now(), foto: [...per.values()].filter(o => o.path).sort((a, b) => a.k.localeCompare(b.k)), doc: doc.sort((a, b) => a.path.localeCompare(b.path)) };
  FCANT.set(riv + '|' + chiave, v); return v;
}
const nomeFileSicuro = n => String(n || 'documento').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9._-]+/g, '_').replace(/^_+|_+$/g, '').slice(-80) || 'documento';
/** Riquadro «Foto e documenti del cantiere». src: [[rivenditore, chiave], …]; agg: la chiave in cui il rivenditore aggiunge. */
function fileCantHtml(src, { agg = '', tipo = '', lavoro = '', titolo = 'Foto e documenti del cantiere', vuoto = '', soloDoc = false, togli = false } = {}) {
  if (!src.length || store.st.mode === 'demo') return '';
  return `<div class="fieldset filecant" data-src="${esc(JSON.stringify(src))}" data-agg="${esc(agg)}" ${soloDoc ? 'data-solodoc="1"' : ''} ${togli ? 'data-togli="1"' : ''} data-tipo="${esc(tipo)}" data-lav="${esc(lavoro)}" data-vuoto="${esc(vuoto)}"><span class="fs-t">${esc(titolo)}</span><div class="fcbody small muted">Carico…</div></div>`;
}
function fileCantDentro(box, foto, doc) {
  const agg = box.dataset.agg, mio = !!agg, puoTogliere = mio || !!box.dataset.togli || GESTORE();
  return `${foto.length ? `<div class="small muted">Foto (${foto.length})</div><div class="thumbs big">${foto.map((f, i) => `<button type="button" class="thumbbtn" data-act="fcFoto" data-arg="${i}" aria-label="Apri la foto ${i + 1} di ${foto.length}"><img data-file="${esc(f.mini || f.path)}" alt=""></button>`).join('')}</div>` : ''}
    ${doc.length ? `<div class="small muted">${box.dataset.solodoc ? 'File' : 'Documenti'} (${doc.length})</div><div class="stack doclist">${doc.map(d => `<div class="docrow"><button type="button" class="linkbtn" data-act="fcDoc" data-arg="${esc(d.path)}" data-nome="${esc(d.nome)}">${svg(iconaFile(d.nome), 'i')} ${esc(d.nome)}</button>${puoTogliere ? `<button type="button" class="iconbtn sm" data-act="fcDocTogli" data-arg="${esc(d.path)}" aria-label="Elimina ${esc(d.nome)}">×</button>` : ''}</div>`).join('')}</div>` : ''}
    ${!foto.length && !doc.length ? `<div class="small muted">${esc(box.dataset.vuoto || (mio ? 'Aggiungi le foto del cantiere e i documenti utili per la posa: documenti di trasporto, rilievo misure, progetti…' : 'Nessuna foto o documento.'))}</div>` : ''}
    ${mio ? `<div class="row">${!box.dataset.solodoc && foto.length < MAX_FOTO_CANT ? `<label class="btn sm">${svg('cam', 'i')} Aggiungi foto<input type="file" class="fcFotoIn" accept="image/*" multiple hidden></label>` : ''}${doc.length < MAX_DOC_CANT ? `<label class="btn sm">${svg('doc', 'i')} Aggiungi documenti<input type="file" class="fcDocIn" accept="${ACCETTA_DOC}" multiple hidden></label>` : ''}</div>` : ''}`;
}
async function hydrateFileCant(root, forza = false) {
  await Promise.all([...root.querySelectorAll('.filecant[data-src]')].map(async box => {
    let src; try { src = JSON.parse(box.dataset.src); } catch { return; }
    let R; try { R = await Promise.all(src.map(([r, c]) => { const v = FCANT.get(r + '|' + c); return !forza && v && Date.now() - v.t < 60000 ? v : leggiCant(r, c); })); } catch (e) { console.warn(e); R = []; }
    if (!box.isConnected) return;
    box._foto = box.dataset.solodoc ? [] : R.flatMap(v => v.foto); const doc = R.flatMap(v => v.doc);
    box.querySelector('.fcbody').outerHTML = `<div class="fcbody stack">${fileCantDentro(box, box._foto, doc)}</div>`;
    if (!box._foto.length && !doc.length && !box.dataset.agg && !box.dataset.vuoto) box.hidden = true;
    hydrateFiles(box);
  }));
}
/** Carica foto e documenti nella cartella del cantiere. Restituisce quanti non sono partiti. */
async function caricaFileCant(chiave, foto = [], docs = []) {
  let perse = 0; const base = Date.now().toString(36), tot = foto.length + docs.length; let n = 0;
  for (let i = 0; i < foto.length; i++) {
    toast(`Carico ${++n} di ${tot}…`); const k = `${base}${String(i).padStart(2, '0')}`;
    try { await store.caricaInCartella(cartCant(chiave), `f-${k}.jpg`, foto[i].blob); await store.caricaInCartella(cartCant(chiave), `t-${k}.jpg`, foto[i].mini).catch(() => {}); }
    catch (e) { console.warn(e); perse++; }
  }
  for (let i = 0; i < docs.length; i++) {
    toast(`Carico ${++n} di ${tot}…`);
    try { await store.caricaInCartella(cartCant(chiave), `d-${base}${i}-${nomeFileSicuro(docs[i].name)}`, docs[i]); }
    catch (e) { console.warn(e); perse++; }
  }
  for (const k of [...FCANT.keys()]) if (k.endsWith('|' + chiave)) FCANT.delete(k);
  return perse;
}
const docTroppoGrandi = fs => { const ok = fs.filter(f => f.size <= MAX_MB_DOC * 1048576); if (ok.length < fs.length) toast(`Ogni documento può essere al massimo di ${MAX_MB_DOC} MB`); return ok; };
/** Il rivenditore aggiunge file a un lavoro già in calendario. */
async function aggiungiFileCant(box, foto, docs) {
  const chiave = box.dataset.agg; if (!chiave) return;
  const perse = await caricaFileCant(chiave, foto, docs);
  const ok = foto.length + docs.length - perse;
  toast(perse ? `${perse} file non caricati: riprova` : `${ok === 1 ? 'Caricato' : `Caricati ${ok} file`}: l'installatore li vede nel lavoro`);
  if (ok && box.dataset.lav) store.rpc('segnala_file_lavoro', { tipo: box.dataset.tipo, lavoro: box.dataset.lav, foto: Math.max(0, foto.length - perse), documenti: docs.length }).catch(() => {});
  hydrateFileCant(box.parentElement || document, true);
}
// documenti scelti nel modulo della prenotazione, prima dell'invio
let pDocs = [];
function disegnaPDocs() {
  const box = $('#pDocList'); if (!box) return;
  box.innerHTML = pDocs.map((f, i) => `<div class="docrow"><span>${svg(iconaFile(f.name), 'i')} ${esc(f.name)}</span><button type="button" class="iconbtn sm" data-act="pDocRm" data-arg="${i}" aria-label="Togli ${esc(f.name)}">×</button></div>`).join('');
  const piu = $('#pDocPiu'); if (piu) piu.hidden = pDocs.length >= MAX_DOC_CANT;
}
/** Riduce una foto: quella da guardare (1800 px) e la miniatura (320 px). */
async function preparaFoto(file) {
  let src, w, h;
  try { src = await createImageBitmap(file); w = src.width; h = src.height; }
  catch {
    src = await new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => rej(new Error('foto')); im.src = URL.createObjectURL(file); });
    w = src.naturalWidth; h = src.naturalHeight;
  }
  const scala = (max, q) => new Promise((res, rej) => {
    const k = Math.min(1, max / Math.max(w, h)), c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k));
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(src, 0, 0, c.width, c.height);
    c.toBlob(b => b ? res(b) : rej(new Error('foto')), 'image/jpeg', q);
  });
  const blob = await scala(1800, 0.8), mini = await scala(320, 0.7);
  return { blob, mini, url: URL.createObjectURL(mini) };
}
/** Carica le foto nella cartella della richiesta. Restituisce quante non sono partite. */
async function caricaFotoRich(id, foto) {
  let perse = 0; const base = Date.now().toString(36);
  for (let i = 0; i < foto.length; i++) {
    toast(`Carico le foto ${i + 1} di ${foto.length}…`);
    const k = `${base}${String(i).padStart(2, '0')}`;
    try {
      await store.caricaInCartella(`richieste/${id}`, `f-${k}.jpg`, foto[i].blob);
      await store.caricaInCartella(`richieste/${id}`, `t-${k}.jpg`, foto[i].mini).catch(() => {});
    } catch (e) { console.warn(e); perse++; }
  }
  FOTO_RICH.delete(id);
  return perse;
}
// foto scelte nel modulo della richiesta, prima dell'invio
let rvFoto = [], rvPronte = Promise.resolve(), rvGiro = 0, rvMax = MAX_FOTO_RICH;
const svuotaRvFoto = () => { rvFoto.forEach(f => URL.revokeObjectURL(f.url)); rvFoto = []; rvGiro++; };
/** Prepara le foto scelte nel modulo; chi invia aspetta che siano tutte pronte. */
function aggiungiRvFoto(files) {
  const giro = rvGiro, n = $('#rvFotoN'); if (n) n.textContent = 'Preparo le foto…';
  rvPronte = rvPronte.then(() => scegliFoto(files, rvMax - rvFoto.length)).then(nuove => {
    if (giro !== rvGiro) { nuove.forEach(f => URL.revokeObjectURL(f.url)); return; }   // il modulo è stato chiuso nel frattempo
    rvFoto.push(...nuove); disegnaRvFoto();
  }).catch(() => {});
}
function disegnaRvFoto() {
  const box = $('#rvThumbs'); if (!box) return;
  box.innerHTML = rvFoto.map((f, i) => `<span class="thumbx"><img src="${f.url}" alt="Foto ${i + 1}"><button type="button" data-act="rvFotoRm" data-arg="${i}" aria-label="Togli la foto ${i + 1}">×</button></span>`).join('');
  const piu = $('#rvFotoPiuBtn'); if (piu) piu.hidden = rvFoto.length >= rvMax;
  const n = $('#rvFotoN'); if (n) n.textContent = rvFoto.length ? `${rvFoto.length} di ${rvMax}` : '';
}
async function scegliFoto(files, quante) {
  const out = []; let scartate = 0;
  for (const f of files.slice(0, Math.max(0, quante))) { try { out.push(await preparaFoto(f)); } catch { scartate++; } }
  if (files.length > quante) toast(quante > 0 ? `Ho preso le prime ${quante} foto: di più non ci stanno` : 'Hai già messo tutte le foto possibili');
  else if (scartate) toast(scartate === 1 ? 'Una foto non si riesce a leggere' : `${scartate} foto non si riescono a leggere`);
  return out;
}
/** Il rivenditore aggiunge foto a una richiesta già mandata. */
async function aggiungiFotoRich(id, files) {
  const gia = FOTO_RICH.get(id)?.L.length || 0;
  toast('Preparo le foto…');
  const foto = await scegliFoto(files, MAX_FOTO_RICH - gia); if (!foto.length) return;
  const perse = await caricaFotoRich(id, foto);
  foto.forEach(f => URL.revokeObjectURL(f.url));
  if (perse < foto.length) await modificaRich(id, { soloFoto: true }).catch(() => {});   // l'installatore viene avvisato delle foto nuove
  toast(perse ? `${perse === foto.length ? 'Foto non caricate' : `${perse} foto non caricate`}: controlla la rete e riprova` : (foto.length === 1 ? 'Foto aggiunta alla richiesta' : `${foto.length} foto aggiunte alla richiesta`));
  render();
}
/* visore delle foto a tutto schermo */
let LB = null;
function apriFoto(L, i, { togli = null } = {}) {
  chiudiFoto();
  const ov = document.createElement('div'); ov.className = 'lightbox'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-label', 'Foto del cantiere');
  ov.innerHTML = `<div class="lb-top"><span class="lb-n"></span><span class="sp"></span>${togli ? '<button type="button" class="btn sm" data-lb="togli">Elimina</button>' : ''}<button type="button" class="btn sm" data-lb="scarica">Scarica</button><button type="button" class="btn sm" data-lb="chiudi" aria-label="Chiudi">✕</button></div>
    <div class="lb-img"><img alt=""></div>
    ${L.length > 1 ? '<button type="button" class="lb-nav lb-prec" data-lb="prec" aria-label="Foto precedente">‹</button><button type="button" class="lb-nav lb-succ" data-lb="succ" aria-label="Foto successiva">›</button>' : ''}`;
  document.body.appendChild(ov);
  LB = { ov, L, i, togli };
  const tasti = e => { if (e.key === 'Escape') chiudiFoto(); if (e.key === 'ArrowLeft') mostraFoto(LB.i - 1); if (e.key === 'ArrowRight') mostraFoto(LB.i + 1); };
  document.addEventListener('keydown', tasti); LB.tasti = tasti;
  let x0 = null;
  ov.addEventListener('touchstart', e => { x0 = e.touches[0].clientX; }, { passive: true });
  ov.addEventListener('touchend', e => { if (x0 == null) return; const dx = e.changedTouches[0].clientX - x0; x0 = null; if (Math.abs(dx) > 60) mostraFoto(LB.i + (dx < 0 ? 1 : -1)); }, { passive: true });
  ov.addEventListener('click', async e => {
    const a = e.target.closest('[data-lb]')?.dataset.lb;
    if (a === 'chiudi' || (!a && e.target.classList.contains('lb-img'))) chiudiFoto();
    if (a === 'prec') mostraFoto(LB.i - 1);
    if (a === 'succ') mostraFoto(LB.i + 1);
    if (a === 'scarica') { const f = LB.L[LB.i]; scaricaFile(f.path, f.nome || `foto-${LB.i + 1}.${(String(f.path).split('.').pop() || 'jpg').toLowerCase()}`); }
    if (a === 'togli') {
      const b = e.target.closest('[data-lb]');
      if (!b.classList.contains('armed')) { b.classList.add('armed'); b.textContent = 'Tocca di nuovo per eliminare'; return; }
      const f = LB.L[LB.i]; chiudiFoto(); await togli(f);
    }
  });
  mostraFoto(i);
  ov.querySelector('[data-lb="chiudi"]').focus();
}
async function mostraFoto(i) {
  if (!LB) return;
  const n = LB.L.length; LB.i = i = (i + n) % n;
  LB.ov.querySelector('.lb-n').textContent = n > 1 ? `Foto ${i + 1} di ${n}` : 'Foto';
  const t = LB.ov.querySelector('[data-lb="togli"]'); if (t) { t.classList.remove('armed'); t.textContent = 'Elimina'; }
  const img = LB.ov.querySelector('img'); img.removeAttribute('src'); img.alt = `Foto ${i + 1} del cantiere`;
  const u = await store.fileUrl(LB.L[i].path);
  if (!LB || LB.i !== i) return;
  if (u) img.src = u;
}
function chiudiFoto() { if (!LB) return; document.removeEventListener('keydown', LB.tasti); LB.ov.remove(); LB = null; }
/** Scarica un PDF dall'archivio e lo mostra con i tasti Invia / Apri / Scarica. */
async function apriPdfRemoto(path, nome) {
  try {
    toast('Apro il PDF…');
    const u = await store.fileUrl(path); if (!u) return false;
    const r = await fetch(u); if (!r.ok) return false;
    mostraPdf(new Uint8Array(await r.arrayBuffer()), nome, 'Listino', null); return true;
  } catch { return false; }
}
async function caricaListinoPdf(f) {
  if (!/pdf$/i.test(f.type) && !/\.pdf$/i.test(f.name)) { toast('Scegli un file PDF'); return; }
  try { toast('Carico il PDF…'); await store.caricaFisso('listino-rivenditori.pdf', f.type ? f : new Blob([f], { type: 'application/pdf' })); salvaImp({ accessi: { ...(S.impostazioni?.accessi || {}), listinoPdf: TODAY } }); toast('Listino caricato: i rivenditori scaricano il tuo PDF'); render(); }
  catch (e) { toast(e.userMsg || 'Caricamento non riuscito'); }
}
async function pdfListino(listino, azienda, nome) {
  await caricaImmagini();
  const bytes = creaListino({ listino, azienda, immagini: IMG });
  mostraPdf(bytes, nome, 'Listino', null);
}
/* ---------- pagina Listino: lo vedi e carichi quello aggiornato; l'app ne prende prezzi e condizioni ---------- */
function rListino() {
  const L = LIST(), a = S.impostazioni?.accessi || {}, az = AZ(), agg = S.listino?.caricato, prec = S.listinoPrec;
  const gruppi = [...new Set(L.voci.map(v => v.gruppo || 'Altre voci'))];
  const prezzo = v => v.prezzo == null ? '<span class="muted">da concordare</span>' : `${eur(v.prezzo)}${v.unita === 'ora' ? '/ora' : ''}`;
  const stato = agg ? `Prezzi e condizioni presi dal tuo PDF caricato il <b>${fmtD(agg.data)}</b>.`
    : a.listinoPdf ? `Il tuo PDF è caricato dal ${fmtD(a.listinoPdf)}, ma i prezzi dell'app non sono stati presi da lì: caricalo di nuovo per allinearli.`
    : 'Carica il PDF del tuo listino: l\'app ne prende prezzi, maggiorazioni e termini e condizioni.';
  return `<div class="row between"><h2>Listino ${esc(L.anno || '')}</h2></div>
  <section class="panel stack">
    <div class="small">${stato}</div>
    <div class="row"><button class="btn" data-act="listinoVedi" type="button">${svg('doc', 'i')} Vedi il listino</button><label class="btn primary">Carica listino aggiornato<input type="file" id="listinoIn" accept="application/pdf,.pdf" hidden></label></div>
    <div class="small muted">Prima di cambiare qualcosa ti mostro cosa ho letto: prezzi cambiati, voci nuove e voci tolte. I preventivi e i lavori già salvati non cambiano.</div>
    ${prec?.data ? `<div><button class="linkbtn small" data-act="listinoIndietro" type="button">Torna al listino di prima (quello in uso fino al ${fmtD(prec.data)})</button></div>` : ''}
  </section>
  <section class="panel stack small"><b>Dove lo uso</b>
    <div>• <b>Preventivi, pose e interventi</b>: prezzi delle voci e maggiorazioni (blindati +${eur(L.maggBlindato)}/pz, posa in luce +${eur(L.maggLuce)}/pz, urgenza +${num(L.urgenzaPct)}%).</div>
    ${(L.minimi || []).length ? `<div>• <b>Quantitativi minimi</b>: ${L.minimi.map(c => `${esc(c.categoria)} ${c.min} pz`).join(', ')}. Sotto il minimo, nella voce spunti «Maggiorazione quantitativi minimi» (+${eur(L.minimi[0].magg)}/pz) e il diritto di chiamata si aggiunge una volta sola.</div>` : ''}
    <div>• <b>Rivenditori</b>: vedono questi prezzi, li usano per chiederti i preventivi e scaricano il tuo PDF.</div>
    <div>• <b>Preventivi in PDF</b>: termini e condizioni (quelli per i rivenditori e le imprese, o quelli per i privati se il cliente è un cliente finale) e l'avviso sugli imprevisti.</div>
    ${tog('accListino', 'I rivenditori vedono il listino', a.listino !== false, 'se lo spegni non lo vedono e non lo scaricano')}
    ${F('Trasferta € al km (non è nel PDF: la scrivi qui)', inp('euroKmPag', euroKm(), 'number'))}
  </section>
  <details class="panel"><summary><b>Prezzi che usa l'app</b> · ${L.voci.length} voci</summary>
    ${gruppi.map(g => `<div class="small" style="margin-top:10px"><b>${esc(g)}</b>${L.voci.filter(v => (v.gruppo || 'Altre voci') === g).map(v => `<div class="row between" style="border-bottom:1px solid var(--line);padding:4px 0"><span>${esc(v.nome)}${v.variante ? ` <span class="muted">· ${esc(v.variante)}</span>` : ''}${v.magg ? ` <span class="muted">(${v.magg === 'blindato' ? 'blindati' : 'in luce'} +${eur(v.magg === 'blindato' ? L.maggBlindato : L.maggLuce)})</span>` : ''}</span><span class="num">${prezzo(v)}</span></div>`).join('')}</div>`).join('')}
  </details>
  <details class="panel"><summary><b>Termini per rivenditori e imprese</b> · dal listino PDF</summary>
    <div class="small" style="white-space:pre-wrap;margin-top:8px">${esc(az.condizioni || '')}</div>
    ${az.notaImprevisti ? `<div class="small" style="margin-top:8px"><b>Avviso imprevisti (per tutti):</b> ${esc(az.notaImprevisti)}</div>` : ''}
  </details>
  <section class="panel stack"><b>Termini per i clienti privati</b>
    <div class="small muted">${String(az.condizioniPrivati || '').trim() ? `Li uso nei preventivi dei clienti finali${az.condPrivData ? ` · aggiornati il ${fmtD(az.condPrivData)}` : ''}.` : 'Non ancora caricati: per ora i privati hanno i termini dei rivenditori.'} Nel preventivo puoi sempre sceglierli a mano.</div>
    <div class="row"><button class="btn" data-act="condPrivScrivi" type="button">${String(az.condizioniPrivati || '').trim() ? 'Vedi e modifica' : 'Scrivili o incollali'}</button><label class="btn">Carica da PDF<input type="file" id="condPrivIn" accept="application/pdf,.pdf" hidden></label></div>
  </section>`;
}
function sheetCondPriv(testo) {
  const az = AZ();
  openSheet('Termini per i clienti privati', `
    <div class="small muted">Un punto per blocco: la prima riga è il titolo (es. «1. Modalità di pagamento»), sotto il testo. Lascia una riga vuota tra un punto e l'altro.</div>
    <textarea id="f_condPriv" name="condPriv" style="min-height:360px">${esc(testo ?? az.condizioniPrivati ?? '')}</textarea>
    <div class="small muted">Vanno nei preventivi dei clienti finali. Falli controllare da chi ti segue: con i privati valgono regole in più (per esempio il diritto di recesso).</div>`,
  async fd => {
    const t = String(fd.get('condPriv') || '').replace(/\r/g, '').replace(/\n{3,}/g, '\n\n').trim();
    store.put('cfg', 'azienda', { ...AZ(), condizioniPrivati: t, condPrivData: TODAY });
    toast(t ? 'Termini per i privati salvati' : 'Termini per i privati tolti: i privati avranno quelli dei rivenditori'); render();
  }, { saveLabel: 'Salva' });
}
async function importaCondPriv(f) {
  if (!/pdf$/i.test(f.type) && !/\.pdf$/i.test(f.name)) { toast('Scegli un PDF'); return; }
  toast('Leggo i termini…');
  let t = '';
  try { t = leggiListino(await testoPdf(await pdfjs(), new Uint8Array(await f.arrayBuffer()))).condizioni || ''; } catch (e) { console.warn(e); }
  if (!t) { toast('Nel PDF non trovo la parte «Termini e condizioni»: scrivili o incollali'); sheetCondPriv(); return; }
  sheetCondPriv(t); toast('Ecco cosa ho letto: controlla e salva');
}
async function importaListino(f) {
  if (!/pdf$/i.test(f.type) && !/\.pdf$/i.test(f.name)) { toast('Scegli il PDF del listino'); return; }
  toast('Leggo il listino…');
  const bytes = new Uint8Array(await f.arrayBuffer());
  let letto = null;
  try { letto = leggiListino(await testoPdf(await pdfjs(), bytes.slice())); } catch (e) { console.warn(e); }
  const blob = new Blob([bytes], { type: 'application/pdf' });
  if (!letto || letto.voci.length < 3) {
    openSheet('Listino', `<div class="notice">Da questo PDF non riesco a leggere i prezzi. Può succedere se è una foto o una scansione: esportalo da Pages come PDF.</div>
      <div class="small">Se vuoi, lo carico lo stesso solo da far vedere e scaricare ai rivenditori: i prezzi e le condizioni dell'app restano quelli di adesso.</div>`,
    async () => { await salvaPdfListino(blob); toast('PDF caricato'); }, { saveLabel: 'Carica solo il PDF' });
    return;
  }
  const att = LIST(), az = AZ(), d = confronta(att, letto);
  const condNuove = letto.condizioni && letto.condizioni !== az.condizioni, impNuova = letto.notaImprevisti && letto.notaImprevisti !== az.notaImprevisti;
  const nomeV = v => `${esc(v.nome)}${v.variante ? ` <span class="muted">· ${esc(v.variante)}</span>` : ''}`;
  const pz = (p, u) => p == null ? 'da concordare' : eur(p) + (u === 'ora' ? '/ora' : '');
  const blocco = (t, righe) => righe.length ? `<div class="fieldset"><span class="fs-t">${t}</span>${righe.map(r => `<div class="row between small" style="padding:3px 0">${r}</div>`).join('')}</div>` : '';
  const niente = !d.cambiati.length && !d.nuove.length && !d.tolte.length && !d.altro.length && !condNuove && !impNuova;
  openSheet(`Listino ${letto.anno || ''}`.trim(), `
    <div class="small">Ho letto <b>${letto.voci.length} voci</b>${letto.condizioni ? ` e <b>${letto.condizioni.split('\n\n').length} punti</b> di termini e condizioni` : ''}.</div>
    ${niente ? '<div class="notice small">Prezzi e condizioni sono uguali a quelli che usi già. Carico comunque il PDF, così i rivenditori scaricano questo.</div>' : ''}
    ${blocco('Prezzi cambiati', d.cambiati.map(c => `<span>${nomeV(c.voce)}</span><span class="num">${pz(c.prima, c.voce.unita)} → <b>${pz(c.voce.prezzo, c.voce.unita)}</b></span>`))}
    ${blocco('Voci nuove', d.nuove.map(v => `<span>${nomeV(v)} <span class="muted">(${esc(v.gruppo)})</span></span><span class="num">${pz(v.prezzo, v.unita)}</span>`))}
    ${blocco('Voci che non ci sono più (le tolgo dal listino)', d.tolte.map(v => `<span>${nomeV(v)}</span><span class="num muted">${pz(v.prezzo, v.unita)}</span>`))}
    ${blocco('Maggiorazioni e anno', d.altro.map(x => `<span>${x.l}</span><span class="num">${x.prima ?? '–'}${x.suf} → <b>${x.dopo}${x.suf}</b></span>`))}
    ${letto.ignorate.length ? blocco('Righe con un prezzo che non ho capito (non le uso)', letto.ignorate.map(t => `<span>${esc(t)}</span>`)) : ''}
    ${condNuove ? `<details class="fieldset"><summary><b>Termini e condizioni nuovi</b> · vanno nei preventivi in PDF</summary><div class="small" style="white-space:pre-wrap;margin-top:6px">${esc(letto.condizioni)}</div></details>` : ''}
    ${impNuova ? `<div class="small"><b>Avviso imprevisti:</b> ${esc(letto.notaImprevisti)}</div>` : ''}
    <details class="small"><summary>Vedi tutte le voci lette</summary>${letto.voci.map(v => `<div class="row between" style="padding:2px 0"><span>${nomeV(v)}</span><span class="num">${pz(v.prezzo, v.unita)}</span></div>`).join('')}</details>
    <div class="small muted">I preventivi e i lavori già salvati non cambiano. Se qualcosa non torna, dalla pagina Listino puoi tornare a quello di prima.</div>`,
  async () => {
    await salvaPdfListino(blob, true);
    store.put('cfg', 'listinoPrec', { data: TODAY, listino: S.listino ? { ...S.listino } : null, condizioni: az.condizioni, notaImprevisti: az.notaImprevisti });
    store.put('cfg', 'listino', { ...d.listino, caricato: { data: TODAY, nome: f.name } });
    store.put('cfg', 'azienda', { ...az, ...(letto.condizioni ? { condizioni: letto.condizioni } : {}), ...(letto.notaImprevisti ? { notaImprevisti: letto.notaImprevisti } : {}) });
    toast('Listino aggiornato in tutta l\'app');
  }, { saveLabel: 'Usa questo listino' });
}
/** Carica il PDF che vedono e scaricano tutti; con copia=true tiene da parte quello di prima. */
async function salvaPdfListino(blob, copia = false) {
  if (store.st.mode === 'demo') return;
  const acc = S.impostazioni?.accessi || {};
  if (copia && acc.listinoPdf) { try { await store.caricaFisso('listino-precedente.pdf', new Blob([await bytesDi(`${store.owner()}/listino-rivenditori.pdf`)], { type: 'application/pdf' })); } catch (e) { console.warn(e); } }
  try { await store.caricaFisso('listino-rivenditori.pdf', blob); }
  catch (e) { throw Object.assign(new Error('pdf'), { userMsg: 'Non sono riuscito a caricare il PDF: controlla la rete e riprova. Non ho cambiato niente.' }); }
  salvaImp({ accessi: { ...acc, listinoPdf: TODAY, listinoPdfPrec: copia && acc.listinoPdf ? acc.listinoPdf : acc.listinoPdfPrec || '' } });
}
async function listinoIndietro(b) {
  const p = S.listinoPrec; if (!p) return;
  if (!b.classList.contains('armed')) { b.classList.add('armed'); b.textContent = 'Tocca di nuovo: rimetto prezzi, condizioni e PDF di prima'; return; }
  const acc = S.impostazioni?.accessi || {};
  if (store.st.mode !== 'demo' && acc.listinoPdfPrec) {
    try { await store.caricaFisso('listino-rivenditori.pdf', new Blob([await bytesDi(`${store.owner()}/listino-precedente.pdf`)], { type: 'application/pdf' })); salvaImp({ accessi: { ...acc, listinoPdf: acc.listinoPdfPrec, listinoPdfPrec: '' } }); }
    catch (e) { console.warn(e); toast('Non sono riuscito a rimettere il PDF di prima: riprova con la rete'); return; }
  }
  if (p.listino) store.put('cfg', 'listino', p.listino); else store.drop('cfg', 'listino');
  store.put('cfg', 'azienda', { ...AZ(), condizioni: p.condizioni, notaImprevisti: p.notaImprevisti });
  store.drop('cfg', 'listinoPrec');
  toast('Rimesso il listino di prima'); render();
}
// richieste di preventivo lato titolare
const ACC_PREV = { L: [], ok: null };
async function caricaRichiestePrev() {
  try { const { data, error } = await store.tabella('richieste_preventivo').select('*').in('stato', ['nuova', 'in_lavorazione']).order('creato'); if (error) throw error; ACC_PREV.L = data; ACC_PREV.ok = true; }
  catch { ACC_PREV.L = []; ACC_PREV.ok = false; }
}
function cardRichPrev(r) {
  const m = ACC.membri.find(x => x.user_id === r.rivenditore) || {};
  const pz = righeRichTesto(r), nov = novitaRich(r);
  return `<div class="card"><div class="row between"><span class="t">${esc(conSede(m.azienda || m.nome || 'Rivenditore', m))}</span><span class="chipgrp">${nov ? '<span class="chip warn">Modificata</span>' : ''}<span class="chip ${r.stato === 'nuova' ? 'warn' : ''}">${r.stato === 'nuova' ? 'Nuova' : 'In preparazione'}</span></span></div>
    <div class="small"><b>${esc(r.indirizzo || '')}</b>${r.piano ? ' · ' + esc(r.piano) : ''}${r.ascensore ? ' · ascensore ' + esc(r.ascensore.toLowerCase()) : ''}${r.tiro ? ' · tiro al piano' : ''}${r.cliente ? ' · ' + esc(r.cliente) : ''}</div>
    <div class="small">${esc(pz)}</div>${r.note ? `<div class="small muted prewrap">${esc(r.note)}</div>` : ''}
    ${nov ? novitaHtml(r, nov) : ''}
    ${fotoRichHtml(r.rivenditore, r.id)}
    ${r.rivenditore ? fileCantHtml([[r.rivenditore, 'richieste/' + r.id]], { soloDoc: true, titolo: 'Video, PDF e altri file' }) : ''}
    <div class="row"><button class="btn sm primary" data-act="richPrevCrea" data-id="${r.id}" type="button">${r.preventivo_id ? 'Apri il preventivo' : 'Crea preventivo'}</button><button class="btn sm" data-act="richPrevChiudi" data-id="${r.id}" type="button">Archivia</button></div></div>`;
}
/** Il cliente della rubrica abbinato a un accesso del rivenditore (quello scelto negli Accessi, oppure riconosciuto dal nome). */
function clienteDiRiv(m) {
  if (!m) return null;
  return (m.cliente_id && S.clienti.find(c => c.id === m.cliente_id))
    || S.clienti.find(c => normNome(c.nome) === normNome(m.cliente_nome || m.azienda || m.nome))
    || S.clienti.filter(c => c.tipo === 'rivenditore').find(c => stessoCliente(c.nome, '', m.cliente_nome || m.azienda || m.nome, '')) || null;
}
/** I dati del cliente per un preventivo o un lavoro nato da un rivenditore: sempre quelli della rubrica, se c'è. */
function datiClienteRiv(m) {
  const c = clienteDiRiv(m);
  return c ? { id: c.id, cliente: { nome: c.nome, tipo: c.tipo || 'rivenditore', indirizzo: c.indirizzo || '', piva: c.piva || '', telefono: c.telefono || m?.telefono || '', email: c.email || m?.email || '' } }
    : { id: '', cliente: { nome: m?.cliente_nome || m?.azienda || m?.nome || 'Rivenditore', tipo: 'rivenditore', telefono: m?.telefono || '', email: m?.email || '' } };
}
function preventivoDaRichiesta(r) {
  const m = ACC.membri.find(x => x.user_id === r.rivenditore) || {};
  const dc = datiClienteRiv(m);
  // se nel «cliente finale» il rivenditore ha scritto il proprio nome, non è un riferimento
  const fin = r.cliente && !stessoCliente(r.cliente, '', dc.cliente.nome, '') && !stessoCliente(r.cliente, '', m.azienda || m.nome, '') ? r.cliente : '';
  const s = stimaPrev(r, LIST());
  const az = AZ();
  return { numero: prossimoNumero(S.preventivi, TODAY.slice(0, 4)), data: TODAY, stato: 'bozza', validita: +az.validitaGiorni || 30, iva: az.ivaPredefinita, condizioni: true,
    cliente: dc.cliente, ...(dc.id ? { clienteId: dc.id } : {}),
    riferimento: fin, cantiere: r.indirizzo || '', oggetto: [fin && `Cliente finale: ${fin}`, [r.piano, r.ascensore && `ascensore ${r.ascensore.toLowerCase()}`].filter(Boolean).join(', '), r.note].filter(Boolean).join('\n'),
    righe: s.righe.map(x => { const v = LIST().voci.find(y => y.id === x.voce); return v ? { ...rigaDaVoce(v, x.qta), descr: x.descr } : null; }).filter(Boolean),
    richiestaRiv: r.id, richiestaDi: r.rivenditore };
}
/** Dove va il PDF di un preventivo nell'area del rivenditore: sempre lo stesso file, che si aggiorna a ogni invio. */
/** Il preventivo torna «Inviato» (per esempio rifatto dopo un rifiuto): il rivenditore può rispondere di nuovo. */
const riapriEsitoPrev = id => { if (store.st.mode !== 'demo') store.tabella('documenti_cliente').update({ esito: null, esito_quando: null, esito_nota: null }).eq('kind', 'preventivi').eq('lavoro_id', id).then(() => {}, () => {}); };
const pubPrev = p => ({ x: { cliente: p.cliente?.nome, clienteId: p.clienteId }, rivId: p.richiestaDi || null, chiave: `prev-${p.id}`, cartella: 'preventivi',
  titolo: nomeDoc(`Preventivo ${String(p.numero || '').replace('/', '-')}`.trim(), p.riferimento, p.cliente?.nome),
  data: p.data || TODAY, lavoro_id: p.id, kind: 'preventivi' });
/** Quando salvi il preventivo nato da una richiesta, il rivenditore vede a che punto è; quando lo mandi, trova anche il PDF nella sua area. */
async function aggiornaRichiestaPrev(d, id) {
  if (store.st.mode === 'demo') return;
  if (!d.richiestaRiv) return mandaPrevAlRiv(d, id);
  const t = totali(d, LIST());
  const fatto = d.stato !== 'bozza';
  const rich = ACC_PREV.L.find(r => r.id === d.richiestaRiv);
  let pdf = null;   // null = non serve, true = messo nell'area del rivenditore, false = non riuscito
  if (fatto) {
    try {
      let rid = d.richiestaDi || rich?.rivenditore;
      if (!rid) { const { data } = await store.tabella('richieste_preventivo').select('rivenditore').eq('id', d.richiestaRiv).limit(1); rid = data?.[0]?.rivenditore; }
      if (!rid) throw new Error('rivenditore non trovato');
      await caricaImmagini();
      const p = { id, ...d };
      await pubblicaPdf({ ...pubPrev(p), bytes: creaPdfDoc('preventivo', p).bytes }, [rid]);   // prima il PDF, poi l'avviso: così quando legge «pronto» lo trova già
      pdf = true;
    } catch (e) { console.warn(e); pdf = false; }
  }
  const vista = fatto && rich?.precedente ? { precedente: null } : {};   // il preventivo aggiornato è partito: le modifiche sono viste
  let errore = null;
  try {
    ({ error: errore } = await store.tabella('richieste_preventivo').update({ stato: fatto ? 'inviato' : 'in_lavorazione', preventivo_id: id, aggiornato: new Date().toISOString(), ...vista,
      risposta: fatto ? `Preventivo N. ${d.numero} del ${fmtD(d.data)}: ${eur(t.totale)} (${t.ivaLabel})` : null }).eq('id', d.richiestaRiv));
  } catch (e) { errore = e; }
  if (!errore) { await caricaRichiestePrev(); render(); }
  if (fatto) toast(errore ? 'Preventivo salvato, ma il rivenditore non lo vede ancora: serve la connessione. Riapri il preventivo e salvalo di nuovo'
    : pdf ? 'Il rivenditore è avvisato e trova il preventivo in PDF nella sua area'
    : 'Il rivenditore è avvisato, ma il PDF non è arrivato nella sua area: riapri il preventivo e salvalo di nuovo');
}
/** Preventivo fatto a un rivenditore senza una sua richiesta: quando è «Inviato» il PDF va da solo nella sua cartella
    (e si aggiorna ogni volta che lo salvi ancora come inviato). */
async function mandaPrevAlRiv(d, id) {
  if (d.stato !== 'inviato' || !GESTORE()) return;
  try {
    if (navigator.onLine) await caricaAccessi(true).catch(() => {});
    const x = { cliente: d.cliente?.nome, clienteId: d.clienteId || trovaCliente(d.cliente?.nome)?.id };
    const rivs = [...new Set(rivDiLavoro(x).map(m => gruppoDi(m.user_id)?.primo || m.user_id))];
    if (!rivs.length) return;   // cliente che non ha l'area riservata: lo mandi tu (WhatsApp, Mail…)
    await caricaImmagini();
    const p = { id, ...d };
    await pubblicaPdf({ ...pubPrev(p), bytes: creaPdfDoc('preventivo', p).bytes }, rivs);
    toast(`Il preventivo è nella cartella di ${gruppoDi(rivs[0])?.nome || d.cliente?.nome || 'rivenditore'}: gli arriva l'avviso`);
  } catch (e) { console.warn(e); toast('Preventivo salvato, ma non sono riuscito a metterlo nella cartella del rivenditore: riaprilo e salvalo di nuovo'); }
}
/** Toglie dall'area dei rivenditori il PDF di un preventivo eliminato. */
async function togliPdfPrev(id) {
  if (store.st.mode === 'demo') return;
  try {
    const { data } = await store.tabella('documenti_cliente').select('id,path').eq('kind', 'preventivi').eq('lavoro_id', id);
    for (const d of data || []) { await store.tabella('documenti_cliente').delete().eq('id', d.id); store.removeFile(d.path).catch(() => {}); }
    if (data?.length) RAPP.lista = null;
  } catch (e) { console.warn(e); }
}
document.addEventListener('input', e => { if (e.target.closest && e.target.closest('#rvRighe, [name="rv_piano"], [name="rv_asc"], [name="rv_tiro"]')) aggiornaStimaRiv(); });
document.addEventListener('change', e => {
  const t = e.target;
  if (t.name === 'rv_piano' || t.name === 'rv_asc') { const tiro = $('#f_rv_tiro'); if (tiro && !tiro.dataset.toccato) { const p = $('#f_rv_piano').value, a = $('#f_rv_asc').value; tiro.checked = p !== 'Piano terra' && a !== 'Sì'; } aggiornaStimaRiv(); }
  if (t.name === 'rv_tiro') { t.dataset.toccato = '1'; aggiornaStimaRiv(); }
  if (t.closest && t.closest('#rvRighe')) aggiornaStimaRiv();
  if (t.id === 'condPrivIn') { const f = t.files && t.files[0]; t.value = ''; if (f) importaCondPriv(f); }
  if (t.id === 'copiaIn') { const f = t.files && t.files[0]; t.value = ''; if (f) f.text().then(anteprimaRipristino, () => toast('Non riesco a leggere il file')); }
  if (t.id === 'listinoIn') { const f = t.files && t.files[0]; t.value = ''; if (f) importaListino(f); }
  if (t.id === 'f_euroKmPag') { const v = n2(t.value); store.put('cfg', 'listino', { ...LIST(), euroKm: v }); toast('Trasferta salvata'); }
  if (t.id === 'listinoPdfIn') { const f = t.files && t.files[0]; t.value = ''; if (f) caricaListinoPdf(f); }
  if (t.id === 'rvFotoIn') { const fs = [...(t.files || [])]; t.value = ''; if (fs.length) aggiungiRvFoto(fs); }
  if (t.id === 'pDocIn') { const fs = docTroppoGrandi([...(t.files || [])]); t.value = ''; pDocs.push(...fs.slice(0, MAX_DOC_CANT - pDocs.length)); disegnaPDocs(); }
  if (t.classList?.contains('fcFotoIn') || t.classList?.contains('fcDocIn')) {
    const box = t.closest('.filecant'), fs = [...(t.files || [])], foto = t.classList.contains('fcFotoIn'); t.value = '';
    if (box && fs.length) (async () => {
      const gia = box._foto?.length || 0;
      if (foto) { toast('Preparo le foto…'); const L = await scegliFoto(fs, MAX_FOTO_CANT - gia); if (L.length) await aggiungiFileCant(box, L, []); L.forEach(f => URL.revokeObjectURL(f.url)); }
      else { const D = docTroppoGrandi(fs); if (D.length) await aggiungiFileCant(box, [], D); }
    })().catch(e => { console.warn(e); toast(e.userMsg || 'Caricamento non riuscito, riprova'); });
  }
  if (t.classList?.contains('rvFotoPiu')) { const fs = [...(t.files || [])], rid = t.dataset.id; t.value = ''; if (fs.length) aggiungiFotoRich(rid, fs); }
  if (t.id === 'f_accListino') salvaImp({ accessi: { ...(S.impostazioni?.accessi || {}), listino: t.checked } });
});
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-act]'); if (!b) return;
  const a = b.dataset.act, id = b.dataset.id;
  switch (a) {
    case 'richSeg': UI.richSeg = b.dataset.arg; render(); break;
    case 'richFiltro': UI.richFiltro = b.dataset.arg; render(); break;
    case 'richAggiorna': FOTO_RICH.clear(); await caricaAccessi(true); toast('Aggiornato'); break;
    case 'fcScarica': scaricaFile(b.dataset.arg, b.dataset.nome); break;
    case 'pDocRm': pDocs.splice(+b.dataset.arg, 1); disegnaPDocs(); break;
    case 'fcFoto': {
      const box = b.closest('.filecant'), L = box?._foto || []; if (!L.length) break;
      const puo = !!box.dataset.agg || GESTORE();
      apriFoto(L, +b.dataset.arg || 0, { togli: puo ? async f => { await Promise.all([f.path, f.mini].filter(Boolean).map(x => store.removeFile(x).catch(() => {}))); FCANT.clear(); toast('Foto eliminata'); hydrateFileCant(document, true); } : null });
      break;
    }
    case 'fcDoc': guardaFile(b.dataset.arg, b.dataset.nome); break;
    case 'fcDocTogli': {
      if (!b.classList.contains('armed')) { b.classList.add('armed'); b.textContent = 'Elimina?'; break; }
      await store.removeFile(b.dataset.arg).catch(() => {}); FCANT.clear(); toast('Documento eliminato'); hydrateFileCant(document, true); break;
    }
    case 'rvFotoRm': { const f = rvFoto.splice(+b.dataset.arg, 1)[0]; if (f) URL.revokeObjectURL(f.url); disegnaRvFoto(); break; }
    case 'fotoRichApri': {
      const L = FOTO_RICH.get(id)?.L || []; if (!L.length) break;
      const mia = store.st.ruolo === 'rivenditore' && richAperta((RIV.prev || []).find(r => r.id === id));
      apriFoto(L, +b.dataset.arg || 0, { togli: mia ? async f => { await Promise.all([f.path, f.mini].filter(Boolean).map(x => store.removeFile(x).catch(() => {}))); FOTO_RICH.delete(id); toast('Foto eliminata'); render(); } : null });
      break;
    }
    case 'rivTab': UI.rivTab = b.dataset.arg; render(); window.scrollTo({ top: 0 }); break;
    case 'rivDocAgg': RIV.docCarico = false; render(); break;
    case 'rivMioDoc': { const d = (RIV.mieiDoc || []).find(x => x.id === b.dataset.id); if (d) apriPdfRiv(d); break; }
    case 'rivFirmaApri': { const d = (RIV.mieiDoc || []).find(x => x.id === id) || (RIV.prevDoc || []).find(x => x.id === id); if (d) apriPdfRiv(d); break; }
    case 'rivFirma': { const d = VIS.d?.id === id ? VIS.d : (RIV.mieiDoc || []).find(x => x.id === id) || (RIV.prevDoc || []).find(x => x.id === id); if (d) { chiudiPdfRiv(); sheetFirmaRiv(d); } break; }
    case 'rivApriFirmato': { const d = (RIV.mieiDoc || []).find(x => x.id === id) || (RIV.prevDoc || []).find(x => x.id === id); if (d?.firma_path) apriPdfRiv(d, { path: d.firma_path, titolo: (d.titolo || 'Documento') + ' · firmato', azioni: false }); break; }
    case 'pdfvChiudi': chiudiPdfRiv(); break;
    case 'pdfvScarica': {
      const nome = String(VIS.titolo || 'Documento').replace(/[\/\\:*?"<>|]+/g, '-').replace(/\.pdf$/i, '') + '.pdf';
      // prima apriva il visore di sotto (coperto da questo): ora salva davvero il file
      try {
        toast('Scarico…');
        const bytes = VIS.bytes || (VIS.path && !String(VIS.path).startsWith('mem:') ? await bytesDi(VIS.path) : null); if (!bytes) throw new Error('vuoto');
        await salvaSulDispositivo(bytes, nome);
      } catch (e) { if (e?.name !== 'AbortError') toast('Non riesco a scaricarlo, riprova'); }
      break;
    }
    case 'firmaUsaSalvata': { const v = firmaSalvata(); if (v) { $('#f_firmaRiv').value = v; document.querySelector('canvas.pad[data-for="firmaRiv"]')?._mostra?.(); } break; }
    case 'rivDocApri': { const x = (RIV.docs || []).find(d => d.id === b.dataset.id); if (x) scaricaFile(x.path, x.nomeFile); break; }
    case 'rivListinoPdf': if (RIV.listino?.pdf && await apriPdfRemoto(RIV.listino.pdf, `Listino ${RIV.listino?.azienda?.ragioneSociale || 'posa'}.pdf`.replace(/[\/\\:*?"<>|]+/g, '-'))) break;
    {  const L = LISTINO_RIV(); await pdfListino(L, RIV.listino?.azienda || {}, `Listino posa ${L.anno || ''} ${(RIV.listino?.azienda?.ragioneSociale || 'Cassero')}`.trim().replace(/[\/\\:*?"<>|]+/g, '-') + '.pdf'); break; }
    case 'rivPrevNuovo': sheetPrevRiv(); break;
    case 'rivPrevPdf': { const d = (RIV.prevDoc || []).find(x => x.id === id); if (d) apriPdfRiv(d); break; }
    case 'rivPrevEsito': { const d = (RIV.prevDoc || []).find(x => x.id === id) || (RIV.mieiDoc || []).find(x => x.id === id); if (d) { chiudiPdfRiv(); sheetEsitoPrev(d, b.dataset.arg); } break; }
    case 'rivConsEsito': { const d = (RIV.mieiDoc || []).find(x => x.id === id); if (d) { chiudiPdfRiv(); sheetEsitoCons(d, b.dataset.arg); } break; }
    case 'rivPrevMod': { const r = (RIV.prev || []).find(x => x.id === id); if (r) sheetPrevRiv(r); break; }
    case 'richPrevVista': {
      b.disabled = true;
      const { error } = await store.tabella('richieste_preventivo').update({ precedente: null }).eq('id', id);
      if (error) { b.disabled = false; toast('Non sono riuscito a segnarlo, riprova'); break; }
      b.closest('.modrich')?.remove();
      await caricaRichiestePrev(); render(); break;
    }
    case 'rvAdd': $('#rvRighe').insertAdjacentHTML('beforeend', rigaPrevRiv(LISTINO_RIV())); break;
    case 'rvRm': { const box = $('#rvRighe'); if (box.children.length > 1) b.closest('.prevriga').remove(); else b.closest('.prevriga').querySelectorAll('select,input').forEach(x => { x.value = ''; }); aggiornaStimaRiv(); break; }
    case 'listinoPdf': { if (S.impostazioni?.accessi?.listinoPdf && await apriPdfRemoto(`${store.owner()}/listino-rivenditori.pdf`, 'Listino rivenditori.pdf')) break; const L = LIST(); await pdfListino(L, AZ(), `Listino posa ${L.anno || ''}.pdf`); break; }
    case 'listinoPdfTogli': { if (!b.classList.contains('armed')) { b.classList.add('armed'); b.textContent = 'Tocca di nuovo per togliere'; break; } await store.removeFile(`${store.owner()}/listino-rivenditori.pdf`).catch(() => {}); salvaImp({ accessi: { ...(S.impostazioni?.accessi || {}), listinoPdf: '' } }); toast('PDF tolto: i rivenditori scaricano quello creato dall\'app'); render(); break; }
    case 'richPrevCrea': {
      const r = ACC_PREV.L.find(x => x.id === id); if (!r) break;
      const esiste = r.preventivo_id && S.preventivi.find(p => p.id === r.preventivo_id);
      sheetPrev(esiste || preventivoDaRichiesta(r)); break;
    }
    case 'richPrevChiudi': { if (!b.classList.contains('armed')) { b.classList.add('armed'); b.textContent = 'Tocca di nuovo per archiviare'; break; } await store.tabella('richieste_preventivo').update({ stato: 'chiusa', aggiornato: new Date().toISOString() }).eq('id', id); await caricaRichiestePrev(); render(); break; }
  }
});

/* ---------- senza accesso / primo accesso ---------- */
function rSenzaAccesso() {
  const sosp = store.st.ruolo === 'sospeso';
  return `<div class="auth"><h2>${sosp ? 'Accesso sospeso' : 'Accesso in attesa'}</h2>
    <div class="panel stack"><div>${sosp ? 'Il tuo accesso è stato sospeso. Se pensi sia un errore, chiama il titolare.' : `L'account <b>${esc(store.st.email)}</b> non ha ancora un accesso. Se hai già mandato la richiesta, aspetta la conferma: ti arriva un messaggio con le istruzioni.`}</div>
    <div class="row"><button class="btn" data-act="accRicontrolla" type="button">Ricontrolla</button><button class="btn" data-act="logout" type="button">Esci</button></div></div></div>`;
}
function rCambioPw() {
  return `<div class="auth"><h2>Scegli la tua password</h2>
    <form class="panel" id="cambioPwForm"><div class="small muted">Stai usando una password provvisoria. Scegline una tua: la userai d'ora in poi su tutti i dispositivi.</div>
      <label class="f"><span>Nuova password</span><input name="pw1" type="password" autocomplete="new-password" minlength="8" required></label>
      <label class="f"><span>Ripeti la password</span><input name="pw2" type="password" autocomplete="new-password" minlength="8" required></label>
      ${UI.authErr ? `<div class="err">${esc(UI.authErr)}</div>` : ''}
      <button class="btn primary" type="submit">Salva e continua</button></form></div>`;
}
function rRichiesta() {
  const inst = !(window.navigator.standalone || matchMedia('(display-mode: standalone)').matches) && /iphone|ipad/i.test(navigator.userAgent);
  return `<div class="auth">
    <div class="authlogo"><img src="icone/logo-scritta.png?v=2" alt="Cassero Installazioni"></div>
    <h2>Richiedi l'accesso</h2>
    ${inst ? `<div class="notice small"><b>Per averla come app:</b> tocca <b>Condividi</b> in Safari › <b>Aggiungi alla schermata Home</b>.</div>` : ''}
    <form class="panel" id="richiestaForm">
      <div class="g2">${F('Nome e cognome', inp('rnome', '', 'text', 'required autocomplete="name"'))}${F('Azienda', inp('razienda', '', 'text', 'autocomplete="organization"'))}</div>
      <div class="g2">${F('Email', inp('remail', '', 'email', 'required autocomplete="email"'))}${F('Telefono', inp('rtel', '', 'tel', 'autocomplete="tel"'))}</div>
      ${F('Sei un…', sel('rruolo', [['rivenditore', 'Rivenditore'], ['dipendente', 'Dipendente / collaboratore'], ['altro', 'Altro']], 'rivenditore'))}
      ${F('Messaggio (facoltativo)', `<textarea id="f_rmsg" name="rmsg" rows="2"></textarea>`)}
      ${UI.authErr ? `<div class="err">${esc(UI.authErr)}</div>` : ''}${UI.authMsg ? `<div class="notice">${esc(UI.authMsg)}</div>` : ''}
      <button class="btn primary" type="submit" id="richBtn">Invia richiesta</button>
    </form>
    <div class="row between small"><button class="linkbtn" data-act="authView" data-arg="login" type="button">Hai già email e password? Accedi</button></div>
    <p class="small muted">Riceverai email e password provvisoria quando la richiesta viene accettata.</p></div>`;
}

document.addEventListener('submit', async e => {
  if (e.target.id === 'richiestaForm') {
    e.preventDefault(); const fd = new FormData(e.target); UI.authErr = ''; UI.authMsg = '';
    const b = $('#richBtn'); b.disabled = true; b.textContent = 'Invio…';
    try {
      await store.rpc('richiedi_accesso', { codice: INVITO || null, nome: String(fd.get('rnome')).trim(), azienda: String(fd.get('razienda')).trim(), email: String(fd.get('remail')).trim(), telefono: String(fd.get('rtel')).trim(), ruolo: fd.get('rruolo'), messaggio: String(fd.get('rmsg') || '').trim() });
      UI.authMsg = 'Richiesta inviata. Quando viene accettata ricevi email e password per entrare.'; e.target.reset();
    } catch (err) { UI.authErr = err.userMsg || 'Richiesta non inviata, riprova.'; }
    render(); return;
  }
  if (e.target.id === 'cambioPwForm') {
    e.preventDefault(); const fd = new FormData(e.target); UI.authErr = '';
    const p1 = String(fd.get('pw1')), p2 = String(fd.get('pw2'));
    if (p1.length < 8) UI.authErr = 'Almeno 8 caratteri.'; else if (p1 !== p2) UI.authErr = 'Le due password non coincidono.';
    if (UI.authErr) return render();
    try { await store.setPassword(p1); await store.rpc('password_cambiata'); await store.leggiAccesso(); toast('Password salvata'); }
    catch (err) { UI.authErr = err.userMsg || err.message || 'Non riuscito, riprova.'; }
    render();
  }
});
document.addEventListener('change', e => {
  const t = e.target;
  if (t.id === 'dipFotoIn') { const fs = [...(t.files || [])]; t.value = ''; aggiungiFotoDip(fs); }
  if (t.id === 'f_accPre' || t.id === 'f_accMesi') salvaImp({ accessi: { ...(S.impostazioni?.accessi || {}), [t.id === 'f_accPre' ? 'preavviso' : 'mesi']: +t.value } });
});
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-act]'); if (!b) return;
  const a = b.dataset.act, arg = b.dataset.arg, id = b.dataset.id;
  const imp = S.impostazioni?.accessi || {};
  const nuovoCodice = () => [...crypto.getRandomValues(new Uint8Array(12))].map(x => x.toString(16).padStart(2, '0')).join('');
  switch (a) {
    case 'accApri': case 'accLinkNuovo': salvaImp({ accessi: { ...imp, codice: nuovoCodice() } }); toast(a === 'accApri' ? 'Link creato' : 'Link cambiato: il vecchio non funziona più'); render(); break;
    case 'accChiudi': salvaImp({ accessi: { ...imp, codice: '' } }); toast('Richieste chiuse: chi ha già l\'accesso continua a entrare'); render(); break;
    case 'accCopia': try { await navigator.clipboard.writeText(linkApp(imp.codice)); toast('Link copiato'); } catch { prompt('Copia il link', linkApp(imp.codice)); } break;
    case 'accCondividi': { const u = linkApp(imp.codice); const t = `Ecco il link per il Diario di Posa di ${AZ().ragioneSociale || 'Cassero Installazioni'}: aprilo, aggiungilo alla schermata Home e chiedi l'accesso.`; try { if (navigator.share) await navigator.share({ title: 'Diario di Posa', text: t, url: u }); else { await navigator.clipboard.writeText(`${t}\n${u}`); toast('Messaggio copiato'); } } catch {} break; }
    case 'accNuovo': sheetDaiAccesso({}); break;
    case 'accDai': { const r = ACC.richieste.find(x => x.id === id); if (r) sheetDaiAccesso(r); break; }
    case 'accRifiuta': { if (!b.classList.contains('armed')) { b.classList.add('armed'); b.textContent = 'Tocca di nuovo per rifiutare'; break; } const { error } = await store.tabella('richieste_accesso').update({ stato: 'rifiutata' }).eq('id', id); toast(error ? 'Non riuscito' : 'Richiesta rifiutata'); caricaAccessi(true); break; }
    case 'membroPw': {
      const m = ACC.membri.find(x => x.user_id === id); if (!m) break;
      if (!b.classList.contains('armed')) { b.classList.add('armed'); b.textContent = 'Tocca di nuovo: cambia la password'; break; }
      b.disabled = true;
      try { await nuovaPwMembro(m); }
      catch (e) { b.disabled = false; b.classList.remove('armed'); b.textContent = 'Nuova password provvisoria'; toast(/nuova_password_membro|could not find|schema cache/i.test(e.message || '') ? 'Prima lancia lo script elimina_accesso.sql su Supabase' : e.userMsg || 'Password non cambiata, riprova'); }
      break;
    }
    case 'accMembro': { const m = ACC.membri.find(x => x.user_id === id); if (m) sheetMembro(m); break; }
    case 'credCopia': try { await navigator.clipboard.writeText($('#credTxt').textContent); toast('Messaggio copiato'); } catch { toast('Seleziona il testo e copialo'); } break;
    case 'credShare': try { await navigator.share({ text: $('#credTxt').textContent }); } catch {} break;
    case 'prenConferma': { const p = ACC.pren.find(x => x.id === id); if (!p) break; b.disabled = true; try { await confermaPren(p); } catch (err) { toast(err.userMsg || 'Non riuscito'); b.disabled = false; } break; }
    case 'prevDaPren': {
      const p = ACC.pren.find(x => x.id === id); if (!p) break;
      const r = ACC.membri.find(m => m.user_id === p.rivenditore) || {}, dc = datiClienteRiv(r), az = AZ();
      const fin = p.cliente && !stessoCliente(p.cliente, '', dc.cliente.nome, '') ? p.cliente : '';
      sheetPrev({ numero: prossimoNumero(S.preventivi, TODAY.slice(0, 4)), data: TODAY, stato: 'bozza', validita: +az.validitaGiorni || 30, iva: az.ivaPredefinita, condizioni: true,
        cliente: dc.cliente, ...(dc.id ? { clienteId: dc.id } : {}), ...(sedeDi(r) ? { sede: sedeDi(r) } : {}), riferimento: fin, cantiere: p.indirizzo || '', oggetto: schedaTesto(p), righe: [], perLavoro: 'posa',
        richiestaDi: p.rivenditore, prenotazioneId: p.id, dataPren: p.data, dataFinePren: p.data_fine > p.data ? p.data_fine : '' });
      break;
    }
    case 'prenRifiuta': {
      const p = ACC.pren.find(x => x.id === id); if (!p) break;
      openSheet('Rifiuta la prenotazione', `${F('Motivo (lo vede il rivenditore)', inp('pmotivo', '', 'text', 'placeholder="Es. quel giorno non riesco, proponi un\'altra data"'))}`, async fd => {
        const { error } = await store.tabella('prenotazioni').update({ stato: 'rifiutata', risposta: String(fd.get('pmotivo') || '').trim(), aggiornato: new Date().toISOString() }).eq('id', p.id);
        if (error) throw Object.assign(error, { userMsg: 'Non riuscito' }); toast('Prenotazione rifiutata: le giornate tornano libere'); caricaAccessi(true);
      }, { saveLabel: 'Rifiuta' }); break;
    }
    case 'prenAnnulla': {
      const pr = ACC.pren.find(x => x.id === id); if (!pr) break;
      const lav = pr.lavoro_id && (S.lavori.find(x => x.id === pr.lavoro_id) || S.interventi.find(x => x.id === pr.lavoro_id));
      openSheet('Annulla la data', `<div class="small">Il rivenditore vedrà la prenotazione <b>annullata</b> e le giornate tornano libere.</div>
        ${F('Motivo (lo vede il rivenditore)', inp('pmot', '', 'text', 'placeholder="Es. imprevisto, sentiamoci per una nuova data"'))}
        ${lav ? `<label class="check"><input type="checkbox" name="ptogli" checked> Togli anche ${S.lavori.includes(lav) ? 'la posa' : 'l\'intervento'} dal mio calendario</label>` : ''}`,
      async fd => {
        const { error } = await store.tabella('prenotazioni').update({ stato: 'rifiutata', risposta: fd.get('pmot') ? `${ANNULLATA_INST}: ${String(fd.get('pmot')).trim()}` : ANNULLATA_INST, aggiornato: new Date().toISOString() }).eq('id', pr.id);
        if (error) throw Object.assign(error, { userMsg: 'Non riuscito, riprova' });
        if (lav && fd.get('ptogli')) store.drop(S.lavori.includes(lav) ? 'lavori' : 'interventi', lav.id);
        toast('Data annullata: il rivenditore la vede annullata'); caricaAccessi(true);
      }, { saveLabel: 'Annulla la data' }); break;
    }
    case 'prenApri': { const p = ACC.pren.find(x => x.id === id); const l = p && S.lavori.find(x => x.id === p.lavoro_id); const i = p && S.interventi.find(x => x.id === p.lavoro_id); if (l) sheetLav(l); else if (i) sheetInt(i); else toast('Il lavoro non c\'è più nel calendario'); break; }
    case 'apriFile': e.preventDefault(); { const u = await store.fileUrl(arg); if (u) window.open(u, '_blank', 'noopener'); } break;
    case 'accRicontrolla': await store.leggiAccesso(); render(); if (['nessuno', 'sospeso'].includes(store.st.ruolo)) toast('Ancora nessun accesso'); else store.refresh(); break;
    // rivenditore
    case 'rivMese': RIV.mese = shiftMonth(RIV.mese, +arg); RIV.carico = RIV.mesiCaricati.has(RIV.mese); render(); break;
    case 'rivGiorno': {
      const [s] = statoGiorno(arg);
      if (s === 'lav' && !(RIV.da && !RIV.a)) { sheetGiornoRiv(arg); break; }
      if (soloGuarda()) { toast(s === 'lib' ? 'Giornata libera · le date le chiede chi gestisce i cantieri' : statoGiorno(arg)[1] || 'Solo consultazione'); break; }
      if (RIV.da && !RIV.a && arg === RIV.da) { RIV.da = ''; render(); break; }
      if (s !== 'lib') { if (s === 'occ') toast('Giornata già occupata'); else if (s === 'chiuso') toast('Giornata non lavorativa'); else if (s === 'mia') toast('Questa giornata è già tua'); else toast(statoGiorno(arg)[1] || 'Non prenotabile'); break; }
      if (!RIV.da || RIV.a || arg < RIV.da) { RIV.da = arg; RIV.a = ''; render(); break; }
      for (let k = piuGiorni(RIV.da, 1); k < arg; k = piuGiorni(k, 1)) { const [sk] = statoGiorno(k); if (sk === 'occ' || sk === 'mia') { toast('In mezzo c\'è una giornata occupata: scegli date vicine'); RIV.da = arg; RIV.a = ''; render(); return; } }
      if (giorniLavorativi(RIV.da, arg).length > 11) { toast('Al massimo due settimane per prenotazione'); break; }
      RIV.a = arg; render(); break;
    }
    case 'rivAggiorna': RIV.vecchiCarico = false; await caricaRiv(true); toast(UI.rivTab === 'cant' ? 'Cantieri aggiornati' : 'Calendario aggiornato'); break;
    case 'rivPerInt': { RIV.perInt = id; RIV.da = RIV.a = ''; render(); toast('Tocca il giorno nel calendario: poi «Chiedi la data»'); window.scrollTo({ top: 0, behavior: 'smooth' }); break; }
    case 'rivLav': { const l = trovaLavRiv(id, arg); if (l) sheetLavRiv(l); break; }
    case 'rivLavMod': { const l = trovaLavRiv(id, arg); if (l) sheetLavRiv(l, true); break; }
    case 'rivCambiaDate': { const l = (RIV.lavori || []).find(x => x.id === id && x.kind === b.dataset.kind); if (l) sheetCambiaDate({ tipo: l.kind, id: l.id, da: l.data, a: l.dataFine || l.data, intervento: l.kind === 'interventi', titolo: l.riferimento || '' }); break; }
    case 'rivCambiaPren': { const p = (RIV.mie || []).find(x => x.id === id); if (p) sheetCambiaDate({ tipo: 'prenotazione', id: p.id, da: p.data, a: p.data_fine }); break; }
    case 'rivDividi': { const l = (RIV.lavori || []).find(x => x.id === id && x.kind === b.dataset.kind); if (l) sheetDividiGiorno(l, arg); break; }
    case 'rivTogliG': {
      const l = (RIV.lavori || []).find(x => x.id === id && x.kind === b.dataset.kind); if (!l) break;
      if (!b.classList.contains('armed')) { b.classList.add('armed'); b.textContent = 'Tocca di nuovo'; break; }
      b.disabled = true;
      try { await store.rpc('togli_giorno_rivenditore', { lavoro: l.id, giorno: arg }); toast('Giorno tolto: torna libero'); closeSheet(); caricaRiv(true); }
      catch (e) { b.disabled = false; toast(/find the function|schema cache|does not exist/i.test(e.message || '') ? 'Non è ancora attivo: avvisa l\'installatore' : (e.message || 'Non sono riuscito, riprova')); }
      break;
    }
    case 'rivForse': {
      const l = (RIV.lavori || []).find(x => x.id === id && x.kind === b.dataset.kind); if (!l) break;
      if (arg === 'annulla' && !b.classList.contains('armed')) { b.classList.add('armed'); b.textContent = 'Tocca di nuovo per annullare'; break; }
      b.disabled = true;
      try {
        const r = await store.rpc('rispondi_data_forse', { tipo: l.kind, lavoro: l.id, scelta: arg });
        toast(r === 'gia' ? 'La data era già confermata' : arg === 'conferma' ? 'Data confermata: l\'installatore è avvisato' : 'Data annullata: il giorno torna libero');
        closeSheet(); caricaRiv(true);
      } catch (e) { b.disabled = false; toast(/find the function|schema cache|does not exist/i.test(e.message || '') ? 'Non è ancora attivo: avvisa l\'installatore' : (e.message || 'Non sono riuscito, riprova')); }
      break;
    }
    case 'rivAllFoto': case 'rivAllFile': {
      const l = trovaLavRiv(id, b.dataset.kind); if (!l) break;   // anche negli interventi da programmare
      const { foto, altri } = allegatiInst(l), i = +arg || 0;
      if (a === 'rivAllFoto') apriFoto(foto.map(f => ({ path: f.path, nome: f.nome })), i);
      else if (altri[i]) guardaFile(altri[i].path, altri[i].nome);
      break;
    }
    case 'modRivVisto': {
      const L = arg === 'interventi' ? S.interventi : S.lavori, x = L.find(v => v.id === id); if (!x) break;
      const { modRiv, ...resto } = x; void modRiv; store.put(arg, id, stripId(resto)); b.closest('.modrich')?.remove(); render(); break;
    }
    case 'rivAnnullaSel': RIV.da = RIV.a = ''; render(); break;
    case 'rivPrenota': if (RIV.da) sheetPrenota(); break;
    case 'pmAdd': $('#pmat').insertAdjacentHTML('beforeend', rigaMat()); break;
    case 'rivAnnulla': { if (!b.classList.contains('armed')) { b.classList.add('armed'); b.textContent = 'Tocca di nuovo per annullare'; break; } try { await store.rpc('annulla_prenotazione', { pid: id }); toast('Richiesta annullata'); caricaRiv(true); } catch (err) { toast(err.userMsg); } break; }
    // dipendente
    case 'dipAggiorna': DIP.carico = false; render(); break;
    case 'dipSegna': { const x = DIP.lavori.find(l => l.id === id && l.kind === arg); if (x) sheetSegna(x); break; }
    case 'dipModulo': { const x = DIP.lavori.find(l => l.id === id && l.kind === arg); if (!x) break; sheetScegliModello({ cliente: x.cliente, indirizzo: x.indirizzo, telefono: x.telefono, data: x.dataFine || x.data, dataLavoro: x.dataFine || x.data, descrizione: x.installato || x.descrizione, righe: (x.voci || []).map(v => ({ descr: v.descr, qta: v.qta, unita: v.unita })), ref: { kind: x.kind, id: x.id } }); break; }
    case 'dipModNuovo': sheetScegliModello({}); break;
    case 'dipMod': { const m = DIP.moduli.find(x => x.id === id); if (m && ufficiale(m.modelloId)) sheetModuloU(m, false); break; }
  }
});


/* ---------- materiale usato ---------- */
const NORM = new Map();
function normNome(s) { const k = String(s || ''); let r = NORM.get(k); if (r === undefined) { r = k.trim().toLowerCase().replace(/\s+/g, ' '); if (NORM.size > 20000) NORM.clear(); NORM.set(k, r); } return r; }
/** Prezzo unitario di un materiale: dall'ultimo acquisto registrato con le righe (o dal vecchio magazzino). */
function prezzoMat(nome) {
  const k = normNome(nome); const fisso = n2(S.prezziMat?.[k]?.prezzo); if (fisso > 0) return fisso; let best = null;
  for (const m of S.movimenti) if (m.categoria === 'materiale') for (const r of m.righe || []) if (normNome(r.nome) === k && n2(r.prezzoUnit) > 0 && (!best || String(m.data) > best.d)) best = { d: String(m.data), p: n2(r.prezzoUnit) };
  return best ? best.p : n2(S.magazzino.find(x => normNome(x.nome) === k)?.costoMedio);
}
/** Unità di misura di un materiale, se la conosco dagli acquisti. */
function unitaMat(nome) {
  const k = normNome(nome); if (S.prezziMat?.[k]?.unita) return S.prezziMat[k].unita;
  for (const m of S.movimenti) for (const r of m.righe || []) if (normNome(r.nome) === k && r.unita) return r.unita;
  return S.magazzino.find(x => normNome(x.nome) === k)?.unita || '';
}
/** Prezzi del materiale (per sapere quanto costa il materiale di ogni prodotto). */
function sheetPrezziMat() {
  const nomi = nomiMateriale();
  openSheet('Prezzi del materiale', `<div class="small muted">Scrivi quanto paghi ogni materiale: serve solo a calcolare il costo medio del materiale per ogni prodotto che posi.</div>
    ${nomi.length ? `<div class="stack">${nomi.map((n, i) => `<div class="matrow buy"><input name="pn" value="${esc(n)}" readonly aria-label="Materiale" tabindex="-1"><input class="u" name="pu" placeholder="pz" value="${esc(unitaMat(n))}" aria-label="Unità"><input name="pp" type="number" step="any" inputmode="decimal" placeholder="€" value="${prezzoMat(n) || ''}" aria-label="Prezzo per unità"></div>`).join('')}</div><div class="small muted">Nome · unità (bomboletta, cartuccia, pz…) · prezzo per unità in €</div>`
      : '<div class="empty small">Ancora nessun materiale: compare qui dopo che lo segni in una posa o in un intervento.</div>'}`,
  async fd => {
    const n = fd.getAll('pn'), u = fd.getAll('pu'), pr = fd.getAll('pp'), out = {};
    n.forEach((x, i) => { const p = n2(pr[i]); if (x && (p > 0 || (u[i] || '').trim())) out[normNome(x)] = { nome: x, unita: (u[i] || '').trim(), prezzo: p }; });
    store.put('cfg', 'prezziMat', out); toast('Prezzi salvati');
  });
}
/** Nomi di materiale già usati: per i suggerimenti mentre scrivi. */
function nomiMateriale() {
  const c = new Map();
  for (const x of [...S.lavori, ...S.interventi]) for (const m of x.materiali || []) if (m.nome) { const k = normNome(m.nome); const v = c.get(k) || { nome: m.nome.trim(), n: 0 }; v.n++; c.set(k, v); }
  for (const x of [...S.movimenti.flatMap(m => m.righe || []), ...S.magazzino]) if (x.nome && !c.has(normNome(x.nome))) c.set(normNome(x.nome), { nome: x.nome.trim(), n: 0 });
  return [...c.values()].sort((a, b) => b.n - a.n || a.nome.localeCompare(b.nome)).map(v => v.nome);
}
/** Prodotti posati in un lavoro (voci al pezzo del listino), per dividere il materiale tra i prodotti. */
function prodottiDi(l) {
  const voci = LIST().voci;
  const pr = (l.righe || []).filter(r => r.unita === 'pz' && n2(r.qta) > 0).map(r => ({ r, v: voci.find(x => x.id === r.voce) })).filter(x => x.v && !GRUPPI_NON_PEZZI.includes(x.v.gruppo))
    .map(({ r, v }) => ({ k: (r.descr || [v.nome, v.variante].filter(Boolean).join(' · ')).trim(), q: n2(r.qta) }));
  if (!pr.length && n2(l.pezzi) > 0) pr.push({ k: 'Serramenti (senza voci del listino)', q: n2(l.pezzi) });
  return pr;
}
/**
 * Quanto materiale serve per ogni prodotto, dai cantieri in cui hai segnato il materiale usato.
 * Se in un cantiere hai posato più prodotti, il materiale si divide in proporzione ai pezzi.
 */
function materialePerProdotto(lavori = S.lavori) {
  const P = new Map();
  for (const l of lavori) {
    const mats = (l.materiali || []).filter(m => m.nome && n2(m.qta) > 0); if (!mats.length) continue;
    const pr = prodottiDi(l); const tot = sum(pr, p => p.q); if (!tot) continue;
    const solo = new Set(pr.map(p => p.k)).size === 1;
    for (const p of pr) {
      const x = P.get(p.k) || { nome: p.k, pezzi: 0, cantieri: new Set(), puri: 0, mat: new Map() };
      x.pezzi += p.q; x.cantieri.add(l.id); if (solo) x.puri++;
      for (const m of mats) { const k = normNome(m.nome); const v = x.mat.get(k) || { nome: m.nome.trim(), q: 0 }; v.q += n2(m.qta) * p.q / tot; x.mat.set(k, v); }
      P.set(p.k, x);
    }
  }
  return [...P.values()].map(x => ({ ...x, n: x.cantieri.size, mat: [...x.mat.values()].map(m => ({ ...m, perPezzo: m.q / x.pezzi })).sort((a, b) => b.perPezzo - a.perPezzo) })).sort((a, b) => b.pezzi - a.pezzi);
}
/** Materiale stimato per le voci di una posa, dai consumi dei cantieri passati. */
function stimaMateriale(righe) {
  const tab = new Map(materialePerProdotto().map(p => [p.nome, p]));
  const out = new Map(); let coperti = 0, totali = 0;
  for (const p of prodottiDi({ righe })) {
    totali += p.q; const t = tab.get(p.k); if (!t) continue; coperti += p.q;
    for (const m of t.mat) { const k = normNome(m.nome); const v = out.get(k) || { nome: m.nome, q: 0 }; v.q += m.perPezzo * p.q; out.set(k, v); }
  }
  return { mat: [...out.values()].sort((a, b) => b.q - a.q), coperti, totali };
}
function aggiornaStimaMat(righe) {
  const box = $('#stimaMat'); if (!box) return;
  const st = stimaMateriale(righe);
  box.hidden = !st.mat.length;
  if (!st.mat.length) return;
  box.innerHTML = `<div class="row between"><span class="small"><b>Materiale che ti serve, circa</b>${st.coperti < st.totali ? ` <span class="muted">(stima per ${num(st.coperti, 0)} pezzi su ${num(st.totali, 0)})</span>` : ''}</span><button type="button" class="btn sm" data-act="usaStimaMat">Usa la stima</button></div>
    <div class="small muted">${st.mat.map(m => `${esc(m.nome)} <b class="num">${num(m.q, 1)}</b>${unitaMat(m.nome) ? ' ' + esc(unitaMat(m.nome)) : ''}`).join(' · ')}</div>`;
  box._stima = st.mat;
}
const LIST = () => (S.listino && Array.isArray(S.listino.voci) ? { ...LISTINO_BASE, ...S.listino } : LISTINO_BASE);
const AZ = () => ({ ...AZIENDA_BASE, ...(S.azienda || {}) });
/** Etichetta del totale di posa e interventi: per chi è forfettario il prezzo è già quello finale. */
const lblTotLav = () => ['fo', 'rc'].includes(String(AZ().ivaPredefinita)) ? 'Totale' : 'Totale (IVA esclusa)';
const IMG = {};
async function caricaImmagini() {
  for (const [k, f] of [['logo', 'icone/logo-cassero.jpg'], ['posaclima', 'icone/badge-posaclima.jpg'], ['dekra', 'icone/badge-dekra.jpg']]) {
    if (IMG[k]) continue;
    try { const r = await fetch(f); if (r.ok) IMG[k] = new Uint8Array(await r.arrayBuffer()); } catch {}
  }
}

/* ---------- render ---------- */
/** I preventivi già diventati posa o intervento escono dalla cartella Preventivi del rivenditore (il PDF resta nella scheda del cantiere). */
let prevTolti = '';
function togliPrevDalleCartelle() {
  if (!GESTORE() || store.st.mode === 'demo' || !store.st.lastSync || !navigator.onLine) return;
  const ids = [...new Set([...S.lavori, ...S.interventi].map(x => x.preventivoId).filter(Boolean))].sort(), chiave = ids.join(',');
  if (!ids.length || chiave === prevTolti) return; prevTolti = chiave;
  store.tabella('documenti_cliente').delete().eq('kind', 'preventivi').in('lavoro_id', ids)
    .then(({ error }) => { if (error) { console.warn(error); prevTolti = ''; } }, () => { prevTolti = ''; });
}
function render() {
  try { abbinaPrevPerRiferimento(); } catch (e) { console.warn(e); }
  try { fatturaPreventivati(); } catch (e) { console.warn(e); }
  try { interventiDaPreventivi(); } catch (e) { console.warn(e); }
  try { togliPrevDalleCartelle(); } catch (e) { console.warn(e); }
  TODAY = oggi();
  const st = store.st;
  const logged = st.auth === 'in' || st.auth === 'demo';
  const pieno = logged && (st.auth === 'demo' || GESTORE());
  $('#tabsNav').hidden = !pieno;
  $('#menuBtn').hidden = !pieno;
  document.body.dataset.ruolo = logged ? st.ruolo || '' : '';
  const nR = st.mode === 'demo' ? 0 : nRichieste();
  $('#tabs').innerHTML = TABS.map(([k, l, i]) => `<button class="tab" data-act="tab" data-arg="${k}" aria-current="${UI.tab === k}">${svg(i)}${l}${k === 'richieste' && nR ? `<span class="tabbadge">${nR}</span>` : ''}${k === 'pose' && prevDaProgrammare('posa').length ? `<span class="tabbadge">${prevDaProgrammare('posa').length}</span>` : ''}</button>`).join('');
  const pend = store.pending();
  $('#sync').innerHTML = logged && !pieno ? '' : st.mode === 'demo' ? '<span class="st off">Prova</span>'
    : !logged ? '' : !st.online ? `<span class="st off">Offline${pend ? ' · ' + pend + ' da inviare' : ''}</span>`
    : st.syncing || pend ? '<span class="st busy">Sincronizzo</span>' : '<span class="st">Sincronizzato</span>';
  $('#matlist').innerHTML = nomiMateriale().map(n => `<option value="${esc(n)}"></option>`).join('');
  { const rl = $('#riflist'); if (rl) rl.innerHTML = [...new Set([...S.lavori, ...S.interventi, ...S.preventivi].map(rifDi).filter(Boolean))].sort((a, b) => a.localeCompare(b)).map(c => `<option value="${esc(c)}"></option>`).join(''); }
  $('#clilist').innerHTML = [...new Set([...S.clienti.map(c => c.nome), ...[...S.lavori, ...S.interventi].map(x => x.cliente)].filter(Boolean))].sort((a, b) => a.localeCompare(b)).map(c => `<option value="${esc(c)}"></option>`).join('');

  if (st.auth === 'checking') { $('#main').innerHTML = '<div class="empty" style="margin-top:20px">Caricamento…</div>'; return; }
  if (st.auth === 'out' || st.auth === 'recovery') { $('#main').innerHTML = rAuth(); return; }

  if (st.accesso?.cambio_password) { $('#main').innerHTML = rCambioPw(); return; }
  if (st.ruolo === 'rivenditore' || st.ruolo === 'dipendente') avviaPushAuto();
  if (st.ruolo === 'rivenditore') { const t = tabRiv(); $('#main').innerHTML = bannerPushRiv() + rRivTabs() + (t === 'prev' ? rRivPreventivo() : t === 'listino' ? rRivListino() : t === 'doc' ? rRivDocumenti() : t === 'miei' ? rRivMieiDoc() : t === 'cant' ? rRivCantieri() : rRivenditore()) + (t === 'cal' ? '' : `<div class="row between small muted"><span>${esc(st.email)}</span><button class="linkbtn" data-act="logout" type="button">Esci</button></div>`); hydrateFiles($('#main')); hydrateFotoRich($('#main')); return; }
  if (st.ruolo === 'dipendente') { $('#main').innerHTML = rDipendente(); hydrateFiles($('#main')); return; }
  if (st.ruolo === 'nessuno' || st.ruolo === 'sospeso') { $('#main').innerHTML = rSenzaAccesso(); return; }
  if (!GESTORE()) { $('#main').innerHTML = '<div class="empty" style="margin-top:20px">Caricamento…</div>'; return; }
  setTimeout(() => ritiraFirmeLink().then(() => archiviaRapportiAccettati()).catch(() => {}), 1500);
  let h = '';
  if (st.mode === 'demo') h += `<div class="notice">Modalità prova: i dati restano solo su questo dispositivo. Dopo il collegamento al database si sincronizzano su tutti i tuoi dispositivi.</div>`;
  if (st.error) h += `<div class="notice">${esc(st.error)}</div>`;
  h += ({ oggi: rOggi, cal: rCal, int: rInt, pose: rPose, prev: rPrev, cli: rClienti, cantieri: rCantieri, moduli: rModuli, accessi: rAccessi, richieste: rRichieste, documenti: rDocumenti, rapportiriv: rRapportiRiv, cons: rCons, van: rVan, an: rAn, set: rSet, listino: rListino })[UI.tab]();
  $('#main').innerHTML = h;
  hydrateFiles($('#main')); hydrateFotoRich($('#main')); hydrateFileCant($('#main')); if (UI.tab === "set") caricaBackup();
  if (UI.tab === 'oggi') vaiAlCantiere();
  // il foglio del giorno aperto dal calendario si aggiorna dopo ogni azione
  const sh = $('#sheet'); if (sh && !sh.hidden && sh.dataset.giorno) { $('#sheetTitle').textContent = titoloGiorno(sh.dataset.giorno); $('#sheetBody').innerHTML = giornoHtml(sh.dataset.giorno); hydrateFiles($('#sheetBody')); }
}
async function hydrateFiles(root) {
  for (const img of root.querySelectorAll('img[data-file]')) {
    const u = await store.fileUrl(img.dataset.file);
    if (u) img.src = u; else img.replaceWith(Object.assign(document.createElement('span'), { textContent: '' }));
  }
}

/* ---------- accesso ---------- */
function rAuth() {
  if (UI.authView === 'richiesta' && store.st.auth !== 'recovery') return rRichiesta();
  const v = store.st.auth === 'recovery' ? 'newpw' : UI.authView;
  const title = { login: 'Accedi', signup: 'Crea il tuo account', reset: 'Recupera la password', newpw: 'Scegli una nuova password' }[v];
  return `<div class="auth">
    <div class="authlogo"><img src="icone/logo-scritta.png?v=2" alt="Cassero Installazioni"></div>
    <h2>${title}</h2>
    <form class="panel" id="authForm" data-view="${v}">
      ${v !== 'newpw' ? `<label class="f"><span>Email</span><input id="a_email" name="email" type="email" autocomplete="email" required inputmode="email"></label>` : ''}
      ${v !== 'reset' ? `<label class="f"><span>Password</span><input id="a_pw" name="password" type="password" autocomplete="${v === 'login' ? 'current-password' : 'new-password'}" minlength="8" required></label>` : ''}
      ${UI.authErr ? `<div class="err">${esc(UI.authErr)}</div>` : ''}
      ${UI.authMsg ? `<div class="notice">${esc(UI.authMsg)}</div>` : ''}
      <button class="btn primary" type="submit" id="authBtn">${{ login: 'Accedi', signup: 'Crea account', reset: 'Mandami il link', newpw: 'Salva password' }[v]}</button>
    </form>
    <div class="row between small">
      ${v === 'login' ? `<button class="linkbtn" data-act="authView" data-arg="richiesta" type="button">Non hai un accesso? Richiedilo</button><button class="linkbtn" data-act="authView" data-arg="reset" type="button">Password dimenticata</button>` : ''}
      ${v === 'signup' || v === 'reset' ? `<button class="linkbtn" data-act="authView" data-arg="login" type="button">Ho già un account: accedi</button>` : ''}
    </div>
    <p class="small muted">Si entra solo con l'accesso dato dal titolare. Dopo il primo accesso resti collegato su questo dispositivo.</p>
  </div>`;
}
document.addEventListener('submit', async e => {
  if (e.target.id !== 'authForm') return;
  e.preventDefault();
  const fd = new FormData(e.target), v = e.target.dataset.view;
  const email = (fd.get('email') || '').trim(), pw = fd.get('password') || '';
  UI.authErr = ''; UI.authMsg = '';
  if (v !== 'newpw' && !/^\S+@\S+\.\S+$/.test(email)) { UI.authErr = 'Scrivi un indirizzo email valido.'; return render(); }
  if (v !== 'reset' && pw.length < 8) { UI.authErr = 'La password deve avere almeno 8 caratteri.'; return render(); }
  const b = $('#authBtn'); b.disabled = true; b.textContent = 'Attendi…';
  try {
    if (v === 'login') await store.login(email, pw);
    if (v === 'signup') { const conf = await store.signup(email, pw); if (conf) { UI.authView = 'login'; UI.authMsg = 'Ti ho mandato un\'email: apri il link per confermare l\'account, poi accedi qui.'; } }
    if (v === 'reset') { await store.resetPassword(email); UI.authMsg = 'Se l\'email è registrata, ti arriva un link per scegliere una nuova password.'; }
    if (v === 'newpw') { await store.setPassword(pw); toast('Password aggiornata'); }
  } catch (err) { UI.authErr = err.message || 'Qualcosa non ha funzionato, riprova.'; }
  render();
});

/* ---------- schede ---------- */
/* ---------- impegni: ferie, fiere, corsi ---------- */
const TIPI_EV = [['ferie', 'Ferie'], ['fiera', 'Fiera'], ['corso', 'Corso'], ['altro', 'Altro impegno']];
const tipoEv = k => (TIPI_EV.find(t => t[0] === k) || TIPI_EV[3])[1];
const inEv = (e, k) => k >= e.data && k <= (e.dataFine || e.data);
const evDel = k => S.eventi.filter(e => inEv(e, k));
function eventoCard(e) {
  const piu = e.dataFine && e.dataFine > e.data;
  const n = piu ? Math.round((pd(e.dataFine) - pd(e.data)) / 864e5) + 1 : 1;
  return `<div class="card evcard ev-${esc(e.tipo)}" role="button" tabindex="0" data-act="editEv" data-id="${e.id}">
    <div class="row between"><span class="t">${esc(e.titolo || tipoEv(e.tipo))}</span><span class="chip evchip ev-${esc(e.tipo)}">${tipoEv(e.tipo)}</span></div>
    <div class="small muted">${piu ? `dal ${fmtD(e.data, { day: 'numeric', month: 'short' })} al ${fmtD(e.dataFine, { day: 'numeric', month: 'short' })} · ${n} giorni` : fmtD(e.data, { weekday: 'long', day: 'numeric', month: 'long' })}${e.orario ? ' · ' + esc(e.orario) : ''}${e.luogo ? ' · ' + esc(e.luogo) : ''}${n2(e.costo) ? ' · ' + eur(e.costo) : ''}</div>
    ${e.note ? `<div class="small">${esc(e.note)}</div>` : ''}
  </div>`;
}
function sheetEvento(e, giorno) {
  const isNew = !e; e = e || { tipo: 'ferie', data: giorno || UI.day };
  openSheet(isNew ? 'Nuovo impegno' : (e.titolo || tipoEv(e.tipo)), `
    <div class="seg evseg" role="group" aria-label="Tipo">${TIPI_EV.map(([k, l]) => `<button type="button" data-act="evTipo" data-arg="${k}" aria-pressed="${e.tipo === k}">${l}</button>`).join('')}</div>
    <input type="hidden" id="f_etipo" name="etipo" value="${esc(e.tipo)}">
    ${F('Descrizione', inp('etitolo', e.titolo, 'text', 'placeholder="Es. Ferie estive, Fiera MADE Expo, Corso PosaClima"'))}
    <div class="g2">${F('Dal giorno', inp('edata', e.data, 'date', 'required'))}${F('Al giorno', inp('edataFine', e.dataFine, 'date'))}</div>
    <div class="g2">${F('Luogo', inp('eluogo', e.luogo))}${F('Orario', inp('eorario', e.orario, 'text', 'placeholder="Es. 9:00–17:00"'))}</div>
    <div class="g2">${F('Costo €', inp('ecosto', e.costo, 'number', 'placeholder="Iscrizione, ingresso…"'))}<span></span></div>
    ${F('Note', `<textarea id="f_enote" name="enote">${esc(e.note || '')}</textarea>`)}`,
  async fd => {
    const da = fd.get('edata'), a = fd.get('edataFine');
    if (a && a < da) throw Object.assign(new Error('date'), { userMsg: 'La data di fine è prima di quella di inizio' });
    const d = { ...stripId(e), tipo: fd.get('etipo'), titolo: fd.get('etitolo').trim(), data: da, dataFine: a && a > da ? a : '', luogo: fd.get('eluogo').trim(), orario: fd.get('eorario').trim(), costo: n2(fd.get('ecosto')), note: fd.get('enote').trim() };
    store.put('eventi', isNew ? null : e.id, d);
    UI.day = da; UI.month = da.slice(0, 7);
    toast(`${tipoEv(d.tipo)} salvat${d.tipo === 'ferie' ? 'e' : d.tipo === 'altro' ? 'o' : 'a'}`);
  }, { del: isNew ? null : async () => { store.drop('eventi', e.id); toast('Impegno eliminato'); } });
}
const cliDi = x => (x.clienteId && S.clienti.find(c => c.id === x.clienteId)) || trovaCliente(x.cliente);
const chipCli = x => { const c = cliDi(x); return c && c.tipo && c.tipo !== 'finale' ? ` <span class="chip ${c.tipo === 'rivenditore' ? 'in' : 'warn'} small">${tipoCliente(c.tipo)}</span>` : ''; };
const linkCli = x => { const c = cliDi(x); return c ? `<button type="button" class="linkbtn" data-act="editCli" data-id="${c.id}">Scheda cliente</button>` : ''; };
function lavoroCard(l, giorno = UI.day) {
  const a = ammOf(l.amm);
  const mats = (l.materiali || []).filter(m => m.nome);
  const cart = S.cartelle.find(c => c.id === l.cartellaId);
  const nAll = (l.allegati || []).length;
  return `<div class="card ${l.urgenzaApplicata ? 'urg-alta' : ''}" role="button" tabindex="0" data-act="editLav" data-id="${l.id}">
    <div class="row between"><span class="t">${esc(l.cliente || 'Cliente')}${l.forse ? ' <small class="chip forse">Forse</small>' : ''}${l.sede ? ` <small class="sedechip">${esc(l.sede)}</small>` : ''}${chipCli(l)}${rifDi(l) ? `<small class="rif">Rif. ${esc(rifDi(l))}</small>` : ''}</span><span class="price">${n2(l.importo) ? eur(l.importo) : ''}</span></div>
    ${l.dataFine && l.dataFine > l.data ? `<div class="small"><span class="chip in">${(() => { const g = giorniPosa(l); const i = g.indexOf(UI.day); return (i >= 0 ? `Giorno ${i + 1} di ${g.length}` : `${g.length} giorni`); })()}</span> dal ${fmtD(l.data, { day: 'numeric', month: 'short' })} al ${fmtD(l.dataFine, { day: 'numeric', month: 'short' })}</div>` : ''}
    ${badgeOrario(l, giorno)}${posaFatta(l, UI.day) ? '<div class="small"><span class="chip ok">Fatta</span></div>' : ''}${GESTORE() ? diarioDel(l, giorno).map(e => `<div class="small diariomini">${svg('lock', 'i')} ${esc(e.testo.length > 90 ? e.testo.slice(0, 90) + '…' : e.testo)}</div>`).join('') : ''}
    ${l.indirizzo ? `<div class="addr">${esc(l.indirizzo)}</div>` : ''}
    ${l.installato ? `<div>${esc(l.installato)}</div>` : ''}
    ${rigaNoteSospesi(l, 'lavori')}
    <div class="meta">${n2(l.pezzi) ? `<span><b class="num">${num(l.pezzi, 0)}</b> pezzi</span>` : ''}${n2(l.ore) ? `<span><b class="num">${num(l.ore)}</b> ore</span>` : ''}${l.urgenzaApplicata ? '<span class="chip warn">Urgente</span>' : ''}<span class="chip ${a[2]}">${a[1]}</span>${l.esempio ? '<span class="chip ex">esempio</span>' : ''}</div>
    ${mats.length ? `<div class="mats">${mats.map(m => `<span class="chip">${esc(m.nome)} · ${num(m.qta)}</span>`).join('')}</div>` : ''}
    ${l.indirizzo || cart || isUrl(l.cartellaUrl) || nAll || cliDi(l) ? `<div class="links">
      ${linkCli(l)}
      ${l.indirizzo ? `<a href="https://maps.apple.com/?q=${encodeURIComponent(l.indirizzo)}" target="_blank" rel="noopener">Mappa</a>` : ''}
      ${cart && isUrl(cart.url) ? `<a href="${esc(cart.url)}" target="_blank" rel="noopener">Cartella ${esc(cart.nome)}</a>` : ''}
      ${isUrl(l.cartellaUrl) ? `<a href="${esc(l.cartellaUrl)}" target="_blank" rel="noopener">Cartella cantiere</a>` : ''}
      ${nAll ? `<span class="small muted">${svg('clip', 'i')} ${nAll} ${nAll === 1 ? 'allegato' : 'allegati'}</span>` : ''}</div>` : ''}
    ${dettaglioPrev(l)}
    <div class="row fattorow">${bottoneForse('lavori', l)}${bottoneFatto('lavori', l)}</div>
  </div>`;
}
/* ---------- orari ---------- */
const badgeOrario = (x, g) => { const t = testoOrario(x, g); if (!t) return ''; const o = orarioDi(x, g), tg = x.tuttoGiorno && !(g && x.orariGiorni?.[g]); return `<div class="orariob">${svg('clock', 'i')} <b>${tg ? 'Tutto il giorno' : esc(t)}</b>${tg ? ` <span class="muted">${o[0]}–${o[1]}</span>` : ''}${!tg && g && x.orariGiorni?.[g] ? ' <span class="muted">orario di questo giorno</span>' : ''}</div>`; };
function campoOrario(x, kind) {
  const tg = x.tuttoGiorno ?? (kind === 'lav' && !x.oraInizio);
  const ini = x.oraInizio && !x.tuttoGiorno ? x.oraInizio : kind === 'lav' ? TUTTO_GIORNO[0] : '';
  const fin = x.oraFine && !x.tuttoGiorno ? x.oraFine : kind === 'lav' ? TUTTO_GIORNO[1] : '';
  return `<div class="fieldset orario"><span class="fs-t">Orario</span>
    ${tog('tuttoGiorno', 'Tutto il giorno', tg, `dalle ${TUTTO_GIORNO[0]} alle ${TUTTO_GIORNO[1]}: la giornata è impegnata`)}
    <div class="g2" id="orariBox" ${tg ? 'hidden' : ''}>${F('Dalle', inp('oraInizio', ini, 'time'))}${F('Alle', inp('oraFine', fin, 'time'))}</div>
    ${kind === 'lav' ? `<div id="ogWrap" hidden>${tog('orariDiversi', 'Orario diverso in alcuni giorni', !!Object.keys(x.orariGiorni || {}).length, 'per esempio martedì finisci alle 15 e ci metti un altro lavoro')}<div class="stack" id="ogBox" ${Object.keys(x.orariGiorni || {}).length ? '' : 'hidden'}></div></div>` : ''}
  </div>`;
}
/** Righe «giorno per giorno» del cantiere di più giorni: tengono quello che hai già scritto quando cambi le date. */
let OG_PRIMA = {};
function disegnaOrariGiorni() {
  const wrap = $('#ogWrap'), box = $('#ogBox'); if (!wrap || !box) return;
  const da = $('#f_data')?.value, a = $('#f_dataFine')?.value;
  const giorni = da && a && a > da ? giorniPosa({ data: da, dataFine: a, soloFeriali: $('#f_soloFeriali') ? $('#f_soloFeriali').checked : true }) : [];
  wrap.hidden = giorni.length < 2;
  const tg = $('#f_tuttoGiorno')?.checked, base = [tg ? TUTTO_GIORNO[0] : $('#f_oraInizio')?.value || TUTTO_GIORNO[0], tg ? TUTTO_GIORNO[1] : $('#f_oraFine')?.value || TUTTO_GIORNO[1]];
  // una riga già toccata resta com'è; una mai cambiata segue l'orario normale
  const ora = k => { const i = box.querySelector(`[name="og_i_${k}"]`), f = box.querySelector(`[name="og_f_${k}"]`); return i && (i.value !== i.dataset.b || f.value !== f.dataset.b) ? [i.value, f.value] : !i && OG_PRIMA[k] ? [OG_PRIMA[k].oraInizio, OG_PRIMA[k].oraFine || ''] : base; };
  box.innerHTML = giorni.map(k => { const [i, f] = ora(k); return `<div class="ogrow"><span class="small"><b>${esc(fmtD(k, { weekday: 'short', day: 'numeric', month: 'short' }))}</b></span><input type="time" name="og_i_${k}" value="${esc(i)}" data-b="${esc(base[0])}" aria-label="Dalle, ${esc(fmtD(k, { weekday: 'long', day: 'numeric' }))}"><span class="muted">–</span><input type="time" name="og_f_${k}" value="${esc(f)}" data-b="${esc(base[1])}" aria-label="Alle, ${esc(fmtD(k, { weekday: 'long', day: 'numeric' }))}"></div>`; }).join('');
}
/** Legge gli orari giorno per giorno: tiene solo i giorni diversi dall'orario normale. */
function leggiOrariGiorni(fd, d) {
  if (!fd.get('orariDiversi')) return {};
  const base = orarioDi(d) || TUTTO_GIORNO, og = {};
  for (const g of giorniPosa(d)) {
    const a = String(fd.get(`og_i_${g}`) || ''), b = String(fd.get(`og_f_${g}`) || '');
    if (!a) continue;
    if (b && b <= a) throw Object.assign(new Error('orario'), { userMsg: `${fmtD(g, { weekday: 'long', day: 'numeric' })}: l'ora di fine deve essere dopo quella di inizio` });
    if (a !== base[0] || (b || '') !== (base[1] || '')) og[g] = { oraInizio: a, oraFine: b };
  }
  return og;
}
function leggiOrario(fd) {
  if (fd.get('tuttoGiorno')) return { tuttoGiorno: true, oraInizio: TUTTO_GIORNO[0], oraFine: TUTTO_GIORNO[1] };
  const a = String(fd.get('oraInizio') || ''), b = String(fd.get('oraFine') || '');
  if (a && b && b <= a) throw Object.assign(new Error('orario'), { userMsg: 'L\'ora di fine deve essere dopo quella di inizio' });
  return { tuttoGiorno: false, oraInizio: a, oraFine: a ? b : '' };
}
/** Altri lavori nello stesso giorno con orari che si accavallano (per avvisare). */
function sovrapposti(kind, id, giorni, d) {
  const fine = (x, g) => { const p = orarioDi(x, g); return p && (p[1] || `${String(Math.min(+p[0].slice(0, 2) + 2, 23)).padStart(2, '0')}${p[0].slice(2)}`); };
  for (const g of giorni) {
    const o = orarioDi(d, g); if (!o) continue;
    const mio = [o[0], fine(d, g)];
    const altri = [...S.lavori.filter(x => !(kind === 'lavori' && x.id === id) && inPosa(x, g)), ...S.interventi.filter(x => !(kind === 'interventi' && x.id === id) && x.dataProg === g && x.stato !== 'annullato')];
    const c = altri.find(x => { const p = orarioDi(x, g); return p && p[0] < mio[1] && fine(x, g) > mio[0]; });
    if (c) return `${c.cliente || 'un altro lavoro'} (${giorni.length > 1 ? fmtD(g, { weekday: 'short', day: 'numeric' }) + ' ' : ''}${testoOrario(c, g)})`;
  }
  return '';
}
/** Riferimento del lavoro (es. il cliente finale del rivenditore). */
const rifDi = x => String(x?.riferimento ?? x?.clienteFinale ?? '').trim();
/* liste lunghe: ne disegno 40 alla volta, con «Mostra altri» (le pagine con centinaia di schede rallentavano) */
const PASSO = 40;
const quanti = k => (UI.mostra ||= {})[k] || PASSO;
const altri = (k, tot) => tot > quanti(k) ? `<button class="btn ghost mostraaltri" data-act="mostraAltri" data-arg="${esc(k)}" type="button">Mostra altri ${Math.min(PASSO, tot - quanti(k))} <span class="muted">(ne restano ${tot - quanti(k)})</span></button>` : '';
/** 2026-11-19 → 19/11/2026 */
const dIt = s => String(s || '').split('-').reverse().join('/');
/** Nome dei PDF: «Consuntivo - Fam. Rossi», oppure «Fam. Rossi - Consuntivo» (Impostazioni › Dati azienda).
    Il riferimento è quello del cantiere; se manca, il nome del cliente. */
function nomeDoc(tipo, rif, cliente) {
  const r = String(rif || '').trim() || String(cliente || '').trim(), t = String(tipo || 'Documento').trim();
  return (AZ().nomePdf === 'rif' ? [r, t] : [t, r]).filter(Boolean).join(' - ').replace(/[\/\\:*?"<>|]+/g, '-').replace(/\s+/g, ' ').trim();
}
/* ---------- preventivo collegato, visibile dal calendario ---------- */
function vociPrevHtml(p) {
  const L = LIST(), t = totali(p, L), um = r => r.unita === 'ora' ? 'ore' : r.unita === 'km' ? 'km' : r.unita === 'pz' ? 'pz' : '';
  return `<div class="pvoci">${t.righe.map(r => `<div class="pv"><span>${r.voce === 'sconto' || r.voce === 'arrot' || !um(r) ? '' : `<b class="num">${num(r.qta, 2)}</b> ${um(r)} · `}${esc(r.descr || '')}${r.blindato ? ' (blindato)' : ''}${r.luce ? ' (in luce)' : ''}${r.minimi ? ' (sotto il minimo)' : ''}${r.nota ? `<div class="small muted prewrap">${esc(r.nota)}</div>` : ''}</span><span class="num">${r.prezzo === '' ? 'da concordare' : eur(totaleRiga(r, L))}</span></div>`).join('') || '<div class="small muted">Nessuna voce.</div>'}
    ${t.urgenzaPct ? `<div class="pv"><span>Urgenza ${num(t.urgenzaPct)}%</span><span class="num">${eur(t.urgenza)}</span></div>` : ''}
    <div class="pv tot"><span>${t.ivaPct > 0 ? 'Totale IVA compresa' : 'Totale'}</span><span class="num">${eur(t.ivaPct > 0 ? t.totale : t.imponibile)}</span></div></div>`;
}
function dettaglioPrev(x) {
  const p = x.preventivoId && S.preventivi.find(q => q.id === x.preventivoId); if (!p) return '';
  const t = totPrev(p), st = statoPrev(p.stato);
  return `<details class="prevdet" ${UI.prevAperti?.has(p.id) ? 'open' : ''} data-pid="${p.id}"><summary data-act="noop">${svg('prev', 'i')} <span>Preventivo <b>N. ${esc(p.numero || '')}</b> · ${eur(t.ivaPct > 0 ? t.totale : t.imponibile)}</span><span class="chip ${p.firmato ? 'ok' : st[2]}">${p.firmato ? 'firmato' : st[1]}</span></summary>
    ${p.oggetto ? `<div class="small prewrap">${esc(p.oggetto)}</div>` : ''}${p.cantiere ? `<div class="small muted">Cantiere: ${esc(p.cantiere)}</div>` : ''}
    ${vociPrevHtml(p)}
    ${p.note ? `<div class="small muted prewrap">${esc(p.note)}</div>` : ''}
    <div class="row"><button type="button" class="btn sm dark" data-act="prevPdfDir" data-id="${p.id}">PDF</button>${p.firmato ? `<button type="button" class="btn sm" data-act="openPath" data-arg="${esc(p.firmato.path)}">Firmato</button>` : ''}<button type="button" class="btn sm" data-act="apriPrevLav" data-id="${p.id}">Apri il preventivo</button></div></details>`;
}
document.addEventListener('toggle', e => { const d = e.target; if (!d.classList?.contains('prevdet')) return; UI.prevAperti ||= new Set(); if (d.open) UI.prevAperti.add(d.dataset.pid); else UI.prevAperti.delete(d.dataset.pid); }, true);
/* ---------- lavori della giornata: fatti e nascosti ---------- */
const FILTRI_GIORNO = [['dafare', 'Da fare'], ['tutti', 'Tutto'], ['pose', 'Pose'], ['int', 'Interventi']];
UI.dayFiltro = (() => { try { return localStorage.getItem('ddp:dayFiltro') || 'dafare'; } catch { return 'dafare'; } })();
const posaFatta = (l, k) => (l.giorniFatti || []).includes(k);
const intChiuso = i => ['completato', 'annullato'].includes(i.stato);
/** Giorni in cui sono già passato per un intervento non finito (riprogrammato). */
const visiteDi = i => (Array.isArray(i.visite) ? i.visite : []).filter(v => v && v.data);
const intNelGiorno = (i, k) => (i.dataProg || '') === k || visiteDi(i).some(v => v.data === k);
const visitaDel = (i, k) => (i.dataProg || '') !== k && visiteDi(i).find(v => v.data === k);
function elencoGiorno(dl, di, de) {
  const f = UI.dayFiltro || 'dafare', k = UI.day;
  const vediL = f === 'int' ? [] : f === 'dafare' ? dl.filter(l => !posaFatta(l, k)) : dl;
  const chiusoQui = i => intChiuso(i) || !!visitaDel(i, k);
  const vediI = f === 'pose' ? [] : f === 'dafare' ? di.filter(i => !chiusoQui(i)) : di;
  const nasc = f === 'dafare' ? dl.filter(l => posaFatta(l, k)).length + di.filter(chiusoQui).length : 0;
  const tot = dl.length + di.length;
  const filtri = tot ? `<div class="chips dayfiltri">${FILTRI_GIORNO.map(([v, l]) => { const n = v === 'dafare' ? dl.filter(x => !posaFatta(x, k)).length + di.filter(x => !chiusoQui(x)).length : v === 'tutti' ? tot : v === 'pose' ? dl.length : di.length; return `<button type="button" class="chipf" data-act="dayFiltro" data-arg="${v}" aria-pressed="${f === v}">${l} <span class="num">${n}</span></button>`; }).join('')}</div>` : '';
  const carte = [...vediL.map(x => [x, l => lavoroCard(l, k)]), ...vediI.map(x => [x, i => intCard(i, k)])].sort(([a], [b]) => ((orarioDi(a, k) || ['99'])[0]).localeCompare((orarioDi(b, k) || ['99'])[0])).map(([x, fn]) => fn(x)).join('');
  return `${filtri}${(f === 'tutti' || f === 'dafare') ? de.map(eventoCard).join('') : ''}${carte}
    ${!tot && !de.length ? `<div class="empty small">Nessun lavoro segnato in questo giorno.</div>` : ''}
    ${tot && !vediL.length && !vediI.length && f === 'dafare' ? `<div class="empty small">Tutto fatto per oggi 👍</div>` : ''}
    ${nasc ? `<button type="button" class="linkbtn small" data-act="dayFiltro" data-arg="tutti">${nasc} ${nasc === 1 ? 'lavoro completato o annullato nascosto' : 'lavori completati o annullati nascosti'}: mostra</button>` : ''}`;
}
/** Data in forse segnata da te: un segnaposto in calendario, con o senza rivenditore. Al rivenditore non arriva nessuna notifica. */
function sheetForse(k) {
  const riv = [...S.clienti].filter(c => c.tipo === 'rivenditore').sort((a, b) => String(a.nome).localeCompare(String(b.nome), 'it'));
  openSheet('Data in forse', `
    <div class="small muted">Tieni il giorno in forse. Se scegli un rivenditore lo vede nel suo calendario come «forse», <b>senza nessuna notifica</b>, e lo può confermare o annullare da solo. Gli altri rivenditori lo vedono «forse occupato».</div>
    <div class="g2">${F('Dal', inp('fo_da', k, 'date', 'required'))}${F('Al (se più giorni)', inp('fo_a', '', 'date'))}</div>
    ${F('Per', `<select name="fo_cli" id="f_fo_cli"><option value="">Nessun rivenditore (lo vedi solo tu)</option>${riv.map(c => `<option value="${esc(c.id)}">${esc(c.nome)}</option>`).join('')}</select>`)}
    <div id="fo_sede"></div>
    ${F('Cosa', sel('fo_tipo', [['lavori', 'Posa'], ['interventi', 'Intervento']], 'lavori'))}
    ${F('Nota (la vede anche il rivenditore)', inp('fo_nota', '', 'text', 'maxlength="120" placeholder="Es. forse cantiere Rossi, 4 finestre"'))}`,
  async fd => {
    const da = String(fd.get('fo_da') || ''), a = String(fd.get('fo_a') || ''), cid = String(fd.get('fo_cli') || ''), tipo = fd.get('fo_tipo') === 'interventi' ? 'interventi' : 'lavori';
    if (!da) throw Object.assign(new Error('vuoto'), { userMsg: 'Scegli il giorno' });
    if (a && a < da) throw Object.assign(new Error('date'), { userMsg: 'Il giorno di fine viene prima dell\'inizio' });
    const c = S.clienti.find(x => x.id === cid), nota = String(fd.get('fo_nota') || '').trim(), sede = String(fd.get('sede') || '').trim();
    const base = { cliente: c?.nome || '', clienteId: c?.id || '', riferimento: nota, forse: true, dataForse: true, ...(sede ? { sede } : {}) };
    const d = tipo === 'lavori' ? { ...base, data: da, dataFine: a > da ? a : '', soloFeriali: true, calcolo: 'pezzo', righe: [] }
      : { ...base, data: TODAY, dataProg: da, stato: 'programmato', urgenza: 'normale', descrizione: nota };
    store.put(tipo, null, d);
    toast(c ? `Segnata in forse per ${c.nome}: non gli arriva nessuna notifica` : 'Data segnata in forse');
    render();
  }, { saveLabel: 'Segna in forse' });
  const disegnaSede = () => { const c = S.clienti.find(x => x.id === $('#f_fo_cli').value); $('#fo_sede').innerHTML = c ? campoSede({}, c.nome, c.id) : ''; };
  $('#f_fo_cli')?.addEventListener('change', disegnaSede);
}
const bottoneForse = (kind, x) => x.forse ? `<button type="button" class="btn sm" data-act="confermaData" data-arg="${kind}" data-id="${esc(x.id)}">${svg('check', 'i')} Data confermata</button>` : '';
const bottoneFatto = (kind, x) => {
  if (kind === 'lavori') { const f = posaFatta(x, UI.day); return `<button type="button" class="btn sm ${f ? '' : 'ok'}" data-act="${f ? 'posaRiapri' : 'posaFatta'}" data-id="${x.id}">${f ? 'Riapri' : '✓ Segna fatta'}</button>`; }
  if (x.stato === 'annullato') return '';
  return `<button type="button" class="btn sm ${x.stato === 'completato' ? '' : 'ok'}" data-act="${x.stato === 'completato' ? 'intRiapri' : 'intFatto'}" data-id="${x.id}">${x.stato === 'completato' ? 'Riapri' : '✓ Segna completato'}</button>`;
};
/* ---------- note e cose da completare (pose e interventi) ---------- */
const sospesiAperti = x => (x.sospesi || []).filter(r => r.t && !r.fatto);
const rigaSospeso = (r = {}) => `<div class="sosprow"><input type="checkbox" class="sospF" aria-label="Fatto" ${r.fatto ? 'checked' : ''}><input type="text" class="sospT" value="${esc(r.t || '')}" placeholder="Es. manca la maniglia della portafinestra"><button type="button" class="iconbtn" data-act="sospDel" aria-label="Togli">✕</button></div>`;
function boxNoteSospesi(x) {
  const L = x.sospesi || [];
  return `<div class="fieldset stack"><span class="fs-t">Note e cose da completare</span>
    ${F('Note', `<textarea id="f_note" name="note" rows="3" placeholder="Annotazioni sul lavoro, accordi con il cliente, cose da ricordare">${esc(x.note || '')}</textarea>`)}
    ${F('Note a piè di pagina (rapporto e consuntivo)', `<textarea id="f_notaPiede" name="notaPiede" rows="2" placeholder="Per il cliente: escono in fondo al PDF. Es. non lavare i vetri prima di 48 ore">${esc(x.notaPiede || '')}</textarea>`)}
    <div class="small"><b>Da completare</b> <span class="muted">· spunta quando l'hai fatto</span></div>
    <div id="sospRows" class="stack">${L.map(rigaSospeso).join('')}</div>
    <button type="button" class="btn sm" data-act="sospAdd">${svg('plus', 'i')} Aggiungi cosa da completare</button>
    <div class="small muted">${x.sospInt && S.interventi.some(i => i.id === x.sospInt && !['completato', 'annullato'].includes(i.stato)) ? 'C\'è già l\'intervento da programmare per completarle (in Interventi): si aggiorna da solo.' : 'Quando scrivi una cosa da completare creo da solo l\'intervento da programmare, e il rivenditore lo vede.'}</div>
  </div>`;
}
/* Telefoni del cliente: due numeri, ognuno con «di chi è» (marito, moglie, proprietario…) */
const CHI_TEL = ['Marito', 'Moglie', 'Proprietario', 'Proprietaria', 'Inquilino', 'Inquilina', 'Figlio', 'Figlia', 'Portineria', 'Amministratore', 'Ufficio', 'Referente'];
const telefoni = x => [[x?.telefono, x?.telefonoChi], [x?.telefono2, x?.telefono2Chi]].map(([n, c]) => ({ n: String(n || '').trim(), chi: String(c || '').trim() })).filter(t => t.n);
const telTesto = x => telefoni(x).map(t => t.n + (t.chi ? ` (${t.chi})` : '')).join(' · ');
const telLinks = (x, pre = '') => telefoni(x).map(t => `<a href="tel:${esc(t.n.replace(/\s+/g, ''))}">${esc(pre)}${t.chi ? esc(t.chi) + ' ' : ''}${esc(t.n)}</a>`).join(' ');
function campiTel(x, pref = '', etichetta = 'Telefono del cliente') {
  return `<div class="g2">${F(etichetta, inp(pref + 'telefono', x?.telefono || '', 'tel', 'placeholder="Facoltativo"'))}${F('Di chi è', inp(pref + 'telefonoChi', x?.telefonoChi || '', 'text', 'list="chiTel" placeholder="Es. moglie"'))}</div>
    <div class="g2">${F('Secondo telefono', inp(pref + 'telefono2', x?.telefono2 || '', 'tel', 'placeholder="Facoltativo"'))}${F('Di chi è', inp(pref + 'telefono2Chi', x?.telefono2Chi || '', 'text', 'list="chiTel" placeholder="Es. proprietario"'))}</div>
    <datalist id="chiTel">${CHI_TEL.map(c => `<option value="${c}">`).join('')}</datalist>`;
}
const leggiTel = (fd, pref = '') => Object.fromEntries(['telefono', 'telefonoChi', 'telefono2', 'telefono2Chi'].map(k => [k, String(fd.get(pref + k) || '').trim()]));
/** Cose da completare ancora aperte → un intervento «da programmare» collegato, creato e tenuto aggiornato da solo. */
function intDaSospesiAuto(kind, id) {
  const src = S[kind]?.find(x => x.id === id); if (!src || src.esempio) return;
  const ap = sospesiAperti(src), cur = src.sospInt && S.interventi.find(i => i.id === src.sospInt);
  const aperto = cur && !['completato', 'annullato'].includes(cur.stato);
  const descr = `Da completare${kind === 'lavori' ? ` (posa del ${fmtD(src.data, { day: 'numeric', month: 'short' })})` : ''}:\n${ap.map(r => '- ' + r.t).join('\n')}`;
  const daSospesiDi = { kind, id, voci: ap.map(r => r.t) };
  if (!ap.length) {
    // tolte tutte le cose da completare: se l'intervento l'avevo creato io e non ha ancora una data, lo tolgo
    if (aperto && cur.autoSosp && !cur.dataProg && cur.descrizione === cur.descrAuto) { store.drop('interventi', cur.id); store.put(kind, id, { ...stripId(src), sospInt: '' }); }
    return;
  }
  if (aperto) {
    if (cur.autoSosp && cur.descrizione === cur.descrAuto && cur.descrizione !== descr) store.put('interventi', cur.id, { ...stripId(cur), descrizione: descr, descrAuto: descr, daSospesiDi });
    return;
  }
  const nid = store.put('interventi', null, { cliente: src.cliente || '', clienteId: src.clienteId || '', telefono: src.telefono || '', indirizzo: src.indirizzo || '',
    riferimento: rifDi(src), cantiereId: kind === 'lavori' ? src.id : (src.cantiereId || ''), ...(src.sede ? { sede: src.sede } : {}), ...(src.clienteFinale ? { clienteFinale: src.clienteFinale } : {}),
    descrizione: descr, descrAuto: descr, autoSosp: true, daSospesiDi, urgenza: 'normale', stato: 'aperto', data: TODAY, dataProg: '', amm: 'da_cons', note: '', sospesi: [], righe: [], materiali: [], allegati: [] });
  store.put(kind, id, { ...stripId(S[kind].find(x => x.id === id)), sospInt: nid });
  setTimeout(() => toast('Creato l\'intervento da programmare per completare: lo trovi in Interventi'), 50);
}
const leggiSospesi = () => [...document.querySelectorAll('#sospRows .sosprow')].map(r => ({ t: r.querySelector('.sospT').value.trim(), fatto: r.querySelector('.sospF').checked })).filter(r => r.t);
/** Riga sulle schede: note e cose ancora da completare. */
function rigaNoteSospesi(x, kind) {
  const ap = sospesiAperti(x);
  const intAperto = x.sospInt && S.interventi.some(i => i.id === x.sospInt && !['completato', 'annullato'].includes(i.stato));
  return `${x.note ? `<div class="small muted prewrap">${esc(x.note)}</div>` : ''}${ap.length ? `<div class="sospcard"><b>Da completare (${ap.length})</b><ul>${ap.map(r => `<li>${esc(r.t)}</li>`).join('')}</ul>${intAperto ? `<span class="small muted">Intervento per completare già creato</span>` : kind ? `<button type="button" class="btn sm" data-act="intDaSospesi" data-arg="${kind}" data-id="${esc(x.id)}">${svg('plus', 'i')} Crea intervento per completare</button>` : ''}</div>` : ''}`;
}
function intCard(i, giorno = '') {
  const st = STATI.find(s => s[0] === (i.stato || 'aperto')) || STATI[0];
  const vis = giorno && visitaDel(i, giorno), V = visiteDi(i);
  const puoRiprog = i.dataProg && !intChiuso(i) && i.dataProg <= TODAY;
  const u = URG.find(x => x[0] === (i.urgenza || 'normale')) || URG[0];
  return `<div class="card urg-${u[0]}" role="button" tabindex="0" data-act="editInt" data-id="${i.id}">
    <div class="row between"><span class="t">${esc(i.cliente || 'Cliente')}${i.forse && i.dataProg ? ' <small class="chip forse">Forse</small>' : ''}${i.sede ? ` <small class="sedechip">${esc(i.sede)}</small>` : ''}${chipCli(i)}${rifDi(i) ? `<small class="rif">Rif. ${esc(rifDi(i))}</small>` : ''}</span><span class="price">${n2(i.costo) ? eur(i.costo) : ''}</span></div>
    ${GESTORE() && giorno ? diarioDel(i, giorno).map(e => `<div class="small diariomini">${svg('lock', 'i')} ${esc(e.testo.length > 90 ? e.testo.slice(0, 90) + '…' : e.testo)}</div>`).join('') : ''}
    ${vis ? `<div class="visita small"><b>Passaggio del ${fmtD(vis.data, { day: 'numeric', month: 'short' })}: lavoro non finito</b>${i.stato === 'completato' ? ' · poi completato' : i.dataProg ? ` · si torna ${fmtD(i.dataProg, { weekday: 'short', day: 'numeric', month: 'short' })}` : ' · da riprogrammare'}${vis.nota ? `<br>${esc(vis.nota)}` : ''}</div>` : i.dataProg ? badgeOrario(i) : ''}
    ${i.indirizzo ? `<div class="addr">${esc(i.indirizzo)}</div>` : ''}
    ${i.descrizione ? `<div class="prewrap">${esc(i.descrizione)}</div>` : ''}
    ${rigaNoteSospesi(i, 'interventi')}
    <div class="meta"><span class="chip ${st[2]}">${st[1]}</span>${u[0] !== 'normale' ? `<span class="chip ${u[2]}">${u[1]}</span>` : ''}<span>Richiesto ${fmtD(i.data, { day: 'numeric', month: 'short' })}</span>${i.dataProg ? `<span>Fissato <b>${fmtD(i.dataProg, { day: 'numeric', month: 'short' })}</b></span>` : ''}${V.length ? `<span>Già passato ${V.map(v => fmtD(v.data, { day: 'numeric', month: 'short' })).join(', ')}</span>` : ''}${i.esempio ? '<span class="chip ex">esempio</span>' : ''}</div>
    ${i.telefono || i.indirizzo || cliDi(i) ? `<div class="links">${linkCli(i)}${telLinks(i, 'Chiama ')}${i.indirizzo ? `<a href="https://maps.apple.com/?q=${encodeURIComponent(i.indirizzo)}" target="_blank" rel="noopener">Mappa</a>` : ''}</div>` : ''}
    ${dettaglioPrev(i)}
    ${vis ? '' : i.dataProg || i.stato === 'completato' ? `<div class="row fattorow">${bottoneForse('interventi', i)}${bottoneFatto('interventi', i)}${puoRiprog ? `<button type="button" class="btn sm" data-act="intRiprog" data-id="${esc(i.id)}">${svg('cal', 'i')} Non finito: riprogramma</button>` : ''}</div>` : ['aperto', 'in_corso'].includes(i.stato || 'aperto') ? `<div class="row fattorow"><button type="button" class="btn sm" data-act="intFissa" data-id="${esc(i.id)}">${svg('cal', 'i')} Fissa data</button></div>` : ''}
  </div>`;
}
function rTodo() {
  const p = promemoria(S, TODAY);
  if (!p.length) return '';
  return `<section class="todo" aria-label="Promemoria"><div class="todo-head"><span>Da fare</span><span class="num">${p.length}</span></div>
    ${p.map(x => `<button class="todo-item" data-act="${x.act}" data-arg="${x.arg || ''}" type="button"><span class="dot ${x.lvl}"></span><span><b>${esc(x.txt)}</b>${x.sub && /^domani/i.test(x.txt) ? `<br><span class="small muted">${esc(x.sub)}</span>` : ''}</span><span class="go">›</span></button>`).join('')}</section>`;
}

/* ---------- preventivi accettati → da programmare ----------
   Intervento: diventa da solo un intervento «da programmare» (senza data), collegato al preventivo.
   Posa: resta nella pagina Pose › Da programmare finché non tocchi «Programma la posa» e scegli i giorni. */
const perLavoroDi = p => p.perLavoro === 'intervento' ? 'intervento' : 'posa';
const prevDaProgrammare = tipo => S.preventivi.filter(p => p.stato === 'accettato' && perLavoroDi(p) === tipo && !p.nonProgrammare && !lavoroDiPrev(p) && !(tipo === 'intervento' && p.intCreato));
function datiDaPrev(p) {
  return { cliente: p.cliente?.nome || '', clienteId: p.clienteId || '', riferimento: p.riferimento || '', indirizzo: p.cantiere || p.cliente?.indirizzo || '', telefono: p.cliente?.telefono || '',
    righe: p.righe || [], allegati: p.firmato ? [p.firmato] : [], preventivoId: p.id, amm: 'da_cons', ...(p.sede ? { sede: p.sede } : {}) };
}
/** Posa o intervento già in calendario con lo stesso riferimento (e cliente) di un preventivo accettato e libero: li collego da solo.
 *  Solo se l'abbinamento è sicuro (un preventivo ↔ un lavoro). Le voci del preventivo entrano nel lavoro solo se il lavoro non ne ha. */
let abbinando = false, abbinaFatto = '';
/** Cantiere fatto da un preventivo accettato: il prezzo è già accettato, quindi niente consuntivo da fare, va subito «Da fatturare».
 *  Una volta sola per cantiere (segno ammDaPrev): se poi lo riporti indietro con «Stato», resta dove lo metti tu. */
let fatturando = false;
function fatturaPreventivati() {
  if (fatturando || !GESTORE()) return;
  if (store.st.mode !== 'demo' && (!store.st.lastSync || store.st.syncing || !store.st.online || store.pending())) return;
  const acc = new Set(S.preventivi.filter(p => p.stato === 'accettato').map(p => p.id));
  if (!acc.size) return;
  const finito = (k, x) => k === 'interventi' ? x.stato === 'completato' : !x.forse && (x.dataFine && x.dataFine > x.data ? x.dataFine : x.data) <= TODAY;
  const da = [...S.lavori.map(x => ['lavori', x]), ...S.interventi.map(x => ['interventi', x])]
    .filter(([k, x]) => x.preventivoId && acc.has(x.preventivoId) && !x.ammDaPrev && !x.gruppoCons?.id && (x.amm || 'da_cons') === 'da_cons' && x.data && finito(k, x));
  if (!da.length) return;
  fatturando = true;
  try { for (const [k, x] of da) store.put(k, x.id, { ...stripId(x), amm: 'cons', ammDaPrev: TODAY }); }
  catch (e) { console.warn(e); } finally { fatturando = false; }
  toast(da.length === 1 ? `«${rifDi(da[0][1]) || 'Cantiere'}» era preventivato: è già in Da fatturare` : `${da.length} cantieri preventivati: sono già in Da fatturare`);
}
function abbinaPrevPerRiferimento() {
  if (abbinando || !GESTORE()) return;
  if (store.st.mode !== 'demo' && (!store.st.lastSync || store.st.syncing || !store.st.online || store.pending())) return;
  const liberi = S.preventivi.filter(p => p.stato === 'accettato' && !p.nonProgrammare && !lavoroDiPrev(p) && normNome(p.riferimento).length >= 3);
  const firma = liberi.map(p => p.id).join(',') + '|' + S.lavori.length + '|' + S.interventi.length;
  if (!liberi.length || firma === abbinaFatto) return; abbinaFatto = firma;
  const usati = new Set([...S.lavori, ...S.interventi].map(x => x.preventivoId).filter(Boolean));
  const candidati = (p) => {
    const k = perLavoroDi(p) === 'intervento' ? 'interventi' : 'lavori';
    return S[k].filter(x => !x.preventivoId && normNome(x.riferimento) === normNome(p.riferimento) && stessoCliente(x.cliente, x.clienteId, p.cliente?.nome, p.clienteId)).map(x => [k, x]);
  };
  abbinando = true;
  try {
    for (const p of liberi) {
      if (usati.has(p.id)) continue;
      const C = candidati(p); if (C.length !== 1) continue;
      const [k, x] = C[0];
      // lo stesso lavoro non deve andare bene anche per un altro preventivo
      if (liberi.some(q => q.id !== p.id && candidati(q).some(([, y]) => y.id === x.id))) continue;
      const d = { ...stripId(x), preventivoId: p.id };
      if (!(x.righe || []).length && (p.righe || []).length) d.righe = p.righe;
      if (p.firmato?.path && !(x.allegati || []).some(f => f.path === p.firmato.path)) d.allegati = [...(x.allegati || []), p.firmato];
      if (!x.sede && p.sede) d.sede = p.sede;
      store.put(k, x.id, d);
      store.put('preventivi', p.id, { ...stripId(p), lavoroId: x.id, lavoroKind: k });
      usati.add(p.id);
      toast(`Preventivo ${p.numero || ''} collegato a ${k === 'lavori' ? 'posa' : 'intervento'} «${x.riferimento}»`);
    }
  } catch (e) { console.warn(e); } finally { abbinando = false; }
}
let creandoInt = false;
function interventiDaPreventivi() {
  if (creandoInt || !GESTORE()) return;
  // solo con i dati appena scaricati dal cloud (o in prova): così non si crea un doppione da un telefono non aggiornato
  if (store.st.mode !== 'demo' && (!store.st.lastSync || store.st.syncing || !store.st.online || store.pending())) return;
  const L = prevDaProgrammare('intervento'); if (!L.length) return;
  creandoInt = true;
  try {
    for (const p of L) {
      const id = 'int-prev-' + p.id;   // sempre lo stesso: anche da due telefoni ne nasce uno solo
      if (!S.interventi.some(i => i.id === id || i.preventivoId === p.id)) {
        store.put('interventi', id, { ...datiDaPrev(p), data: TODAY, dataProg: '', stato: 'aperto', urgenza: p.urgenza ? 'alta' : 'normale',
          descrizione: [p.oggetto, ...(p.righe || []).map(r => r.descr).filter(Boolean)].filter(Boolean).join('\n').slice(0, 2000), costo: totPrev(p).imponibile, note: p.note || '' });
      }
      store.put('preventivi', p.id, { ...stripId(p), intCreato: id, lavoroId: id, lavoroKind: 'interventi' });
    }
  } finally { creandoInt = false; }
}
function cardPrevDaProg(p) {
  const t = totPrev(p);
  return `<div class="card"><div class="row between"><span class="t">${esc(rifDi(p) || p.cliente?.nome || 'Cliente')}${rifDi(p) && p.cliente?.nome ? `<small class="rif">${esc(p.cliente.nome)}</small>` : ''}</span><span class="price">${eur(t.imponibile)}</span></div>
    <div class="small muted">Preventivo ${esc(p.numero || '')}${p.esitoRiv?.quando ? ` · accettato ${esc(quandoMod(p.esitoRiv.quando))}` : p.dataInvio ? ` · inviato il ${esc(dIt(p.dataInvio))}` : ''}${p.cantiere ? ' · ' + esc(p.cantiere) : ''}</div>
    ${p.dataPren ? `<div class="small"><span class="chip forse">Data chiesta</span> ${esc(dIt(p.dataPren))}${p.dataFinePren ? ' – ' + esc(dIt(p.dataFinePren)) : ''}</div>` : ''}
    ${p.oggetto ? `<div class="small prewrap">${esc(corto(p.oggetto, 220))}</div>` : ''}
    <div class="row"><button class="btn sm primary" data-act="posaDaPrev" data-id="${esc(p.id)}" type="button">${svg('cal', 'i')} Programma la posa</button><button class="btn sm" data-act="editPrev" data-id="${esc(p.id)}" type="button">Apri il preventivo</button><button class="btn sm ghost" data-act="posaNonServe" data-id="${esc(p.id)}" type="button">Non serve</button></div></div>`;
}
function cardPosaRimandata(l) {
  return `<div class="card"><div class="row between"><span class="t">${esc(rifDi(l) || l.cliente || 'Posa')}${rifDi(l) && l.cliente ? `<small class="rif">${esc(l.cliente)}</small>` : ''}</span>${n2(l.importo) ? `<span class="price">${eur(n2(l.importo))}</span>` : ''}</div>
    <div class="small"><span class="chip warn">Rimandata</span> ${l.rimandata?.era ? `era il ${esc(dIt(l.rimandata.era))}` : 'senza data'}</div>
    ${l.installato ? `<div class="small prewrap">${esc(corto(l.installato, 220))}</div>` : ''}${l.note ? `<div class="small muted">${esc(corto(l.note, 160))}</div>` : ''}
    <div class="row"><button class="btn sm primary" data-act="editLav" data-id="${esc(l.id)}" type="button">${svg('cal', 'i')} Programma la posa</button></div></div>`;
}
/** Pagina Pose: come Interventi, ma per le pose. */
function rPose() {
  const F = [['daprog', 'Da programmare'], ['prog', 'Programmate'], ['fatte', 'Fatte'], ['tutte', 'Tutte']];
  const f = UI.poseFilter || 'daprog';
  const dp = prevDaProgrammare('posa');
  const rim = S.lavori.filter(l => !l.data).sort((a, b) => String(a.rimandata?.era || '').localeCompare(String(b.rimandata?.era || '')));
  const nDp = dp.length + rim.length;
  const fatta = l => giorniPosa(l).every(g => posaFatta(l, g)) || (l.dataFine || l.data) < TODAY;
  const prog = S.lavori.filter(l => l.data && !fatta(l)).sort((a, b) => a.data.localeCompare(b.data));
  const fatte = S.lavori.filter(l => l.data && fatta(l)).sort((a, b) => b.data.localeCompare(a.data));
  const meseF = fatte.filter(l => (l.dataFine || l.data).slice(0, 7) === TODAY.slice(0, 7)).length;
  const L = f === 'prog' ? prog : f === 'fatte' ? fatte.slice(0, 60) : f === 'tutte' ? [...prog, ...fatte.slice(0, 60)] : [];
  return `
  <div class="row between"><h2>Pose</h2><button class="btn primary" data-act="newLav" type="button">${svg('plus')} Nuova</button></div>
  <div class="kpis"><div class="kpi"><div class="l">Da programmare</div><div class="v">${nDp}</div></div><div class="kpi"><div class="l">Programmate</div><div class="v">${prog.length}</div></div><div class="kpi"><div class="l">Fatte nel mese</div><div class="v">${meseF}</div></div></div>
  <div class="seg segscroll" role="group" aria-label="Filtro">${F.map(([k, l]) => `<button data-act="poseF" data-arg="${k}" aria-pressed="${f === k}" type="button">${l}${k === 'daprog' && nDp ? ` <span class="badge">${nDp}</span>` : ''}</button>`).join('')}</div>
  ${f === 'daprog' ? `<div class="small muted">Le pose senza giorni in calendario: quelle rimandate e i preventivi di posa accettati. Tocca «Programma la posa» quando sai quando andare.</div>
    <div class="stack">${rim.map(cardPosaRimandata).join('')}${dp.map(cardPrevDaProg).join('')}${nDp ? '' : '<div class="empty">Nessuna posa da programmare.</div>'}</div>`
    : `<div class="stack">${L.map(l => `<div class="small muted posadata">${esc(fmtD(l.data, { weekday: 'short', day: 'numeric', month: 'short' }))}${l.dataFine && l.dataFine > l.data ? ' → ' + esc(fmtD(l.dataFine, { weekday: 'short', day: 'numeric', month: 'short' })) : ''}</div>${lavoroCard(l, l.data)}`).join('') || '<div class="empty">Niente qui.</div>'}</div>`}`;
}
const segLavori = qui => `<div class="seg seglav" role="group" aria-label="Interventi o pose"><button type="button" data-act="tab" data-arg="int" aria-pressed="${qui === 'int'}">Interventi</button><button type="button" data-act="tab" data-arg="pose" aria-pressed="${qui === 'pose'}">Pose${prevDaProgrammare('posa').length ? ` <span class="badge">${prevDaProgrammare('posa').length}</span>` : ''}</button></div>`;
/* ---------- OGGI: la giornata, con il cantiere di adesso già aperto ---------- */
const oraAdesso = () => { const d = new Date(); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
const lavoriDelGiorno = k => [...S.lavori.filter(l => inPosa(l, k)).map(x => ['lavori', x]), ...S.interventi.filter(i => intNelGiorno(i, k) && i.stato !== 'annullato').map(x => ['interventi', x])]
  .sort(([, a], [, b]) => ((orarioDi(a, k) || ['99'])[0]).localeCompare((orarioDi(b, k) || ['99'])[0]));
const fattoOggi = (kind, x, k) => kind === 'lavori' ? posaFatta(x, k) : intChiuso(x) || !!visitaDel(x, k);
const fineDi = (x, k) => { const o = orarioDi(x, k); if (!o) return '23:59'; if (x.tuttoGiorno && !x.orariGiorni?.[k]) return o[1] || '23:59'; return o[1] || `${String(Math.min(+o[0].slice(0, 2) + 2, 23)).padStart(2, '0')}${o[0].slice(2)}`; };
/** Il cantiere di adesso: il primo non ancora fatto che non è già finito (finito alle 14 e sono le 14:10 → il successivo). */
function cantiereAdesso(L, k = TODAY) {
  const ora = oraAdesso(), aperti = L.filter(([kind, x]) => !fattoOggi(kind, x, k));
  return (aperti.find(([, x]) => fineDi(x, k) > ora) || aperti[aperti.length - 1] || [])[1]?.id || null;
}
function dettaglioOggi(kind, x, k, focus) {
  const ind = String(x.indirizzo || '').trim(), tel = String(x.telefono || '').trim();
  const righe = (x.righe || []).filter(r => r.descr || r.nome);
  const mats = (x.materiali || []).filter(m => m.nome);
  const sosp = sospesiAperti(x), vis = kind === 'interventi' ? visiteDi(x) : [];
  const squadra = (x.assegnati || []).map(nomeMembro);
  const cosa = kind === 'lavori' ? x.installato : x.descrizione;
  const diaQui = (x.diario || []).filter(e => e.data === k);
  return `<div class="stack oggidett">
    ${ind ? `<div class="row oggiind"><span>${svg('pin', 'i')} ${esc(ind)}</span></div>` : ''}
    <div class="row">${ind ? `<a class="btn sm" href="https://maps.apple.com/?q=${encodeURIComponent(ind)}" target="_blank" rel="noopener">${svg('pin', 'i')} Mappe</a>` : ''}${telefoni(x).map(t => `<a class="btn sm" href="tel:${esc(t.n.replace(/\s+/g, ''))}">${svg('tel', 'i')} Chiama${t.chi ? ' ' + esc(t.chi.toLowerCase()) : telefoni(x).length > 1 ? ' ' + esc(t.n) : ''}</a><a class="btn sm" href="https://wa.me/${telWa(t.n)}" target="_blank" rel="noopener">${svg('chat', 'i')} WhatsApp</a>`).join('')}</div>
    ${cosa ? `<div><div class="fs-t">Cosa c'è da fare</div><div class="prewrap">${esc(cosa)}</div></div>` : ''}
    ${righe.length ? `<div><div class="fs-t">Voci e regolazioni</div><ul class="oggivoci">${righe.map(r => `<li><span>${esc(r.descr || r.nome)}</span>${n2(r.qta) ? `<b class="num">${num(r.qta, n2(r.qta) % 1 ? 2 : 0)}${r.unita && r.unita !== 'pz' ? ' ' + esc(r.unita) : ''}</b>` : ''}</li>`).join('')}</ul></div>` : ''}
    ${mats.length ? `<div><div class="fs-t">Materiali</div><div class="small">${mats.map(m => esc(`${n2(m.qta) ? num(m.qta, 0) + ' × ' : ''}${m.nome}`)).join(' · ')}</div></div>` : ''}
    ${sosp.length ? `<div class="sospcard"><b>Da completare</b><ul>${sosp.map(r => `<li>${esc(r.t)}</li>`).join('')}</ul></div>` : ''}
    ${vis.length ? `<div class="small muted">${vis.map(v => `Passaggio del ${esc(dIt(v.data))}: lavoro non finito${v.nota ? ' · ' + esc(v.nota) : ''}`).join('<br>')}</div>` : ''}
    ${x.note ? `<div><div class="fs-t">Note</div><div class="prewrap small">${esc(x.note)}</div></div>` : ''}
    ${x.noteRiv ? `<div class="notice small"><b>Note del rivenditore</b><div class="prewrap">${esc(x.noteRiv)}</div></div>` : ''}
    ${squadra.length ? `<div class="small muted">Squadra: ${squadra.map(esc).join(', ')}</div>` : ''}
    <div class="row">${bottoneForse(kind, x)}${bottoneFatto(kind, x)}${kind === 'interventi' && !intChiuso(x) && !visitaDel(x, k) ? `<button type="button" class="btn sm" data-act="intRiprog" data-id="${esc(x.id)}">Non finito: riprogramma</button>` : ''}<button type="button" class="btn sm" data-act="${kind === 'lavori' ? 'editLav' : 'editInt'}" data-id="${esc(x.id)}">Apri la scheda</button><button type="button" class="btn sm" data-act="rapporto" data-arg="${kind}" data-id="${esc(x.id)}">Rapporto</button></div>
    ${focus ? diarioHtml(kind, x) : diaQui.map(e => `<div class="small diariomini">${svg('lock', 'i')} ${esc(e.testo)}</div>`).join('')}
  </div>`;
}
function rOggi() {
  const k = TODAY; UI.day = k;   // «Segna fatta» e gli altri pulsanti lavorano su oggi
  const L = lavoriDelGiorno(k), ev = evDel(k), focus = cantiereAdesso(L, k), ora = oraAdesso();
  UI.oggiFocus = focus;
  const titolo = fmtD(k, { weekday: 'long', day: 'numeric', month: 'long' });
  const fatti = L.filter(([kind, x]) => fattoOggi(kind, x, k)).length;
  const domani = lavoriDelGiorno(piuGiorni(k, 1));
  const prossimo = !L.length ? [...S.lavori.filter(l => l.data > k).map(x => ['lavori', x, x.data]), ...S.interventi.filter(i => i.dataProg > k && !intChiuso(i)).map(x => ['interventi', x, x.dataProg])].sort((a, b) => a[2].localeCompare(b[2]))[0] : null;
  const nome = x => rifDi(x) || x.cliente || 'Cantiere';
  const stato = (kind, x) => fattoOggi(kind, x, k) ? ['done', 'Fatto'] : x.id === focus ? ['cur', fineDi(x, k) <= ora ? 'Da segnare fatto' : (orarioDi(x, k)?.[0] || '00:00') <= ora ? 'Adesso' : 'Il prossimo'] : ['', ''];
  return `${avvisoAccessi()}
  <div class="oggihead"><h2>Oggi</h2><div class="small muted">${esc(titolo.replace(/^./, c => c.toUpperCase()))}${L.length ? ` · ${L.length} ${L.length === 1 ? 'lavoro' : 'lavori'}${fatti ? `, ${fatti} ${fatti === 1 ? 'fatto' : 'fatti'}` : ''}` : ''}</div></div>
  ${ev.map(eventoCard).join('')}
  ${L.length > 1 ? `<div class="oggistrip">${L.map(([kind, x]) => { const [c] = stato(kind, x); return `<button type="button" class="ostr ${c} ${kind === 'interventi' ? 'int' : 'pos'}" data-act="oggiVai" data-id="${esc(x.id)}"><span class="num">${esc(testoOrario(x, k) || 'senza orario')}</span><b>${esc(nome(x))}</b></button>`; }).join('')}</div>` : ''}
  ${L.map(([kind, x]) => { const [c, t] = stato(kind, x); return `<details class="card oggicard ${c} ${kind === 'interventi' ? 'int' : 'pos'}" id="o-${esc(x.id)}" ${x.id === focus || L.length === 1 ? 'open' : ''}>
    <summary><div class="row between"><span class="t">${x.forse ? '<small class="chip forse">Forse</small> ' : ''}${esc(nome(x))}${rifDi(x) && x.cliente ? `<small class="rif">${esc(x.cliente)}${x.sede ? ' · ' + esc(x.sede) : ''}</small>` : ''}</span>${t ? `<span class="chip ${c === 'done' ? 'ok' : 'warn'}">${t}</span>` : ''}</div>
      <div class="small muted">${kind === 'lavori' ? 'Posa' : 'Intervento'}${testoOrario(x, k) ? ' · ' + esc(testoOrario(x, k)) : ''}${kind === 'lavori' && x.dataFine && x.dataFine > x.data ? ` · giorno ${giorniPosa(x).indexOf(k) + 1} di ${giorniPosa(x).length}` : ''}</div></summary>
    ${dettaglioOggi(kind, x, k, x.id === focus || (L.length === 1 && !focus))}
  </details>`; }).join('')}
  ${!L.length ? `<div class="empty"><b>Oggi nessun lavoro in calendario.</b>${prossimo ? `<span>Il prossimo: ${prossimo[0] === 'lavori' ? 'posa' : 'intervento'} ${esc(nome(prossimo[1]))}, ${esc(fmtD(prossimo[2], { weekday: 'long', day: 'numeric', month: 'long' }))}.</span><button class="btn sm" data-act="${prossimo[0] === 'lavori' ? 'editLav' : 'editInt'}" data-id="${esc(prossimo[1].id)}" type="button">Apri</button>` : ''}</div>` : ''}
  ${domani.length ? `<div class="stack oggidomani"><div class="small muted"><b>Domani:</b> ${domani.map(([, x]) => esc(`${orarioDi(x, piuGiorni(k, 1)) && !x.tuttoGiorno ? orarioDi(x, piuGiorni(k, 1))[0] + ' ' : ''}${nome(x)}`)).join(' · ')}</div>${domani.map(([kind, x]) => avvisaDomani(kind, x, piuGiorni(k, 1))).join('')}</div>` : ''}
  ${rTodo()}`;
}
/** Il nome dell'azienda da dire a voce: «CASSERO INSTALLAZIONI DI CASSERO JACOPO ANDREA» → «Cassero Installazioni». */
const nomeBreveAz = () => { const n = String(AZ().ragioneSociale || 'Cassero Installazioni').replace(/\s+di\s+.*$/i, '').replace(/\s+(s\.?r\.?l\.?s?|s\.?n\.?c\.?|s\.?a\.?s\.?)$/i, '').trim(); return n === n.toUpperCase() ? n.toLowerCase().replace(/(^|\s)\p{L}/gu, m => m.toUpperCase()) : n; };
/** Domani: il messaggio WhatsApp già scritto per avvisare chi ti aspetta in cantiere (lo mandi tu, l'app non manda niente). */
function avvisaDomani(kind, x, g) {
  if (x.forse || (kind === 'lavori' && x.data !== g) || (kind === 'interventi' && intChiuso(x))) return '';
  const tel = telefoni(x).filter(t => telWa(t.n).length >= 9); if (!tel.length) return '';
  const o = orarioDi(x, g), ora = o?.[0] ? o[0].replace(/^0(\d)/, '$1') : '';
  const giorno = fmtD(g, { weekday: 'long', day: 'numeric', month: 'long' });
  const ind = String(x.indirizzo || '').trim().replace(/^[.\s]+$/, '');
  const msg = `Buongiorno, le scrivo da ${nomeBreveAz()}: le confermo che domani, ${giorno}, arrivo${ora ? ` verso le ${ora}` : ''}${ind ? ` in ${ind}` : ''} per ${kind === 'lavori' ? 'la posa' : "l'intervento"}. Per qualsiasi cosa mi scriva pure qui. A domani!`;
  return `<div class="row avvdomani"><span class="small">${esc(rifDi(x) || x.cliente || 'Cantiere')}</span>${tel.map(t => `<a class="btn sm" href="https://wa.me/${telWa(t.n)}?text=${encodeURIComponent(msg)}" target="_blank" rel="noopener">${svg('chat', 'i')} Avvisa${t.chi ? ' ' + esc(t.chi.toLowerCase()) : tel.length > 1 ? ' ' + esc(t.n) : ' il cliente'}</a>`).join('')}</div>`;
}
/** Porta in vista il cantiere di adesso (all'apertura e quando cambia, non a ogni ridisegno). */
let oggiVisto = '';
const altezzaTesta = () => (document.querySelector('header')?.getBoundingClientRect().height || 80) + 10;
function vaiAlCantiere(forza) {
  const id = UI.oggiFocus; if (!id) return;
  const chiave = TODAY + '|' + id; if (!forza && oggiVisto === chiave) return; oggiVisto = chiave;
  requestAnimationFrame(() => { const el = $('#o-' + CSS.escape(id)); if (!el) return; const y = el.getBoundingClientRect().top + window.scrollY - altezzaTesta(); window.scrollTo({ top: Math.max(0, y), behavior: forza ? 'smooth' : 'auto' }); });
}
// ogni minuto: se il cantiere di adesso è cambiato (uno è finito), ridisegno la pagina Oggi
setInterval(() => {
  if (UI.tab !== 'oggi' || !$('#sheet')?.hidden || document.hidden) return;
  if (oggi() !== TODAY || cantiereAdesso(lavoriDelGiorno(oggi())) !== UI.oggiFocus) render();
}, 60000);
document.addEventListener('visibilitychange', () => { if (!document.hidden && UI.tab === 'oggi' && $('#sheet')?.hidden) render(); });
// i cantieri già fatti: ricordo se hai aperto la sezione, così non si richiude mentre scrivi
document.addEventListener('toggle', e => { if (e.target.classList?.contains('cantdet')) { const bx = $('#cantBox'); if (bx) bx.dataset.aperto = e.target.open ? '1' : ''; } }, true);
/* ---------- il giorno, in un foglio sopra il calendario ---------- */
const titoloGiorno = k => fmtD(k, { weekday: 'long', day: 'numeric', month: 'long' }).replace(/^./, c => c.toUpperCase());
function giornoHtml(k) {
  UI.day = k;
  const cc = UI.calCli && S.clienti.find(c => c.id === UI.calCli);
  const mioCli = x => !cc || x.clienteId === cc.id || (!x.clienteId && normNome(x.cliente) === normNome(cc.nome));
  const dl = S.lavori.filter(mioCli).filter(l => inPosa(l, k)), di = S.interventi.filter(mioCli).filter(i => intNelGiorno(i, k)), de = evDel(k);
  return `<div class="row giornobtn"><button class="btn primary sm" data-act="newLav" type="button">${svg('plus')} Posa</button><button class="btn sm" data-act="newInt" data-arg="${k}" type="button">+ Intervento</button><button class="btn sm" data-act="newEv" data-arg="${k}" type="button">+ Ferie, fiera, corso</button><button class="btn sm forsebtn" data-act="newForse" data-arg="${k}" type="button">? Data in forse</button></div>
    ${elencoGiorno(dl, di, de)}`;
}
function apriGiorno(k) {
  openSheet(titoloGiorno(k), giornoHtml(k), null);
  $('#sheet').dataset.giorno = k;
  hydrateFiles($('#sheetBody'));
}
function rCal() {
  const cc = UI.calCli && S.clienti.find(c => c.id === UI.calCli);
  const mioCli = x => !cc || x.clienteId === cc.id || (!x.clienteId && normNome(x.cliente) === normNome(cc.nome));
  const LAV = S.lavori.filter(mioCli), INT = S.interventi.filter(mioCli);
  const [y, m] = UI.month.split('-').map(Number);
  const first = new Date(y, m - 1, 1), off = (first.getDay() + 6) % 7, dim = new Date(y, m, 0).getDate();
  let cells = ['L', 'M', 'M', 'G', 'V', 'S', 'D'].map(d => `<div class="dow">${d}</div>`).join('');
  for (let i = 0; i < off; i++) cells += '<div class="day blank"></div>';
  for (let d = 1; d <= dim; d++) {
    const k = `${UI.month}-${String(d).padStart(2, '0')}`, dow = (off + d - 1) % 7;
    const posaK = LAV.filter(l => inPosa(l, k)); const nl = posaK.length;
    const ints = INT.filter(i => intNelGiorno(i, k));
    const evs = evDel(k), ferie = evs.some(e => e.tipo === 'ferie');
    const senzaTitolo = t => String(t || '').replace(/^(sig\.?r?a?|sigg\.?|fam\.?|famiglia|dott\.?(ssa)?|ing\.?|arch\.?|geom\.?)\s+/i, '').trim() || String(t || '');
    const strisce = [...posaK.map(l => [orarioDi(l, k)?.[0] || '', `<i class="str pos ${l.urgenzaApplicata ? 'urg' : ''} ${posaFatta(l, k) ? 'done' : ''} ${l.forse ? 'forse' : ''}">${l.forse ? '? ' : ''}${esc(senzaTitolo(rifDi(l) || l.cliente || 'Posa'))}</i>`]),
      ...ints.map(i => [orarioDi(i, k)?.[0] || '', `<i class="str int ${i.stato === 'completato' || visitaDel(i, k) ? 'done' : ''} ${i.forse ? 'forse' : ''}">${i.forse ? '? ' : ''}${esc(senzaTitolo(rifDi(i) || i.cliente || 'Intervento'))}</i>`]),
      ...evs.map(e => ['', `<i class="str ev ev-${esc(e.tipo)}">${esc(e.titolo || tipoEv(e.tipo))}</i>`])].sort((a, b) => (a[0] || '99').localeCompare(b[0] || '99')).map(x => x[1]);
    cells += `<button class="day dayx ${k === TODAY ? 'today' : ''} ${dow >= 5 ? 'we' : ''} ${ferie ? 'ferie' : ''} ${UI.sel && UI.sel.has(k) ? 'sel' : ''}" data-act="day" data-arg="${k}" aria-pressed="${k === UI.day}" aria-label="${fmtD(k)}" type="button"><span class="n">${d}</span><span class="strisce">${strisce.slice(0, 3).join('')}${strisce.length > 3 ? `<i class="str piu">+${strisce.length - 3}</i>` : ''}</span></button>`;
  }
  const ml = LAV.filter(l => (l.data || '').startsWith(UI.month));
  const dl = LAV.filter(l => inPosa(l, UI.day));
  const di = INT.filter(i => intNelGiorno(i, UI.day));
  const de = evDel(UI.day);
  const empty = !S.lavori.length && !S.interventi.length && !S.movimenti.length;
  return `${empty ? `<div class="empty"><b>Il diario è vuoto.</b><span>Tocca un giorno e segna la prima posa, oppure carica alcuni dati di esempio per vedere come funziona. Gli esempi si cancellano con un tocco.</span><button class="btn" data-act="seed" type="button">Carica dati di esempio</button></div>` : ''}
  <section class="stack">
    <div class="cal-head"><button class="iconbtn" data-act="month" data-arg="-1" aria-label="Mese precedente" type="button">${svg('l')}</button><h2>${monthName(UI.month)}</h2><button class="iconbtn" data-act="month" data-arg="1" aria-label="Mese successivo" type="button">${svg('r')}</button></div>
    ${cc ? `<div class="selbar"><div><b>Calendario di ${esc(cc.nome)}</b><div class="small">${LAV.length} ${LAV.length === 1 ? 'posa' : 'pose'} · ${INT.length} ${INT.length === 1 ? 'intervento' : 'interventi'} · solo i suoi lavori</div></div><div class="row"><button class="btn sm" data-act="editCli" data-id="${cc.id}" type="button">Scheda</button><button class="btn sm dark" data-act="calTutti" type="button">Mostra tutti</button></div></div>` : ''}
    <div class="cal">${cells}</div>
    <div class="small muted">Tocca un giorno per vedere e aggiungere i lavori.</div>
    <div class="legend"><span><i class="str pos">posa</i></span><span><i class="str pos forse">? forse</i></span><span><i class="str urg">urgente</i></span><span><i class="str int">intervento</i></span><span><i class="str ev">ferie, fiere, corsi</i></span><span><i class="str pos done">fatto</i></span><span class="num">${ml.length} pose · ${num(sum(ml, l => l.ore))} h · ${eur(sum(ml, l => l.importo))}</span></div>
    ${barraSelezione()}
  </section>
  ${S.lavori.some(x => x.esempio) || S.movimenti.some(x => x.esempio) ? `<button class="btn ghost small" data-act="unseed" type="button">Rimuovi i dati di esempio</button>` : ''}`;
}

function rInt() {
  const F = [['daprog', 'Da programmare'], ['aperti', 'Da fare'], ['urgenti', 'Urgenti'], ['completati', 'Completati'], ['tutti', 'Tutti']];
  const open = i => ['aperto', 'programmato', 'in_corso'].includes(i.stato || 'aperto');
  const senzaData = i => open(i) && !i.dataProg;
  const f = UI.intFilter;
  const L = S.interventi.filter(i => f === 'tutti' || (f === 'aperti' && open(i) && i.dataProg) || (f === 'daprog' && senzaData(i)) || (f === 'urgenti' && open(i) && i.urgenza && i.urgenza !== 'normale') || (f === 'completati' && i.stato === 'completato'));
  const ur = { critica: 0, alta: 1, normale: 2 };
  L.sort((a, b) => open(a) && open(b) ? (ur[a.urgenza || 'normale'] - ur[b.urgenza || 'normale']) || String(a.dataProg || '9').localeCompare(b.dataProg || '9') || String(a.data).localeCompare(b.data) : String(b.dataProg || b.data).localeCompare(a.dataProg || a.data));
  const ap = S.interventi.filter(open), nDp = ap.filter(senzaData).length;
  const sel = UI.intSel; // null = selezione spenta, altrimenti Set di id
  if (sel) for (const id of [...sel]) if (!L.some(i => i.id === id)) sel.delete(id);
  const conData = sel ? L.filter(i => sel.has(i.id) && i.dataProg && open(i)).length : 0;
  const barra = sel ? `<div class="selbar intsel"><div><b>${sel.size}</b> ${sel.size === 1 ? 'selezionato' : 'selezionati'}</div>
    <div class="row"><input type="date" id="intSelData" class="btn sm" aria-label="Data da fissare"><button class="btn sm primary" data-act="intSelFissa" type="button" ${sel.size ? '' : 'disabled'}>Fissa la data</button>
    <button class="btn sm" data-act="intSelLista" type="button" ${conData ? '' : 'disabled'}>Metti in «Da programmare»</button><button class="btn sm ghost" data-act="intSelEsci" type="button">Fine</button></div></div>` : '';
  return `<div class="row between"><h2>Interventi</h2><div class="row">${L.some(open) ? `<button class="btn sm" data-act="intSelOn" type="button" ${sel ? 'hidden' : ''}>Seleziona</button>` : ''}<button class="btn primary" data-act="newInt" data-arg="" type="button">${svg('plus')} Nuovo</button></div></div>
  <div class="kpis"><div class="kpi"><div class="l">Da programmare</div><div class="v">${nDp}</div></div><div class="kpi"><div class="l">Da fare</div><div class="v">${ap.length - nDp}</div></div><div class="kpi"><div class="l">Urgenti</div><div class="v">${ap.filter(i => i.urgenza && i.urgenza !== 'normale').length}</div></div><div class="kpi"><div class="l">Fatti ${MESI[+TODAY.slice(5, 7) - 1]}</div><div class="v">${S.interventi.filter(i => i.stato === 'completato' && (i.dataProg || i.data || '').startsWith(TODAY.slice(0, 7))).length}</div></div></div>
  <div class="seg segscroll" role="group" aria-label="Filtro">${F.map(([k, l]) => `<button data-act="intF" data-arg="${k}" aria-pressed="${f === k}" type="button">${l}${k === 'daprog' && nDp ? ` <span class="badge">${nDp}</span>` : ''}</button>`).join('')}</div>
  ${f === 'daprog' ? `<div class="small muted">Gli interventi ancora senza data, divisi per comune: restano qui finché non fissi il giorno. Con «Fissa lo stesso giorno» li metti tutti insieme in un giro unico.</div>` : ''}
  ${barra}
  ${f === 'daprog' && L.length ? `<div class="stack">${zoneInt(L).map(([z, g]) => `<div class="row between zonahead"><b>${svg('pin', 'i')} ${esc(z)} · ${g.length}</b>${g.length > 1 ? `<button type="button" class="btn sm" data-act="intSelZona" data-arg="${esc(g.map(i => i.id).join(','))}">Fissa lo stesso giorno</button>` : ''}</div>${g.map(i => voceInt(i, sel, open)).join('')}`).join('')}</div>` : `
  <div class="stack">${L.slice(0, sel ? L.length : quanti('int-' + f)).map(i => voceInt(i, sel, open)).join('') || `<div class="empty">${f === 'daprog' ? 'Nessun intervento da programmare.<br><span class="small">Quando crei un intervento senza data intervento, finisce qui.</span>' : 'Nessun intervento in questa lista.<br><span class="small">Segna qui riparazioni, regolazioni e chiamate in garanzia, con urgenza e stato.</span>'}</div>`}${sel ? '' : altri('int-' + f, L.length)}</div>`}`;
}
const voceInt = (i, sel, open) => sel ? `<label class="selcard"><input type="checkbox" class="intChk" data-id="${esc(i.id)}" ${sel.has(i.id) ? 'checked' : ''} ${open(i) ? '' : 'disabled'}>${intCard(i)}</label>` : intCard(i);
/** Il comune da un indirizzo scritto a mano («Via Roma 3, Chieri (To)», «TORINO VIA CAPELLI 95», «Strada X 15 10023 Chieri TO Italia»). */
const STRADE = /^(via|viale|corso|c\.so|strada|str\.|piazza|p\.zza|largo|vicolo|località|localita'?|loc\.|regione|borgata|frazione|fraz\.|borgo|lungo\w*|piazzale|contrada|cascina)\b/i;
function comuneInd(ind) {
  let s = String(ind || '').replace(/[\u200b-\u200f\u202a-\u202e]/g, '').replace(/\b\d+\s*°\s*piano\b.*$/i, '').replace(/[,\s]*\bitalia\s*$/i, '').trim();
  s = s.replace(/[,\s]*\(\s*[a-z]{2}\s*\)\s*$/i, '').replace(/\s+(to|cn|at|al|vc|no|bi|vb|ao|sv|ge|im|sp|mi)\s*$/i, '').trim();
  if (!s || !/[a-z]/i.test(s)) return '';
  let c = '';
  const prima = s.match(/^([a-zà-ù' .]+?)\s+(?=(via|viale|corso|strada|piazza|largo|località|regione)\b)/i);   // «TORINO VIA …»
  if (prima && !STRADE.test(prima[1])) c = prima[1];
  else {
    const dopo = s.match(/\d+(?:[a-z](?![a-zà-ù]))?(?:\/\s*[a-z0-9]+)?\s*,?\s*(?:\d{5}\s+)?([a-zà-ù][a-zà-ù' .-]*)$/i);   // dopo il civico (e il CAP)
    if (dopo) c = dopo[1];
    else if (!/\d/.test(s) && !s.includes(',')) c = s;   // solo il comune
    else { const p = s.split(',').map(x => x.trim()).filter(Boolean); if (p.length > 1) c = p[p.length - 1].replace(/\b\d{5}\b/, ''); }
  }
  c = c.replace(/\bt\.\s*se\b/i, 'Torinese').replace(/\s+/g, ' ').trim();
  if (!c || STRADE.test(c) || c.length < 3) return '';
  return c.toLowerCase().replace(/(^|[\s'-])\p{L}/gu, m => m.toUpperCase()).replace(/\b(Presso|Di|Del|Della|In|Sul|Sulla)\b/g, w => w.toLowerCase());
}
/** Gli interventi senza data divisi per comune: prima le zone con più lavori. */
function zoneInt(L) {
  const m = new Map();
  for (const i of L) { const z = comuneInd(i.indirizzo) || 'Zona non indicata'; m.set(z, [...(m.get(z) || []), i]); }
  return [...m].sort((a, b) => (a[0] === 'Zona non indicata') - (b[0] === 'Zona non indicata') || b[1].length - a[1].length || a[0].localeCompare(b[0], 'it'));
}

const PROSSIMO = { da_cons: 'Segna consuntivo fatto', inv: 'Segna inviato', acc: 'Segna accettato', cons: 'Segna fatturato', fatt: 'Segna incassato' };
function rCons() {
  if (store.st.lastSync && !consCollegati) setTimeout(collegaConsVecchi, 0);
  let h = `<div class="row between"><h2>Consuntivi</h2></div>`;
  {
    const all = [...S.lavori.filter(x => !x.forse && x.data).map(x => ({ ...x, _k: 'lavori', _d: x.data, _t: x.installato })), ...S.interventi.filter(i => i.stato === 'completato').map(x => ({ ...x, _k: 'interventi', _d: x.dataProg || x.data, importo: x.costo, _t: x.descrizione }))].filter(x => n2(x.importoCons ?? x.importo) > 0 && x._d <= TODAY).sort((a, b) => String(a._d).localeCompare(b._d));
    h += `<div class="small muted">Ogni lavoro passa per sei tappe: consuntivo da fare, da inviare, da accettare, da fatturare, da incassare, incassato. Quando il rivenditore accetta il consuntivo dalla sua area, passa da solo in «Da fatturare». Tocca il pulsante per farlo avanzare; se hai sbagliato, correggi dal menu «Stato».</div>`;
    AMM.forEach(([k, l, c]) => {
      let L = all.filter(x => (x.amm || 'da_cons') === k);
      // i pagati: solo gli ultimi 60 giorni, in una sezione chiusa
      if (k === 'pag') L = L.filter(x => x._d >= piuGiorni(TODAY, -60));
      const imp = x => x.importoCons ?? x.importo;
      const gruppi = new Map(); const singoli = [];
      for (const x of L) { if (x.gruppoCons?.id && k !== 'da_cons') { if (statoGruppo(x.gruppoCons.id) !== k) continue; if (!gruppi.has(x.gruppoCons.id)) gruppi.set(x.gruppoCons.id, lavoriGruppo(x.gruppoCons.id).map(([kk, y]) => ({ ...y, _k: kk, _d: kk === 'lavori' ? y.data : (y.dataProg || y.data), _t: kk === 'lavori' ? y.installato : y.descrizione, importo: kk === 'lavori' ? y.importo : y.costo })).sort((a, b) => String(a._d).localeCompare(b._d))); } else singoli.push(x); }
      const voci = [...[...gruppi.values()].map(gg => ({ d: gg[0]._d, h: cardGruppoCons(gg, k) })), ...singoli.map(x => ({ d: x._d, h: null, x }))].sort((a, b) => String(a.d).localeCompare(b.d));
      const testa = `<div class="row between"><h3>${k === 'pag' ? 'Incassati (ultimi 2 mesi)' : l}</h3><span class="chip ${c} num">${gruppi.size + singoli.length} · ${eur(sum(singoli, imp) + sum([...gruppi.values()], gg => n2(gg[0].gruppoCons.imponibile)))}</span></div>`;
      if (k === 'pag') { h += `<details class="stack pagati" ${UI.pagAperti ? 'open' : ''}><summary>${testa}</summary>${voci.slice(0, quanti('cons-' + k)).map(v => v.h || cardFatt(v.x, k, imp)).join('') || '<div class="small muted">Niente qui.</div>'}${altri('cons-' + k, voci.length)}</details>`; return; }
      // più lavori dello stesso cliente da consuntivare: un consuntivo unico
      const perCli = k === 'da_cons' || k === 'inv' ? [...singoli.filter(x => !x.gruppoCons?.id && x._d <= TODAY).reduce((m, x) => m.set(x.cliente || '', (m.get(x.cliente || '') || 0) + 1), new Map())].filter(([c, n]) => c && n > 1) : [];
      const unico = perCli.map(([c, n]) => `<div class="notice small row between"><span><b>${esc(c)}</b> · ${n} lavori ${k === 'da_cons' ? 'da consuntivare' : 'da inviare'}</span><button class="btn sm dark" data-act="consUnico" data-arg="${esc(c)}" type="button">Consuntivo unico</button></div>`).join('');
      h += `<section class="stack">${testa}${unico}
      ${voci.slice(0, quanti('cons-' + k)).map(v => v.h || ((x) => `<div class="card tap" ${tapLavCons(x)}><div class="row between"><span class="t">${esc(x.cliente)}</span><span class="price">${eur(imp(x))}</span></div><div class="small muted">${fmtD(x._d)} · ${x._k === 'lavori' ? 'Posa' : 'Intervento'}${x._t ? ' · ' + esc(x._t) : ''}${x.consRap ? ` · consuntivo con il rapporto del ${fmtD(x.consRap, { day: 'numeric', month: 'short' })}` : x.importoCons != null && Math.abs(x.importoCons - x.importo) > 0.009 ? ` · <s>${eur(x.importo)}</s> scontato` : ''}</div>
        ${k === 'acc' || k === 'cons' ? esitoConsHtml(x) : ''}
        <div class="row">${['da_cons', 'inv', 'acc'].includes(k) ? `<button class="btn sm ${k === 'da_cons' ? 'dark' : ''}" data-act="${x.consRap && k !== 'da_cons' ? 'rapCons' : 'cons'}" data-arg="${x._k}" data-id="${x.id}" type="button">${k === 'da_cons' ? 'Prepara consuntivo' : x.consRap ? 'Apri il rapporto' : 'Apri consuntivo'}</button>` : ''}${k === 'acc' && serveFirmaRiv(x) ? '<span class="small muted">Aspetta la firma del rivenditore</span>' : `<button class="btn sm" data-act="amm" data-arg="${x._k}" data-id="${x.id}" type="button">${PROSSIMO[k]}</button>`}${selStato(x._k, x.id, k)}</div></div>`)(v.x)).join('') || '<div class="small muted">Niente qui.</div>'}${altri('cons-' + k, voci.length)}</section>`;
    });
  }
  return h;
}

function rVan() {
  const f = S.furgone || {};
    return `<div class="row between"><h2>Furgone</h2><button class="btn sm" data-act="editVan" type="button">Dati mezzo</button></div>
  <div class="panel row between"><div><b>${esc(f.modello || 'Furgone')}</b> <span class="muted">${esc(f.targa || 'targa non inserita')}</span><div class="small muted">${kmFurgone(S) ? `<span class="num">${num(kmFurgone(S), 0)}</span> km` : 'km non inseriti'}${f.compagnia ? ' · ' + esc(f.compagnia) : ''}</div></div><button class="btn sm" data-act="km" type="button">Aggiorna km</button></div>
  ${(() => { const km = kmFurgone(S), r = ritmoKm(S, TODAY), manca = n2(f.tagliandoKm) - km;
    const parti = [r ? `percorri circa <b class="num">${num(r * 7, 0)}</b> km a settimana` : '', n2(f.tagliandoKm) && km ? (manca > 0 ? `tagliando tra <b class="num">${num(manca, 0)}</b> km${r ? ` (verso il ${fmtD(piuGiorni(TODAY, Math.round(manca / r)), { day: 'numeric', month: 'long' })})` : ''}` : `<b>tagliando superato di ${num(-manca, 0)} km</b>`) : ''].filter(Boolean);
    return parti.length ? `<div class="small ${manca <= 0 && n2(f.tagliandoKm) && km ? 'notice bad' : 'muted'}">${parti.join(' · ')}</div>` : `<div class="small muted">Aggiorna i km ogni tanto: l'app calcola quanto percorri e ti avvisa prima del tagliando.</div>`; })()}
  <div class="scad">${SCAD.map(([k, l]) => { const d = f[k]; const n = d ? daysTo(d) : null; const c = n === null ? '' : n < 0 ? 'bad' : n <= 30 ? 'warn' : 'ok'; return `<div class="card"><div class="row between"><span class="t">${l}</span>${n === null ? '<span class="chip">da inserire</span>' : `<span class="chip ${c}">${n < 0 ? 'Scaduta' : n === 0 ? 'Oggi' : n <= 30 ? 'Tra ' + n + ' gg' : 'Ok'}</span>`}</div>
    <div class="big">${d ? fmtD(d) : '—'}</div>${k === 'tagliando' && n2(f.tagliandoKm) ? `<div class="small muted">oppure a <span class="num">${num(f.tagliandoKm, 0)}</span> km</div>` : ''}
    <div><button class="btn sm" data-act="rinnova" data-arg="${k}" type="button">${d ? 'Registra rinnovo' : 'Imposta scadenza'}</button></div></div>`; }).join('')}</div>
  <div class="small muted">Le scadenze entro 30 giorni compaiono nel riquadro "Da fare" e, se attivi le notifiche, ti arrivano sul telefono.</div>
`;
}

function inPeriod(d) { if (!d) return false; if (!d.startsWith(String(UI.anYear))) return false; return UI.anMonth === 'all' || d.slice(5, 7) === UI.anMonth; }
function clientiPrincipali(lav, ints) {
  const m = new Map();
  for (const x of [...lav, ...ints]) {
    const k = x.clienteId || normNome(x.cliente); if (!k) continue;
    const r = m.get(k) || { nome: (S.clienti.find(c => c.id === x.clienteId) || {}).nome || x.cliente, id: x.clienteId, n: 0, pz: 0 };
    r.n++; r.pz += n2(x.pezzi); m.set(k, r);
  }
  const top = [...m.values()].sort((a, b) => b.n - a.n || b.pz - a.pz).slice(0, 5);
  if (!top.length) return '';
  const max = top[0].n || 1;
  return `<section class="panel stack"><h3>Clienti principali</h3><div class="bars">${top.map(r => `<div ${r.id ? `role="button" tabindex="0" data-act="editCli" data-id="${r.id}" style="cursor:pointer"` : ''}><div class="bar-l"><span>${esc(r.nome)}</span><span class="num">${r.n} ${r.n === 1 ? 'lavoro' : 'lavori'}${r.pz ? ` · ${num(r.pz, 0)} pz` : ''}</span></div><div class="bar-t"><div class="bar-f" style="width:${r.n / max * 100}%"></div></div></div>`).join('')}</div></section>`;
}
function rAn() {
  const A = IMP().analisi;
  const yrs = [...new Set([TODAY.slice(0, 4), ...S.lavori.map(l => (l.data || '').slice(0, 4)), ...S.interventi.map(i => (i.dataProg || i.data || '').slice(0, 4))].filter(Boolean))].sort().reverse();
  const lav = S.lavori.filter(l => inPeriod(l.data) && l.data <= TODAY);
  const ints = S.interventi.filter(i => i.stato === 'completato' && inPeriod(i.dataProg || i.data));
  const ore = sum(lav, l => l.ore) + sum(ints, i => i.ore);
  return `<div class="row between"><h2>Analisi</h2><button class="btn sm" data-act="setAnalisi" type="button">Scegli statistiche</button></div><div class="row">
    <select id="anY" data-change="anY" aria-label="Anno" class="btn sm">${yrs.map(y => `<option ${+y === UI.anYear ? 'selected' : ''}>${y}</option>`).join('')}</select>
    <select id="anM" data-change="anM" aria-label="Mese" class="btn sm"><option value="all">Tutto l'anno</option>${MESI.map((m, i) => { const v = String(i + 1).padStart(2, '0'); return `<option value="${v}" ${UI.anMonth === v ? 'selected' : ''}>${m}</option>`; }).join('')}</select></div>
  ${A.kpi ? `<div class="kpis">${tile('Pose', lav.length)}${tile('Interventi chiusi', ints.length)}${tile('Ore lavorate', num(ore))}${tile('Pezzi posati', num(sum(lav, l => l.pezzi), 0))}</div>` : ''}
  ${A.lavoro ? statLavoro(lav, ints) : ''}
  ${A.voci ? statVoci(lav, ints) : ''}
  ${A.consumo ? statMateriale(lav, ints) : ''}
  ${A.interventi ? statInterventi() : ''}
  ${A.clienti ? statClienti(lav, ints) : ''}
  ${A.trasferte ? statTrasferte(lav, ints) : ''}
  ${Object.values(A).some(Boolean) ? '' : `<div class="empty">Nessuna statistica scelta. <button class="btn sm" data-act="setAnalisi" type="button">Scegli cosa vedere</button></div>`}`;
}

/* ---------- moduli compilabili ---------- */
// I moduli CASSERO (i PDF originali) sostituiscono i vecchi modelli generici; restano i modelli creati a mano.
const VECCHI_BASE = new Set(MODELLI_BASE.map(b => b.id));
const modelli = () => [
  ...MODELLI_UFFICIALI.filter(m => !m.nascosto),
  ...S.modelli.filter(m => !VECCHI_BASE.has(m.id) && !MODELLI_UFFICIALI.some(u => u.id === m.id)).map(m => ({ ...m, mio: true })),
];
const ufficiale = id => MODELLI_UFFICIALI.find(m => m.id === id);
/** Il modello di un modulo compilato (anche se nascosto o tolto). */
const nomeModelloDi = m => MODELLI_UFFICIALI.find(x => x.id === m.modelloId) || S.modelli.find(x => x.id === m.modelloId) || MODELLI_BASE.find(x => x.id === m.modelloId) || null;
let modCtx = {};
function ctxDa(kind, x) {
  if (kind === 'clienti') return { cliente: x.nome, clienteId: x.id, indirizzo: x.indirizzo, telefono: x.telefono };
  const c = cliDi(x) || {};
  const base = { cliente: x.cliente || '', clienteId: x.clienteId || c.id || '', indirizzo: x.indirizzo || c.indirizzo || '', telefono: x.telefono || c.telefono || '', ore: x.ore, ref: { kind, id: x.id } };
  const sk = separaKm(x.righe);
  base.km = sk.kmTot || ''; base.righe = sk.altre;
  const pv = x.preventivoId && S.preventivi.find(p => p.id === x.preventivoId);
  if (pv) base.rif = 'Preventivo ' + (pv.numero || '');
  // lavoro di un rivenditore: nei moduli va il cliente finale (il riferimento), con i suoi dati se è in rubrica
  if (['rivenditore', 'impresa'].includes(c.tipo) && normNome(x.riferimento) && normNome(x.riferimento) !== normNome(x.cliente)) {
    const cf = trovaCliente(x.riferimento) || {};
    base.finale = { cliente: String(x.riferimento).trim(), telefono: x.telefono || cf.telefono || '', email: cf.email || '', indirizzo: x.indirizzo || cf.indirizzo || '' };
  }
  return kind === 'lavori' ? { ...base, data: x.dataFine || x.data, dataLavoro: x.dataFine || x.data, lavori: x.installato, descrizione: x.installato } : { ...base, data: x.dataProg || x.data, descrizione: x.descrizione };
}
/** Il rapporto di assistenza resta intestato a chi paga (il rivenditore); gli altri moduli al cliente finale. */
const ctxModulo = (modelloId, ctx) => ctx.finale && modelloId !== 'rapporto-assistenza' ? { ...ctx, ...ctx.finale, clienteId: '', perFinale: true } : ctx;
function valoriIniziali(campi, ctx) {
  const v = {};
  for (const c of campi) {
    if (c.valore) v[c.id] = c.valore;
    if (c.auto === 'posatore') v[c.id] = AZ().ragioneSociale;
    else if (c.auto && ctx[c.auto] != null && ctx[c.auto] !== '') v[c.id] = c.auto === 'ore' ? n2(ctx.ore) || '' : ctx[c.auto];
    if (c.tipo === 'data' && !v[c.id]) v[c.id] = ctx.data || TODAY;
  }
  return v;
}
function sheetScegliModello(ctx = {}) {
  modCtx = ctx;
  openSheet('Nuovo modulo', `
    ${ctx.cliente ? `<div class="small muted">Per <b>${esc(ctx.finale?.cliente || ctx.cliente)}</b>${ctx.finale ? ` (cliente di ${esc(ctx.cliente)})` : ''}${ctx.indirizzo ? ' · ' + esc(ctx.indirizzo) : ''}: i dati si compilano da soli.${ctx.finale ? ' Il rapporto di assistenza resta intestato al rivenditore.' : ''}</div>` : ''}
    <div class="stack">${modelli().map(m => `<button type="button" class="modchoice" data-act="modNuovo" data-arg="${esc(m.id)}">${svg('clip2')}<span><b>${esc(m.nome)}</b><small>${esc(m.descr || `${(m.campi || []).length} campi`)}</small></span><span class="go">›</span></button>`).join('')}</div>
    <div class="small muted">I quattro moduli Cassero escono nel PDF identici agli originali, con i dati scritti nelle caselle.</div>
    ${GESTORE() ? '<button type="button" class="btn sm" data-act="modelloNuovo">+ Crea un modello tuo</button>' : ''}`, null);
}
let modEdit = null;
function campoModulo(c, val) {
  const n = 'm_' + c.id;
  switch (c.tipo) {
    case 'titolo': return `<h3 class="modtit">${esc(c.label)}</h3>`;
    case 'nota': return `<p class="modnota small">${esc(c.label)}</p>`;
    case 'testolungo': return F(esc(c.label), `<textarea id="f_${n}" name="${n}">${esc(val || '')}</textarea>`);
    case 'numero': return F(esc(c.label), inp(n, val, 'number'));
    case 'data': return F(esc(c.label), inp(n, val, 'date'));
    case 'scelta': return F(esc(c.label), sel(n, [['', 'Scegli…'], ...(c.opzioni || []).map(o => [o, o])], val || ''));
    case 'check': return tog(n, esc(c.label), !!val);
    case 'si_no': return `<div class="f"><span>${esc(c.label)}</span><div class="seg sino" role="group">${[['si', 'Sì'], ['no', 'No']].map(([k, l]) => `<button type="button" data-act="siNo" data-arg="${k}" data-for="${n}" aria-pressed="${val === k}">${l}</button>`).join('')}</div><input type="hidden" id="f_${n}" name="${n}" value="${esc(val || '')}"></div>`;
    case 'tabella': {
      const cols = c.colonne || ['Voce'];
      const righe = Array.isArray(val) && val.length ? val : [cols.map(() => '')];
      return `<div class="fieldset"><span class="fs-t">${esc(c.label)}</span><div class="mtab" id="tab_${c.id}" style="--cols:${cols.length}"><div class="mtr mth">${cols.map(h => `<span>${esc(h)}</span>`).join('')}<span></span></div>${righe.map(r => rigaTab(cols, r)).join('')}</div><button type="button" class="btn sm" data-act="tabRiga" data-arg="${c.id}">+ Riga</button></div>`;
    }
    case 'firma': return `<div class="firma"><div class="row between"><span class="fs-t">${esc(c.label)}</span><button type="button" class="linkbtn" data-act="firmaCancella" data-arg="${n}">Cancella</button></div><canvas class="pad" data-for="${n}" aria-label="Spazio per la firma"></canvas><input type="hidden" id="f_${n}" name="${n}" value="${esc(val || '')}"><div class="small muted">Tocca il riquadro: si apre in grande, in orizzontale</div></div>`;
    default: return F(esc(c.label), inp(n, val));
  }
}
const rigaTab = (cols, r = []) => `<div class="mtr">${cols.map((h, j) => `<input value="${esc(r[j] || '')}" aria-label="${esc(h)}">`).join('')}<button type="button" data-act="tabRm" aria-label="Togli riga">×</button></div>`;
function sheetModulo(mod, isNew) {
  modEdit = { mod, isNew };
  const firme = (mod.campi || []).filter(c => c.tipo === 'firma');
  openSheet(mod.titolo || 'Modulo', `
    ${campoCliente('mcliente', 'Cliente', mod.cliente)}
    <div class="cliline small" id="cliInfo"></div>
    ${(mod.campi || []).map(c => campoModulo(c, (mod.valori || {})[c.id])).join('')}`,
  async fd => { salvaModulo(fd); toast('Modulo salvato'); }, {
    del: isNew ? null : async () => { store.drop('moduli', mod.id); toast('Modulo eliminato'); },
    extra: `<button type="button" class="btn dark" data-act="modPdf">PDF</button>`,
  });
  aggiornaCliInfoModulo();
  requestAnimationFrame(initFirme);
  if (firme.length) $('#sheetBody').addEventListener('touchmove', e => { if (e.target.classList?.contains('pad')) e.preventDefault(); }, { passive: false });
}
function aggiornaCliInfoModulo() {
  const box = $('#cliInfo'); const el = $('#f_mcliente'); if (!box || !el) return;
  const c = trovaCliente(el.value); box.innerHTML = !el.value.trim() ? '' : c ? `${svg('cli', 'i')} In rubrica · ${tipoCliente(c.tipo)}${c.telefono ? ' · ' + esc(c.telefono) : ''}` : `${svg('cli', 'i')} Cliente nuovo: lo aggiungo alla rubrica quando salvi`;
  box.classList.toggle('nuovo', !c);
}
function salvaModulo(fd) {
  const { mod, isNew } = modEdit;
  const valori = {};
  for (const c of mod.campi || []) {
    const n = 'm_' + c.id;
    if (['titolo', 'nota'].includes(c.tipo)) continue;
    if (c.tipo === 'check') valori[c.id] = !!fd.get(n);
    else if (c.tipo === 'tabella') valori[c.id] = [...document.querySelectorAll(`#tab_${c.id} .mtr:not(.mth)`)].map(r => [...r.querySelectorAll('input')].map(i => i.value.trim())).filter(r => r.some(Boolean));
    else valori[c.id] = String(fd.get(n) ?? '').trim();
  }
  const firme = (mod.campi || []).filter(c => c.tipo === 'firma');
  const cliente = String(fd.get('mcliente') || '').trim();
  const d = { ...stripId(mod), valori, cliente, clienteId: cliente ? assicuraCliente(cliente) : '', stato: firme.length && firme.every(f => valori[f.id]) ? 'firmato' : 'bozza' };
  const dataCampo = (mod.campi || []).find(c => c.tipo === 'data');
  d.data = (dataCampo && valori[dataCampo.id]) || mod.data || TODAY;
  const id = store.put('moduli', isNew ? null : mod.id, d);
  modEdit = { mod: { id, ...d }, isNew: false };
  return modEdit.mod;
}
function initFirme() {
  document.querySelectorAll('canvas.pad').forEach(cv => {
    if (cv.dataset.pronto) return; cv.dataset.pronto = '1';
    const ratio = Math.min(window.devicePixelRatio || 1, 2), w = cv.clientWidth || 300, h = 150;
    cv.width = w * ratio; cv.height = h * ratio;
    const ctx = cv.getContext('2d'); ctx.scale(ratio, ratio);
    const hidden = $('#f_' + cv.dataset.for);
    const pulisci = () => { ctx.fillStyle = cv.dataset.fondo || '#ffffff'; ctx.fillRect(0, 0, w, h); };
    const mostra = () => {
      pulisci();
      if (hidden.value) { const im = new Image(); im.onload = () => { const k = Math.min(w / im.naturalWidth, h / im.naturalHeight); const iw = im.naturalWidth * k, ih = im.naturalHeight * k; ctx.drawImage(im, (w - iw) / 2, (h - ih) / 2, iw, ih); }; im.src = hidden.value; }
      else { ctx.fillStyle = '#9a9a8c'; ctx.font = 'italic 15px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('Tocca per firmare', w / 2, h / 2); }
    };
    mostra();
    cv._pulisci = () => { hidden.value = ''; mostra(); };
    cv._mostra = mostra;
    cv.addEventListener('click', () => apriFirmaGrande(cv, hidden, w / h));
    cv.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); apriFirmaGrande(cv, hidden, w / h); } });
    cv.tabIndex = 0;
  });
}
/** Firma a tutto schermo, in orizzontale: se il telefono è in verticale il riquadro si gira di lato. */
function apriFirmaGrande(piccolo, hidden, R) {
  const fondo = piccolo.dataset.fondo || '#ffffff';
  const ov = document.createElement('div'); ov.className = 'firmafull';
  ov.innerHTML = `<div class="ff-box"><div class="ff-bar"><b>${esc(piccolo.closest('.firma')?.querySelector('.fs-t')?.textContent || 'Firma')}</b><span class="sp"></span><button type="button" class="btn sm" data-ff="pulisci">Cancella</button><button type="button" class="btn sm" data-ff="annulla">Annulla</button><button type="button" class="btn sm primary" data-ff="ok">Fatto</button></div><div class="ff-area"><canvas></canvas></div></div>`;
  document.body.appendChild(ov);
  const box = ov.querySelector('.ff-box'), area = ov.querySelector('.ff-area'), cv = ov.querySelector('canvas'), ctx = cv.getContext('2d');
  let tratti = [], base = null, girato = false, W = 0, H = 0;
  if (hidden.value) { base = new Image(); base.onload = () => disegna(); base.src = hidden.value; }
  const spessore = () => Math.max(3, H * 0.024);
  function disegna() {
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = fondo; ctx.fillRect(0, 0, cv.width, cv.height);
    const r = cv.width / W; ctx.setTransform(r, 0, 0, r, 0, 0);
    if (base?.complete && base.naturalWidth) ctx.drawImage(base, 0, 0, W, H);
    ctx.lineWidth = spessore(); ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = '#14181b';
    for (const t of tratti) { ctx.beginPath(); t.forEach(([x, y], i) => i ? ctx.lineTo(x * W, y * H) : ctx.moveTo(x * W, y * H)); if (t.length === 1) ctx.lineTo(t[0][0] * W + .1, t[0][1] * H); ctx.stroke(); }
  }
  function impagina() {
    const vw = window.innerWidth, vh = window.innerHeight;
    girato = vh > vw; // in verticale giro il riquadro di lato
    const bw = girato ? vh : vw, bh = girato ? vw : vh;
    box.style.width = bw + 'px'; box.style.height = bh + 'px';
    box.style.transform = girato ? `translate(${vw}px, 0) rotate(90deg)` : 'none';
    const bar = ov.querySelector('.ff-bar').offsetHeight;
    const aw = bw - 24, ah = bh - bar - 24;
    W = Math.floor(Math.min(aw, ah * R)); H = Math.floor(W / R);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    cv.style.width = W + 'px'; cv.style.height = H + 'px'; cv.width = W * dpr; cv.height = H * dpr;
    area.style.height = ah + 'px';
    disegna();
  }
  // coordinate del dito dentro il riquadro (anche quando è girato)
  const punto = e => {
    const r = cv.getBoundingClientRect();
    const x = girato ? (e.clientY - r.top) : (e.clientX - r.left), y = girato ? (r.right - e.clientX) : (e.clientY - r.top);
    return [Math.max(0, Math.min(1, x / W)), Math.max(0, Math.min(1, y / H))];
  };
  let attivo = null;
  cv.addEventListener('pointerdown', e => { attivo = [punto(e)]; tratti.push(attivo); cv.setPointerCapture?.(e.pointerId); disegna(); e.preventDefault(); });
  cv.addEventListener('pointermove', e => { if (!attivo) return; const ev = e.getCoalescedEvents ? e.getCoalescedEvents() : [e]; for (const x of ev.length ? ev : [e]) attivo.push(punto(x)); disegna(); e.preventDefault(); });
  ['pointerup', 'pointercancel'].forEach(t => cv.addEventListener(t, () => { attivo = null; }));
  ov.addEventListener('touchmove', e => e.preventDefault(), { passive: false });
  const chiudi = () => { window.removeEventListener('resize', impagina); ov.remove(); try { screen.orientation?.unlock?.(); } catch {} };
  ov.addEventListener('click', e => {
    const a = e.target.closest('[data-ff]')?.dataset.ff; if (!a) return;
    if (a === 'pulisci') { tratti = []; base = null; disegna(); }
    if (a === 'annulla') chiudi();
    if (a === 'ok') {
      if (!tratti.length && !base) hidden.value = '';
      else {
        // ritaglio la firma attorno al tratto, così nel PDF riempie il riquadro e si legge bene
        let sx = 0, sy = 0, sw = W, sh = H;
        if (!base && tratti.length) {
          const xs = tratti.flat().map(p => p[0] * W), ys = tratti.flat().map(p => p[1] * H), m = spessore() * 2;
          sx = Math.max(0, Math.min(...xs) - m); sy = Math.max(0, Math.min(...ys) - m);
          sw = Math.min(W, Math.max(...xs) + m) - sx; sh = Math.min(H, Math.max(...ys) + m) - sy;
          // non più stretta del riquadro del PDF (circa 5,7 : 1) né più alta che larga di troppo
          const minW = sh * 1.2; if (sw < minW) { sx = Math.max(0, sx - (minW - sw) / 2); sw = Math.min(W - sx, minW); }
        }
        const d = cv.width / W, kk = Math.min(900 / sw, 400 / sh);
        const out = document.createElement('canvas'); out.width = Math.round(sw * kk); out.height = Math.round(sh * kk);
        const o = out.getContext('2d'); o.fillStyle = fondo; o.fillRect(0, 0, out.width, out.height);
        o.drawImage(cv, sx * d, sy * d, sw * d, sh * d, 0, 0, out.width, out.height);
        hidden.value = out.toDataURL('image/jpeg', 0.8);
      }
      piccolo._mostra?.(); chiudi();
    }
  });
  window.addEventListener('resize', impagina);
  try { screen.orientation?.lock?.('landscape').catch(() => {}); } catch {}
  impagina();
}

const hashTesto = t => { let h = 5381; for (const c of String(t)) h = (h * 33 + c.charCodeAt(0)) >>> 0; return h.toString(36); };
const pubGenerico = (nome, x = {}, cartella = 'documenti') => ({ x, chiave: `pdf-${hashTesto(nome)}`, cartella, titolo: String(nome).replace(/\.pdf$/i, ''), data: TODAY });
/* ---------- Link di firma per il cliente finale: lo apre senza accesso, firma, il PDF firmato torna qui ---------- */
let FIRMA_CTX = null;
const NOME_TIPO_FIRMA = { preventivo: 'il preventivo', rapporto: 'il rapporto', consuntivo: 'il consuntivo', modulo: 'il modulo' };
const recordFirma = (kind, id) => (S[kind] || []).find(x => x.id === id);
const urlLinkFirma = t => new URL('firma.html#' + t, location.href.split('#')[0]).href;
async function ultimoLinkFirma(f) {
  const q = cols => store.tabella('link_firma').select(cols).eq('rif_kind', f.kind).eq('rif_id', f.id).eq('tipo', f.tipo).order('creato', { ascending: false }).limit(1);
  let { data, error } = await q('id,creato,scade,annullato,firmato,firma_nome,ritirato,firmato_path,titolo,chiedi_fattura,dati_fattura');
  if (error && /column/i.test(error.message || '')) ({ data, error } = await q('id,creato,scade,annullato,firmato,firma_nome,ritirato,firmato_path,titolo'));   // script dei dati fattura non ancora lanciato
  if (error) throw error;
  return data?.[0] || null;
}
async function boxLinkFirma(nuovo = '') {
  const box = $('#linkBox'), f = pdfCorrente?.firma; if (!box || !f) return;
  if (!GESTORE() || store.st.mode === 'demo') { box.innerHTML = ''; return; }
  let l = null;
  try { l = await ultimoLinkFirma(f); }
  catch (e) { box.innerHTML = /relation|does not exist|schema cache/i.test(e.message || '') ? '<div class="small muted">Il link di firma per il cliente non è ancora attivo: serve lo script link_firma.sql.</div>' : ''; return; }
  const scaduto = l && !l.firmato && new Date(l.scade) < new Date(), attivo = l && !l.firmato && !l.annullato && !scaduto;
  const x = recordFirma(f.kind, f.id), tel = x ? telefoni(x) : [];
  const spuntaFatt = `<label class="check small"><input type="checkbox" id="lfFatt" ${mancaFattura(f.kind, x) ? 'checked' : ''}> Chiedi anche i dati per la fattura <span class="muted">(spunta solo se non li hai già)</span></label>`;
  const msg = u => `Buongiorno, le invio ${NOME_TIPO_FIRMA[f.tipo]} da firmare: ${f.titolo}. Lo può leggere e firmare da qui (vale 15 giorni): ${u}`;
  let h = `<div class="fieldset"><span class="fs-t">Firma del cliente a distanza</span>`;
  if (l?.firmato) {
    h += `<div class="small"><span class="chip ok">Firmato</span> da <b>${esc(l.firma_nome)}</b> il ${esc(quandoIt(l.firmato))}.</div>
      ${l.dati_fattura ? `<div class="small"><b>Dati per la fattura</b> (già nella rubrica): ${esc(testoFattura(l.dati_fattura).join(' · '))}</div>` : ''}
      ${l.ritirato && l.firmato_path ? `<button type="button" class="btn primary" data-act="linkFirmaCopia" data-arg="${esc(l.firmato_path)}">Invia la copia firmata (Mail, WhatsApp…)</button>` : '<div class="small muted">Sto salvando il PDF firmato…</div>'}
      ${spuntaFatt}<button type="button" class="linkbtn small" data-act="linkFirmaCrea">Fai firmare di nuovo (crea un link nuovo)</button>`;
    if (!l.ritirato) setTimeout(() => ritiraFirmeLink(true).then(() => boxLinkFirma()), 0);
  } else if (attivo) {
    h += `<div class="small"><span class="chip warn">In attesa della firma</span>${l.chiedi_fattura ? ' (con i dati per la fattura)' : ''} Link creato il ${esc(fmtD(l.creato.slice(0, 10)))}, vale fino al ${esc(fmtD(new Date(l.scade).toISOString().slice(0, 10)))}.</div>`;
    if (nuovo) {
      const u = urlLinkFirma(nuovo);
      h += `<div class="small" style="word-break:break-all"><a href="${esc(u)}" target="_blank" rel="noopener">${esc(u)}</a></div>
        <div class="row">${tel.map(t => `<a class="btn sm" href="https://wa.me/${telWa(t.n)}?text=${encodeURIComponent(msg(u))}" target="_blank" rel="noopener">${svg('chat', 'i')} WhatsApp${t.chi ? ' ' + esc(t.chi.toLowerCase()) : ' ' + esc(t.n)}</a>`).join('')}
        <button type="button" class="btn sm" data-act="linkFirmaManda" data-arg="${esc(u)}">Invia in altro modo</button><button type="button" class="btn sm" data-act="linkFirmaCopiaLink" data-arg="${esc(u)}">Copia il link</button></div>`;
    } else h += '<div class="small muted">Il link si può vedere solo quando lo crei: se il cliente non lo trova più, crea un link nuovo (quello vecchio smette di funzionare).</div>';
    h += `${spuntaFatt}<div class="row"><button type="button" class="btn sm" data-act="linkFirmaCrea">Crea un link nuovo</button><button type="button" class="btn sm" data-act="linkFirmaAnnulla" data-id="${esc(l.id)}">Annulla il link</button></div>`;
  } else {
    h += `<div class="small muted">${l?.annullato ? 'Il link di prima è annullato. ' : scaduto ? 'Il link di prima è scaduto. ' : ''}Mandi al cliente un link: lo apre dal telefono o dal computer, senza app e senza password, legge e firma. Il PDF firmato arriva qui da solo. Il link vale 15 giorni.</div>
      ${spuntaFatt}<button type="button" class="btn primary" data-act="linkFirmaCrea">Link per la firma del cliente</button>`;
  }
  box.innerHTML = h + '</div>';
}
async function creaLinkFirma(b) {
  const f = pdfCorrente?.firma; if (!f || !pdfCorrente.bytes) return;
  if (b) { b.disabled = true; b.textContent = 'Preparo il link…'; }
  try {
    const bytes = pdfCorrente.bytes, hash = await sha256(bytes);
    const path = await store.caricaFisso(`link-firma/${f.kind}-${f.id}-${Date.now().toString(36)}.pdf`, new Blob([bytes], { type: 'application/pdf' }));
    const url = await store.urlLungo(path, 15 * 86400 + 3600);
    const chiedi = !!$('#lfFatt')?.checked;
    const t = await store.rpc('crea_link_firma', { tipo: f.tipo, rif_kind: f.kind, rif_id: f.id, titolo: f.titolo, cliente: f.cliente || '', pdf_path: path, pdf_url: url, pdf_hash: hash, ...(chiedi ? { chiedi_fattura: true } : {}) });
    segnaInviatoLink(f);
    await boxLinkFirma(t);
    toast('Link pronto: mandalo al cliente');
  } catch (e) {
    console.warn(e);
    toast(/find the function|schema cache|does not exist/i.test(e.message || '') ? 'Il link di firma non è ancora attivo: serve lo script link_firma.sql' : e.userMsg || 'Non sono riuscito a creare il link: controlla la rete e riprova');
    if (b) { b.disabled = false; b.textContent = 'Link per la firma del cliente'; }
  }
}
/** Il cliente in rubrica del documento (per i dati della fattura). */
function clienteDiFirma(kind, x) {
  if (!x) return null;
  const id = x.clienteId, nome = kind === 'preventivi' ? x.cliente?.nome : x.cliente;
  return (id && S.clienti.find(c => c.id === id)) || trovaCliente(nome) || null;
}
/** Mancano i dati per la fattura? (codice fiscale / P. IVA o indirizzo) */
function mancaFattura(kind, x) {
  const c = clienteDiFirma(kind, x), pc = kind === 'preventivi' ? x?.cliente || {} : {};
  if (c && c.tipo && c.tipo !== 'finale') return false;   // rivenditori e imprese: i dati li hai già
  return !String(c?.piva || pc.piva || '').trim() || !String(c?.indirizzo || pc.indirizzo || '').trim();
}
/** Dati per la fattura scritti dal cliente sul link: vanno nella rubrica (e nel preventivo). */
function salvaDatiFattura(l, x) {
  const f = l.dati_fattura; if (!f) return;
  const ind = [f.indirizzo, [f.cap, f.citta, f.provincia ? `(${f.provincia})` : ''].filter(Boolean).join(' ')].filter(Boolean).join(', ');
  const nuovi = { piva: f.codice, indirizzo: ind, ...(f.email ? { email: f.email } : {}), ...(f.sdi ? { sdi: f.sdi } : {}), fatturaDaLink: l.firmato.slice(0, 10) };
  const c = clienteDiFirma(l.rif_kind, x);
  let cid = c?.id;
  if (c) store.put('clienti', c.id, { ...stripId(c), ...nuovi, ...(f.intestatario && f.intestatario.toLowerCase() !== String(c.nome || '').toLowerCase() ? { intestazioneFattura: f.intestatario } : {}) });
  else cid = store.put('clienti', null, { nome: f.intestatario || l.firma_nome, tipo: 'finale', telefono: x?.telefono || '', ...nuovi });
  return cid;
}
/** Link creato = documento mandato al cliente: il preventivo passa a «Inviato», il consuntivo a «Da accettare». */
const eConsuntivo = (tipo, x) => tipo === 'consuntivo' || (tipo === 'rapporto' && !!x?.consRap);
function segnaInviatoLink(f) {
  const x = recordFirma(f.kind, f.id); if (!x) return;
  if (f.kind === 'preventivi' && (x.stato || 'bozza') === 'bozza') store.put('preventivi', x.id, { ...stripId(x), stato: 'inviato', dataInvio: x.dataInvio || TODAY });
  else if (['lavori', 'interventi'].includes(f.kind) && eConsuntivo(f.tipo, x) && ['da_cons', 'inv'].includes(x.amm || 'da_cons')) store.put(f.kind, x.id, { ...stripId(x), amm: 'acc' });
}
/** «Allega all'intervento / alla posa»: il PDF del rapporto va nei Documenti della scheda (sostituisce il rapporto non firmato di prima). */
async function allegaRapporto(b) {
  const f = pdfCorrente?.firma, x = f && recordFirma(f.kind, f.id); if (!x || !pdfCorrente.bytes) return;
  if (store.st.mode === 'demo') { toast('In modalità prova i file non si salvano'); return; }
  b.disabled = true; b.textContent = 'Allego…';
  try {
    const nome = pdfCorrente.file.name, path = await store.caricaFisso(`rapporti/${f.kind}-${f.id}-${Date.now().toString(36)}.pdf`, new Blob([pdfCorrente.bytes], { type: 'application/pdf' }));
    const cur = recordFirma(f.kind, f.id);
    const tenuti = (cur.allegati || []).filter(a => !(a.rapporto && !a.firmatario));
    store.put(f.kind, f.id, { ...stripId(cur), allegati: [...tenuti, { nome, path, tipo: 'application/pdf', data: TODAY, rapporto: true }] });
    b.textContent = '✓ Allegato'; toast(`Rapporto allegato: lo trovi nei Documenti ${f.kind === 'lavori' ? 'della posa' : 'dell\'intervento'}`);
  } catch (e) { console.warn(e); b.disabled = false; b.textContent = 'Riprova ad allegare'; toast('Non sono riuscito ad allegarlo: controlla la rete'); }
}
/** Rapporto usato come consuntivo e accettato (dal rivenditore o col link): va nei Documenti della scheda ed esce dalla cartella «Rapporti di cantiere». */
let archivioInCorso = false, ultimoArchivio = 0;
async function archiviaRapportiAccettati() {
  if (!GESTORE() || store.st.mode === 'demo' || !navigator.onLine || archivioInCorso || Date.now() - ultimoArchivio < 120000) return;
  ultimoArchivio = Date.now();
  const L = [...S.lavori.map(x => ['lavori', x]), ...S.interventi.map(x => ['interventi', x])].filter(([, x]) => x.consRap && x.esitoCons?.esito === 'accettato' && !x.rapArchiviato);
  if (!L.length) return;
  archivioInCorso = true;
  try {
    for (const [kind, x] of L.slice(0, 10)) {
      const { data: righe, error } = await store.tabella('documenti_cliente').select('id,path,firma_path,titolo').like('id', `rap-${x.id}-%`);
      if (error) continue;
      const firmato = x.consFirmaRiv?.path || (righe || []).find(r => r.firma_path)?.firma_path, path = firmato || (righe || [])[0]?.path;
      const cur = S[kind].find(y => y.id === x.id); if (!cur) continue;
      const all = [...(cur.allegati || [])];
      if (path && !all.some(a => a.path === path)) all.push({ nome: `${nomeDoc('Rapporto', rifDi(cur), cur.cliente)}${firmato ? ' - firmato' : ''}.pdf`, path, tipo: 'application/pdf', data: TODAY, rapporto: true, ...(firmato ? { firmatario: cur.esitoCons?.chi || '' } : {}) });
      if ((righe || []).length) { const { error: e2 } = await store.tabella('documenti_cliente').delete().in('id', righe.map(r => r.id)); if (e2) continue; }
      store.put(kind, x.id, { ...stripId(cur), allegati: all, rapArchiviato: TODAY });
    }
  } finally { archivioInCorso = false; }
}
/* Ritiro delle firme: per ogni documento firmato dal cliente creo il PDF firmato, lo salvo e lo attacco al suo documento. */
let ritiroInCorso = false, ultimoRitiro = 0;
async function ritiraFirmeLink(forza = false) {
  if (!GESTORE() || store.st.mode === 'demo' || !navigator.onLine || ritiroInCorso) return;
  if (!forza && Date.now() - ultimoRitiro < 120000) return;
  ritiroInCorso = true; ultimoRitiro = Date.now();
  try {
    const { data, error } = await store.tabella('link_firma').select('*').not('firmato', 'is', null).eq('ritirato', false).limit(10);
    if (error) return;
    for (const l of data || []) {
      try {
        const orig = await bytesDi(l.pdf_path);
        const out = await pdfFirmatoLink(orig, { titolo: l.titolo, firmatario: l.firma_nome, firmato: l.firmato, hash: l.pdf_hash, firmaJpeg: jpegDaDataUrl(l.firma_jpeg), azienda: AZ().ragioneSociale, fattura: l.dati_fattura });
        const nome = `${String(l.titolo || 'Documento').replace(/[\\/:*?"<>|]+/g, '-')} - firmato.pdf`;
        const path = await store.caricaFisso(`firmati/${l.id}.pdf`, new Blob([out], { type: 'application/pdf' }));
        const giorno = new Date(l.firmato).toLocaleDateString('sv-SE', { timeZone: 'Europe/Rome' });
        const file = { nome, path, tipo: 'application/pdf', data: giorno, firmatario: l.firma_nome, via: 'link' };
        let x = recordFirma(l.rif_kind, l.rif_id);
        const cidFatt = l.dati_fattura ? salvaDatiFattura(l, x) : null;
        x = recordFirma(l.rif_kind, l.rif_id);
        const f = l.dati_fattura, conCli = cidFatt && x && !x.clienteId ? { clienteId: cidFatt } : {};
        if (x && l.rif_kind === 'preventivi') store.put('preventivi', x.id, { ...stripId(x), ...conCli, stato: 'accettato', firmato: file,
          ...(f ? { cliente: { ...(x.cliente || {}), piva: f.codice, indirizzo: [f.indirizzo, [f.cap, f.citta, f.provincia ? `(${f.provincia})` : ''].filter(Boolean).join(' ')].filter(Boolean).join(', '), ...(f.email ? { email: f.email } : {}) } } : {}) });
        else if (x && l.rif_kind === 'moduli') store.put('moduli', x.id, { ...stripId(x), stato: 'firmato', firmatoLink: file });
        else if (x) {
          const d = { ...stripId(x), ...conCli, allegati: [...(x.allegati || []).filter(a => a.path !== path), file] };
          // consuntivo (o rapporto usato come consuntivo) firmato = accettato: passa in «Da fatturare»
          if (eConsuntivo(l.tipo, x)) {
            const quando = new Date(l.firmato).toLocaleString('sv-SE', { timeZone: 'Europe/Rome' }).slice(0, 16).replace(' ', 'T');
            d.esitoCons = { esito: 'accettato', chi: l.firma_nome, quando, via: 'link' };
            d.consFirmaRiv = { path, firmatario: l.firma_nome, quando, via: 'link' };
            if (['da_cons', 'inv', 'acc'].includes(x.amm || 'da_cons')) d.amm = 'cons';
          }
          store.put(l.rif_kind, x.id, d);
        }
        const { error: e2 } = await store.tabella('link_firma').update({ ritirato: true, firmato_path: path }).eq('id', l.id);
        if (e2) throw e2;
        toast(`${l.firma_nome} ha firmato ${NOME_TIPO_FIRMA[l.tipo] || 'il documento'}: il PDF firmato è salvato${l.dati_fattura ? ' e i dati per la fattura sono nella rubrica' : ''}`);
      } catch (e) { console.warn('ritiro firma', e); }
    }
  } finally { ritiroInCorso = false; }
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) ritiraFirmeLink(); });
function mostraPdf(bytes, nome, titolo, indietro, pub, firma = null) {
  if (!pub && GESTORE() && !['Listino', 'Documento', 'Copia firmata'].includes(titolo)) pub = pubGenerico(nome);
  const file = new File([bytes], nome, { type: 'application/pdf' });
  if (pdfCorrente?.url) URL.revokeObjectURL(pdfCorrente.url);
  pdfCorrente = { file, url: URL.createObjectURL(file), indietro, bytes, pub, firma: firma && { ...firma, titolo: firma.titolo || nome.replace(/\.pdf$/i, '') } };
  if (pub && GESTORE() && store.st.mode !== 'demo') setTimeout(() => boxPubblica(), 0);
  if (pdfCorrente.firma) setTimeout(() => boxLinkFirma(), 0);
  let share = false; try { share = !!(navigator.canShare && navigator.canShare({ files: [file] })); } catch {}
  openSheet(titolo, `
    <div class="pdfready">${svg('doc')}<div><b>${esc(nome)}</b><div class="small muted">${num(bytes.length / 1024, 0)} KB</div></div></div>
    <div class="stack">
      ${share ? `<button type="button" class="btn primary" data-act="pdfShare">Invia o salva (WhatsApp, Mail, File…)</button>` : ''}
      <a class="btn ${share ? '' : 'primary'}" href="${pdfCorrente.url}" target="_blank" rel="noopener">Apri il PDF</a>
      <button type="button" class="btn" data-act="pdfDown">Scarica sul dispositivo</button>
    </div>
    ${pdfCorrente.firma?.tipo === 'rapporto' && GESTORE() ? `<div class="row"><button type="button" class="btn" data-act="rapAllega">${svg('clip', 'i')} Allega ${pdfCorrente.firma.kind === 'lavori' ? 'alla posa' : 'all\'intervento'}</button></div>` : ''}
    <div id="linkBox" class="stack"></div>
    <div id="pubBox" class="stack"></div>`, null, { extra: indietro ? '<button type="button" class="btn" data-act="pdfBack">‹ Torna indietro</button>' : '' });
}
/** Nel foglio del PDF: «Metti nell'area di …» per i rivenditori a cui appartiene il documento. */
function pubModulo(mod, nomeModello) {
  const lav = mod.ref?.id ? (S.lavori.find(x => x.id === mod.ref.id) || S.interventi.find(x => x.id === mod.ref.id)) : null;
  const rif = lav ? rifDi(lav) : '';
  return { x: lav || { cliente: mod.cliente, clienteId: mod.clienteId }, chiave: `mod-${mod.id}`, cartella: 'moduli',
    titolo: nomeDoc(mod.titolo || nomeModello || 'Modulo', rif, mod.cliente),
    data: mod.data || TODAY, lavoro_id: lav?.id || null, kind: lav ? (S.lavori.includes(lav) ? 'lavori' : 'interventi') : null };
}
async function boxPubblica() {
  const pub = pdfCorrente?.pub, box = $('#pubBox'); if (!pub || !box) return;
  if (navigator.onLine) await caricaAccessi(true).catch(() => {});
  const tutti = gruppiRiv();
  const suoi = new Set(rivDiLavoro(pub.x || {}).map(m => chiaveGruppo(m)));
  if (pub.rivId) { const g = gruppoDi(pub.rivId); if (g) suoi.add(g.key); }   // il rivenditore che ha fatto la richiesta
  const rivs = tutti.filter(g => suoi.has(g.key));
  if (!$('#pubBox') || !tutti.length) return;
  const voce = g => `<button type="button" class="btn" data-act="pdfPubblica" data-id="${esc(g.primo)}">${svg('folder', 'i')} Metti nella cartella di ${esc(g.nome)}${g.membri.length > 1 ? ` <small>(${g.membri.length} accessi)</small>` : ''}</button>`;
  $('#pubBox').innerHTML = `<div class="fs-t">Area riservata del rivenditore</div>
    ${rivs.map(voce).join('')}
    ${tutti.length > rivs.length ? `<details><summary class="small muted">${rivs.length ? 'Altri rivenditori' : 'Scegli il rivenditore'}</summary><div class="stack">${tutti.filter(m => !rivs.includes(m)).map(voce).join('')}</div></details>` : ''}
    <div class="small muted">Lo trova in «I tuoi documenti», in PDF non modificabile. Chi ha più accessi ha una sola cartella: lo vedono tutti.</div>`;
}
/** Cartella di un modulo compilato: il tipo di modulo e, dentro, il rivenditore (cliente) per cui è stato fatto. */
const cartModulo = m => { const md = nomeModelloDi(m); return md ? 'id:' + md.id : 't:' + String(m.titolo || 'Modulo').trim(); };
const nomeCartModulo = m => nomeModelloDi(m)?.nome || String(m.titolo || 'Modulo').trim();
function cliModulo(m) {
  const lav = m.ref?.id ? (S.lavori.find(x => x.id === m.ref.id) || S.interventi.find(x => x.id === m.ref.id)) : null;
  const c = (m.clienteId && S.clienti.find(x => x.id === m.clienteId)) || (lav?.clienteId && S.clienti.find(x => x.id === lav.clienteId)) || trovaCliente(m.cliente || lav?.cliente);
  const nome = c?.nome || m.cliente || lav?.cliente || '';
  return { k: c ? 'c:' + c.id : nome ? 'n:' + normNome(nome) : '-', nome: nome || 'Senza cliente' };
}
function rModuli() {
  const L = [...S.moduli].sort((a, b) => String(b.data).localeCompare(String(a.data)));
  const tipi = new Map(); for (const m of L) { const k = cartModulo(m); if (!tipi.has(k)) tipi.set(k, { k, nome: nomeCartModulo(m), L: [] }); tipi.get(k).L.push(m); }
  const t = UI.modT && tipi.get(UI.modT), clis = new Map();
  if (t) for (const m of t.L) { const c = cliModulo(m); if (!clis.has(c.k)) clis.set(c.k, { ...c, L: [] }); clis.get(c.k).L.push(m); }
  const c = t && UI.modC && clis.get(UI.modC);
  const cartella = (act, arg, nome, n, sub = '') => `<button type="button" class="card folderc" data-act="${act}" data-arg="${esc(arg)}">${svg('folder')}<span class="mid"><b>${esc(nome)}</b>${sub ? `<span class="small muted">${esc(sub)}</span>` : ''}</span><span class="chip">${n}</span><span class="go">›</span></button>`;
  const card = m => `<div class="card" role="button" tabindex="0" data-act="editMod" data-id="${m.id}"><div class="row between"><span class="t">${esc(m.titolo)}</span><span class="chip ${m.stato === 'firmato' ? 'ok' : ''}">${m.stato === 'firmato' ? 'Firmato' : 'Da firmare'}</span></div><div class="small muted">${esc(m.cliente || 'Senza cliente')} · ${fmtD(m.data, { day: 'numeric', month: 'short', year: 'numeric' })}${m.autoreNome ? ' · compilato da ' + esc(m.autoreNome) : ''}</div></div>`;
  const ultimo = X => X.length ? 'ultimo ' + fmtD(X[0].data, { day: 'numeric', month: 'short', year: 'numeric' }) : '';
  const scelti = c ? c.L : t ? t.L : L;
  const esporta = store.st.mode !== 'demo' && scelti.length ? `<button class="btn sm" data-act="modEsporta" type="button">${svg('folder', 'i')} Metti ${scelti.length === 1 ? 'il modulo' : `tutti (${scelti.length})`} nelle cartelle dei rivenditori</button>` : '';
  const percorso = t ? `<div class="crumbs small"><button type="button" class="linkbtn" data-act="modVai" data-arg="">Tutti i moduli</button> › ${c ? `<button type="button" class="linkbtn" data-act="modVai" data-arg="${esc(t.k)}">${esc(t.nome)}</button> › <b>${esc(c.nome)}</b>` : `<b>${esc(t.nome)}</b>`}</div>` : '';
  const corpo = c ? c.L.map(card).join('')
    : t ? [...clis.values()].sort((a, b) => a.nome.localeCompare(b.nome)).map(x => cartella('modCli', x.k, x.nome, x.L.length, ultimo(x.L))).join('')
    : [...tipi.values()].sort((a, b) => a.nome.localeCompare(b.nome)).map(x => cartella('modVai', x.k, x.nome, x.L.length, ultimo(x.L))).join('')
      || `<div class="empty"><b>Nessun modulo compilato.</b><span class="small">Rapporto di assistenza, scheda di manutenzione, verbale di fine cantiere e consenso foto e video: si compilano qui, si firmano sullo schermo e diventano il tuo PDF.</span></div>`;
  return `<div class="row between"><h2>Moduli</h2><button class="btn primary" data-act="modScegli" type="button">${svg('plus')} Nuovo</button></div>
  <section class="stack"><div class="row between"><h3>Compilati</h3>${esporta}</div>
    ${percorso}
    ${!t && L.length ? '<div class="small muted">Divisi per modulo e, dentro, per rivenditore.</div>' : ''}
    ${corpo}
  </section>
  ${t ? '' : `  <section class="stack"><div class="row between"><h3>Modelli</h3><button class="btn sm" data-act="modelloNuovo" type="button">${svg('plus')} Modello</button></div>
    <div class="panel">${modelli().map(m => `<div class="list-line"><div><b>${esc(m.nome)}</b><div class="small muted">${m.ufficiale ? 'Modulo Cassero · grafica originale' : `${(m.campi || []).length} campi · creato da te`}</div></div>${m.ufficiale ? `<button class="btn sm" data-act="modNuovo" data-arg="${esc(m.id)}" type="button">Compila</button>` : `<button class="btn sm" data-act="editModello" data-arg="${esc(m.id)}" type="button">Modifica</button>`}</div>`).join('')}</div>
  </section>`}`;
}
/** Mette nelle cartelle dei rivenditori tutti i moduli scelti (quelli dei clienti che non hanno l'accesso restano fuori). */
async function esportaModuli(L) {
  await caricaAccessi(true).catch(() => {});
  if (!gruppiRiv().length) { toast('Nessun rivenditore con accesso'); return; }
  await caricaImmagini();
  let ok = 0, senza = 0, err = 0;
  for (const [i, m] of L.entries()) {
    const pub = pubModulo(m, nomeCartModulo(m));
    const G = [...new Set(rivDiLavoro(pub.x || {}).map(r => gruppoDi(r.user_id)?.primo).filter(Boolean))];
    if (!G.length) { senza++; continue; }
    toast(`Preparo ${i + 1} di ${L.length}…`);
    try {
      const md = ufficiale(m.modelloId);
      const bytes = md ? creaModuloUfficiale({ mod: m, modello: md, sfondo: await sfondoModulo(md.id) }) : creaModulo({ mod: { ...m, clienteDati: trovaCliente(m.cliente) || {} }, azienda: AZ(), immagini: IMG });
      await pubblicaPdf({ ...pub, bytes }, G); ok++;
    } catch (e) { console.warn(e); err++; }
  }
  RAPP.lista = null;
  toast([ok ? `${ok} ${ok === 1 ? 'modulo messo' : 'moduli messi'} nelle cartelle` : 'Nessun modulo messo nelle cartelle', senza ? `${senza} di clienti senza accesso` : '', err ? `${err} non riusciti: riprova` : ''].filter(Boolean).join(' · '));
}

/* ---------- moduli CASSERO (PDF originali) ---------- */
const SFONDI = {};
async function sfondoModulo(id) {
  if (SFONDI[id]) return SFONDI[id];
  try { const r = await fetch(`moduli/${id}.jpg`); if (r.ok) SFONDI[id] = new Uint8Array(await r.arrayBuffer()); } catch {}
  return SFONDI[id];
}
const piuAnno = d => { const [y, m, g] = String(d || TODAY).split('-'); return `${+y + 1}-${m}-${g}`; };
const comuneDa = ind => { const p = String(ind || '').split(',').map(x => x.trim()).filter(Boolean); if (p.length < 2) return ''; return p[p.length - 1].replace(/\b\d{5}\b/, '').replace(/\(\s*[A-Z]{2}\s*\)|\b[A-Z]{2}$/, '').trim(); };
/** Dati del cliente in rubrica, divisi come vogliono i moduli. */
function datiCliente(c) {
  if (!c) return {};
  const pi = String(c.piva || '').trim(), sd = String(c.sdi || '').trim();
  return { telefono: c.telefono, email: c.email, indirizzo: c.indirizzo, cf: /^[A-Z]{6}\d{2}[A-Z]\d{2}[A-Z]\d{3}[A-Z]$/i.test(pi) ? pi.toUpperCase() : '', piva: /^[A-Z]{6}\d{2}/i.test(pi) ? '' : pi, sdi: sd.includes('@') ? '' : sd, pec: sd.includes('@') ? sd : '' };
}
function valoriUfficiali(m, ctx0) {
  const ctx = ctxModulo(m.id, ctx0);
  const c = ctx.perFinale ? datiCliente(trovaCliente(ctx.cliente)) : datiCliente(ctx.clienteId ? S.clienti.find(x => x.id === ctx.clienteId) : trovaCliente(ctx.cliente));
  const x = { ...c, ...Object.fromEntries(Object.entries(ctx).filter(([, v]) => v != null && v !== '')) };
  const auto = {
    data: x.data || TODAY, oggi: TODAY, dataLavoro: x.dataLavoro || '', traUnAnno: piuAnno(x.data || TODAY), comune: comuneDa(x.indirizzo),
    pezzi: (x.righe || []).filter(r => (r.unita || 'pz') === 'pz').reduce((a, r) => a + n2(r.qta), 0) || '',
  };
  const v = {};
  for (const f of campiUfficiali(m)) {
    if (f.def) v[f.n] = f.def;
    if (!f.auto) continue;
    const val = f.auto in auto ? auto[f.auto] : x[f.auto];
    if (val != null && val !== '') v[f.n] = String(val);
  }
  if (x.km) v._km = String(x.km);
  // prodotti della posa nelle righe del verbale
  const pref = ['verbale-collaudo', 'verbale-installazione'].includes(m.id) ? 'prod' : m.id === 'scheda-manutenzione' ? 'serr' : '';
  if (pref) (x.righe || []).slice(0, 4).forEach((r, i) => { v[`${pref}${i + 1}_qta`] = n2(r.qta) ? String(n2(r.qta)) : ''; v[`${pref}${i + 1}_note`] = r.descr || ''; });
  if (m.id === 'rapporto-assistenza') calcolaRapporto(v);
  return v;
}
const euro2 = x => (Math.round(x * 100) / 100).toFixed(2).replace('.', ',');
const leggiEuro = s => { const x = parseFloat(String(s || '').replace(/\./g, (m, i, t) => t.includes(',') ? '' : m).replace(',', '.')); return isFinite(x) ? x : 0; };
const minuti = h => { const m = String(h || '').match(/^(\d{1,2}):(\d{2})/); return m ? +m[1] * 60 + +m[2] : null; };
/** Rapporto: tempo dall'orario, manodopera oltre la prima ora (35 €/h, a mezz'ore), trasferta 1 €/km, totale. */
function calcolaRapporto(v, toccati = {}) {
  const a = minuti(v.ora_inizio), b = minuti(v.ora_fine);
  let durata = null;
  if (a != null && b != null) { durata = b >= a ? b - a : b + 1440 - a; if (!toccati.tempo) v.tempo = `${Math.floor(durata / 60)} h${durata % 60 ? ' ' + (durata % 60) + ' min' : ''}`; }
  if (durata != null && !toccati.costo_manodopera) { const oltre = Math.max(0, Math.ceil((durata - 60) / 30) / 2); v.costo_manodopera = oltre ? euro2(oltre * 35) : ''; }
  if (n2(v._km) && !toccati.costo_trasferta) v.costo_trasferta = euro2(n2(v._km) * (LIST().euroKm || 1));
  if (!toccati.costo_totale) { const t = ['costo_chiamata', 'costo_manodopera', 'costo_trasferta', 'costo_materiali'].reduce((s, k) => s + leggiEuro(v[k]), 0); v.costo_totale = t ? euro2(t) : ''; }
  return v;
}
const nomeU = n => 'u_' + n;
function campoU(c, v) {
  const n = nomeU(c.n), val = v[c.n] ?? '';
  switch (c.t) {
    case 'nota': return `<p class="modnota small" style="white-space:pre-line">${esc(c.l)}</p>`;
    case 'testolungo': return F(esc(c.l), `<textarea id="f_${n}" name="${n}" rows="4">${esc(val)}</textarea>`, 'full');
    case 'data': return F(esc(c.l), inp(n, val, 'date'));
    case 'ora': return F(esc(c.l), inp(n, val, 'time'));
    case 'euro': return F(esc(c.l), inp(n, val, 'text', `inputmode="decimal" placeholder="0,00" ${c.calc ? 'class="tot"' : ''}`), c.full ? 'full' : '');
    case 'check': return tog(n, esc(c.l), !!v[c.n]);
    case 'radio': return `<div class="f full"><span>${esc(c.l)}</span><div class="seg opzu" role="group">${c.opz.map(([k, l]) => `<button type="button" data-act="siNo" data-arg="${k}" data-for="${n}" aria-pressed="${val === k}">${esc(l)}</button>`).join('')}</div><input type="hidden" id="f_${n}" name="${n}" value="${esc(val)}"></div>`;
    case 'firma': return `<div class="firma full"><div class="row between"><span class="fs-t">${esc(c.l)}</span><button type="button" class="linkbtn" data-act="firmaCancella" data-arg="${n}">Cancella</button></div><canvas class="pad" data-for="${n}" data-fondo="${esc(POSIZIONI[modEdit?.uff?.id]?.campi[c.n]?.fondo || '#FFF8E6')}" aria-label="Spazio per la firma"></canvas><input type="hidden" id="f_${n}" name="${n}" value="${esc(val)}"><div class="small muted">Tocca il riquadro: si apre in grande, in orizzontale</div></div>`;
    case 'griglia': return c.righe.map((r, i) => `<div class="urig full"><span class="fs-t">Riga ${i + 1}</span><div class="g2">${r.map((nn, j) => { const col = c.col[j], vv = v[nn] ?? '';
      return col.t === 'scelta' ? F(esc(col.l), sel(nomeU(nn), [['', '—'], ...col.opz.map(o => [o, o])], vv)) : F(esc(col.l), inp(nomeU(nn), vv, col.t === 'numero' ? 'number' : 'text')); }).join('')}</div></div>`).join('');
    case 'controlli': return `<div class="full row"><button type="button" class="btn sm" data-act="tuttiOk">Segna tutto ${esc(c.opz[0][1])}</button></div>` + c.gruppi.map(g => `${g.l ? `<div class="ugrp full">${esc(g.l)}</div>` : ''}${g.righe.map(([nn, l]) => `<div class="uctl full"><span>${esc(l)}</span><div class="seg" role="group">${c.opz.map(([k, ll]) => `<button type="button" data-act="siNo" data-arg="${k}" data-for="${nomeU(nn)}" aria-pressed="${v[nn] === k}">${esc(ll)}</button>`).join('')}</div><input type="hidden" id="f_${nomeU(nn)}" name="${nomeU(nn)}" value="${esc(v[nn] || '')}"></div>`).join('')}`).join('');
    default: {
      if (c.auto === 'cliente') return `<div class="full">${campoCliente('mcliente', esc(c.l), val)}<div class="cliline small" id="cliInfo"></div></div>`;
      return F(esc(c.l), inp(n, val, c.tipo || 'text'), c.full ? 'full' : '');
    }
  }
}
function sheetModuloU(mod, isNew) {
  const m = ufficiale(mod.modelloId);
  modEdit = { mod, isNew, uff: m, toccati: { ...(mod.toccati || {}) } };
  const v = { ...(mod.valori || {}) };
  const corpo = m.sezioni.map(s => {
    const inner = s.campi.map(c => campoU(c, v)).join('');
    const extra = m.id === 'rapporto-assistenza' && s.titolo.startsWith('5.') ? F('Km percorsi (andata e ritorno)', inp('u__km', v._km || '', 'number', 'placeholder="Per calcolare la trasferta"')) : '';
    return `<div class="fieldset ufs">${s.titolo ? `<span class="fs-t">${esc(s.titolo)}</span>` : ''}<div class="ugrid">${extra}${inner}</div></div>`;
  }).join('');
  openSheet(m.nome, `<div class="small muted">${esc(m.descr)} · il PDF esce con la grafica originale.</div>${corpo}
    ${m.id === 'rapporto-assistenza' ? '<div class="small muted">Tempo, manodopera (35 €/h oltre la prima ora, a mezz\'ore), trasferta e totale si calcolano da soli; se correggi un importo a mano, resta il tuo.</div>' : ''}`,
  async fd => { salvaModuloU(fd); toast('Modulo salvato'); }, {
    del: isNew || !GESTORE() ? null : async () => { store.drop('moduli', mod.id); toast('Modulo eliminato'); },
    extra: `<button type="button" class="btn dark" data-act="modPdf">PDF</button>`,
  });
  aggiornaCliInfoModulo();
  requestAnimationFrame(initFirme);
  $('#sheetBody').addEventListener('touchmove', e => { if (e.target.classList?.contains('pad')) e.preventDefault(); }, { passive: false });
}
function leggiValoriU(fd) {
  const m = modEdit.uff, v = {};
  for (const c of campiUfficiali(m)) {
    if (c.auto === 'cliente') { v[c.n] = String(fd.get('mcliente') || '').trim(); continue; }
    if (c.t === 'check') { v[c.n] = !!fd.get(nomeU(c.n)); continue; }
    v[c.n] = String(fd.get(nomeU(c.n)) ?? '').trim();
  }
  const km = String(fd.get('u__km') ?? '').trim(); if (km) v._km = km;
  return v;
}
function salvaModuloU(fd) {
  const { mod, isNew, uff: m, toccati } = modEdit;
  const valori = leggiValoriU(fd);
  const cliente = String(fd.get('mcliente') || '').trim();
  const firme = campiUfficiali(m).filter(c => c.t === 'firma');
  const dip = !GESTORE() && store.st.mode !== 'demo';
  const d = { ...stripId(mod), modelloId: m.id, ufficiale: true, titolo: m.nome, valori, toccati, cliente, clienteId: cliente && !dip ? assicuraCliente(cliente) : '',
    stato: firme.every(f => valori[f.n]) ? 'firmato' : 'bozza', data: valori.data_intervento || valori.data_fine || valori.data_collaudo || valori.data || mod.data || TODAY };
  let id;
  if (dip) {
    id = mod.id || (crypto.randomUUID ? crypto.randomUUID() : 'm' + Date.now().toString(36));
    delete d.autore; delete d.autoreNome;
    store.rpc('salva_modulo_dipendente', { mid: id, dati: d }).then(() => caricaDip()).catch(err => toast(err.userMsg || 'Modulo non salvato: controlla la rete'));
  } else id = store.put('moduli', isNew ? null : mod.id, d);
  modEdit = { ...modEdit, mod: { id, ...d }, isNew: false };
  return modEdit.mod;
}
/** Ricalcola i costi del rapporto mentre scrivi. */
function aggiornaRapporto(t) {
  if (!modEdit?.uff || modEdit.uff.id !== 'rapporto-assistenza') return;
  const k = t.name?.replace(/^u_/, '');
  if (['tempo', 'costo_manodopera', 'costo_trasferta', 'costo_totale'].includes(k)) modEdit.toccati[k] = !!t.value.trim();
  if (!['ora_inizio', 'ora_fine', '_km', 'costo_chiamata', 'costo_manodopera', 'costo_trasferta', 'costo_materiali', 'tempo'].includes(k)) return;
  const v = leggiValoriU(new FormData($('#sheetForm')));
  calcolaRapporto(v, modEdit.toccati);
  for (const f of ['tempo', 'costo_manodopera', 'costo_trasferta', 'costo_totale']) { const el = $('#f_u_' + f); if (el && el !== t) el.value = v[f] || ''; }
}

/* editor dei modelli */
const rigaCampo = c => `<div class="mcampo" data-id="${esc(c.id)}" data-auto="${esc(c.auto || '')}" data-valore="${esc(c.valore || '')}">
  <div class="mc1"><select name="mc_tipo" aria-label="Tipo di campo">${TIPI_CAMPO.map(([k, l]) => `<option value="${k}" ${k === c.tipo ? 'selected' : ''}>${l}</option>`).join('')}</select>
  <button type="button" data-act="mcSu" aria-label="Sposta su">↑</button><button type="button" data-act="mcGiu" aria-label="Sposta giù">↓</button><button type="button" data-act="mcRm" aria-label="Togli campo">×</button></div>
  <input name="mc_label" value="${esc(c.label || '')}" placeholder="${c.tipo === 'nota' ? 'Testo da stampare' : 'Etichetta'}" aria-label="Etichetta">
  <input name="mc_opz" value="${esc((c.opzioni || c.colonne || []).join(', '))}" placeholder="${c.tipo === 'tabella' ? 'Colonne, separate da virgola' : 'Scelte, separate da virgola'}" aria-label="Scelte o colonne" ${['scelta', 'tabella'].includes(c.tipo) ? '' : 'hidden'}>
</div>`;
function sheetModello(m) {
  const isNew = !m; m = m || { nome: '', descr: '', campi: [{ id: 'data', tipo: 'data', label: 'Data', auto: 'data' }, { id: 'ind', tipo: 'testo', label: 'Indirizzo', auto: 'indirizzo' }] };
  openSheet(isNew ? 'Nuovo modello' : 'Modifica modello', `
    ${F('Nome del modulo', inp('mnome', m.nome, 'text', 'required placeholder="Es. Verbale di sopralluogo"'))}
    ${F('Descrizione', inp('mdescr', m.descr))}
    <div class="fieldset"><span class="fs-t">Campi, nell'ordine in cui compaiono</span><div id="mcampi" class="stack">${(m.campi || []).map(rigaCampo).join('')}</div><button type="button" class="btn sm" data-act="mcAdd">+ Campo</button></div>
    <div class="small muted">Il cliente si sceglie sempre in cima al modulo. I campi Data e Indirizzo si compilano da soli dal lavoro o dal cliente. I moduli già compilati non cambiano.</div>`,
  async () => {
    const campi = [...document.querySelectorAll('#mcampi .mcampo')].map(el => {
      const tipo = el.querySelector('[name="mc_tipo"]').value, label = el.querySelector('[name="mc_label"]').value.trim();
      const opz = el.querySelector('[name="mc_opz"]').value.split(',').map(s => s.trim()).filter(Boolean);
      const c = { id: el.dataset.id, tipo, label };
      if (el.dataset.auto) c.auto = el.dataset.auto; if (el.dataset.valore) c.valore = el.dataset.valore;
      if (tipo === 'scelta') c.opzioni = opz.length ? opz : ['Sì', 'No'];
      if (tipo === 'tabella') c.colonne = opz.length ? opz : ['Voce', 'Note'];
      return c;
    }).filter(c => c.label);
    if (!campi.length) throw Object.assign(new Error('vuoto'), { userMsg: 'Aggiungi almeno un campo' });
    store.put('modelli', isNew ? null : m.id, { nome: $('#f_mnome').value.trim(), descr: $('#f_mdescr').value.trim(), campi });
    toast('Modello salvato');
  }, { del: isNew || (m.base && !m.modificato) ? null : async () => { store.drop('modelli', m.id); toast(m.base ? 'Modello pronto ripristinato' : 'Modello eliminato'); } });
  if (!isNew && m.base && m.modificato) { const d = $('#sheetFoot [data-act="del"]'); if (d) d.textContent = 'Ripristina originale'; }
}

/* ---------- cantieri e navigazione (anche su CarPlay) ---------- */
const navLink = (tipo, ind) => {
  const q = encodeURIComponent(ind);
  return tipo === 'apple' ? `https://maps.apple.com/?daddr=${q}&dirflg=d` : tipo === 'google' ? `https://www.google.com/maps/dir/?api=1&destination=${q}&travelmode=driving` : `https://waze.com/ul?q=${q}&navigate=yes`;
};
const bottoniNav = ind => `<div class="navbtns"><a class="btn sm primary" href="${navLink('apple', ind)}" target="_blank" rel="noopener">${svg('pin', 'i')} Mappe</a><a class="btn sm" href="${navLink('google', ind)}" target="_blank" rel="noopener">Google</a><a class="btn sm" href="${navLink('waze', ind)}" target="_blank" rel="noopener">Waze</a></div>`;
function elencoCantieri() {
  const m = new Map();
  const add = (ind, j) => { if (!String(ind || '').trim()) return; const k = normNome(ind); const s = m.get(k) || { indirizzo: ind.trim(), lavori: [] }; s.lavori.push(j); m.set(k, s); };
  S.lavori.forEach(l => add(l.indirizzo, { kind: 'lavori', x: l, d: l.data, f: l.dataFine || l.data, tipo: 'Posa', cliente: l.cliente }));
  S.interventi.filter(i => i.stato !== 'annullato').forEach(i => add(i.indirizzo, { kind: 'interventi', x: i, d: i.dataProg || i.data, f: i.dataProg || i.data, tipo: 'Intervento', cliente: i.cliente }));
  return [...m.values()].map(s => {
    s.lavori.sort((a, b) => a.d.localeCompare(b.d));
    s.oggi = s.lavori.filter(j => j.d <= TODAY && j.f >= TODAY);
    s.prossimo = s.lavori.find(j => j.d > TODAY);
    s.ultimo = [...s.lavori].reverse().find(j => j.f < TODAY);
    s.clienti = [...new Set(s.lavori.map(j => j.cliente).filter(Boolean))];
    return s;
  });
}
function rigaCantiere(s, quando) {
  const j = quando === 'oggi' ? s.oggi[0] : quando === 'prossimi' ? s.prossimo : s.ultimo;
  return `<div class="card cant"><div class="row between"><span class="t">${esc(s.indirizzo)}</span>${j ? `<span class="chip ${quando === 'oggi' ? 'warn' : quando === 'prossimi' ? 'in' : ''}">${quando === 'oggi' ? 'Oggi' : fmtD(j.d, { day: 'numeric', month: 'short' })}</span>` : ''}</div>
    <div class="small muted">${esc(s.clienti.join(', '))} · ${s.lavori.length} ${s.lavori.length === 1 ? 'lavoro' : 'lavori'}${j ? ` · ${j.tipo.toLowerCase()}` : ''}</div>
    ${bottoniNav(s.indirizzo)}
    ${j && quando !== 'passati' ? `<div class="links"><button type="button" class="linkbtn" data-act="${j.kind === 'lavori' ? 'editLav' : 'editInt'}" data-id="${j.x.id}">Apri il lavoro</button></div>` : ''}
  </div>`;
}
function rCantieri() {
  const q = normNome(UI.cercaCant || '');
  const tutti = elencoCantieri().filter(s => !q || normNome(s.indirizzo).includes(q) || s.clienti.some(c => normNome(c).includes(q)));
  const oggi = tutti.filter(s => s.oggi.length);
  const pross = tutti.filter(s => !s.oggi.length && s.prossimo).sort((a, b) => a.prossimo.d.localeCompare(b.prossimo.d));
  const pass = tutti.filter(s => !s.oggi.length && !s.prossimo).sort((a, b) => String(b.ultimo?.d || '').localeCompare(String(a.ultimo?.d || '')));
  return `<div class="row between"><h2>Cantieri</h2><button class="btn sm" data-act="menuGo" data-arg="set" type="button">Indietro</button></div>
  <div class="notice small"><b>Su CarPlay:</b> con l'iPhone collegato all'auto, tocca <b>Mappe</b>, <b>Google Maps</b> o <b>Waze</b> e il percorso parte sullo schermo dell'auto. Con il calendario «Diario di Posa» qui sotto trovi tutti i lavori anche nell'app Calendario di CarPlay, con l'indirizzo pronto per la navigazione.</div>
  ${boxCalendario()}
  <label class="f"><span class="sr">Cerca</span><input id="cercaCantiere" type="search" placeholder="Cerca per indirizzo o cliente…" value="${esc(UI.cercaCant || '')}" autocomplete="off"></label>
  <div id="listaCantieri" class="stack">
    ${oggi.length ? `<h3>Oggi</h3>${oggi.map(s => rigaCantiere(s, 'oggi')).join('')}` : ''}
    ${pross.length ? `<h3>Prossimi</h3>${pross.map(s => rigaCantiere(s, 'prossimi')).join('')}` : ''}
    ${pass.length ? `<h3>Già fatti</h3>${pass.slice(0, 40).map(s => rigaCantiere(s, 'passati')).join('')}` : ''}
    ${!tutti.length ? `<div class="empty"><b>${q ? 'Nessun cantiere trovato.' : 'Nessun cantiere ancora.'}</b><span class="small">Compaiono qui gli indirizzi delle pose e degli interventi.</span></div>` : ''}
  </div>`;
}
/** Calendario in abbonamento: l'app lo tiene aggiornato e l'iPhone lo rilegge da solo (visibile anche su CarPlay). */
function boxCalendario() {
  const c = S.impostazioni?.calendario;
  if (!c?.url) return `<div class="panel stack"><b>Calendario sull'iPhone</b><div class="small muted">Crea un calendario dedicato «Diario di Posa» nell'app Calendario (e quindi su CarPlay) con pose, interventi, ferie, fiere e corsi. Si aggiorna da solo ogni volta che cambi qualcosa qui.</div><div class="row"><button type="button" class="btn sm primary" data-act="calAttiva">Attiva</button></div></div>`;
  return `<div class="panel stack"><b>Calendario sull'iPhone</b>
    <div class="small muted">Tocca <b>Iscriviti sull'iPhone</b> e conferma con <b>Iscriviti</b>: compare il calendario «Diario di Posa», anche su CarPlay. Ogni modifica fatta qui arriva sul telefono da sola (l'iPhone controlla di solito ogni ora; per farlo più spesso: Impostazioni › App › Calendario › Account › Recupera dati).</div>
    <div class="row"><a class="btn sm primary" href="${esc(c.url.replace(/^https:/, 'webcal:'))}">Iscriviti sull'iPhone</a><button type="button" class="btn sm" data-act="calCopia">Copia indirizzo</button></div>
    <div class="small muted">Il link è personale: chi lo ha vede i tuoi appuntamenti. Se lo hai dato a qualcuno per sbaglio, <button type="button" class="linkbtn" data-act="calNuovo">cambia link</button> (il vecchio smette di funzionare) oppure <button type="button" class="linkbtn" data-act="calSpegni">disattiva</button>.</div></div>`;
}
const nuovoToken = () => [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join('');
const testoCal = () => creaCalendario(S, IMP().giornata);
const senzaStamp = t => t.replace(/^DTSTAMP:.*\r\n/gm, '');
let calTimer = null;
/** Dopo ogni modifica: se il calendario è cambiato, lo ricarico (aspetto qualche secondo per raggruppare le modifiche). */
function aggiornaCalendario() {
  const c = S.impostazioni?.calendario; if (!c?.path || !store.cloud()) return;
  clearTimeout(calTimer);
  calTimer = setTimeout(async () => {
    const t = testoCal(), k = 'ddp:cal:' + c.path, firma = senzaStamp(t);
    let prima = ''; try { prima = localStorage.getItem(k) || ''; } catch {}
    if (prima === firma) return;
    if (await store.caricaCalendario(c.path, t)) { try { localStorage.setItem(k, firma); } catch {} }
  }, 6000);
}
async function attivaCalendario(cambio) {
  if (!store.cloud()) throw Object.assign(new Error('no'), { userMsg: 'Serve essere collegati con il tuo account e avere la rete.' });
  const vecchio = S.impostazioni?.calendario?.path;
  const path = store.calPath(nuovoToken());
  if (!(await store.caricaCalendario(path, testoCal()))) throw Object.assign(new Error('upload'), { userMsg: 'Non sono riuscito a creare il calendario: controlla la rete e riprova.' });
  const url = await store.linkCalendario(path);
  salvaImp({ calendario: { path, url, creato: TODAY } });
  if (cambio && vecchio) store.removeFile(vecchio).catch(() => {});
}

/* ---------- impostazioni condivise (valgono su tutti i dispositivi) ---------- */
const IMP = () => impostazioni(S);
function salvaImp(parte) { store.put('cfg', 'impostazioni', { ...(S.impostazioni || {}), ...parte }); }
const GIORNI_BREVI = [[1, 'L'], [2, 'M'], [3, 'M'], [4, 'G'], [5, 'V'], [6, 'S'], [0, 'D']];
const NOMI_GIORNI = ['domenica', 'lunedì', 'martedì', 'mercoledì', 'giovedì', 'venerdì', 'sabato'];
function descrGiorni(g) {
  const s = [...g].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7));
  const k = s.join(',');
  if (k === '1,2,3,4,5') return 'lun–ven';
  if (k === '1,2,3,4,5,6') return 'lun–sab';
  return s.map(d => NOMI_GIORNI[d].slice(0, 3)).join(', ');
}

/* ---------- menu laterale ---------- */
function menuHtml() {
  const N = IMP().notifiche, G = IMP().giornata;
  const st = store.st;
  const item = (act, arg, icon, label, sub = '', on = false) => `<button class="dr-item ${on ? 'on' : ''}" data-act="${act}" data-arg="${arg}" type="button">${svg(icon)}<span>${label}${sub ? `<small>${sub}</small>` : ''}</span></button>`;
  return `<div class="dr-head"><div><img class="dr-logo" src="icone/logo-scritta.png?v=2" alt="Cassero Installazioni"><b>Diario di Posa</b><div class="small">${st.mode === 'demo' ? 'Modalità prova' : esc(st.email || '')}</div></div><button class="iconbtn" data-act="menuClose" type="button" aria-label="Chiudi menu">×</button></div>
  <div class="tape" aria-hidden="true"></div>
  <div class="dr-sec">Sezioni</div>
  ${item('menuGo', 'cli', 'cli', 'Clienti', 'rubrica con lo storico di ogni cliente', UI.tab === 'cli')}
  ${item('menuGo', 'listino', 'prev', 'Listino', 'vedilo o carica quello aggiornato', UI.tab === 'listino')}
  ${item('menuGo', 'moduli', 'clip2', 'Moduli', 'compilati, divisi per modulo e rivenditore', UI.tab === 'moduli')}
  ${item('menuGo', 'an', 'an', 'Analisi', 'statistiche di lavoro e materiale', UI.tab === 'an')}
  ${item('menuGo', 'van', 'van', 'Furgone', 'scadenze e chilometri', UI.tab === 'van')}
  ${st.mode === 'demo' ? '' : item('menuGo', 'rapportiriv', 'folder', 'Documenti dei rivenditori', 'una cartella per rivenditore', UI.tab === 'rapportiriv')}
  ${st.mode === 'demo' ? '' : item('menuGo', 'documenti', 'doc', `Documenti azienda per i rivenditori${docInScadenza() ? ` <span class="badge">${docInScadenza()}</span>` : ''}`, 'certificati, DURC, assicurazioni da scaricare', UI.tab === 'documenti')}
  ${st.mode === 'demo' ? '' : item('menuGo', 'accessi', 'cli', `Accessi${ACC.richieste.length ? ` <span class="badge">${ACC.richieste.length}</span>` : ''}`, 'titolari, rivenditori, dipendenti', UI.tab === 'accessi')}
  <div class="dr-sec">Impostazioni <span class="dr-note">uguali su tutti i tuoi dispositivi</span></div>
  ${item('setNotifiche', '', 'bell', 'Notifiche e promemoria', [N.mattino ? `mattino ${N.oraMattino}:00` : '', N.sera ? `sera ${N.oraSera}:00` : ''].filter(Boolean).join(' · ') || 'disattivate')}
  ${item('setGiornata', '', 'clock', 'Giornata e orari', `${G.inizio}–${G.fine} · ${descrGiorni(G.giorni)} · ${num(oreGiornata(G))} ore`)}
  ${item('editAzienda', '', 'doc', 'Dati azienda', `IVA predefinita: ${ivaOf(AZ().ivaPredefinita)[1]}`)}
  ${item('menuGo', 'set', 'folder', 'Cartelle, account e installazione', '')}
  <div class="dr-foot small muted">${st.mode === 'demo' ? '' : st.online ? 'Dati sincronizzati sui tuoi dispositivi' : 'Offline: le modifiche partono appena torna la rete'}</div>`;
}
function apriMenu() {
  $('#drawerPanel').innerHTML = menuHtml();
  $('#drawer').hidden = false;
  requestAnimationFrame(() => requestAnimationFrame(() => $('#drawer').classList.add('aperto')));
}
function chiudiMenu() {
  const d = $('#drawer'); if (d.hidden) return;
  d.classList.remove('aperto');
  setTimeout(() => { d.hidden = true; }, 220);
}

/* ---------- notifiche ---------- */
const nomeDispositivo = ua => /iphone/i.test(ua) ? 'iPhone' : /ipad/i.test(ua) ? 'iPad' : /android/i.test(ua) ? 'Android' : /macintosh|mac os/i.test(ua) ? 'Mac' : /windows/i.test(ua) ? 'Computer Windows' : 'Dispositivo';
const tog = (nome, label, on, sub = '') => `<label class="tog"><span><b>${label}</b>${sub ? `<small>${sub}</small>` : ''}</span><input type="checkbox" role="switch" name="${nome}" id="f_${nome}" ${on ? 'checked' : ''}></label>`;
const selN = (nome, opts, val) => `<select name="${nome}" id="f_${nome}">${opts.map(([v, l]) => `<option value="${v}" ${String(v) === String(val) ? 'selected' : ''}>${l}</option>`).join('')}</select>`;
function statoDispositivo() {
  const ps = pushState();
  return ps === 'granted' ? `<div class="row between"><span class="ok-t">${svg('bell', 'i')} Attive su questo dispositivo</span><div class="row"><button class="btn sm" data-act="pushProva" type="button">Prova</button><button class="btn sm" data-act="pushOn" type="button">Riattiva</button></div></div>`
    : ps === 'install' ? `<div><b>Prima aggiungi l'app alla schermata Home.</b> Su iPhone e iPad le notifiche funzionano solo così: in Safari tocca <b>Condividi</b> › <b>Aggiungi alla schermata Home</b>, poi apri l'app dall'icona.</div>`
    : ps === 'notready' ? `<div class="small muted">Le notifiche si attivano dopo il collegamento al database.</div>`
    : ps === 'denied' ? `<div class="small">Hai bloccato le notifiche su questo dispositivo. Riattivale da Impostazioni › Notifiche › Posa.</div>`
    : ps === 'unsupported' ? `<div class="small muted">Questo browser non supporta le notifiche.</div>`
    : `<div class="row between"><span>Non ancora attive qui</span><button class="btn primary sm" data-act="pushOn" type="button">Attiva su questo dispositivo</button></div>`;
}
async function caricaDispositivi() {
  const box = $('#devList'); if (!box) return;
  let mio = '';
  try { const reg = await navigator.serviceWorker?.ready; mio = (await reg?.pushManager?.getSubscription())?.endpoint || ''; } catch {}
  const lista = await store.listPush().catch(() => []);
  if (!$('#devList')) return;
  box.innerHTML = lista.length ? `<div class="small muted">Ricevono le notifiche:</div>${lista.map(d => `<div class="dev"><span>${svg('bell', 'i')} <b>${nomeDispositivo(d.device || '')}</b>${d.endpoint === mio ? ' <span class="chip ok">questo</span>' : ''}<small>dal ${fmtD((d.created_at || '').slice(0, 10), { day: 'numeric', month: 'short', year: 'numeric' })}</small></span><button class="btn sm ghost" data-act="devRm" data-arg="${esc(d.endpoint)}" type="button">Togli</button></div>`).join('')}`
    : '<div class="small muted">Nessun dispositivo riceve ancora le notifiche.</div>';
}
function sheetNotifiche() {
  const N = IMP().notifiche;
  const ore = (da, a) => Array.from({ length: a - da + 1 }, (_, i) => [da + i, `${da + i}:00`]);
  openSheet('Notifiche e promemoria', `
    <div class="fieldset"><span class="fs-t">Su questo dispositivo</span>${statoDispositivo()}<div id="devList" class="stack"></div></div>
    <div class="fieldset"><span class="fs-t">Quando</span>
      <div class="togrow">${tog('mattino', 'Riepilogo del mattino', N.mattino, 'scadenze, fatture e lavori di oggi')}${selN('oraMattino', ore(5, 11), N.oraMattino)}</div>
      <div class="togrow">${tog('sera', 'Promemoria della sera', N.sera, 'giornata da segnare, programma di domani')}${selN('oraSera', ore(15, 22), N.oraSera)}</div>
      ${tog('weekend', 'Anche sabato e domenica', N.weekend)}
      <div class="small muted">L'orario può slittare di qualche minuto.</div>
    </div>
    <div class="fieldset"><span class="fs-t">Furgone</span>
      <div class="togrow">${tog('furgone', 'Scadenze del furgone', N.furgone, 'assicurazione, bollo, revisione, tagliando')}${selN('furgoneGiorni', [[7, '7 gg prima'], [15, '15 gg prima'], [30, '30 gg prima'], [60, '60 gg prima']], N.furgoneGiorni)}</div>
      <div class="togrow"><span><b>Tagliando a chilometri</b><small>avviso quando mancano</small></span>${selN('furgoneKm', [[500, '500 km'], [1000, '1.000 km'], [1500, '1.500 km'], [2000, '2.000 km'], [3000, '3.000 km']], N.furgoneKm ?? 1500)}</div>
    </div>
    <div class="fieldset"><span class="fs-t">Lavoro e giornata</span>
      ${tog('programma', 'Programma del giorno', N.programma, 'pose, interventi, ferie, fiere e corsi')}
      ${tog('giornata', 'Giornata da segnare', N.giornata, 'la sera, se in un giorno lavorativo non hai segnato niente')}
      ${tog('urgenti', 'Interventi molto urgenti', N.urgenti)}
    </div>
    <div class="fieldset"><span class="fs-t">Contabilità</span>
      ${tog('consuntivi', 'Consuntivi da fare e da inviare', N.consuntivi)}
      ${tog('fatture', 'Da fatturare', N.fatture, 'consuntivo inviato, fattura non ancora fatta')}
      ${tog('incassi', 'Da incassare', N.incassi)}
      <div class="togrow">${tog('preventivi', 'Preventivi senza risposta', N.preventivi)}${selN('preventiviGiorni', [[3, 'dopo 3 gg'], [5, 'dopo 5 gg'], [7, 'dopo 7 gg'], [10, 'dopo 10 gg'], [15, 'dopo 15 gg']], N.preventiviGiorni)}</div>
    </div>
    <div class="small muted">Le stesse scelte valgono per il riquadro "Da fare" del calendario.</div>`,
  async fd => {
    const n = { ...N };
    for (const k of ['mattino', 'sera', 'weekend', 'furgone', 'programma', 'giornata', 'urgenti', 'consuntivi', 'fatture', 'incassi', 'preventivi', 'materiale']) n[k] = !!fd.get(k);
    for (const k of ['oraMattino', 'oraSera', 'furgoneGiorni', 'furgoneKm', 'preventiviGiorni']) n[k] = +fd.get(k);
    n.scontrini = 'mai';
    salvaImp({ notifiche: n });
    toast('Notifiche salvate su tutti i dispositivi');
  });
  caricaDispositivi();
}
async function pushProva() {
  try { const reg = await navigator.serviceWorker.ready; await reg.showNotification('Diario di Posa', { body: 'Le notifiche funzionano su questo dispositivo.', icon: 'icone/icona-192.png', tag: 'prova' }); toast('Notifica di prova mostrata'); }
  catch { toast('Non sono riuscito a mostrare la notifica'); }
}

/* ---------- giornata e orari ---------- */
function sheetGiornata() {
  const G = IMP().giornata;
  openSheet('Giornata e orari', `
    <div class="fieldset"><span class="fs-t">Orario di lavoro</span>
      <div class="g3">${F('Inizio', inp('ginizio', G.inizio, 'time'))}${F('Fine', inp('gfine', G.fine, 'time'))}${F('Pausa', selN('gpausa', [[0, 'nessuna'], [30, '30 min'], [45, '45 min'], [60, '1 ora'], [90, '1 ora e ½'], [120, '2 ore']], G.pausa))}</div>
      <div class="small"><b id="oreStd">${num(oreGiornata(G))} ore</b> di lavoro in una giornata</div>
    </div>
    <div class="fieldset"><span class="fs-t">Giorni lavorativi</span>
      <div class="giorni-sett">${GIORNI_BREVI.map(([d, l]) => `<label title="${NOMI_GIORNI[d]}"><input type="checkbox" name="ggiorni" value="${d}" ${G.giorni.includes(d) ? 'checked' : ''}><span>${l}</span></label>`).join('')}</div>
      <div class="small muted">Servono per le pose su più giorni (si saltano i giorni non lavorativi), per il promemoria della giornata e per le statistiche di occupazione.</div>
    </div>
    ${tog('gprecompila', 'Precompila le ore nelle nuove pose', G.precompila, 'ore della giornata × giorni di lavoro')}`,
  async fd => {
    const giorni = fd.getAll('ggiorni').map(Number);
    if (!giorni.length) throw Object.assign(new Error('giorni'), { userMsg: 'Scegli almeno un giorno lavorativo' });
    salvaImp({ giornata: { inizio: fd.get('ginizio') || '07:30', fine: fd.get('gfine') || '17:00', pausa: +fd.get('gpausa'), giorni, precompila: !!fd.get('gprecompila') } });
    toast('Orari salvati su tutti i dispositivi');
  });
}

/* ---------- statistiche da mostrare ---------- */
const SEZIONI_ANALISI = [
  ['Generale', [['kpi', 'Numeri del periodo', 'pose, interventi, ore e pezzi']]],
  ['Lavoro', [['lavoro', 'Giorni lavorati e rendimento', 'occupazione, pezzi e ore al giorno'], ['voci', 'Cosa posi di più', 'le voci del listino più usate'], ['interventi', 'Interventi', 'quanti, quanti urgenti, tempi di risposta']]],
  ['Clienti', [['clienti', 'Clienti', 'principali, nuovi, privati / rivenditori / imprese']]],
  ['Trasferte', [['trasferte', 'Trasferte', 'km fatti per i cantieri']]],
  ['Materiale', [['consumo', 'Materiale usato', 'quanto ne usi e quanto costa in media per prodotto']]],
];
function sheetAnalisi() {
  const A = IMP().analisi;
  openSheet('Statistiche da mostrare', `
    <div class="small muted">Scegli cosa vedere nella sezione Analisi. Vale su tutti i tuoi dispositivi.</div>
    ${SEZIONI_ANALISI.map(([g, voci]) => `<div class="fieldset"><span class="fs-t">${g}</span>${voci.map(([k, l, s]) => tog('an_' + k, l, A[k], s)).join('')}</div>`).join('')}`,
  async fd => {
    const a = {}; SEZIONI_ANALISI.forEach(([, v]) => v.forEach(([k]) => { a[k] = !!fd.get('an_' + k); }));
    salvaImp({ analisi: a }); toast('Statistiche aggiornate');
  });
}

/* ---------- statistiche aggiuntive ---------- */
function giorniLavorabili() {
  const G = IMP().giornata;
  const da = UI.anMonth === 'all' ? `${UI.anYear}-01-01` : `${UI.anYear}-${UI.anMonth}-01`;
  const fineP = UI.anMonth === 'all' ? `${UI.anYear}-12-31` : iso(new Date(UI.anYear, +UI.anMonth, 0));
  const a = fineP < TODAY ? fineP : TODAY;
  let n = 0;
  for (let d = pd(da); iso(d) <= a; d.setDate(d.getDate() + 1)) {
    const k = iso(d);
    if (G.giorni.includes(d.getDay()) && !S.eventi.some(e => e.tipo === 'ferie' && inEv(e, k))) n++;
  }
  return n;
}
const tile = (l, v, cls = '') => `<div class="kpi ${cls}"><div class="l">${l}</div><div class="v">${v}</div></div>`;
function statLavoro(lav, ints) {
  const giorni = new Set();
  lav.forEach(l => giorniPosa(l).filter(g => inPeriod(g) && g <= TODAY).forEach(g => giorni.add(g)));
  ints.forEach(i => giorni.add(i.dataProg || i.data));
  const nG = giorni.size, disp = giorniLavorabili();
  const ore = sum(lav, l => l.ore) + sum(ints, i => i.ore), pezzi = sum(lav, l => l.pezzi);
  const aOre = lav.filter(l => calcoloDi(l) === 'ore').length;
  return `<section class="panel stack"><h3>Giorni lavorati e rendimento</h3>
    <div class="kpis">${tile('Giorni lavorati', `${nG}${disp ? `<span class="small muted"> / ${disp}</span>` : ''}`)}${tile('Occupazione', disp ? Math.round(nG / disp * 100) + '%' : '—')}${tile('Pezzi al giorno', nG ? num(pezzi / nG) : '—')}${tile('Ore al giorno', nG && ore ? num(ore / nG) : '—')}</div>
    <div class="kpis">${tile('Pezzi posati', num(pezzi, 0))}${tile('Ore lavorate', num(ore))}${tile('Ore per pezzo', pezzi && ore ? num(sum(lav, l => l.ore) / pezzi, 1) : '—')}${tile('Giornate a ore', `${aOre}<span class="small muted"> / ${lav.length}</span>`)}</div>
    <div class="small muted">L'occupazione confronta i giorni lavorati con i giorni lavorativi del periodo, ferie escluse.</div></section>`;
}
function statMateriale(lav, ints) {
  // materiale usato nel periodo, per materiale
  const M = new Map(); let pezziConMat = 0;
  for (const x of [...lav.map(l => ({ x: l, pose: true })), ...ints.map(i => ({ x: i, pose: false }))]) {
    const mats = (x.x.materiali || []).filter(m => m.nome && n2(m.qta) > 0); if (!mats.length) continue;
    if (x.pose) pezziConMat += n2(x.x.pezzi) || contaPezzi(x.x.righe);
    for (const m of mats) { const k = normNome(m.nome); const v = M.get(k) || { nome: m.nome.trim(), q: 0, pose: 0, int: 0 }; v.q += n2(m.qta); x.pose ? v.pose++ : v.int++; M.set(k, v); }
  }
  const righe = [...M.values()].sort((a, b) => b.q * (prezzoMat(b.nome) || 1) - a.q * (prezzoMat(a.nome) || 1));
  const conMat = lav.filter(l => (l.materiali || []).some(m => m.nome && n2(m.qta) > 0)).length;
  const u = n => unitaMat(n) ? ' ' + esc(unitaMat(n)) : '';
  const prod = materialePerProdotto();
  const aperto = UI.matProd && prod.some(p => p.nome === UI.matProd) ? UI.matProd : prod[0]?.nome;
  const P = prod.find(p => p.nome === aperto);
  const vuoto = `<div class="small muted">Compare quando nelle pose segni il <b>Materiale usato</b> (schiuma, silicone, viti…) insieme alle voci del listino o ai pezzi posati.</div>`;
  return `<section class="panel stack"><div class="row between"><h3>Materiale usato</h3><span class="small muted num">${conMat} su ${lav.length} pose con il materiale segnato</span></div>
    ${righe.length ? `<div class="tbl-wrap"><table><thead><tr><th>Materiale</th><th class="r">Totale</th><th class="r">Per cantiere</th><th class="r">Per pezzo</th></tr></thead><tbody>${righe.map(r => `<tr><td><b>${esc(r.nome)}</b><div class="small muted">${r.pose ? `${r.pose} ${r.pose === 1 ? 'posa' : 'pose'}` : ''}${r.pose && r.int ? ' · ' : ''}${r.int ? `${r.int} ${r.int === 1 ? 'intervento' : 'interventi'}` : ''}</div></td><td class="r num">${num(r.q, 1)}${u(r.nome)}</td><td class="r num">${num(r.q / (r.pose + r.int), 1)}</td><td class="r num">${r.pose && pezziConMat ? num(r.q / pezziConMat, 2) : '—'}</td></tr>`).join('')}</tbody></table></div>
    <div class="small muted">Nel periodo scelto. «Per pezzo» divide il materiale per i ${num(pezziConMat, 0)} pezzi posati nelle pose in cui l'hai segnato.</div>` : vuoto}
  </section>
  <section class="panel stack"><div class="row between"><h3>Costo medio del materiale per prodotto</h3><button class="btn sm" data-act="prezziMat" type="button">Prezzi materiale</button></div>
    ${prod.length ? (() => { const C = prod.map(p => ({ p, c: sum(p.mat, m => m.perPezzo * prezzoMat(m.nome)), manca: p.mat.filter(m => !prezzoMat(m.nome)).length })); return `<div class="tbl-wrap"><table><thead><tr><th>Prodotto</th><th class="r">Pezzi</th><th class="r">€ / pezzo</th></tr></thead><tbody>${C.map(({ p, c, manca }) => `<tr><td><b>${esc(p.nome)}</b>${manca ? `<div class="small muted">${manca} ${manca === 1 ? 'materiale' : 'materiali'} senza prezzo</div>` : ''}</td><td class="r num">${num(p.pezzi, 0)}</td><td class="r num">${c ? eur(c) : '—'}</td></tr>`).join('')}</tbody></table></div>
    <div class="small muted">Media su tutti i cantieri in cui hai segnato il materiale, con i prezzi che trovi in «Prezzi materiale».</div>`; })() : vuoto}
  </section>
  <section class="panel stack"><h3>Quanto materiale serve per prodotto</h3>
    ${prod.length ? `<div class="small muted">Da tutti i cantieri in cui hai segnato il materiale. Se in una posa ci sono più prodotti, il materiale si divide in proporzione ai pezzi: più pose registri, più la stima è precisa.</div>
    <div class="chips">${prod.map(p => `<button class="chipf" data-act="matProd" data-arg="${esc(p.nome)}" aria-pressed="${p.nome === aperto}" type="button">${esc(p.nome)} <span class="num">${num(p.pezzi, 0)}</span></button>`).join('')}</div>
    ${P ? `<div class="tbl-wrap"><table><thead><tr><th>Per 1 ${esc(P.nome.toLowerCase())}</th><th class="r">Serve</th><th class="r">Per 10 pezzi</th></tr></thead><tbody>${P.mat.map(m => `<tr><td><b>${esc(m.nome)}</b></td><td class="r num">${num(m.perPezzo, 2)}${u(m.nome)}</td><td class="r num">${num(m.perPezzo * 10, 1)}${u(m.nome)}</td></tr>`).join('')}</tbody></table></div>
    <div class="small muted num">Su ${num(P.pezzi, 0)} pezzi in ${P.n} ${P.n === 1 ? 'cantiere' : 'cantieri'}${P.puri < P.n ? ` (${P.puri} con solo questo prodotto)` : ''}.${P.mat.some(m => prezzoMat(m.nome)) ? ` Costo del materiale per pezzo: <b>${eur(sum(P.mat, m => m.perPezzo * prezzoMat(m.nome)))}</b>.` : ''}</div>` : ''}` : vuoto}
  </section>`;
}
function statVoci(lav, ints) {
  const m = new Map();
  for (const x of [...lav, ...ints]) for (const r of x.righe || []) {
    if (['km', 'ora', 'sconto', 'arrot'].includes(r.voce) || r.unita === 'ora' || !r.descr) continue;
    const k = r.descr; const v = m.get(k) || { q: 0, n: 0 };
    v.q += n2(r.qta); v.n++; m.set(k, v);
  }
  const top = [...m.entries()].sort((a, b) => b[1].q - a[1].q).slice(0, 8);
  if (!top.length) return `<section class="panel stack"><h3>Cosa posi di più</h3><div class="small muted">Compare quando usi le voci del listino nelle pose.</div></section>`;
  const max = top[0][1].q || 1;
  return `<section class="panel stack"><h3>Cosa posi di più</h3><div class="bars">${top.map(([k, v]) => `<div><div class="bar-l"><span>${esc(k)}</span><span class="num">${num(v.q, 0)} <span class="muted small">in ${v.n} ${v.n === 1 ? 'lavoro' : 'lavori'}</span></span></div><div class="bar-t"><div class="bar-f tape" style="width:${v.q / max * 100}%"></div></div></div>`).join('')}</div></section>`;
}
function statInterventi() {
  const L = S.interventi.filter(i => inPeriod(i.data));
  const chiusi = L.filter(i => i.stato === 'completato');
  const urg = L.filter(i => i.urgenza && i.urgenza !== 'normale');
  const attese = L.filter(i => i.dataProg && i.data).map(i => Math.max(0, (pd(i.dataProg) - pd(i.data)) / 864e5));
  return `<section class="panel stack"><h3>Interventi</h3><div class="kpis">${tile('Richiesti', L.length)}${tile('Completati', chiusi.length)}${tile('Urgenti', L.length ? Math.round(urg.length / L.length * 100) + '%' : '—')}${tile('Attesa media', attese.length ? num(sum(attese, x => x) / attese.length) + ' gg' : '—')}</div>
    <div class="small muted">L'attesa è il tempo tra la richiesta e il giorno dell'intervento.</div></section>`;
}
function statClienti(lav, ints) {
  const attivi = new Set([...lav, ...ints].map(x => x.clienteId || normNome(x.cliente)).filter(Boolean));
  const nuovi = S.clienti.filter(c => c.creato && inPeriod(c.creato));
  const perTipo = TIPI_CLIENTE.map(([k, l]) => [l, [...lav, ...ints].filter(x => ((cliDi(x) || {}).tipo || 'finale') === k).length]);
  const tot = sum(perTipo, x => x[1]) || 1;
  return `<section class="panel stack"><h3>Clienti</h3><div class="kpis" style="grid-template-columns:repeat(2,minmax(0,1fr))">${tile('Clienti con lavori', attivi.size)}${tile('Nuovi in rubrica', nuovi.length)}</div>
    <div class="bars">${perTipo.map(([l, v]) => `<div><div class="bar-l"><span>${l}</span><span class="num">${v} ${v === 1 ? 'lavoro' : 'lavori'} · ${num(v / tot * 100, 0)}%</span></div><div class="bar-t"><div class="bar-f" style="width:${v / tot * 100}%"></div></div></div>`).join('')}</div></section>
  ${clientiPrincipali(lav, ints)}`;
}
function statTrasferte(lav, ints) {
  const km = [...lav, ...ints].map(x => (x.righe || []).find(r => r.voce === 'km')).filter(Boolean);
  const tot = sum(km, r => r.qta);
  return `<section class="panel stack"><h3>Trasferte</h3><div class="kpis" style="grid-template-columns:repeat(3,minmax(0,1fr))">${tile('Km in trasferta', num(tot, 0))}${tile('Lavori con trasferta', km.length)}${tile('Km medi', km.length ? num(tot / km.length, 0) : '—')}</div></section>`;
}

/* ---------- impostazioni e cartelle ---------- */
const standalone = () => window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
function pushState() {
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return isIOS() && !standalone() ? 'install' : 'unsupported';
  if (!CFG.vapidPublicKey || store.st.mode === 'demo') return 'notready';
  return Notification.permission;
}
/** Elenco dei backup notturni (e delle copie fatte prima di un ripristino) nella cartella privata del titolare. */
async function caricaBackup() {
  const box = $('#backupLista'); if (!box || store.st.mode === 'demo' || box.dataset.ok) return;
  box.dataset.ok = '1';
  const riga = (f, prima) => { const m = f.nome.match(/(\d{4})-(\d{2})-(\d{2})_(\d{2})-(\d{2})/); return `<div class="row between"><span>${prima}${m ? `${+m[3]}/${+m[2]}/${m[1]} alle ${m[4]}:${m[5]}` : esc(f.nome)}</span><span class="row"><button type="button" class="btn sm" data-act="backupScarica" data-arg="${esc(f.path)}">Scarica</button><button type="button" class="btn sm" data-act="backupRipristina" data-arg="${esc(f.path)}">Ripristina</button></span></div>`; };
  try {
    const tutti = (await store.elencoFile(`${store.owner()}/backup`)).reverse();
    const L = tutti.filter(f => /^backup-.*\.json$/.test(f.nome)), P = tutti.filter(f => /^prima-del-ripristino-.*\.json$/.test(f.nome));
    box.innerHTML = (L.length ? L.slice(0, 7).map((f, i) => riga(f, i === 0 ? '<b>Ultimo:</b> ' : '')).join('') + (L.length > 7 ? `<span class="muted">e altri ${L.length - 7} più vecchi</span>` : '')
      : '<span class="muted">Il primo backup automatico arriva stanotte.</span>')
      + (P.length ? `<b>Copie fatte prima di un ripristino</b>${P.slice(0, 5).map(f => riga(f, '')).join('')}` : '');
  } catch { box.innerHTML = '<span class="muted">Non riesco a leggere i backup: controlla la rete.</span>'; box.dataset.ok = ''; }
}
async function ripristinaDaArchivio(path) {
  toast('Leggo la copia…');
  let testo;
  try { const r = await fetch(await store.fileUrl(path)); if (!r.ok) throw new Error('http'); testo = await r.text(); }
  catch { toast('Copia non disponibile, riprova'); return; }
  await anteprimaRipristino(testo);
}
/** Mostra cosa cambierebbe ripristinando la copia: finché non confermi non si salva niente. */
async function anteprimaRipristino(testo) {
  if (!GESTORE()) return;
  let copia;
  try { copia = leggiCopia(testo); } catch (e) { toast(e.userMsg || 'Non riesco a leggere la copia'); return; }
  if (store.st.mode !== 'demo' && copia.titolare && copia.titolare !== store.owner()) { toast('Questa copia è di un altro account: non la ripristino'); return; }
  toast('Confronto con i dati di adesso…');
  if (!(await store.allineato())) { toast('Serve la connessione, con tutto sincronizzato. Riprova'); return; }
  mostraRipristino(copia, confrontaCopia(copia, store.fotografia()));
}
function mostraRipristino(copia, c) {
  const demo = store.st.mode === 'demo';
  const quando = copia.creato ? new Date(copia.creato).toLocaleString('it-IT', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'data sconosciuta';
  const nomi = { amm: Object.fromEntries(AMM), stato: Object.fromEntries(STATI), urgenza: Object.fromEntries(URG) };
  const elenco = (id, titolo, L, riga) => L.length ? tend(id, titolo, L.length, TIPI_COPIA.map(([k, nome]) => { const X = L.filter(x => x.kind === k); return X.length ? `<div><b>${nome} (${X.length})</b>${X.map(x => `<div class="small" style="padding:4px 0;overflow-wrap:anywhere">${riga(x)}</div>`).join('')}</div>` : ''; }).join('')) : '';
  const nome = x => esc(nomeScheda(x.kind, x.id, x.dopo || x.prima));
  const firme = c.cambiano.filter(x => x.perdeFirma);
  const avvisi = [
    firme.length && `<div class="notice"><b>Attenzione: ${firme.length === 1 ? 'una scheda firmata o accettata' : `${firme.length} schede firmate o accettate`}</b> dopo la copia ${firme.length === 1 ? 'tornerebbe' : 'tornerebbero'} senza firma: ${firme.slice(0, 5).map(nome).join('; ')}${firme.length > 5 ? '…' : ''}</div>`,
    !demo && !copia.titolare && '<div class="notice">Questa copia non dice di quale account è: controlla che sia la tua.</div>',
    copia.scartate && `<div class="notice">${copia.scartate === 1 ? 'Una scheda della copia non si legge e verrà saltata' : `${copia.scartate} schede della copia non si leggono e verranno saltate`}.</div>`,
  ].filter(Boolean).join('');
  const intro = `<div>Copia del <b>${esc(quando)}</b>, con ${copia.righe.length} schede. ${c.uguale} sono già uguali a adesso.</div>`;
  if (!c.tornano.length && !c.cambiano.length && !c.soloOra.length) { openSheet('Ripristina una copia', `${intro}${avvisi}<div class="notice">Non c'è niente da ripristinare: i dati di adesso sono uguali alla copia.</div>`, null); return; }
  openSheet('Ripristina una copia', `${intro}${avvisi}
    ${elenco('ripTornano', 'Tornano: adesso non ci sono', c.tornano, nome)}
    ${elenco('ripCambiano', 'Cambiano: tornano com\'erano', c.cambiano, x => `${nome(x)}<div class="muted">${differenze(x.prima, x.dopo, nomi).map(esc).join(' · ')}</div>`)}
    ${elenco('ripSolo', 'Ci sono solo adesso', c.soloOra, nome)}
    ${c.soloOra.length ? `<label class="radiorow"><input type="checkbox" name="ripTogli"><span><b>Togli anche quelle che ci sono solo adesso (${c.soloOra.length})</b><small>Se non spunti, restano dove sono.</small></span></label>` : ''}
    <div class="small muted">Non vengono toccati: foto e PDF, accessi, prenotazioni e richieste dei rivenditori, documenti già mandati, link d'invito e calendario dell'iPhone. Se una foto è stata eliminata dopo la copia, la scheda torna ma la foto no.</div>
    <div class="small muted">${demo ? 'Prima di cambiare i dati, l\'app scarica una copia di quelli di adesso.' : 'Prima di cambiare i dati, l\'app salva una copia di quelli di adesso nella tua cartella privata: la ritrovi qui, sotto «Copie fatte prima di un ripristino».'}</div>
    <label class="radiorow"><input type="checkbox" name="ripOk"><span><b>Ho controllato e voglio ripristinare</b><small>${demo ? 'Cambia i dati su questo dispositivo.' : 'Cambia i dati su tutti i dispositivi.'}</small></span></label>`,
  async fd => {
    if (!fd.get('ripOk')) throw Object.assign(new Error('conferma'), { userMsg: 'Spunta «Ho controllato e voglio ripristinare»' });
    const modifiche = modificheDa(c, !!fd.get('ripTogli'));
    if (!modifiche.length) throw Object.assign(new Error('niente'), { userMsg: 'Così non cambia niente: spunta anche «Togli» oppure annulla' });
    if (!(await store.allineato())) throw Object.assign(new Error('rete'), { userMsg: 'Serve la connessione: non ho cambiato niente' });
    const attuali = store.fotografia(), ora = confrontaCopia(copia, attuali);
    if (!stessoConfronto(c, ora)) { mostraRipristino(copia, ora); throw Object.assign(new Error('cambiati'), { userMsg: 'Nel frattempo i dati sono cambiati: ricontrolla l\'anteprima' }); }
    await salvaPrimaDelRipristino(attuali);
    await store.ripristina(modifiche);
    toast(modifiche.length === 1 ? 'Ripristinata 1 scheda' : `Ripristinate ${modifiche.length} schede`);
  }, { saveLabel: 'Ripristina' });
}
/** Copia dei dati di adesso, riletta per essere sicuri che ci sia davvero. Se non riesce, il ripristino si ferma. */
async function salvaPrimaDelRipristino(attuali) {
  const adesso = new Date(), copia = JSON.stringify(creaCopia(attuali, store.owner() || '', adesso.toISOString()));
  const nome = `prima-del-ripristino-${adesso.toLocaleString('sv-SE', { timeZone: 'Europe/Rome' }).replace(' ', '_').replace(/:/g, '-')}.json`;
  const blob = new Blob([copia], { type: 'application/json' });
  if (store.st.mode === 'demo') {
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: nome });
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    return;
  }
  try {
    const r = await fetch(await store.fileUrl(await store.caricaFisso(`backup/${nome}`, blob)));
    if (!r.ok || await r.text() !== copia) throw new Error('copia diversa');
  } catch (e) { console.warn(e); throw Object.assign(new Error('copia'), { userMsg: 'Non riesco a salvare la copia di sicurezza: non ho cambiato niente' }); }
}
function rSet() {
  const ps = pushState();
  const L = [...S.cartelle].sort((a, b) => String(a.nome).localeCompare(b.nome));
  return `<div class="row between"><h2>Cartelle e impostazioni</h2></div>
  <section class="stack"><h3>Backup dei dati</h3>
    <div class="panel stack"><div class="small muted">Ogni notte l'app salva una copia di tutti i dati (lavori, interventi, clienti, preventivi, consuntivi, moduli, accessi) nella tua cartella privata e tiene le ultime 30. Foto e PDF restano salvati dove sono. Puoi anche scaricare una copia adesso e tenerla sul computer.</div>
      <div id="backupLista" class="stack small"><span class="muted">${store.st.mode === 'demo' ? 'Nella modalità prova i backup non ci sono.' : 'Carico l\'elenco…'}</span></div>
      <div class="row"><button class="btn sm primary" data-act="backupOra" type="button">${svg('doc', 'i')} Scarica una copia adesso</button><label class="btn sm">Ripristina da un file<input type="file" id="copiaIn" accept="application/json,.json" hidden></label></div>
      <div class="small muted">Prima di ripristinare vedi cosa cambia e devi confermare.</div></div>
  </section>
  <section class="stack"><h3>Calendario sull'iPhone e cantieri</h3>
    ${boxCalendario()}
    <button class="btn" data-act="menuGo" data-arg="cantieri" type="button">${svg('pin')} Tutti gli indirizzi dei cantieri</button>
  </section>
  <section class="stack"><div class="row between"><h3>Cartelle di lavoro</h3><button class="btn sm primary" data-act="newCart" type="button">${svg('plus')} Cartella</button></div>
    <div class="panel">${L.map(c => `<div class="folder">${svg('folder')}<div class="mid"><b>${esc(c.nome)}</b><span>${esc(c.nota || c.url || '')}</span></div>${isUrl(c.url) ? `<a class="btn sm" href="${esc(c.url)}" target="_blank" rel="noopener">Apri</a>` : ''}<button class="btn sm ghost" data-act="editCart" data-id="${c.id}" type="button">Modifica</button></div>`).join('') || `<div class="small muted">Aggiungi qui le cartelle che usi per l'attività (preventivi, schede tecniche, foto cantieri). Con un tocco si aprono su iPhone, iPad e Mac.</div>`}</div>
    <details class="panel small"><summary><b>Come ottenere il link di una cartella iCloud Drive</b></summary>
      <ol class="ios-steps" style="margin-top:8px">
        <li>Sposta la cartella dell'attività in iCloud Drive (sul Mac: Finder › iCloud Drive).</li>
        <li>Sul Mac: tasto destro sulla cartella › <b>Condividi</b> › <b>Condividi file</b> (o "Collabora"), scegli "Solo le persone invitate", poi <b>Copia link</b>.</li>
        <li>Su iPhone: app File › tieni premuto sulla cartella › <b>Condividi</b> › <b>Collabora</b> › <b>Copia link</b>.</li>
        <li>Incolla il link qui. Aprendolo, la cartella si apre in iCloud (app File su iPhone e iPad, Finder o browser sul Mac).</li>
      </ol>
      <p class="muted">Funzionano anche i link di Google Drive, Dropbox o OneDrive. Ogni posa può avere anche la sua cartella e i suoi allegati.</p>
    </details>
  </section>
  <section class="stack"><h3>Listino e preventivi</h3><div class="panel stack">
    <div class="row between"><span>Listino ${esc(LIST().anno || '')} · <b class="num">${LIST().voci.length}</b> voci</span><button class="btn sm" data-act="menuGo" data-arg="listino" type="button">Apri</button></div>
    <div class="row between"><span class="small">Dati azienda e IVA predefinita (<b>${esc(ivaOf(AZ().ivaPredefinita)[1])}</b>)</span><button class="btn sm" data-act="editAzienda" type="button">Modifica</button></div>
  </div></section>
  <section class="stack"><h3>Notifiche</h3><div class="panel stack">${statoDispositivo()}<button class="btn" data-act="setNotifiche" type="button">${svg('bell')} Scegli notifiche e orari</button></div></section>
  ${!standalone() ? `<section class="stack"><h3>Installa come app</h3><div class="panel small"><ol class="ios-steps"><li><b>iPhone e iPad:</b> in Safari tocca <b>Condividi</b> › <b>Aggiungi alla schermata Home</b>.</li><li><b>Mac:</b> in Safari menu <b>File › Aggiungi al Dock</b>.</li><li><b>Windows:</b> in Edge menu <b>⋯ › App › Installa questo sito come app</b>.</li></ol></div></section>` : ''}
  <section class="stack"><h3>Programma per Windows e Mac</h3><div class="panel small stack"><div>Il Diario di Posa come programma da installare sul computer: si apre dal menu Start o dalle Applicazioni e si aggiorna da solo.</div>
    <div class="row"><a class="btn sm primary" href="https://github.com/jacopo-cassero/diario-di-posa/releases/latest" target="_blank" rel="noopener">Scarica per Windows o Mac</a></div>
    <div class="muted">Windows: <b>Diario-di-Posa-win-x64.exe</b>. Mac con chip Apple: <b>…mac-arm64.dmg</b>; Mac Intel: <b>…mac-x64.dmg</b>. Alla prima apertura il computer chiede conferma perché il programma non è firmato.</div></div></section>
  <section class="stack"><h3>Account</h3><div class="panel row between">
    ${store.st.mode === 'demo' ? '<span class="small muted">Modalità prova, senza account.</span>' : `<span class="small">Collegato come <b>${esc(store.st.email)}</b>${store.st.lastSync ? `<br><span class="muted">Ultima sincronizzazione ${store.st.lastSync.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })}</span>` : ''}</span><button class="btn sm" data-act="logout" type="button">Esci</button>`}
  </div></section>`;
}
/* Notifiche dei rivenditori (e dei dipendenti) senza tasto «Attiva»: se il telefono le ha già permesse si iscrive da solo;
   se non ha ancora deciso, la richiesta del telefono compare al primo tocco nell'app (il permesso lo può dare solo la persona). */
let pushAutoFatto = false;
async function iscriviPush(chiedi) {
  try {
    let perm = Notification.permission;
    if (perm === 'default' && chiedi) perm = await Notification.requestPermission();
    if (perm !== 'granted') { render(); return; }
    const reg = await navigator.serviceWorker.ready;
    let sub = await reg.pushManager.getSubscription();
    if (!sub) {
      const raw = atob(CFG.vapidPublicKey.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - CFG.vapidPublicKey.length % 4) % 4));
      sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: Uint8Array.from(raw, c => c.charCodeAt(0)) });
    }
    await store.savePush(sub);
    if (chiedi) toast('Notifiche attive: ti avviso dei documenti da firmare e delle date');
  } catch (e) { console.warn('notifiche', e); }
}
function avviaPushAuto() {
  if (pushAutoFatto || GESTORE() || store.st.mode === 'demo' || !navigator.onLine) return;
  const ps = pushState(); if (ps !== 'granted' && ps !== 'default') return;
  pushAutoFatto = true;
  if (ps === 'granted') iscriviPush(false);
  else document.addEventListener('pointerup', () => iscriviPush(true), { once: true, capture: true });
}
/** Solo quando le notifiche non possono arrivare: su iPhone senza l'app nella schermata Home, o bloccate. */
function bannerPushRiv() {
  const ps = pushState(); let via = false; try { via = localStorage.getItem('ddp:bannerPush') === ps; } catch {}
  if (via || !['install', 'denied'].includes(ps)) return '';
  return `<div class="notice small row between" id="bannerPush"><span>${ps === 'install' ? '<b>Per ricevere avvisi e promemoria</b> aggiungi l\'app alla schermata Home: in Safari tocca <b>Condividi › Aggiungi alla schermata Home</b>, poi apri l\'app da lì.' : '<b>Le notifiche sono bloccate</b> su questo dispositivo: riattivale dalle impostazioni del telefono o del browser per ricevere avvisi e promemoria.'}</span><button type="button" class="linkbtn" data-act="bannerPushVia" data-arg="${ps}">Ok</button></div>`;
}
async function pushOn() {
  try {
    if (!('serviceWorker' in navigator)) throw new Error('Notifiche non supportate');
    const perm = await Notification.requestPermission();
    if (perm !== 'granted') { toast('Notifiche non consentite'); render(); return; }
    const reg = await navigator.serviceWorker.ready;
    let sub = await reg.pushManager.getSubscription();
    if (!sub) {
      const raw = atob(CFG.vapidPublicKey.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - CFG.vapidPublicKey.length % 4) % 4));
      sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: Uint8Array.from(raw, c => c.charCodeAt(0)) });
    }
    await store.savePush(sub);
    toast('Notifiche attive');
  } catch (e) { console.warn(e); toast('Non sono riuscito ad attivare le notifiche: ' + (e.message || 'riprova')); }
  render();
}

/* ---------- foglio modale ---------- */
let onSubmit = null, sheetDel = null;
function openSheet(title, body, submit, { saveLabel = 'Salva', del = null, extra = '', autosave = false } = {}) {
  $('#sheet').dataset.giorno = '';
  sheetAuto = !!(autosave && submit); autoSporco = false; clearTimeout(autoT);
  $('#sheetTitle').textContent = title;
  $('#sheetBody').innerHTML = body;
  onSubmit = submit; sheetDel = del;
  $('#sheetFoot').innerHTML = `${del ? `<button type="button" class="btn danger" data-act="del">Elimina</button>` : ''}${extra}<span class="sp"></span><button type="button" class="btn" data-act="close">${submit && !sheetAuto ? 'Annulla' : 'Chiudi'}</button>${submit ? `<button type="submit" class="btn primary" id="saveBtn" data-l="${esc(saveLabel)}">${saveLabel}</button>` : ''}`;
  $('#sheet').hidden = false;
  aggiornaCliInfo();
  $('#sheetBody').scrollTop = 0;
  hydrateFiles($('#sheetBody')); hydrateFotoRich($('#sheetBody')); hydrateFileCant($('#sheetBody'));
}
function closeSheet() { $('#sheet').hidden = true; onSubmit = null; sheetDel = null; sheetAuto = false; autoSporco = false; clearTimeout(autoT); }
/* Salvataggio automatico (pose e interventi già salvati): ogni modifica si salva da sola dopo un attimo,
   e comunque prima di qualsiasi tasto della scheda (Consuntivo, Rapporto, Modulo, Chiudi…). */
let sheetAuto = false, autoSporco = false, autoT = 0, zitto = false;
function salvaAuto() {
  clearTimeout(autoT);
  if (!sheetAuto || !autoSporco || !onSubmit) return false;
  const form = $('#sheetForm');
  if ([...form.querySelectorAll('[required]')].some(i => !String(i.value).trim())) return false;   // manca un dato obbligatorio: aspetto
  autoSporco = false; zitto = true;
  try { const r = onSubmit(new FormData(form), form); if (r?.catch) r.catch(err => console.warn(err)); }
  catch (err) { console.warn(err); autoSporco = true; zitto = false; return false; }
  zitto = false;
  const b = $('#saveBtn'); if (b) { b.textContent = '✓ Salvato'; clearTimeout(b._t); b._t = setTimeout(() => { if (b.isConnected) b.textContent = b.dataset.l || 'Salva'; }, 1600); }
  render();
  return true;
}
const segnaModifica = e => {
  if (!sheetAuto || !e.target.closest || !e.target.closest('#sheetForm')) return;
  autoSporco = true; clearTimeout(autoT); autoT = setTimeout(salvaAuto, 1500);
};
document.addEventListener('input', segnaModifica, true);
document.addEventListener('invalid', e => { const d = e.target.closest && e.target.closest('details'); if (d) d.open = true; }, true);
document.addEventListener('change', segnaModifica, true);
// prima di qualsiasi tasto dentro la scheda salvo quello che hai scritto (tranne «Elimina»)
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('#sheet [data-act]');
  if (b && b.dataset.act !== 'del') salvaAuto();
  // tasti dentro il modulo (togli una riga, aggiungi una cosa da completare…): dopo il tasto salvo anche quella modifica
  if (b && sheetAuto && b.closest('#sheetForm')) setTimeout(() => { if (sheetAuto) { autoSporco = true; clearTimeout(autoT); autoT = setTimeout(salvaAuto, 1500); } }, 0);
}, true);
// app chiusa o messa in background: salvo subito
document.addEventListener('visibilitychange', () => { if (document.hidden) salvaAuto(); });
window.addEventListener('pagehide', () => salvaAuto());
$('#sheetForm').addEventListener('submit', async e => {
  e.preventDefault(); if (!onSubmit) return;
  const form = e.target;
  const bad = [...form.querySelectorAll('[required]')].find(i => !String(i.value).trim());
  if (bad) { bad.focus(); toast('Compila: ' + (bad.closest('label')?.querySelector('span')?.textContent || 'campo obbligatorio')); return; }
  const b = $('#saveBtn'); if (b) { b.disabled = true; b.textContent = 'Salvo…'; }
  try { await onSubmit(new FormData(form), form); closeSheet(); render(); }
  catch (err) { console.warn(err); toast(err.userMsg || 'Non sono riuscito a salvare, riprova.'); if (b) { b.disabled = false; b.textContent = b.dataset.l || 'Salva'; } }
});
const F = (label, inner, cls = '') => `<label class="f ${cls}"><span>${label}</span>${inner}</label>`;
const inp = (name, val, type = 'text', extra = '') => `<input id="f_${name}" name="${name}" type="${type}" value="${esc(val ?? '')}" ${type === 'number' ? 'step="any" inputmode="decimal"' : ''} ${extra}>`;
const sel = (name, opts, val) => `<select id="f_${name}" name="${name}">${opts.map(([k, l]) => `<option value="${esc(k)}" ${k === val ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
const matRow = (m = {}, buy = false) => buy
  ? `<div class="matrow buy"><input name="mn" list="matlist" placeholder="Materiale" value="${esc(m.nome || '')}" aria-label="Materiale"><input name="mq" type="number" step="any" inputmode="decimal" placeholder="Q.tà" value="${esc(m.qta ?? '')}" aria-label="Quantità"><input class="u" name="mu" placeholder="pz" value="${esc(m.unita || '')}" aria-label="Unità"><input name="mp" type="number" step="any" inputmode="decimal" placeholder="€ cad." value="${esc(m.prezzoUnit ?? '')}" aria-label="Prezzo unitario"><button type="button" data-act="rmrow" aria-label="Togli riga">×</button></div>`
  : `<div class="matrow"><input name="mn" list="matlist" placeholder="Es. schiuma, silicone, viti" value="${esc(m.nome || '')}" aria-label="Materiale"><input name="mq" type="number" step="any" inputmode="decimal" placeholder="Q.tà" value="${esc(m.qta ?? '')}" aria-label="Quantità"><button type="button" data-act="rmrow" aria-label="Togli riga">×</button></div>`;
function readMats(fd, buy = false) {
  const n = fd.getAll('mn'), q = fd.getAll('mq'), u = fd.getAll('mu'), p = fd.getAll('mp');
  return n.map((x, i) => { const o = { nome: x.trim(), qta: n2(q[i]) }; if (buy) { o.unita = (u[i] || '').trim() || unitaMat(x) || 'pz'; o.prezzoUnit = n2(p[i]); } return o; }).filter(o => o.nome && o.qta);
}
const matBox = (list, buy = false, title = 'Materiale usato') => `<div class="fieldset"><div class="row between"><span class="fs-t">${title}</span><button type="button" class="btn sm" data-act="addrow" data-arg="${buy ? 'buy' : ''}">+ Riga</button></div>${buy ? '<div class="small muted">Nome · quantità · unità · prezzo unitario</div>' : ''}<div class="matrows" id="matrows">${(list && list.length ? list : [{}]).map(m => matRow(m, buy)).join('')}</div></div>`;

/* allegati: lista modificabile nel foglio aperto */
let sheetFiles = [];
/* Tendine della scheda: si apre solo quella che serve, ognuna dice quante cose contiene */
const tend = (id, titolo, n, corpo, aperta = false) => `<details class="tend" id="t_${id}" ${aperta ? 'open' : ''}><summary><span class="tend-t">${titolo}</span><span class="chip" id="n_${id}" ${n ? '' : 'hidden'}>${n || ''}</span></summary><div class="stack tend-c">${corpo}</div></details>`;
const fotoDelFoglio = () => sheetFiles.map((f, i) => [f, i]).filter(([f]) => eImmagine(f));
const docDelFoglio = () => sheetFiles.map((f, i) => [f, i]).filter(([f]) => !eImmagine(f));
const inputFile = (id, testo, accept = '') => `<label class="btn sm" for="${id}">${svg('clip')} ${testo}<input id="${id}" type="file" multiple ${accept ? `accept="${accept}"` : ''} style="position:absolute;width:1px;height:1px;opacity:0"></label>`;
const fotoFoglioHtml = () => { const L = fotoDelFoglio(); return L.length ? `<div class="thumbs big">${L.map(([f, i], k) => `<div class="thumbwrap"><button type="button" class="thumbbtn" data-act="openFoto" data-arg="${k}" aria-label="Apri la foto"><img data-file="${esc(f.mini || f.path)}" alt=""></button><button type="button" class="x" data-act="rmFile" data-arg="${i}" aria-label="Togli la foto">×</button></div>`).join('')}</div>` : '<div class="small muted">Nessuna foto: aggiungile dal cantiere.</div>'; };
const docFoglioHtml = () => { const L = docDelFoglio(); return L.length ? L.map(([f, i]) => `<div class="file">${svg('doc', 'i')}<button type="button" class="open" data-act="openFile" data-arg="${i}">${esc(f.nome)}</button><button type="button" class="x" data-act="rmFile" data-arg="${i}" aria-label="Togli allegato">×</button></div>`).join('') : '<div class="small muted">Preventivi, rapporti, schede tecniche, disegni. Massimo 50 MB per file.</div>'; };
/** Le due tendine «Documenti» e «Foto» della scheda (allegati). */
const tendineFile = () => tend('doc', 'Documenti', docDelFoglio().length, `<div class="files" id="filesDoc">${docFoglioHtml()}</div><div class="row">${inputFile('attach', 'Aggiungi documento')}</div>`)
  + tend('foto', 'Foto', fotoDelFoglio().length, `<div id="filesFoto">${fotoFoglioHtml()}</div><div class="row">${inputFile('attachFoto', 'Aggiungi foto', 'image/*')}</div>`);
function aggiornaFileFoglio() {
  const d = $('#filesDoc'), f = $('#filesFoto'), l = $('#filesList');
  if (d) d.innerHTML = docFoglioHtml(); if (f) { f.innerHTML = fotoFoglioHtml(); hydrateFiles(f); } if (l) l.innerHTML = filesHtml();
  const nd = $('#n_doc'), nf = $('#n_foto');
  if (nd) { nd.textContent = docDelFoglio().length || ''; nd.hidden = !docDelFoglio().length; }
  if (nf) { nf.textContent = fotoDelFoglio().length || ''; nf.hidden = !fotoDelFoglio().length; }
}
/** «Da posare»: le voci del lavoro con le quantità (per sapere subito cosa c'è da montare). */
const daPosareHtml = x => {
  const v = (x.righe || []).filter(r => r && r.voce !== 'km' && r.voce !== 'sconto' && (r.unita || 'pz') === 'pz' && n2(r.qta));
  return `<div class="small"><b>Da posare</b> <span class="muted">(dalle voci)</span>: ${v.length ? v.map(r => `${esc(num(n2(r.qta)))} × ${esc(r.descr || r.voce)}`).join(' · ') : '<span class="muted">nessuna voce a pezzo</span>'}</div>${n2(x.pezzi) ? `<div class="small"><b>Pezzi posati</b>: ${esc(num(n2(x.pezzi)))}</div>` : ''}`;
};
const filesBox = () => `<div class="fieldset"><div class="row between"><span class="fs-t">Allegati</span><label class="btn sm" for="attach">${svg('clip')} Aggiungi<input id="attach" type="file" multiple style="position:absolute;width:1px;height:1px;opacity:0"></label></div><div class="files" id="filesList">${filesHtml()}</div></div>`;
const filesHtml = () => sheetFiles.map((f, i) => `<div class="file">${svg('doc', 'i')}<button type="button" class="open" data-act="openFile" data-arg="${i}">${esc(f.nome)}</button><button type="button" class="x" data-act="rmFile" data-arg="${i}" aria-label="Togli allegato">×</button></div>`).join('') || '<div class="small muted">Preventivi, foto del cantiere, schede tecniche. Massimo 50 MB per file.</div>';
async function addFiles(list) {
  for (const file of list) {
    toast('Carico ' + file.name + '…');
    try {
      const blob = file.type.startsWith('image/') ? await shrink(file, 2000) : file;
      const path = await store.uploadFile(blob, file.name);
      sheetFiles.push({ nome: file.name, path, tipo: file.type });
      aggiornaFileFoglio();
    } catch (e) { toast(e.userMsg || 'Caricamento non riuscito'); }
  }
  toast('Allegati caricati');
}
async function openFile(path) {
  const w = window.open('', '_blank');
  const u = await store.fileUrl(path);
  if (!u) { w && w.close(); toast('File non disponibile'); return; }
  if (w) w.location.href = u; else location.href = u;
}

/* lavoro */
/* posa: giornata a pezzo (voci del listino) o a ore */
const GRUPPI_NON_PEZZI = ['Smontaggio, scarico, tiro al piano e tariffa oraria', 'Assistenza e manutenzione'];
/** Pezzi posati: tutte le voci di posa al pezzo (esclusi smontaggi, scarico, assistenza). */
function contaPezzi(righe) {
  const voci = LIST().voci;
  return sum((righe || []).filter(r => {
    if (r.unita !== 'pz') return false;
    const v = voci.find(x => x.id === r.voce);
    return v ? !GRUPPI_NON_PEZZI.includes(v.gruppo) : false;
  }), r => r.qta);
}
/** Descrizione della giornata creata dalle voci. */
function riepilogoVoci(righe) {
  return (righe || []).filter(r => r.voce !== 'sconto').map(r => {
    const extra = [r.blindato && 'blindato', r.luce && 'in luce', r.minimi && 'sotto il minimo'].filter(Boolean).join(', ');
    const nome = r.descr + (extra ? ` (${extra})` : '');
    return r.unita === 'corpo' ? nome : r.unita === 'ora' ? `${num(r.qta, 2)} ore ${nome.toLowerCase()}` : `${num(r.qta, 2)} × ${nome}`;
  }).join(', ');
}
const euroKm = () => { const v = LIST().euroKm; return v === undefined || v === null || v === '' ? 1 : n2(v); };
function separaKm(righe) { const r = righe || []; const k = r.find(x => x.voce === 'km'); return { km: k ? n2(k.kmGiorno ?? k.qta) : '', kmTot: k ? n2(k.qta) : 0, euro: k ? n2(k.prezzo) : euroKm(), altre: r.filter(x => x.voce !== 'km') }; }
/** Giorni di lavoro di una posa (dal giorno di inizio a quello di fine; sabato e domenica in mezzo si saltano se richiesto). */
function giorniPosa(l) {
  const da = l.data, a = l.dataFine && l.dataFine > l.data ? l.dataFine : l.data;
  if (!da) return [];
  const out = [];
  for (let d = pd(da); iso(d) <= a && out.length < 366; d.setDate(d.getDate() + 1)) {
    const k = iso(d), dow = d.getDay();
    if (l.soloFeriali !== false && !IMP().giornata.giorni.includes(dow) && k !== da && k !== a) continue;
    out.push(k);
  }
  return out;
}
const inPosa = (l, k) => k >= l.data && k <= (l.dataFine || l.data) && giorniPosa(l).includes(k);
function giorniForm() {
  const da = $('#f_data')?.value, a = $('#f_dataFine')?.value;
  return giorniPosa({ data: da, dataFine: a, soloFeriali: $('#f_soloFeriali') ? $('#f_soloFeriali').checked : true }).length || 1;
}
function aggiornaGiorni() {
  const info = $('#giorniInfo'); if (!info) return;
  const a = $('#f_dataFine').value, da = $('#f_data').value, g = giorniForm();
  $('#wrapFeriali').hidden = !(a && a > da);
  info.textContent = a && a < da ? 'La data di fine è prima di quella di inizio' : a && a > da ? `${g} giorni di lavoro` : 'Un solo giorno';
  info.classList.toggle('err', !!(a && a < da));
  const lk = $('#f_km')?.closest('label')?.querySelector('span'); if (lk) lk.textContent = g > 1 ? 'Km al giorno' : 'Trasferta km';
  const lo = $('#f_ore')?.closest('label')?.querySelector('span'); if (lo) lo.textContent = g > 1 ? 'Ore impiegate (totali)' : 'Ore impiegate';
  disegnaOrariGiorni();
  const fo = $('#f_ore'); if (fo && fo.dataset.auto === '1' && a >= da) fo.value = Math.round(oreGiornata(IMP().giornata) * g * 100) / 100;
}
const rigaKm = (km, euro) => ({ voce: 'km', descr: 'Trasferta', unita: 'km', qta: km, prezzo: euro, magg: '' });
const conKm = (righe, fd) => { const km = n2(fd.get('km')); return km > 0 ? [...righe, rigaKm(km, n2(fd.get('euroKm')))] : righe; };
const kmBox = (km, euro) => `<div class="g2">${F('Trasferta km', inp('km', km, 'number', 'placeholder="0"'))}${F('€ al km', inp('euroKm', euro, 'number'))}</div>`;
const tariffaOraria = () => n2((LIST().voci.find(v => v.id === 'ora') || {}).prezzo) || 30;
function calcoloDi(l) {
  if (l.calcolo) return l.calcolo;
  const r = l.righe || [];
  return r.length && r.every(x => x.unita === 'ora') ? 'ore' : 'pezzo';
}

/* ===== Cantiere chiuso: una pagina sola, con documenti firmati, foto e diario ===== */
/** Chiuso = consuntivo accettato (da fatturare, da incassare o incassato). */
const cantiereChiuso = x => !!x && GESTORE() && !x.forse && ['cons', 'fatt', 'pag'].includes(x.amm);
function sheetChiuso(kind, x) {
  const pos = kind === 'lavori', quando = pos ? (x.dataFine && x.dataFine > x.data ? `dal ${dIt(x.data)} al ${dIt(x.dataFine)}` : dIt(x.data)) : dIt(x.dataProg || x.data);
  const amm = ammOf(x.amm), imp = n2(pos ? (x.importoCons ?? x.importo) : (x.importoCons ?? x.costo));
  const all = (x.allegati || []).filter(f => f && f.path), foto = all.filter(eImmagine), file = all.filter(f => !eImmagine(f));
  const p = x.preventivoId ? S.preventivi.find(y => y.id === x.preventivoId) : null;
  const mods = S.moduli.filter(m => m.ref?.id === x.id);
  const rif = rifDi(x), cfin = x.clienteFinale || (rif && rif !== x.cliente ? rif : '');
  const doc = [];
  if (p) doc.push(`<div class="file">${svg('doc', 'i')}<button type="button" class="open" data-act="${p.firmato?.path ? 'apriFirmatoTit' : 'chiusoPdf'}" ${p.firmato?.path ? `data-arg="${esc(p.firmato.path)}"` : `data-arg="prev" data-id="${esc(p.id)}"`}>Preventivo ${esc(p.numero || '')}${p.firmato?.path ? ' · firmato' : ''}</button>${p.firmaRiv?.firmatario ? `<small class="muted">${esc(p.firmaRiv.firmatario)}</small>` : ''}</div>`);
  if (x.consFirmaRiv?.path) doc.push(`<div class="file">${svg('doc', 'i')}<button type="button" class="open" data-act="apriFirmatoTit" data-arg="${esc(x.consFirmaRiv.path)}">Consuntivo · firmato</button><small class="muted">${esc(x.consFirmaRiv.firmatario || '')}</small></div>`);
  else doc.push(`<div class="file">${svg('doc', 'i')}<button type="button" class="open" data-act="${x.consRap ? 'rapCons' : 'chiusoPdf'}" data-arg="${x.consRap ? kind : 'cons:' + kind}" data-id="${esc(x.id)}">Consuntivo${x.consFirma ? ' · firmato dal cliente' : ''}</button></div>`);
  mods.forEach(m => doc.push(`<div class="file">${svg('clip2', 'i')}<button type="button" class="open" data-act="chiusoPdf" data-arg="mod" data-id="${esc(m.id)}">${esc(m.titolo || 'Modulo')}${m.stato === 'firmato' ? ' · firmato' : ''}</button></div>`));
  file.forEach((f, i) => { if (p?.firmato?.path && f.path === p.firmato.path) return; doc.push(`<div class="file">${svg('doc', 'i')}<button type="button" class="open" data-act="chiusoFile" data-arg="${kind}" data-id="${esc(x.id)}" data-n="${i}">${esc(f.nome || 'File')}</button></div>`); });
  openSheet(pos ? 'Posa chiusa' : 'Intervento chiuso', `
    <div class="stack chiuso">
      <div class="row between"><div><b>${esc(rif || x.cliente || (pos ? 'Posa' : 'Intervento'))}</b><div class="small muted">${esc(quando)}${x.indirizzo ? ' · ' + esc(x.indirizzo) : ''}</div></div>${imp ? `<span class="price">${eur(imp)}</span>` : ''}</div>
      <div class="row"><span class="chip ${amm[2]}">${esc(amm[1])}</span>${x.amm !== 'pag' ? `<button class="btn sm" data-act="amm" data-arg="${kind}" data-id="${esc(x.id)}" type="button">${PROSSIMO[x.amm]}</button>` : ''}</div>
      <div class="fieldset"><span class="fs-t">Rivenditore e cliente</span>
        <div class="small"><b>${esc(x.cliente || '—')}</b>${x.sede ? ' · ' + esc(x.sede) : ''}</div>
        ${cfin ? `<div class="small">Cliente finale: ${esc(cfin)}</div>` : ''}
        ${telefoni(x).length ? `<div class="small">Tel. ${esc(telTesto(x))}</div>` : ''}
        ${(pos ? x.installato : x.descrizione) ? `<div class="small muted prewrap">${esc(pos ? x.installato : x.descrizione)}</div>` : ''}
      </div>
      <div class="fieldset"><span class="fs-t">Documenti</span><div class="files">${doc.join('')}</div></div>
      ${foto.length ? `<div class="fieldset"><span class="fs-t">Foto (${foto.length})</span><div class="thumbs">${foto.map((f, i) => `<button type="button" class="thumbbtn" data-act="chiusoFoto" data-arg="${kind}" data-id="${esc(x.id)}" data-n="${i}" aria-label="Apri la foto ${i + 1}"><img data-file="${esc(f.mini || f.path)}" alt=""></button>`).join('')}</div></div>` : ''}
      ${dalRivHtml(kind, x)}
      ${diarioHtml(kind, x)}
      <button type="button" class="btn sm ghost" data-act="schedaCompleta" data-arg="${kind}" data-id="${esc(x.id)}">Apri la scheda completa (per correggere)</button>
    </div>`, null);
}
/** Posa di più giorni: un giorno diventa un altro cantiere, oppure lo togli (se è in mezzo, i giorni dopo continuano la stessa posa). */
function giornateTitHtml(l) {
  if (!l?.dataFine || l.dataFine <= l.data || l.fatto) return '';
  const G = []; for (let k = l.data; k <= l.dataFine; k = piuGiorni(k, 1)) G.push(k);
  return `<details class="fieldset"><summary class="fs-t">Le giornate (${G.length})</summary>
    <div class="small muted">Se un giorno fai un altro cantiere, staccalo qui: non devi cancellare e rifare la posa.</div>
    <div class="stack">${G.map(g => `<div class="row between giornorow"><span class="small"><b>${esc(fmtD(g, { weekday: 'short', day: 'numeric', month: 'short' }))}</b></span><span class="row"><button type="button" class="btn sm" data-act="titDividi" data-id="${esc(l.id)}" data-arg="${g}">Altro cantiere</button><button type="button" class="btn sm" data-act="titTogliG" data-id="${esc(l.id)}" data-arg="${g}">Togli</button></span></div>`).join('')}</div>
  </details>`;
}
/** Toglie il giorno g dalla posa; restituisce l'id della continuazione se il giorno era in mezzo. */
function togliGiornoLocale(l, g) {
  const i = l.data, f = l.dataFine && l.dataFine > i ? l.dataFine : i, og = l.orariGiorni || {};
  const tra = (a, b) => Object.fromEntries(Object.entries(og).filter(([k]) => k >= a && k <= b));
  let ni = i, nf = f, cont = null;
  if (g === i) ni = piuGiorni(i, 1); else if (g === f) nf = piuGiorni(f, -1);
  else {
    nf = piuGiorni(g, -1); const ci = piuGiorni(g, 1);
    const pick = ['cliente', 'clienteId', 'sede', 'riferimento', 'indirizzo', 'telefono', 'telefonoChi', 'telefono2', 'telefono2Chi', 'oraInizio', 'oraFine', 'tuttoGiorno', 'forse', 'soloFeriali', 'calcolo'];
    const c = Object.fromEntries(pick.filter(k => l[k] !== undefined).map(k => [k, l[k]]));
    cont = store.put('lavori', null, { ...c, data: ci, dataFine: f > ci ? f : '', righe: [], orariGiorni: tra(ci, f), parteDi: l.id, note: `Continua la posa iniziata il ${dIt(i)}` });
  }
  const d = { ...stripId(l), data: ni, dataFine: nf > ni ? nf : '', orariGiorni: tra(ni, nf) };
  if (!Object.keys(d.orariGiorni).length) delete d.orariGiorni;
  store.put('lavori', l.id, d);
  return cont;
}
function sheetLav(l, prefill) {
  if (l?.id && !prefill && sospesiAperti(l).length) { intDaSospesiAuto('lavori', l.id); l = S.lavori.find(x => x.id === l.id) || l; }
  if (l && !prefill && cantiereChiuso(l) && UI.schedaCompleta !== l.id) return sheetChiuso('lavori', l);
  const isNew = !l; l = l || { data: UI.day, amm: 'da_cons', calcolo: 'pezzo', ...(prefill || {}) };
  OG_PRIMA = { ...(l.orariGiorni || {}) };
  sheetFiles = [...(l.allegati || [])];
  const calcolo = calcoloDi({ ...l, righe: separaKm(l.righe).altre });
  const KM = separaKm(l.righe);
  const righeOre = calcolo === 'ore' ? KM.altre : [];
  const tariffa = righeOre[0] ? n2(righeOre[0].prezzo) : tariffaOraria();
  const notaVecchia = !l.note && !(l.righe || []).length && l.installato ? l.installato : '';
  openSheet(isNew ? 'Nuova posa' : 'Posa', `
    ${modRivHtml(l, 'lavori')}${isNew ? '' : dalRivHtml('lavori', l)}${isNew || !GESTORE() ? '' : giornateTitHtml(l)}${isNew || !GESTORE() ? '' : tend('diario', 'Il mio diario', (l.diario || []).length, diarioHtml('lavori', l))}
    ${l.preventivoId && isNew ? `<div class="notice small">Dal preventivo accettato: scegli la data e salva.</div>` : ''}
    ${campoCliente('cliente', 'Cliente', l.cliente, 'placeholder="Nome o impresa"')}
    <div id="sedeBox">${campoSede(l)}</div>
    <div class="cliline small" id="cliInfo"></div>
    <div id="cantBox" class="stack" data-self="${esc(l.id || '')}"></div>
    ${F('Riferimento', inp('riferimento', l.riferimento ?? l.clienteFinale, 'text', 'placeholder="Es. Sig. Rossi (cliente finale), referente in cantiere" list="riflist"'))}
    <div class="g2">${F('Dal giorno', inp('data', l.data, 'date', 'required'))}${F('Al giorno', inp('dataFine', l.dataFine, 'date'))}</div>
    ${campoOrario(l, 'lav')}
    <div class="row between small"><span class="muted" id="giorniInfo"></span><label class="check small"><input type="checkbox" name="forse" id="f_forse" ${l.forse ? 'checked' : ''}> Data forse (non ancora sicura)</label><label class="check small" id="wrapFeriali" hidden><input type="checkbox" id="f_soloFeriali" name="soloFeriali" ${l.soloFeriali !== false ? 'checked' : ''}> Salta i giorni non lavorativi</label></div>
    ${F('Indirizzo cantiere', inp('indirizzo', l.indirizzo, 'text', 'placeholder="Via, civico, comune"'))}
    ${campiTel(l)}
    ${campoSquadra(l)}
    ${tend('lav', 'Lavoro e voci', (l.righe || []).filter(r => r && r.voce !== 'km').length, `
    ${isNew && l.preventivoId ? '' : boxPrevLavoro(l, 'lavori')}
    ${F('Calcolo della giornata', sel('calcolo', [['pezzo', 'A pezzo · voci del listino'], ['ore', 'A ore · tariffa oraria']], calcolo))}
    <div class="g3">
      ${F('Ore impiegate', inp('ore', l.ore, 'number'))}
      <label class="f" id="wrapPezzi" ${calcolo === 'ore' ? 'hidden' : ''}><span>Pezzi posati</span>${inp('pezzi', l.pezzi, 'number')}</label>
      <label class="f" id="wrapTariffa" ${calcolo === 'ore' ? '' : 'hidden'}><span>Tariffa €/ora</span>${inp('tariffa', tariffa, 'number')}</label>
      ${F('Importo €', inp('importo', l.importo, 'number'))}
    </div>
    ${impHint()}
    ${kmBox(KM.km, KM.euro)}
    <label class="check urgcheck"><input type="checkbox" id="f_urgApp" name="urgApp" ${l.urgenzaApplicata ? 'checked' : ''}> Posa urgente: maggiorazione urgenza ${num(LIST().urgenzaPct)}%</label>
    <div id="modoPezzo" ${calcolo === 'ore' ? 'hidden' : ''}>${righeBox(calcolo === 'ore' ? [] : KM.altre, 'lav')}</div>
    <div class="notice small" id="modoOre" ${calcolo === 'ore' ? '' : 'hidden'}>Importo = ore impiegate × tariffa oraria (+ urgenza) + trasferta.</div>
    ${F('Situazione', sel('amm', AMM.map(a => [a[0], a[1]]), l.amm || 'da_cons'))}`, isNew)}
    ${tend('mat', 'Materiale', (l.materiali || []).filter(m => m?.nome).length, `${daPosareHtml(l)}<div id="stimaMat" class="panel stack" hidden></div>${matBox(l.materiali)}`)}
    ${tendineFile()}
    ${tend('note', 'Note e cose da completare', sospesiAperti(l).length + ((l.note || notaVecchia) ? 1 : 0), boxNoteSospesi({ ...l, note: l.note || notaVecchia }), !!(l.note || notaVecchia || sospesiAperti(l).length))}
    ${tend('cart', 'Cartella di lavoro', 0, `<div class="fieldset"><span class="fs-t">Cartella</span>
      <div class="g2">${F('Cartella di lavoro', sel('cartellaId', [['', 'Nessuna'], ...S.cartelle.map(c => [c.id, c.nome])], l.cartellaId || ''))}${F('Link cartella del cantiere', inp('cartellaUrl', l.cartellaUrl, 'url', 'placeholder="https://www.icloud.com/…"'))}</div>
    </div>
    `)}
  `, async fd => {
    const mats = readMats(fd);
    const modo = fd.get('calcolo');
    const ore = n2(fd.get('ore'));
    let righe, installato, pezzi;
    if (modo === 'ore') {
      righe = ore ? [{ voce: 'ora', descr: 'Tariffa oraria', unita: 'ora', qta: ore, prezzo: n2(fd.get('tariffa')), magg: '' }] : [];
      installato = ore ? `Giornata a ore: ${num(ore, 2)} ore` : 'Giornata a ore';
      pezzi = 0;
    } else {
      righe = leggiRighe();
      installato = riepilogoVoci(righe);
      pezzi = n2(fd.get('pezzi'));
    }
    const dataFine = fd.get('dataFine') && fd.get('dataFine') > fd.get('data') ? fd.get('dataFine') : '';
    if (fd.get('dataFine') && fd.get('dataFine') < fd.get('data')) throw Object.assign(new Error('date'), { userMsg: 'La data di fine è prima di quella di inizio' });
    const soloFeriali = !!fd.get('soloFeriali') || !dataFine;
    const gg = giorniPosa({ data: fd.get('data'), dataFine, soloFeriali }).length || 1;
    const kmG = n2(fd.get('km'));
    if (kmG > 0) righe = [...righe, { ...rigaKm(kmG * gg, n2(fd.get('euroKm'))), descr: gg > 1 ? `Trasferta (${gg} giorni × ${num(kmG, 1)} km)` : 'Trasferta', kmGiorno: kmG, giorni: gg }];
    if (gg > 1) installato = [installato, `${gg} giorni`].filter(Boolean).join(', ');
    if (kmG > 0) installato = [installato, `trasferta ${num(kmG * gg, 1)} km`].filter(Boolean).join(', ');
    const d = { riferimento: String(fd.get('riferimento') || '').trim(), data: fd.get('data'), dataFine, soloFeriali, urgenzaApplicata: !!fd.get('urgApp'), urgenzaPct: LIST().urgenzaPct, cliente: fd.get('cliente').trim(), indirizzo: fd.get('indirizzo').trim(), ...leggiTel(fd), notaPiede: String(fd.get('notaPiede') || '').trim(), calcolo: modo, installato, pezzi, ore, importo: n2(fd.get('importo')), righe, materiali: mats, amm: fd.get('amm'), note: String(fd.get('note') || '').trim(), sospesi: leggiSospesi(), cartellaId: fd.get('cartellaId') || '', cartellaUrl: fd.get('cartellaUrl').trim(), allegati: sheetFiles };
    { const cur = !isNew && S.lavori.find(x => x.id === l.id); const pv = cur ? cur.preventivoId : l.preventivoId; if (pv) d.preventivoId = pv; }
    if (l.esempio) d.esempio = true;
    d.clienteId = assicuraCliente(d.cliente);
    conSquadra('lavori', isNew ? null : l.id, d, fd);
    Object.assign(d, leggiOrario(fd));
    { const og = leggiOrariGiorni(fd, d); if (Object.keys(og).length) d.orariGiorni = og; else delete d.orariGiorni; }
    if (fd.get('forse')) d.forse = true; else delete d.forse;
    if (isNew && l.prenotazioneId) d.prenotazioneId = l.prenotazioneId;
    if (d.data && d.daProgrammare) delete d.daProgrammare;   // posa rimandata e riprogrammata
    const id = store.put('lavori', isNew ? null : l.id, d);
    // posa nata dal preventivo di una richiesta di data: la richiesta si conferma con questa posa (e la data con lei)
    intDaSospesiAuto('lavori', id);
    if (isNew && d.prenotazioneId && store.st.mode !== 'demo') store.tabella('prenotazioni').update({ stato: 'confermata', lavoro_id: id, data: d.data, data_fine: d.dataFine || d.data, aggiornato: new Date().toISOString() }).eq('id', d.prenotazioneId).eq('stato', 'richiesta').then(() => caricaAccessi(true), e => console.warn(e));
    if (fd.get('prevColl')) collegaPrevLavoro(fd.get('prevColl'), 'lavori', id);
    if (!isNew && (l.data !== d.data || (l.dataFine || '') !== (d.dataFine || ''))) spostaPrenotazioniDi(id, d.data, d.dataFine);
    if (isNew && d.preventivoId) {
      const p = S.preventivi.find(x => x.id === d.preventivoId);
      if (p) store.put('preventivi', p.id, { ...stripId(p), stato: 'accettato', lavoroId: id });
    }
    UI.day = d.data; UI.month = d.data.slice(0, 7);
    const inFerie = S.eventi.some(e => e.tipo === 'ferie' && giorniPosa(d).some(g => inEv(e, g)));
    const sov = sovrapposti('lavori', id, giorniPosa(d), d);
    toast(inFerie ? 'Posa salvata. Attenzione: in quei giorni hai segnato ferie' : sov ? `Posa salvata. Attenzione: si sovrappone a ${sov}` : 'Posa salvata');
  }, {
    del: isNew ? null : async () => { for (const f of l.allegati || []) if (!S.preventivi.some(p => p.firmato?.path === f.path)) store.removeFile(f.path).catch(() => {}); store.drop('lavori', l.id); annullaPrenotazioniDi(l.id); toast('Posa eliminata'); },
    autosave: !isNew,
    extra: isNew ? '' : `<button type="button" class="btn" data-act="rapporto" data-arg="lavori" data-id="${l.id}">Rapporto</button><button type="button" class="btn" data-act="cons" data-arg="lavori" data-id="${l.id}">Consuntivo</button><button type="button" class="btn" data-act="modDa" data-arg="lavori" data-id="${l.id}">Modulo</button>${l.data ? `<button type="button" class="btn ghost" data-act="lavRimanda" data-id="${l.id}">Non fatta: da programmare</button>` : ''}`,
  });
  if (isNew && IMP().giornata.precompila && !n2(l.ore)) { const fo = $('#f_ore'); fo.dataset.auto = '1'; fo.value = oreGiornata(IMP().giornata); }
  aggiornaGiorni();
  const pz = $('#f_pezzi');
  if (pz) pz.dataset.auto = !n2(l.pezzi) || Math.abs(n2(l.pezzi) - contaPezzi(l.righe)) < 0.01 ? '1' : '0';
  const imp = $('#f_importo');
  if (calcolo === 'ore') { imp.dataset.auto = !n2(l.importo) || Math.abs(n2(l.importo) - n2(l.ore) * tariffa * (l.urgenzaApplicata ? 1 + n2(l.urgenzaPct ?? LIST().urgenzaPct) / 100 : 1) - n2(KM.kmTot) * KM.euro) < 0.01 ? '1' : '0'; aggiornaTotali(); }
  else initImporto('#f_importo', l.righe, l.importo, !!l.urgenzaApplicata);
  if (!isNew && GESTORE()) $('#sheetBody').insertAdjacentHTML('beforeend', trasformaHtml('lavori', l));
}
function cambiaCalcolo(modo) {
  const ore = modo === 'ore';
  $('#modoPezzo').hidden = ore; $('#modoOre').hidden = !ore;
  $('#wrapPezzi').hidden = ore; $('#wrapTariffa').hidden = !ore;
  $('#f_importo').dataset.auto = '1';
  aggiornaTotali();
  if (ore && !n2($('#f_ore').value)) $('#f_ore').focus();
}

/* intervento */
function sheetInt(i, day, prefill) {
  if (i?.id && !prefill && !i.autoSosp && sospesiAperti(i).length) { intDaSospesiAuto('interventi', i.id); i = S.interventi.find(x => x.id === i.id) || i; }
  if (i && !prefill && cantiereChiuso(i) && UI.schedaCompleta !== i.id) return sheetChiuso('interventi', i);
  const isNew = !i; i = i || { data: TODAY, dataProg: day || '', stato: day ? 'programmato' : 'aperto', urgenza: 'normale', amm: 'da_cons', ...(prefill || {}) };
  sheetFiles = [...(i.allegati || [])];
  openSheet(isNew ? 'Nuovo intervento' : 'Intervento', `
    ${modRivHtml(i, 'interventi')}${isNew ? '' : dalRivHtml('interventi', i)}${isNew || !GESTORE() ? '' : tend('diario', 'Il mio diario', (i.diario || []).length, diarioHtml('interventi', i))}
    ${campoCliente('cliente', 'Cliente', i.cliente)}
    <div id="sedeBox">${campoSede(i)}</div>
    <div class="cliline small" id="cliInfo"></div>
    <div id="cantBox" class="stack" data-self="${esc(i.id || '')}"></div><input type="hidden" id="f_cantiereId" name="cantiereId" value="${esc(i.cantiereId || '')}">
    ${F('Riferimento', inp('riferimento', i.riferimento, 'text', 'placeholder="Es. Sig. Rossi (cliente finale), referente in cantiere" list="riflist"'))}
    ${campiTel(i, '', 'Telefono')}
    ${F('Indirizzo', inp('indirizzo', i.indirizzo))}
    ${campoSquadra(i)}
    ${F('Problema / lavoro da fare', `<textarea id="f_descrizione" name="descrizione" placeholder="Es. regolazione anta che non chiude, sostituzione guarnizione">${esc(i.descrizione || '')}</textarea>`)}
    <div class="g2">${F('Urgenza', sel('urgenza', URG.map(u => [u[0], u[1]]), i.urgenza || 'normale'))}${F('Stato', sel('stato', STATI.map(s => [s[0], s[1]]), i.stato || 'aperto'))}</div>
    <label class="check small"><input type="checkbox" name="forse" id="f_forse" ${i.forse ? 'checked' : ''}> Data forse (non ancora sicura)</label>
    <div class="g2">${F('Data richiesta', inp('data', i.data, 'date'))}${F('Data intervento', inp('dataProg', i.dataProg, 'date'))}</div>
    ${visiteDi(i).length ? `<div class="small muted">Già passato: ${visiteDi(i).map(v => `<b>${fmtD(v.data, { day: 'numeric', month: 'short', year: 'numeric' })}</b>${v.nota ? ' (' + esc(v.nota) + ')' : ''}`).join(', ')} — lavoro non finito, riprogrammato.</div>` : ''}
    <div class="row" id="togliDataRow" ${i.dataProg ? '' : 'hidden'}><button type="button" class="btn sm" data-act="togliData">${svg('cal', 'i')} Togli la data: rimetti «Da programmare»</button></div>
    ${campoOrario(i, 'int')}
    ${tend('lav', 'Lavoro e voci', (i.righe || []).filter(r => r && r.voce !== 'km').length, `
    ${boxPrevLavoro(i, 'interventi')}
    <div class="g2">${F('Costo al cliente €', inp('costo', i.costo, 'number'))}${F('Ore', inp('ore', i.ore, 'number'))}</div>
    ${impHint()}
    ${kmBox(separaKm(i.righe).km, separaKm(i.righe).euro)}
    ${righeBox(separaKm(i.righe).altre, 'int', { urgenza: i.urgenzaApplicata ?? (i.urgenza && i.urgenza !== 'normale') })}
    ${F('Situazione', sel('amm', AMM.map(a => [a[0], a[1]]), i.amm || 'da_cons'))}`, isNew)}
    ${tend('mat', 'Materiale', (i.materiali || []).filter(m => m?.nome).length, `${daPosareHtml(i)}${matBox(i.materiali)}`)}
    ${tendineFile()}
    ${tend('note', 'Note e cose da completare', sospesiAperti(i).length + (i.note ? 1 : 0), boxNoteSospesi(i), !!(i.note || sospesiAperti(i).length))}
  `, async fd => {
    const mats = readMats(fd);
    const d = { cantiereId: fd.get('cantiereId') || '', riferimento: String(fd.get('riferimento') || '').trim(), cliente: fd.get('cliente').trim(), ...leggiTel(fd), notaPiede: String(fd.get('notaPiede') || '').trim(), indirizzo: fd.get('indirizzo').trim(), descrizione: fd.get('descrizione').trim(), urgenza: fd.get('urgenza'), stato: fd.get('stato'), data: fd.get('data') || TODAY, dataProg: fd.get('dataProg'), costo: n2(fd.get('costo')), ore: n2(fd.get('ore')), righe: conKm(leggiRighe(), fd), urgenzaApplicata: !!fd.get('urgApp'), urgenzaPct: LIST().urgenzaPct, materiali: mats, amm: fd.get('amm'), allegati: sheetFiles };
    if (d.dataProg && d.stato === 'aperto') d.stato = 'programmato';
    if (!d.dataProg && d.stato === 'programmato') d.stato = 'aperto';
    d.note = String(fd.get('note') || '').trim(); d.sospesi = leggiSospesi();
    if (i.daSospesiDi) d.daSospesiDi = i.daSospesiDi;
    if (i.autoSosp) { d.autoSosp = true; d.descrAuto = i.descrAuto; }
    if (i.esempio) d.esempio = true;
    d.clienteId = assicuraCliente(d.cliente, { telefono: d.telefono });
    conSquadra('interventi', isNew ? null : i.id, d, fd);
    Object.assign(d, leggiOrario(fd));
    if (fd.get('forse') && d.dataProg) d.forse = true; else delete d.forse;
    const idInt = store.put('interventi', isNew ? null : i.id, d);
    // intervento nato dalle cose da completare: lo collego all'origine e, quando è fatto, le spunto
    const o = d.daSospesiDi, src = o && S[o.kind]?.find(x => x.id === o.id);
    if (src && src.id !== idInt) {
      const agg = { ...stripId(src), sospInt: idInt };
      if (d.stato === 'completato') agg.sospesi = (src.sospesi || []).map(r => (o.voci || []).includes(r.t) ? { ...r, fatto: true } : r);
      store.put(o.kind, src.id, agg);
    }
    if (!d.autoSosp) intDaSospesiAuto('interventi', idInt);
    if (fd.get('prevColl')) collegaPrevLavoro(fd.get('prevColl'), 'interventi', idInt);
    if (!isNew && d.dataProg && d.dataProg !== i.dataProg) spostaPrenotazioniDi(idInt, d.dataProg, d.dataProg);
    if (!isNew && d.stato === 'annullato' && i.stato !== 'annullato') annullaPrenotazioniDi(idInt);
    const sov = d.dataProg ? sovrapposti('interventi', idInt, [d.dataProg], d) : '';
    toast(sov ? `Intervento salvato. Attenzione: si sovrappone a ${sov}` : 'Intervento salvato');
  }, {
    del: isNew ? null : async () => { for (const f of i.allegati || []) store.removeFile(f.path).catch(() => {}); store.drop('interventi', i.id); annullaPrenotazioniDi(i.id); toast('Intervento eliminato'); },
    autosave: !isNew,
    extra: isNew ? '' : `<button type="button" class="btn" data-act="rapporto" data-arg="interventi" data-id="${i.id}">Rapporto</button>${i.stato === 'completato' ? `<button type="button" class="btn" data-act="cons" data-arg="interventi" data-id="${i.id}">Consuntivo</button>` : ''}<button type="button" class="btn" data-act="modDa" data-arg="interventi" data-id="${i.id}">Modulo</button>`,
  });
  if (!isNew || i.urgenzaApplicata !== undefined) { const u = $('#f_urgApp'); if (u) u.dataset.touched = '1'; }
  initImporto('#f_costo', i.righe, i.costo, i.urgenzaApplicata ?? (i.urgenza && i.urgenza !== 'normale'));
  { const fo = $('#f_ore'); if (fo && !n2(i.ore)) { fo.dataset.auto = '1'; oreDaOrario(); } }   // ore vuote: le prende dall'orario «dalle… alle…»
  if (!isNew && GESTORE()) $('#sheetBody').insertAdjacentHTML('beforeend', trasformaHtml('interventi', i));
}
/** Interventi: le ore impiegate seguono l'orario «dalle… alle…» finché non le scrivi tu (9:00-11:30 = 2,5 ore). */
function oreDaOrario() {
  const fo = $('#f_ore'); if (!fo || fo.dataset.auto !== '1' || $('#f_calcolo')) return;
  const a = $('#f_oraInizio')?.value || '', b = $('#f_oraFine')?.value || '';
  if ($('#f_tuttoGiorno')?.checked || !/^\d\d:\d\d/.test(a) || !/^\d\d:\d\d/.test(b)) return;
  const min = t => +t.slice(0, 2) * 60 + +t.slice(3, 5), d = min(b) - min(a);
  if (d > 0) fo.value = Math.round(d / 15) / 4;
}
/* ---------- trasformare una posa in intervento e viceversa ---------- */
const trasformaHtml = (kind, x) => `<div class="row trasforma"><button type="button" class="linkbtn small" data-act="trasforma" data-arg="${kind}" data-id="${esc(x.id)}">${svg('swap', 'i')} ${kind === 'lavori' ? 'Trasforma in intervento' : 'Trasforma in posa'}</button></div>`;
function sheetTrasforma(kind, id) {
  const x = S[kind].find(r => r.id === id); if (!x) return;
  const aInt = kind === 'lavori', rif = rifDi(x);
  const giorno = aInt ? x.data || '' : x.dataProg || x.data || TODAY;
  const statoDef = !giorno ? 'aperto' : (x.giorniFatti || []).length || giorno < TODAY ? 'completato' : 'programmato';
  openSheet(aInt ? 'Trasforma in intervento' : 'Trasforma in posa', `
    <div class="small"><b>${esc(x.cliente || 'Cliente')}</b>${rif ? ' · ' + esc(rif) : ''}${x.indirizzo ? ' · ' + esc(x.indirizzo) : ''}</div>
    <div class="notice small">Restano cliente, riferimento, indirizzo, telefono, orario, voci e prezzi, materiali, foto e allegati, moduli, preventivo collegato e stato del consuntivo.
      ${aInt ? `${x.dataFine && x.dataFine > x.data ? `<br><b>Un intervento è di un giorno solo:</b> scegli quale tenere.` : ''}${x.installato || x.note ? '<br>Quello che hai scritto in «Installato» e nelle note diventa la descrizione dell\'intervento.' : ''}` : `${x.descrizione ? '<br>La descrizione dell\'intervento diventa «Installato».' : ''}${visiteDi(x).length ? '<br>I passaggi segnati come «lavoro non finito» restano nelle note.' : ''}`}</div>
    <div class="g2">${F(aInt ? 'Data dell\'intervento' : 'Giorno della posa', inp('tdata', giorno, 'date', aInt ? '' : 'required'))}${aInt ? F('Stato', sel('tstato', [['programmato', 'Programmato'], ['completato', 'Completato'], ['aperto', 'Da programmare']], statoDef)) : F('Fino al giorno', inp('tdataFine', '', 'date', 'placeholder="Facoltativo"'))}</div>
    ${aInt ? '<div class="small muted">Senza data resta tra gli interventi da programmare.</div>' : ''}`,
  fd => {
    const cur = S[kind].find(r => r.id === id); if (!cur) return;
    const dt = String(fd.get('tdata') || ''), d = { ...stripId(cur) };
    let nuovo;
    if (aInt) {
      const stato = !dt ? 'aperto' : fd.get('tstato') === 'aperto' ? 'programmato' : fd.get('tstato');
      Object.assign(d, { dataProg: dt, data: cur.data || TODAY, stato, urgenza: cur.urgenza || 'normale', ...(cur.importo != null ? { costo: n2(cur.importo) } : {}),
        descrizione: [cur.installato, cur.note].map(t => String(t || '').trim()).filter(Boolean).join('\n') });
      for (const k of ['dataFine', 'soloFeriali', 'giorniFatti', 'orariGiorni', 'importo', 'installato', 'note', 'pezzi', 'calcolo']) delete d[k];
      nuovo = 'interventi';
    } else {
      const fine = String(fd.get('tdataFine') || '');
      if (fine && fine < dt) throw Object.assign(new Error('date'), { userMsg: 'Il giorno di fine è prima di quello di inizio' });
      const passaggi = visiteDi(cur).map(v => `Passaggio del ${dIt(v.data)}: lavoro non finito${v.nota ? ' (' + v.nota + ')' : ''}`);
      Object.assign(d, { data: dt, dataFine: fine && fine > dt ? fine : '', ...(cur.costo != null ? { importo: n2(cur.costo) } : {}), installato: String(cur.descrizione || '').trim(),
        note: [cur.note, ...passaggi].filter(Boolean).join('\n'), giorniFatti: cur.stato === 'completato' ? [dt] : [] });
      for (const k of ['dataProg', 'stato', 'urgenza', 'costo', 'descrizione', 'visite', 'cantiereId']) delete d[k];
      nuovo = 'lavori';
    }
    // stesso codice: preventivi, moduli, prenotazioni e documenti nelle cartelle restano collegati
    store.put(nuovo, id, d); store.drop(kind, id);
    for (const p of S.preventivi.filter(q => q.lavoroId === id)) store.put('preventivi', p.id, { ...stripId(p), lavoroKind: nuovo });
    for (const m of S.moduli.filter(q => q.ref?.id === id)) store.put('moduli', m.id, { ...stripId(m), ref: { ...m.ref, kind: nuovo } });
    if (store.st.mode !== 'demo') store.tabella('documenti_cliente').update({ kind: nuovo }).eq('lavoro_id', id).then(() => {}, () => {});
    toast(nuovo === 'interventi' ? 'Ora è un intervento' : 'Ora è una posa');
    setTimeout(() => { const y = S[nuovo].find(r => r.id === id); if (y) (nuovo === 'lavori' ? sheetLav : sheetInt)(y); }, 80);
  }, { saveLabel: aInt ? 'Trasforma in intervento' : 'Trasforma in posa' });
}

/* consuntivo */
/* ---------- sconti e arrotondamenti nei consuntivi ---------- */
let consCtx = null;
const r2a = n => Math.round((+n || 0) * 100) / 100;
function campoAggiustamenti(a = {}) {
  return `<div class="fieldset" id="aggBox"><span class="fs-t">Sconti e arrotondamenti</span>
    <div class="g2">${F('Sconto', sel('csTipo', [['eur', 'in euro'], ['pct', 'in percentuale']], a.scontoTipo || 'eur'))}${F(a.scontoTipo === 'pct' ? 'Percentuale' : 'Importo €', inp('csVal', a.sconto || '', 'number', 'min="0" step="any" inputmode="decimal" placeholder="0"'))}</div>
    ${F('<span id="csTotLbl">Totale finale arrotondato</span>', inp('csTot', a.totale || '', 'number', 'min="0" step="any" inputmode="decimal" placeholder="Lascia vuoto per non arrotondare"'))}
    <div class="row chips">${[[1, 'all\'euro'], [10, 'a 10 €'], [50, 'a 50 €'], [100, 'a 100 €']].map(([m, l]) => `<button type="button" class="chipf" data-act="csArr" data-arg="${m}">↓ ${l}</button>`).join('')}<button type="button" class="chipf" data-act="csArr" data-arg="0">Nessuno</button></div>
    <div class="small muted" id="csInfo"></div></div>`;
}
function leggiAgg() {
  if (!$('#f_csTipo')) return {};
  const a = { scontoTipo: $('#f_csTipo').value, sconto: n2($('#f_csVal').value), totale: n2($('#f_csTot').value) };
  if (!a.sconto) { delete a.sconto; delete a.scontoTipo; }
  if (!a.totale) delete a.totale;
  return a;
}
/** Aggiunge al consuntivo la riga di sconto e quella di arrotondamento per arrivare al totale scelto. */
function conAggiustamenti(doc, a = {}) {
  const L = LIST(), extra = [];
  if (n2(a.sconto) > 0) extra.push({ voce: 'sconto', descr: 'Sconto', unita: a.scontoTipo === 'pct' ? 'pct' : 'corpo', qta: 1, prezzo: a.scontoTipo === 'pct' ? n2(a.sconto) : -n2(a.sconto) });
  if (n2(a.totale) > 0) {
    const t = totali({ ...doc, righe: [...doc.righe, ...extra] }, L), k = 1 + t.ivaPct / 100, obiettivo = n2(a.totale);
    let diff = r2a(obiettivo / k - t.imponibile);
    for (const c of [0, 0.01, -0.01, 0.02, -0.02]) if (Math.abs(r2a(r2a(t.imponibile + diff + c) * k) - obiettivo) < 0.005) { diff = r2a(diff + c); break; }
    if (Math.abs(diff) >= 0.01) extra.push({ voce: 'arrot', descr: 'Arrotondamento', unita: 'corpo', qta: 1, prezzo: diff });
  }
  if (!extra.length) return doc;
  const d = { ...doc, righe: [...doc.righe, ...extra] };
  if (doc.gruppi) d.gruppi = [...doc.gruppi, { titolo: 'Sconti e arrotondamenti', righe: totali(d, L).righe.slice(-extra.length) }];
  return d;
}
const righeTotale = t => t.ivaPct > 0 ? `Imponibile: ${eur(t.imponibile)}\n${t.ivaLabel}: ${eur(t.iva)}\nTotale: ${eur(t.totale)}` : `Totale: ${eur(t.imponibile)}${t.ivaNota ? '' : ' + IVA se dovuta'}`;
function infoAgg(prima, doc, t) {
  const box = $('#csInfo'); if (!box) return;
  const lbl = $('#csTotLbl'); if (lbl) lbl.textContent = t.ivaPct > 0 ? 'Totale finale arrotondato (IVA compresa)' : 'Totale finale arrotondato';
  const vl = $('#f_csVal')?.closest('label')?.querySelector('span'); if (vl) vl.textContent = $('#f_csTipo').value === 'pct' ? 'Percentuale' : 'Importo €';
  const tot = x => x.ivaPct > 0 ? x.totale : x.imponibile;
  box.textContent = Math.abs(tot(prima) - tot(t)) < 0.005 ? `Totale senza sconti: ${eur(tot(prima))}` : `Era ${eur(tot(prima))} · diventa ${eur(tot(t))} (${eur(tot(t) - tot(prima))})`;
}
function testoConsSingolo(x, kind, iva, adj = leggiAgg()) {
  const L = kind === 'lavori', lis = LIST();
  const doc0 = { ...docDaLavoro(x, kind, AZ()), iva };
  const doc = conAggiustamenti(doc0, adj);
  const t = totali(doc, lis);
  const mats = (x.materiali || []).filter(m => m.nome);
  const um = r => r.unita === 'ora' ? 'ore' : r.unita === 'corpo' ? '' : r.unita === 'km' ? 'km' : 'pz';
  const riga = r => (r.prezzo === '' ? `- ${r.descr}: da concordare` : (r.voce === 'sconto' || r.voce === 'arrot') ? `- ${r.descr}: ${eur(totaleRiga(r, lis))}` : `- ${r.descr}: ${num(r.qta, 2)} ${um(r)} × ${eur(prezzoUnitario(r, lis))} = ${eur(totaleRiga(r, lis))}`.replace(/  +/g, ' ')) + (r.nota ? `\n   ${r.nota.replace(/\n/g, '\n   ')}` : '');
  if ($('#csInfo')) infoAgg(totali(doc0, lis), doc, t);
  return `CONSUNTIVO ${L ? 'POSA IN OPERA' : 'INTERVENTO'}
Cliente: ${x.cliente || ''}${rifDi(x) ? `\nRiferimento: ${rifDi(x)}` : ''}
Data: ${fmtD(doc.data, { day: '2-digit', month: '2-digit', year: 'numeric' })}
Cantiere: ${x.indirizzo || '—'}
${t.righe.length ? '' : `\nLavori eseguiti:\n${(L ? x.installato : x.descrizione) || '—'}\n`}${t.righe.length ? `\nDettaglio:\n${t.righe.map(riga).join('\n')}\n` : ''}${t.urgenzaPct ? `Maggiorazione urgenza ${num(t.urgenzaPct)}%: ${eur(t.urgenza)}\n` : ''}${mats.length ? `\nMateriale di consumo utilizzato:\n${mats.map(m => `- ${m.nome}: ${num(m.qta)} ${S.magazzino.find(s => s.id === slug(m.nome))?.unita || ''}`).join('\n')}\n` : ''}
${righeTotale(t)}`;
}
function aggiornaCons() {
  if (consCtx) { const x = S[consCtx.kind].find(r => r.id === consCtx.id); const pre = $('#consTxt'); if (x && pre) pre.textContent = testoConsSingolo(x, consCtx.kind, $('#f_iva')?.value || AZ().ivaPredefinita); }
  else aggiornaCM();
}
document.addEventListener('input', e => { if (['f_csVal', 'f_csTot'].includes(e.target.id)) aggiornaCons(); });
document.addEventListener('change', e => { if (['f_csTipo', 'f_csVal', 'f_csTot'].includes(e.target.id) || (e.target.id === 'f_iva' && $('#aggBox'))) aggiornaCons(); });
document.addEventListener('click', e => {
  const b = e.target.closest('[data-act="csArr"]'); if (!b) return;
  const m = +b.dataset.arg, tot = $('#f_csTot');
  if (!m) { tot.value = ''; aggiornaCons(); return; }
  tot.value = ''; aggiornaCons();
  const L = LIST(); let t;
  if (consCtx) { const x = S[consCtx.kind].find(r => r.id === consCtx.id); t = totali(conAggiustamenti({ ...docDaLavoro(x, consCtx.kind, AZ()), iva: $('#f_iva').value }, leggiAgg()), L); }
  else { const sc = jobsScelti(); if (!sc.length) return; t = totali(conAggiustamenti(docMulti(sc, $('#f_iva').value), leggiAgg()), L); }
  const v = t.ivaPct > 0 ? t.totale : t.imponibile;
  tot.value = Math.floor(v / m + 1e-9) * m; aggiornaCons();
});
/** Riquadro per la firma di accettazione del consuntivo (si apre in grande, come nei moduli). */
const campoFirmaCons = val => `<div class="firma"><div class="row between"><span class="fs-t">Firma per accettazione</span><button type="button" class="linkbtn" data-act="firmaCancella" data-arg="consFirma">Cancella</button></div><canvas class="pad" data-for="consFirma" aria-label="Spazio per la firma"></canvas><input type="hidden" id="f_consFirma" name="consFirma" value="${esc(val || '')}"><div class="small muted">Facoltativa. Fai firmare qui il cliente: la firma compare nel PDF. Se resta vuota, nel PDF c'è la riga da firmare a mano.</div></div>`;
function sheetCons(kind, id) {
  const x = S[kind].find(r => r.id === id); if (!x) return;
  const L = kind === 'lavori';
  const lis = LIST();
  const doc = docDaLavoro(x, kind, AZ());
  const t = totali(doc, lis);
  const mats = (x.materiali || []).filter(m => m.nome);
  const um = r => r.unita === 'ora' ? 'ore' : r.unita === 'corpo' ? '' : r.unita === 'km' ? 'km' : 'pz';
  consCtx = { kind, id, adj: { ...(x.consAgg || {}) } };
  const txt = testoConsSingolo(x, kind, x.iva ?? AZ().ivaPredefinita, consCtx.adj);
  openSheet('Consuntivo', `<div class="small muted">Mandalo al cliente o all'impresa come testo (WhatsApp, email) o come PDF, poi segnalo come inviato. Da qui si passa alla fattura.</div>
    <pre class="cons" id="consTxt">${esc(txt)}</pre>
    ${F('IVA nel PDF', sel('iva', IVA.map(i => [i[0], i[1]]), String(x.iva ?? AZ().ivaPredefinita)))}
    ${campoAggiustamenti(consCtx.adj)}
    ${campoFirmaCons(x.consFirma)}`,
    async fd => {
      const adj = leggiAgg(), fir = fd.get('consFirma') || '', d = { ...stripId(x), iva: fd.get('iva'), amm: (x.amm || 'da_cons') === 'da_cons' ? 'inv' : x.amm, consAgg: adj, consFirma: fir, consFirmaData: fir ? (fir === x.consFirma && x.consFirmaData || TODAY) : '' };
      if (adj.sconto || adj.totale) d.importoCons = totali(conAggiustamenti({ ...docDaLavoro(x, kind, AZ()), iva: fd.get('iva') }, adj), LIST()).imponibile; else delete d.importoCons;
      delete d.gruppoCons;
      store.put(kind, id, d); toast('Consuntivo segnato come inviato');
    },
    { saveLabel: 'Segna inviato', extra: `<button type="button" class="btn dark" data-act="consPdf" data-arg="${kind}" data-id="${id}">PDF</button><button type="button" class="btn" data-act="copy">Copia</button>${navigator.share ? '<button type="button" class="btn" data-act="share">Condividi</button>' : ''}` });
  aggiornaCons(); requestAnimationFrame(initFirme);
}
const stripId = o => { const { id, ...r } = o; return r; };

/* movimento */
/* ---------- voci e prezzi dal listino ---------- */
const UNITA_OPT = [['pz', 'pezzo'], ['ora', 'ore'], ['corpo', 'corpo']];
/* ---------- voci del listino divise in cartelle (preventivo, posa, intervento) ---------- */
const prezzoVoce = v => v.prezzo == null ? 'da concordare' : eur(v.prezzo) + (v.unita === 'ora' ? '/ora' : v.unita === 'pz' ? '/pz' : v.unita === 'mq' ? '/m²' : v.unita === 'ml' ? '/m' : '');
const cartelleListino = () => { const L = LIST(); return [...new Set(L.voci.map(v => v.gruppo || 'Altre voci'))].map(g => [g, L.voci.filter(v => (v.gruppo || 'Altre voci') === g)]); };
function listPickHtml() {
  const box = $('#listPick'); if (!box) return;
  const C = cartelleListino(), q = normNome(UI.listQ || ''), gi = UI.listG;
  const usate = new Map(); leggiRighe().forEach(r => r.voce && usate.set(r.voce, (usate.get(r.voce) || 0) + 1));
  const voce = v => `<button type="button" class="modchoice" data-act="listVoce" data-arg="${esc(v.id)}"><span class="plus">+</span><span><b>${esc(v.nome)}${v.variante ? ' – ' + esc(v.variante) : ''}</b><small>${prezzoVoce(v)}${q && gi == null ? ' · ' + esc(v.gruppo || 'Altre voci') : ''}</small></span>${usate.get(v.id) ? `<span class="chip ok">✓ ${usate.get(v.id)}</span>` : ''}</button>`;
  let h = `<div class="row between"><b class="small">${gi != null && C[gi] ? `<button type="button" class="linkbtn" data-act="listSu">‹ Cartelle</button> · ${esc(C[gi][0])}` : 'Scegli la cartella'}</b><button type="button" class="linkbtn small" data-act="listApri">Chiudi</button></div>
    <input id="listCerca" type="search" placeholder="Cerca una voce in tutto il listino…" autocomplete="off" value="${esc(UI.listQ || '')}">`;
  if (q) { const T = C.flatMap(([, V]) => V).filter(v => normNome(`${v.nome} ${v.variante || ''} ${v.gruppo || ''}`).includes(q)); h += T.map(voce).join('') || '<div class="small muted">Nessuna voce trovata.</div>'; }
  else if (gi != null && C[gi]) h += C[gi][1].map(voce).join('');
  else h += C.map(([g, V], i) => `<button type="button" class="card folderc" data-act="listG" data-arg="${i}">${svg('folder')}<span class="mid"><b>${esc(g)}</b><span class="small muted">${esc(V.slice(0, 3).map(v => v.nome).join(', '))}${V.length > 3 ? '…' : ''}</span></span><span class="chip">${V.length}</span><span class="go">›</span></button>`).join('') || '<div class="small muted">Il listino è vuoto: aggiungi le voci da Impostazioni › Listino.</div>';
  box.innerHTML = h;
}
document.addEventListener('keydown', e => { if (e.target.id === 'listCerca' && e.key === 'Enter') e.preventDefault(); });
document.addEventListener('input', e => { if (e.target.id !== 'listCerca') return; UI.listQ = e.target.value; const pos = e.target.selectionStart; listPickHtml(); const n = $('#listCerca'); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch {} } });
function rigaHtml(r) {
  const L = LIST();
  if (r.voce === 'sconto') return `<div class="riga sconto" data-voce="sconto">
    <div class="riga-top"><input name="rd" value="${esc(r.descr || 'Sconto')}" placeholder="Sconto" aria-label="Descrizione"><span class="riga-sposta"><button type="button" data-act="rigaSu" aria-label="Sposta su">↑</button><button type="button" data-act="rigaGiu" aria-label="Sposta giù">↓</button></span><button type="button" data-act="rmRiga" aria-label="Togli sconto">×</button></div>
    <div class="riga-num">
      <input name="rq" type="hidden" value="1">
      <label class="f"><span>In</span><select name="ru"><option value="corpo" ${r.unita !== 'pct' ? 'selected' : ''}>€</option><option value="pct" ${r.unita === 'pct' ? 'selected' : ''}>%</option></select></label>
      <label class="f"><span class="lsc">${r.unita === 'pct' ? 'Percentuale' : 'Importo €'}</span><input name="rp" type="number" step="any" min="0" inputmode="decimal" value="${esc(r.prezzo === '' || r.prezzo == null ? '' : Math.abs(n2(r.prezzo)))}" placeholder="${r.unita === 'pct' ? 'es. 10' : 'es. 50'}"></label>
      <span class="riga-tot price neg"></span>
    </div>
  </div>`;
  const mm = r.maggMinimi ?? maggMinimiDi(r.voce, L), conMin = r.voce !== 'km' && !r.auto && r.voce !== 'dcr' && r.voce !== 'dcc' && (r.unita || 'pz') === 'pz';
  return `<div class="riga" data-voce="${esc(r.voce || '')}" data-magg="${esc(r.magg || '')}" data-auto="${esc(r.auto || '')}" data-mm="${mm}">
    <div class="riga-top"><input name="rd" value="${esc(r.descr || '')}" placeholder="Descrizione della voce" aria-label="Descrizione"><span class="riga-sposta"><button type="button" data-act="rigaSu" aria-label="Sposta su">↑</button><button type="button" data-act="rigaGiu" aria-label="Sposta giù">↓</button></span><button type="button" data-act="rmRiga" aria-label="Togli voce">×</button></div>
    <div class="riga-num">
      <label class="f"><span>Q.tà</span><input name="rq" type="number" step="any" inputmode="decimal" value="${esc(r.qta ?? 1)}"></label>
      <label class="f"><span>Tipo</span><select name="ru">${UNITA_OPT.map(([k, l]) => `<option value="${k}" ${k === (r.unita || 'pz') ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
      <label class="f"><span>€ cad.</span><input name="rp" type="number" step="any" inputmode="decimal" value="${esc(r.prezzo ?? '')}" placeholder="${r.daConcordare ? 'concordare' : ''}"></label>
      <span class="riga-tot price"></span>
    </div>
    ${r.magg === 'blindato' ? `<label class="check small"><input type="checkbox" name="rb" ${r.blindato ? 'checked' : ''}> Prodotto blindato (+${eur(L.maggBlindato)}/pz)</label>` : ''}
    ${r.magg === 'luce' ? `<label class="check small"><input type="checkbox" name="rl" ${r.luce ? 'checked' : ''}> Posa in luce (+${eur(L.maggLuce)}/pz)</label>` : ''}
    ${conMin ? `<label class="check small"><input type="checkbox" name="rm" ${r.minimi ? 'checked' : ''}> Maggiorazione quantitativi minimi (+${eur(mm)}/pz)</label>` : ''}
    ${r.auto === 'minimi' ? '<div class="small muted">Aggiunto da solo una volta, perché ci sono voci sotto il quantitativo minimo.</div>' : ''}
    <div class="riga-nota" ${r.nota ? '' : 'hidden'}><textarea name="rn" rows="2" placeholder="Nota su questa voce: cosa hai fatto in più, uscita del…, dettagli">${esc(r.nota || '')}</textarea></div>
    ${r.nota ? '' : `<button type="button" class="linkbtn small" data-act="rigaNota">+ Aggiungi una nota a questa voce</button>`}
  </div>`;
}
function righeBox(righe, kind, { urgenza = false, iva = null } = {}) {
  const L = LIST();
  return `<div class="fieldset" id="righeBox" data-kind="${kind}">
    <span class="fs-t">Voci e prezzi dal listino</span>
    <div class="righe" id="righe">${(righe || []).map(rigaHtml).join('')}</div>
    <div class="listpick stack" id="listPick" hidden></div>
    <div class="row"><button type="button" class="btn sm primary" data-act="listApri" aria-expanded="false">+ Aggiungi dal listino</button><button type="button" class="btn sm" data-act="addLibera">+ Voce libera</button><button type="button" class="btn sm" data-act="addSconto">+ Sconto</button></div>
    ${kind !== 'lav' ? `<label class="check"><input type="checkbox" id="f_urgApp" name="urgApp" ${urgenza ? 'checked' : ''}> Maggiorazione urgenza ${num(L.urgenzaPct)}%</label>` : ''}
    ${kind === 'prev' ? F('IVA', sel('iva', IVA.map(i => [i[0], i[1]]), String(iva ?? AZ().ivaPredefinita))) : ''}
    <div class="totbox" id="totBox"></div>
  </div>`;
}
const impHint = () => `<div class="small" id="impHint" hidden>Importo scritto a mano. Dal listino sarebbe <b></b>. <button class="linkbtn" data-act="ricalcola" type="button">Usa il prezzo del listino</button></div>`;
function leggiRighe() {
  const L = LIST();
  return [...document.querySelectorAll('#righe .riga')].map(el => {
    const q = n => el.querySelector(`[name="${n}"]`);
    const p = q('rp').value.trim();
    const r = { voce: el.dataset.voce || '', descr: q('rd').value.trim(), unita: q('ru').value, qta: n2(q('rq').value), prezzo: p === '' ? '' : n2(p), magg: el.dataset.magg || '', blindato: !!q('rb')?.checked, luce: !!q('rl')?.checked };
    if (q('rm')?.checked) { r.minimi = true; r.maggMinimi = n2(el.dataset.mm); }
    if (el.dataset.auto) r.auto = el.dataset.auto;
    const nota = (q('rn')?.value || '').trim(); if (nota) r.nota = nota;
    if (r.voce === 'sconto') { if (r.prezzo === '' || !n2(r.prezzo)) return { descr: '' }; r.qta = 1; r.prezzo = r.unita === 'pct' ? Math.abs(n2(r.prezzo)) : -Math.abs(n2(r.prezzo)); r.descr = r.descr || 'Sconto'; return r; }
    if (r.blindato) r.maggBlindato = L.maggBlindato;
    if (r.luce) r.maggLuce = L.maggLuce;
    return r;
  }).filter(r => r.descr || r.prezzo !== '');
}
/** Con almeno una voce sotto il quantitativo minimo, il diritto di chiamata al rivenditore si aggiunge una volta sola. */
function chiamataMinimi() {
  const box = $('#righe'); if (!box) return;
  const serve = !!box.querySelector('.riga [name="rm"]:checked'), auto = [...box.querySelectorAll('.riga[data-auto="minimi"]')];
  if (serve && !auto.length && !box.querySelector('.riga[data-voce="dcr"]')) {
    const v = LIST().voci.find(x => x.id === 'dcr') || LIST().voci.find(x => /diritto di chiamata/i.test(x.nome) && /rivenditor/i.test(x.variante || ''));
    box.insertAdjacentHTML('beforeend', rigaHtml({ voce: v?.id || 'dcr', descr: 'Diritto di chiamata – sotto il quantitativo minimo', unita: 'corpo', qta: 1, prezzo: v?.prezzo ?? 70, auto: 'minimi' }));
    toast('Aggiunto il diritto di chiamata (una volta sola)');
  }
  if (!serve && auto.length) { auto.forEach(el => el.remove()); toast('Tolto il diritto di chiamata'); }
}
function aggiornaTotali() {
  const box = $('#righeBox'); if (!box) return;
  const kind = box.dataset.kind, L = LIST();
  const base = baseSconto(leggiRighe(), L);
  document.querySelectorAll('#righe .riga').forEach(el => {
    const q = n => el.querySelector(`[name="${n}"]`);
    if (el.dataset.voce === 'sconto') {
      const v = q('rp').value.trim(), pct = q('ru').value === 'pct';
      el.querySelector('.lsc').textContent = pct ? 'Percentuale' : 'Importo €';
      el.querySelector('.riga-tot').textContent = v === '' ? '—' : eur(totaleRiga(rigaSconto({ unita: q('ru').value, prezzo: v, qta: 1 }, base), L));
      return;
    }
    const r = { unita: q('ru').value, qta: n2(q('rq').value), prezzo: q('rp').value.trim(), blindato: !!q('rb')?.checked, luce: !!q('rl')?.checked, minimi: !!q('rm')?.checked, maggMinimi: n2(el.dataset.mm) };
    const sp = el.querySelectorAll('.riga-num .f > span');
    sp[0].textContent = r.unita === 'ora' ? 'Ore' : 'Q.tà';
    sp[2].textContent = r.unita === 'ora' ? '€ / ora' : r.unita === 'corpo' ? '€ a corpo' : '€ cad.';
    el.querySelector('.riga-tot').textContent = r.prezzo === '' ? '—' : eur(totaleRiga(r, L));
  });
  const righe = leggiRighe();
  const kmP = kind === 'prev' ? n2($('#f_km')?.value) : 0, ekmP = n2($('#f_euroKm')?.value);
  const t = totali({ righe: kmP > 0 ? [...righe, rigaKm(kmP, ekmP)] : righe, urgenza: !!$('#f_urgApp')?.checked, iva: kind === 'prev' ? $('#f_iva').value : 'no' }, L);
  let h = '';
  if (kmP > 0) h += `<div class="tl"><span>Trasferta ${num(kmP, 1)} km × ${eur(ekmP)}</span><span class="price">${eur(kmP * ekmP)}</span></div>`;
  if (t.urgenzaPct) h += `<div class="tl"><span>Totale voci</span><span class="price">${eur(t.imponibileRighe)}</span></div><div class="tl"><span>Urgenza ${num(t.urgenzaPct)}%</span><span class="price">+${eur(t.urgenza)}</span></div>`;
  if (kind === 'prev' && t.ivaPct > 0) h += `<div class="tl"><span>Imponibile</span><span class="price">${eur(t.imponibile)}</span></div><div class="tl"><span>${esc(t.ivaLabel)}</span><span class="price">${eur(t.iva)}</span></div>`;
  h += `<div class="tl big"><span>${kind === 'prev' ? (t.ivaPct > 0 ? 'Totale IVA compresa' : 'Totale') : lblTotLav()}</span><span class="price">${eur(kind === 'prev' ? t.totale : t.imponibile)}</span></div>`;
  $('#totBox').innerHTML = righe.length || kmP > 0 ? h : '<div class="small muted">Scegli le voci dal listino: il prezzo si calcola da solo, al pezzo o a ore.</div>';
  const imp = kind === 'lav' ? $('#f_importo') : kind === 'int' ? $('#f_costo') : null;
  const gg = kind === 'lav' ? giorniForm() : 1;
  const trasf = Math.round(n2($('#f_km')?.value) * n2($('#f_euroKm')?.value) * gg * 100) / 100;
  let target = t.imponibile + trasf, conVoci = righe.length > 0 || trasf > 0;
  if (kind !== 'prev' && trasf > 0) {
    $('#totBox').innerHTML = (righe.length ? h.replace(lblTotLav(), t.urgenzaPct ? 'Voci con urgenza' : 'Totale voci') : '') + `<div class="tl"><span>Trasferta ${num(n2($('#f_km').value), 1)} km${gg > 1 ? ` × ${gg} giorni` : ''} × ${eur(n2($('#f_euroKm').value))}</span><span class="price">${eur(trasf)}</span></div><div class="tl big"><span>${lblTotLav()}</span><span class="price">${eur(target)}</span></div>`;
  }
  if (kind === 'lav' && $('#f_calcolo')?.value === 'ore') {
    const urgK = $('#f_urgApp')?.checked ? 1 + n2(LIST().urgenzaPct) / 100 : 1;
    target = Math.round((n2($('#f_ore')?.value) * n2($('#f_tariffa')?.value) * urgK + trasf) * 100) / 100; conVoci = target > 0;
  } else if (kind === 'lav') {
    const pz = $('#f_pezzi'); if (pz && pz.dataset.auto !== '0') pz.value = contaPezzi(righe) || '';
    aggiornaStimaMat(righe);
    if (righe.length) $('#totBox').insertAdjacentHTML('beforeend', `<div class="small muted">Nel calendario: ${esc(riepilogoVoci(righe))}</div>`);
  }
  if (imp && conVoci && imp.dataset.auto !== '0') imp.value = target || '';
  const hint = $('#impHint');
  if (hint) { hint.hidden = !(imp && conVoci && imp.dataset.auto === '0' && Math.abs(n2(imp.value) - target) > 0.009); hint.querySelector('b').textContent = eur(target); }
}
function initImporto(selector, righe, valore, urgenza = false) {
  const imp = $(selector); if (!imp) return;
  const t = totali({ righe: righe || [], urgenza }, LIST()).imponibile;
  imp.dataset.auto = !(righe || []).length || !n2(valore) || Math.abs(n2(valore) - t) < 0.01 ? '1' : '0';
  aggiornaTotali();
}
function aggiungiVoce(id) {
  const v = LIST().voci.find(x => x.id === id); if (!v) return;
  const ore = n2($('#f_ore')?.value);
  const r = rigaDaVoce(v, v.unita === 'ora' && ore ? ore : 1);
  $('#righe').insertAdjacentHTML('beforeend', rigaHtml(r));
  aggiornaTotali();
  const el = $('#righe').lastElementChild;
  (r.daConcordare ? el.querySelector('[name="rp"]') : el.querySelector('[name="rq"]')).focus();
}

/* ---------- preventivi ---------- */
const STATI_PREV = [['bozza', 'Bozza', ''], ['inviato', 'Inviato', 'warn'], ['accettato', 'Accettato', 'ok'], ['rifiutato', 'Rifiutato', 'bad']];
const statoPrev = k => STATI_PREV.find(s => s[0] === (k || 'bozza')) || STATI_PREV[0];
const totPrev = p => totali(p, LIST());
/* preventivo firmato dal cliente */
let prevFirmato = null;
const firmatoHtml = () => prevFirmato
  ? `<div class="row between"><span class="fs-t">Preventivo firmato</span><span class="chip ok">Firmato</span></div>
     <div class="file">${svg('doc', 'i')}<button type="button" class="open" data-act="firmatoApri">${esc(prevFirmato.nome)}</button><button type="button" class="x" data-act="firmatoTogli" aria-label="Togli il preventivo firmato">×</button></div>
     <div class="small muted">Caricato il ${fmtD(prevFirmato.data)}. Resta salvato con il preventivo e passa nella posa quando la metti in calendario.</div>`
  : `<div class="row between"><span class="fs-t">Preventivo firmato</span><label class="btn sm primary" for="firmatoIn">${svg('clip')} Allega<input id="firmatoIn" type="file" accept="application/pdf,image/*" style="position:absolute;width:1px;height:1px;opacity:0"></label></div>
     <div class="small muted">Quando il cliente lo firma, allega qui il PDF o una foto della copia firmata: il preventivo passa ad «Accettato».</div>`;
async function allegaFirmato(file) {
  if (!file) return;
  try {
    toast('Carico il preventivo firmato…');
    const blob = file.type.startsWith('image/') ? await shrink(file, 2400) : file;
    const n = prevCtx?.p?.numero ? `Preventivo ${String(prevCtx.p.numero).replace(/\//g, '-')} firmato` : 'Preventivo firmato';
    const ext = (file.name.split('.').pop() || (file.type.split('/')[1] || 'pdf')).toLowerCase();
    const path = await store.uploadFile(blob, file.name);
    prevFirmato = { nome: `${n}.${ext}`, path, tipo: file.type, data: TODAY };
    $('#firmatoBox').innerHTML = firmatoHtml();
    const st = $('#f_stato'); if (st && st.value !== 'accettato') { st.value = 'accettato'; toast('Allegato: preventivo segnato come accettato. Tocca Salva'); } else toast('Allegato: tocca Salva');
  } catch (e) { toast(e.userMsg || 'Caricamento non riuscito'); }
}
function prevCard(p) {
  const t = totPrev(p), st = statoPrev(p.stato);
  const attesa = p.stato === 'inviato' ? -daysTo(p.dataInvio || p.data) : 0;
  return `<div class="card" role="button" tabindex="0" data-act="editPrev" data-id="${p.id}">
    <div class="row between"><span class="t">${esc(p.cliente?.nome || 'Cliente')}</span><span class="price">${eur(t.totale)}</span></div>
    ${p.oggetto ? `<div>${esc(p.oggetto)}</div>` : ''}
    <div class="meta"><span class="num">N. ${esc(p.numero || '')}</span><span>${fmtD(p.data, { day: 'numeric', month: 'short' })}</span><span class="chip ${st[2]}">${st[1]}</span>${p.firmato ? '<span class="chip ok">firmato</span>' : p.stato === 'accettato' ? '<span class="chip warn">manca la firma</span>' : ''}${attesa >= 7 ? `<span class="chip warn">senza risposta da ${attesa} gg</span>` : ''}${lavoroDiPrev(p) ? '<span class="chip in">in calendario</span>' : ''}</div>
  </div>`;
}
function rPrev() {
  const FL = [['aperti', 'Aperti'], ['accettati', 'Accettati'], ['rifiutati', 'Rifiutati'], ['tutti', 'Tutti']];
  const aperto = p => ['bozza', 'inviato'].includes(p.stato || 'bozza');
  // diventati posa o intervento: restano dentro la scheda del cantiere, non qui
  const giaCantiere = new Set([...S.lavori, ...S.interventi].map(x => x.preventivoId).filter(Boolean));
  const nCant = S.preventivi.filter(p => giaCantiere.has(p.id)).length;
  const L = S.preventivi.filter(p => !giaCantiere.has(p.id)).filter(p => UI.prevFilter === 'tutti' || (UI.prevFilter === 'aperti' && aperto(p)) || (UI.prevFilter === 'accettati' && p.stato === 'accettato') || (UI.prevFilter === 'rifiutati' && p.stato === 'rifiutato'))
    .sort((a, b) => String(b.data).localeCompare(String(a.data)) || String(b.numero).localeCompare(String(a.numero)));
  const anno = TODAY.slice(0, 4);
  const chiusi = S.preventivi.filter(p => ['accettato', 'rifiutato'].includes(p.stato));
  const acc = S.preventivi.filter(p => p.stato === 'accettato');
  return `<div class="row between"><h2>Preventivi</h2><div class="row"><button class="btn" data-act="listinoVedi" type="button">${svg('doc', 'i')} Listino</button><button class="btn primary" data-act="newPrev" type="button">${svg('plus')} Nuovo</button></div></div>
  <div class="kpis"><div class="kpi"><div class="l">Da inviare</div><div class="v">${S.preventivi.filter(p => (p.stato || 'bozza') === 'bozza').length}</div></div><div class="kpi"><div class="l">In attesa</div><div class="v">${S.preventivi.filter(p => p.stato === 'inviato').length}</div></div><div class="kpi"><div class="l">Accettati ${anno}</div><div class="v">${eur(sum(acc.filter(p => (p.data || '').startsWith(anno)), p => totPrev(p).imponibile))}</div></div><div class="kpi"><div class="l">Tasso accettazione</div><div class="v">${chiusi.length ? Math.round(acc.length / chiusi.length * 100) + '%' : '—'}</div></div></div>
  <div class="seg" role="group" aria-label="Filtro">${FL.map(([k, l]) => `<button data-act="prevF" data-arg="${k}" aria-pressed="${UI.prevFilter === k}" type="button">${l}</button>`).join('')}</div>
  ${nCant ? `<div class="small muted">${nCant === 1 ? '1 preventivo è diventato posa o intervento: lo trovi' : `${nCant} preventivi sono diventati posa o intervento: li trovi`} dentro la scheda del cantiere.</div>` : ''}
  <div class="stack">${L.slice(0, quanti('prev-' + UI.prevFilter)).map(prevCard).join('') || `<div class="empty"><b>${S.preventivi.length ? 'Nessun preventivo in questa lista.' : 'Nessun preventivo ancora.'}</b><span class="small">Scegli le voci dal listino, il totale si calcola da solo e il PDF con termini, condizioni e firma è pronto da mandare.</span><button class="btn primary" data-act="newPrev" type="button">${svg('plus')} Crea un preventivo</button></div>`}${altri('prev-' + UI.prevFilter, L.length)}</div>`;
}
let prevCtx = null;
function sheetPrev(p) {
  const isNew = !p || !p.id, az = AZ();
  p = p || { numero: prossimoNumero(S.preventivi, TODAY.slice(0, 4)), data: TODAY, stato: 'bozza', validita: +az.validitaGiorni || 30, cliente: { tipo: 'finale' }, righe: [], iva: az.ivaPredefinita, condizioni: true };
  prevCtx = { p, isNew };
  prevFirmato = p.firmato || null;
  const c = p.cliente || {};
  openSheet(isNew ? 'Nuovo preventivo' : `Preventivo ${p.numero || ''}`, `
    ${p.richiestaRiv ? novitaPrevHtml(p.richiestaRiv) : ''}
    ${p.esitoRiv ? `<div class="notice small ${p.esitoRiv.esito === 'accettato' ? 'ok' : ''}"><b>${p.esitoRiv.esito === 'accettato' ? 'Accettato' : 'Non accettato'} da ${esc(p.esitoRiv.chi || 'rivenditore')}</b> · ${esc(quandoMod(p.esitoRiv.quando))}${p.esitoRiv.nota ? `<div class="prewrap">${esc(p.esitoRiv.nota)}</div>` : ''}${firmaRivHtml(p.firmaRiv)}</div>` : ''}
    ${p.richiestaRiv && store.st.mode !== 'demo' ? '<div class="small muted">Nato dalla richiesta di un rivenditore: quando lo salvi con lo stato «Inviato», lui riceve l\'avviso e trova il PDF nella sua area riservata.</div>' : ''}
    <div class="g3">${F('Numero', inp('numero', p.numero, 'text', 'required'))}${F('Data', inp('data', p.data, 'date', 'required'))}${F('Validità giorni', inp('validita', p.validita, 'number'))}</div>
    <div class="g2">${F('Stato', sel('stato', STATI_PREV.filter(s => s[0] !== 'accettato' || p.stato === 'accettato' || !serveFirmaRiv(p)).map(s => [s[0], s[1]]), p.stato || 'bozza') + (p.stato !== 'accettato' && serveFirmaRiv(p) ? '<div class="small muted">«Accettato» lo mette il rivenditore, firmando dalla sua area.</div>' : ''))}${F('È un preventivo per', sel('perLavoro', [['posa', 'Una posa'], ['intervento', 'Un intervento']], p.perLavoro === 'intervento' ? 'intervento' : 'posa'))}</div>
    <div class="small muted" style="margin-top:-6px">Quando è accettato, finisce da solo tra ${p.perLavoro === 'intervento' ? 'gli interventi' : 'le pose'} da programmare.</div>
    <div class="fieldset"><span class="fs-t">Cliente</span>
      ${campoCliente('cnome', 'Nome o ragione sociale', c.nome)}
      ${F('Riferimento', inp('riferimento', p.riferimento, 'text', 'placeholder="Es. Sig. Rossi (cliente finale)" list="riflist"'))}
      <div class="g2">${F('Tipo di cliente', sel('ctipo', [['finale', 'Cliente finale'], ['rivenditore', 'Rivenditore'], ['impresa', 'Impresa edile']], c.tipo || 'finale'))}${F('Termini e condizioni', sel('condTipo', [['priv', 'Per i privati'], ['riv', 'Per rivenditori e imprese'], ['no', 'Nessuno']], p.condizioni === false ? 'no' : tipoCondizioni(p)))}</div>
      <div class="cliline small" id="cliInfo"></div>
      ${F('Indirizzo', inp('cindirizzo', c.indirizzo))}
      <div class="g2">${F('P. IVA / Codice fiscale', inp('cpiva', c.piva))}${F('Telefono', inp('ctel', c.telefono, 'tel'))}</div>
      ${F('Email', inp('cemail', c.email, 'email'))}
    </div>
    ${F('Indirizzo del cantiere', inp('cantiere', p.cantiere, 'text', 'placeholder="Se diverso da quello del cliente"'))}
    ${F('Oggetto', `<textarea id="f_oggetto" name="oggetto" placeholder="Es. Posa di 6 finestre e 2 portefinestre con smontaggio dei vecchi serramenti">${esc(p.oggetto || '')}</textarea>`)}
    ${kmBox(separaKm(p.righe).km, separaKm(p.righe).euro)}
    ${righeBox(separaKm(p.righe).altre, 'prev', { urgenza: !!p.urgenza, iva: p.iva })}
    ${F('Note per il cliente', `<textarea id="f_note" name="note" placeholder="Es. Materiale di consumo compreso">${esc(p.note || '')}</textarea>`)}
    ${F('Note a piè di pagina', `<textarea id="f_notaPiede" name="notaPiede" rows="2" placeholder="Escono in fondo al PDF, sopra i dati dell'azienda">${esc(p.notaPiede ?? (p.id ? '' : (AZ().notaPiedePrev || '')))}</textarea>`)}
    ${String(AZ().condizioniPrivati || '').trim() ? '' : '<div class="small muted">I termini per i privati non sono ancora caricati: finché non li carichi (pagina Listino) i privati hanno quelli dei rivenditori.</div>'}
    <div class="fieldset firmatobox" id="firmatoBox">${firmatoHtml()}</div>
    ${p.richiestaRiv ? fotoRichHtml(p.richiestaDi || ACC_PREV.L.find(r => r.id === p.richiestaRiv)?.rivenditore, p.richiestaRiv) : ''}
    ${p.richiestaRiv && (p.richiestaDi || ACC_PREV.L.find(r => r.id === p.richiestaRiv)?.rivenditore) ? fileCantHtml([[p.richiestaDi || ACC_PREV.L.find(r => r.id === p.richiestaRiv)?.rivenditore, 'richieste/' + p.richiestaRiv]], { soloDoc: true, titolo: 'Video, PDF e altri file del rivenditore' }) : ''}
    ${boxCollegaPrev(p, isNew)}
  `, async fd => { salvaPrev(fd); toast('Preventivo salvato'); }, {
    del: isNew ? null : async () => { store.drop('preventivi', p.id); togliPdfPrev(p.id); toast('Preventivo eliminato'); },
    extra: `<button type="button" class="btn dark" data-act="prevPdf">PDF</button>`,
  });
  aggiornaTotali();
}
/* ---------- collegare preventivi e lavori del calendario ---------- */
// il collegamento vale da entrambe le parti: dal preventivo (lavoroId) o dal lavoro (preventivoId)
const lavoroDiPrev = p => !p ? null : (p.lavoroId ? (S[p.lavoroKind || 'lavori'] || []).find(x => x.id === p.lavoroId) || S.lavori.find(x => x.id === p.lavoroId) || S.interventi.find(x => x.id === p.lavoroId) : null) || (p.id ? S.lavori.find(x => x.preventivoId === p.id) || S.interventi.find(x => x.preventivoId === p.id) : null) || null;
const kindDi = x => S.lavori.includes(x) ? 'lavori' : 'interventi';
const descrLavoro = (x, k) => `${k === 'lavori' ? 'Posa' : 'Intervento'} · ${fmtD(k === 'lavori' ? x.data : (x.dataProg || x.data), { weekday: 'short', day: 'numeric', month: 'short' })}${k === 'lavori' && x.dataFine && x.dataFine > x.data ? ' – ' + fmtD(x.dataFine, { day: 'numeric', month: 'short' }) : ''} · ${x.cliente || ''}${x.indirizzo ? ' · ' + x.indirizzo : ''}`;
function boxCollegaPrev(p, isNew) {
  const x = lavoroDiPrev(p);
  if (x) { const k = kindDi(x); return `<div class="fieldset collega"><span class="fs-t">In calendario</span><div class="small"><b>${esc(descrLavoro(x, k))}</b></div>
    <div class="row"><button type="button" class="btn sm" data-act="apriLavPrev" data-arg="${k}" data-id="${x.id}">Apri</button><button type="button" class="btn sm ghost" data-act="scollegaPrev">Scollega</button></div></div>`; }
  return `<div class="fieldset collega"><span class="fs-t">Calendario</span><div class="small muted">Collega il preventivo alla posa o all'intervento: se è già segnato in calendario sceglilo, altrimenti crealo da qui.</div>
    <div class="row"><button type="button" class="btn sm primary" data-act="collegaPrevScegli">Collega a un lavoro già segnato</button>${isNew ? '' : '<button type="button" class="btn sm" data-act="pianifica">Nuova posa dal preventivo</button>'}</div></div>`;
}
function sheetScegliLavoro(p) {
  const nome = normNome(p.cliente?.nome);
  const tutti = [...S.lavori.map(x => ['lavori', x, x.data]), ...S.interventi.filter(i => i.stato !== 'annullato').map(x => ['interventi', x, x.dataProg || x.data])].filter(([, , d]) => d);
  const punteggio = ([, x, d]) => (nome && (normNome(x.cliente) === nome || (x.clienteId && x.clienteId === p.clienteId)) ? 0 : 1) * 1e6 + Math.abs(daysTo(d)) + (d < TODAY ? 0.5 : 0);
  const L = tutti.sort((a, b) => punteggio(a) - punteggio(b)).slice(0, 60);
  const riga = ([k, x]) => `<button type="button" class="modchoice" data-act="collegaPrev" data-arg="${k}" data-id="${x.id}">${svg(k === 'lavori' ? 'cal' : 'int')}<span><b>${esc(x.cliente || 'Cliente')}</b><small>${esc(descrLavoro(x, k))}${x.preventivoId && x.preventivoId !== p.id ? ' · ha già un preventivo' : ''}</small></span><span class="go">›</span></button>`;
  const stesso = L.filter(([, x]) => nome && stessoCliente(p.cliente?.nome, p.clienteId, x.cliente, x.clienteId)), altri = L.filter(r => !stesso.includes(r));
  openSheet('Collega a un lavoro', `
    ${F('Cerca', '<input id="cercaLavPrev" type="search" placeholder="Cliente o indirizzo…" autocomplete="off">')}
    <div id="listaLavPrev" class="stack">
      ${stesso.length ? `<div class="fs-t">Di ${esc(p.cliente?.nome || '')}</div>${stesso.map(riga).join('')}` : ''}
      ${altri.length ? (stesso.length ? `<button type="button" class="linkbtn small" data-act="mostraAltriLav">Mostra anche i lavori degli altri clienti (${altri.length})</button><div id="altriLav" hidden class="stack"><div class="fs-t">Altri lavori</div>${altri.map(riga).join('')}</div>` : `<div class="fs-t">${nome ? `Nessun lavoro in calendario per ${esc(p.cliente?.nome || '')} · tutti i lavori` : 'Lavori in calendario'}</div>${altri.map(riga).join('')}`) : ''}
      ${!L.length ? '<div class="empty small">Nessuna posa o intervento in calendario.</div>' : ''}
    </div>`, null, { extra: '<button type="button" class="btn" data-act="collegaIndietro">‹ Torna al preventivo</button>' });
}
function collegaPrevLavoro(pid, kind, lid) {
  const p = S.preventivi.find(x => x.id === pid), x = S[kind].find(r => r.id === lid); if (!p || !x) return;
  // toglie i collegamenti vecchi da entrambe le parti
  const vecchio = lavoroDiPrev(p); if (vecchio && vecchio.id !== lid) store.put(kindDi(vecchio), vecchio.id, { ...stripId(vecchio), preventivoId: '' });
  if (x.preventivoId && x.preventivoId !== pid) { const altro = S.preventivi.find(q => q.id === x.preventivoId); if (altro) store.put('preventivi', altro.id, { ...stripId(altro), lavoroId: '', lavoroKind: '' }); }
  const acc = ['bozza', 'inviato'].includes(p.stato || 'bozza');
  store.put('preventivi', pid, { ...stripId(p), lavoroId: lid, lavoroKind: kind, stato: acc ? 'accettato' : p.stato });
  store.put(kind, lid, { ...stripId(x), preventivoId: pid });
  toast(`Collegato a ${kind === 'lavori' ? 'posa' : 'intervento'} del ${fmtD(kind === 'lavori' ? x.data : x.dataProg || x.data, { day: 'numeric', month: 'short' })}${acc ? ' · preventivo segnato accettato' : ''}`);
}
function scollegaPrev(pid) {
  const p = S.preventivi.find(x => x.id === pid); if (!p) return;
  const x = lavoroDiPrev(p); if (x) store.put(kindDi(x), x.id, { ...stripId(x), preventivoId: '' });
  store.put('preventivi', pid, { ...stripId(p), lavoroId: '', lavoroKind: '' });
}
/** Nella posa e nell'intervento: preventivo collegato o da collegare. */
function boxPrevLavoro(x, kind) {
  const p = x.preventivoId && S.preventivi.find(q => q.id === x.preventivoId);
  if (p) { const t = totPrev(p); return `<div class="fieldset collega"><span class="fs-t">Preventivo collegato</span><div class="small"><b>N. ${esc(p.numero || '')}</b> del ${fmtD(p.data)} · ${eur(t.imponibile)}${p.firmato ? ' · <span class="chip ok">firmato</span>' : ''}</div>
    ${p.oggetto ? `<div class="small prewrap">${esc(p.oggetto)}</div>` : ''}${vociPrevHtml(p)}
    <div class="row"><button type="button" class="btn sm dark" data-act="prevPdfDir" data-id="${p.id}">PDF</button>${p.firmato ? `<button type="button" class="btn sm" data-act="openPath" data-arg="${esc(p.firmato.path)}">Firmato</button>` : ''}<button type="button" class="btn sm" data-act="apriPrevLav" data-id="${p.id}">Apri</button>${kind === 'lavori' && (p.righe || []).length ? '<button type="button" class="btn sm" data-act="vociDaPrev">Usa le voci del preventivo</button>' : ''}<button type="button" class="btn sm ghost" data-act="scollegaLavPrev" data-id="${p.id}">Scollega</button></div></div>`; }
  const opz = [...S.preventivi].filter(q => { const j = lavoroDiPrev(q); return !j || j.id === x.id; }).sort((a, b) => String(b.data).localeCompare(a.data)).slice(0, 80);
  const crea = x.id ? `<div class="row"><button type="button" class="btn sm primary" data-act="prevDaLav" data-arg="${kind}" data-id="${esc(x.id)}">+ Crea un preventivo da questa scheda</button></div>` : '';
  if (!opz.length) return crea ? `<div class="fieldset collega" id="prevCollBox"><span class="fs-t">Preventivo</span>${crea}</div>` : '';
  return `<div class="fieldset collega" id="prevCollBox"><span class="fs-t">Preventivo</span>${crea}${F('Oppure collega un preventivo che hai già', `<select name="prevColl" id="f_prevColl"><option value="">Nessuno</option>${opz.map(q => `<option value="${q.id}" data-cli="${esc(q.cliente?.nome || '')}" data-cid="${esc(q.clienteId || '')}">N. ${esc(q.numero || '')} · ${esc(q.cliente?.nome || '')} · ${fmtD(q.data, { day: 'numeric', month: 'short' })} · ${eur(totPrev(q).imponibile)}</option>`).join('')}</select>`)}
    <div class="small muted" id="prevCollInfo"></div></div>`;
}
/** Nome del cliente senza forma societaria e punteggiatura, per riconoscere «Edilchieri» e «EDILCHIERI S.R.L.». */
const nomeBase = s => normNome(s).replace(/[.,'"&()-]/g, ' ').replace(/\b(s\s?r\s?l\s?s?|s\s?p\s?a|s\s?n\s?c|s\s?a\s?s|srls|di|e figli|ditta|impresa)\b/g, ' ').replace(/\s+/g, ' ').trim();
function stessoCliente(nomeA, idA, nomeB, idB) {
  if (idA && idB) return idA === idB;
  const a = nomeBase(nomeA), b = nomeBase(nomeB); if (!a || !b) return false;
  return a === b || (a.length >= 4 && b.includes(a)) || (b.length >= 4 && a.includes(b));
}
/** Nella posa o nell'intervento: mostro solo i preventivi del cliente scelto. */
function filtraPrevColl(tutti) {
  const sel = $('#f_prevColl'), info = $('#prevCollInfo'); if (!sel) return;
  const nome = ($('#f_cliente')?.value || '').trim(), c = nome ? trovaCliente(nome) : null;
  const box = $('#prevCollBox'); if (tutti) box.dataset.tutti = '1';
  const mostraTutti = !nome || box.dataset.tutti;
  let n = 0;
  for (const o of sel.options) {
    if (!o.value) continue;
    const ok = mostraTutti || o.selected || stessoCliente(nome, c?.id, o.dataset.cli, o.dataset.cid);
    o.hidden = !ok; o.disabled = !ok; if (ok) n++;
  }
  const altri = sel.options.length - 1 - n;
  const html = !nome ? 'Scegli il cliente: vedrai solo i suoi preventivi.'
    : box.dataset.tutti ? `Tutti i preventivi. <button type="button" class="linkbtn small" data-act="prevCollSolo">Solo quelli di ${esc(nome)}</button>`
    : `${n ? `${n} ${n === 1 ? 'preventivo' : 'preventivi'} di ${esc(nome)}` : `Nessun preventivo da collegare per ${esc(nome)}`}${altri ? ` · <button type="button" class="linkbtn small" data-act="prevCollTutti">mostra anche gli altri (${altri})</button>` : ''}`;
  if (info._html !== html) { info.innerHTML = html; info._html = html; } // non ridisegno se uguale: il tocco sul link non va perso
}
function salvaPrev(fd) {
  const { p, isNew } = prevCtx;
  const d = { ...stripId(p),
    numero: fd.get('numero').trim(), data: fd.get('data'), validita: n2(fd.get('validita')), stato: fd.get('stato'),
    cliente: { nome: fd.get('cnome').trim(), tipo: fd.get('ctipo'), indirizzo: fd.get('cindirizzo').trim(), piva: fd.get('cpiva').trim(), telefono: fd.get('ctel').trim(), email: fd.get('cemail').trim() },
    riferimento: String(fd.get('riferimento') || '').trim(), cantiere: fd.get('cantiere').trim(), oggetto: fd.get('oggetto').trim(), righe: conKm(leggiRighe(), fd), firmato: prevFirmato || null,
    urgenza: !!fd.get('urgApp'), urgenzaPct: LIST().urgenzaPct, iva: fd.get('iva'), note: fd.get('note').trim(), notaPiede: String(fd.get('notaPiede') || '').trim(), condizioni: fd.get('condTipo') !== 'no', condTipo: ['riv', 'priv'].includes(fd.get('condTipo')) ? fd.get('condTipo') : '',
    perLavoro: fd.get('perLavoro') === 'intervento' ? 'intervento' : 'posa' };
  if (d.stato !== 'bozza' && !d.dataInvio) d.dataInvio = TODAY;
  { const ora = !isNew && S.preventivi.find(q => q.id === p.id);
    if (ora?.esitoRiv && !p.esitoRiv && d.stato === (p.stato || 'bozza')) { d.esitoRiv = ora.esitoRiv; d.stato = ora.stato; }   // ha risposto mentre avevi la scheda aperta
    if (d.esitoRiv && d.stato === 'inviato') { delete d.esitoRiv; riapriEsitoPrev(p.id); } }
  d.clienteId = assicuraCliente(d.cliente.nome, { tipo: d.cliente.tipo, indirizzo: d.cliente.indirizzo, piva: d.cliente.piva, telefono: d.cliente.telefono, email: d.cliente.email });
  const id = store.put('preventivi', isNew ? null : p.id, d);
  aggiornaRichiestaPrev(d, id);
  // nato da una posa o da un intervento: lo collego a quella scheda
  if (d.daLavoro?.id) { const k = d.daLavoro.kind === 'interventi' ? 'interventi' : 'lavori', j = S[k].find(y => y.id === d.daLavoro.id); if (j && !j.preventivoId) store.put(k, j.id, { ...stripId(j), preventivoId: id }); }
  prevCtx = { p: { id, ...d }, isNew: false };
  return prevCtx.p;
}
/** Compila i dati del cliente da un preventivo precedente con lo stesso nome. */
function compilaCliente(nome) {
  if (compilaDaRubrica(nome)) return;
  const prec = [...S.preventivi].reverse().find(p => (p.cliente?.nome || '').toLowerCase() === nome.trim().toLowerCase());
  if (!prec) return;
  const c = prec.cliente;
  for (const [id, v] of [['f_cindirizzo', c.indirizzo], ['f_cpiva', c.piva], ['f_ctel', c.telefono], ['f_cemail', c.email]]) { const el = $('#' + id); if (el && !el.value && v) el.value = v; }
  const t = $('#f_ctipo'); if (t && c.tipo) { t.value = c.tipo; condDaTipo(); }
}

/* ---------- clienti (CRM) ---------- */
const TIPI_CLIENTE = [['finale', 'Cliente finale'], ['rivenditore', 'Rivenditore'], ['impresa', 'Impresa edile']];
const tipoCliente = k => (TIPI_CLIENTE.find(t => t[0] === k) || TIPI_CLIENTE[0])[1];
const trovaCliente = nome => normNome(nome) ? S.clienti.find(c => normNome(c.nome) === normNome(nome)) : null;
const nomeDi = x => typeof x.cliente === 'object' ? (x.cliente?.nome || '') : (x.cliente || '');
/** Restituisce l'id del cliente con quel nome; se non esiste lo crea. Completa i dati mancanti. */
function assicuraCliente(nome, extra = {}) {
  if (!normNome(nome)) return '';
  const c = trovaCliente(nome);
  const pulito = Object.fromEntries(Object.entries(extra).filter(([, v]) => v));
  if (c) {
    const mancanti = Object.fromEntries(Object.entries(pulito).filter(([k]) => !c[k]));
    if (Object.keys(mancanti).length) store.put('clienti', c.id, { ...stripId(c), ...mancanti });
    return c.id;
  }
  return store.put('clienti', null, { nome: String(nome).trim(), tipo: 'finale', creato: TODAY, ...pulito });
}
/** Tutto ciò che riguarda un cliente: collegato per id o, per i dati vecchi, per nome. */
/** Indice «cliente → lavori, interventi, preventivi, moduli», rifatto solo quando cambiano i dati (invece di scorrere tutto per ogni cliente). */
let IDX_CLI = null;
function indiceClienti() {
  if (IDX_CLI && IDX_CLI.l === S.lavori && IDX_CLI.i === S.interventi && IDX_CLI.p === S.preventivi && IDX_CLI.m === S.moduli) return IDX_CLI;
  const fai = arr => { const id = new Map(), nome = new Map(); arr.forEach((x, pos) => { const m = x.clienteId ? id : nome, k = x.clienteId || normNome(nomeDi(x)); let a = m.get(k); if (!a) m.set(k, a = []); a.push([pos, x]); }); return { id, nome }; };
  IDX_CLI = { l: S.lavori, i: S.interventi, p: S.preventivi, m: S.moduli, lavori: fai(S.lavori), interventi: fai(S.interventi), preventivi: fai(S.preventivi), moduli: fai(S.moduli) };
  return IDX_CLI;
}
const delCliente = (ix, c) => { const a = ix.id.get(c.id) || [], b = ix.nome.get(normNome(c.nome)) || []; return (b.length ? [...a, ...b].sort((x, y) => x[0] - y[0]) : a).map(v => v[1]); };
function storicoCliente(c) {
  const ix = indiceClienti();
  const lav = delCliente(ix.lavori, c), int = delCliente(ix.interventi, c), prev = delCliente(ix.preventivi, c), mod = delCliente(ix.moduli, c);
  const fatt = [...lav.map(x => ({ imp: fatturato(x), d: x.data, amm: x.amm })), ...int.filter(i => i.stato === 'completato').map(x => ({ imp: fatturato(x), d: x.dataProg || x.data, amm: x.amm }))].filter(x => x.d && x.d <= TODAY);
  return {
    lav, int, prev, mod,
    fatturato: sum(fatt, x => x.imp),
    anno: sum(fatt.filter(x => x.d.startsWith(TODAY.slice(0, 4))), x => x.imp),
    aperto: sum(fatt.filter(x => (x.amm || 'da_cons') !== 'pag'), x => x.imp),
    ultimo: [...lav.map(x => x.data), ...int.map(x => x.dataProg || x.data), ...prev.map(x => x.data)].filter(Boolean).sort().pop() || '',
  };
}
const nomiSenzaScheda = () => [...new Set([...S.lavori, ...S.interventi, ...S.preventivi].map(nomeDi).map(n => n.trim()).filter(Boolean))].filter(n => !trovaCliente(n));
function importaClienti() {
  let n = 0;
  for (const nome of nomiSenzaScheda()) {
    const p = [...S.preventivi].reverse().find(x => normNome(nomeDi(x)) === normNome(nome));
    const i = S.interventi.find(x => normNome(nomeDi(x)) === normNome(nome) && x.telefono);
    const extra = p ? { tipo: p.cliente.tipo, indirizzo: p.cliente.indirizzo, piva: p.cliente.piva, telefono: p.cliente.telefono, email: p.cliente.email } : {};
    if (!extra.telefono && i) extra.telefono = i.telefono;
    assicuraCliente(nome, extra); n++;
  }
  // collega i lavori esistenti alle schede
  for (const [kind, arr] of [['lavori', S.lavori], ['interventi', S.interventi], ['preventivi', S.preventivi]]) {
    for (const x of arr) { if (x.clienteId) continue; const c = trovaCliente(nomeDi(x)); if (c) store.put(kind, x.id, { ...stripId(x), clienteId: c.id }); }
  }
  return n;
}
document.addEventListener('change', e => {
  const t = e.target;
  if (t.id === 'crmStato') { const id = t.dataset.id, v = t.value; cambiaCliente(id, c => { const d = { ...c }; if (v) d.stato = v; else delete d.stato; return d; }); toast(v ? 'Stato cambiato' : 'Stato automatico'); }
});
// i tasti Chiama, WhatsApp ed Email della scheda cliente segnano il contatto nella storia
document.addEventListener('click', e => {
  const a = e.target.closest && e.target.closest('a[data-crm-log]'); if (!a) return;
  const id = a.dataset.id, tipo = a.dataset.crmLog, c = S.clienti.find(x => x.id === id); if (!c) return;
  const ora = new Date().toTimeString().slice(0, 5);
  if ((c.attivita || []).some(x => x.tipo === tipo && x.data === TODAY && x.auto)) return;   // una volta al giorno basta
  store.put('clienti', id, { ...stripId(c), attivita: [...(c.attivita || []), { id: nuovoId(), tipo, data: TODAY, ora, auto: true, testo: { chiamata: 'Chiamato', whatsapp: 'Scritto su WhatsApp', email: 'Mandata un\'email' }[tipo] || 'Contattato' }] });
});
/* ---------- CRM clienti ---------- */
const STATI_CLI = [['attivo', 'Attivo', 'ok'], ['potenziale', 'Potenziale', 'in'], ['inattivo', 'Inattivo', '']];
const TIPI_ATT = [['chiamata', 'Telefonata', 'tel'], ['whatsapp', 'WhatsApp', 'chat'], ['email', 'Email', 'mail'], ['visita', 'Sopralluogo o visita', 'pin'], ['nota', 'Nota', 'doc']];
const nuovoId = () => crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const iniziali = n => String(n || '?').replace(/\b(s\.?r\.?l\.?s?|s\.?p\.?a\.?|s\.?n\.?c\.?|s\.?a\.?s\.?)\b/gi, '').trim().split(/\s+/).slice(0, 2).map(w => w[0] || '').join('').toUpperCase() || '?';
const giorniFa = d => { const n = daysBetween(d, TODAY); return n <= 0 ? 'oggi' : n === 1 ? 'ieri' : n < 30 ? `${n} giorni fa` : n < 365 ? `${Math.round(n / 30)} mesi fa` : `${Math.round(n / 365 * 10) / 10} anni fa`.replace('.', ','); };
const azioniAperte = c => (c.azioni || []).filter(z => !z.fatto).sort((a, b) => String(a.data || '9').localeCompare(String(b.data || '9')));
/** Tutto quello che il CRM sa di un cliente. */
function crmDi(c) {
  const s = storicoCliente(c);
  const prossimi = [...s.lav.filter(l => (l.dataFine || l.data) >= TODAY).map(l => ({ d: l.data, kind: 'lavori', x: l })), ...s.int.filter(i => i.dataProg && i.dataProg >= TODAY && !intChiuso(i)).map(i => ({ d: i.dataProg, kind: 'interventi', x: i }))].sort((a, b) => a.d.localeCompare(b.d));
  const prevAperti = s.prev.filter(p => ['bozza', 'inviato'].includes(p.stato || 'bozza'));
  const decisi = s.prev.filter(p => ['accettato', 'rifiutato'].includes(p.stato));
  const conv = decisi.length ? Math.round(decisi.filter(p => p.stato === 'accettato').length / decisi.length * 100) : null;
  const contatti = (c.attivita || []).map(a => a.data).filter(Boolean);
  const ultimo = [s.ultimo, ...contatti].filter(Boolean).filter(d => d <= TODAY).sort().pop() || '';
  const auto = s.lav.length || s.int.length ? (ultimo && daysBetween(ultimo, TODAY) > 365 && !prossimi.length ? 'inattivo' : 'attivo') : 'potenziale';
  const accessi = ACC.membri.filter(m => m.ruolo === 'rivenditore' && m.stato === 'attivo' && (m.cliente_id ? m.cliente_id === c.id : stessoCliente(m.cliente_nome || m.azienda || m.nome, '', c.nome, '')));
  const richieste = accessi.length ? ACC_PREV.L.filter(r => accessi.some(m => m.user_id === r.rivenditore)) : [];
  const az = azioniAperte(c);
  return { ...s, prossimi, prevAperti, conv, ultimo, stato: c.stato || auto, statoAuto: !c.stato, accessi, richieste, az, scadute: az.filter(z => z.data && z.data <= TODAY) };
}
const chipStato = k => { const x = STATI_CLI.find(t => t[0] === k) || STATI_CLI[0]; return `<span class="chip ${x[2]}">${x[1]}</span>`; };
function contattiRapidi(c, piccoli = false) {
  const b = piccoli ? 'btn sm' : 'btn';
  return `${c.telefono ? `<a class="${b}" href="tel:${esc(c.telefono.replace(/\s/g, ''))}" data-crm-log="chiamata" data-id="${esc(c.id)}">${svg('tel', 'i')} Chiama</a><a class="${b}" href="https://wa.me/${esc(telWa(c.telefono))}" target="_blank" rel="noopener" data-crm-log="whatsapp" data-id="${esc(c.id)}">WhatsApp</a>` : ''}${c.email ? `<a class="${b}" href="mailto:${esc(c.email)}" data-crm-log="email" data-id="${esc(c.id)}">${svg('mail', 'i')} Email</a>` : ''}${c.indirizzo ? `<a class="${b}" href="https://maps.apple.com/?q=${encodeURIComponent(c.indirizzo)}" target="_blank" rel="noopener">${svg('pin', 'i')} Mappa</a>` : ''}`;
}
function rClienti() {
  const c0 = UI.cliApri && S.clienti.find(c => c.id === UI.cliApri);
  if (c0) return rCliente(c0);
  UI.cliApri = null;
  const q = normNome(UI.cerca);
  const tutti = S.clienti.map(c => ({ c, k: crmDi(c) }));
  const fs = UI.cliStato || 'tutti';
  const L = tutti.filter(({ c, k }) => (UI.cliTipo === 'tutti' || (c.tipo || 'finale') === UI.cliTipo) && (fs === 'tutti' || (fs === 'azioni' ? k.az.length : k.stato === fs))
      && (!q || [c.nome, c.referente, c.telefono, c.email, c.indirizzo, c.piva, ...(c.contatti || []).flatMap(x => [x.nome, x.telefono, x.email])].some(v => normNome(v).includes(q))))
    .sort((a, b) => UI.cliOrd === 'nome' ? a.c.nome.localeCompare(b.c.nome)
      : UI.cliOrd === 'lavori' ? (b.k.lav.length + b.k.int.length) - (a.k.lav.length + a.k.int.length) || a.c.nome.localeCompare(b.c.nome)
      : (b.k.ultimo || '').localeCompare(a.k.ultimo || '') || a.c.nome.localeCompare(b.c.nome));
  const senza = nomiSenzaScheda();
  const FT = [['tutti', 'Tutti'], ...TIPI_CLIENTE.map(([k, l]) => [k, l.split(' ')[0] === 'Cliente' ? 'Privati' : l === 'Rivenditore' ? 'Rivenditori' : 'Imprese'])];
  const daFare = tutti.flatMap(({ c, k }) => k.scadute.map(z => ({ c, z }))).sort((a, b) => a.z.data.localeCompare(b.z.data));
  const conta = st => tutti.filter(x => x.k.stato === st).length;
  const ORD = { recenti: 'ultimo contatto', nome: 'nome', lavori: 'più lavori' };
  const prossimoOrd = { recenti: 'nome', nome: 'lavori', lavori: 'recenti' }[UI.cliOrd] || 'nome';
  return `<div class="row between"><h2>Clienti</h2><button class="btn primary" data-act="newCli" type="button">${svg('plus')} Nuovo</button></div>
  <div class="kpis crmkpi">
    <button type="button" class="kpi" data-act="cliStato" data-arg="attivo"><div class="l">Attivi</div><div class="v">${conta('attivo')}</div></button>
    <button type="button" class="kpi" data-act="cliStato" data-arg="potenziale"><div class="l">Potenziali</div><div class="v">${conta('potenziale')}</div></button>
    <button type="button" class="kpi" data-act="cliStato" data-arg="azioni"><div class="l">Azioni aperte</div><div class="v">${tutti.reduce((n, x) => n + x.k.az.length, 0)}</div></button>
    <div class="kpi"><div class="l">Preventivi aperti</div><div class="v">${tutti.reduce((n, x) => n + x.k.prevAperti.length, 0)}</div></div>
  </div>
  ${daFare.length ? `<section class="panel stack crmoggi"><b>Da fare con i clienti</b>${daFare.slice(0, 6).map(({ c, z }) => `<div class="azrow ${z.data < TODAY ? 'late' : ''}"><button type="button" class="azcheck" data-act="crmAzFatto" data-id="${esc(c.id)}" data-arg="${esc(z.id)}" aria-label="Fatto"></button><button type="button" class="mid linkbtn" data-act="crmApri" data-arg="${esc(c.id)}"><b>${esc(c.nome)}</b> · ${esc(z.testo)}</button><span class="small ${z.data < TODAY ? 'bad' : 'muted'}">${z.data < TODAY ? 'scaduta ' + fmtD(z.data, { day: 'numeric', month: 'short' }) : 'oggi'}</span></div>`).join('')}${daFare.length > 6 ? `<button type="button" class="linkbtn small" data-act="cliStato" data-arg="azioni">Tutte le ${daFare.length}</button>` : ''}</section>` : ''}
  ${senza.length ? `<div class="notice row between"><span><b>${senza.length} ${senza.length === 1 ? 'cliente' : 'clienti'}</b> dei tuoi lavori ${senza.length === 1 ? 'non ha' : 'non hanno'} ancora una scheda: ${esc(senza.slice(0, 3).join(', '))}${senza.length > 3 ? '…' : ''}</span><button class="btn sm dark" data-act="importaCli" type="button">Crea schede</button></div>` : ''}
  <label class="f"><span class="sr">Cerca</span><input id="cercaCliente" type="search" placeholder="Cerca per nome, referente, telefono, email, P. IVA…" value="${esc(UI.cerca)}" autocomplete="off"></label>
  <div class="seg" role="group" aria-label="Tipo">${FT.map(([k, l]) => `<button data-act="cliTipo" data-arg="${k}" aria-pressed="${UI.cliTipo === k}" type="button">${l}</button>`).join('')}</div>
  <div class="chips">${[['tutti', 'Tutti'], ...STATI_CLI.map(([k, l]) => [k, l === 'Attivo' ? 'Attivi' : l === 'Potenziale' ? 'Potenziali' : 'Inattivi']), ['azioni', 'Con azioni aperte']].map(([k, l]) => `<button type="button" class="chipf" data-act="cliStato" data-arg="${k}" aria-pressed="${fs === k}">${l}</button>`).join('')}</div>
  <div class="row between small muted"><span>${L.length === S.clienti.length ? `${S.clienti.length} clienti` : `${L.length} di ${S.clienti.length} clienti`}</span><button class="linkbtn" data-act="cliOrd" data-arg="${prossimoOrd}" type="button">Ordinati per ${ORD[UI.cliOrd] || ORD.recenti} · cambia</button></div>
  <div class="stack" id="listaClienti">${L.slice(0, quanti('cli')).map(({ c, k }) => { const z = k.az[0]; return `<div class="card crmcard" role="button" tabindex="0" data-act="crmApri" data-arg="${c.id}">
      <div class="crmtop"><span class="avatar t-${esc(c.tipo || 'finale')}">${esc(iniziali(c.nome))}</span><span class="mid"><span class="t">${esc(c.nome)}</span><span class="small muted">${esc([tipoCliente(c.tipo), c.referente, c.telefono].filter(Boolean).join(' · '))}</span></span>${chipStato(k.stato)}</div>
      <div class="meta"><span><b class="num">${k.lav.length}</b> ${k.lav.length === 1 ? 'posa' : 'pose'}</span><span><b class="num">${k.int.length}</b> ${k.int.length === 1 ? 'intervento' : 'interventi'}</span>${k.prevAperti.length ? `<span><b class="num">${k.prevAperti.length}</b> ${k.prevAperti.length === 1 ? 'preventivo aperto' : 'preventivi aperti'}</span>` : ''}${k.accessi.length ? '<span class="chip in">area riservata</span>' : ''}<span>${k.ultimo ? 'ultimo contatto ' + giorniFa(k.ultimo) : 'nessun contatto'}</span></div>
      ${k.prossimi[0] ? `<div class="small">${svg('cal', 'i')} ${k.prossimi[0].kind === 'lavori' ? 'Posa' : 'Intervento'} ${fmtD(k.prossimi[0].d, { weekday: 'short', day: 'numeric', month: 'short' })}</div>` : ''}
      ${z ? `<div class="small ${z.data && z.data < TODAY ? 'bad' : ''}">${svg('bell', 'i')} ${esc(z.testo)}${z.data ? ' · ' + fmtD(z.data, { day: 'numeric', month: 'short' }) : ''}</div>` : ''}
    </div>`; }).join('') || `<div class="empty"><b>${S.clienti.length ? 'Nessun cliente trovato.' : 'La rubrica è vuota.'}</b><span class="small">Ogni cliente che scrivi in una posa, un intervento o un preventivo finisce qui da solo, con tutto lo storico.</span></div>`}${altri('cli', L.length)}</div>`;
}
/** La scheda del cliente, a tutta pagina. */
function rCliente(c) {
  const k = crmDi(c); cliCtx = c;
  const CANT = cantieriCliente(c, k);
  const tab = ['cantieri', 'preventivi', 'documenti', 'contatti'].includes(UI.crmTab) ? UI.crmTab : 'cantieri';
  const TABC = [['cantieri', `Cantieri ${CANT.length || ''}`], ['preventivi', `Preventivi ${k.prev.length || ''}`], ['documenti', 'Documenti'], ['contatti', 'Contatti']];
  const riga = (d, tipo, testo, chip, act, id, futuro) => `<div class="hist ${futuro ? 'futuro' : ''}" role="button" tabindex="0" data-act="${act}" data-id="${esc(id)}"><span class="hd num">${d ? fmtD(d, { day: '2-digit', month: '2-digit', year: '2-digit' }) : '—'}</span><span class="hm"><b>${tipo}</b>${testo ? ' · ' + esc(testo) : ''}</span><span class="hr">${chip || ''}</span></div>`;
  const chipInt = i => { const st = STATI.find(x => x[0] === (i.stato || 'aperto')) || STATI[0]; return `<span class="chip ${st[2]}">${st[1]}</span>`; };
  const rigaLav = l => riga(l.data, l.dataFine && l.dataFine > l.data ? `Posa (${daysBetween(l.data, l.dataFine) + 1} giorni)` : 'Posa', [rifDi(l), l.installato || l.indirizzo].filter(Boolean).join(' · '), `<span class="chip ${(l.giorniFatti || []).length ? 'ok' : l.data > TODAY ? 'in' : ''}">${(l.giorniFatti || []).length ? 'Fatta' : l.data > TODAY ? 'In programma' : ammOf(l.amm)[1]}</span>`, 'editLav', l.id, l.data > TODAY);
  const rigaInt = i => riga(i.dataProg || i.data, i.dataProg ? 'Intervento' : 'Intervento da programmare', [rifDi(i), i.descrizione].filter(Boolean).join(' · '), chipInt(i), 'editInt', i.id, (i.dataProg || '') > TODAY);
  const rigaPrev = p => riga(p.data, `Preventivo ${p.numero || ''}`, [p.riferimento, p.oggetto || p.cantiere].filter(Boolean).join(' · '), `<span class="num small">${eur(totPrev(p).totale)}</span> <span class="chip ${statoPrev(p.stato)[2]}">${statoPrev(p.stato)[1]}</span>`, 'editPrev', p.id);
  let corpo = '';
  if (tab === 'cantieri') corpo = htmlCantieriCliente(c, CANT);
  else if (tab === 'preventivi') corpo = `<div class="row"><button class="btn sm primary" data-act="cliPrev" type="button">+ Preventivo</button></div>
    ${k.prev.length ? `<div class="small muted">${k.prev.length} preventivi · ${k.prev.filter(p => p.stato === 'accettato').length} accettati${k.conv != null ? ` (${k.conv}% di quelli decisi)` : ''}</div>` : ''}
    <div class="histlist">${[...k.prev].sort((a, b) => String(b.data).localeCompare(String(a.data))).map(rigaPrev).join('') || '<div class="small muted">Nessun preventivo.</div>'}</div>
    ${k.richieste.length ? `<section class="stack"><h3>Richieste dall'area riservata</h3><div class="histlist">${k.richieste.map(r => riga(String(r.creato).slice(0, 10), 'Richiesta', [r.cliente, r.indirizzo].filter(Boolean).join(' · '), `<span class="chip">${{ nuova: 'Nuova', in_lavorazione: 'In preparazione', inviato: 'Preventivo pronto', chiusa: 'Chiusa' }[r.stato] || ''}</span>`, 'menuGo', '', false).replace('data-act="menuGo" data-id=""', 'data-act="menuGo" data-arg="richieste"')).join('')}</div></section>` : ''}`;
  else if (tab === 'documenti') {
    const g = k.accessi.length ? gruppoDi(k.accessi[0].user_id) : null;
    corpo = `<div class="row"><button class="btn sm primary" data-act="cliMod" type="button">+ Modulo</button>${g ? `<button class="btn sm" data-act="crmCartella" data-arg="${esc(g.key)}" type="button">${svg('folder', 'i')} Cartella nell'area riservata</button>` : ''}</div>
      <section class="stack"><h3>Moduli</h3><div class="histlist">${[...k.mod].sort((a, b) => String(b.data).localeCompare(String(a.data))).map(m => riga(m.data, nomeCartModulo(m), m.titolo !== nomeCartModulo(m) ? m.titolo : '', `<span class="chip ${m.stato === 'firmato' ? 'ok' : ''}">${m.stato === 'firmato' ? 'Firmato' : 'Da firmare'}</span>`, 'editMod', m.id)).join('') || '<div class="small muted">Nessun modulo.</div>'}</div></section>
      ${g ? '' : '<div class="small muted">Questo cliente non ha l\'accesso all\'area riservata: i documenti glieli mandi tu dal tasto «PDF».</div>'}`;
  } else if (tab === 'contatti') corpo = `
    <section class="panel stack"><div class="row between"><b>Dati</b><button class="btn sm" data-act="crmDati" data-id="${esc(c.id)}" type="button">Modifica</button></div>
      <dl class="crmdati">${[['Tipo', tipoCliente(c.tipo)], ['Referente', c.referente], ['Telefono', c.telefono], ['Email', c.email], ['Indirizzo', c.indirizzo], ['P. IVA / C.F.', c.piva], ['SDI o PEC', c.sdi], ['Cliente dal', c.creato ? fmtD(c.creato, { day: 'numeric', month: 'long', year: 'numeric' }) : '']].filter(([, v]) => v).map(([l, v]) => `<dt>${l}</dt><dd>${esc(v)}</dd>`).join('')}</dl>${c.note ? `<div class="small prewrap">${esc(c.note)}</div>` : ''}</section>
    <section class="stack"><div class="row between"><h3>Persone di riferimento</h3><button class="btn sm" data-act="crmCont" data-id="${esc(c.id)}" type="button">${svg('plus', 'i')} Persona</button></div>
      ${(c.contatti || []).map(p => `<div class="card"><div class="row between"><span class="t">${esc(p.nome || '')}${p.ruolo ? ` <small class="muted">${esc(p.ruolo)}</small>` : ''}</span><button type="button" class="btn sm" data-act="crmCont" data-id="${esc(c.id)}" data-arg="${esc(p.id)}">Modifica</button></div>
        <div class="links">${p.telefono ? `<a href="tel:${esc(p.telefono.replace(/\s/g, ''))}">${esc(p.telefono)}</a><a href="https://wa.me/${esc(telWa(p.telefono))}" target="_blank" rel="noopener">WhatsApp</a>` : ''}${p.email ? `<a href="mailto:${esc(p.email)}">${esc(p.email)}</a>` : ''}</div></div>`).join('') || '<div class="small muted">Aggiungi le persone con cui parli: titolare, ufficio tecnico, amministrazione, capocantiere…</div>'}</section>
    ${k.accessi.length ? `<section class="panel stack"><b>Accessi all'area riservata</b>${k.accessi.map(m => `<div class="small">${esc(m.nome || '')}${m.email ? ' · ' + esc(m.email) : ''}</div>`).join('')}<div class="small muted">Vedono una sola cartella di documenti.</div></section>` : ''}`;
  return `<div class="crmhead">
    <button type="button" class="linkbtn small" data-act="crmIndietro">‹ Tutti i clienti</button>
    <div class="crmtop big"><span class="avatar t-${esc(c.tipo || 'finale')}">${esc(iniziali(c.nome))}</span><span class="mid"><h2>${esc(c.nome)}</h2><span class="small muted">${esc([tipoCliente(c.tipo), c.referente].filter(Boolean).join(' · '))}${k.ultimo ? ' · ultimo contatto ' + giorniFa(k.ultimo) : ''}</span></span></div>
    <div class="row">${chipStato(k.stato)}<select id="crmStato" data-id="${esc(c.id)}" aria-label="Stato del cliente" class="sm">${[['', `Stato automatico${k.statoAuto ? '' : ''}`], ...STATI_CLI.map(([v, l]) => [v, l])].map(([v, l]) => `<option value="${v}" ${(c.stato || '') === v ? 'selected' : ''}>${l}</option>`).join('')}</select>${k.accessi.length ? '<span class="chip in">area riservata</span>' : ''}</div>
    <div class="row crmquick">${contattiRapidi(c, true)}<button class="btn sm" data-act="crmDati" data-id="${esc(c.id)}" type="button">Modifica dati</button></div>
    <div class="row crmquick"><button class="btn sm primary" data-act="cliPrev" type="button">+ Preventivo</button><button class="btn sm" data-act="cliLav" type="button">+ Posa</button><button class="btn sm" data-act="cliInt" type="button">+ Intervento</button><button class="btn sm" data-act="cliMod" type="button">+ Modulo</button></div>
  </div>
  <div class="seg segscroll crmtabs" role="tablist">${TABC.map(([t, l]) => `<button type="button" data-act="crmTab" data-arg="${t}" aria-pressed="${tab === t}">${l.trim()}</button>`).join('')}</div>
  <div class="stack">${corpo}</div>`;
}
/* ===== Cartelle dei cantieri nella scheda del cliente =====
   Un cantiere = stesso indirizzo e stesso riferimento (cliente finale); un intervento nato da una posa (cantiereId) va nella cartella della posa.
   Dentro: la posa, poi Intervento 1, 2, 3… con quello che è stato fatto ogni volta. */
/* Un cantiere = la scheda del lavoro e quello che nasce da lì (interventi con cantiereId, moduli collegati).
   Due lavori diversi vanno insieme solo con lo stesso indirizzo E lo stesso cliente finale («Rocca» = «Claudia Rocca»):
   in via Mazzini 30 il cantiere Rossi e il cantiere Bianchi restano due cartelle. */
const normInd = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const indValido = s => { const n = normInd(s); return n.length >= 6 && /\d/.test(n) ? n : ''; };
const indModulo = m => m?.valori?.indirizzo_cantiere || m?.valori?.indirizzo || m?.valori?.cantiere || '';
/** Stesso cliente finale: uguale, oppure uno contiene l'altro a parole intere (Rocca / Claudia Rocca). */
function stessoRif(a, b) {
  a = normInd(a); b = normInd(b); if (!a || !b) return false; if (a === b) return true;
  const [corto, lungo] = a.length < b.length ? [a, b] : [b, a];
  return corto.length >= 3 && (' ' + lungo + ' ').includes(' ' + corto + ' ');
}
function raggruppaCantieri(L, posaDi = () => null) {
  const gruppi = [];
  const ord = [...L].sort((a, b) => (a.kind === 'lavori' ? 0 : 1) - (b.kind === 'lavori' ? 0 : 1));
  for (const it of ord) {
    const p = it.kind === 'interventi' && it.x.cantiereId ? posaDi(it.x.cantiereId) || { id: it.x.cantiereId } : null;
    const base = p && (p.indirizzo !== undefined || L.some(q => q.x.id === p.id)) ? p : it.x;
    const ind = indValido(base.indirizzo), rif = rifDi(base) || rifDi(it.x);
    let g = p && gruppi.find(q => q.ids.has(p.id));
    if (!g && ind) {
      const qui = gruppi.filter(q => q.ind === ind);
      g = rif ? qui.find(q => q.rifs.some(r => stessoRif(r, rif))) || (qui.length === 1 && !qui[0].rifs.length ? qui[0] : null) : qui.length === 1 ? qui[0] : null;
    }
    if (!g && !ind && rif) { const qui = gruppi.filter(q => q.rifs.some(r => stessoRif(r, rif))); if (qui.length === 1) g = qui[0]; }
    if (!g) { g = { key: 'g:' + (base.id || it.x.id), ind, rifs: [], ids: new Set(), items: [] }; gruppi.push(g); }
    g.items.push(it); g.ids.add(it.x.id); if (p?.id) g.ids.add(p.id);
    if (!g.ind && ind) g.ind = ind;
    if (rif && !g.rifs.some(r => normInd(r) === normInd(rif))) g.rifs.push(rif);
  }
  const G = new Map(gruppi.map(g => [g.key, g.items]));
  const dataIt = it => it.kind === 'lavori' ? it.x.data || '' : it.x.dataProg || '';
  return [...G.entries()].map(([key, items]) => {
    items.sort((a, b) => (dataIt(a) || '9999').localeCompare(dataIt(b) || '9999') || (a.kind === 'lavori' ? -1 : 1));
    const rifs = []; items.forEach(it => { const r = rifDi(it.x); if (r && !rifs.some(q => stessoRif(q, r))) rifs.push(r); });
    const conInd = items.find(it => String(it.x.indirizzo || '').trim());
    const date = items.map(dataIt).filter(Boolean).sort();
    return { key, items, rif: rifs.join(' / '), indirizzo: conInd ? String(conInd.x.indirizzo).trim() : '', ultimo: date.filter(d => d <= TODAY).pop() || '', prossimo: date.find(d => d > TODAY) || '', daProg: items.some(it => it.kind === 'interventi' && !it.x.dataProg && !['completato', 'annullato'].includes(it.x.stato)) };
  }).sort((a, b) => (b.prossimo || b.daProg ? 1 : 0) - (a.prossimo || a.daProg ? 1 : 0) || String(b.ultimo || b.prossimo).localeCompare(String(a.ultimo || a.prossimo)));
}
/** I moduli (consenso foto e video, verbali…) fatti da una delle schede del cantiere. */
function moduliDelCant(g) {
  const ids = new Set(g.items.map(it => it.x.id));
  return S.moduli.filter(m => m && ids.has(m.ref?.id)).sort((a, b) => String(a.data || '').localeCompare(String(b.data || '')));
}
/** Le giornate in cui sei stato davvero in quel lavoro (fino a oggi). */
function giorniFattiDi(it) {
  const x = it.x;
  if (it.kind === 'lavori') return (x.giorniFatti || []).length ? x.giorniFatti : x.forse ? [] : giorniPosa(x).filter(d => d <= TODAY);
  const v = visiteDi(x).map(y => y.data); if (x.dataProg && x.dataProg <= TODAY && x.stato !== 'annullato') v.push(x.dataProg);
  return [...new Set(v)];
}
function cantieriCliente(c, k) {
  const nome = normNome(c.nome), visti = new Set();
  const suoi = [...k.lav.map(x => ({ kind: 'lavori', x })), ...k.int.map(x => ({ kind: 'interventi', x }))];
  // il cliente finale: i lavori fatti per lui tramite un rivenditore o un'impresa
  const tramite = !nome ? [] : [...S.lavori.map(x => ({ kind: 'lavori', x })), ...S.interventi.map(x => ({ kind: 'interventi', x }))]
    .filter(({ x }) => normNome(rifDi(x)) === nome && x.clienteId !== c.id && normNome(x.cliente) !== nome).map(it => ({ ...it, tramite: true }));
  // stesso indirizzo e stesso cliente finale di uno dei suoi lavori (Bracco «Rocca» ↔ Claudia Rocca), o il lavoro a cui è collegato un suo modulo
  const tutti = [...S.lavori.map(x => ({ kind: 'lavori', x })), ...S.interventi.map(x => ({ kind: 'interventi', x }))];
  const firme = suoi.map(it => [indValido(it.x.indirizzo), rifDi(it.x) || c.nome]).filter(([i]) => i);
  const refMod = new Set(k.mod.map(m => m.ref?.id).filter(Boolean));
  const stessoInd = tutti.filter(({ x }) => refMod.has(x.id) || firme.some(([i, r]) => i === indValido(x.indirizzo) && (stessoRif(r, rifDi(x)) || stessoRif(r, x.cliente)))).map(it => ({ ...it, tramite: true }));
  const L = [...suoi, ...tramite, ...stessoInd].filter(({ x }) => x && x.stato !== 'annullato' && !visti.has(x.id) && visti.add(x.id));
  const posa = new Map(S.lavori.map(l => [l.id, l]));
  return raggruppaCantieri(L, id => posa.get(id));
}
function voceCantiere(it, n, c) {
  const x = it.x, pos = it.kind === 'lavori';
  const titolo = pos ? (x.forse ? 'Posa (in forse)' : 'Posa') : `Intervento ${n}`;
  const quando = pos && !x.data ? 'da programmare' : pos ? (x.dataFine && x.dataFine > x.data ? `dal ${fmtD(x.data, { day: 'numeric', month: 'short' })} al ${fmtD(x.dataFine, { day: 'numeric', month: 'short', year: 'numeric' })}` : fmtD(x.data, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }))
    : x.dataProg ? fmtD(x.dataProg, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }) : 'da programmare';
  const st = pos ? (!x.data ? ['warn', 'Da programmare'] : (x.giorniFatti || []).length ? ['ok', 'Fatta'] : x.data > TODAY ? ['in', 'In programma'] : x.data ? ['ok', 'Fatta'] : ['', '']) : (() => { const t = STATI.find(s => s[0] === (x.stato || 'aperto')) || STATI[0]; return [t[2], t[1]]; })();
  const cosa = pos ? x.installato : x.descrizione;
  const righe = (x.righe || []).filter(r => (r.descr || r.nome) && !r.auto && !r.km);
  const mats = (x.materiali || []).filter(m => m && m.nome);
  const gg = pos && x.dataFine && x.dataFine > x.data ? giorniPosa(x) : [];
  const vis = pos ? [] : visiteDi(x), sosp = sospesiAperti(x);
  const all = (x.allegati || []).filter(f => f?.path), foto = all.filter(eImmagine), doc = all.filter(f => !eImmagine(f));
  const futuro = pos ? !x.data || x.data > TODAY : !x.dataProg || x.dataProg > TODAY;
  return `<details class="cantvoce cantv ${futuro ? 'futuro' : ''}" data-cant="v:${esc(x.id)}" ${UI.cantAperti?.has('v:' + x.id) ? 'open' : ''}>
    <summary><span class="cv-t"><b>${titolo}</b> <span class="small muted">· ${esc(quando)}</span></span>${st[1] ? `<span class="chip ${st[0]}">${esc(st[1])}</span>` : ''}</summary><div class="stack cv-c">
    ${it.tramite || (c && x.cliente && normNome(x.cliente) !== normNome(c.nome)) ? `<div class="small muted">Per ${esc(x.cliente)}</div>` : ''}
    ${cosa ? `<div class="small prewrap">${esc(cosa)}</div>` : ''}
    ${righe.length ? `<ul class="oggivoci small">${righe.map(r => `<li><span>${esc(r.descr || r.nome)}</span>${n2(r.qta) ? `<b class="num">${num(r.qta, n2(r.qta) % 1 ? 2 : 0)}${r.unita && r.unita !== 'pz' ? ' ' + esc(r.unita) : ''}</b>` : ''}</li>`).join('')}</ul>` : ''}
    ${pos && n2(x.pezzi) ? `<div class="small">Pezzi posati: <b class="num">${num(x.pezzi, 0)}</b></div>` : ''}
    ${mats.length ? `<div class="small muted">Materiale: ${mats.map(m => esc(`${n2(m.qta) ? num(m.qta, 0) + ' × ' : ''}${m.nome}`)).join(' · ')}</div>` : ''}
    ${gg.length ? `<div class="small muted">Giornate: ${gg.map(g => `${fmtD(g, { weekday: 'short', day: 'numeric', month: 'short' })}${testoOrario(x, g) ? ' ' + esc(testoOrario(x, g)) : ''}${(x.giorniFatti || []).includes(g) ? ' ✓' : ''}`).join(' · ')}</div>` : ''}
    ${vis.map(v => `<div class="small muted">Passaggio del ${esc(dIt(v.data))}: lavoro non finito${v.nota ? ' · ' + esc(v.nota) : ''}</div>`).join('')}
    ${sosp.length ? `<div class="sospcard small"><b>Da completare</b><ul>${sosp.map(r => `<li>${esc(r.t)}</li>`).join('')}</ul></div>` : ''}
    ${x.note ? `<div class="small muted prewrap">${esc(x.note)}</div>` : ''}
    ${foto.length ? `<div class="thumbs">${foto.map((f, i) => `<button type="button" class="thumbbtn" data-act="chiusoFoto" data-arg="${it.kind}" data-id="${esc(x.id)}" data-n="${i}" aria-label="Apri la foto ${i + 1}"><img data-file="${esc(f.mini || f.path)}" alt=""></button>`).join('')}</div>` : ''}
    ${doc.length ? `<div class="files">${doc.map((f, i) => `<div class="file">${svg('doc', 'i')}<button type="button" class="open" data-act="chiusoFile" data-arg="${it.kind}" data-id="${esc(x.id)}" data-n="${i}">${esc(f.nome || 'Documento')}</button></div>`).join('')}</div>` : ''}
    <div class="row"><button type="button" class="btn sm" data-act="${pos ? 'editLav' : 'editInt'}" data-id="${esc(x.id)}">Apri la scheda</button></div>
  </div></details>`;
}
function riassuntoCant(g) {
  const pose = g.items.filter(it => it.kind === 'lavori').length, ints = g.items.length - pose;
  const giorni = new Set(g.items.flatMap(giorniFattiDi)).size;
  const volte = g.items.reduce((n, it) => n + (it.kind === 'lavori' ? (giorniFattiDi(it).length ? 1 : 0) : giorniFattiDi(it).length), 0);
  return [pose ? (pose === 1 ? '1 posa' : pose + ' pose') : '', ints ? (ints === 1 ? '1 intervento' : ints + ' interventi') : '', giorni ? (giorni === 1 ? '1 giorno di lavoro' : giorni + ' giorni di lavoro') : '', volte > 1 ? `sei andato ${volte} volte` : ''].filter(Boolean).join(' · ');
}
function htmlCantieriCliente(c, CANT) {
  UI.cantAperti ||= new Set();
  const cartella = g => {
    let nInt = 0;
    const altri = [...new Set(g.items.flatMap(it => [it.x.cliente, rifDi(it.x)]).concat(moduliDelCant(g).map(m => m.cliente)).filter(Boolean))]
      .map(n => trovaCliente(n)).filter(y => y && y.id !== c.id);
    const fin = [...new Map(altri.map(y => [y.id, y])).values()];
    const mods = moduliDelCant(g);
    const rapp = g.items.find(it => it.kind === 'lavori') || g.items[g.items.length - 1];
    const aperta = UI.cantAperti.has(g.key) || CANT.length === 1;
    return `<details class="tend cantf" data-cant="${esc(g.key)}" data-q="${esc(normNome([g.rif, g.indirizzo, ...g.items.map(it => it.x.cliente), ...moduliDelCant(g).map(m => m.cliente)].join(' ')))}" ${aperta ? 'open' : ''}><summary><span class="tend-t">${svg('folder', 'i')} ${esc([g.rif, g.indirizzo].filter(Boolean).join(' · ') || 'Senza indirizzo')}</span>${g.prossimo ? `<span class="chip in">${fmtD(g.prossimo, { day: 'numeric', month: 'short' })}</span>` : g.daProg ? '<span class="chip warn">da programmare</span>' : `<span class="chip">${g.items.length}</span>`}</summary>
      <div class="stack tend-c">
        <div class="small muted">${esc(riassuntoCant(g))}${g.ultimo ? ` · ultima volta ${esc(fmtD(g.ultimo, { day: 'numeric', month: 'short', year: 'numeric' }))}` : ''}</div>
        <div class="row">${g.indirizzo ? `<a class="btn sm" href="https://maps.apple.com/?q=${encodeURIComponent(g.indirizzo)}" target="_blank" rel="noopener">${svg('pin', 'i')} Mappa</a>` : ''}<button type="button" class="btn sm" data-act="cantInt" data-arg="${rapp.kind}" data-id="${esc(rapp.x.id)}">+ Intervento qui</button>${fin.map(y => `<button type="button" class="btn sm" data-act="crmApri" data-arg="${esc(y.id)}">${svg('cli', 'i')} ${esc(y.nome)}</button>`).join('')}</div>
        ${g.items.map(it => voceCantiere(it, it.kind === 'interventi' ? ++nInt : 0, c)).join('')}
        ${mods.length ? `<details class="cantvoce cantv" data-cant="m:${esc(g.key)}" ${UI.cantAperti?.has('m:' + g.key) ? 'open' : ''}><summary><span class="cv-t"><b>Moduli</b> <span class="small muted">· ${mods.map(m => esc(nomeCartModulo(m))).join(', ')}</span></span><span class="chip">${mods.length}</span></summary><div class="stack cv-c">
          ${mods.map(m => `<div class="file">${svg('clip2', 'i')}<button type="button" class="open" data-act="editMod" data-id="${esc(m.id)}">${esc(m.titolo || nomeCartModulo(m))}${m.cliente ? ' · ' + esc(m.cliente) : ''}</button><span class="chip ${m.stato === 'firmato' ? 'ok' : ''}">${m.stato === 'firmato' ? 'Firmato' : 'Da firmare'}</span></div>`).join('')}</div></details>` : ''}
      </div></details>`;
  };
  return `<div class="row"><button class="btn sm primary" data-act="cliLav" type="button">+ Posa</button><button class="btn sm" data-act="cliInt" type="button">+ Intervento</button><button class="btn sm dark" data-act="cliCal" type="button">${svg('cal', 'i')} Calendario</button></div>
    ${CANT.length > 5 ? `<label class="f"><span class="sr">Cerca un cantiere</span><input id="cercaCantCli" type="search" placeholder="Cerca per cliente finale o indirizzo…" autocomplete="off"></label>` : ''}
    <div class="small muted">${CANT.length ? `${CANT.length} ${CANT.length === 1 ? 'cantiere' : 'cantieri'}: apri una cartella e poi la posa o l'intervento che ti interessa.` : ''}</div>
    <div class="stack" id="cantCli">${CANT.map(cartella).join('') || '<div class="small muted">Ancora nessun cantiere.</div>'}</div>`;
}
/** Persona di riferimento del cliente. */
function sheetContatto(c, p) {
  const isNew = !p; p = p || {};
  openSheet(isNew ? 'Nuova persona' : 'Persona di riferimento', `
    <div class="g2">${F('Nome', inp('pNome', p.nome, 'text', 'required'))}${F('Ruolo', inp('pRuolo', p.ruolo, 'text', 'placeholder="Es. ufficio tecnico" list="ruolilist"'))}</div>
    <datalist id="ruolilist">${['Titolare', 'Ufficio tecnico', 'Amministrazione', 'Commerciale', 'Capocantiere', 'Progettista'].map(r => `<option value="${r}">`).join('')}</datalist>
    <div class="g2">${F('Telefono', inp('pTel', p.telefono, 'tel'))}${F('Email', inp('pEmail', p.email, 'email'))}</div>`,
  async fd => {
    const x = { id: p.id || nuovoId(), nome: fd.get('pNome').trim(), ruolo: fd.get('pRuolo').trim(), telefono: fd.get('pTel').trim(), email: fd.get('pEmail').trim() };
    const cur = S.clienti.find(y => y.id === c.id) || c;
    const L = (cur.contatti || []).filter(y => y.id !== x.id);
    store.put('clienti', c.id, { ...stripId(cur), contatti: isNew ? [...L, x] : (cur.contatti || []).map(y => y.id === x.id ? x : y) });
    toast('Salvato');
  }, { del: isNew ? null : async () => { const cur = S.clienti.find(y => y.id === c.id) || c; store.put('clienti', c.id, { ...stripId(cur), contatti: (cur.contatti || []).filter(y => y.id !== p.id) }); toast('Persona tolta'); } });
}
/** Modifica un elenco del cliente (attività, azioni) e salva. */
function cambiaCliente(id, fn) {
  const c = S.clienti.find(x => x.id === id); if (!c) return;
  store.put('clienti', id, fn({ ...stripId(c) }));
  render();
}
function sheetCliente(c, soloDati = false) {
  const isNew = !c; c = c || { tipo: 'finale' };
  const s = isNew ? null : storicoCliente(c);
  const az = AZ();
  const voce = (d, tipo, testo, imp, chip, act, id) => `<div class="hist" role="button" tabindex="0" data-act="${act}" data-id="${id}"><span class="hd num">${fmtD(d, { day: '2-digit', month: '2-digit', year: '2-digit' })}</span><span class="hm"><b>${tipo}</b>${testo ? ' · ' + esc(testo) : ''}</span><span class="hr"><span class="price">${imp ? eur(imp) : ''}</span>${chip}</span></div>`;
  const storia = isNew ? [] : [
    ...s.prev.map(p => ({ d: p.data, h: voce(p.data, `Preventivo ${esc(p.numero || '')}`, p.oggetto, totPrev(p).totale, `<span class="chip ${statoPrev(p.stato)[2]}">${statoPrev(p.stato)[1]}</span>`, 'editPrev', p.id) })),
    ...s.mod.map(m => ({ d: m.data, h: voce(m.data, 'Modulo', m.titolo, null, `<span class="chip ${m.stato === 'firmato' ? 'ok' : ''}">${m.stato === 'firmato' ? 'Firmato' : 'Da firmare'}</span>`, 'editMod', m.id) })),
    ...s.lav.map(l => ({ d: l.data, h: voce(l.data, 'Posa', l.installato, l.importo, `<span class="chip ${ammOf(l.amm)[2]}">${ammOf(l.amm)[1]}</span>`, 'editLav', l.id) })),
    ...s.int.map(i => ({ d: i.dataProg || i.data, h: voce(i.dataProg || i.data, 'Intervento', i.descrizione, i.costo, `<span class="chip ${(STATI.find(x => x[0] === (i.stato || 'aperto')) || STATI[0])[2]}">${(STATI.find(x => x[0] === (i.stato || 'aperto')) || STATI[0])[1]}</span>`, 'editInt', i.id) })),
  ].sort((a, b) => String(b.d).localeCompare(String(a.d)));
  cliCtx = isNew ? null : c;
  openSheet(isNew ? 'Nuovo cliente' : soloDati ? 'Dati del cliente' : c.nome, `
    ${isNew || soloDati ? '' : `<div class="kpis"><div class="kpi"><div class="l">Lavorato</div><div class="v">${eur(s.fatturato)}</div></div><div class="kpi"><div class="l">Quest'anno</div><div class="v">${eur(s.anno)}</div></div><div class="kpi"><div class="l">Da incassare</div><div class="v">${eur(s.aperto)}</div></div><div class="kpi"><div class="l">Ultimo lavoro</div><div class="v">${s.ultimo ? fmtD(s.ultimo, { day: 'numeric', month: 'short' }) : '—'}</div></div></div>
    <div class="row">${c.telefono ? `<a class="btn sm" href="tel:${esc(c.telefono.replace(/\s/g, ''))}">Chiama</a><a class="btn sm" href="https://wa.me/${esc(c.telefono.replace(/\D/g, '').replace(/^(?!39)(?=3)/, '39'))}" target="_blank" rel="noopener">WhatsApp</a>` : ''}${c.email ? `<a class="btn sm" href="mailto:${esc(c.email)}">Email</a>` : ''}${c.indirizzo ? `<a class="btn sm" href="https://maps.apple.com/?q=${encodeURIComponent(c.indirizzo)}" target="_blank" rel="noopener">Mappa</a>` : ''}</div>
    <div class="row"><button class="btn sm dark" data-act="cliCal" type="button">${svg('cal', 'i')} Vedi nel calendario</button><button class="btn sm primary" data-act="cliPrev" type="button">+ Preventivo</button><button class="btn sm" data-act="cliLav" type="button">+ Posa</button><button class="btn sm" data-act="cliInt" type="button">+ Intervento</button><button class="btn sm" data-act="cliMod" type="button">+ Modulo</button></div>
    <div class="fieldset"><span class="fs-t">Storico</span><div class="histlist">${storia.map(x => x.h).join('') || '<div class="small muted">Ancora nessun lavoro.</div>'}</div></div>`}
    <div class="fieldset"><span class="fs-t">Dati del cliente</span>
      <div class="g2">${F('Nome o ragione sociale', inp('kNome', c.nome, 'text', 'required'))}${F('Tipo', sel('kTipo', TIPI_CLIENTE, c.tipo || 'finale'))}</div>
      <div class="g2">${F('Referente', inp('kRef', c.referente, 'text', 'placeholder="Persona di riferimento"'))}${F('Telefono', inp('kTel', c.telefono, 'tel'))}</div>
      <div class="g2">${F('Email', inp('kEmail', c.email, 'email'))}${F('P. IVA / Codice fiscale', inp('kPiva', c.piva))}</div>
      ${F('Indirizzo', inp('kInd', c.indirizzo, 'text', 'placeholder="Sede o abitazione"'))}
      ${c.intestazioneFattura || c.fatturaDaLink ? `<div class="small muted">${c.intestazioneFattura ? `Fattura intestata a <b>${esc(c.intestazioneFattura)}</b>. ` : ''}${c.fatturaDaLink ? `Dati per la fattura scritti dal cliente sul link di firma il ${fmtD(c.fatturaDaLink)}.` : ''}</div>` : ''}
      <div class="g2">${F('Codice SDI o PEC', inp('kSdi', c.sdi, 'text', 'placeholder="Per la fattura elettronica"'))}${F('IVA nei preventivi', sel('kIva', [['', `Predefinita (${ivaOf(az.ivaPredefinita)[1]})`], ...IVA.map(i => [i[0], i[1]])], c.iva || ''))}</div>
      ${F('Note', `<textarea id="f_kNote" name="kNote" placeholder="Es. paga a 30 giorni, chiavi dal portinaio…">${esc(c.note || '')}</textarea>`)}
    </div>`,
  async fd => {
    const nome = fd.get('kNome').trim();
    const altro = trovaCliente(nome);
    if (altro && altro.id !== c.id) throw Object.assign(new Error('doppio'), { userMsg: `Esiste già un cliente chiamato "${altro.nome}"` });
    const d = { ...stripId(c), nome, tipo: fd.get('kTipo'), referente: fd.get('kRef').trim(), telefono: fd.get('kTel').trim(), email: fd.get('kEmail').trim(), piva: fd.get('kPiva').trim(), indirizzo: fd.get('kInd').trim(), sdi: fd.get('kSdi').trim(), iva: fd.get('kIva'), note: fd.get('kNote').trim() };
    if (isNew) d.creato = TODAY;
    const id = store.put('clienti', isNew ? null : c.id, d);
    if (isNew) { UI.cliApri = id; UI.crmTab = 'cantieri'; UI.tab = 'cli'; }
    if (!isNew && normNome(c.nome) !== normNome(nome)) {
      // nome cambiato: aggiorna anche pose, interventi e preventivi collegati
      for (const x of s.lav) store.put('lavori', x.id, { ...stripId(x), cliente: nome, clienteId: id });
      for (const x of s.int) store.put('interventi', x.id, { ...stripId(x), cliente: nome, clienteId: id });
      for (const x of s.prev) store.put('preventivi', x.id, { ...stripId(x), cliente: { ...(x.cliente || {}), nome }, clienteId: id });
    }
    toast('Cliente salvato');
  }, { del: isNew ? null : async () => { store.drop('clienti', c.id); if (UI.cliApri === c.id) UI.cliApri = null; toast('Cliente tolto dalla rubrica (i lavori restano)'); } });
}
let cliCtx = null;
/** Campo cliente: si scrive il nome o si sceglie dalla rubrica. */
/** «Sede» nella posa e nell'intervento: compare solo se il cliente ha rivenditori con più sedi. */
function campoSede(x, nome = x?.cliente, id = x?.clienteId) {
  const L = sediDiCliente(nome, id), cur = String(x?.sede || '').trim();
  if (cur && !L.includes(cur)) L.push(cur);
  if (!L.length) return '';
  return F('Sede del rivenditore', `<select name="sede" id="f_sede"><option value="">Nessuna sede (non la vede nessuna sede)</option>${L.map(sd => `<option value="${esc(sd)}" ${sd === cur ? 'selected' : ''}>${esc(sd)}</option>`).join('')}</select>`);
}
function campoCliente(id, label, valore, extra = '') {
  const elenco = [...S.clienti].sort((a, b) => a.nome.localeCompare(b.nome));
  return `<label class="f"><span>${label}</span><div class="clipick">${inp(id, valore, 'text', `required list="clilist" ${extra}`)}${elenco.length ? `<select id="pickCli" data-for="f_${id}" aria-label="Scegli dalla rubrica"><option value="">Rubrica</option>${elenco.map(c => `<option value="${esc(c.id)}">${esc(c.nome)}</option>`).join('')}</select>` : ''}</div></label>`;
}
/** Sotto il campo cliente: dice se è in rubrica o se verrà aggiunto. */
function aggiornaCliInfo() {
  const box = $('#cliInfo'); if (!box) return;
  const el = $('#f_cliente') || $('#f_cnome'); const nome = (el?.value || '').trim();
  const c = trovaCliente(nome);
  box.innerHTML = !nome ? '' : c
    ? `${svg('cli', 'i')} In rubrica · ${tipoCliente(c.tipo)}${c.telefono ? ' · ' + esc(c.telefono) : ''}${c.referente ? ' · ' + esc(c.referente) : ''}`
    : `${svg('cli', 'i')} Cliente nuovo: lo aggiungo alla rubrica quando salvi`;
  box.classList.toggle('nuovo', !c);
  aggiornaCantieri();
  filtraPrevColl();
}
/** Pose e interventi: menu a tendina con i cantieri dove sei già stato per questo cliente; scegliendone uno si riempiono i dati. */
function cantieriFatti(nome, self = '') {
  const c = trovaCliente(nome);
  const suo = x => (c && x.clienteId === c.id) || normNome(x.cliente) === normNome(nome);
  const tutti = [...S.lavori.map(x => ['lavori', x, x.data]), ...S.interventi.map(x => ['interventi', x, x.dataProg || x.data])]
    .filter(([, x, d]) => d && d <= TODAY && x.id !== self && !x.esempio && x.stato !== 'annullato' && suo(x) && (x.indirizzo || rifDi(x)))
    .sort((a, b) => String(b[2]).localeCompare(a[2]));
  // una riga per cantiere: stesso indirizzo e riferimento contano una volta, con la visita più recente
  const visti = new Set();
  return tutti.filter(([, x]) => { const k = normNome(x.indirizzo) + '|' + normNome(rifDi(x)); if (visti.has(k)) return false; visti.add(k); return true; });
}
function aggiornaCantieri() {
  const box = $('#cantBox'), el = $('#f_cliente'); if (!box || !el) return;
  const nome = el.value.trim();
  const L = nome ? cantieriFatti(nome, box.dataset.self || '') : [];
  const html = !L.length ? '' : F('Cantiere dove sei già stato', `<select id="f_cantPick"><option value="">Scegli un cantiere già fatto (${L.length})…</option>${L.map(([k, x, d]) =>
    `<option value="${k}:${esc(x.id)}">${esc([rifDi(x), x.indirizzo].filter(Boolean).join(' · '))} — ${esc(fmtD(d))}</option>`).join('')}</select>`) + '<div class="small muted" style="margin-top:-6px">Scegliendolo riempio riferimento, indirizzo e telefoni: poi controlli e scrivi cosa c\'è da fare.</div>';
  // non ridisegno se non cambia nulla: altrimenti la scelta andrebbe persa
  if (box._html !== html) { box.innerHTML = html; box._html = html; }
}
function usaCantiere(val) {
  const [k, id] = String(val || '').split(':'); const x = (S[k] || []).find(r => r.id === id); if (!x) return;
  const metti = (f, v) => { const e = $('#' + f); if (e) e.value = v || ''; };
  metti('f_riferimento', rifDi(x)); metti('f_indirizzo', x.indirizzo);
  ['telefono', 'telefonoChi', 'telefono2', 'telefono2Chi'].forEach(c => metti('f_' + c, x[c]));
  const sede = $('#f_sede'); if (sede && x.sede && [...sede.options].some(o => o.value === x.sede)) sede.value = x.sede;
  const cid = $('#f_cantiereId'); if (cid) cid.value = k === 'lavori' ? x.id : (x.cantiereId || '');
  mostraFileCantiere(x);
  toast('Dati del cantiere inseriti: controlla e scrivi cosa c\'è da fare');
}
/** Foto e documenti di tutte le volte che sei stato in quel cantiere (stesso indirizzo e riferimento), da guardare subito. */
let fileCantPrec = [];
function mostraFileCantiere(x) {
  const k = normNome(x.indirizzo) + '|' + normNome(rifDi(x)), visti = new Set();
  const visite = [...S.lavori, ...S.interventi].filter(v => normNome(v.indirizzo) + '|' + normNome(rifDi(v)) === k && ((x.clienteId && v.clienteId === x.clienteId) || normNome(v.cliente) === normNome(x.cliente)));
  fileCantPrec = visite.flatMap(v => (v.allegati || []).filter(f => f?.path && !visti.has(f.path) && visti.add(f.path)).map(f => ({ ...f, quando: v.dataProg || v.data })));
  const foto = fileCantPrec.filter(eImmagine), doc = fileCantPrec.filter(f => !eImmagine(f));
  let box = $('#cantFile'); if (!box) { $('#cantBox')?.insertAdjacentHTML('beforeend', '<div id="cantFile"></div>'); box = $('#cantFile'); }
  if (!box) return;
  box.innerHTML = !fileCantPrec.length ? '<div class="small muted">In questo cantiere non ci sono foto o documenti salvati.</div>'
    : `<details class="cantdet" open><summary>Foto e documenti di questo cantiere <span class="chip">${fileCantPrec.length}</span></summary>
      ${foto.length ? `<div class="thumbs">${foto.map((f, i) => `<button type="button" class="thumbbtn" data-act="cantFoto" data-arg="${i}" aria-label="Apri la foto"><img data-file="${esc(f.mini || f.path)}" alt=""></button>`).join('')}</div>` : ''}
      ${doc.length ? `<div class="files">${doc.map((f, i) => `<div class="file">${svg('doc', 'i')}<button type="button" class="open" data-act="cantDoc" data-arg="${i}">${esc(f.nome || 'Documento')}</button><span class="small muted">${esc(fmtD(f.quando || ''))}</span></div>`).join('')}</div>` : ''}
    </details>`;
  hydrateFiles(box);
}
/** Quando scrivi il nome di un cliente in rubrica, completa i campi vuoti del modulo. */
function compilaDaRubrica(nome) {
  const c = trovaCliente(nome); if (!c) return false;
  const metti = (id, v) => { const el = $('#' + id); if (el && !el.value && v) el.value = v; };
  // preventivo
  metti('f_cindirizzo', c.indirizzo); metti('f_cpiva', c.piva); metti('f_ctel', c.telefono); metti('f_cemail', c.email);
  const t = $('#f_ctipo'); if (t && c.tipo) { t.value = c.tipo; condDaTipo(); }
  const iva = $('#f_iva'); if (iva && c.iva && $('#righeBox')?.dataset.kind === 'prev') { iva.value = c.iva; aggiornaTotali(); }
  // intervento e posa
  metti('f_telefono', c.telefono);
  metti('f_indirizzo', c.indirizzo);
  // moduli Cassero
  const dc = datiCliente(c);
  metti('f_u_tel', dc.telefono); metti('f_u_email', dc.email); metti('f_u_indirizzo', dc.indirizzo); metti('f_u_indirizzo_cantiere', dc.indirizzo);
  metti('f_u_cf', dc.cf); metti('f_u_piva', dc.piva); metti('f_u_sdi', dc.sdi); metti('f_u_pec', dc.pec);
  return true;
}

/* ---------- consuntivo di più giorni ---------- */
function lavoriSel() {
  const set = UI.sel || new Set(), out = [];
  S.lavori.filter(l => giorniPosa(l).some(g => set.has(g))).forEach(x => out.push({ x, kind: 'lavori', d: x.data }));
  S.interventi.filter(i => i.stato === 'completato' && set.has(i.dataProg || i.data)).forEach(x => out.push({ x, kind: 'interventi', d: x.dataProg || x.data }));
  return out.sort((a, b) => a.d.localeCompare(b.d));
}
/** Quanto si incassa davvero da un lavoro: con sconti e arrotondamenti del consuntivo, se ci sono. */
const fatturato = x => n2(x.importoCons != null ? x.importoCons : x.importo != null ? x.importo : x.costo);
const importoJob = j => n2(j.kind === 'lavori' ? j.x.importo : j.x.costo);
function barraSelezione() {
  if (!UI.sel) return `<div class="row between"><span class="small muted">Più giornate per lo stesso cliente?</span><button class="btn sm" data-act="selMode" type="button">Consuntivo di più giorni</button></div>`;
  const j = lavoriSel();
  return `<div class="selbar"><div><b>${UI.sel.size} ${UI.sel.size === 1 ? 'giorno scelto' : 'giorni scelti'}</b><div class="small">${j.length ? `${j.length} ${j.length === 1 ? 'lavoro' : 'lavori'} · ${eur(sum(j, importoJob))}` : 'Tocca i giorni nel calendario, anche di mesi diversi'}</div></div>
    <div class="row"><button class="btn sm" data-act="selAnnulla" type="button">Annulla</button><button class="btn sm dark" data-act="selCons" type="button" ${j.length ? '' : 'disabled'}>Crea consuntivo</button></div></div>`;
}
let cmCtx = null;
function sheetConsMulti(adj = {}, jobsIn = null) {
  const jobs = jobsIn || lavoriSel();
  if (!jobs.length) { toast('Nei giorni scelti non ci sono pose o interventi completati'); return; }
  const clienti = [...new Set(jobs.map(j => j.x.cliente || ''))];
  const conta = c => jobs.filter(j => (j.x.cliente || '') === c).length;
  const cli = [...clienti].sort((a, b) => conta(b) - conta(a))[0];
  cmCtx = { jobs, adj, firma: cmCtx?.firma || '' }; consCtx = null;
  openSheet('Consuntivo unico', `
    <div class="small muted">Un solo consuntivo, con dentro ogni lavoro (data, riferimento, voci e prezzi): il rivenditore ne firma uno solo. Togli la spunta ai lavori da lasciare fuori.</div>
    ${clienti.length > 1 ? F('Cliente', sel('cmCliente', clienti.map(c => [c, c || 'Senza nome']), cli)) : `<div class="small muted">Cliente</div><b>${esc(cli || 'Senza nome')}</b>`}
    <div class="fieldset"><span class="fs-t">Lavori compresi</span><div id="cmLista" class="stack"></div></div>
    ${F('IVA nel PDF', sel('iva', IVA.map(i => [i[0], i[1]]), String(AZ().ivaPredefinita)))}
    ${campoAggiustamenti(adj)}
    ${campoFirmaCons(cmCtx.firma)}
    <pre class="cons" id="consTxt"></pre>`,
  async () => {
    const sc = jobsScelti(); if (!sc.length) throw Object.assign(new Error('vuoto'), { userMsg: 'Scegli almeno un lavoro' });
    const iva = $('#f_iva')?.value || AZ().ivaPredefinita, adj = leggiAgg(), L = LIST();
    const t = totali(conAggiustamenti(docMulti(sc, iva), adj), L);
    const lordi = sc.map(j => totali({ ...docDaLavoro(j.x, j.kind, AZ()), iva }, L).imponibile), somma = lordi.reduce((a, b) => a + b, 0);
    const g = { id: 'cm' + Date.now().toString(36), n: sc.length, imponibile: t.imponibile, totale: t.totale, iva, lordo: Math.round(somma * 100) / 100, data: TODAY, dal: sc[0].d, al: sc[sc.length - 1].d, cliente: sc[0].x.cliente || '', agg: adj };
    let resto = t.imponibile;
    sc.forEach((j, i) => {
      // ogni lavoro tiene la sua parte del totale scontato (proporzionale), così analisi e fatture tornano
      const quota = i === sc.length - 1 ? Math.round(resto * 100) / 100 : Math.round((somma ? t.imponibile * lordi[i] / somma : t.imponibile / sc.length) * 100) / 100;
      resto -= quota;
      store.put(j.kind, j.x.id, { ...stripId(j.x), amm: (j.x.amm || 'da_cons') === 'da_cons' ? 'inv' : j.x.amm, iva, gruppoCons: g, importoCons: quota });
    });
    UI.sel = null; toast(`Consuntivo unico inviato: ${sc.length} ${sc.length === 1 ? 'lavoro' : 'lavori'}, ${eur(t.imponibile)}${t.ivaPct > 0 ? ' + IVA' : ''}`);
  }, { saveLabel: 'Segna inviato', extra: `<button type="button" class="btn dark" data-act="consMultiPdf">PDF</button><button type="button" class="btn" data-act="copy">Copia</button>${navigator.share ? '<button type="button" class="btn" data-act="share">Condividi</button>' : ''}` });
  disegnaListaCM(cli); requestAnimationFrame(initFirme);
}
function disegnaListaCM(cli) {
  const lista = cmCtx.jobs.filter(j => (j.x.cliente || '') === cli);
  $('#cmLista').innerHTML = lista.map(j => `<label class="check cmrow"><input type="checkbox" class="cmChk" data-kind="${j.kind}" data-id="${esc(j.x.id)}" checked><span><b>${fmtD(j.d, { weekday: 'short', day: 'numeric', month: 'short' })}</b> · ${j.kind === 'lavori' ? 'Posa' : 'Intervento'}${(j.kind === 'lavori' ? j.x.installato : j.x.descrizione) ? ' · ' + esc(j.kind === 'lavori' ? j.x.installato : j.x.descrizione) : ''}<br><span class="small muted">${eur(importoJob(j))}${(j.x.amm || 'da_cons') !== 'da_cons' ? ' · ' + ammOf(j.x.amm)[1].toLowerCase() : ''}</span></span></label>`).join('');
  aggiornaCM();
}
function jobsScelti() {
  return [...document.querySelectorAll('.cmChk:checked')].map(c => cmCtx.jobs.find(j => j.kind === c.dataset.kind && j.x.id === c.dataset.id)).filter(Boolean);
}
function docMulti(sc, iva) {
  const L = LIST();
  const gruppi = sc.map(j => {
    const d = docDaLavoro(j.x, j.kind, AZ());
    const t = totali(d, L);
    const righe = d.righe.map(r => ({ ...r }));
    if (t.urgenzaPct) righe.push({ descr: `Maggiorazione urgenza ${num(t.urgenzaPct)}%`, unita: 'corpo', qta: 1, prezzo: t.urgenza });
    return { titolo: `${fmtD(j.d, { weekday: 'long', day: 'numeric', month: 'long' })} · ${j.kind === 'lavori' ? 'Posa' : 'Intervento'}${rifDi(j.x) ? ' · Rif. ' + rifDi(j.x) : ''}${j.x.indirizzo ? ' · ' + j.x.indirizzo : ''}`, righe };
  });
  const indirizzi = [...new Set(sc.map(j => j.x.indirizzo).filter(Boolean))];
  const rifs = [...new Set(sc.map(j => rifDi(j.x)).filter(Boolean))];
  const piedi = [...new Set(sc.map(j => String(j.x.notaPiede || '').trim()).filter(Boolean))];
  return { notaPiede: piedi.join('\n'), riferimento: rifs.join(', '), data: sc[0].d, dataFine: sc[sc.length - 1].d, cliente: { nome: sc[0].x.cliente || '', telefono: sc[0].x.telefono || '' }, cantiere: indirizzi.length === 1 ? indirizzi[0] : '', oggetto: '', righe: gruppi.flatMap(g => g.righe), gruppi, iva, note: '' };
}
function aggiornaCM() {
  const pre = $('#consTxt'); if (!pre) return;
  const sc = jobsScelti();
  if (!sc.length) { pre.textContent = 'Scegli almeno un lavoro.'; return; }
  const L = LIST(), iva = $('#f_iva')?.value || 'no', doc = conAggiustamenti(docMulti(sc, iva), leggiAgg()), t = totali(doc, L);
  const um = r => r.unita === 'ora' ? 'ore' : r.unita === 'km' ? 'km' : r.unita === 'pz' ? 'pz' : '';
  const dd = s => fmtD(s, { day: '2-digit', month: '2-digit', year: 'numeric' });
  const bs = baseSconto(doc.righe, L);
  const riga = r0 => { const r = r0.voce === 'sconto' ? rigaSconto(r0, bs) : r0; return r.prezzo === '' ? `- ${r.descr}: da concordare` : r.voce === 'sconto' || r.voce === 'arrot' ? `- ${r.descr}: ${eur(totaleRiga(r, L))}` : um(r) ? `- ${r.descr}: ${num(r.qta, 2)} ${um(r)} × ${eur(prezzoUnitario(r, L))} = ${eur(totaleRiga(r, L))}` : `- ${r.descr}: ${eur(totaleRiga(r, L))}`; };
  const rigaBase = riga; const rigaN = r0 => rigaBase(r0) + (r0.nota ? `\n   ${r0.nota.replace(/\n/g, '\n   ')}` : '');
  pre.textContent = `CONSUNTIVO LAVORI
Cliente: ${doc.cliente.nome}
Periodo: ${dd(doc.data)}${doc.dataFine !== doc.data ? ' – ' + dd(doc.dataFine) : ''}
${doc.cantiere ? 'Cantiere: ' + doc.cantiere + '\n' : ''}
${doc.gruppi.map(g => `${g.titolo.toUpperCase()}\n${g.righe.map(rigaN).join('\n') || '- nessuna voce'}`).join('\n\n')}

${righeTotale(t)}`;
  infoAgg(totali(docMulti(sc, iva), L), doc, t);
}

/* ---------- rapporto di cantiere per il rivenditore ---------- */
const eImmagine = f => /^image\//.test(f.tipo || '') || /\.(jpe?g|png|heic|heif|webp)$/i.test(f.nome || '');
/** I rivenditori con accesso a cui appartiene questo lavoro (cliente collegato o stesso nome). */
const rivDiLavoro = x => ACC.membri.filter(m => m.ruolo === 'rivenditore' && m.stato === 'attivo' && (m.cliente_id ? (x.clienteId === m.cliente_id || (!x.clienteId && stessoCliente(m.cliente_nome, null, x.cliente, null))) : stessoCliente(m.azienda || m.nome, null, x.cliente, null))
  && (!sedeDi(m) || sedeDi(m).toLowerCase() === String(x.sede || '').trim().toLowerCase()));
async function sheetRapporto(kind, id) {
  const x = S[kind]?.find(r => r.id === id); if (!x) return;
  if (GESTORE() && store.st.mode !== 'demo' && navigator.onLine) await caricaAccessi(true).catch(() => {});
  const rivs = store.st.mode === 'demo' ? [] : rivDiLavoro(x);
  const foto = (x.allegati || []).filter(eImmagine), altri = (x.allegati || []).filter(f => !eImmagine(f));
  openSheet('Rapporto di cantiere', `<div class="small">Un PDF con tutto quello che hai segnato su questo ${kind === 'lavori' ? 'cantiere' : 'intervento'}: richiesta, lavori eseguiti con le note delle voci, materiale, note, cose da completare, moduli${foto.length ? ' e foto' : ''}. Da mandare al rivenditore.</div>
    <label class="check"><input type="checkbox" name="prezzi" ${x.consRap ? 'checked' : ''}> Includi i prezzi delle voci</label>
    ${GESTORE() ? `<label class="check"><input type="checkbox" name="cons" ${x.consRap ? 'checked' : ''}> Usalo come consuntivo (i prezzi vengono inclusi)</label>
    <div class="small muted" style="margin-top:-6px">Il lavoro passa nella pagina Consuntivi con il totale del rapporto: da lì segui se è da fatturare, da incassare o incassato.${x.consRap ? ` Già usato come consuntivo il ${fmtD(x.consRap, { day: 'numeric', month: 'long' })}.` : ''}</div>` : ''}
    ${foto.length ? `<label class="check"><input type="checkbox" name="foto" checked> Includi le foto (${foto.length})</label>` : ''}
    ${String(AZ().condizioniPrivati || '').trim() ? `<label class="check"><input type="checkbox" name="cond" ${privatoDi(x) ? 'checked' : ''}> Aggiungi i termini e condizioni per i privati${privatoDi(x) ? ' (cliente privato)' : ''}</label>` : ''}
    ${altri.length ? `<div class="small muted">Gli altri allegati (${altri.map(f => esc(f.nome)).join(', ')}) sono elencati nel rapporto: mandali insieme al PDF se servono.</div>` : ''}
    ${(() => { const chiavi = new Set(rivs.map(m => chiaveGruppo(m))); return gruppiRiv().filter(g => chiavi.has(g.key)); })().map(g => `<label class="check"><input type="checkbox" name="pubblica" value="${esc(g.primo)}" checked> <span>Metti il rapporto nella cartella di <b>${esc(g.nome)}</b>${g.membri.length > 1 ? ` <span class="muted">(${g.membri.length} accessi)</span>` : ''}</span></label>`).join('')}
    ${rivs.length ? `<div class="small muted">Lo trova in «Documenti» del suo accesso. Se lo ricrei, il rapporto vecchio viene sostituito.</div>` : x.rapportoPubblicato ? '' : ''}
    ${x.rapportoPubblicato ? `<div class="small muted">Ultimo rapporto pubblicato il ${fmtD(x.rapportoPubblicato, { day: 'numeric', month: 'long' })}.</div>` : ''}`,
  async fd => { const o = { prezzi: !!fd.get('prezzi') || !!fd.get('cons'), cons: !!fd.get('cons'), foto: !!fd.get('foto'), cond: !!fd.get('cond'), pubblica: fd.getAll('pubblica') }; setTimeout(() => creaRapportoPdf(kind, id, o), 80); }, { saveLabel: 'Crea il rapporto' });
}
async function fotoJpeg(f) {
  const u = await store.fileUrl(f.path); if (!u) return null;
  const blob = await (await fetch(u)).blob();
  const bmp = await createImageBitmap(blob);
  const k = Math.min(1, 700 / Math.max(bmp.width, bmp.height)); // miniature: bastano 700 px
  const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(bmp, 0, 0, c.width, c.height);
  const out = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.72));
  return { bytes: new Uint8Array(await out.arrayBuffer()), nome: f.nome };
}
/** Cliente privato (cliente finale in rubrica): nei rapporti si aggiungono i termini per i privati. */
const privatoDi = x => { const c = (x.clienteId && S.clienti.find(k => k.id === x.clienteId)) || trovaCliente(x.cliente); return c?.tipo === 'finale'; };
async function creaRapportoPdf(kind, id, { prezzi = false, cons = false, foto = true, cond = null, pubblica = [] } = {}) {
  const x = S[kind]?.find(r => r.id === id); if (!x) return;
  const L = kind === 'lavori';
  toast('Preparo il rapporto…');
  let fotoB = [];
  if (foto) for (const f of (x.allegati || []).filter(eImmagine)) { try { const j = await fotoJpeg(f); if (j) fotoB.push(j); } catch {} }
  const posa = !L && x.cantiereId ? S.lavori.find(l => l.id === x.cantiereId) : null;
  const st = L ? ((x.giorniFatti || []).length ? 'Eseguita' : x.data > TODAY ? 'Programmata' : 'In corso') : (STATI.find(s => s[0] === (x.stato || 'aperto')) || STATI[0])[1];
  const urg = !L && x.urgenza && x.urgenza !== 'normale' ? (URG.find(u => u[0] === x.urgenza) || [])[1] : '';
  const r = {
    tipo: L ? 'posa' : 'intervento', data: L ? x.data : x.dataProg, dataFine: L ? x.dataFine : '', stato: st,
    cliente: { nome: x.cliente || '', telefono: telTesto(x) }, riferimento: rifDi(x), cantiere: x.indirizzo || '', iva: x.iva ?? AZ().ivaPredefinita,
    condizioni: (cond ?? privatoDi(x)) ? (AZ().condizioniPrivati || '') : '',
    posaDel: posa ? `Cantiere della posa del ${fmtD(posa.data, { day: 'numeric', month: 'long', year: 'numeric' })}${posa.installato ? ': ' + posa.installato : ''}` : '',
    richiesta: L ? (x.installato || '') : (x.descrizione || ''), dataRichiesta: L ? '' : x.data, urgenza: urg,
    righe: x.righe || [], materiali: (x.materiali || []).map(m => ({ ...m, unita: unitaMat(m.nome) })), note: x.note || '', notaPiede: x.notaPiede || '', sospesi: x.sospesi || [],
    moduli: S.moduli.filter(m => m.ref?.id === x.id).map(m => ({ titolo: m.titolo, data: m.data, stato: m.stato === 'firmato' ? 'firmato' : 'da firmare' })),
    allegati: (x.allegati || []).filter(f => !(foto && eImmagine(f))).map(f => f.nome),
  };
  let bytes;
  try { bytes = creaRapporto({ r, azienda: AZ(), listino: LIST(), immagini: IMG, foto: fotoB, prezzi }); }
  catch (e) { console.warn(e); toast('Non sono riuscito a creare il rapporto'); return; }
  const dIt = s => String(s || '').split('-').reverse().join('-');
  const nome = nomeDoc('Rapporto', r.riferimento, x.cliente) + '.pdf';
  mostraPdf(bytes, nome, 'Rapporto di cantiere', null, { x, chiave: `rap-${x.id}`, cartella: 'rapporti', titolo: nomeDoc('Rapporto', r.riferimento, x.cliente), data: r.data, lavoro_id: x.id, kind, ...(cons || x.consRap ? { consuntivo: refCons([[kind, x]]) } : {}) }, { tipo: 'rapporto', kind, id: x.id, cliente: r.riferimento || x.cliente || '' });
  if (pubblica.length) pubblicaRapporto(kind, x, bytes, pubblica, r, cons || !!x.consRap);
  if (cons) rapportoComeCons(kind, x, r, pubblica.length > 0);
}
/** Il rapporto con i prezzi fa da consuntivo: il lavoro entra (o avanza) nella pagina Consuntivi con il totale del rapporto. */
function rapportoComeCons(kind, x, r, giaInviato) {
  const tot = totali({ righe: r.righe || [], iva: r.iva }, LIST()).imponibile, base = n2(kind === 'lavori' ? x.importo : x.costo);
  const prima = x.amm || 'da_cons';
  const amm = prima === 'da_cons' ? (giaInviato ? 'acc' : 'inv') : prima === 'inv' && giaInviato ? 'acc' : prima;
  const d = { ...stripId(x), amm, consRap: TODAY, iva: r.iva };
  if ((r.righe || []).length && Math.abs(tot - base) > 0.009) d.importoCons = tot; else if (!x.consAgg?.sconto && !x.consAgg?.totale) delete d.importoCons;
  if (!(tot > 0 || base > 0)) { toast('Il rapporto non ha prezzi: aggiungi le voci con il prezzo per usarlo come consuntivo'); return; }
  store.put(kind, x.id, d);
  setTimeout(() => {
    const t = `Consuntivo: ${eur(d.importoCons ?? base)} · ${ammOf(amm)[1].toLowerCase()}`;
    $('#sheet .pdfready')?.insertAdjacentHTML('afterend', `<div class="notice small" id="rapConsBox"><b>${esc(t)}</b>${amm === 'inv' ? `<div class="row" style="margin-top:6px"><button type="button" class="btn sm" data-act="rapConsInviato" data-arg="${kind}" data-id="${esc(x.id)}">Segna come inviato al cliente</button></div>` : '<div class="small muted">Lo trovi nella pagina Consuntivi.</div>'}</div>`);
  }, 50);
}
/**
 * Mette un PDF (non modificabile) nell'area riservata dei rivenditori: «I tuoi documenti».
 * Se lo stesso documento era già stato pubblicato, viene sostituito.
 */
async function pubblicaPdf({ bytes, chiave, cartella, titolo, data, lavoro_id = null, kind = null, consuntivo = null }, rivIds) {
  const blob = new Blob([bytes], { type: 'application/pdf' });
  // più accessi della stessa azienda: una sola cartella (quella del primo accesso); tolgo le copie vecchie negli altri
  const G = rivIds.map(r => gruppoDi(r)).filter(Boolean);
  const vecchie = G.flatMap(g => g.membri.map(m => m.user_id).filter(u => u !== g.primo).map(u => `${chiave}-${u}`));
  rivIds = [...new Set(rivIds.map(r => gruppoDi(r)?.primo || r))];
  if (vecchie.length) store.tabella('documenti_cliente').delete().in('id', vecchie).then(() => {}, () => {});
  for (const rid of rivIds) {
    const path = await store.caricaFisso(`rivenditori/${rid}/${cartella}/${chiave}.pdf`, blob);
    const riga = { id: `${chiave}-${rid}`, titolare: path.split('/')[0], rivenditore: rid, titolo, path, lavoro_id, kind, data: data || TODAY, creato: new Date().toISOString() };
    // consuntivo: il rivenditore lo può accettare; se lo rimando corretto, la risposta di prima si azzera
    let { error } = await store.tabella('documenti_cliente').upsert(consuntivo ? { ...riga, consuntivo, esito: null, esito_quando: null, esito_nota: null } : riga);
    if (error && consuntivo && /consuntivo|esito|column|schema cache/i.test(error.message || '')) ({ error } = await store.tabella('documenti_cliente').upsert(riga));
    if (error) throw Object.assign(error, { userMsg: /relation|does not exist|schema cache/i.test(error.message || '') ? 'Per pubblicare i documenti lancia prima lo script area_rivenditore.sql' : 'Non sono riuscito a pubblicare il documento' });
    // lo stesso consuntivo messo prima con un altro nome: tolgo la copia vecchia, così ne resta uno solo
    if (consuntivo) try {
      const { data: doppi } = await store.tabella('documenti_cliente').select('id,path').eq('rivenditore', rid).eq('consuntivo', consuntivo);
      for (const d of (doppi || []).filter(d => d.id !== riga.id)) { await store.tabella('documenti_cliente').delete().eq('id', d.id); if (d.path !== path) store.removeFile(d.path).catch(() => {}); }
    } catch {}
  }
  if (RAPP.lista) RAPP.lista = null;
  if (consuntivo) consMandato(consuntivo);
}
async function pubblicaRapporto(kind, x, bytes, rivIds, r, comeCons = false) {
  try {
    const titolo = `Rapporto di cantiere · ${r.data ? fmtD(r.data, { day: 'numeric', month: 'short', year: 'numeric' }) : 'senza data'}${r.riferimento ? ' · Rif. ' + r.riferimento : r.cantiere ? ' · ' + r.cantiere : ''}`;
    await pubblicaPdf({ bytes, chiave: `rap-${x.id}`, cartella: 'rapporti', titolo, data: r.data, lavoro_id: x.id, kind, ...(comeCons ? { consuntivo: refCons([[kind, x]]) } : {}) }, rivIds);
    const cur = S[kind].find(y => y.id === x.id); if (cur) store.put(kind, x.id, { ...stripId(cur), rapportoPubblicato: TODAY });
    toast(rivIds.length === 1 ? 'Rapporto messo nell\'area del rivenditore' : `Rapporto messo nell'area di ${rivIds.length} rivenditori`);
  } catch (e) { console.warn(e); toast(e.userMsg || 'Pubblicazione non riuscita: controlla la rete e riprova'); }
}
/* ---------- PDF ---------- */
let pdfCorrente = null;
/** Crea il PDF di un preventivo o di un consuntivo: i byte, il nome del file e il documento completato con i dati del cliente. */
/** Cambiando il tipo di cliente nel preventivo, i termini seguono (privati / rivenditori), se non li hai scelti tu. */
function condDaTipo() {
  const t = $('#f_ctipo'), c = $('#f_condTipo'); if (!t || !c || c.dataset.touched || c.value === 'no') return;
  c.value = t.value === 'finale' ? 'priv' : 'riv';
}
/** Termini e condizioni per un preventivo: privati (cliente finale) o rivenditori e imprese. Scelta a mano o in automatico dalla rubrica. */
function tipoCondizioni(doc) {
  if (['riv', 'priv'].includes(doc.condTipo)) return doc.condTipo;
  const t = doc.cliente?.tipo || trovaCliente(doc.cliente?.nome)?.tipo || '';
  return t === 'finale' ? 'priv' : 'riv';
}
const condizioniPer = doc => { const az = AZ(); return tipoCondizioni(doc) === 'priv' && String(az.condizioniPrivati || '').trim() ? az.condizioniPrivati : az.condizioni; };
function creaPdfDoc(tipo, doc) {
  const cr = trovaCliente(doc.cliente?.nome);
  if (cr) doc = { ...doc, cliente: { indirizzo: cr.indirizzo, piva: cr.piva, email: cr.email, telefono: cr.telefono, ...Object.fromEntries(Object.entries(doc.cliente || {}).filter(([, v]) => v)) } };
  const bytes = creaDocumento({ tipo, doc, azienda: { ...AZ(), condizioni: condizioniPer(doc) }, listino: LIST(), immagini: IMG });
  const dIt = s => String(s || '').split('-').reverse().join('-');
  const base = tipo === 'preventivo' ? `Preventivo ${String(doc.numero || '').replace('/', '-')}`.trim() : 'Consuntivo';
  const nome = nomeDoc(base, doc.riferimento, doc.cliente?.nome) + '.pdf';
  return { bytes, nome, doc };
}
function apriPdf(tipo, doc, indietro) {
  let bytes, nome;
  try { ({ bytes, nome, doc } = creaPdfDoc(tipo, doc)); }
  catch (e) { console.warn(e); toast('Non sono riuscito a creare il PDF'); return; }
  const file = new File([bytes], nome, { type: 'application/pdf' });
  if (pdfCorrente?.url) URL.revokeObjectURL(pdfCorrente.url);
  const fctx = tipo === 'preventivo' && doc.id ? { tipo: 'preventivo', kind: 'preventivi', id: doc.id } : tipo === 'consuntivo' ? FIRMA_CTX : null; FIRMA_CTX = null;
  pdfCorrente = { file, url: URL.createObjectURL(file), indietro, doc, tipo, bytes, firma: fctx && { ...fctx, titolo: nome.replace(/\.pdf$/i, ''), cliente: doc.riferimento || doc.cliente?.nome || '' },
    pub: tipo === 'preventivo' && doc.id ? pubPrev(doc) : tipo === 'consuntivo' ? { ...pubGenerico(nome, { cliente: doc.cliente?.nome, clienteId: doc.clienteId || trovaCliente(doc.cliente?.nome)?.id }, 'consuntivi'), chiave: doc.consRef ? `cons-${hashTesto(doc.consRef)}` : `cons-${hashTesto([doc.cliente?.nome, doc.data, doc.dataFine].join('|'))}`, data: doc.dataFine || doc.data || TODAY, consuntivo: doc.consRef || null } : null };
  if (pdfCorrente.pub && GESTORE() && store.st.mode !== 'demo') setTimeout(() => boxPubblica(), 0);
  if (pdfCorrente.firma) setTimeout(() => boxLinkFirma(), 0);
  let share = false; try { share = !!(navigator.canShare && navigator.canShare({ files: [file] })); } catch {}
  openSheet(tipo === 'preventivo' ? 'Preventivo pronto' : 'Consuntivo pronto', `
    <div class="pdfready">${svg('doc')}<div><b>${esc(nome)}</b><div class="small muted">${num(bytes.length / 1024, 0)} KB${tipo === 'preventivo' && doc.condizioni ? ' · con termini, condizioni e firma' : ''}</div></div></div>
    <div class="stack">
      ${share ? `<button type="button" class="btn primary" data-act="pdfShare">Invia o salva (WhatsApp, Mail, File…)</button>` : ''}
      <a class="btn ${share ? '' : 'primary'}" href="${pdfCorrente.url}" target="_blank" rel="noopener">Apri il PDF</a>
      <button type="button" class="btn" data-act="pdfDown">Scarica sul dispositivo</button>
      ${tipo === 'preventivo' && (doc.stato || 'bozza') === 'bozza' ? `<button type="button" class="btn" data-act="prevInviato">Segna come inviato al cliente</button>` : ''}
    </div>
    ${tipo === 'preventivo' && (doc.stato || 'bozza') === 'bozza' ? '<div class="small muted">Quando il preventivo è segnato come inviato, se il cliente non risponde entro 7 giorni te lo ricordo.</div>' : ''}
    <div id="linkBox" class="stack"></div>
    <div id="pubBox" class="stack"></div>
  `, null, { extra: indietro ? '<button type="button" class="btn" data-act="pdfBack">‹ Torna indietro</button>' : '' });
}

/* ---------- listino e dati azienda ---------- */
const listinoRow = v => `<div class="lrow" data-id="${esc(v.id)}" data-magg="${esc(v.magg || '')}">
  <div class="lname"><input name="ln" value="${esc(v.nome)}" aria-label="Nome voce" placeholder="Nome voce"><input name="lv" value="${esc(v.variante || '')}" placeholder="Dettaglio (facoltativo)" aria-label="Dettaglio"></div>
  <label class="lprezzo"><span>€</span><input name="lp" type="number" step="any" inputmode="decimal" value="${v.prezzo ?? ''}" placeholder="da concordare" aria-label="Prezzo"></label>
  <select name="lu" aria-label="Tipo di prezzo">${UNITA_OPT.map(([k, l]) => `<option value="${k}" ${k === (v.unita || 'pz') ? 'selected' : ''}>${l}</option>`).join('')}</select>
  <button type="button" data-act="rmL" aria-label="Togli voce">×</button></div>`;
function sheetListino() {
  const L = LIST();
  const gruppi = [...new Set(L.voci.map(v => v.gruppo))];
  openSheet('Listino prezzi', `
    <div class="small muted">${AZ().ivaPredefinita === 'fo' ? 'Prezzi finali, senza IVA (forfettario)' : 'Prezzi IVA esclusa'}. Lascia vuoto il prezzo delle voci "da concordare". Le modifiche valgono per i nuovi preventivi e lavori: quelli già salvati non cambiano.</div>
    <div class="g2">${F('Anno del listino', inp('anno', L.anno, 'number'))}${F('Urgenza %', inp('urgenzaPct', L.urgenzaPct, 'number'))}</div>
    <div class="g2">${F('Blindati €/pz in più', inp('maggBlindato', L.maggBlindato, 'number'))}${F('Posa in luce €/pz in più', inp('maggLuce', L.maggLuce, 'number'))}</div>
    ${F('Trasferta € al km (pose e interventi)', inp('euroKmL', euroKm(), 'number'))}
    <div id="lgroups" class="stack">${gruppi.map(g => `<div class="fieldset lgroup" data-gruppo="${esc(g)}"><span class="fs-t">${esc(g)}</span>${L.voci.filter(v => v.gruppo === g).map(listinoRow).join('')}<button type="button" class="btn sm" data-act="addL">+ Voce in questa sezione</button></div>`).join('')}</div>
    ${S.listino ? '<button type="button" class="btn ghost small" data-act="resetListino">Ripristina il listino 2027 (PDF del 27 ottobre)</button>' : ''}
  `, async fd => {
    const voci = [...document.querySelectorAll('#lgroups .lrow')].map(el => {
      const q = n => el.querySelector(`[name="${n}"]`); const p = q('lp').value.trim();
      return { id: el.dataset.id, gruppo: el.closest('.lgroup').dataset.gruppo, nome: q('ln').value.trim(), variante: q('lv').value.trim(), prezzo: p === '' ? null : n2(p), unita: q('lu').value, magg: el.dataset.magg || '' };
    }).filter(v => v.nome);
    store.put('cfg', 'listino', { anno: n2(fd.get('anno')) || L.anno, urgenzaPct: n2(fd.get('urgenzaPct')), maggBlindato: n2(fd.get('maggBlindato')), maggLuce: n2(fd.get('maggLuce')), euroKm: n2(fd.get('euroKmL')), voci });
    toast('Listino salvato');
  });
}
function sheetAzienda() {
  const a = AZ();
  openSheet('Dati azienda', `
    ${F('Ragione sociale', inp('ragioneSociale', a.ragioneSociale, 'text', 'required'))}
    <div class="g2">${F('Partita IVA', inp('piva', a.piva))}${F('Telefono', inp('telefono', a.telefono, 'tel'))}</div>
    <div class="g2">${F('Email', inp('email', a.email, 'email'))}${F('Indirizzo (facoltativo)', inp('indirizzo', a.indirizzo))}</div>
    <div class="g2">${F('IVA predefinita', sel('ivaPredefinita', IVA.map(i => [i[0], i[1]]), String(a.ivaPredefinita)))}${F('Validità preventivi (giorni)', inp('validitaGiorni', a.validitaGiorni, 'number'))}</div>
    ${F('Nome dei PDF', sel('nomePdf', [['tipo', 'Documento - Riferimento (es. Consuntivo - Fam. Rossi)'], ['rif', 'Riferimento - Documento (es. Fam. Rossi - Consuntivo)']], a.nomePdf === 'rif' ? 'rif' : 'tipo'))}
    ${F('Nota a piè di pagina per i preventivi nuovi (facoltativa)', `<textarea id="f_notaPiedePrev" name="notaPiedePrev" rows="2" placeholder="Si mette da sola in ogni preventivo nuovo; nel preventivo la puoi cambiare">${esc(a.notaPiedePrev || '')}</textarea>`)}
    <div class="small muted">Termini e condizioni e avviso imprevisti si prendono dal listino che carichi nella pagina Listino.</div>`,
  async fd => {
    const d = {}; ['ragioneSociale', 'piva', 'telefono', 'email', 'indirizzo', 'ivaPredefinita', 'nomePdf'].forEach(k => d[k] = String(fd.get(k) || '').trim());
    d.notaImprevisti = a.notaImprevisti; d.condizioni = a.condizioni;   // vengono dal listino caricato
    d.validitaGiorni = n2(fd.get('validitaGiorni')) || 30;
    d.notaPiedePrev = String(fd.get('notaPiedePrev') || '').trim();
    // tengo tutto il resto (termini per i privati, ecc.): cambio solo i campi di questa scheda
    store.put('cfg', 'azienda', { ...(S.azienda || {}), ...d }); toast('Dati salvati');
  });
}

/* foto scontrino */
async function shrink(file, max = 1600) {
  try {
    const bmp = await createImageBitmap(file);
    const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    return await new Promise(r => c.toBlob(b => r(b || file), 'image/jpeg', .82));
  } catch { return file; }
}


/* cartelle */
function sheetCart(c) {
  const isNew = !c; c = c || {};
  openSheet(isNew ? 'Nuova cartella' : 'Cartella', `
    ${F('Nome', inp('nome', c.nome, 'text', 'required placeholder="Es. Preventivi 2026, Schede tecniche"'))}
    ${F('Link della cartella', inp('url', c.url, 'url', 'required placeholder="https://www.icloud.com/iclouddrive/…"'))}
    ${F('Nota (facoltativa)', inp('nota', c.nota, 'text', 'placeholder="Dove si trova sul Mac"'))}`,
  async fd => {
    const url = fd.get('url').trim();
    if (!isUrl(url)) throw Object.assign(new Error('url'), { userMsg: 'Il link deve iniziare con https://' });
    store.put('cartelle', isNew ? null : c.id, { nome: fd.get('nome').trim(), url, nota: fd.get('nota').trim() });
    toast('Cartella salvata');
  }, { del: isNew ? null : async () => { store.drop('cartelle', c.id); toast('Cartella tolta'); } });
}

/* furgone */
function sheetVan() {
  const f = S.furgone || {};
  openSheet('Dati del furgone', `
    <div class="g2">${F('Modello', inp('modello', f.modello, 'text', 'placeholder="Es. Fiat Ducato"'))}${F('Targa', inp('targa', f.targa))}</div>
    <div class="g2">${F('Km attuali', inp('km', f.km, 'number'))}${F('Compagnia assicurativa', inp('compagnia', f.compagnia))}</div>
    <div class="g2">${F('Scadenza assicurazione', inp('assicurazione', f.assicurazione, 'date'))}${F('Scadenza bollo', inp('bollo', f.bollo, 'date'))}</div>
    <div class="g2">${F('Prossima revisione', inp('revisione', f.revisione, 'date'))}${F('Prossimo tagliando', inp('tagliando', f.tagliando, 'date'))}</div>
    <div class="g2">${F('Prossimo tagliando a km', inp('tagliandoKm', f.tagliandoKm, 'number'))}${F('Tagliando ogni km', inp('intervalloKm', f.intervalloKm || 30000, 'number'))}</div>`,
  async fd => { const d = { ...f }; delete d.esempio; ['modello', 'targa', 'compagnia', 'assicurazione', 'bollo', 'revisione', 'tagliando'].forEach(k => d[k] = String(fd.get(k) || '').trim()); ['km', 'tagliandoKm', 'intervalloKm'].forEach(k => d[k] = n2(fd.get(k))); store.put('cfg', 'furgone', d); toast('Dati furgone salvati'); });
}
function sheetKm() {
  const f = S.furgone || {};
  openSheet('Aggiorna chilometri', F('Km attuali', inp('km', f.km, 'number', 'required')), async fd => { const km = n2(fd.get('km')); const letture = [...(f.letture || []).filter(x => x.data !== TODAY), { data: TODAY, km }].slice(-40); store.put('cfg', 'furgone', { ...f, km, letture }); toast('Km aggiornati'); });
}
function sheetRinnova(k) {
  const f = S.furgone || {}; const [, lab, yy] = SCAD.find(s => s[0] === k);
  const next = f[k] ? addYears(f[k], yy) : '';
  openSheet(lab, `
    ${F('Nuova scadenza', inp('scad', next, 'date', 'required'))}
    ${k === 'tagliando' ? F('Prossimo tagliando a km', inp('tkm', n2(f.km) ? n2(f.km) + 30000 : f.tagliandoKm, 'number')) : ''}
`,
  async fd => {
    const d = { ...f, [k]: fd.get('scad') }; if (k === 'tagliando' && fd.get('tkm')) d.tagliandoKm = n2(fd.get('tkm'));
    store.put('cfg', 'furgone', d);
    toast(`${lab} aggiornata`);
  });
}

/* avanzamento fatture */
/** Menu per correggere lo stato (se hai segnato per sbaglio). */
const selStato = (kind, id, k, gruppo = '') => `<select class="btn sm statosel" data-change="ammSet" data-kind="${kind}" data-id="${esc(id)}" data-gruppo="${esc(gruppo)}" aria-label="Cambia stato">${AMM.map(([v, l]) => `<option value="${v}" ${v === k ? 'selected' : ''}>${v === k ? 'Stato: ' : '↩ '}${l}</option>`).join('')}</select>`;
const tapLavCons = x => `data-act="consTap" data-arg="${x._k}" data-id="${esc(x.id)}" role="button" tabindex="0" aria-label="Apri la scheda del lavoro di ${esc(x.cliente || '')}"`;
const cardFatt = (x, k, imp) => `<div class="card tap" ${tapLavCons(x)}><div class="row between"><span class="t">${esc(x.cliente)}</span><span class="price">${eur(imp(x))}</span></div><div class="small muted">${fmtD(x._d)} · ${x._k === 'lavori' ? 'Posa' : 'Intervento'}${x._t ? ' · ' + esc(x._t) : ''}</div><div class="row">${selStato(x._k, x.id, k)}</div></div>`;
/** La risposta del rivenditore al consuntivo (accettato o variazione di prezzo chiesta). */
function esitoConsHtml(x) {
  const e = x?.esitoCons;
  if (!e?.esito && x?.ammDaPrev && x.preventivoId) {   // cantiere fatto da un preventivo accettato: il prezzo era già accettato lì
    const p = S.preventivi.find(q => q.id === x.preventivoId);
    return `<div class="small"><span class="chip ok">${p?.firmato?.path ? 'Preventivo accettato e firmato' : 'Preventivo accettato'}</span>${p?.numero ? ' · n. ' + esc(p.numero) : ''}</div>`;
  }
  if (!e?.esito) return '';
  if (e.esito === 'accettato') return `<div class="small"><span class="chip ok">${x.consFirmaRiv?.path ? 'Accettato e firmato' : 'Accettato'}</span> da ${esc(e.chi || 'rivenditore')}${e.quando ? ' · ' + esc(quandoMod(e.quando)) : ''}${e.nota ? ` · <span class="muted">${esc(corto(e.nota, 120))}</span>` : ''}</div>${firmaRivHtml(x.consFirmaRiv)}`;
  return `<div class="notice small"><b>Variazione di prezzo chiesta da ${esc(e.chi || 'rivenditore')}</b>${e.quando ? ' · ' + esc(quandoMod(e.quando)) : ''}${e.nota ? `<div class="prewrap">${esc(e.nota)}</div>` : ''}<div class="muted">Correggi il prezzo nel consuntivo, rifai il PDF e rimettilo nella sua cartella: gli torna il tasto «Accetto».</div></div>`;
}
/** Il cliente è un rivenditore con l'accesso all'app: preventivi e consuntivi li accetta solo lui, firmando. */
const serveFirmaRiv = x => { if (!x || store.st.mode === 'demo' || !GESTORE()) return false; try { return rivDiLavoro({ cliente: x.cliente?.nome ?? x.cliente, clienteId: x.clienteId, sede: x.sede }).length > 0; } catch { return false; } };
const firmaRivHtml = f => f?.path ? `<div class="small">${svg('check', 'i')} Firmato da <b>${esc(f.firmatario || f.chi || 'rivenditore')}</b>${f.quando ? ' · ' + esc(quandoMod(f.quando)) : ''} <button type="button" class="linkbtn" data-act="apriFirmatoTit" data-arg="${esc(f.path)}">Apri il PDF firmato</button></div>` : '';
/** A quali lavori si riferisce un consuntivo: «l:<id>|i:<id>». */
const refCons = L => L.map(([k, x]) => (k === 'lavori' ? 'l:' : 'i:') + x.id).join('|');
const lavoriDaRef = ref => String(ref || '').split('|').map(t => { const k = t[0] === 'l' ? 'lavori' : t[0] === 'i' ? 'interventi' : null; const x = k && S[k].find(y => y.id === t.slice(2)); return x ? [k, x] : null; }).filter(Boolean);
/** Consuntivo messo nella cartella del rivenditore: è inviato, aspetta la sua risposta (una variazione vecchia si chiude). */
function consMandato(ref) {
  for (const [k, x] of lavoriDaRef(ref)) {
    const a = x.amm || 'da_cons', d = { ...stripId(x) };
    if (['da_cons', 'inv'].includes(a)) d.amm = 'acc';
    if (d.esitoCons) delete d.esitoCons;
    if (d.amm !== a || x.esitoCons) store.put(k, x.id, d);
  }
}
/** I consuntivi messi nelle cartelle prima di questa versione: li collego ai loro lavori, così il rivenditore li può accettare. */
let consCollegati = false;
async function collegaConsVecchi() {
  if (consCollegati || !GESTORE() || store.st.mode === 'demo' || !navigator.onLine) return; consCollegati = true;
  try {
    const { data, error } = await store.tabella('documenti_cliente').select('id').like('path', '%/consuntivi/%').is('consuntivo', null).limit(200);
    if (error || !data?.length) return;
    const chiavi = new Map(), gruppi = new Set(), doppie = new Set();
    const metti = (c, ref) => { if (chiavi.has(c) && chiavi.get(c) !== ref) doppie.add(c); chiavi.set(c, ref); };
    for (const k of ['lavori', 'interventi']) for (const x of S[k]) {
      if (!['inv', 'acc', 'cons'].includes(x.amm)) continue;
      if (x.gruppoCons?.id) { if (gruppi.has(x.gruppoCons.id)) continue; gruppi.add(x.gruppoCons.id);
        const L = lavoriGruppo(x.gruppoCons.id).map(([kk, y]) => ({ kind: kk, x: y, d: kk === 'lavori' ? y.data : (y.dataProg || y.data) })).sort((a, b) => String(a.d).localeCompare(b.d));
        try { const d = docMulti(L, x.gruppoCons.iva || AZ().ivaPredefinita); metti(`cons-${hashTesto([d.cliente?.nome, d.data, d.dataFine].join('|'))}`, refCons(L.map(j => [j.kind, j.x]))); } catch {}
      } else { try { const d = docDaLavoro(x, k, AZ()); metti(`cons-${hashTesto([d.cliente?.nome, d.data, d.dataFine].join('|'))}`, refCons([[k, x]])); } catch {} }
    }
    // due lavori dello stesso cliente nello stesso giorno: non so quale sia, non collego (lo collega il prossimo «Metti nella cartella»)
    for (const c of doppie) chiavi.delete(c);
    for (const r of data) { const c = [...chiavi.keys()].find(c => r.id.startsWith(c + '-')); if (c) await store.tabella('documenti_cliente').update({ consuntivo: chiavi.get(c) }).eq('id', r.id); }
  } catch (e) { console.warn(e); }
}
/** Una sola fattura per il consuntivo di più giorni: i lavori avanzano insieme. */
function cardGruppoCons(gg, k) {
  const g = gg[0].gruppoCons, sconto = Math.round((n2(g.lordo) - n2(g.imponibile)) * 100) / 100;
  const ivaL = ivaOf(g.iva || '22');
  return `<div class="card gruppocons"><div class="row between"><span class="t">${esc(g.cliente || gg[0].cliente || '')}</span><span class="price">${eur(g.imponibile)}</span></div>
    <div class="small"><span class="chip in">Consuntivo unico</span> ${gg.length} ${gg.length === 1 ? 'lavoro' : 'lavori'} · ${g.dal === g.al ? fmtD(g.dal) : `dal ${fmtD(g.dal, { day: 'numeric', month: 'short' })} al ${fmtD(g.al, { day: 'numeric', month: 'short', year: 'numeric' })}`}</div>
    <div class="small muted">${Math.abs(sconto) > 0.009 ? `Prezzo pieno <s>${eur(g.lordo)}</s> · ${sconto > 0 ? 'sconto' : 'in più'} ${eur(Math.abs(sconto))} · ` : ''}${ivaL[2] > 0 ? `totale IVA compresa ${eur(g.totale)}` : esc(ivaL[1])}</div>
    ${k === 'acc' || k === 'cons' ? esitoConsHtml(gg.find(x => x.esitoCons) || gg[0]) : ''}
    <details class="small"><summary>Lavori compresi</summary>${gg.map(x => `<div>${fmtD(x._d, { day: 'numeric', month: 'short' })} · ${x._k === 'lavori' ? 'Posa' : 'Intervento'}${x._t ? ' · ' + esc(x._t) : ''} · ${eur(x.importoCons ?? x.importo)}</div>`).join('')}</details>
    <div class="row">${k === 'acc' && serveFirmaRiv(gg[0]) ? '<span class="small muted">Aspetta la firma del rivenditore</span>' : k !== 'pag' ? `<button class="btn sm" data-act="ammGruppo" data-arg="${esc(g.id)}" type="button">${PROSSIMO[k]}</button>` : ''}${selStato('', '', k, g.id)}<button class="btn sm ghost" data-act="sciogliGruppo" data-arg="${esc(g.id)}" type="button">Separa</button></div></div>`;
}
/** Stato del consuntivo unico: quello del lavoro più indietro. */
function statoGruppo(gid) { const L = lavoriGruppo(gid); return AMM[Math.min(...L.map(([, x]) => Math.max(0, AMM.findIndex(a => a[0] === (x.amm || 'da_cons')))))][0]; }
function lavoriGruppo(gid) { return [...S.lavori.map(x => ['lavori', x]), ...S.interventi.map(x => ['interventi', x])].filter(([, x]) => x.gruppoCons?.id === gid); }
function advance(kind, id) {
  const x = S[kind].find(r => r.id === id); if (!x) return;
  const i = AMM.findIndex(a => a[0] === (x.amm || 'da_cons'));
  const nx = AMM[Math.min(i + 1, AMM.length - 1)][0];
  store.put(kind, id, { ...stripId(x), amm: nx }); toast(ammOf(nx)[1]);
}

/* dati di esempio */
function seed() {
  const d = n => { const x = pd(TODAY); x.setDate(x.getDate() + n); return iso(x); };
  const ex = { esempio: true };
  const buys = [
    { data: d(-48), fornitore: 'Ferramenta Bianchi', importo: 159.6, righe: [{ nome: 'Schiuma poliuretanica', qta: 12, unita: 'bomboletta', prezzoUnit: 7.9 }, { nome: 'Silicone neutro bianco', qta: 12, unita: 'cartuccia', prezzoUnit: 5.4 }] },
    { data: d(-20), fornitore: 'Ferramenta Bianchi', importo: 110.7, righe: [{ nome: 'Schiuma poliuretanica', qta: 8, unita: 'bomboletta', prezzoUnit: 7.9 }, { nome: 'Nastro autoespandente', qta: 5, unita: 'rotolo', prezzoUnit: 9.5 }] },
    { data: d(-12), fornitore: 'Edilcolor', importo: 54, righe: [{ nome: 'Viti 6x80 telaio', qta: 300, unita: 'pz', prezzoUnit: .18 }] }];
  for (const b of buys) store.put('movimenti', null, { tipo: 'uscita', categoria: 'materiale', numero: '', descrizione: 'Materiale di consumo', ...b, ...ex });
  const lav = [
    { data: d(-15), cliente: 'Impresa Edil Nord', indirizzo: 'Via Nizza 120, Torino', installato: '6 finestre PVC 120×140 con controtelaio', righe: [{ voce: 'fin', descr: 'Finestra', qta: 6, unita: 'pz', prezzo: 80 }], pezzi: 6, ore: 9, importo: 720, materiali: [{ nome: 'Schiuma poliuretanica', qta: 3 }, { nome: 'Silicone neutro bianco', qta: 4 }, { nome: 'Viti 6x80 telaio', qta: 48 }], amm: 'fatt' },
    { data: d(-8), cliente: 'Famiglia Ferrero', indirizzo: 'Corso Francia 45, Collegno', installato: '2 portefinestre alluminio + 2 persiane', righe: [{ voce: 'pf', descr: 'Portafinestra', qta: 2, unita: 'pz', prezzo: 90 }, { voce: 'ptf', descr: 'Persiana telaio finestra', qta: 2, unita: 'pz', prezzo: 40 }], pezzi: 4, ore: 7.5, importo: 560, materiali: [{ nome: 'Schiuma poliuretanica', qta: 2 }, { nome: 'Nastro autoespandente', qta: 2 }, { nome: 'Viti 6x80 telaio', qta: 24 }], amm: 'cons' },
    { data: d(-2), cliente: 'Serramenti Alpi srl', indirizzo: 'Via Roma 8, Rivoli', installato: 'Sostituzione 5 finestre legno-alluminio', righe: [{ voce: 'fin', descr: 'Finestra', qta: 5, unita: 'pz', prezzo: 80 }], pezzi: 5, ore: 8, importo: 650, materiali: [{ nome: 'Schiuma poliuretanica', qta: 3 }, { nome: 'Silicone neutro bianco', qta: 3 }, { nome: 'Cunei di spessoramento', qta: 1 }], amm: 'da_cons' },
    { data: d(3), cliente: 'Impresa Edil Nord', indirizzo: 'Via Nizza 120, Torino', installato: 'Secondo lotto: 8 finestre PVC', righe: [{ voce: 'fin', descr: 'Finestra', qta: 8, unita: 'pz', prezzo: 80 }], pezzi: 8, ore: 0, importo: 960, materiali: [], amm: 'da_cons' }];
  for (const l of lav) { store.put('lavori', null, { note: '', allegati: [], ...l, ...ex }); }
  const ints = [
    { cliente: 'Sig.ra Martini', telefono: '', indirizzo: 'Via Cibrario 12, Torino', descrizione: 'Anta ribalta non chiude, da regolare', urgenza: 'critica', stato: 'aperto', data: d(-1), dataProg: '', costo: 80, ore: 0, materiali: [], amm: 'da_cons' },
    { cliente: 'Condominio Aurora', telefono: '', indirizzo: 'Corso Vittorio 30, Torino', descrizione: 'Infiltrazione sotto davanzale, rifare sigillatura', urgenza: 'alta', stato: 'programmato', data: d(-4), dataProg: d(2), costo: 150, ore: 0, materiali: [], amm: 'da_cons' },
    { cliente: 'Famiglia Ferrero', telefono: '', indirizzo: 'Corso Francia 45, Collegno', descrizione: 'Sostituita guarnizione portafinestra', urgenza: 'normale', stato: 'completato', data: d(-10), dataProg: d(-6), costo: 60, ore: 1, materiali: [{ nome: 'Silicone neutro bianco', qta: 1 }], amm: 'pag' }];
  for (const i of ints) store.put('interventi', null, { ...i, ...ex });
  if (!S.furgone || !S.furgone.targa) store.put('cfg', 'furgone', { modello: 'Fiat Ducato (esempio)', targa: 'AB123CD', km: 148200, tagliandoKm: 150000, compagnia: '', assicurazione: d(18), bollo: d(64), revisione: d(210), tagliando: d(95), esempio: true });
  toast('Esempi caricati');
}
function unseed() {
  for (const c of ['lavori', 'interventi', 'movimenti', 'magazzino']) for (const x of S[c].filter(r => r.esempio)) store.drop(c, x.id);
  if (S.furgone?.esempio) store.drop('cfg', 'furgone');
  toast('Esempi rimossi');
}

/* ---------- eventi ---------- */
let toastT;
function toast(t) { if (zitto) return; const el = $('#toast'); el.textContent = t; el.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => el.hidden = true, 2800); }
document.addEventListener('click', async e => {
  // selezione degli interventi: il tocco sulla scheda spunta la casella invece di aprirla
  if (UI.intSel && UI.tab === 'int' && e.target.closest('.selcard')) {
    if (!e.target.classList.contains('intChk')) { e.preventDefault(); const c = e.target.closest('.selcard').querySelector('.intChk'); if (!c.disabled) { c.checked = !c.checked; c.dispatchEvent(new Event('change', { bubbles: true })); } }
    return;
  }
  const b = e.target.closest('[data-act]'); if (!b) return;
  if (b.tagName === 'A') return;
  const a = b.dataset.act, arg = b.dataset.arg, id = b.dataset.id;
  if (b.closest('#drawer') && a !== 'menu') chiudiMenu();
  if (e.target.closest('.card a')) return;
  const go = () => { render(); window.scrollTo({ top: 0 }); };
  switch (a) {
    case 'tab': if (arg === 'cli' && UI.tab === 'cli') UI.cliApri = null; UI.tab = arg; try { history.replaceState(null, '', '#' + arg); } catch {} go(); break;
    case 'fatt': UI.tab = 'cons'; go(); break;
    case 'month': UI.month = shiftMonth(UI.month, +arg); UI.day = UI.month === TODAY.slice(0, 7) ? TODAY : UI.month + '-01'; render(); break;
    case 'day':
      if (UI.sel && UI.tab === 'cal') { UI.sel.has(arg) ? UI.sel.delete(arg) : UI.sel.add(arg); UI.day = arg; render(); break; }
      UI.day = arg; UI.month = arg.slice(0, 7);
      if (UI.tab === 'cal' && b.closest('#main .cal')) { render(); apriGiorno(arg); } else { UI.tab = 'cal'; render(); apriGiorno(arg); }
      break;
    case 'selMode': UI.sel = new Set(); render(); toast('Tocca i giorni da mettere nel consuntivo'); break;
    case 'selAnnulla': UI.sel = null; render(); break;
    case 'selCons': sheetConsMulti(); break;
    case 'consMultiPdf': { const sc = jobsScelti(); if (!sc.length) { toast('Scegli almeno un lavoro'); break; } cmCtx.adj = leggiAgg(); cmCtx.firma = $('#f_consFirma')?.value || ''; apriPdf('consuntivo', { ...conAggiustamenti(docMulti(sc, $('#f_iva')?.value || AZ().ivaPredefinita), cmCtx.adj), firma: cmCtx.firma, firmaData: cmCtx.firma ? TODAY : '', consRef: refCons(sc.map(j => [j.kind, j.x])) }, () => sheetConsMulti(cmCtx.adj, cmCtx.jobs)); break; }
    case 'consUnico': {
      // tutti i lavori di quel cliente ancora da consuntivare o da inviare (non già in un consuntivo unico)
      const jobs = [...S.lavori.filter(x => !x.forse).map(x => ({ x, kind: 'lavori', d: x.data })), ...S.interventi.filter(i => i.stato === 'completato').map(x => ({ x, kind: 'interventi', d: x.dataProg || x.data }))]
        .filter(j => (j.x.cliente || '') === arg && ['da_cons', 'inv'].includes(j.x.amm || 'da_cons') && !j.x.gruppoCons?.id && j.d && j.d <= TODAY)
        .sort((a, b) => a.d.localeCompare(b.d));
      if (jobs.length) sheetConsMulti({}, jobs); else toast('Non ci sono lavori da mettere insieme');
      break;
    }
    case 'intF': UI.intFilter = arg; render(); break;
    case 'prevCollTutti': filtraPrevColl(true); break;
    case 'mostraAltriLav': { const a = $('#altriLav'); if (a) a.hidden = false; b.remove(); break; }
    case 'prevCollSolo': { const bx = $('#prevCollBox'); if (bx) delete bx.dataset.tutti; filtraPrevColl(); break; }
    case 'rapporto': {
      // prima salvo quello che hai appena scritto, poi preparo il rapporto
      const form = $('#sheetForm');
      if (form && !form.reportValidity()) break;
      if (form) $('#saveBtn')?.click();
      setTimeout(() => sheetRapporto(arg, id), 450);
      break;
    }
    case 'rigaNota': { const w = b.closest('.riga')?.querySelector('.riga-nota'); if (w) { w.hidden = false; w.querySelector('textarea').focus(); } b.remove(); break; }
    case 'sospAdd': { const box = $('#sospRows'); box.insertAdjacentHTML('beforeend', rigaSospeso()); box.lastElementChild.querySelector('.sospT').focus(); break; }
    case 'sospDel': b.closest('.sosprow')?.remove(); break;
    case 'intDaSospesi': {
      const src = S[arg]?.find(x => x.id === id); if (!src) break;
      const ap = sospesiAperti(src);
      sheetInt(null, '', { cliente: src.cliente || '', clienteId: src.clienteId, telefono: src.telefono || '', indirizzo: src.indirizzo || '', riferimento: rifDi(src),
        cantiereId: arg === 'lavori' ? src.id : (src.cantiereId || ''), descrizione: `Da completare${arg === 'lavori' ? ` (posa del ${fmtD(src.data, { day: 'numeric', month: 'short' })})` : ''}:\n${ap.map(r => '- ' + r.t).join('\n')}`,
        daSospesiDi: { kind: arg, id: src.id, voci: ap.map(r => r.t) } });
      break;
    }
    case 'docNuovo': sheetDocRiv(null); break;
    case 'rappAgg': RAPP.lista = null; render(); break;
    case 'pdfPubblica': {
      const pub = pdfCorrente?.pub; if (!pub) break;
      b.disabled = true;
      try { await pubblicaPdf({ ...pub, bytes: pdfCorrente.bytes }, [id]); b.textContent = '✓ Messo nella sua cartella'; toast('Documento messo nella cartella del rivenditore'); }
      catch (e) { b.disabled = false; toast(e.userMsg || 'Pubblicazione non riuscita: controlla la rete e riprova'); }
      break;
    }
    case 'modVai': UI.modT = arg || null; UI.modC = null; render(); window.scrollTo({ top: 0 }); break;
    case 'modCli': UI.modC = arg; render(); window.scrollTo({ top: 0 }); break;
    case 'modEsporta': {
      const L = [...S.moduli].sort((a, b) => String(b.data).localeCompare(String(a.data))).filter(m => (!UI.modT || cartModulo(m) === UI.modT) && (!UI.modC || cliModulo(m).k === UI.modC));
      if (L.length > 1 && !b.classList.contains('armed')) { b.classList.add('armed'); b.textContent = `Tocca di nuovo: metto ${L.length} moduli nelle cartelle`; break; }
      b.disabled = true; await esportaModuli(L); b.disabled = false; b.classList.remove('armed'); render(); break;
    }
    case 'rappVai': UI.rappG = arg || null; UI.rappT = null; render(); window.scrollTo({ top: 0 }); break;
    case 'rappTipo': UI.rappT = arg; render(); window.scrollTo({ top: 0 }); break;
    case 'rappApri': { const d = (RAPP.lista || []).find(x => x.id === id); if (!d) break; const firmato = d.firma_path && arg !== 'originale'; apriPdfRiv({ id: 'tit' }, { path: firmato ? d.firma_path : d.path, titolo: (d.titolo || 'Documento') + (firmato ? ' · firmato' : ''), azioni: false }); break; }
    case 'rappTogli': {
      const d = (RAPP.lista || []).find(x => x.id === id); if (!d) break;
      if (!confirm('Togliere questo documento dall\'area del rivenditore?')) break;
      const { error } = await store.tabella('documenti_cliente').delete().eq('id', d.id);
      if (error) { toast('Non sono riuscito a toglierlo'); break; }
      store.removeFile(d.path).catch(() => {}); RAPP.lista = RAPP.lista.filter(x => x.id !== d.id); toast('Documento tolto dall\'area del rivenditore'); render(); break;
    }
    case 'docModifica': sheetDocRiv(DOC_LISTA().find(d => d.id === id)); break;
    case 'docApri': { const x = DOC_LISTA().find(d => d.id === id); if (x) scaricaFile(x.path, x.nomeFile); break; }
    case 'togliData': { const dp = $('#f_dataProg'); if (dp) dp.value = ''; const st = $('#f_stato'); if (st && ['programmato', 'in_corso'].includes(st.value)) st.value = 'aperto'; $('#togliDataRow').hidden = true; toast('Data tolta: salva e lo trovi in «Da programmare»'); break; }
    case 'intSelOn': UI.intSel = new Set(); render(); break;
    case 'intSelZona': UI.intSel = new Set(String(arg || '').split(',').filter(Boolean)); render(); toast('Scegli il giorno in alto e tocca «Fissa la data»'); requestAnimationFrame(() => $('#intSelData')?.focus()); break;
    case 'intSelEsci': UI.intSel = null; render(); break;
    case 'intSelFissa': case 'intSelLista': {
      const sel = UI.intSel; if (!sel?.size) break;
      const data = $('#intSelData')?.value || '';
      if (a === 'intSelFissa' && !data) { toast('Scegli prima la data'); $('#intSelData')?.focus(); break; }
      let n = 0;
      for (const id of sel) {
        const x = S.interventi.find(r => r.id === id); if (!x || !['aperto', 'programmato', 'in_corso'].includes(x.stato || 'aperto')) continue;
        if (a === 'intSelLista' && !x.dataProg) continue;
        const d = a === 'intSelFissa' ? { dataProg: data, stato: x.stato === 'in_corso' ? 'in_corso' : 'programmato' } : { dataProg: '', stato: 'aperto' };
        store.put('interventi', id, { ...stripId(x), ...d });
        if (a === 'intSelFissa') spostaPrenotazioniDi(id, data, data);
        n++;
      }
      UI.intSel = null;
      toast(a === 'intSelFissa' ? `${n} ${n === 1 ? 'intervento fissato' : 'interventi fissati'} il ${fmtD(data, { day: 'numeric', month: 'long' })}` : `${n} ${n === 1 ? 'intervento spostato' : 'interventi spostati'} in «Da programmare»`);
      render(); break;
    }
    case 'intFissa': {
      const x = S.interventi.find(r => r.id === id); if (!x) break;
      openSheet('Fissa la data', `<div class="small">${esc(x.cliente || '')}${x.descrizione ? ' · ' + esc(x.descrizione) : ''}</div>${F('Data intervento', inp('fdata', UI.day > TODAY ? UI.day : TODAY, 'date', 'required'))}${campoOrario(x, 'int')}`, async fd => {
        const d = { ...stripId(x), dataProg: fd.get('fdata'), stato: x.stato === 'in_corso' ? 'in_corso' : 'programmato', ...leggiOrario(fd) };
        store.put('interventi', x.id, d); spostaPrenotazioniDi(x.id, d.dataProg, d.dataProg);
        const sov = sovrapposti('interventi', x.id, [d.dataProg], d);
        toast(sov ? `Fissato. Attenzione: si sovrappone a ${sov}` : `Fissato il ${fmtD(d.dataProg, { weekday: 'long', day: 'numeric', month: 'long' })}`);
      }, { saveLabel: 'Fissa' });
      break;
    }
    case 'intRiprog': {
      const x = S.interventi.find(r => r.id === id); if (!x || !x.dataProg) break;
      const prima = x.dataProg;
      openSheet('Riprogramma l\'intervento', `<div class="small">${esc(x.cliente || '')}${x.descrizione ? ' · ' + esc(x.descrizione) : ''}</div>
        <div class="small muted">Il passaggio del <b>${fmtD(prima, { weekday: 'long', day: 'numeric', month: 'long' })}</b> resta segnato in calendario come «lavoro non finito».</div>
        ${F('Cosa resta da fare (facoltativo)', `<textarea name="rnota" id="f_rnota" rows="2" placeholder="Es. manca la guarnizione, da ordinare"></textarea>`)}
        <div class="fs-t">Quando ci torni?</div>
        <div class="seg riprogseg" role="group" aria-label="Quando ci torni"><button type="button" data-act="riprogModo" data-arg="data" aria-pressed="true">So già la data</button><button type="button" data-act="riprogModo" data-arg="senza" aria-pressed="false">Da programmare</button></div>
        <input type="hidden" name="rmodo" id="f_rmodo" value="data">
        <div id="rDataBox"><div class="g2">${F('Nuova data', inp('rdata', piuGiorni(prima > TODAY ? prima : TODAY, 1), 'date'))}</div>${campoOrario(x, 'int')}</div>
        <div id="rSenzaBox" class="small muted" hidden>L'intervento torna tra quelli <b>da programmare</b> (per esempio se aspetti il materiale). Quando sai la data lo programmi come gli altri.</div>`, async fd => {
        const senza = fd.get('rmodo') === 'senza', nd = senza ? '' : fd.get('rdata');
        if (!senza && (!nd || nd <= prima)) throw Object.assign(new Error('data'), { userMsg: 'Scegli una data dopo il ' + fmtD(prima, { day: 'numeric', month: 'short' }) });
        const nota = String(fd.get('rnota') || '').trim();
        const o = orarioDi(x);
        const visite = [...visiteDi(x).filter(v => v.data !== prima), { data: prima, ...(o ? { ora: o.join('-') } : {}), ...(nota ? { nota } : {}) }].sort((a, b) => a.data.localeCompare(b.data));
        const d = { ...stripId(x), visite, dataProg: nd, stato: senza ? 'aperto' : 'programmato', ...(senza ? {} : leggiOrario(fd)) };
        if (nota) d.sospesi = [...(x.sospesi || []), { t: nota, fatto: false }];
        store.put('interventi', x.id, d); if (nd) spostaPrenotazioniDi(x.id, nd, nd);
        const sov = nd && sovrapposti('interventi', x.id, [nd], d);
        toast(senza ? 'Segnato: resta tra quelli da programmare' : sov ? `Riprogrammato. Attenzione: si sovrappone a ${sov}` : `Riprogrammato al ${fmtD(nd, { weekday: 'long', day: 'numeric', month: 'long' })}`);
      }, { saveLabel: 'Riprogramma' });
      break;
    }
    case 'riprogModo': { const senza = arg === 'senza'; document.querySelectorAll('[data-act="riprogModo"]').forEach(x => x.setAttribute('aria-pressed', String(x.dataset.arg === arg))); $('#f_rmodo').value = arg; $('#rDataBox').hidden = senza; $('#rSenzaBox').hidden = !senza; const sb = $('#saveBtn'); if (sb) { sb.textContent = senza ? 'Metti da programmare' : 'Riprogramma'; sb.dataset.l = sb.textContent; } break; }
    case 'backupScarica': scaricaFile(arg, arg.split('/').pop()); break;
    case 'backupRipristina': ripristinaDaArchivio(arg); break;
    case 'backupOra': {
      // copia locale di tutto quello che l'app ha in memoria (gli stessi dati del database)
      const dati = { app: 'Diario di Posa', versione: 1, creato: new Date().toISOString(), copiaDa: 'app', titolare: store.owner() || '', dati: JSON.parse(JSON.stringify(S)), accessi: GESTORE() ? { membri: ACC.membri, prenotazioni: ACC.pren, richieste_preventivo: ACC_PREV.L } : null };
      const blob = new Blob([JSON.stringify(dati)], { type: 'application/json' });
      const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: `Diario di Posa - backup ${TODAY}.json` });
      document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
      toast('Copia scaricata: tienila sul computer o in iCloud'); break;
    }
    case 'seg': UI.seg = arg; render(); break;
    case 'authView': UI.authView = arg; UI.authErr = ''; UI.authMsg = ''; render(); break;
    case 'newLav': sheetLav(null); break;
    case 'editLav': sheetLav(S.lavori.find(x => x.id === id)); break;
    case 'newInt': sheetInt(null, arg); break;
    case 'editInt': sheetInt(S.interventi.find(x => x.id === id)); break;
    case 'newCart': sheetCart(null); break;
    case 'editCart': sheetCart(S.cartelle.find(x => x.id === id)); break;
    case 'editVan': sheetVan(); break;
    case 'km': sheetKm(); break;
    case 'rinnova': sheetRinnova(arg); break;
    case 'cons': sheetCons(arg, id); break;
    case 'amm': advance(arg, id); render(); break;
    case 'rapConsInviato': { const x = S[arg]?.find(r => r.id === id); if (!x) break; if ((x.amm || 'da_cons') === 'inv') store.put(arg, id, { ...stripId(x), amm: 'acc' }); const b = $('#rapConsBox'); if (b) b.innerHTML = '<b>Consuntivo inviato: ora è da accettare</b><div class="small muted">Lo trovi nella pagina Consuntivi.</div>'; toast('Da accettare'); break; }
    case 'rapCons': sheetRapporto(arg, id); break;
    case 'trasforma': sheetTrasforma(arg, id); break;
    case 'mostraAltri': (UI.mostra ||= {})[arg] = quanti(arg) + PASSO; render(); break;
    case 'chiusoPdf': {
      // il documento di un cantiere chiuso: rifaccio il PDF dai dati salvati e lo mostro, senza aprire la scheda
      try {
        let bytes, titolo;
        if (arg === 'prev') { const pv = S.preventivi.find(y => y.id === id); if (!pv) break; ({ bytes } = creaPdfDoc('preventivo', pv)); titolo = `Preventivo ${pv.numero || ''}`.trim(); }
        else if (arg === 'mod') {
          const m = S.moduli.find(y => y.id === id); if (!m) break; const uff = m.ufficiale && ufficiale(m.modelloId);
          bytes = uff ? creaModuloUfficiale({ mod: m, modello: uff, sfondo: await sfondoModulo(uff.id) }) : creaModulo({ mod: { ...m, clienteDati: trovaCliente(m.cliente) || {} }, azienda: AZ(), immagini: IMG });
          titolo = m.titolo || 'Modulo';
        } else {
          const kind = arg.split(':')[1], x = S[kind]?.find(y => y.id === id); if (!x) break; let doc;
          if (x.gruppoCons?.id) {
            const L = lavoriGruppo(x.gruppoCons.id).map(([kk, y]) => ({ kind: kk, x: y, d: kk === 'lavori' ? y.data : (y.dataProg || y.data) })).sort((a2, b2) => String(a2.d).localeCompare(b2.d));
            doc = conAggiustamenti(docMulti(L, x.gruppoCons.iva || x.iva || AZ().ivaPredefinita), x.gruppoCons.agg || {});
          } else { doc = docDaLavoro(x, kind, AZ()); doc.firma = x.consFirma || ''; doc.firmaData = x.consFirmaData || ''; doc.iva = x.iva || doc.iva; doc = conAggiustamenti(doc, x.consAgg || {}); }
          ({ bytes } = creaPdfDoc('consuntivo', doc)); titolo = nomeDoc('Consuntivo', rifDi(x), x.cliente);
        }
        apriPdfRiv({ id: 'tit' }, { titolo, azioni: false, bytes });
      } catch (err) { console.warn(err); toast('Non sono riuscito a creare il PDF'); }
      break;
    }
    case 'titDividi': case 'titTogliG': {
      const l = S.lavori.find(x => x.id === id); if (!l) break;
      if (!b.classList.contains('armed')) { b.classList.add('armed'); b.textContent = 'Tocca di nuovo'; break; }
      const g = arg, o = l.orariGiorni?.[g];
      togliGiornoLocale(l, g);
      if (a === 'titDividi') {
        const pick = ['cliente', 'clienteId', 'sede', 'indirizzo', 'forse'];
        const nuovo = { ...Object.fromEntries(pick.filter(k => l[k] !== undefined).map(k => [k, l[k]])), data: g, dataFine: '', soloFeriali: true, calcolo: 'pezzo', righe: [], divisoDa: l.id, riferimento: '',
          ...(o?.inizio ? { oraInizio: o.inizio } : l.oraInizio ? { oraInizio: l.oraInizio } : {}), ...(o?.fine ? { oraFine: o.fine } : l.oraFine ? { oraFine: l.oraFine } : {}) };
        const nid = store.put('lavori', null, nuovo);
        toast(`${dIt(g)} staccato: scrivi il nuovo cantiere`);
        const x = S.lavori.find(r => r.id === nid); if (x) sheetLav(x); else closeSheet();
      } else { toast(`${dIt(g)} tolto dalla posa`); const x = S.lavori.find(r => r.id === id); x ? sheetLav(x) : closeSheet(); }
      render(); break;
    }
    case 'schedaCompleta': { const x = S[arg]?.find(r => r.id === id); if (!x) break; UI.schedaCompleta = id; arg === 'lavori' ? sheetLav(x) : sheetInt(x); break; }
    case 'chiusoFoto': { const x = S[arg]?.find(r => r.id === id); if (!x) break; const L = (x.allegati || []).filter(f => f?.path && eImmagine(f)); apriFoto(L.map(f => ({ path: f.path, nome: f.nome })), +b.dataset.n || 0); break; }
    case 'chiusoFile': { const x = S[arg]?.find(r => r.id === id); const f = x && (x.allegati || []).filter(f => f?.path && !eImmagine(f))[+b.dataset.n || 0]; if (!f) break; /\.pdf$/i.test(f.nome || f.path) ? apriPdfRiv({ id: 'tit' }, { path: f.path, titolo: f.nome || 'Documento', azioni: false }) : guardaFile(f.path, f.nome); break; }
    case 'apriFirmatoTit': if (arg) apriPdfRiv({ id: 'tit' }, { path: arg, titolo: 'Documento firmato', azioni: false }); break;
    case 'newForse': sheetForse(arg || UI.day || TODAY); break;
    case 'confermaData': { const x = S[arg]?.find(r => r.id === id); if (!x) break; const d = { ...stripId(x) }; delete d.forse; delete d.dataForse; store.put(arg, id, d); toast('Data confermata'); render(); break; }
    case 'poseF': UI.poseFilter = arg; render(); break;
    case 'posaDaPrev': { const p = S.preventivi.find(x => x.id === id); if (!p) break; sheetLav(null, { ...datiDaPrev(p), data: p.dataPren || '', dataFine: p.dataFinePren || '', ...(p.prenotazioneId ? { prenotazioneId: p.prenotazioneId } : {}), calcolo: 'pezzo', importo: totPrev(p).imponibile, note: [p.oggetto, p.note].filter(Boolean).join(' – ') }); break; }
    case 'lavRimanda': {   // posa saltata: torna senza data in «Pose › Da programmare», con tutto quello che c'era dentro
      if (!b.classList.contains('armed')) { b.classList.add('armed'); b.textContent = 'Tocca di nuovo: togli la data'; break; }
      const x = S.lavori.find(y => y.id === id); if (!x) break;
      const d = { ...stripId(x), data: '', dataFine: '', giorniFatti: [], daProgrammare: true, rimandata: { quando: TODAY, era: x.data, eraFine: x.dataFine || '' } };
      if (x.ammDaPrev) { delete d.ammDaPrev; d.amm = 'da_cons'; }
      store.put('lavori', id, d); closeSheet(); UI.tab = 'pose'; UI.poseFilter = 'daprog'; toast('Posa rimessa in «Da programmare»'); render(); break; }
    case 'posaNonServe': {
      if (!b.classList.contains('armed')) { b.classList.add('armed'); b.textContent = 'Tocca di nuovo: non programmarla'; break; }
      const p = S.preventivi.find(x => x.id === id); if (p) store.put('preventivi', id, { ...stripId(p), nonProgrammare: true }); toast('Tolta da «Da programmare»'); render(); break;
    }
    case 'oggiVai': { const el = $('#o-' + CSS.escape(id)); if (el) { el.open = true; const y = el.getBoundingClientRect().top + window.scrollY - altezzaTesta(); window.scrollTo({ top: Math.max(0, y), behavior: 'smooth' }); } break; }
    case 'diarioAdd': {
      const t = String($('#diarioTesto')?.value || '').trim(), g = $('#diarioData')?.value || TODAY;
      if (!t) { toast('Scrivi cosa hai fatto'); $('#diarioTesto')?.focus(); break; }
      const cur = S[arg]?.find(r => r.id === id); if (!cur) break;
      store.put(arg, id, { ...stripId(cur), diario: [...(cur.diario || []), { id: Date.now().toString(36), data: g, testo: t.slice(0, 4000) }] });
      ridisegnaDiario(arg, id); toast('Aggiunto al diario'); break;
    }
    case 'diarioTogli': {
      if (!b.classList.contains('armed')) { b.classList.add('armed'); b.textContent = 'Elimina?'; break; }
      const cur = S[arg]?.find(r => r.id === id); if (!cur) break;
      store.put(arg, id, { ...stripId(cur), diario: (cur.diario || []).filter(e => e.id !== b.dataset.e) });
      ridisegnaDiario(arg, id); break;
    }
    case 'listApri': { const box = $('#listPick'); if (!box) break; const apri = box.hidden; box.hidden = !apri; $('[data-act="listApri"][aria-expanded]')?.setAttribute('aria-expanded', String(apri)); if (apri) { UI.listQ = ''; listPickHtml(); box.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } break; }
    case 'listG': UI.listG = +arg; UI.listQ = ''; listPickHtml(); $('#listPick')?.scrollIntoView({ block: 'start', behavior: 'smooth' }); break;
    case 'listSu': UI.listG = null; UI.listQ = ''; listPickHtml(); break;
    case 'listVoce': { aggiungiVoce(arg); const v = LIST().voci.find(x => x.id === arg); toast(`Aggiunta: ${v?.nome || 'voce'}`); listPickHtml(); break; }
    case 'consTap': { if (e.target.closest('select, option, input, a')) break; const x = S[arg]?.find(r => r.id === id); if (!x) break; if (arg === 'lavori') sheetLav(x); else sheetInt(x); break; }
    case 'dayFiltro': UI.dayFiltro = arg; try { localStorage.setItem('ddp:dayFiltro', arg); } catch {} render(); break;
    case 'posaFatta': case 'posaRiapri': { const l = S.lavori.find(x => x.id === id); if (!l) break; const g = new Set(l.giorniFatti || []); if (a === 'posaFatta') g.add(UI.day); else g.delete(UI.day); store.put('lavori', id, { ...stripId(l), giorniFatti: [...g].sort() }); toast(a === 'posaFatta' ? (UI.dayFiltro === 'dafare' ? 'Posa fatta: la trovi in «Tutto»' : 'Posa segnata come fatta') : 'Posa riaperta'); break; }
    case 'intFatto': case 'intRiapri': { const i = S.interventi.find(x => x.id === id); if (!i) break; store.put('interventi', id, { ...stripId(i), stato: a === 'intFatto' ? 'completato' : (i.dataProg ? 'programmato' : 'aperto') }); toast(a === 'intFatto' ? (UI.tab === 'cal' && UI.dayFiltro === 'dafare' ? 'Intervento completato: lo trovi in «Tutto»' : 'Intervento completato') : 'Intervento riaperto'); break; }
    case 'ammGruppo': { const L = lavoriGruppo(arg); if (!L.length) break; const i = AMM.findIndex(a => a[0] === statoGruppo(arg)); const nx = AMM[Math.min(i + 1, AMM.length - 1)][0]; for (const [k, x] of L) store.put(k, x.id, { ...stripId(x), amm: nx }); toast(`${ammOf(nx)[1]}: ${L.length} lavori`); render(); break; }
    case 'sciogliGruppo': { if (!b.classList.contains('armed')) { b.classList.add('armed'); b.textContent = 'Tocca di nuovo per separare'; break; } for (const [k, x] of lavoriGruppo(arg)) { const d = stripId(x); delete d.gruppoCons; delete d.importoCons; store.put(k, x.id, d); } toast('Lavori separati: tornano ai prezzi pieni'); render(); break; }
    case 'close': closeSheet(); break;
    case 'usaStimaMat': {
      const st = $('#stimaMat')?._stima || [], box = $('#matrows'); if (!box) break;
      const gia = new Set([...box.querySelectorAll('[name="mn"]')].map(i => normNome(i.value)).filter(Boolean));
      box.querySelectorAll('.matrow').forEach(r => { if (!r.querySelector('[name="mn"]').value.trim()) r.remove(); });
      const nuovi = st.filter(m => !gia.has(normNome(m.nome)));
      box.insertAdjacentHTML('beforeend', nuovi.map(m => matRow({ nome: m.nome, qta: Math.ceil(m.q - 0.05) || 1 })).join(''));
      toast(nuovi.length ? 'Stima inserita: correggi le quantità con quelle vere a fine lavoro' : 'Il materiale stimato è già nella lista');
      break;
    }
    case 'prezziMat': sheetPrezziMat(); break;
    case 'cantFoto': { const foto = fileCantPrec.filter(eImmagine); apriFoto(foto.map(f => ({ path: f.path, nome: f.nome })), +arg || 0); break; }
    case 'cantDoc': { const d = fileCantPrec.filter(f => !eImmagine(f))[+arg || 0]; if (d) guardaFile(d.path, d.nome); break; }
    case 'matProd': UI.matProd = arg; render(); break;
    case 'addrow': $('#matrows').insertAdjacentHTML('beforeend', matRow({}, arg === 'buy')); break;
    case 'rmrow': { const rows = $('#matrows'); if (rows.children.length > 1) b.parentElement.remove(); else b.parentElement.querySelectorAll('input').forEach(i => i.value = ''); break; }
    case 'rmFile': sheetFiles.splice(+arg, 1); aggiornaFileFoglio(); break;
    case 'openFoto': { const L = fotoDelFoglio().map(([f]) => ({ path: f.path, nome: f.nome })); apriFoto(L, +arg || 0); break; }
    case 'openFile': openFile(sheetFiles[+arg].path); break;
    case 'openPath': openFile(arg); break;
    case 'copy': { const t = $('#consTxt').textContent; try { await navigator.clipboard.writeText(t); toast('Testo copiato'); } catch { const r = document.createRange(); r.selectNodeContents($('#consTxt')); const s = getSelection(); s.removeAllRanges(); s.addRange(r); toast('Testo selezionato: copialo'); } break; }
    case 'share': try { await navigator.share({ text: $('#consTxt').textContent }); } catch {} break;
    case 'del':
      if (!b.classList.contains('armed')) { b.classList.add('armed'); b.textContent = 'Conferma eliminazione'; break; }
      try { b.disabled = true; await sheetDel(); closeSheet(); render(); } catch (e) { console.warn(e); toast(e?.userMsg || 'Non eliminato, riprova'); b.disabled = false; }
      break;
    case 'seed': seed(); render(); break;
    case 'newCli': sheetCliente(null); break;
    case 'menu': apriMenu(); break;
    case 'modScegli': sheetScegliModello({}); break;
    case 'modDa': { const x = S[arg].find(r => r.id === id); if (x) sheetScegliModello(ctxDa(arg, x)); break; }
    case 'cliMod': if (cliCtx) sheetScegliModello(ctxDa('clienti', cliCtx)); break;
    case 'modNuovo': { const m = modelli().find(x => x.id === arg); if (!m) break;
      if (m.ufficiale) { const nome = modCtx.cliente || ''; sheetModuloU({ modelloId: m.id, titolo: m.nome, valori: valoriUfficiali(m, modCtx), cliente: nome, clienteId: modCtx.clienteId || '', ref: modCtx.ref || null, data: modCtx.data || TODAY, stato: 'bozza' }, true); modCtx = {}; break; }
      const campi = JSON.parse(JSON.stringify(m.campi || [])); sheetModulo({ modelloId: m.id, titolo: m.nome, campi, valori: valoriIniziali(campi, ctxModulo(m.id, modCtx)), cliente: modCtx.cliente || '', clienteId: modCtx.clienteId || '', ref: modCtx.ref || null, data: modCtx.data || TODAY, stato: 'bozza' }, true); break; }
    case 'editMod': { const m = S.moduli.find(x => x.id === id); if (!m) break; if (m.ufficiale && ufficiale(m.modelloId)) sheetModuloU(m, false); else sheetModulo(m, false); break; }
    case 'tuttiOk': { b.closest('.ugrid').querySelectorAll('.uctl').forEach(r => { const h = r.querySelector('input[type=hidden]'); if (h.value) return; const p = r.querySelector('button'); h.value = p.dataset.arg; r.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', String(x === p))); }); break; }
    case 'modPdf': {
      if (modEdit?.uff) {
        const form = $('#sheetForm'); if (!form.reportValidity()) break;
        const saved = salvaModuloU(new FormData(form)); const m = modEdit.uff;
        let bytes; try { bytes = creaModuloUfficiale({ mod: saved, modello: m, sfondo: await sfondoModulo(m.id) }); } catch (err) { console.warn(err); toast('Non sono riuscito a creare il PDF'); break; }
        const nome = pubModulo(saved, m.nome).titolo + '.pdf';
        mostraPdf(bytes, nome, 'Modulo pronto', () => sheetModuloU(S.moduli.find(x => x.id === saved.id) || DIP.moduli.find(x => x.id === saved.id) || saved, false), pubModulo(saved, m.nome)); break;
      }
      const saved = salvaModulo(new FormData($('#sheetForm')));
      let bytes; try { bytes = creaModulo({ mod: { ...saved, clienteDati: trovaCliente(saved.cliente) || {} }, azienda: AZ(), immagini: IMG }); } catch (err) { console.warn(err); toast('Non sono riuscito a creare il PDF'); break; }
      const nome = pubModulo(saved, saved.titolo).titolo + '.pdf';
      mostraPdf(bytes, nome, 'Modulo pronto', () => sheetModulo(S.moduli.find(x => x.id === saved.id) || saved, false), pubModulo(saved, saved.titolo), { tipo: 'modulo', kind: 'moduli', id: saved.id, cliente: saved.cliente || '' }); break;
    }
    case 'siNo': { const h = $('#f_' + b.dataset.for); const v = h.value === arg ? '' : arg; h.value = v; b.parentElement.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', String(x.dataset.arg === v))); break; }
    case 'tabRiga': { const c = (modEdit?.mod.campi || []).find(x => x.id === arg); $('#tab_' + arg).insertAdjacentHTML('beforeend', rigaTab(c?.colonne || ['Voce'])); break; }
    case 'tabRm': { const t = b.closest('.mtab'); if (t.querySelectorAll('.mtr:not(.mth)').length > 1) b.parentElement.remove(); else b.parentElement.querySelectorAll('input').forEach(i => { i.value = ''; }); break; }
    case 'firmaCancella': { const cv = document.querySelector(`canvas.pad[data-for="${arg}"]`); cv?._pulisci?.(); $('#f_' + arg).value = ''; break; }
    case 'modelloNuovo': sheetModello(null); break;
    case 'editModello': sheetModello(modelli().find(x => x.id === arg)); break;
    case 'mcAdd': $('#mcampi').insertAdjacentHTML('beforeend', rigaCampo({ id: 'c' + Date.now().toString(36), tipo: 'testo', label: '' })); $('#mcampi').lastElementChild.querySelector('[name="mc_label"]').focus(); break;
    case 'mcSu': { const r = b.closest('.mcampo'); if (r.previousElementSibling) r.parentElement.insertBefore(r, r.previousElementSibling); break; }
    case 'mcGiu': { const r = b.closest('.mcampo'); if (r.nextElementSibling) r.parentElement.insertBefore(r.nextElementSibling, r); break; }
    case 'mcRm': b.closest('.mcampo').remove(); break;
    case 'calAttiva': case 'calNuovo': try { b.disabled = true; await attivaCalendario(a === 'calNuovo'); toast(a === 'calNuovo' ? 'Link cambiato: iscriviti di nuovo sull\'iPhone' : 'Calendario pronto: ora tocca «Iscriviti sull\'iPhone»'); } catch (err) { toast(err.userMsg || 'Non sono riuscito, riprova'); } render(); break;
    case 'calSpegni': { const pth = S.impostazioni?.calendario?.path; salvaImp({ calendario: null }); if (pth) store.removeFile(pth).catch(() => {}); toast('Calendario disattivato: puoi toglierlo anche dall\'iPhone'); render(); break; }
    case 'calCopia': { const u = S.impostazioni?.calendario?.url || ''; try { await navigator.clipboard.writeText(u); toast('Indirizzo copiato'); } catch { prompt('Copia questo indirizzo', u); } break; }
    case 'menuClose': chiudiMenu(); break;
    case 'menuGo': if (arg === 'cli') UI.cliApri = null; UI.tab = arg; if (arg !== 'cal') UI.calCli = null; try { history.replaceState(null, '', '#' + arg); } catch {} render(); window.scrollTo({ top: 0 }); break;
    case 'setNotifiche': sheetNotifiche(); break;
    case 'setGiornata': sheetGiornata(); break;
    case 'setAnalisi': sheetAnalisi(); break;
    case 'pushProva': pushProva(); break;
    case 'devRm': { b.disabled = true; let mio = ''; try { const reg = await navigator.serviceWorker.ready; const sub = await reg.pushManager.getSubscription(); mio = sub?.endpoint || ''; if (mio === arg) await sub.unsubscribe(); } catch {} await store.removePush(arg); toast('Dispositivo tolto dalle notifiche'); caricaDispositivi(); break; }
    case 'newEv': sheetEvento(null, arg); break;
    case 'editEv': sheetEvento(S.eventi.find(x => x.id === id)); break;
    case 'evTipo': document.querySelectorAll('.evseg button').forEach(x => x.setAttribute('aria-pressed', String(x === b))); $('#f_etipo').value = arg; break;
    case 'cliCal': { const c = cliCtx; if (!c) break; const s2 = storicoCliente(c); const prox = [...s2.lav.map(x => x.data), ...s2.int.map(x => x.dataProg || x.data)].filter(Boolean).sort(); const d = prox.find(x => x >= TODAY) || prox.pop() || TODAY; UI.calCli = c.id; UI.tab = 'cal'; UI.day = d; UI.month = d.slice(0, 7); closeSheet(); render(); window.scrollTo({ top: 0 }); break; }
    case 'calTutti': UI.calCli = null; render(); break;
    case 'editCli': case 'crmApri': {
      const cid = id || arg; if (!S.clienti.some(x => x.id === cid)) break;
      closeSheet(); UI.tab = 'cli'; if (UI.cliApri !== cid) UI.crmTab = 'cantieri'; UI.cliApri = cid;
      try { history.replaceState(null, '', '#cli'); } catch {} render(); window.scrollTo({ top: 0 }); break;
    }
    case 'crmIndietro': UI.cliApri = null; render(); window.scrollTo({ top: 0 }); break;
    case 'crmTab': UI.crmTab = arg; render(); break;
    case 'crmDati': sheetCliente(S.clienti.find(x => x.id === id), true); break;
    case 'crmCont': { const c = S.clienti.find(x => x.id === id); if (c) sheetContatto(c, arg ? (c.contatti || []).find(p => p.id === arg) : null); break; }
    case 'crmCartella': UI.tab = 'rapportiriv'; UI.rappG = arg; UI.rappT = null; render(); window.scrollTo({ top: 0 }); break;
    case 'crmAttTipo': UI.crmAttTipo = arg; b.parentElement.querySelectorAll('[data-act="crmAttTipo"]').forEach(x => x.setAttribute('aria-pressed', String(x === b))); break;
    case 'crmAttAdd': {
      const t = $('#crmAttTesto').value.trim(); if (!t) { toast('Scrivi cosa è successo'); $('#crmAttTesto').focus(); break; }
      const data = $('#crmAttData').value || TODAY, ora = data === TODAY ? new Date().toTimeString().slice(0, 5) : '';
      cambiaCliente(id, c => ({ ...c, attivita: [...(c.attivita || []), { id: nuovoId(), tipo: UI.crmAttTipo || 'chiamata', data, ora, testo: t }] })); toast('Segnato'); break;
    }
    case 'crmAttDel': if (!b.classList.contains('armed')) { b.classList.add('armed'); b.textContent = 'Elimina?'; break; } cambiaCliente(id, c => ({ ...c, attivita: (c.attivita || []).filter(a => a.id !== arg) })); break;
    case 'crmAzAdd': {
      const t = $('#crmAzTesto').value.trim(); if (!t) { toast('Scrivi la prossima azione'); $('#crmAzTesto').focus(); break; }
      cambiaCliente(id, c => ({ ...c, azioni: [...(c.azioni || []), { id: nuovoId(), testo: t, data: $('#crmAzData').value || '', creata: TODAY }] })); toast('Azione aggiunta: te la ricordo nel «Da fare»'); break;
    }
    case 'crmAzFatto': cambiaCliente(id, c => ({ ...c, azioni: (c.azioni || []).map(z => z.id === arg ? { ...z, fatto: true, fattoIl: TODAY } : z) })); toast('Fatto'); break;
    case 'crmAzRiapri': cambiaCliente(id, c => ({ ...c, azioni: (c.azioni || []).map(z => z.id === arg ? { ...z, fatto: false, fattoIl: '' } : z) })); break;
    case 'crmAzDel': cambiaCliente(id, c => ({ ...c, azioni: (c.azioni || []).filter(z => z.id !== arg) })); break;
    case 'cliStato': UI.cliStato = UI.cliStato === arg && arg !== 'tutti' ? 'tutti' : arg; UI.cliApri = null; render(); break;
    case 'importaCli': { const n = importaClienti(); render(); toast(`${n} ${n === 1 ? 'scheda creata' : 'schede create'}`); break; }
    case 'cliTipo': UI.cliTipo = arg; render(); break;
    case 'cliOrd': UI.cliOrd = arg || (UI.cliOrd === 'nome' ? 'recenti' : 'nome'); render(); break;
    case 'cliPrev': { const c = cliCtx; if (!c) break; sheetPrev(null); $('#f_cnome').value = c.nome; compilaDaRubrica(c.nome); break; }
    case 'cantInt': { const x = (S[arg] || []).find(r => r.id === id); if (!x) break;
      const pre = { cliente: x.cliente || '', ...(x.clienteId ? { clienteId: x.clienteId } : {}), riferimento: rifDi(x), indirizzo: x.indirizzo || '', cantiereId: arg === 'lavori' ? x.id : (x.cantiereId || ''), ...(x.sede ? { sede: x.sede } : {}) };
      ['telefono', 'telefonoChi', 'telefono2', 'telefono2Chi'].forEach(k => { if (x[k]) pre[k] = x[k]; });
      sheetInt(null, '', pre); aggiornaCliInfo(); break; }
    case 'cliLav': { const c = cliCtx; if (!c) break; sheetLav(null, { cliente: c.nome }); break; }
    case 'cliInt': { const c = cliCtx; if (!c) break; sheetInt(null); $('#f_cliente').value = c.nome; compilaDaRubrica(c.nome); aggiornaCliInfo(); break; }
    case 'newPrev': sheetPrev(null); break;
    case 'editPrev': sheetPrev(S.preventivi.find(x => x.id === id)); break;
    case 'prevF': UI.prevFilter = arg; render(); break;
    case 'addSconto': $('#righe').insertAdjacentHTML('beforeend', rigaHtml({ voce: 'sconto', descr: 'Sconto', unita: 'corpo', qta: 1, prezzo: '' })); aggiornaTotali(); $('#righe').lastElementChild.querySelector('[name="rp"]').focus(); break;
    case 'addLibera': $('#righe').insertAdjacentHTML('beforeend', rigaHtml({ descr: '', unita: 'corpo', qta: 1, prezzo: '' })); aggiornaTotali(); $('#righe').lastElementChild.querySelector('[name="rd"]').focus(); break;
    case 'rmRiga': b.closest('.riga').remove(); aggiornaTotali(); break;
    case 'rigaSu': case 'rigaGiu': {
      // sposta la voce: l'ordine delle voci è quello del PDF
      const r = b.closest('.riga'), su = a === 'rigaSu', altra = su ? r?.previousElementSibling : r?.nextElementSibling;
      if (!r || !altra?.classList.contains('riga')) break;
      su ? altra.before(r) : altra.after(r);
      r.classList.add('spostata'); setTimeout(() => r.classList.remove('spostata'), 600);
      r.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); r.querySelector(`[data-act="${a}"]`)?.focus();
      aggiornaTotali(); break;
    }
    case 'ricalcola': { const imp = $('#f_importo') || $('#f_costo'); if (imp) { imp.dataset.auto = '1'; aggiornaTotali(); } break; }
    case 'prevPdf': {
      const form = $('#sheetForm');
      const bad = [...form.querySelectorAll('[required]')].find(i => !String(i.value).trim());
      if (bad) { bad.focus(); toast('Compila: ' + (bad.closest('label')?.querySelector('span')?.textContent || 'campo obbligatorio')); break; }
      const saved = salvaPrev(new FormData(form));
      apriPdf('preventivo', saved, () => sheetPrev(S.preventivi.find(x => x.id === saved.id) || saved));
      break;
    }
    case 'consPdf': { const x = S[arg].find(r => r.id === id); FIRMA_CTX = x ? { tipo: 'consuntivo', kind: arg, id } : null; if (!x) break; const adj = leggiAgg(), fir = $('#f_consFirma')?.value || '', firData = fir ? (fir === x.consFirma && x.consFirmaData || TODAY) : ''; if (JSON.stringify(adj) !== JSON.stringify(x.consAgg || {}) || fir !== (x.consFirma || '')) store.put(arg, id, { ...stripId(x), consAgg: adj, consFirma: fir, consFirmaData: firData }); const doc0 = docDaLavoro(x, arg, AZ()); doc0.firma = fir; doc0.firmaData = firData; doc0.iva = $('#f_iva')?.value || doc0.iva; doc0.consRef = x.gruppoCons?.id ? refCons(lavoriGruppo(x.gruppoCons.id)) : refCons([[arg, x]]); apriPdf('consuntivo', conAggiustamenti(doc0, adj), () => sheetCons(arg, id)); break; }
    case 'pdfShare': if (pdfCorrente) navigator.share({ files: [pdfCorrente.file], title: pdfCorrente.file.name }).catch(err => { if (err.name !== 'AbortError') toast('Condivisione non riuscita: usa "Apri il PDF"'); }); break;
    case 'pdfDown': if (pdfCorrente) { const a = Object.assign(document.createElement('a'), { href: pdfCorrente.url, download: pdfCorrente.file.name }); document.body.appendChild(a); a.click(); a.remove(); } break;
    case 'pdfBack': if (pdfCorrente?.indietro) pdfCorrente.indietro(); break;
    case 'prevInviato': { const p = S.preventivi.find(x => x.id === pdfCorrente?.doc?.id); if (p) { const d = { ...stripId(p), stato: 'inviato', dataInvio: p.dataInvio || TODAY }; if (d.esitoRiv) { delete d.esitoRiv; riapriEsitoPrev(p.id); } store.put('preventivi', p.id, d); aggiornaRichiestaPrev(d, p.id); pdfCorrente.doc = { ...p, stato: 'inviato' }; b.remove(); toast('Segnato come inviato'); } break; }
    case 'collegaPrevScegli': {
      const form = $('#sheetForm'); if (!form.reportValidity()) break;
      const saved = salvaPrev(new FormData(form)); prevCtx.isNew = false; sheetScegliLavoro(saved); break;
    }
    case 'collegaPrev': { const pid = prevCtx?.p?.id; if (!pid) break; collegaPrevLavoro(pid, arg, id); sheetPrev(S.preventivi.find(x => x.id === pid)); break; }
    case 'collegaIndietro': { const pid = prevCtx?.p?.id; sheetPrev(S.preventivi.find(x => x.id === pid) || prevCtx.p); break; }
    case 'scollegaPrev': { if (!b.classList.contains('armed')) { b.classList.add('armed'); b.textContent = 'Tocca di nuovo per scollegare'; break; } const pid = prevCtx?.p?.id; scollegaPrev(pid); toast('Scollegato dal calendario'); sheetPrev(S.preventivi.find(x => x.id === pid)); break; }
    case 'apriLavPrev': { const x = S[arg].find(r => r.id === id); if (x) (arg === 'lavori' ? sheetLav : sheetInt)(x); break; }
    case 'prevPdfDir': { const q = S.preventivi.find(r => r.id === id); if (q) apriPdf('preventivo', q, null); break; }
    case 'prevDaLav': {   // preventivo da una posa o da un intervento già in calendario: stessi dati, stesse voci
      const k = arg === 'interventi' ? 'interventi' : 'lavori', x = S[k].find(y => y.id === id); if (!x) break;
      const az = AZ(), rc = (x.clienteId && S.clienti.find(c => c.id === x.clienteId)) || trovaCliente(x.cliente) || {};
      closeSheet();
      sheetPrev({ numero: prossimoNumero(S.preventivi, TODAY.slice(0, 4)), data: TODAY, stato: 'bozza', validita: +az.validitaGiorni || 30, iva: az.ivaPredefinita, condizioni: true,
        cliente: { nome: x.cliente || rc.nome || '', tipo: rc.tipo || 'finale', indirizzo: rc.indirizzo || '', piva: rc.piva || '', telefono: rc.telefono || x.telefono || '', email: rc.email || '' },
        ...(x.clienteId || rc.id ? { clienteId: x.clienteId || rc.id } : {}), ...(x.sede ? { sede: x.sede } : {}),
        riferimento: rifDi(x), cantiere: x.indirizzo || '', oggetto: (k === 'lavori' ? x.installato : x.descrizione) || '',
        righe: JSON.parse(JSON.stringify(x.righe || [])), urgenza: !!x.urgenzaApplicata, perLavoro: k === 'interventi' ? 'intervento' : 'posa', daLavoro: { kind: k, id: x.id } });
      toast('Preventivo compilato dalla scheda: controlla e salva'); break; }
    case 'apriPrevLav': { const q = S.preventivi.find(r => r.id === id); if (q) sheetPrev(q); break; }
    case 'scollegaLavPrev': { if (!b.classList.contains('armed')) { b.classList.add('armed'); b.textContent = 'Tocca di nuovo per scollegare'; break; } scollegaPrev(id); toast('Preventivo scollegato'); b.closest('.collega').remove(); break; }
    case 'vociDaPrev': {
      const pid = b.closest('.collega').querySelector('[data-act="apriPrevLav"]').dataset.id, q = S.preventivi.find(r => r.id === pid); if (!q) break;
      const cal = $('#f_calcolo'); if (cal && cal.value !== 'pezzo') { cal.value = 'pezzo'; cambiaCalcolo('pezzo'); }
      $('#righe').innerHTML = separaKm(q.righe).altre.map(rigaHtml).join(''); const ur = $('#f_urgApp'); if (ur && q.urgenza) ur.checked = true;
      aggiornaTotali(); toast('Voci del preventivo copiate nella posa: controlla e salva'); break;
    }
    case 'firmatoApri': if (prevFirmato) openFile(prevFirmato.path); break;
    case 'firmatoTogli': if (!b.classList.contains('armed')) { b.classList.add('armed'); b.textContent = 'Togli?'; break; } prevFirmato = null; $('#firmatoBox').innerHTML = firmatoHtml(); toast('Tolto: tocca Salva'); break;
    case 'pianifica': { const p = prevCtx?.p; if (!p) break; sheetLav(null, { riferimento: p.riferimento || '', allegati: p.firmato ? [p.firmato] : [], cliente: p.cliente?.nome || '', indirizzo: p.cantiere || p.cliente?.indirizzo || '', calcolo: 'pezzo', righe: p.righe || [], importo: totPrev(p).imponibile, note: [p.oggetto, p.note].filter(Boolean).join(' – '), preventivoId: p.id }); break; }
    case 'editListino': sheetListino(); break;
    case 'listinoIndietro': listinoIndietro(b); break;
    case 'condPrivScrivi': sheetCondPriv(); break;
    case 'linkFirmaCrea': creaLinkFirma(b); break;
    case 'rapAllega': allegaRapporto(b); break;
    case 'linkFirmaAnnulla': { if (!b.classList.contains('armed')) { b.classList.add('armed'); b.textContent = 'Annullo? Tocca di nuovo'; break; }
      const { error } = await store.tabella('link_firma').update({ annullato: true }).eq('id', id); toast(error ? 'Non sono riuscito ad annullarlo: riprova' : 'Link annullato: il cliente non può più firmare'); boxLinkFirma(); break; }
    case 'linkFirmaManda': if (navigator.share) navigator.share({ title: pdfCorrente?.firma?.titolo || 'Documento da firmare', text: `Le invio ${NOME_TIPO_FIRMA[pdfCorrente?.firma?.tipo] || 'il documento'} da firmare (il link vale 15 giorni):`, url: arg }).catch(() => {}); else { navigator.clipboard?.writeText(arg); toast('Link copiato'); } break;
    case 'linkFirmaCopiaLink': navigator.clipboard?.writeText(arg).then(() => toast('Link copiato'), () => toast('Tieni premuto sul link per copiarlo')); break;
    case 'linkFirmaCopia': { try { const by = await bytesDi(arg), f = pdfCorrente?.firma; mostraPdf(by, `${(f?.titolo || 'Documento')} - firmato.pdf`, 'Copia firmata', null, null); } catch { toast('Non riesco ad aprire il PDF firmato: riprova'); } break; }
    case 'listinoVedi': {
      // il tuo PDF caricato, se c'è; se no quello che crea l'app dal listino
      document.getElementById('drawer') && chiudiMenu?.();
      const L = LIST(), titolo = `Listino ${L.anno || ''}`.trim();
      if (S.impostazioni?.accessi?.listinoPdf && store.st.mode !== 'demo') { apriPdfRiv({ id: 'tit' }, { path: `${store.owner()}/listino-rivenditori.pdf`, titolo, azioni: false }); break; }
      try { await caricaImmagini(); apriPdfRiv({ id: 'tit' }, { titolo, azioni: false, bytes: creaListino({ listino: L, azienda: AZ(), immagini: IMG }) }); }
      catch (e) { console.warn(e); toast('Non sono riuscito a creare il listino'); }
      break;
    }
    case 'editAzienda': sheetAzienda(); break;
    case 'addL': b.insertAdjacentHTML('beforebegin', listinoRow({ id: 'v' + Date.now().toString(36), nome: '', variante: '', prezzo: '', unita: 'pz' })); b.previousElementSibling.querySelector('[name="ln"]').focus(); break;
    case 'rmL': b.closest('.lrow').remove(); break;
    case 'resetListino':
      if (!b.classList.contains('armed')) { b.classList.add('armed'); b.textContent = 'Tocca di nuovo per ripristinare i prezzi originali'; break; }
      store.drop('cfg', 'listino'); closeSheet(); render(); toast('Listino 2027 ripristinato'); break;
    case 'unseed': unseed(); render(); break;
    case 'pushOn': pushOn(); break;
    case 'bannerPushVia': try { localStorage.setItem('ddp:bannerPush', arg); } catch {} $('#bannerPush')?.remove(); break;
    case 'logout': await store.logout(); UI.tab = 'oggi'; UI.authView = 'login'; Object.assign(RIV, { carico: false, mie: [], da: '', a: '', listino: null, listinoCarico: false, prev: null, vecchi: [], vecchiCarico: false }); UI.rivTab = 'cal'; RIV.occ.clear(); RIV.mesiCaricati.clear(); Object.assign(DIP, { carico: false, lavori: [], moduli: [] }); Object.assign(ACC, { ok: null, t: 0, membri: [], richieste: [], pren: [] }); render(); break;
  }
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && !$('#sheet').hidden) closeSheet();
  else if (e.key === 'Escape') chiudiMenu();
  if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('.card[role="button"]')) { e.preventDefault(); e.target.click(); }
});
document.addEventListener('change', e => {
  const t = e.target;
  if (t.id === 'f_stato' && $('#f_dataProg') && t.value === 'aperto' && $('#f_dataProg').value) { $('#f_dataProg').value = ''; const r = $('#togliDataRow'); if (r) r.hidden = true; toast('Data tolta: resta in «Da programmare»'); }
  if (t.id === 'f_dataProg' && $('#f_stato')) { const r = $('#togliDataRow'); if (r) r.hidden = !t.value; if (t.value && $('#f_stato').value === 'aperto') $('#f_stato').value = 'programmato'; if (!t.value && $('#f_stato').value === 'programmato') $('#f_stato').value = 'aperto'; }
  if (t.classList?.contains('intChk') && UI.intSel) { const d = $('#intSelData')?.value; UI.intSel[t.checked ? 'add' : 'delete'](t.dataset.id); render(); if (d && $('#intSelData')) $('#intSelData').value = d; return; }
  if (t.id === 'attach' || t.id === 'attachFoto') { const fs = [...(t.files || [])]; t.value = ''; addFiles(fs); return; }
  if (['f_oraInizio', 'f_oraFine', 'f_tuttoGiorno'].includes(t.id)) { setTimeout(disegnaOrariGiorni, 0); setTimeout(oreDaOrario, 0); }
  if (t.id === 'f_cliente' && $('#sedeBox')) { const cur = $('#f_sede')?.value || ''; $('#sedeBox').innerHTML = campoSede({ sede: cur }, t.value, null); }
  if (t.id === 'f_perLavoro') { const n = t.closest('.g2')?.nextElementSibling; if (n?.classList.contains('small')) n.textContent = `Quando è accettato, finisce da solo tra ${t.value === 'intervento' ? 'gli interventi' : 'le pose'} da programmare.`; }
  if (t.id === 'f_orariDiversi') { const bx = $('#ogBox'); if (bx) { bx.hidden = !t.checked; if (t.checked) disegnaOrariGiorni(); } return; }
  if (t.id === 'f_tuttoGiorno') { const bx = $('#orariBox'); if (bx) { bx.hidden = t.checked; if (!t.checked && !$('#f_oraInizio').value) { $('#f_oraInizio').value = TUTTO_GIORNO[0]; } } return; }
  if (t.id === 'f_oraInizio' && $('#f_oraFine') && !$('#f_oraFine').value && t.value) { const h = Math.min(+t.value.slice(0, 2) + 2, 23); $('#f_oraFine').value = `${String(h).padStart(2, '0')}${t.value.slice(2)}`; }
  if (t.id === 'firmatoIn') { const f = t.files && t.files[0]; t.value = ''; allegaFirmato(f); return; }
  if (t.dataset.change === 'ammSet') {
    const v = t.value, nome = ammOf(v)[1];
    if (t.dataset.gruppo) { const L = lavoriGruppo(t.dataset.gruppo); for (const [k, x] of L) store.put(k, x.id, { ...stripId(x), amm: v }); toast(`${L.length} lavori: ${nome}`); }
    else { const x = S[t.dataset.kind].find(r => r.id === t.dataset.id); if (x) { store.put(t.dataset.kind, x.id, { ...stripId(x), amm: v }); toast(`Stato cambiato: ${nome}`); } }
    if (v === 'pag') UI.pagAperti = true;
    render(); return;
  }
  if (t.dataset.change === 'anY') { UI.anYear = +t.value; render(); return; }
  if (t.dataset.change === 'anM') { UI.anMonth = t.value; render(); return; }
  if (t.id === 'f_categoria') { const bb = $('#buyBox'); if (bb) bb.hidden = t.value !== 'materiale'; const cb = $('#carBox'); if (cb) { cb.hidden = !['carburante', 'furgone'].includes(t.value); $('#litriWrap').hidden = t.value !== 'carburante'; $('#tagWrap').hidden = t.value !== 'furgone'; } }
  if (t.id === 'addVoce') { const v = t.value; t.value = ''; aggiungiVoce(v); return; }
  if (t.id === 'f_urgApp') { t.dataset.touched = '1'; aggiornaTotali(); }
  if (t.id === 'f_ctipo') condDaTipo();
  if (t.id === 'f_cantPick' && t.value) usaCantiere(t.value);
  if (t.id === 'f_condTipo') t.dataset.touched = '1';
  if (t.name === 'rm' && t.closest('#righe')) { chiamataMinimi(); aggiornaTotali(); }
  if (t.id === 'f_urgenza') { const u = $('#f_urgApp'); if (u && !u.dataset.touched) { u.checked = t.value !== 'normale'; aggiornaTotali(); } }
  if (t.id === 'f_cnome') compilaCliente(t.value);
  if (t.id === 'f_cliente') { compilaDaRubrica(t.value); aggiornaCliInfo(); }
  if (t.id === 'f_mcliente') { compilaDaRubrica(t.value); aggiornaCliInfoModulo(); return; }
  if (t.name && t.name.startsWith('u_')) aggiornaRapporto(t);
  if (t.name === 'mc_tipo') { const o = t.closest('.mcampo').querySelector('[name="mc_opz"]'); o.hidden = !['scelta', 'tabella'].includes(t.value); o.placeholder = t.value === 'tabella' ? 'Colonne, separate da virgola' : 'Scelte, separate da virgola'; return; }
  if (t.id === 'pickCli') { const c = S.clienti.find(x => x.id === t.value); const target = $('#' + t.dataset.for); t.value = ''; if (c && target) { target.value = c.nome; if (target.id === 'f_cnome') compilaCliente(c.nome); else compilaDaRubrica(c.nome); aggiornaCliInfo(); if (target.id === 'f_mcliente') aggiornaCliInfoModulo(); } return; }
  if (t.id === 'f_calcolo') { cambiaCalcolo(t.value); return; }
  if (t.id === 'f_gpausa' && $('#oreStd')) { $('#oreStd').textContent = num(oreGiornata({ inizio: $('#f_ginizio').value, fine: $('#f_gfine').value, pausa: t.value })) + ' ore'; return; }
  if (['f_data', 'f_dataFine', 'f_soloFeriali'].includes(t.id) && $('#giorniInfo')) { aggiornaGiorni(); aggiornaTotali(); }
  if (t.id === 'f_cmCliente') { disegnaListaCM(t.value); return; }
  if (t.classList && t.classList.contains('cmChk')) { aggiornaCM(); return; }
  if (t.closest && t.closest('#righeBox')) aggiornaTotali();
});
$('#sheet').addEventListener('click', e => { if (e.target.id === 'sheet') closeSheet(); });

document.addEventListener('input', e => {
  if (e.target.id === 'cercaLavPrev') { const q = normNome(e.target.value); const al = $('#altriLav'); if (al && q) al.hidden = false; document.querySelectorAll('#listaLavPrev .modchoice').forEach(b => { b.hidden = q && !normNome(b.textContent).includes(q); }); return; }
  const t = e.target;
  if (t.id === 'f_cliente' || t.id === 'f_cnome') aggiornaCliInfo();
  if (t.id === 'f_mcliente') { aggiornaCliInfoModulo(); return; }
  if (t.name && t.name.startsWith('u_')) { aggiornaRapporto(t); return; }
  if (t.id === 'cercaCantiere') { UI.cercaCant = t.value; const tmp = document.createElement('div'); tmp.innerHTML = rCantieri(); $('#listaCantieri').replaceWith(tmp.querySelector('#listaCantieri')); return; }
  if (t.id === 'cercaCantCli' || t.id === 'cercaCantRiv') { const q = normNome(t.value); document.querySelectorAll('details.cantf').forEach(d => { d.hidden = !!q && !d.dataset.q.includes(q); }); return; }
  if (t.id === 'cercaCliente') {
    UI.cerca = t.value;
    const tmp = document.createElement('div'); tmp.innerHTML = rClienti();
    $('#listaClienti').replaceWith(tmp.querySelector('#listaClienti'));
    return;
  }
  if (t.id === 'f_importo' || t.id === 'f_costo') { if ($('#righe .riga') || $('#f_calcolo')?.value === 'ore') t.dataset.auto = '0'; aggiornaTotali(); return; }
  if (t.id === 'f_pezzi') { t.dataset.auto = '0'; return; }
  if (t.id === 'f_ore') t.dataset.auto = '0';
  if (['f_data', 'f_dataFine'].includes(t.id) && $('#giorniInfo')) { aggiornaGiorni(); aggiornaTotali(); return; }
  if (['f_ginizio', 'f_gfine'].includes(t.id) && $('#oreStd')) { $('#oreStd').textContent = num(oreGiornata({ inizio: $('#f_ginizio').value, fine: $('#f_gfine').value, pausa: $('#f_gpausa').value })) + ' ore'; return; }
  if (['f_ore', 'f_tariffa', 'f_km', 'f_euroKm'].includes(t.id)) { aggiornaTotali(); return; }
  if (t.closest && t.closest('#righeBox')) aggiornaTotali();
});
caricaImmagini();
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  const giaControllata = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register('sw.js').then(reg => {
    // controllo gli aggiornamenti anche quando riapri l'app dal telefono (non solo al primo avvio)
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') reg.update().catch(() => {}); });
  }).catch(e => console.warn(e));
  // versione nuova pronta: ricarico appena non stai compilando niente
  let ricarica = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!giaControllata || ricarica) return; ricarica = true;
    const libero = () => $('#sheet')?.hidden !== false && !document.querySelector('input:focus, textarea:focus, select:focus') && !document.querySelector('.lightbox');
    const prova = () => { if (libero()) location.reload(); else setTimeout(prova, 2000); };
    prova();
  });
}
render();

document.addEventListener('toggle', e => { if (e.target.classList?.contains('pagati')) UI.pagAperti = e.target.open; }, true);
document.addEventListener('toggle', e => { const d = e.target; if (!(d.classList?.contains('cantf') || d.classList?.contains('cantv')) || !d.dataset.cant) return; UI.cantAperti ||= new Set(); if (d.open) UI.cantAperti.add(d.dataset.cant); else UI.cantAperti.delete(d.dataset.cant); }, true);
store.init().then(render);
