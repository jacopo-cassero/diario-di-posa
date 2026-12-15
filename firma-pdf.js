// PDF firmato dal cliente tramite link: timbro in fondo a ogni pagina + pagina «Accettazione e firma».
// Lo usano sia la pagina del cliente (firma.html, per la sua copia) sia l'app del titolare (copia salvata):
// stessi dati in entrata → stesso documento.

const winAnsi = t => String(t || '').replace(/[‘’]/g, "'").replace(/[“”«»]/g, '"').replace(/[–—]/g, '-').replace(/…/g, '...').replace(/[^\x20-\x7E -ÿ€]/g, '');
export const quandoIt = iso => new Date(iso).toLocaleString('it-IT', { timeZone: 'Europe/Rome', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
export async function sha256(bytes) { const h = await crypto.subtle.digest('SHA-256', bytes); return [...new Uint8Array(h)].map(b => b.toString(16).padStart(2, '0')).join(''); }
export const jpegDaDataUrl = d => Uint8Array.from(atob(String(d).split(',')[1] || ''), c => c.charCodeAt(0));

/**
 * bytes: PDF originale · titolo · firmatario · firmato (ISO) · hash (SHA-256 dell'originale) · firmaJpeg (Uint8Array) · azienda (chi ha mandato il link)
 */
export const testoFattura = f => !f ? [] : [f.intestatario, `${/^\d{11}$/.test(f.codice || '') ? 'P. IVA' : 'C.F.'} ${f.codice}`, [f.indirizzo, [f.cap, f.citta, f.provincia ? `(${f.provincia})` : ''].filter(Boolean).join(' ')].filter(Boolean).join(', '), f.email && `Email: ${f.email}`, f.sdi && `Codice SDI / PEC: ${f.sdi}`].filter(Boolean);
export async function pdfFirmatoLink(bytes, { titolo, firmatario, firmato, hash, firmaJpeg, azienda, fattura = null }) {
  const { PDFDocument, StandardFonts, rgb } = await import('./vendor/pdf-lib/pdf-lib.esm.min.js');
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const font = await doc.embedFont(StandardFonts.Helvetica), bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const quando = quandoIt(firmato), cod = hash.slice(0, 4).toUpperCase() + '-' + hash.slice(4, 8).toUpperCase();
  const piede = winAnsi(`Accettato e firmato da ${firmatario} il ${quando} - cod. ${cod}`);
  for (const pg of doc.getPages()) { const { width } = pg.getSize(); pg.drawText(piede, { x: 28, y: 12, size: 7, font, color: rgb(0.35, 0.35, 0.35), maxWidth: width - 56 }); }
  const pg = doc.addPage([595.28, 841.89]); let y = 780; const X = 56;
  const riga = (t, o = {}) => { pg.drawText(winAnsi(t), { x: X, y, size: o.size || 11, font: o.bold ? bold : font, color: rgb(0.1, 0.1, 0.1), maxWidth: 483, lineHeight: (o.size || 11) * 1.35 }); y -= o.gap || 20; };
  riga('ACCETTAZIONE E FIRMA', { size: 18, bold: true, gap: 34 });
  riga(`Documento: ${titolo}`, { bold: true });
  riga(`Firmato da: ${firmatario}`);
  riga(`Data e ora: ${quando}`, { gap: 30 });
  riga('Firma:', { bold: true, gap: 8 });
  const img = await doc.embedJpg(firmaJpeg); const sc = Math.min(260 / img.width, 110 / img.height);
  pg.drawRectangle({ x: X, y: y - 118, width: 276, height: 122, borderColor: rgb(0.75, 0.75, 0.75), borderWidth: 0.6 });
  pg.drawImage(img, { x: X + 8, y: y - 114 + (110 - img.height * sc) / 2, width: img.width * sc, height: img.height * sc }); y -= 150;
  const tf = testoFattura(fattura);
  if (tf.length) { riga('Dati per la fattura:', { size: 10, bold: true, gap: 14 }); tf.forEach(t => riga(t, { size: 10, gap: 14 })); y -= 10; }
  riga('Impronta del documento originale (SHA-256):', { size: 9, bold: true, gap: 13 });
  riga(hash, { size: 8.5, gap: 28 });
  pg.drawText(winAnsi(`Firma elettronica semplice apposta dal Cliente tramite un link personale inviato da ${azienda || 'l\'installatore'}, valido per questo solo documento e utilizzabile una sola volta. Data e ora sono registrate dal server al momento della firma. L'impronta permette di controllare che il documento firmato sia identico a quello inviato.`),
    { x: X, y, size: 8.5, font, color: rgb(0.35, 0.35, 0.35), maxWidth: 483, lineHeight: 12 });
  doc.setTitle(winAnsi(titolo + ' - firmato'));
  return await doc.save();
}
