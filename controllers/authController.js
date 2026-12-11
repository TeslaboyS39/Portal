const fs = require('fs');
const path = require('path');
const { sequelize, User, Account, Category } = require('../models');
const { sendWelcomeEmail } = require('../services/mailer');

const DEFAULT_CATEGORIES = JSON.parse(fs.readFileSync(path.join(__dirname, '../data/categories.json'), 'utf-8'));

/** Gives a new user a starter account and category tree in their language. */
async function seedStarterData(UserId, req, transaction) {
  await Account.create({ UserId, name: req.t('start.mainAccount'), initialBalance: 0 }, { transaction });
  const tree = DEFAULT_CATEGORIES[req.lang] || DEFAULT_CATEGORIES.en;
  for (const type of ['expense', 'income']) {
    let pos = 0;
    for (const [parent, subs] of Object.entries(tree[type])) {
      const p = await Category.create({ UserId, name: parent, type, position: pos++ }, { transaction });
      await Category.bulkCreate(subs.map((name, i) => ({ UserId, name, type, ParentId: p.id, position: i })), { transaction });
    }
  }
}

class AuthController {
  static showLogin(req, res) {
    if (req.user) return res.redirect('/');
    res.render('auth/login', { title: req.t('auth.signIn'), error: null, email: '' });
  }

  static async login(req, res, next) {
    try {
      const email = String(req.body.email || '').trim().toLowerCase();
      const user = email && await User.findOne({ where: sequelize.where(sequelize.fn('lower', sequelize.col('email')), email) });
      if (!user || !user.checkPassword(String(req.body.password || ''))) {
        return res.status(401).render('auth/login', { title: req.t('auth.signIn'), error: req.t('auth.error'), email });
      }
      req.session.regenerate((err) => {
        if (err) return next(err);
        req.session.userId = user.id;
        res.redirect(user.role === 'admin' ? '/admin' : '/');
      });
    } catch (e) {
      next(e);
    }
  }

  static showRegister(req, res) {
    if (req.user) return res.redirect('/');
    res.render('auth/register', { title: req.t('auth.createTitle'), error: null, form: {} });
  }

  static async register(req, res, next) {
    const form = { name: String(req.body.name || '').trim(), email: String(req.body.email || '').trim().toLowerCase() };
    try {
      // The unique index is case-sensitive; emails are not.
      if (form.email && await User.findOne({ where: sequelize.where(sequelize.fn('lower', sequelize.col('email')), form.email) })) {
        return res.status(422).render('auth/register', { title: req.t('auth.createTitle'), error: req.t('val.emailTaken'), form });
      }
      const user = await sequelize.transaction(async (transaction) => {
        const u = await User.create({ ...form, password: req.body.password, role: 'user' }, { transaction });
        await seedStarterData(u.id, req, transaction);
        return u;
      });
      sendWelcomeEmail(user, req.t).catch((e) => console.warn('Welcome email not sent:', e.message));
      req.session.regenerate((err) => {
        if (err) return next(err);
        req.session.userId = user.id;
        req.session.flash = { message: req.t('auth.welcome'), tone: 'ok' };
        res.redirect('/');
      });
    } catch (e) {
      if (e.name === 'SequelizeValidationError' || e.name === 'SequelizeUniqueConstraintError') {
        return res.status(422).render('auth/register', { title: req.t('auth.createTitle'), error: e.errors.map((x) => req.t(x.message)).join('. '), form });
      }
      next(e);
    }
  }

  static logout(req, res) {
    req.session.destroy(() => res.redirect('/login'));
  }
}

module.exports = AuthController;
