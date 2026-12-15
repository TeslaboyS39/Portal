'use strict';

/**
 * Planning demo data for userDemo@gmail.com, on top of the demo ledger:
 * a monthly transfer from BCA to Savings, a few budgets sized from the
 * user's own recent spending (one deliberately tight) and three goals.
 * Runs after 20261210000100-demo-finance.js.
 */
const DEMO_EMAIL = 'userDemo@gmail.com';

// [category name, budget as a share of the average of the last three full months]
const BUDGETS = [
  ['Food & Drinks', 1.1],
  ['Eating out', 0.8],
  ['Transport', 1.15],
  ['Entertainment', 1.2],
  ['Shopping', 1.0],
  ['Coffee & snacks', 0.95],
];

const round = (v, step) => Math.max(step, Math.round(v / step) * step);

module.exports = {
  async up(queryInterface) {
    const q = (sql, replacements) => queryInterface.sequelize.query(sql, { replacements }).then(([rows]) => rows);
    const [user] = await q('SELECT id FROM "Users" WHERE email = :email', { email: DEMO_EMAIL });
    if (!user) return;
    const UserId = user.id;
    const now = new Date();
    const stamp = { createdAt: now, updatedAt: now };

    const accounts = await q('SELECT id, name FROM "Accounts" WHERE "UserId" = :UserId', { UserId });
    const acc = Object.fromEntries(accounts.map((a) => [a.name, a.id]));
    if (acc.BCA && acc.Savings) {
      const transfers = [];
      for (let k = 12; k >= 0; k--) {
        const d = new Date(now.getFullYear(), now.getMonth() - k, 26, 20, 15);
        if (d > now) continue;
        transfers.push({ UserId, FromAccountId: acc.BCA, ToAccountId: acc.Savings, amount: 1500000, date: d, note: 'Monthly saving', ...stamp });
      }
      transfers.push({
        UserId, FromAccountId: acc.Savings, ToAccountId: acc.BCA, amount: 2000000,
        date: new Date(now.getFullYear(), now.getMonth() - 4, 9, 11, 0), note: 'Laptop repair', ...stamp,
      });
      await queryInterface.bulkInsert('Transfers', transfers);
    }

    // Average spend per category over the last three full months, sub-categories rolled into parents.
    const from = new Date(now.getFullYear(), now.getMonth() - 3, 1);
    const to = new Date(now.getFullYear(), now.getMonth(), 1);
    const cats = await q('SELECT id, name, "ParentId" FROM "Categories" WHERE "UserId" = :UserId AND type = \'expense\'', { UserId });
    const sums = await q(
      'SELECT "CategoryId", SUM(amount)::float AS v FROM "Transactions" WHERE "UserId" = :UserId AND type = \'expense\' AND date >= :from AND date < :to GROUP BY "CategoryId"',
      { UserId, from, to },
    );
    const spend = new Map(sums.map((r) => [r.CategoryId, r.v]));
    const budgets = [];
    for (const [name, share] of BUDGETS) {
      const c = cats.find((x) => x.name === name);
      if (!c) continue;
      const total = (spend.get(c.id) || 0) + cats.filter((x) => x.ParentId === c.id).reduce((s, x) => s + (spend.get(x.id) || 0), 0);
      const avg = total / 3;
      if (avg > 0) budgets.push({ UserId, CategoryId: c.id, amount: round(avg * share, 50000), ...stamp });
    }
    if (budgets.length) await queryInterface.bulkInsert('Budgets', budgets);

    const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    await queryInterface.bulkInsert('Goals', [
      { UserId, name: 'Emergency fund', target: 30000000, saved: 18500000, deadline: ymd(new Date(now.getFullYear() + 1, 5, 30)), ...stamp },
      { UserId, name: 'Holiday in Japan', target: 25000000, saved: 6200000, deadline: ymd(new Date(now.getFullYear() + 1, 9, 1)), ...stamp },
      { UserId, name: 'New laptop', target: 18000000, saved: 18000000, deadline: null, ...stamp },
    ]);
  },

  async down(queryInterface) {
    const [[user]] = await queryInterface.sequelize.query('SELECT id FROM "Users" WHERE email = :email', { replacements: { email: DEMO_EMAIL } });
    if (!user) return;
    for (const table of ['Goals', 'Budgets', 'Transfers']) await queryInterface.bulkDelete(table, { UserId: user.id });
  },
};
