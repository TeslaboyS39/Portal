// Every figure on the Ringkasan and Analitik pages, computed from a ledger
// (services/ledger.js) and a period (services/period.js).
const F = require('../helpers/format');

const BIG = 1e6;
const sum = (a, f = (t) => t.v) => a.reduce((s, t) => s + f(t), 0);
const inPeriod = (P) => (t) => t.m >= P.from && t.m <= P.to;

function median(a) {
  if (!a.length) return 0;
  const s = [...a].sort((x, y) => x - y), h = s.length >> 1;
  return s.length % 2 ? s[h] : (s[h - 1] + s[h]) / 2;
}

function groupBy(T, key) {
  const g = new Map();
  for (const t of T) {
    const k = t[key];
    const e = g.get(k) || { id: key === 'c' ? t.cid : t.pid, name: k, v: 0, n: 0 };
    e.v += t.v; e.n += 1;
    g.set(k, e);
  }
  return [...g.values()].sort((a, b) => b.v - a.v);
}

/** Average monthly expense over the last n complete months. */
function avgExpense(L, n) {
  const cur = F.monthKey(new Date());
  const A = L.months.filter((m) => m < cur).slice(-n);
  return A.length ? sum(A, (m) => L.pm[m].o) / A.length : 0;
}

/* ---------- Ringkasan ---------- */

function overview(L, P, group) {
  const A = P.months, T = L.tx.filter(inPeriod(P)), nm = A.length || 1;
  const I = T.filter((t) => t.ie), O = T.filter((t) => !t.ie);
  const inc = sum(I), exp = sum(O), net = inc - exp, rate = inc ? (net / inc) * 100 : 0;
  const key = group === 'parent' ? 'p' : 'c';
  const prevBal = L.bal[L.months[L.months.indexOf(A[0]) - 1]] ?? L.initial;
  const endBal = L.bal[A.at(-1)];
  const av6 = avgExpense(L, 6);
  const runway = av6 ? L.balance / av6 : 0;

  const finding = net >= 0
    ? `${F.periodLabel(A)}: kamu menyisihkan ${F.short(net)}, ${F.pct(rate)} dari pemasukan.`
    : `${F.periodLabel(A)}: pengeluaran melebihi pemasukan ${F.short(-net)}.`;

  const kpis = [
    { label: 'Pemasukan', value: F.rp(inc), note: `Rata-rata ${F.short(inc / nm)}/bln`, tone: 'in' },
    { label: 'Pengeluaran', value: F.rp(exp), note: `Rata-rata ${F.short(exp / nm)}/bln`, tone: 'out' },
    { label: 'Selisih', value: F.rp(net), note: `Saldo berubah ${F.short(endBal - prevBal)}` },
    { label: 'Rasio tabungan', value: F.pct(rate, 1), note: 'Selisih ÷ pemasukan' },
    { label: 'Dana bertahan', value: runway ? `${runway.toFixed(1).replace('.', ',')} bln` : '–', note: 'Saldo ÷ rata-rata keluar 6 bln' },
  ];

  const monthly = {
    labels: A.map(F.monthLabel),
    bars: [{ s: 'in', v: A.map((m) => L.pm[m].i) }, { s: 'out', v: A.map((m) => L.pm[m].o) }],
    lines: [{ s: 'ink', v: A.map((m) => L.pm[m].i - L.pm[m].o), dots: A.length < 40 }],
    tips: A.map((m) => {
      const p = L.pm[m];
      return `${F.monthLong(m)}\nMasuk ${F.rp(p.i)}\nKeluar ${F.rp(p.o)}\nSelisih ${F.rp(p.i - p.o)}`;
    }),
  };

  const balance = {
    labels: L.months.map(F.monthLabel),
    v: L.months.map((m) => L.bal[m]),
    hi: [L.months.indexOf(A[0]), L.months.indexOf(A.at(-1))],
    tips: L.months.map((m) => `${F.monthLong(m)}\nSaldo ${F.rp(L.bal[m])}`),
  };

  const bars = (list, total) => {
    const mx = list[0]?.v || 1;
    return list.map((e) => ({ ...e, w: (e.v / mx) * 100, share: total ? (e.v / total) * 100 : 0 }));
  };

  // Period stats
  const endDate = new Date(+A.at(-1).slice(0, 4), +A.at(-1).slice(5), 1);
  const startDate = new Date(+A[0].slice(0, 4), +A[0].slice(5) - 1, 1);
  const days = Math.max(1, (Math.min(Date.now(), endDate) - startDate) / 864e5);
  const big = O.reduce((a, t) => (t.v > (a?.v || 0) ? t : a), null);
  const freq = groupBy(O, 'c').sort((a, b) => b.n - a.n)[0];
  // The running month is still filling up, so it can't be the thriftiest.
  const curM = F.monthKey(new Date());
  const pe = A.filter((m) => m !== curM).map((m) => [m, L.pm[m].o]).filter((x) => x[1] > 0).sort((a, b) => b[1] - a[1]);
  const stats = [
    { label: 'Pengeluaran per hari', value: F.short(exp / days), note: `${F.num(O.length)} transaksi keluar` },
    { label: 'Transaksi terbesar', value: big ? F.short(big.v) : '–', note: big ? (big.n || big.c).slice(0, 48) : '', href: big ? `#tx-${big.id}` : null, txId: big?.id },
    { label: 'Paling sering dicatat', value: freq ? freq.name : '–', note: freq ? `${freq.n} kali` : '' },
    { label: 'Bulan paling boros', value: pe[0] ? F.monthLong(pe[0][0]) : '–', note: pe[0] ? F.short(pe[0][1]) : '' },
    { label: 'Bulan paling hemat', value: pe.length > 1 ? F.monthLong(pe.at(-1)[0]) : '–', note: pe.length > 1 ? F.short(pe.at(-1)[1]) : '' },
    { label: 'Rata-rata per transaksi', value: O.length ? F.short(exp / O.length) : '–', note: `Median ${O.length ? F.short(median(O.map((t) => t.v))) : '–'}` },
  ];

  // Category × month heat table (top 10 expense categories)
  const top = groupBy(O, key).slice(0, 10);
  const cell = {};
  for (const t of O) { const z = `${t[key]}|${t.m}`; cell[z] = (cell[z] || 0) + t.v; }
  const mx = Math.max(1, ...Object.values(cell));
  const heat = {
    months: A.map(F.monthLabel),
    rows: top.map((c) => ({
      id: c.id,
      name: c.name,
      total: c.v,
      cells: A.map((m) => { const v = cell[`${c.name}|${m}`] || 0; return { v, k: v / mx, tip: `${c.name} · ${F.monthLong(m)} · ${F.rp(v)}` }; }),
    })),
  };

  return {
    finding,
    balanceNow: L.balance,
    balanceEnd: endBal,
    kpis,
    monthly,
    balance,
    catOut: bars(groupBy(O, key), exp),
    catIn: bars(groupBy(I, key), inc),
    stats,
    heat,
  };
}

