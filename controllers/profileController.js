const { Op } = require('sequelize');
const { sequelize, User } = require('../models');
const { pageContext, formErrorMessage } = require('./context');

class ProfileController {
  static async show(req, res, next) {
    try {
      const ctx = await pageContext(req);
      res.render('profile', { title: req.t('nav.profile'), active: 'profile', ...ctx });
    } catch (e) {
      next(e);
    }
  }

  static async update(req, res, next) {
    try {
      const email = String(req.body.email || '').trim().toLowerCase();
      // The unique index is case-sensitive; emails are not.
      const clash = email && await User.findOne({ where: { id: { [Op.ne]: req.user.id }, [Op.and]: sequelize.where(sequelize.fn('lower', sequelize.col('email')), email) } });
      if (clash) throw new Error(req.t('val.emailTaken'));
      await req.user.update({ name: String(req.body.name || '').trim() || null, email });
      req.flash(req.t('flash.profileSaved'));
    } catch (e) {
      const msg = formErrorMessage(e, req.t);
      if (!msg) return next(e);
      req.flash(msg, 'error');
    }
    res.redirect('/profile');
  }

  static async password(req, res, next) {
    try {
      const { current, next: fresh, confirm } = req.body;
      if (!req.user.checkPassword(String(current || ''))) throw new Error(req.t('err.currentPassword'));
      if (fresh !== confirm) throw new Error(req.t('err.passwordMismatch'));
      await req.user.update({ password: fresh });
      req.flash(req.t('flash.passwordChanged'));
    } catch (e) {
      const msg = formErrorMessage(e, req.t);
      if (!msg) return next(e);
      req.flash(msg, 'error');
    }
    res.redirect('/profile');
  }
}

module.exports = ProfileController;
