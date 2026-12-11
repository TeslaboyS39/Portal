const { Transaction, Category, Account } = require('../models');
const { pageContext, formErrorMessage } = require('./context');
const { backTo } = require('../middlewares/auth');
const { parseAmount, pad } = require('../helpers/format');

function readFilters(q) {
  return {
    q: String(q.q || '').trim(),
    type: ['income', 'expense'].includes(q.type) ? q.type : '',
    cat: Number(q.cat) || null,
    acc: Number(q.acc) || null,
    sort: ['d', 'a', 'v'].includes(q.sort) ? q.sort : 'd',
    limit: Math.min(5000, Math.max(50, Number(q.limit) || 150)),
  };
}

function applyFilters(L, P, f) {
  const needle = f.q.toLowerCase();
  const T = L.tx.filter((t) => t.m >= P.from && t.m <= P.to
    && (!f.type || t.ie === (f.type === 'income' ? 1 : 0))
    && (!f.cat || t.cid === f.cat || t.pid === f.cat)
    && (!f.acc || t.aid === f.acc)
    && (!needle || `${t.n} ${t.c} ${t.p} ${t.w}`.toLowerCase().includes(needle)));
  if (f.sort === 'a') return T;
  if (f.sort === 'v') return [...T].sort((a, b) => b.v - a.v);
  return [...T].reverse();
}

/** Validates the dialog's fields against the user's own categories and accounts. */
async function readTxForm(req) {
  const b = req.body;
  const type = b.type === 'income' ? 'income' : 'expense';
  const amount = parseAmount(b.amount);
  const { t } = req;
  if (!(amount > 0)) throw new Error(t('err.amount'));
  const [cat, acc] = await Promise.all([
    Category.findOne({ where: { id: Number(b.CategoryId) || 0, UserId: req.user.id } }),
    Account.findOne({ where: { id: Number(b.AccountId) || 0, UserId: req.user.id } }),
  ]);
  if (!cat) throw new Error(t('err.pickCategory'));
  if (cat.type !== type) throw new Error(t(type === 'income' ? 'err.categoryIncome' : 'err.categoryExpense', { name: cat.name }));
  if (!acc) throw new Error(t('err.pickAccount'));
  const date = new Date(b.date);
  if (Number.isNaN(+date)) throw new Error(t('err.date'));
  return {
    type,
    amount,
    CategoryId: cat.id,
    AccountId: acc.id,
    date,
    note: String(b.note || '').trim() || null,
    counterparty: String(b.counterparty || '').trim() || null,
  };
}

class TransactionController {
  static async list(req, res, next) {
    try {
      const ctx = await pageContext(req);
      const f = readFilters(req.query);
      const T = applyFilters(ctx.L, ctx.P, f);
      const inc = T.filter((t) => t.ie).reduce((s, t) => s + t.v, 0);
      const out = T.filter((t) => !t.ie).reduce((s, t) => s + t.v, 0);
      const grouped = f.sort !== 'v';
      const dayNet = {};
      if (grouped) T.forEach((t) => { dayNet[t.day] = (dayNet[t.day] || 0) + (t.ie ? t.v : -t.v); });
      const filterCats = [...ctx.dialog.cats.expense.map((c) => ({ ...c, type: 'expense' })), ...ctx.dialog.cats.income.map((c) => ({ ...c, type: 'income' }))];
      const moreQuery = new URLSearchParams({ ...req.query, limit: String(f.limit + 300) }).toString();
      const exportQuery = new URLSearchParams({ q: f.q, type: f.type, cat: f.cat || '', acc: f.acc || '', sort: f.sort }).toString();
      res.render('transactions', {
        title: req.t('nav.transactions'),
        active: 'transactions',
        ...ctx,
        f,
        rows: T.slice(0, f.limit),
        total: T.length,
        inc,
        out,
        grouped,
        dayNet,
        filterCats,
        moreQuery,
        exportQuery,
      });
    } catch (e) {
      next(e);
    }
  }

  static async create(req, res, next) {
    try {
      const data = await readTxForm(req);
      await Transaction.create({ ...data, UserId: req.user.id });
      req.flash(req.t('flash.txAdded'));
    } catch (e) {
      const msg = formErrorMessage(e, req.t);
      if (!msg) return next(e);
      req.flash(msg, 'error');
    }
    res.redirect(backTo(req, '/transactions'));
  }

  static async update(req, res, next) {
    try {
      const tx = await Transaction.findOne({ where: { id: Number(req.params.id) || 0, UserId: req.user.id } });
      if (!tx) throw new Error(req.t('err.txNotFound'));
      await tx.update(await readTxForm(req));
      req.flash(req.t('flash.txUpdated'));
    } catch (e) {
      const msg = formErrorMessage(e, req.t);
      if (!msg) return next(e);
      req.flash(msg, 'error');
    }
    res.redirect(backTo(req, '/transactions'));
  }

  static async destroy(req, res, next) {
    try {
      const n = await Transaction.destroy({ where: { id: Number(req.params.id) || 0, UserId: req.user.id } });
      req.flash(req.t(n ? 'flash.txDeleted' : 'err.txNotFound'), n ? 'ok' : 'error');
      res.redirect(backTo(req, '/transactions'));
    } catch (e) {
      next(e);
    }
  }

  static async exportCsv(req, res, next) {
    try {
      const ctx = await pageContext(req);
      const T = applyFilters(ctx.L, ctx.P, readFilters({ ...req.query, limit: 5000 }));
      const q = (s) => `"${String(s ?? '').replace(/"/g, '""')}"`;
      const lines = T.map((t) => [
        t.day, `${pad(t.dt.getHours())}:${pad(t.dt.getMinutes())}`, req.t(t.ie ? 'common.income' : 'common.expense'),
        q(t.c), q(t.p), t.v, q(t.n), q(t.w), q(t.a),
      ].join(','));
      const csv = '\uFEFF' + req.t('csv.header') + '\n' + lines.join('\n');
      res.set('Content-Type', 'text/csv; charset=utf-8');
      res.set('Content-Disposition', `attachment; filename="${req.t('csv.file')}_${ctx.P.from}_${ctx.P.to}.csv"`);
      res.send(csv);
    } catch (e) {
      next(e);
    }
  }
}

module.exports = TransactionController;
