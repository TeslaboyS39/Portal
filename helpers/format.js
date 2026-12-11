// Formatting and parsing helpers shared by controllers, services and views.
// Locale-free helpers are exported directly; everything that prints words,
// dates or grouped numbers comes from make(lang), one formatter per language.

const MINUS = '−';
const pad = (n) => String(n).padStart(2, '0');
const monthKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
const dayKey = (d) => `${monthKey(d)}-${pad(d.getDate())}`;
/** Value for <input type="datetime-local">. */
const localInput = (d) => `${dayKey(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}`;

const LOCALES = {
  en: {
    tag: 'en-GB',
    numTag: 'en-US',
    dec: '.',
    months: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
    mon: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
    days: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
    units: [[1e9, 'B', ''], [1e6, 'M', ''], [1e3, 'K', '']],
    timeSep: ':',
  },
  id: {
    tag: 'id-ID',
    numTag: 'id-ID',
    dec: ',',
    months: ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'],
    mon: ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'],
    days: ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'],
    units: [[1e9, 'M', ' '], [1e6, 'jt', ' '], [1e3, 'rb', ' ']],
    timeSep: '.',
  },
};

const cache = new Map();

/** Formatter bound to one language ('en' or 'id'). */
function make(lang) {
  if (cache.has(lang)) return cache.get(lang);
  const C = LOCALES[lang] || LOCALES.en;
  const nf = new Intl.NumberFormat(C.numTag, { maximumFractionDigits: 0 });
  const dec = (v, digits) => v.toFixed(digits).replace('.', C.dec);

  const monthLabel = (k) => `${C.mon[+k.slice(5) - 1]} ${k.slice(2, 4)}`;
  const monthLong = (k) => `${C.months[+k.slice(5) - 1]} ${k.slice(0, 4)}`;

  /** Compact amount: 1.2M / 350K (en), 1,2 jt / 350 rb (id). */
  function short(v) {
    const a = Math.abs(v), s = v < 0 ? MINUS : '';
    for (const [n, unit, sp] of C.units) {
      if (a >= n) return s + (n === 1e3 ? Math.round(a / n) : dec(a / n, 1)) + sp + unit;
    }
    return s + Math.round(a);
  }

  const F = {
    lang,
    MINUS,
    MONTHS: C.months,
    MON: C.mon,
    DAYS: C.days,
    pad,
    monthKey,
    dayKey,
    localInput,
    monthLabel,
    monthLong,
    periodLabel: (months) => {
      if (!months.length) return '';
      return months.length === 1 ? monthLong(months[0]) : `${monthLabel(months[0])} – ${monthLabel(months.at(-1))}`;
    },
    dec,
    num: (v) => nf.format(Math.round(v)),
    rp: (v) => (v < 0 ? MINUS : '') + 'Rp' + nf.format(Math.abs(Math.round(v))),
    signed: (v) => (v < 0 ? MINUS : '+') + nf.format(Math.abs(Math.round(v))),
    short,
    pct: (v, digits = 0) => (v < 0 ? MINUS : '') + dec(Math.abs(v), digits) + '%',
    dateLong: (d) => d.toLocaleDateString(C.tag, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }),
    dateShort: (d) => d.toLocaleDateString(C.tag, { day: 'numeric', month: 'short', year: 'numeric' }),
    dateTiny: (d) => d.toLocaleDateString(C.tag, { day: 'numeric', month: 'short' }),
    time: (d) => `${pad(d.getHours())}${C.timeSep}${pad(d.getMinutes())}`,
    parseAmount,
    esc,
  };
  cache.set(lang, F);
  return F;
}

/**
 * Parses friendly amounts in either language: 50000, 50.000, 50,000, 50rb, 50k,
 * 1,5jt, 1.5m, Rp 2.500.000. Returns NaN when the text is not an amount.
 * A lone separator followed by exactly three digits is a thousands separator;
 * otherwise the last separator is the decimal point.
 */
function parseAmount(input) {
  let s = String(input ?? '').toLowerCase().replace(/\s|rp|idr/g, '');
  let mul = 1;
  const m = s.match(/(juta|jt|ribu|rb|k|mio|mn|m)$/);
  if (m) {
    mul = /^(juta|jt|mio|mn|m)$/.test(m[1]) ? 1e6 : 1e3;
    s = s.slice(0, -m[1].length);
  }
  if (!/^[\d.,]+$/.test(s) || !/\d/.test(s)) return NaN;
  const seps = s.match(/[.,]/g) || [];
  if (seps.length) {
    const last = Math.max(s.lastIndexOf('.'), s.lastIndexOf(','));
    const kinds = new Set(seps);
    const thousandsOnly = kinds.size === 1 && (seps.length > 1 || /^\d{3}$/.test(s.slice(last + 1)));
    if (thousandsOnly) s = s.replace(/[.,]/g, '');
    else s = s.slice(0, last).replace(/[.,]/g, '') + '.' + s.slice(last + 1);
  }
  if (!/^\d+(\.\d+)?$/.test(s)) return NaN;
  return Math.round(parseFloat(s) * mul * 100) / 100;
}

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

module.exports = { make, MINUS, pad, monthKey, dayKey, localInput, parseAmount, esc };
