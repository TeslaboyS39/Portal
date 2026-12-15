// Transfers between two of the user's own accounts. They are edited from the
// Accounts page and never count as income or expense.
const { Transfer, Account } = require('../models');
const { formErrorMessage } = require('./context');
const { backTo } = require('../middlewares/auth');
const { parseAmount } = require('../helpers/format');

async function readForm(req) {
  const b = req.body;
  const { t } = req;
  const amount = parseAmount(b.amount);
  if (!(amount > 0)) throw new Error(t('err.amount'));
  const [from, to] = await Promise.all([
    Account.findOne({ where: { id: Number(b.FromAccountId) || 0, UserId: req.user.id } }),
    Account.findOne({ where: { id: Number(b.ToAccountId) || 0, UserId: req.user.id } }),
  ]);
  if (!from || !to) throw new Error(t('err.pickAccount'));
  if (from.id === to.id) throw new Error(t('val.transferSame'));
  const date = new Date(b.date);
  if (Number.isNaN(+date)) throw new Error(t('err.date'));
  return { FromAccountId: from.id, ToAccountId: to.id, amount, date, note: String(b.note || '').trim().slice(0, 500) || null };
}

async function findOwn(req) {
  const tr = await Transfer.findOne({ where: { id: Number(req.params.id) || 0, UserId: req.user.id } });
  if (!tr) throw new Error(req.t('err.transferNotFound'));
  return tr;
}

function respondError(req, res, next, e) {
  const msg = formErrorMessage(e, req.t);
  if (!msg) return next(e);
  req.flash(msg, 'error');
  res.redirect(backTo(req, '/accounts'));
}

class TransferController {
  static async create(req, res, next) {
    try {
      await Transfer.create({ ...(await readForm(req)), UserId: req.user.id });
      req.flash(req.t('flash.transferAdded'));
      res.redirect(backTo(req, '/accounts'));
    } catch (e) {
      respondError(req, res, next, e);
    }
  }

  static async update(req, res, next) {
    try {
      const tr = await findOwn(req);
      await tr.update(await readForm(req));
      req.flash(req.t('flash.transferUpdated'));
      res.redirect(backTo(req, '/accounts'));
    } catch (e) {
      respondError(req, res, next, e);
    }
  }

  static async destroy(req, res, next) {
    try {
      const tr = await findOwn(req);
      await tr.destroy();
      req.flash(req.t('flash.transferDeleted'));
      res.redirect(backTo(req, '/accounts'));
    } catch (e) {
      respondError(req, res, next, e);
    }
  }
}

module.exports = TransferController;
