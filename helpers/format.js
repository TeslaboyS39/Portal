// Formatting and parsing helpers shared by controllers, services and views.

const BLN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

const nf = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 });
const MINUS = '−';

const pad = (n) => String(n).padStart(2, '0');
const monthKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
const dayKey = (d) => `${monthKey(d)}-${pad(d.getDate())}`;
const monthLabel = (k) => `${BLN[+k.slice(5) - 1]} ${k.slice(2, 4)}`;
const monthLong = (k) => `${BULAN[+k.slice(5) - 1]} ${k.slice(0, 4)}`;
const periodLabel = (months) => {
  if (!months.length) return '';
  return months.length === 1 ? monthLong(months[0]) : `${monthLabel(months[0])} – ${monthLabel(months.at(-1))}`;
};

const num = (v) => nf.format(Math.round(v));
const rp = (v) => (v < 0 ? MINUS : '') + 'Rp' + nf.format(Math.abs(Math.round(v)));
const signed = (v) => (v < 0 ? MINUS : '+') + nf.format(Math.abs(Math.round(v)));

/** Compact rupiah: 1,2 jt / 350 rb / 2,4 M. */
function short(v) {
  const a = Math.abs(v), s = v < 0 ? MINUS : '';
  if (a >= 1e9) return s + (a / 1e9).toFixed(1).replace('.', ',') + ' M';
  if (a >= 1e6) return s + (a / 1e6).toFixed(1).replace('.', ',') + ' jt';
  if (a >= 1e3) return s + Math.round(a / 1e3) + ' rb';
  return s + Math.round(a);
}

const pct = (v, digits = 0) => (v < 0 ? MINUS : '') + Math.abs(v).toFixed(digits).replace('.', ',') + '%';

const dateLong = (d) => d.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const dateShort = (d) => d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
const dateTiny = (d) => d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });
const time = (d) => `${pad(d.getHours())}.${pad(d.getMinutes())}`;
/** Value for <input type="datetime-local">. */
const localInput = (d) => `${dayKey(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}`;

/**
 * Parses friendly amounts: 50000, 50.000, 50rb, 1,5jt, Rp 2.500.000.
 * Returns NaN when the text is not an amount.
 */
function parseAmount(input) {
  let s = String(input ?? '').toLowerCase().replace(/\s|rp/g, '');
  let mul = 1;
  const m = s.match(/(jt|juta|rb|ribu|k)$/);
  if (m) {
    mul = m[1].startsWith('j') ? 1e6 : 1e3;
    s = s.slice(0, -m[1].length);
  }
  s = s.replace(/\./g, '').replace(',', '.');
  if (!/^\d+(\.\d+)?$/.test(s)) return NaN;
  return Math.round(parseFloat(s) * mul * 100) / 100;
}

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

module.exports = {
  esc,
  BLN, BULAN, HARI, MINUS,
  pad, monthKey, dayKey, monthLabel, monthLong, periodLabel,
  num, rp, signed, short, pct,
  dateLong, dateShort, dateTiny, time, localInput,
  parseAmount,
};
