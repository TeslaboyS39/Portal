// Monthly budget figures: how much of each category's limit a month has used,
// how the current month is pacing, and what spending no budget covers.
const { monthKey } = require('../helpers/format');

const NEAR = 0.8; // share of the limit at which a budget counts as "nearly used up"

function shiftMonth(m, by) {
  const [y, mo] = m.split('-').map(Number);
  return monthKey(new Date(y, mo - 1 + by, 1));
}

function daysIn(m) {
  const [y, mo] = m.split('-').map(Number);
  return new Date(y, mo, 0).getDate();
}

/**
 * @param L       ledger from services/ledger.js
 * @param budgets plain Budget rows ({ id, CategoryId, amount })
 * @param month   'YYYY-MM'
 * @param now     today, for pacing the current month
 */
function budgetReport(L, budgets, month, now = new Date()) {
  const expense = L.tx.filter((t) => !t.ie);
  const prev3 = [1, 2, 3].map((k) => shiftMonth(month, -k));
  const matches = (t, cid) => t.cid === cid || t.pid === cid;

  const thisMonth = monthKey(now);
  const isCurrent = month === thisMonth;
  const total = daysIn(month);
  const elapsed = isCurrent ? now.getDate() : month < thisMonth ? total : 0;
  const daysLeft = total - elapsed + (isCurrent ? 1 : 0);

  const rows = budgets.map((b) => {
    const c = L.catById.get(b.CategoryId);
    const parent = c && c.ParentId ? L.catById.get(c.ParentId) : null;
    let spent = 0;
    let n = 0;
    const before = { [prev3[0]]: 0, [prev3[1]]: 0, [prev3[2]]: 0 };
    for (const t of expense) {
      if (!matches(t, b.CategoryId)) continue;
      if (t.m === month) { spent += t.v; n++; } else if (t.m in before) before[t.m] += t.v;
    }
    const amount = Number(b.amount);
    const pct = amount > 0 ? spent / amount : 0;
    const projected = isCurrent && elapsed > 0 ? (spent / elapsed) * total : spent;
    let status = 'ok';
    if (spent > amount) status = 'over';
    else if (pct >= NEAR) status = 'near';
    else if (isCurrent && projected > amount) status = 'pace';
    return {
      id: b.id,
      CategoryId: b.CategoryId,
      name: c ? c.name : '—',
      parentName: parent ? parent.name : '',
      isParent: !!c && !c.ParentId,
      amount,
      spent,
      n,
      left: amount - spent,
      pct,
      projected,
      avg3: (before[prev3[0]] + before[prev3[1]] + before[prev3[2]]) / 3,
      status,
    };
  });
  const order = { over: 0, near: 1, pace: 2, ok: 3 };
  rows.sort((a, b) => order[a.status] - order[b.status] || b.pct - a.pct);

  // Spending in the month that no budget covers.
  const covered = new Set(budgets.map((b) => b.CategoryId));
  let unbudgeted = 0;
  const loose = new Map();
  for (const t of expense) {
    if (t.m !== month || covered.has(t.cid) || covered.has(t.pid)) continue;
    unbudgeted += t.v;
    loose.set(t.pid, { id: t.pid, name: t.p, v: (loose.get(t.pid)?.v || 0) + t.v });
  }

  const sum = (k) => rows.reduce((s, r) => s + r[k], 0);
  // Parent and child budgets can overlap; totals count each transaction once.
  let spentOnce = 0;
  for (const t of expense) if (t.m === month && (covered.has(t.cid) || covered.has(t.pid))) spentOnce += t.v;
  const amount = sum('amount');
  const left = amount - spentOnce;

  return {
    month,
    prev: shiftMonth(month, -1),
    next: shiftMonth(month, 1),
    isCurrent,
    daysLeft,
    rows,
    totals: { amount, spent: spentOnce, left, pct: amount > 0 ? spentOnce / amount : 0 },
    perDay: isCurrent && daysLeft > 0 && left > 0 ? left / daysLeft : 0,
    unbudgeted,
    loose: [...loose.values()].sort((a, b) => b.v - a.v).slice(0, 5),
  };
}

module.exports = { budgetReport, shiftMonth, NEAR };
