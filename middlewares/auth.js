const { User } = require('../models');

/** Loads the signed-in user (if any) into req.user and res.locals.user. */
async function attachUser(req, res, next) {
  res.locals.user = null;
  if (!req.session.userId) return next();
  try {
    const user = await User.findByPk(req.session.userId);
    if (!user) {
      req.session.userId = null;
      return next();
    }
    req.user = user;
    res.locals.user = user;
    next();
  } catch (e) {
    next(e);
  }
}

function requireAuth(req, res, next) {
  if (!req.user) return res.redirect('/login');
  next();
}

function requireAdmin(req, res, next) {
  if (!req.user) return res.redirect('/login');
  if (req.user.role !== 'admin') return res.status(403).render('error', { title: req.t('err.forbidden'), message: req.t('err.forbiddenText') });
  next();
}

/** One-shot messages that survive a redirect: req.flash(req.t('flash.profileSaved')). */
function flash(req, res, next) {
  res.locals.flash = req.session.flash || null;
  delete req.session.flash;
  req.flash = (message, tone = 'ok') => { req.session.flash = { message, tone }; };
  next();
}

/** Redirect target from a form's hidden "back" field, limited to this site. */
function backTo(req, fallback = '/') {
  const b = req.body?.back || req.query?.back;
  return typeof b === 'string' && b.startsWith('/') && !b.startsWith('//') ? b : fallback;
}

module.exports = { attachUser, requireAuth, requireAdmin, flash, backTo };
