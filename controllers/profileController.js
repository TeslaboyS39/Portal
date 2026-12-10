const { pageContext, formErrorMessage } = require('./context');

class ProfileController {
  static async show(req, res, next) {
    try {
      const ctx = await pageContext(req);
      res.render('profile', { title: 'Profil', active: 'profile', ...ctx });
    } catch (e) {
      next(e);
    }
  }

  static async update(req, res, next) {
    try {
      await req.user.update({
        name: String(req.body.name || '').trim() || null,
        email: String(req.body.email || '').trim().toLowerCase(),
      });
      req.flash('Profil disimpan.');
    } catch (e) {
      const msg = formErrorMessage(e);
      if (!msg) return next(e);
      req.flash(msg, 'error');
    }
    res.redirect('/profile');
  }

  static async password(req, res, next) {
    try {
      const { current, next: fresh, confirm } = req.body;
      if (!req.user.checkPassword(String(current || ''))) throw new Error('Password sekarang salah.');
      if (fresh !== confirm) throw new Error('Konfirmasi password baru tidak sama.');
      await req.user.update({ password: fresh });
      req.flash('Password diganti.');
    } catch (e) {
      const msg = formErrorMessage(e);
      if (!msg) return next(e);
      req.flash(msg, 'error');
    }
    res.redirect('/profile');
  }
}

module.exports = ProfileController;
