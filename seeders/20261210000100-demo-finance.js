'use strict';
const fs = require('fs');

/**
 * Demo ledger for userDemo@gmail.com: two accounts (daily + savings), a category tree and about
 * 14 months of generated transactions, so every chart has something to show.
 * Amounts come from a fixed-seed generator, so every run produces the same data.
 */
const DEMO_EMAIL = 'userDemo@gmail.com';

function rng(seed) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
}

module.exports = {
  async up(queryInterface) {
    const [[user]] = await queryInterface.sequelize.query(
      'SELECT id FROM "Users" WHERE email = :email',
      { replacements: { email: DEMO_EMAIL } },
    );
    if (!user) return;
    const UserId = user.id;
    const now = new Date();
    const stamp = { createdAt: now, updatedAt: now };

    await queryInterface.bulkInsert('Accounts', [
      { UserId, name: 'BCA', accountNumber: '1234567890', initialBalance: 8000000, position: 0, ...stamp },
      { UserId, name: 'Tabungan', accountNumber: '9876543210', initialBalance: 25000000, position: 1, ...stamp },
    ]);
    const [accounts] = await queryInterface.sequelize.query(
      'SELECT id, name FROM "Accounts" WHERE "UserId" = :UserId', { replacements: { UserId } },
    );
    const acc = Object.fromEntries(accounts.map((a) => [a.name, a.id]));

    // Parents first, then children pointing at them.
    const tree = JSON.parse(fs.readFileSync('./data/categories.json', 'utf-8'));
    const parents = [];
    for (const type of ['expense', 'income']) {
      Object.keys(tree[type]).forEach((name, position) => parents.push({ UserId, name, type, ParentId: null, position, ...stamp }));
    }
    await queryInterface.bulkInsert('Categories', parents);
    const [rows] = await queryInterface.sequelize.query(
      'SELECT id, name, type FROM "Categories" WHERE "UserId" = :UserId', { replacements: { UserId } },
    );
    const parentId = Object.fromEntries(rows.map((c) => [`${c.type}|${c.name}`, c.id]));
    const children = [];
    for (const type of ['expense', 'income']) {
      for (const [parent, subs] of Object.entries(tree[type])) {
        subs.forEach((name, position) => children.push({ UserId, name, type, ParentId: parentId[`${type}|${parent}`], position, ...stamp }));
      }
    }
    await queryInterface.bulkInsert('Categories', children);
    const [all] = await queryInterface.sequelize.query(
      'SELECT id, name, type FROM "Categories" WHERE "UserId" = :UserId', { replacements: { UserId } },
    );
    const cat = Object.fromEntries(all.map((c) => [`${c.type}|${c.name}`, c.id]));

    const rand = rng(343);
    const round = (v, step = 1000) => Math.max(step, Math.round(v / step) * step);
    const tx = [];
    const add = (type, category, amount, date, note, account = 'BCA', counterparty = null) => tx.push({
      UserId, AccountId: acc[account], CategoryId: cat[`${type}|${category}`], type,
      amount, date, note, counterparty, ...stamp,
    });

    const start = new Date(now.getFullYear(), now.getMonth() - 13, 1);
    for (let m = new Date(start); m <= now; m.setMonth(m.getMonth() + 1)) {
      const y = m.getFullYear(), mo = m.getMonth();
      const at = (day, hour = 9) => new Date(y, mo, day, hour, Math.floor(rand() * 60));
      const inMonth = (d) => d <= now;
      const raise = mo >= 6 && y === now.getFullYear() ? 1.08 : 1;
      const fixed = [
        ['income', 'Gaji', round(12500000 * raise, 50000), at(25, 10), 'Gaji bulanan', 'BCA', 'PT Nusantara Data'],
        ['expense', 'Sewa', 3500000, at(1, 8), 'Sewa kos', 'BCA', 'Bu Ratna'],
        ['expense', 'Internet', 385000, at(5), 'Internet rumah', 'BCA', 'IndiHome'],
        ['expense', 'Listrik', round(420000 + rand() * 180000), at(6), 'Token listrik', 'BCA', 'PLN'],
        ['expense', 'Air', round(95000 + rand() * 40000), at(8), 'Tagihan air', 'BCA', 'PDAM'],
        ['expense', 'Langganan', 186000, at(12), 'Spotify & Netflix', 'BCA'],
        ['expense', 'Kiriman orang tua', 1500000, at(26, 11), 'Kiriman bulanan', 'BCA', 'Ibu'],
      ];
      for (const f of fixed) if (inMonth(f[3])) add(...f);
      if (rand() < 0.45) { const d = at(3 + Math.floor(rand() * 20), 14); if (inMonth(d)) add('income', 'Freelance', round(1500000 + rand() * 3500000, 50000), d, 'Proyek desain', 'BCA', 'Klien'); }
      if (mo % 3 === 2) { const d = at(28); if (inMonth(d)) add('income', 'Bunga', round(60000 + rand() * 20000), d, 'Bunga tabungan', 'Tabungan'); }

      const days = new Date(y, mo + 1, 0).getDate();
      for (let day = 1; day <= days; day++) {
        const weekend = [0, 6].includes(new Date(y, mo, day).getDay());
        const d = (h) => at(day, h);
        if (!inMonth(d(7))) break;
        if (rand() < 0.55) add('expense', 'Kopi & jajan', round(18000 + rand() * 30000), d(10), rand() < 0.5 ? 'Kopi susu' : 'Jajan sore', 'BCA');
        if (rand() < (weekend ? 0.6 : 0.3)) add('expense', 'Makan di luar', round(35000 + rand() * (weekend ? 180000 : 60000)), d(19), weekend ? 'Makan malam' : 'Makan siang', 'BCA');
        if (rand() < 0.28) add('expense', 'Ojek & taksi online', round(15000 + rand() * 45000), d(8), 'Ojek ke kantor', 'BCA', 'Gojek');
        if (day % 6 === 0) add('expense', 'Bensin', round(50000 + rand() * 50000), d(17), 'Isi bensin', 'BCA', 'Pertamina');
        if (weekend && rand() < 0.5) add('expense', 'Belanja dapur', round(150000 + rand() * 350000), d(11), 'Belanja mingguan', 'BCA', 'Superindo');
        if (rand() < 0.08) add('expense', 'Parkir & tol', round(5000 + rand() * 25000), d(18), 'Parkir', 'BCA');
        if (rand() < 0.05) add('expense', 'Rumah tangga', round(60000 + rand() * 240000), d(15), 'Perlengkapan rumah', 'BCA');
        if (rand() < 0.04) add('expense', 'Pakaian', round(150000 + rand() * 450000), d(16), 'Baju baru', 'BCA');
        if (rand() < 0.04) add('expense', 'Nonton & acara', round(50000 + rand() * 150000), d(20), 'Nonton bioskop', 'BCA');
        if (rand() < 0.03) add('expense', 'Obat', round(30000 + rand() * 120000), d(13), 'Apotek', 'BCA');
        if (rand() < 0.025) add('expense', 'Buku', round(80000 + rand() * 150000), d(14), 'Beli buku', 'BCA');
      }
      if (rand() < 0.25) { const d = at(10 + Math.floor(rand() * 15), 15); if (inMonth(d)) add('expense', 'Dokter', round(150000 + rand() * 350000), d, 'Periksa ke dokter'); }
      if (rand() < 0.12) { const d = at(5 + Math.floor(rand() * 20), 13); if (inMonth(d)) add('expense', 'Elektronik', round(1200000 + rand() * 4000000, 50000), d, 'Gadget'); }
      if (mo % 4 === 1) { const d = at(9, 19); if (inMonth(d)) add('expense', 'Kursus', 750000, d, 'Kursus bahasa Inggris', 'BCA'); }
      if (rand() < 0.15) { const d = at(4 + Math.floor(rand() * 20), 16); if (inMonth(d)) add('expense', 'Hadiah', round(150000 + rand() * 400000), d, 'Kado ulang tahun'); }
    }
    await queryInterface.bulkInsert('Transactions', tx);
  },

  async down(queryInterface) {
    await queryInterface.bulkDelete('Transactions', null, { truncate: true, restartIdentity: true });
    await queryInterface.bulkDelete('Categories', null, { truncate: true, cascade: true, restartIdentity: true });
    await queryInterface.bulkDelete('Accounts', null, { truncate: true, cascade: true, restartIdentity: true });
  },
};