/* ---------- Analitik ---------- */

function recurring(L, P) {
  const i = L.months.indexOf(P.to);
  const win = L.months.slice(Math.max(0, i - 5), i + 1);
  const E = L.tx.filter((t) => !t.ie && t.v >= 25000 && win.includes(t.m));
  const by = {};
  for (const t of E) (by[t.c] || (by[t.c] = [])).push(t);
  const out = [];
  for (const [c, list] of Object.entries(by)) {
    const clusters = [];
    for (const t of [...list].sort((a, b) => a.v - b.v)) {
      const k = clusters.find((x) => Math.abs(t.v - x.c) / x.c <= 0.15);
      if (k) { k.t.push(t); k.c = median(k.t.map((z) => z.v)); } else clusters.push({ c: t.v, t: [t] });
    }
    for (const k of clusters) {
      const ms = new Set(k.t.map((t) => t.m));
      if (ms.size >= 3 && k.t.length <= ms.size * 1.5) {
        const last = k.t.reduce((a, t) => (t.dt > a.dt ? t : a));
        out.push({ c, cid: last.cid, amt: k.c, months: ms.size, last });
      }
    }
  }
  return { list: out.sort((a, b) => b.amt - a.amt), win };
}

const STOP = new Set(('orang tua via bri brimo briva bca mandiri jago gopay qris cash tunai bayar beli buat dan yang yg di ke dari untuk utk pake pakai tf transfer sama dll ini itu juga the and bulan periode fee atm tadi kemarin pagi siang sore malam aja udah sudah lagi jadi atau dengan dgn karena krn tokped shopee isi top total januari februari maret april mei juni juli agustus september oktober november desember jan feb mar apr jun jul agu agt aug sep sept okt oct nov des dec ptd').split(' '));

