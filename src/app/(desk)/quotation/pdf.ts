// Branded A4 quotation PDF, generated in the browser with pdf-lib.
// Layout is a faithful port of the original quotation-pdf.js.
import { BANK_DETAILS, daysFor, money, type Quote } from './model';

function pdfSafe(value: unknown) {
  return String(value ?? '')
    .replace(/[\u2010-\u2015]/g, '-').replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201c\u201d]/g, '"').replace(/[\u00b7]/g, ' / ')
    .replace(/[^\x20-\x7e\n]/g, ' ').trim();
}

export async function buildQuotationPdf(q: Quote): Promise<{ bytes: Uint8Array; filename: string }> {
  const { PDFDocument, StandardFonts, rgb } = await import('pdf-lib');
  const pdf = await PDFDocument.create();
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const logo = await pdf.embedPng(await (await fetch('/mesa-logo.png')).arrayBuffer());
  type Font = typeof regular;
  type Color = ReturnType<typeof rgb>;
  const C = { red: rgb(0.73, 0.07, 0.16), navy: rgb(0.13, 0.21, 0.25), ink: rgb(0.17, 0.23, 0.27), muted: rgb(0.38, 0.44, 0.48), light: rgb(0.94, 0.95, 0.96), rule: rgb(0.82, 0.85, 0.87), white: rgb(1, 1, 1) };
  const W = 595.28, H = 841.89, L = 44, R = 551, width = R - L;
  const m = q.fields;
  let page = pdf.addPage([W, H]);
  let y = H - 47;
  const newPage = () => { page = pdf.addPage([W, H]); y = H - 47; };
  const draw = (value: unknown, x: number, baseline: number, size = 8, font: Font = regular, color: Color = C.ink) => {
    const str = pdfSafe(value);
    if (str) page.drawText(str, { x, y: baseline, size, font, color });
  };
  const right = (value: unknown, x: number, baseline: number, size = 8, font: Font = regular, color: Color = C.ink) => {
    const str = pdfSafe(value);
    draw(str, x - font.widthOfTextAtSize(str, size), baseline, size, font, color);
  };
  const rule = (at: number, color: Color = C.rule, thickness = 0.7) => page.drawLine({ start: { x: L, y: at }, end: { x: R, y: at }, color, thickness });
  const box = (x: number, top: number, w: number, h: number, color: Color) => page.drawRectangle({ x, y: top - h, width: w, height: h, color });
  const wrap = (value: unknown, maxWidth: number, size = 8, font: Font = regular) => {
    const rows: string[] = [];
    for (const para of pdfSafe(value).split('\n')) {
      let line = '';
      for (const word of para.split(/\s+/).filter(Boolean)) {
        const trial = line ? line + ' ' + word : word;
        if (font.widthOfTextAtSize(trial, size) > maxWidth && line) { rows.push(line); line = word; } else line = trial;
      }
      rows.push(line);
    }
    return rows;
  };
  const ensure = (height: number) => { if (y - height < 66) newPage(); };
  const paragraph = (value: unknown, x = L, maxWidth = width, size = 8, leading = 12) => {
    for (const row of wrap(value, maxWidth, size)) { ensure(leading + 6); draw(row, x, y, size); y -= leading; }
  };
  const label = (value: string, x: number, at: number) => draw(value.toUpperCase(), x, at, 6.7, bold, C.muted);
  const section = (value: string) => { ensure(38); y -= 12; draw(value.toUpperCase(), L, y, 9, bold, C.navy); y -= 14; rule(y); y -= 16; };
  const date = (value: string) => {
    if (!value) return 'Date to confirm';
    const d = new Date(value + 'T00:00:00Z');
    return Number.isFinite(d.getTime()) ? d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }) : value;
  };
  const scheduleHeader = () => {
    box(L, y, width, 26, C.navy);
    draw('DATES / LOCATION', L + 7, y - 17, 6.5, bold, C.white);
    draw('SERVICE DESCRIPTION', L + 118, y - 17, 6.5, bold, C.white);
    right('QTY', L + 322, y - 17, 6.2, bold, C.white);
    right('DAYS', L + 353, y - 17, 6.2, bold, C.white);
    right('UNIT / USD', L + 428, y - 17, 6.2, bold, C.white);
    right('AMOUNT / USD', R - 6, y - 17, 6.2, bold, C.white);
    y -= 26;
  };

  // Letterhead
  page.drawImage(logo, { x: L, y: H - 107, width: 180, height: 56 });
  right('Meydan Grandstand.', R, H - 47, 7, regular, C.muted);
  right('6th Floor, Meydan Road, Nad Al Sheba.', R, H - 60, 7, regular, C.muted);
  right('Dubai, U.A.E.', R, H - 73, 7, regular, C.muted);
  right('info@mesa-risk.com', R, H - 86, 7, bold, C.red);
  right('+971 567 505 026  /  www.mesa-risk.com', R, H - 99, 7, regular, C.muted);
  y = H - 126;
  draw('M I D D L E  E A S T  S E C U R I T Y  A D V I S O R Y  L . L . C - F Z', L, y, 7.1, bold, C.red);
  y -= 16; rule(y, C.red, 1.7); y -= 24;
  draw('C O M M E R C I A L  P R O P O S A L   /   U S D', L, y, 7, bold, C.red);
  right(m.number || 'Reference to confirm', R, y, 8, bold, C.navy);
  y -= 19;
  for (const row of wrap(m.title || 'Services Proposal', 340, 17, bold)) { draw(row, L, y, 17, bold, C.navy); y -= 21; }
  right('Issued ' + date(m.issued), R, y + 17, 7.5, regular, C.muted);
  right('Valid until ' + date(m.valid), R, y + 4, 7.5, regular, C.muted);
  y -= 8;

  // Client / mission panel
  const missionRows = wrap(m.mission || 'To confirm', 226, 8.5, bold);
  const clientRows = wrap(m.client || 'To confirm', 226, 10, bold);
  const panelH = Math.max(74, 47 + Math.max(clientRows.length * 12, missionRows.length * 12));
  box(L, y, width, panelH, C.light); box(L, y, 2.5, panelH, C.red);
  label('Prepared for', L + 16, y - 17); label('Mission details', L + width / 2 + 4, y - 17);
  clientRows.forEach((row, i) => draw(row, L + 16, y - 37 - i * 12, 10, bold, C.navy));
  draw('Attn: ' + pdfSafe(m.attention || 'To confirm'), L + 16, y - panelH + 14, 7.5);
  missionRows.forEach((row, i) => draw(row, L + width / 2 + 4, y - 37 - i * 12, 8.5, bold, C.navy));
  y -= panelH + 18;

  // Schedule
  section('01  /  Service schedule'); scheduleHeader();
  let total = 0, missing = false;
  for (const [index, l] of q.lines.entries()) {
    const days = daysFor(l), qty = Number(l.qty) || 0, rate = l.rate === '' ? null : Number(l.rate);
    const lineAmount = rate === null ? null : rate * qty * days;
    if (lineAmount !== null && Number.isFinite(lineAmount)) total += lineAmount; else missing = true;
    const dates = (l.periods || []).filter(p => p.start).map(p => date(p.start) + (p.end && p.end !== p.start ? ' - ' + date(p.end) : '')).join('; ') || 'Dates to confirm';
    const places = [...(l.countries || []), ...(l.cities || []).map(v => v.city)].filter(Boolean).join(', ') || 'Location to confirm';
    const description = [l.category, l.description].filter(Boolean).join(' / ') || 'Service to confirm';
    const details = ['Line ' + (index + 1), l.detail, l.hours ? 'Hours included: ' + l.hours : '', l.extraHour ? 'Extra hour: USD ' + money(l.extraHour) : '', l.extraKm ? 'Extra km: USD ' + money(l.extraKm) : ''].filter(Boolean).join('  /  ');
    const left = [...wrap(dates, 105, 7.2, bold), ...wrap(places, 105, 7.1)];
    const descRows = wrap(description, 194, 8, bold);
    const middle = [...descRows, ...wrap(details, 194, 7)];
    const rowH = Math.max(52, 16 + Math.max(left.length, middle.length) * 10);
    if (y - rowH < 84) { newPage(); draw('SERVICE SCHEDULE / CONTINUED', L, y, 9, bold, C.navy); y -= 22; scheduleHeader(); }
    if (index % 2 === 1) box(L, y, width, rowH, rgb(0.975, 0.979, 0.982));
    const yy = y - 15;
    left.forEach((row, i) => draw(row, L + 4, yy - i * 10, i === 0 ? 7.2 : 7.1, i === 0 ? bold : regular, i === 0 ? C.navy : C.muted));
    middle.forEach((row, i) => { const isDesc = i < descRows.length; draw(row, L + 118, yy - i * 10, isDesc ? 8 : 7, isDesc ? bold : regular, isDesc ? C.navy : C.muted); });
    right(qty, L + 322, yy, 7.7); right(days, L + 353, yy, 7.7);
    right(rate === null ? 'TBC' : money(rate), L + 428, yy, 7.7);
    right(lineAmount === null ? 'TBC' : money(lineAmount), R - 5, yy, 7.7);
    y -= rowH; rule(y);
  }
  if (!q.lines.length) { paragraph('No services entered.'); missing = true; }
  const scheduleEndPage = page;
  ensure(73); y -= 17;
  right('Subtotal', R - 118, y, 8, regular, C.ink); right('USD ' + money(total), R, y, 8, bold, C.navy); y -= 14;
  box(R - 212, y, 212, 33, C.red); draw('Total quotation', R - 202, y - 21, 9, regular, C.white);
  right((missing ? 'From priced items  ' : '') + 'USD ' + money(total), R - 9, y - 21, 9, bold, C.white); y -= 43;
  if (missing) { draw('One or more service prices are still to be confirmed.', L, y, 7.3, regular, C.red); y -= 12; }

  // Contractual details start on a fresh page when the schedule and total fit together.
  if (page === scheduleEndPage) newPage();
  section('Service notes'); paragraph(q.notes || 'None stated.'); y -= 5;
  section('Terms & conditions');
  for (const item of (q.terms || 'None stated.').split(/\n\s*\n|\n/).map(v => v.trim()).filter(Boolean)) {
    ensure(32); draw('-', L + 5, y, 8, bold, C.red);
    for (const row of wrap(item, 475, 8)) { ensure(13); draw(row, L + 16, y, 8); y -= 12; }
    y -= 7;
  }
  if (q.cancellation) { ensure(38); paragraph('Cancellation. ' + q.cancellation, L + 16, 475, 8, 12); }
  y -= 9;
  const paymentRows = wrap(q.payment || 'To confirm', width - 24, 8);
  const paymentH = Math.max(66, 42 + paymentRows.length * 11); ensure(paymentH + 14);
  box(L, y, width, paymentH, C.light); draw('PAYMENT TERMS', L + 12, y - 18, 9, bold, C.navy);
  page.drawLine({ start: { x: L + 12, y: y - 25 }, end: { x: R - 12, y: y - 25 }, color: C.rule, thickness: 0.6 });
  paymentRows.forEach((row, i) => draw(row, L + 12, y - 42 - i * 11, 8)); y -= paymentH + 14;
  if (q.includeBank) {
    ensure(136); box(L, y, width, 132, C.light); box(L, y, 2.5, 132, C.red);
    draw('PAYMENT DETAILS', L + 15, y - 19, 9, bold, C.navy);
    page.drawLine({ start: { x: L + 15, y: y - 27 }, end: { x: R - 15, y: y - 27 }, color: C.rule, thickness: 0.6 });
    draw('Make all payments payable to:', L + 15, y - 43, 7.5);
    BANK_DETAILS.split('\n').forEach((entry, i) => {
      const split = entry.indexOf(':');
      if (split < 0) return;
      draw(entry.slice(0, split + 1), L + 15, y - 59 - i * 13, 7.6, bold, C.navy);
      draw(entry.slice(split + 1).trim(), L + 116, y - 59 - i * 13, 7.6);
    });
    y -= 148;
  }
  ensure(65); label('Prepared by', L, y); label('Client acceptance', L + 260, y); y -= 21;
  draw(m.prepared || 'MESA Operations', L, y, 8, bold, C.navy);
  page.drawLine({ start: { x: L + 260, y: y - 5 }, end: { x: R, y: y - 5 }, color: C.rule, thickness: 0.8 });
  draw('Name / signature / date', L + 260, y - 19, 7, regular, C.muted);

  // Footer on every page
  pdf.getPages().forEach((p, i) => {
    p.drawLine({ start: { x: L, y: 46 }, end: { x: R, y: 46 }, color: C.red, thickness: 1.4 });
    p.drawText('M E S A', { x: L, y: 26, size: 13, font: bold, color: C.red });
    const footer = pdfSafe('Middle East Security Advisory L.L.C-FZ  /  ' + (m.number || 'Quotation') + '  /  ' + (i + 1) + ' of ' + pdf.getPageCount());
    p.drawText(footer, { x: R - regular.widthOfTextAtSize(footer, 6.4), y: 29, size: 6.4, font: regular, color: C.muted });
  });
  pdf.setTitle(pdfSafe((m.number || 'MESA') + ' - ' + (m.title || 'Quotation')));
  pdf.setAuthor('Middle East Security Advisory L.L.C-FZ');
  return { bytes: await pdf.save(), filename: (m.number || 'MESA-quotation').replace(/[^a-z0-9_-]/gi, '-') + '.pdf' };
}
