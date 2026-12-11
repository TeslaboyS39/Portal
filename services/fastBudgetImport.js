// Imports a Fast Budget backup (.bak, a plain SQLite file) into one user's
// ledger, replacing their accounts, categories and transactions.
const initSqlJs = require('sql.js');
const { Op } = require('sequelize');
const { sequelize, Account, Category, Transaction } = require('../models');

let SQL = null;

function rows(db, sql) {
  const res = db.exec(sql)[0];
  if (!res) return [];
  return res.values.map((v) => Object.fromEntries(res.columns.map((c, i) => [c, v[i]])));
}

/** Reads the backup without touching the database; throws if it isn't one. */
async function readBackup(bytes, t = (k) => k) {
  if (!SQL) SQL = await initSqlJs();
  let db;
  try {
    db = new SQL.Database(bytes);
    const tables = rows(db, "select name from sqlite_master where type='table'").map((r) => r.name);
    if (!['income_or_expense', 'categories_table', 'account'].every((n) => tables.includes(n))) {
      throw new Error(t('imp.notBackup'));
    }
    return {
      accounts: rows(db, 'select _id, name, initial_funds, position from account order by position, _id'),
      categories: rows(db, 'select _id, name, ei, parent_id, position from categories_table order by ei, position, _id'),
      tx: rows(db, 'select _id, i_e, value, category, account, date, notes, from_or_to from income_or_expense order by date, _id'),
    };
  } catch (e) {
    if (/file is not a database|malformed/i.test(e.message)) throw new Error(t('imp.unreadable'));
    throw e;
  } finally {
    db?.close();
  }
}

const typeOf = (flag) => (flag ? 'income' : 'expense');

async function importBackup(UserId, bytes, t = (k) => k) {
  const data = await readBackup(bytes, t);

  return sequelize.transaction(async (transaction) => {
    const opt = { transaction };
    await Transaction.destroy({ where: { UserId }, ...opt });
    await Category.destroy({ where: { UserId, ParentId: { [Op.ne]: null } }, ...opt });
    await Category.destroy({ where: { UserId }, ...opt });
    await Account.destroy({ where: { UserId }, ...opt });

    // Accounts
    const srcAccounts = data.accounts.length ? data.accounts : [{ name: t('start.mainAccount'), initial_funds: 0, position: 0 }];
    const accByName = new Map();
    for (const [i, a] of srcAccounts.entries()) {
      const name = String(a.name || t('imp.accountN', { n: i + 1 })).trim();
      if (accByName.has(name)) continue;
      const acc = await Account.create({ UserId, name, initialBalance: Number(a.initial_funds) || 0, position: i }, opt);
      accByName.set(name, acc.id);
    }
    const defaultAcc = accByName.values().next().value;

    // Categories: Fast Budget gives every parent a "default" child with the
    // same name. Here a parent can hold transactions itself, so that child
    // folds into the parent.
    const catKey = (type, name) => `${type}|${name.toLowerCase()}`;
    const catId = new Map();
    const srcById = new Map(data.categories.map((c) => [c._id, c]));
    const parents = data.categories.filter((c) => !c.parent_id || !srcById.has(c.parent_id));
    const parentNew = new Map();
    for (const c of parents) {
      const type = typeOf(c.ei), name = String(c.name).trim();
      if (catId.has(catKey(type, name))) { parentNew.set(c._id, catId.get(catKey(type, name))); continue; }
      const row = await Category.create({ UserId, name, type, ParentId: null, position: c.position || 0 }, opt);
      catId.set(catKey(type, name), row.id);
      parentNew.set(c._id, row.id);
    }
    for (const c of data.categories) {
      if (!c.parent_id || !srcById.has(c.parent_id)) continue;
      const type = typeOf(c.ei), name = String(c.name).trim();
      if (catId.has(catKey(type, name))) continue; // the parent's default child, or a duplicate name
      const row = await Category.create({ UserId, name, type, ParentId: parentNew.get(c.parent_id), position: c.position || 0 }, opt);
      catId.set(catKey(type, name), row.id);
    }

    // Transactions
    const uncategorized = t('imp.uncategorized');
    const now = new Date();
    let created = 0, newCats = 0;
    const batch = [];
    for (const t of data.tx) {
      const type = typeOf(t.i_e);
      const cname = String(t.category || uncategorized).trim();
      let cid = catId.get(catKey(type, cname));
      if (!cid) {
        const row = await Category.create({ UserId, name: cname, type, ParentId: null, position: 999 }, opt);
        cid = row.id; catId.set(catKey(type, cname), cid); newCats++;
      }
      const amount = Number(t.value) || 0;
      if (amount <= 0) continue;
      batch.push({
        UserId,
        AccountId: accByName.get(String(t.account || '').trim()) || defaultAcc,
        CategoryId: cid,
        type,
        amount,
        date: new Date(Number(t.date)),
        note: t.notes || null,
        counterparty: t.from_or_to || null,
        createdAt: now,
        updatedAt: now,
      });
    }
    for (let i = 0; i < batch.length; i += 1000) {
      await Transaction.bulkCreate(batch.slice(i, i + 1000), { ...opt, validate: false });
      created += Math.min(1000, batch.length - i);
    }

    return {
      accounts: accByName.size,
      categories: catId.size,
      newCategories: newCats,
      transactions: created,
      skipped: data.tx.length - created,
    };
  });
}

module.exports = { importBackup, readBackup };