function keywords(O) {
  const m = {};
  for (const t of O) {
    const ws = new Set((t.n.toLowerCase().match(/\p{L}{3,}/gu) || []).filter((w) => !STOP.has(w)));
    for (const w of ws) { const e = m[w] || (m[w] = [0, 0]); e[0]++; e[1] += t.v; }
  }
  return Object.entries(m)
    .filter(([, e]) => e[0] >= 2)
    .map(([w, e]) => ({ w, n: e[0], v: e[1] }))
    .sort((a, b) => b.v - a.v)
    .slice(0, 24);
}

function calendar(O, A) {
  const today = new Date(); today.setHours(23, 59, 59);
  let end = new Date(+A.at(-1).slice(0, 4), +A.at(-1).slice(5), 0);
  if (end > today) end = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const periodStart = new Date(+A[0].slice(0, 4), +A[0].slice(5) - 1, 1);
  let start = periodStart;
  const lim = new Date(end); lim.setDate(lim.getDate() - 26 * 7 + 1);
  if (start < lim) start = lim;

  const day = {}, cnt = {};
  for (const t of O) { day[t.day] = (day[t.day] || 0) + t.v; cnt[t.day] = (cnt[t.day] || 0) + 1; }
  const vals = Object.entries(day).filter(([k]) => k >= F.dayKey(start) && k <= F.dayKey(end)).map((x) => x[1]).sort((a, b) => a - b);
  const p95 = vals[Math.floor(vals.length * 0.95)] || 1;

  const g0 = new Date(start); g0.setDate(g0.getDate() - ((g0.getDay() + 6) % 7));
  const weeks = [];
  const monthMarks = [];
  let lastM = '';
  for (let d = new Date(g0); d <= end || d.getDay() !== 1; d.setDate(d.getDate() + 1)) {
    const idx = Math.round((d - g0) / 864e5), w = Math.floor(idx / 7);
    if (!weeks[w]) weeks[w] = [];
    if (d < start || d > end) { weeks[w].push(null); continue; }
    if (F.monthKey(d) !== lastM && d.getDate() <= 7 && (d.getDay() === 1 || +d === +start)) {
      lastM = F.monthKey(d);
      monthMarks.push({ w, label: F.BLN[d.getMonth()] });
    }
    const k = F.dayKey(d), v = day[k] || 0;
    weeks[w].push({ v, lv: v ? Math.min(1, v / p95) : 0, tip: `${F.dateLong(d)}\n${v ? `${F.rp(v)} · ${cnt[k]} transaksi` : 'Tidak ada pengeluaran'}` });
  }
  return {
    weeks,
    monthMarks,
    label: `${F.dateShort(start)} – ${F.dateShort(end)}`,
    clipped: start > periodStart,
  };
}

