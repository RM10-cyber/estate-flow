const { Parser } = require('json2csv');
const PDFDocument = require('pdfkit');
const Property = require('../models/Property');
const Inquiry = require('../models/Inquiry');
const Viewing = require('../models/Viewing');
const asyncHandler = require('../utils/asyncHandler');

const day = (d) => (d ? new Date(d).toISOString().slice(0, 10) : '');
const kes = (n) => (n || n === 0 ? `KES ${Number(n).toLocaleString('en-KE')}` : '');

// Column definitions: label, value getter, relative PDF width.
const REPORTS = {
  properties: {
    title: 'Properties report',
    load: (filter) => Property.find(filter).sort({ createdAt: -1 }).populate('agent', 'name email').lean(),
    columns: [
      ['Title', (r) => r.title, 3],
      ['Type', (r) => r.type, 1.2],
      ['Status', (r) => r.status, 1.2],
      ['City', (r) => r.city, 1.3],
      ['Price (KES)', (r) => r.price, 1.5, kes],
      ['Beds', (r) => r.bedrooms, 0.6],
      ['Baths', (r) => r.bathrooms, 0.6],
      ['Area m2', (r) => r.area, 0.8],
      ['Featured', (r) => (r.featured ? 'yes' : 'no'), 0.8],
      ['Agent', (r) => r.agent?.name || '', 1.6],
      ['Created', (r) => day(r.createdAt), 1.1],
    ],
    summary: (rows) => `Total value of listings: ${kes(rows.reduce((a, r) => a + (r.price || 0), 0))}`,
  },
  inquiries: {
    title: 'Inquiries report',
    load: (filter) => Inquiry.find(filter).sort({ createdAt: -1 }).populate('property', 'title city').populate('agent', 'name').lean(),
    columns: [
      ['Date', (r) => day(r.createdAt), 1.1],
      ['Type', (r) => r.type, 1],
      ['Status', (r) => r.status, 1],
      ['Name', (r) => r.name, 1.5],
      ['Email', (r) => r.email, 2],
      ['Phone', (r) => r.phone, 1.3],
      ['Property', (r) => r.property?.title || '', 2.2],
      ['Offer (KES)', (r) => r.offerAmount ?? '', 1.4, kes],
      ['Agent', (r) => r.agent?.name || '', 1.3],
      ['Message', (r) => r.message, 3],
    ],
    summary: (rows) => {
      const offers = rows.filter((r) => r.offerAmount);
      return `Purchase interests: ${rows.filter((r) => r.type === 'purchase').length}, offers: ${offers.length}, `
        + `general messages: ${rows.filter((r) => r.type === 'general').length}`;
    },
  },
  viewings: {
    title: 'Viewings report',
    load: (filter) => Viewing.find(filter).sort({ startsAt: -1 })
      .populate('property', 'title city').populate('user', 'name email phone').populate('agent', 'name').lean(),
    columns: [
      ['Date', (r) => day(r.date), 1.1],
      ['Time', (r) => r.timeSlot, 1.1],
      ['Status', (r) => r.status, 1.1],
      ['Property', (r) => r.property?.title || '', 2.5],
      ['City', (r) => r.property?.city || '', 1.1],
      ['Client', (r) => r.user?.name || '', 1.5],
      ['Client email', (r) => r.user?.email || '', 2],
      ['Agent', (r) => r.agent?.name || '', 1.4],
      ['Fee (KES)', (r) => r.fee?.amount ?? 0, 1, kes],
      ['Payment', (r) => r.fee?.paymentStatus || 'none', 1],
      ['Receipt', (r) => r.fee?.mpesa?.receiptNumber || '', 1.2],
    ],
    summary: (rows) => {
      const paid = rows.filter((r) => r.fee?.paymentStatus === 'paid');
      return `Completed: ${rows.filter((r) => r.status === 'completed').length}, `
        + `viewing fees paid: ${paid.length} (${kes(paid.reduce((a, r) => a + (r.fee.amount || 0), 0))})`;
    },
  },
};

function buildFilter(entity, q) {
  const filter = {};
  const dateField = entity === 'viewings' ? 'startsAt' : 'createdAt';
  if (q.from || q.to) {
    filter[dateField] = {};
    if (q.from) filter[dateField].$gte = new Date(`${q.from}T00:00:00Z`);
    if (q.to) filter[dateField].$lte = new Date(`${q.to}T23:59:59.999Z`);
  }
  if (q.status) filter.status = q.status;
  if (q.type && entity !== 'viewings') filter.type = q.type;
  return filter;
}

// Prevent CSV/Excel formula injection from user-supplied text.
const safeCell = (v) => (typeof v === 'string' && /^[=+\-@\t\r]/.test(v) ? `'${v}` : v);

