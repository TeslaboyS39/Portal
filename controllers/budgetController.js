// Monthly spending limits per expense category.
const { Budget, Category } = require('../models');
const { pageContext, formErrorMessage } = require('./context');
const { backTo } = require('../middlewares/auth');
const { parseAmount, monthKey } = require('../helpers/format');
const { budgetReport } = require('../services/budgets');

async function readForm(req) {
  const { t } = req;
  const amount = parseAmount(req.body.amount);
  if (!(amount > 0)) throw new Error(t('err.amount'));
  const cat = await Category.findOne({ where: { id: Number(req.body.CategoryId) || 0, UserId: req.user.id } });
  if (!cat) throw new Error(t('err.pickCategory'));
  if (cat.type !== 'expense') throw new Error(t('err.budgetExpense'));
  return { CategoryId: cat.id, amount, name: cat.name };
}

async function findOwn(req) {
  const b = await Budget.findOne({ where: { id: Number(req.params.id) || 0, UserId: req.user.id } });
  if (!b) throw new Error(req.t('err.budgetNotFound'));
  return b;
}

function respondError(req, res, next, e) {
  if (e.name === 'SequelizeUniqueConstraintError') e = new Error(req.t('err.budgetExists'));
  const msg = formErrorMessage(e, req.t);
  if (!msg) return next(e);
  req.flash(msg, 'error');
  res.redirect(backTo(req, '/budgets'));
}

class BudgetController {
  static async list(req, res, next) {
    try {
      const ctx = await pageContext(req);
      const month = /^\d{4}-\d\d$/.test(req.query.m || '') ? req.query.m : monthKey(new Date());
      const budgets = await Budget.findAll({ where: { UserId: req.user.id }, raw: true });
      const report = budgetReport(ctx.L, budgets, month);
      const taken = new Set(budgets.map((b) => b.CategoryId));
      res.render('budgets', {
        title: req.t('nav.budgets'),
        active: 'budgets',
        ...ctx,
        noPeriod: true,
        report,
        taken: [...taken],
      });
    } catch (e) {
      next(e);
    }
  }

  static async create(req, res, next) {
    try {
      const { name, ...data } = await readForm(req);
      await Budget.create({ ...data, UserId: req.user.id });
      req.flash(req.t('flash.budgetAdded', { name }));
      res.redirect(backTo(req, '/budgets'));
    } catch (e) {
      respondError(req, res, next, e);
    }
  }

  static async update(req, res, next) {
    try {
      const b = await findOwn(req);
      const { name, ...data } = await readForm(req);
      await b.update(data);
      req.flash(req.t('flash.budgetUpdated', { name }));
      res.redirect(backTo(req, '/budgets'));
    } catch (e) {
      respondError(req, res, next, e);
    }
  }

  static async destroy(req, res, next) {
    try {
      const b = await findOwn(req);
      await b.destroy();
      req.flash(req.t('flash.budgetDeleted'));
      res.redirect(backTo(req, '/budgets'));
    } catch (e) {
      respondError(req, res, next, e);
    }
  }
}

module.exports = BudgetController;