function analytics(L, P, group, opts = {}) {
  const A = P.months, T = L.tx.filter(inPeriod(P));
  const O = T.filter((t) => !t.ie), I = T.filter((t) => t.ie);
  const exp = sum(O), inc = sum(I);
  const key = group === 'parent' ? 'p' : 'c';

  // Recurring bills vs everything else
  const R = recurring(L, P);
  const fixed = sum(R.list, (r) => r.amt);
  const avgOut = R.win.length ? sum(R.win, (m) => L.pm[m].o) / R.win.length : 0;
  const avgIn = R.win.length ? sum(R.win, (m) => L.pm[m].i) / R.win.length : 0;
  const variable = Math.max(0, avgOut - fixed);
  const left = Math.max(0, avgIn - avgOut);
  const splitTotal = Math.max(1, fixed + variable + left);
  const split = {
    parts: [
      { key: 'fixed', label: 'Tagihan rutin', v: fixed, share: (fixed / splitTotal) * 100 },
      { key: 'var', label: 'Pengeluaran lain', v: variable, share: (variable / splitTotal) * 100 },
      { key: 'left', label: 'Sisa', v: left, share: (left / splitTotal) * 100 },
    ],
    window: F.periodLabel(R.win),
    avgIn,
    avgOut,
  };

  // Versus the previous period of the same length
  const iF = L.months.indexOf(A[0]);
  const Pm = L.months.slice(Math.max(0, iF - A.length), iF);
  let compare = null, cmpTop = null;
  if (Pm.length) {
    const prevT = L.tx.filter((t) => t.m >= Pm[0] && t.m <= Pm.at(-1));
    const PO = prevT.filter((t) => !t.ie), PI = prevT.filter((t) => t.ie);
    const cur = {}, prv = {};
    O.forEach((t) => { cur[t[key]] = (cur[t[key]] || 0) + t.v; });
    PO.forEach((t) => { prv[t[key]] = (prv[t[key]] || 0) + t.v; });
    const rows = [...new Set([...Object.keys(cur), ...Object.keys(prv)])]
      .map((c) => ({ c, now: cur[c] || 0, prev: prv[c] || 0 }))
      .map((r) => ({ ...r, d: r.now - r.prev, pct: r.prev ? ((r.now - r.prev) / r.prev) * 100 : null }))
      .sort((a, b) => Math.abs(b.d) - Math.abs(a.d));
    cmpTop = rows.find((r) => r.d > 0);
    const po = sum(PO), pi = sum(PI);
    compare = {
      label: `${F.periodLabel(A)} dibanding ${F.periodLabel(Pm)}`,
      short: Pm.length < A.length ? Pm.length : 0,
      rows: rows.slice(0, 14),
      exp: { now: exp, prev: po, d: exp - po, pct: po ? ((exp - po) / po) * 100 : null },
      inc: { now: inc, prev: pi, d: inc - pi, pct: pi ? ((inc - pi) / pi) * 100 : null },
    };
  }

  // Trend and savings rate
  const ma = (f, i) => { const s = A.slice(Math.max(0, i - 2), i + 1); return sum(s, f) / s.length; };
  const trend = {
    labels: A.map(F.monthLabel),
    bars: [{ s: 'out', v: A.map((m) => L.pm[m].o) }],
    lines: [
      { s: 'ink', v: A.map((m, i) => ma((x) => L.pm[x].o, i)) },
      { s: 'in', v: A.map((m, i) => ma((x) => L.pm[x].i, i)) },
    ],
    tips: A.map((m, i) => `${F.monthLong(m)}\nKeluar ${F.rp(L.pm[m].o)}\nRata-rata keluar 3 bln ${F.rp(ma((x) => L.pm[x].o, i))}\nRata-rata masuk 3 bln ${F.rp(ma((x) => L.pm[x].i, i))}`),
  };
  const rateV = A.map((m) => { const p = L.pm[m]; return p.i ? Math.max(-200, ((p.i - p.o) / p.i) * 100) : (p.o ? -100 : 0); });
  const rate = {
    labels: A.map(F.monthLabel),
    bars: [{ s: 'signed', v: rateV }],
    fmt: 'pct',
    tips: A.map((m, i) => `${F.monthLong(m)}\nRasio tabungan ${F.pct(rateV[i])}${L.pm[m].i ? '' : ' (tanpa pemasukan)'}`),
  };

  // Calendar, weekday and day-of-month
  const OO = opts.noBig ? O.filter((t) => t.v < BIG) : O;
  const first = new Date(+A[0].slice(0, 4), +A[0].slice(5) - 1, 1);
  const last = new Date(Math.min(Date.now(), new Date(+A.at(-1).slice(0, 4), +A.at(-1).slice(5), 0, 23, 59).getTime()));
  const dc = Array(7).fill(0), domc = Array(31).fill(0);
  for (let d = new Date(first); d <= last; d.setDate(d.getDate() + 1)) { dc[d.getDay()]++; domc[d.getDate() - 1]++; }
  const dw = Array(7).fill(0), dm = Array(31).fill(0);
  OO.forEach((t) => { dw[t.dt.getDay()] += t.v; dm[t.dt.getDate() - 1] += t.v; });
  const ord = [1, 2, 3, 4, 5, 6, 0];
  const dav = ord.map((i) => (dc[i] ? dw[i] / dc[i] : 0));
  const dmx = Math.max(...dav);
  const dow = {
    labels: ord.map((i) => F.HARI[i].slice(0, 3)),
    bars: [{ s: 'out', v: dav, strong: dav.map((v) => v === dmx) }],
    tips: ord.map((i, k) => `${F.HARI[i]}\nRata-rata ${F.rp(dav[k])} per hari`),
  };
  const mav = dm.map((v, i) => (domc[i] ? v / domc[i] : 0));
  const dom = {
    labels: mav.map((v, i) => String(i + 1)),
    ticks: 16,
    bars: [{ s: 'out', v: mav }],
    tips: mav.map((v, i) => `Tanggal ${i + 1}\nRata-rata ${F.rp(v)}`),
  };

  // Transaction sizes
  const BK = [[0, 1e4, '< 10 rb'], [1e4, 25e3, '10–25 rb'], [25e3, 5e4, '25–50 rb'], [5e4, 1e5, '50–100 rb'], [1e5, 25e4, '100–250 rb'], [25e4, 5e5, '250–500 rb'], [5e5, 1e6, '500 rb–1 jt'], [1e6, 5e6, '1–5 jt'], [5e6, Infinity, '≥ 5 jt']];
  const sizesRaw = BK.map(([a, b, label]) => { const s = O.filter((t) => t.v >= a && t.v < b); return { label, n: s.length, v: sum(s) }; });
  const smx = Math.max(1, ...sizesRaw.map((b) => b.v));
  const sizes = sizesRaw.map((b) => ({ ...b, nShare: O.length ? (b.n / O.length) * 100 : 0, vShare: exp ? (b.v / exp) * 100 : 0, w: (b.v / smx) * 100 }));

  // This month's projection
  const now = new Date(), cur = F.monthKey(now);
  const dim = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const CO = L.tx.filter((t) => !t.ie && t.m === cur);
  const spent = sum(CO), bigS = sum(CO.filter((t) => t.v >= BIG));
  const proj = bigS + ((spent - bigS) / now.getDate()) * dim;
  const av6 = avgExpense(L, 6);
  const inCur = sum(L.tx.filter((t) => t.ie && t.m === cur));
  const projection = {
    label: `${F.BULAN[now.getMonth()]} ${now.getFullYear()}, hari ke-${now.getDate()} dari ${dim}`,
    stats: [
      { label: 'Sudah keluar', value: F.short(spent), note: `${CO.length} transaksi` },
      { label: 'Sudah masuk', value: F.short(inCur), note: 'Bulan ini' },
      { label: 'Perkiraan akhir bulan', value: F.short(proj), note: proj > av6 ? `${F.short(proj - av6)} di atas rata-rata` : `${F.short(av6 - proj)} di bawah rata-rata` },
      { label: 'Rata-rata 6 bulan', value: F.short(av6), note: 'Pengeluaran per bulan' },
    ],
  };

  // Plain-language findings
  const insights = [];
  const small = O.filter((t) => t.v < 5e4);
  if (fixed && avgIn) insights.push(`Tagihan rutin kamu sekitar <b>${F.short(fixed)}/bulan</b>, atau <b>${F.pct((fixed / avgIn) * 100)}</b> dari rata-rata pemasukan ${split.window}.`);
  if (avgIn) insights.push(avgIn >= avgOut
    ? `Rata-rata ${split.window} tersisa <b>${F.short(avgIn - avgOut)}/bulan</b> setelah semua pengeluaran.`
    : `Rata-rata ${split.window} kamu <b>tekor ${F.short(avgOut - avgIn)}/bulan</b>; saldo yang menutup selisihnya.`);
  if (cmpTop) insights.push(`Kenaikan terbesar dibanding periode sebelumnya: <b>${escapeHtml(cmpTop.c)}</b>, naik ${F.short(cmpTop.d)}.`);
  if (O.length) insights.push(`Transaksi di bawah 50 rb ada <b>${F.pct((small.length / O.length) * 100)}</b> dari jumlah transaksi, tapi cuma <b>${F.pct((sum(small) / (exp || 1)) * 100)}</b> dari total pengeluaran.`);
  if (av6) insights.push(`Dengan saldo ${F.short(L.balance)} dan pengeluaran rata-rata ${F.short(av6)}/bulan, dana kamu cukup untuk <b>${(L.balance / av6).toFixed(1).replace('.', ',')} bulan</b> tanpa pemasukan.`);

  return {
    insights,
    projection,
    split,
    recurring: R.list.map((r) => ({ ...r, lastLabel: F.dateTiny(r.last.dt), note: r.last.n })),
    recurringWindow: R.win.length,
    fixed,
    compare,
    trend,
    rate,
    calendar: calendar(OO, A),
    dow,
    dom,
    sizes,
    words: keywords(O),
    yoy: yoy(L),
  };
}

