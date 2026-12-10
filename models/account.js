'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class Account extends Model {
    static associate(models) {
      Account.belongsTo(models.User);
      Account.hasMany(models.Transaction);
    }
  }

  Account.init({
    UserId: { type: DataTypes.INTEGER, allowNull: false },
    name: {
      type: DataTypes.STRING,
      allowNull: false,
      validate: { notEmpty: { msg: 'Nama akun wajib diisi' } },
    },
    accountNumber: DataTypes.STRING,
    initialBalance: {
      type: DataTypes.DECIMAL(15, 2),
      allowNull: false,
      defaultValue: 0,
      get() { return Number(this.getDataValue('initialBalance')); },
    },
    position: { type: DataTypes.INTEGER, defaultValue: 0 },
  }, {
    sequelize,
    modelName: 'Account',
  });

  return Account;
};
