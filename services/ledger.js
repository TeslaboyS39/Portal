// Loads one user's accounts, categories and transactions and shapes them into
// the in-memory ledger every page reads from: per-month totals, running
// balance and a flat transaction list with category and parent names.
// Transfers move money between accounts: they change each account's balance
// but not the total, and are never counted as income or expense.
const { Account, Category, Transaction, Transfer } = require('../models');
const { monthKey, dayKey } = require('../helpers/format');

async function loadLedger(UserId) {
  const [accounts, categories, rows, transferRows] = await Promise.all([
    Account.findAll({ where: { UserId }, order: [['position', 'ASC'], ['id', 'ASC']] }),
    Category.findAll({ where: { UserId }, order: [['type', 'ASC'], ['position', 'ASC'], ['name', 'ASC']] }),
    Transaction.findAll({ where: { UserId }, order: [['date', 'ASC'], ['id', 'ASC']], raw: true }),
    Transfer.findAll({ where: { UserId }, order: [['date', 'DESC'], ['id', 'DESC']], raw: true }),
  ]);

  const catById = new Map(categories.map((c) => [c.id, c]));
  const accById = new Map(accounts.map((a) => [a.id, a]));

  const tx = rows.map((r) => {
    const c = catById.get(r.CategoryId);
    const p = c && c.ParentId ? catById.get(c.ParentId) : c;
    const dt = new Date(r.date);
    return {
      id: r.id,
      ie: r.type === 'income' ? 1 : 0,
      v: Number(r.amount) || 0,
      cid: r.CategoryId,
      c: c ? c.name : '—',
      pid: p ? p.id : r.CategoryId,
      p: p ? p.name : '—',
      aid: r.AccountId,
      a: accById.get(r.AccountId)?.name || '',
      dt,
      m: monthKey(dt),
      day: dayKey(dt),
      n: r.note || '',
      w: r.counterparty || '',
    };
  });

  const initial = accounts.reduce((s, a) => s + a.initialBalance, 0);
  const now = new Date();
  const first = tx.length ? tx[0].dt : now;
  const last = tx.length && tx.at(-1).dt > now ? tx.at(-1).dt : now;
  const months = [];
  for (let d = new Date(first.getFullYear(), first.getMonth(), 1); d <= last; d.setMonth(d.getMonth() + 1)) months.push(monthKey(d));

  const pm = Object.fromEntries(months.map((m) => [m, { i: 0, o: 0 }]));
  const accBal = new Map(accounts.map((a) => [a.id, a.initialBalance]));
  const end = {};
  let balance = initial;
  for (const t of tx) {
    const signedV = t.ie ? t.v : -t.v;
    balance += signedV;
    end[t.m] = balance;
    pm[t.m][t.ie ? 'i' : 'o'] += t.v;
    accBal.set(t.aid, (accBal.get(t.aid) || 0) + signedV);
  }
  const transfers = transferRows.map((r) => {
    const dt = new Date(r.date);
    const v = Number(r.amount) || 0;
    accBal.set(r.FromAccountId, (accBal.get(r.FromAccountId) || 0) - v);
    accBal.set(r.ToAccountId, (accBal.get(r.ToAccountId) || 0) + v);
    return {
      id: r.id,
      v,
      from: r.FromAccountId,
      to: r.ToAccountId,
      fromName: accById.get(r.FromAccountId)?.name || '—',
      toName: accById.get(r.ToAccountId)?.name || '—',
      dt,
      m: monthKey(dt),
      n: r.note || '',
    };
  });

  const bal = {};
  let running = initial;
  for (const m of months) {
    if (m in end) running = end[m];
    bal[m] = running;
  }

  return {
    accounts: accounts.map((a) => ({ ...a.get({ plain: true }), initialBalance: a.initialBalance, balance: accBal.get(a.id) })),
    categories: categories.map((c) => c.get({ plain: true })),
    catById,
    tx,
    byId: new Map(tx.map((t) => [t.id, t])),
    transfers,
    initial,
    months,
    pm,
    bal,
    balance,
  };
}

module.exports = { loadLedger };
