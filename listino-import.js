// Legge il listino in PDF (quello che fai con Pages) e ne ricava prezzi, maggiorazioni,
// avviso imprevisti e termini e condizioni, da usare in tutta l'app.

/** Testo del PDF, pagina per pagina, con la posizione di ogni pezzo di testo (serve pdf.js). */
export async function testoPdf(pdfjs, bytes) {
  const doc = await pdfjs.getDocument({ data: bytes }).promise;
  const pagine = [];
  for (let i = 1; i <= doc.numPages; i++) {
    const pg = await doc.getPage(i), tc = await pg.getTextContent(), vp = pg.getViewport({ scale: 1 });
    pagine.push({ w: vp.width, h: vp.height, items: tc.items.filter(it => it.str).map(it => ({ s: it.str, x: it.transform[4], y: it.transform[5], w: it.width, h: it.height || Math.abs(it.transform[3]) })) });
  }
  try { await doc.destroy(); } catch {}
  return pagine;
}

const spazi = s => s.replace(/\s+/g, ' ').trim();
/** Chiave per riconoscere la stessa voce: senza maiuscole, accenti, spazi e punteggiatura. */
export const chiave = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]/g, '');

/** Righe di testo di una pagina; ogni riga è divisa in colonne (dove c'è uno stacco largo). */
function righePagina(p) {
  const it = p.items.filter(i => i.s.trim()).sort((a, b) => b.y - a.y || a.x - b.x);
  const hs = it.map(i => i.h || 0).filter(Boolean).sort((a, b) => a - b), hMed = hs[Math.floor(hs.length / 2)] || 10;
  // i rimandi alle note (¹ ²) sono più piccoli e un po' più in alto: li attacco alla riga vicina
  const nota = i => /^\(?\d\)?$/.test(i.s.trim()) && (i.h || 0) < hMed * 0.85;
  const righe = [];
  for (const i of it.filter(i => !nota(i))) {
    const r = righe.find(r => Math.abs(r.y - i.y) <= 2.2);
    if (r) r.items.push(i); else righe.push({ y: i.y, items: [i] });
  }
  for (const i of it.filter(nota)) {
    const r = righe.filter(r => Math.abs(r.y - i.y) <= hMed * 0.9).sort((a, b) => Math.abs(a.y - i.y) - Math.abs(b.y - i.y))[0];
    if (r) r.items.push({ ...i, s: ' ' + i.s.trim().replace(/[()]/g, ''), w: i.w, h: r.items[0].h }); else righe.push({ y: i.y, items: [i] });
  }
  return righe.sort((a, b) => b.y - a.y).map(r => {
    const xs = r.items.sort((a, b) => a.x - b.x), h = Math.max(...xs.map(i => i.h || 0));
    const celle = []; let cur = null, fine = 0;
    for (const i of xs) {
      const gap = i.x - fine;
      if (!cur || gap > Math.max(12, h * 1.3)) { cur = { x: i.x, t: i.s }; celle.push(cur); }
      else cur.t += (gap > h * 0.18 && !/\s$/.test(cur.t) && !/^\s/.test(i.s) ? ' ' : '') + i.s;
      fine = i.x + (i.w || 0);
    }
    celle.forEach(c => c.t = spazi(c.t));
    return { y: r.y, h, x: xs[0].x, celle: celle.filter(c => c.t), t: spazi(celle.map(c => c.t).join(' ')) };
  }).filter(r => r.t);
}

const RE_PREZZO = /^(?:€\s*)?(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d{1,2}))?\s*€?\s*(?:\/\s*(pz|pezzo|ora|h|km|mq|ml)\.?)?$/i;
const RE_DA_CONC = /^(da concordare|da preventivare|su richiesta|a preventivo)$/i;
const numIt = (int, dec) => +(String(int).replace(/\./g, '') + (dec ? '.' + dec : ''));

/**
 * Dal testo del PDF al listino: { anno, voci: [{gruppo, nome, variante, prezzo, unita, marca}], maggBlindato, maggLuce,
 * urgenzaPct, notaImprevisti, condizioni, ignorate: [righe con un prezzo che non ho capito] }.
 */
