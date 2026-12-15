// Forgotten password: email a one-time link, then let its holder pick a new password.
// The token is random, stored only as a SHA-256 hash, valid for an hour and
// cleared once used. The request form answers the same way whether or not the
// email is registered, so it cannot be used to find out who has an account.
const crypto = require('crypto');
const { sequelize, User } = require('../models');
const { sendResetEmail } = require('../services/mailer');

const TTL = 60 * 60 * 1000;
const COOLDOWN = 60 * 1000;
const recent = new Map(); // email -> time of the last request, to stop mail floods

const hash = (token) => crypto.createHash('sha256').update(token).digest('hex');

function baseUrl(req) {
  return (process.env.APP_URL || `${req.protocol}://${req.get('host')}`).replace(/\/+$/, '');
}

async function userForToken(token) {
  if (!/^[a-f0-9]{64}$/.test(token || '')) return null;
  const user = await User.findOne({ where: { resetTokenHash: hash(token) } });
  if (!user || !user.resetTokenExpires || user.resetTokenExpires < new Date()) return null;
  return user;
}

class PasswordController {
  static showForgot(req, res) {
    if (req.user) return res.redirect('/');
    res.render('auth/forgot', { title: req.t('auth.forgotTitle'), sent: false, email: '' });
  }

  static async forgot(req, res, next) {
    const email = String(req.body.email || '').trim().toLowerCase();
    try {
      const last = recent.get(email) || 0;
      if (email && Date.now() - last > COOLDOWN) {
        if (recent.size > 5000) for (const [k, at] of recent) if (Date.now() - at > COOLDOWN) recent.delete(k);
        recent.set(email, Date.now());
        const user = await User.findOne({ where: sequelize.where(sequelize.fn('lower', sequelize.col('email')), email) });
        if (user) {
          const token = crypto.randomBytes(32).toString('hex');
          await user.update({ resetTokenHash: hash(token), resetTokenExpires: new Date(Date.now() + TTL) });
          sendResetEmail(user, `${baseUrl(req)}/reset/${token}`, req.t).catch((e) => console.warn('Reset email not sent:', e.message));
        }
      }
      res.render('auth/forgot', { title: req.t('auth.forgotTitle'), sent: true, email });
    } catch (e) {
      next(e);
    }
  }

  static async showReset(req, res, next) {
    try {
      const user = await userForToken(req.params.token);
      res.status(user ? 200 : 410).render('auth/reset', { title: req.t('auth.resetTitle'), valid: !!user, error: null, token: req.params.token });
    } catch (e) {
      next(e);
    }
  }

  static async reset(req, res, next) {
    const { token } = req.params;
    const render = (status, error) => res.status(status).render('auth/reset', { title: req.t('auth.resetTitle'), valid: true, error, token });
    try {
      const user = await userForToken(token);
      if (!user) return res.status(410).render('auth/reset', { title: req.t('auth.resetTitle'), valid: false, error: null, token });
      const next1 = String(req.body.next || '');
      if (next1 !== String(req.body.confirm || '')) return render(422, req.t('err.passwordMismatch'));
      user.password = next1;
      user.resetTokenHash = null;
      user.resetTokenExpires = null;
      await user.save();
      req.flash(req.t('flash.passwordReset'));
      res.redirect('/login');
    } catch (e) {
      if (e.name === 'SequelizeValidationError') return render(422, e.errors.map((x) => req.t(x.message)).join('. '));
      next(e);
    }
  }
}

module.exports = PasswordController;
