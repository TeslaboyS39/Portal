const { pageContext } = require('./context');
const A = require('../services/analytics');
const { Budget } = require('../models');
const { budgetReport } = require('../services/budgets');
const { monthKey } = require('../helpers/format');

class DashboardController {
  static async overview(req, res, next) {
    try {
      const ctx = await pageContext(req);
      const empty = !ctx.L.tx.length;
      const budgets = empty ? [] : await Budget.findAll({ where: { UserId: req.user.id }, raw: true });
      const budget = budgets.length ? budgetReport(ctx.L, budgets, monthKey(new Date())) : null;
      res.render('overview', {
        title: req.t('nav.overview'),
        active: 'overview',
        ...ctx,
        empty,
        budget,
        data: empty ? null : A.overview(ctx.L, ctx.P, ctx.group, req),
      });
    } catch (e) {
      next(e);
    }
  }

  static async analytics(req, res, next) {
    try {
      const ctx = await pageContext(req);
      if (req.query.noBig !== undefined) req.session.noBig = req.query.noBig === '1';
      const noBig = !!req.session.noBig;
      const empty = !ctx.L.tx.length;
      res.render('analytics', {
        title: req.t('nav.analytics'),
        active: 'analytics',
        ...ctx,
        empty,
        noBig,
        data: empty ? null : A.analytics(ctx.L, ctx.P, ctx.group, req, { noBig }),
      });
    } catch (e) {
      next(e);
    }
  }
}

module.exports = DashboardController;
