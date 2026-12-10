// Resolves the reporting period (a run of months) from the query string,
// falling back to what the user picked last time (kept in the session).
const { monthKey, monthLabel } = require('../helpers/format');

const PRESETS = [
  ['1', 'Bulan ini'],
  ['3', '3 bln'],
  ['6', '6 bln'],
  ['12', '12 bln'],
  ['y', 'Tahun ini'],
  ['all', 'Semua'],
];

function fromPreset(key, months) {
  const n = months.length;
  let e = months.indexOf(monthKey(new Date()));
  if (e < 0) e = n - 1;
  let f;
  if (key === 'all') { f = 0; e = n - 1; }
  else if (key === 'y') { const y = months[e].slice(0, 4); f = months.findIndex((m) => m.startsWith(y)); }
  else f = Math.max(0, e - (+key || 12) + 1);
  return { from: months[f], to: months[e] };
}

function resolvePeriod(req, months) {
  const q = req.query;
  const saved = req.session.period || { preset: '12' };
  let p;
  if (q.preset && PRESETS.some(([k]) => k === q.preset)) p = { preset: q.preset };
  else if (/^\d{4}-\d\d$/.test(q.from || '') && /^\d{4}-\d\d$/.test(q.to || '')) p = { preset: '', from: q.from, to: q.to };
  else p = saved;
  req.session.period = p;

  let { from, to } = p.preset ? fromPreset(p.preset, months) : p;
  if (!months.includes(from)) from = months[0];
  if (!months.includes(to)) to = months.at(-1);
  if (from > to) [from, to] = [to, from];
  const list = months.filter((m) => m >= from && m <= to);
  return {
    preset: p.preset,
    from,
    to,
    months: list,
    presets: PRESETS,
    options: months.map((m) => ({ value: m, label: monthLabel(m) })),
  };
}

module.exports = { resolvePeriod };
