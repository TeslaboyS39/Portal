const { sequelize, Account, Transaction } = require('../models');
const { pageContext, formErrorMessage } = require('./context');
const { backTo } = require('../middlewares/auth');
const { parseAmount } = require('../helpers/format');

function readForm(body, t) {
  const name = String(body.name || '').trim();
  if (!name) throw new Error(t('err.accountName'));
  const initialBalance = String(body.initialBalance || '').trim() === '' ? 0 : parseAmount(String(body.initialBalance).replace(/^-/, ''));
  if (Number.isNaN(initialBalance)) throw new Error(t('err.initialBalance'));
  return {
    name,
    accountNumber: String(body.accountNumber || '').trim() || null,
    initialBalance: String(body.initialBalance || '').trim().startsWith('-') ? -initialBalance : initialBalance,
  };
}

function respondError(req, res, next, e) {
  const msg = formErrorMessage(e, req.t);
  if (!msg) return next(e);
  req.flash(msg, 'error');
  res.redirect(backTo(req, '/accounts'));
}

class AccountController {
  static async list(req, res, next) {
    try {
      const ctx = await pageContext(req);
      const { L, P } = ctx;
      const stats = new Map(L.accounts.map((a) => [a.id, { n: 0, i: 0, o: 0 }]));
      for (const t of L.tx) {
        const s = stats.get(t.aid);
        if (!s) continue;
        s.n++;
        if (t.m >= P.from && t.m <= P.to) s[t.ie ? 'i' : 'o'] += t.v;
      }
      const accounts = L.accounts.map((a) => ({ ...a, ...stats.get(a.id) }));
      res.render('accounts', { title: req.t('nav.accounts'), active: 'accounts', ...ctx, accounts });
    } catch (e) {
      next(e);
    }
  }

  static async create(req, res, next) {
    try {
      const data = readForm(req.body, req.t);
      const position = await Account.count({ where: { UserId: req.user.id } });
      await Account.create({ ...data, UserId: req.user.id, position });
      req.flash(req.t('flash.accountAdded', { name: data.name }));
      res.redirect(backTo(req, '/accounts'));
    } catch (e) {
      respondError(req, res, next, e);
    }
  }

  static async update(req, res, next) {
    try {
      const acc = await Account.findOne({ where: { id: Number(req.params.id) || 0, UserId: req.user.id } });
      if (!acc) throw new Error(req.t('err.accountNotFound'));
      await acc.update(readForm(req.body, req.t));
      req.flash(req.t('flash.accountUpdated'));
      res.redirect(backTo(req, '/accounts'));
    } catch (e) {
      respondError(req, res, next, e);
    }
  }

  static async destroy(req, res, next) {
    try {
      const acc = await Account.findOne({ where: { id: Number(req.params.id) || 0, UserId: req.user.id } });
      if (!acc) throw new Error(req.t('err.accountNotFound'));
      const total = await Account.count({ where: { UserId: req.user.id } });
      if (total < 2) throw new Error(req.t('err.oneAccount'));
      const used = await Transaction.count({ where: { AccountId: acc.id } });
      await sequelize.transaction(async (transaction) => {
        if (used) {
          const target = await Account.findOne({ where: { id: Number(req.body.moveTo) || 0, UserId: req.user.id } });
          if (!target || target.id === acc.id) throw new Error(req.t('err.pickAccountTarget'));
          await Transaction.update({ AccountId: target.id }, { where: { AccountId: acc.id }, transaction });
        }
        await acc.destroy({ transaction });
      });
      req.flash(req.t(used ? 'flash.accountDeletedMoved' : 'flash.accountDeleted', { name: acc.name, n: used }));
      res.redirect('/accounts');
    } catch (e) {
      respondError(req, res, next, e);
    }
  }
}

module.exports = AccountController;
