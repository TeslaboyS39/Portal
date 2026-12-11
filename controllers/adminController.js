const { sequelize, User } = require('../models');

class AdminController {
  static async users(req, res, next) {
    try {
      const users = await User.findAll({
        attributes: [
          'id', 'email', 'name', 'role', 'createdAt',
          [sequelize.literal('(SELECT COUNT(*) FROM "Transactions" t WHERE t."UserId" = "User"."id")'), 'txCount'],
          [sequelize.literal('(SELECT MAX(t."date") FROM "Transactions" t WHERE t."UserId" = "User"."id")'), 'lastTx'],
        ],
        order: [['id', 'ASC']],
        raw: true,
      });
      res.render('admin', { title: req.t('nav.users'), active: 'admin', users, P: null, dialog: null });
    } catch (e) {
      next(e);
    }
  }
}

module.exports = AdminController;