export function leggiListino(pagine) {
  const tutte = pagine.map(righePagina);
  // piè di pagina: le righe uguali che tornano su più pagine
  const conta = new Map();
  tutte.forEach(rr => new Set(rr.map(r => chiave(r.t))).forEach(k => conta.set(k, (conta.get(k) || 0) + 1)));
  const piede = k => pagine.length > 1 && conta.get(k) > 1;

  const out = { anno: null, voci: [], maggBlindato: null, maggLuce: null, urgenzaPct: null, notaImprevisti: '', condizioni: '', ignorate: [], minimi: [], notaMinimi: '' };
  let inNotaMin = false;
  const legenda = {}; let gruppo = '', modo = 'prezzi';
  const sez = []; let prevY = null, prevH = 0;

  for (const rr of tutte) {
    prevY = null;
    for (const r of rr) {
      if (piede(chiave(r.t))) continue;
      if (modo === 'prezzi') {
        if (/^termini e condizioni/i.test(r.t)) { modo = 'cond'; prevY = r.y; prevH = r.h; continue; }
        const a = r.t.match(/listino.*?\b(20\d\d)\b/i); if (a && !out.voci.length) { out.anno = +a[1]; continue; }
        if (/imprevist/i.test(r.t)) { out.notaImprevisti = r.t; inNotaMin = false; continue; }
        // quantitativi minimi: «Serramenti 5 pezzi + 30,00 €/pz.»
        const qm = r.t.match(/^(.+?)\s+(\d+)\s*(?:pezzi|pz)\.?\s*\+\s*(\d+(?:[.,]\d+)?)\s*€/i);
        if (qm) { out.minimi.push({ categoria: qm[1].trim(), min: +qm[2], magg: +qm[3].replace(',', '.') }); inNotaMin = false; continue; }
        if (/quantitativ[oi] minim/i.test(r.t) && (out.minimi.length || /sotto|oltre|si aggiunge|calcola/i.test(r.t))) { out.notaMinimi = spazi(out.notaMinimi + ' ' + r.t); inNotaMin = true; continue; }
        if (inNotaMin && /^[a-zà-ù(]/.test(r.t)) { out.notaMinimi = spazi(out.notaMinimi + ' ' + r.t); continue; }
        inNotaMin = false;
        const ult = r.celle.length > 1 ? r.celle[r.celle.length - 1] : null, ultT = ult ? ult.t : '';
        const pct = ultT.match(/^(\d+(?:[.,]\d+)?)\s*%$/);
        if (pct && /urgen/i.test(r.celle[0].t)) { out.urgenzaPct = +pct[1].replace(',', '.'); continue; }
        if (/maggiorazion/i.test(r.t) && /blindat|luce/i.test(r.t) && !ult) {
          r.t.split('/').forEach((parte, n) => {
            const m = parte.match(/^\s*\(?(\d)\)?\s+(.*)$/), v = parte.match(/(\d+(?:[.,]\d+)?)\s*€/);
            const tipo = /blindat/i.test(parte) ? 'blindato' : /luce/i.test(parte) ? 'luce' : '';
            if (!tipo) return;
            legenda[m ? m[1] : String(n + 1)] = tipo;   // senza numero: la prima nota è la 1, la seconda la 2
            if (v) out[tipo === 'blindato' ? 'maggBlindato' : 'maggLuce'] = +v[1].replace(',', '.');
          });
          continue;
        }
        const pm = ult && ult.x > pagine[0].w * 0.55 ? ultT.match(RE_PREZZO) : null, dc = ult && RE_DA_CONC.test(ultT);
        if (pm || dc) {
          let nome = r.celle[0].t, marca = '', variante = r.celle.slice(1, -1).map(c => c.t).join(' ');
          const fm = nome.match(/^(.*\S)\s*\(?\s*(\d)\s*\)?$/); if (fm && !/\b\d\s+\w/.test(fm[0].slice(-4))) { nome = fm[1]; marca = fm[2]; }
          const fv = variante.match(/^(.*\S)\s*\(\s*(\d)\s*\)$|^(.*\S)\s+(\d)$/); if (fv) { variante = fv[1] || fv[3]; marca = marca || fv[2] || fv[4]; }
          let unita = 'pz';
          const u = pm && (pm[3] || '').toLowerCase();
          if (u === 'ora' || u === 'h' || /tariffa oraria|^ora\b|ora lavorativa/i.test(nome)) unita = 'ora';
          else if (dc || /diritto di chiam/i.test(nome)) unita = 'corpo';
          if (!gruppo) gruppo = 'Altre voci';
          out.voci.push({ gruppo, nome, variante, prezzo: dc ? null : numIt(pm[1], pm[2]), unita, marca });
          continue;
        }
        if (/^[\d\s()]+$/.test(r.t) || /^quantitativ/i.test(r.t)) continue;   // un rimando alla nota rimasto da solo
        if (r.celle.length === 1 && r.t.length <= 80 && !/[€]/.test(r.t) && !/\d+,\d\d/.test(r.t) && /^[A-ZÀ-Ù]/.test(r.t)) { gruppo = r.t; continue; }
        if (/\d+,\d\d|€/.test(r.t)) out.ignorate.push(r.t);
      } else {
        if (/^(luogo e data|firma)/i.test(r.t)) { modo = 'fine'; break; }
        const stacco = prevY != null && prevY - r.y > Math.max(prevH, r.h) * 1.7;
        if (!sez.length || stacco) sez.push({ titolo: r.t, righe: [] });
        else sez[sez.length - 1].righe.push(r.t);
        prevY = r.y; prevH = r.h;
      }
    }
    if (modo === 'fine') break;
  }
  out.voci.forEach(v => { v.magg = legenda[v.marca] || ''; delete v.marca; });
  out.condizioni = sez.filter(s => s.righe.length).map((s, i) => `${i + 1}. ${s.titolo.replace(/^\d+\s*[.)]\s*/, '')}\n${spazi(s.righe.join(' ').replace(/-\s+(?=[a-zà-ù])/g, ''))}`).join('\n\n');
  if (out.notaImprevisti) out.notaImprevisti = frase(out.notaImprevisti);
  return out;
}

/** "IN CASO DI IMPREVISTI, … SARA’ ADDEBITATO …" → "In caso di imprevisti, … sarà addebitato … ." */
function frase(t) {
  let s = t;
  if (s === s.toUpperCase()) s = s.toLowerCase().replace(/\b(sara|potra|verra|sara)[’']/g, (m, p) => p.slice(0, -1) + 'à').replace(/^./, c => c.toUpperCase());
  return /[.!]$/.test(s) ? s : s + '.';
}

/**
 * Confronta il listino letto con quello che usi ora. Le voci che già c'erano tengono il loro codice
 * (così preventivi e lavori vecchi restano collegati). Ritorna il nuovo listino e le differenze.
 */
export function confronta(attuale, letto, idNuovo = () => 'v' + Math.random().toString(36).slice(2, 9)) {
  const vecchie = [...(attuale.voci || [])], usate = new Set();
  const k = v => chiave(v.nome) + '|' + chiave(v.variante);
  const trova = n => {
    let v = vecchie.find(o => !usate.has(o.id) && k(o) === k(n));
    if (!v) { // stessa voce con il dettaglio cambiato: solo se non ci sono dubbi
      const pari = vecchie.filter(o => !usate.has(o.id) && chiave(o.nome) === chiave(n.nome));
      if (pari.length === 1 && letto.voci.filter(x => chiave(x.nome) === chiave(n.nome)).length === 1) v = pari[0];
    }
    if (!v) { // lettere che il PDF non fa leggere (es. «chiama» per «chiamata»): stesso inizio e stesso dettaglio
      const kn = chiave(n.nome);
      const pari = kn.length >= 6 ? vecchie.filter(o => !usate.has(o.id) && chiave(o.variante) === chiave(n.variante) && (chiave(o.nome).startsWith(kn) || kn.startsWith(chiave(o.nome)))) : [];
      if (pari.length === 1) v = pari[0];
    }
    return v;
  };
  const cambiati = [], nuove = [], voci = [];
  for (const n of letto.voci) {
    const v = trova(n);
    if (v) {
      usate.add(v.id);
      const nv = { ...v, gruppo: n.gruppo, prezzo: n.prezzo, magg: n.magg || '' };
      if (chiave(v.variante) !== chiave(n.variante)) nv.variante = n.variante;
      if ((v.prezzo ?? null) !== (n.prezzo ?? null)) cambiati.push({ voce: nv, prima: v.prezzo ?? null });
      voci.push(nv);
    } else { const nv = { id: idNuovo(), gruppo: n.gruppo, nome: n.nome, variante: n.variante, prezzo: n.prezzo, unita: n.unita, magg: n.magg || '' }; nuove.push(nv); voci.push(nv); }
  }
  // la tariffa oraria serve ai lavori a ore: se nel PDF non c'è, la tengo
  const tolte = vecchie.filter(v => !usate.has(v.id) && v.id !== 'ora');
  vecchie.filter(v => !usate.has(v.id) && v.id === 'ora').forEach(v => voci.push(v));
  const listino = {
    ...attuale, voci,
    anno: letto.anno || attuale.anno,
    maggBlindato: letto.maggBlindato ?? attuale.maggBlindato,
    maggLuce: letto.maggLuce ?? attuale.maggLuce,
    urgenzaPct: letto.urgenzaPct ?? attuale.urgenzaPct,
    minimi: letto.minimi?.length ? letto.minimi : (attuale.minimi || []),
    notaMinimi: letto.minimi?.length ? letto.notaMinimi : (attuale.notaMinimi || ''),
  };
  const altro = [];
  for (const [c, l, suf] of [['anno', 'Anno', ''], ['maggBlindato', 'Maggiorazione blindati', ' €/pz'], ['maggLuce', 'Maggiorazione posa in luce', ' €/pz'], ['urgenzaPct', 'Maggiorazione urgenza', '%']])
    if (listino[c] !== attuale[c]) altro.push({ l, prima: attuale[c], dopo: listino[c], suf });
  const mk = m => (m || []).map(c => `${c.categoria}:${c.min}:${c.magg}`).join('|');
  if (mk(listino.minimi) !== mk(attuale.minimi)) altro.push({ l: 'Quantitativi minimi', prima: (attuale.minimi || []).length ? 'cambiati' : 'nessuno', dopo: listino.minimi.map(c => `${c.categoria} ${c.min} pz +${c.magg} €`).join(', '), suf: '' });
  return { listino, cambiati, nuove, tolte, altro };
}
