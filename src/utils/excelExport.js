import ExcelJS from 'exceljs';

const time = (i) => { const m = 420 + i * 30, h = Math.floor(m / 60) % 24; return `${String(h % 12 || 12).padStart(2, '0')}:${String(m % 60).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`; };
const slots = Array.from({ length: 49 }, (_, i) => i);
const base = ['Date', 'Assign Department', 'Vehicle Number', 'Vehicle Type', 'Driver Name', 'Driver Contact', 'Vendor Name', 'Tour / W/S / Leave / Absence Status', 'User Name / Employee Name'];
const values = (e) => { const d = e.data; return [new Date(`${e.date}T00:00:00Z`), d.department, d.vehicle, d.type, d.driver, d.contact, d.vendor, d.status, d.employee]; };
const fill = (argb) => ({ type: 'pattern', pattern: 'solid', fgColor: { argb } });
const line = { style: 'thin', color: { argb: 'FFD0D5DD' } };

function addSheet(book, name, head, rows, { freeze = 0, widths = [] } = {}) {
  const ws = book.addWorksheet(name, { views: [{ state: 'frozen', ySplit: 1, xSplit: freeze }] });
  ws.addRow(head);
  rows.forEach((r) => ws.addRow(r));
  head.forEach((h, i) => { ws.getColumn(i + 1).width = widths[i] ?? Math.max(14, String(h).length + 4); });
  ws.eachRow((row, n) => row.eachCell({ includeEmpty: true }, (cell) => {
    cell.border = { top: line, left: line, bottom: line, right: line };
    if (n === 1) Object.assign(cell, { font: { bold: true, color: { argb: 'FFFFFFFF' } }, fill: fill('FF0F1F3D'), alignment: { wrapText: true, vertical: 'middle' } });
    else if (cell.value instanceof Date) cell.numFmt = 'dd-mmm-yyyy';
  }));
  ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: ws.rowCount, column: head.length } };
  return ws;
}
function addDistribution(book, entries) {
  const ws = addSheet(book, 'Original Distribution', [...base, ...slots.map(time)],
    entries.filter((e) => e.data.bookingStatus !== 'Cancelled').map((e) => [...values(e), ...slots.map((s) => (e.data.slots?.includes(s) ? 1 : null))]),
    { freeze: 3, widths: [13, 20, 18, 16, 20, 16, 14, 20, 24, ...slots.map(() => 9)] });
  ws.eachRow((row, n) => n > 1 && slots.forEach((s) => { const c = row.getCell(base.length + s + 1); if (c.value === 1) c.fill = fill('FF9DC3F7'); }));
}
export async function downloadReport(data, format, label) {
  const book = new ExcelJS.Workbook();
  if (format === 'full') {
    const summary = addSheet(book, 'Summary', ['Measure', 'Value'], data.totals, { widths: [34, 14] });
    summary.addRow([]); summary.addRow(['Period', label]);
  }
  addDistribution(book, data.entries);
  if (format === 'full') {
    const detail = (name, list) => addSheet(book, name, [...base, 'Booking Status', 'Hours', 'Remarks'],
      list.map((e) => [...values(e), e.data.bookingStatus, (e.data.slots ?? []).filter((s) => s < 48).length / 2, e.data.remarks]), { widths: [13, 20, 18, 16, 20, 16, 14, 20, 24, 16, 9, 30] });
    detail('Booking Details', data.bookings);
    const veh = addSheet(book, 'Vehicle-wise Report', ['Vehicle', 'Bookings', 'Hours', 'Utilisation'], data.vehicle);
    veh.getColumn(4).numFmt = '0.0%';
    for (const [name, key] of [['Department', 'department'], ['Vendor', 'vendor'], ['Driver', 'driver']]) {
      const ws = addSheet(book, `${name}-wise Report`, [name, 'Bookings', 'Vehicles', 'Hours'], data[key], { widths: [28] });
      if (data[key].length) ws.addRow(['Total', ...[1, null, 3].map((i) => (i ? data[key].reduce((n, r) => n + r[i], 0) : null))]).font = { bold: true };
    }
    detail('Cancelled Bookings', data.cancelled);
    detail('Leave and Absence', data.away);
    addSheet(book, 'Import History', ['File', 'Uploaded (UTC)', 'By', 'Total', 'New', 'Updated', 'Skipped', 'Failed'], data.imports.map(([f, at, ...rest]) => [f, new Date(at), ...rest]), { widths: [34, 18, 20] });
  }
  const url = URL.createObjectURL(new Blob([await book.xlsx.writeBuffer()]));
  const a = Object.assign(document.createElement('a'), { href: url, download: `vehicle-${format === 'full' ? 'management' : 'distribution'}-${label}.xlsx` });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