function yoy(L) {
  const years = [...new Set(L.months.map((m) => m.slice(0, 4)))];
  const modes = [
    { key: 'out', label: 'Pengeluaran', f: (p) => p.o },
    { key: 'in', label: 'Pemasukan', f: (p) => p.i },
    { key: 'net', label: 'Selisih', f: (p) => p.i - p.o },
  ];
  return {
    years,
    modes: modes.map(({ key, label, f }) => {
      const all = L.months.map((m) => f(L.pm[m]));
      const mx = Math.max(1, ...all.map(Math.abs));
      const rows = F.BLN.map((b, i) => ({
        label: F.BULAN[i],
        cells: years.map((y) => { const p = L.pm[`${y}-${F.pad(i + 1)}`]; if (!p) return null; const v = f(p); return { v, k: Math.abs(v) / mx }; }),
      }));
      const totals = years.map((y) => { const vs = L.months.filter((m) => m.startsWith(y)).map((m) => f(L.pm[m])); return { sum: sum(vs, (v) => v), avg: vs.length ? sum(vs, (v) => v) / vs.length : 0 }; });
      return { key, label, rows, totals };
    }),
  };
}

/* ---------- Category detail ---------- */

function categoryDetail(L, P, cat) {
  const isParent = !cat.ParentId;
  const ie = cat.type === 'income' ? 1 : 0;
  const match = (t) => t.ie === ie && (isParent ? t.pid === cat.id : t.cid === cat.id);
  const all = L.tx.filter(match);
  const A = P.months;
  const T = all.filter(inPeriod(P));
  const tot = sum(T);
  const ptot = sum(L.tx.filter((t) => t.ie === ie && inPeriod(P)(t)));
  const mx = T.reduce((a, t) => (t.v > (a?.v || 0) ? t : a), null);
  const byMonth = Object.fromEntries(L.months.map((m) => [m, 0]));
  all.forEach((t) => { byMonth[t.m] += t.v; });
  const children = isParent ? groupBy(T, 'c') : [];
  return {
    ie,
    isParent,
    total: tot,
    stats: [
      { label: 'Total periode', value: F.short(tot), note: `${F.pct(ptot ? (tot / ptot) * 100 : 0)} dari total ${ie ? 'pemasukan' : 'pengeluaran'}` },
      { label: 'Rata-rata per bulan', value: F.short(tot / (A.length || 1)), note: `${A.length} bulan` },
      { label: 'Jumlah transaksi', value: F.num(T.length), note: T.length ? `Rata-rata ${F.short(tot / T.length)}` : '' },
      { label: 'Terbesar', value: mx ? F.short(mx.v) : '–', note: mx ? (mx.n || '').slice(0, 40) : '' },
    ],
    chart: {
      labels: L.months.map(F.monthLabel),
      bars: [{ s: ie ? 'in' : 'out', v: L.months.map((m) => byMonth[m]), dim: L.months.map((m) => m < P.from || m > P.to) }],
      tips: L.months.map((m) => `${F.monthLong(m)}\n${F.rp(byMonth[m])}`),
    },
    top: [...T].sort((a, b) => b.v - a.v).slice(0, 8),
    children: children.map((c) => ({ ...c, share: tot ? (c.v / tot) * 100 : 0, w: children[0] ? (c.v / children[0].v) * 100 : 0 })),
  };
}

function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

module.exports = { overview, analytics, categoryDetail, sum };
