// Savings goals: envelopes with a target, an amount set aside and an optional
// deadline. Setting money aside here does not move it between accounts.
const { Goal } = require('../models');
const { pageContext, formErrorMessage } = require('./context');
const { backTo } = require('../middlewares/auth');
const { parseAmount, monthKey } = require('../helpers/format');

const DAY = 86400000;

function readForm(req, { withSaved }) {
  const { t } = req;
  const b = req.body;
  const name = String(b.name || '').trim().slice(0, 80);
  if (!name) throw new Error(t('val.goalName'));
  const target = parseAmount(b.target);
  if (!(target > 0)) throw new Error(t('err.goalTarget'));
  const data = { name, target };
  const d = String(b.deadline || '').trim();
  if (d) {
    const [y, m, day] = d.split('-').map(Number);
    const dt = new Date(y, m - 1, day);
    const real = /^\d{4}-\d\d-\d\d$/.test(d) && dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === day;
    if (!real) throw new Error(t('err.date'));
  }
  data.deadline = d || null;
  if (withSaved) {
    const s = String(b.saved || '').trim();
    const saved = s ? parseAmount(s) : 0;
    if (Number.isNaN(saved) || saved < 0) throw new Error(t('val.goalSaved'));
    data.saved = saved;
  }
  return data;
}

/** Progress, pace and the monthly amount still needed to hit the deadline. */
function describe(g, now) {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const left = Math.max(0, g.target - g.saved);
  const done = g.saved >= g.target;
  const out = { ...g, left, done, pct: g.target > 0 ? Math.min(1, g.saved / g.target) : 0, perMonth: 0, daysLeft: null, late: false };
  if (g.deadline) {
    const [y, m, d] = g.deadline.split('-').map(Number);
    const end = new Date(y, m - 1, d);
    out.daysLeft = Math.round((end - today) / DAY);
    out.late = !done && out.daysLeft < 0;
    if (!done && out.daysLeft >= 0) out.perMonth = left / Math.max(1, Math.ceil(out.daysLeft / 30.44));
  }
  return out;
}

async function findOwn(req) {
  const g = await Goal.findOne({ where: { id: Number(req.params.id) || 0, UserId: req.user.id } });
  if (!g) throw new Error(req.t('err.goalNotFound'));
  return g;
}

function respondError(req, res, next, e) {
  const msg = formErrorMessage(e, req.t);
  if (!msg) return next(e);
  req.flash(msg, 'error');
  res.redirect(backTo(req, '/goals'));
}

class GoalController {
  static async list(req, res, next) {
    try {
      const ctx = await pageContext(req);
      const now = new Date();
      const rows = await Goal.findAll({ where: { UserId: req.user.id }, order: [['createdAt', 'ASC']] });
      const goals = rows.map((g) => describe({ ...g.get({ plain: true }), target: g.target, saved: g.saved }, now));
      goals.sort((a, b) => a.done - b.done);

      // Average net saving over the last six complete months, as a yardstick.
      const cur = monthKey(now);
      const past = ctx.L.months.filter((m) => m < cur).slice(-6);
      const avgNet = past.length ? past.reduce((s, m) => s + ctx.L.pm[m].i - ctx.L.pm[m].o, 0) / past.length : 0;

      const totals = goals.reduce((s, g) => ({ target: s.target + g.target, saved: s.saved + Math.min(g.saved, g.target) }), { target: 0, saved: 0 });
      const needed = goals.reduce((s, g) => s + g.perMonth, 0);
      res.render('goals', {
        title: req.t('nav.goals'),
        active: 'goals',
        ...ctx,
        noPeriod: true,
        goals,
        totals,
        needed,
        avgNet,
        avgMonths: past.length,
      });
    } catch (e) {
      next(e);
    }
  }

  static async create(req, res, next) {
    try {
      const data = readForm(req, { withSaved: true });
      await Goal.create({ ...data, UserId: req.user.id });
      req.flash(req.t('flash.goalAdded', { name: data.name }));
      res.redirect(backTo(req, '/goals'));
    } catch (e) {
      respondError(req, res, next, e);
    }
  }

  static async update(req, res, next) {
    try {
      const g = await findOwn(req);
      const data = readForm(req, { withSaved: true });
      await g.update(data);
      req.flash(req.t('flash.goalUpdated', { name: data.name }));
      res.redirect(backTo(req, '/goals'));
    } catch (e) {
      respondError(req, res, next, e);
    }
  }

  /** Adds money to the envelope or takes some out. */
  static async money(req, res, next) {
    try {
      const g = await findOwn(req);
      const amount = parseAmount(req.body.amount);
      if (!(amount > 0)) throw new Error(req.t('err.amount'));
      const take = req.body.dir === 'take';
      if (take && amount > g.saved) throw new Error(req.t('err.goalTakeTooMuch', { amount: req.F.rp(g.saved) }));
      const saved = Math.round((g.saved + (take ? -amount : amount)) * 100) / 100;
      const wasDone = g.saved >= g.target;
      await g.update({ saved });
      const key = take ? 'flash.goalTaken' : !wasDone && saved >= g.target ? 'flash.goalReached' : 'flash.goalAddedMoney';
      req.flash(req.t(key, { amount: req.F.rp(amount), name: g.name }));
      res.redirect(backTo(req, '/goals'));
    } catch (e) {
      respondError(req, res, next, e);
    }
  }

  static async destroy(req, res, next) {
    try {
      const g = await findOwn(req);
      await g.destroy();
      req.flash(req.t('flash.goalDeleted', { name: g.name }));
      res.redirect(backTo(req, '/goals'));
    } catch (e) {
      respondError(req, res, next, e);
    }
  }
}

module.exports = GoalController;