function sendCsv(res, def, rows, filename) {
  const parser = new Parser({
    fields: def.columns.map(([label, get]) => ({ label, value: (r) => safeCell(get(r) ?? '') })),
    withBOM: true,
  });
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}.csv"`);
  res.send(parser.parse(rows));
}

function sendPdf(res, def, rows, filename, filterText) {
  const doc = new PDFDocument({ size: 'A4', layout: 'landscape', margin: 36, bufferPages: true, info: { Title: def.title, Author: 'EstateFlow' } });
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}.pdf"`);
  doc.pipe(res);

  const left = doc.page.margins.left;
  const usable = doc.page.width - left - doc.page.margins.right;
  const totalWeight = def.columns.reduce((a, c) => a + c[2], 0);
  const widths = def.columns.map((c) => (c[2] / totalWeight) * usable);
  const bottom = () => doc.page.height - doc.page.margins.bottom - 20;

  // Brand header
  doc.rect(0, 0, doc.page.width, 64).fill('#0a0a0a');
  doc.fill('#fafaf9').font('Times-Roman').fontSize(24).text('EstateFlow', left, 20);
  doc.fill('#a1a1aa').font('Helvetica').fontSize(9)
    .text(`Generated ${new Date().toLocaleString('en-GB', { timeZone: 'Africa/Nairobi' })} (EAT)`, left, 30, { width: usable, align: 'right' });
  doc.fill('#0a0a0a').font('Times-Roman').fontSize(20).text(def.title, left, 82);
  doc.font('Helvetica').fontSize(9).fill('#52525b')
    .text(`${rows.length} record(s)${filterText ? ` | Filters: ${filterText}` : ''}`, left, doc.y + 2);
  if (rows.length) doc.text(def.summary(rows), left, doc.y + 2);
  doc.moveDown(0.8);

  const drawHeader = () => {
    const y = doc.y;
    doc.rect(left, y, usable, 18).fill('#18181b');
    let x = left;
    doc.font('Helvetica-Bold').fontSize(8).fill('#fafaf9');
    def.columns.forEach(([label], i) => {
      doc.text(label, x + 4, y + 5, { width: widths[i] - 8, height: 10, lineBreak: false, ellipsis: true });
      x += widths[i];
    });
    doc.y = y + 18;
  };

  drawHeader();
  rows.forEach((row, idx) => {
    if (doc.y + 16 > bottom()) { doc.addPage(); doc.y = doc.page.margins.top; drawHeader(); }
    const y = doc.y;
    if (idx % 2 === 0) doc.rect(left, y, usable, 16).fill('#f4f4f5');
    let x = left;
    doc.font('Helvetica').fontSize(7.5).fill('#18181b');
    def.columns.forEach(([, get, , fmt], i) => {
      const raw = get(row);
      const text = String((fmt ? fmt(raw) : raw) ?? '').replace(/\s+/g, ' ');
      doc.text(text, x + 4, y + 4.5, { width: widths[i] - 8, height: 9, lineBreak: false, ellipsis: true });
      x += widths[i];
    });
    doc.y = y + 16;
  });
  if (!rows.length) doc.font('Helvetica-Oblique').fontSize(10).fill('#71717a').text('No records match these filters.', left, doc.y + 10);

  // Page numbers
  const range = doc.bufferedPageRange();
  for (let i = range.start; i < range.start + range.count; i += 1) {
    doc.switchToPage(i);
    const bottomMargin = doc.page.margins.bottom;
    doc.page.margins.bottom = 0; // writing in the margin must not trigger an extra blank page
    doc.font('Helvetica').fontSize(8).fill('#a1a1aa')
      .text(`Page ${i + 1} of ${range.count}`, left, doc.page.height - bottomMargin + 12, { width: usable, align: 'right', lineBreak: false });
    doc.page.margins.bottom = bottomMargin;
  }
  doc.end();
}

// GET /api/reports/:entity?format=csv|pdf&from=&to=&status=&type=  (admin)
exports.generateReport = asyncHandler(async (req, res) => {
  const { entity } = req.params;
  const format = req.query.format || 'csv';
  const def = REPORTS[entity];
  const rows = await def.load(buildFilter(entity, req.query));
  const filename = `estateflow-${entity}-${new Date().toISOString().slice(0, 10)}`;
  const filterText = ['from', 'to', 'status', 'type'].filter((k) => req.query[k]).map((k) => `${k}=${req.query[k]}`).join(', ');
  if (format === 'pdf') sendPdf(res, def, rows, filename, filterText);
  else sendCsv(res, def, rows, filename);
});

exports.ENTITIES = Object.keys(REPORTS);
