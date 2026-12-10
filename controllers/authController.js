const fs = require('fs');
const path = require('path');
const { sequelize, User, Account, Category } = require('../models');
const { sendWelcomeEmail } = require('../services/mailer');

const DEFAULT_CATEGORIES = JSON.parse(fs.readFileSync(path.join(__dirname, '../data/categories.json'), 'utf-8'));

/** Gives a new user a starter account and category tree. */
async function seedStarterData(UserId, transaction) {
  await Account.create({ UserId, name: 'Akun utama', initialBalance: 0 }, { transaction });
  for (const type of ['expense', 'income']) {
    let pos = 0;
    for (const [parent, subs] of Object.entries(DEFAULT_CATEGORIES[type])) {
      const p = await Category.create({ UserId, name: parent, type, position: pos++ }, { transaction });
      await Category.bulkCreate(subs.map((name, i) => ({ UserId, name, type, ParentId: p.id, position: i })), { transaction });
    }
  }
}

class AuthController {
  static showLogin(req, res) {
    if (req.user) return res.redirect('/');
    res.render('auth/login', { title: 'Masuk', error: null, email: '' });
  }

  static async login(req, res, next) {
    try {
      const email = String(req.body.email || '').trim().toLowerCase();
      const user = email && await User.findOne({ where: sequelize.where(sequelize.fn('lower', sequelize.col('email')), email) });
      if (!user || !user.checkPassword(String(req.body.password || ''))) {
        return res.status(401).render('auth/login', { title: 'Masuk', error: 'Email atau password salah.', email });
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
    res.render('auth/register', { title: 'Daftar', error: null, form: {} });
  }

  static async register(req, res, next) {
    const form = { name: String(req.body.name || '').trim(), email: String(req.body.email || '').trim().toLowerCase() };
    try {
      const user = await sequelize.transaction(async (transaction) => {
        const u = await User.create({ ...form, password: req.body.password, role: 'user' }, { transaction });
        await seedStarterData(u.id, transaction);
        return u;
      });
      sendWelcomeEmail(user).catch((e) => console.warn('Email sambutan gagal dikirim:', e.message));
      req.session.regenerate((err) => {
        if (err) return next(err);
        req.session.userId = user.id;
        req.session.flash = { message: 'Akun dibuat. Mulai dengan impor backup Fast Budget atau catat transaksi pertama.', tone: 'ok' };
        res.redirect('/');
      });
    } catch (e) {
      if (e.name === 'SequelizeValidationError' || e.name === 'SequelizeUniqueConstraintError') {
        return res.status(422).render('auth/register', { title: 'Daftar', error: e.errors.map((x) => x.message).join('. '), form });
      }
      next(e);
    }
  }

  static logout(req, res) {
    req.session.destroy(() => res.redirect('/login'));
  }
}

module.exports = AuthController;
