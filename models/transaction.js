'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class Transaction extends Model {
    static associate(models) {
      Transaction.belongsTo(models.User);
      Transaction.belongsTo(models.Account);
      Transaction.belongsTo(models.Category);
    }
  }

  Transaction.init({
    UserId: { type: DataTypes.INTEGER, allowNull: false },
    AccountId: { type: DataTypes.INTEGER, allowNull: false },
    CategoryId: { type: DataTypes.INTEGER, allowNull: false },
    type: {
      type: DataTypes.STRING(7),
      allowNull: false,
      validate: { isIn: { args: [['income', 'expense']], msg: 'Jenis transaksi tidak valid' } },
    },
    amount: {
      type: DataTypes.DECIMAL(15, 2),
      allowNull: false,
      validate: { min: { args: [0.01], msg: 'Nominal harus lebih dari 0' } },
      get() { return Number(this.getDataValue('amount')); },
    },
    date: {
      type: DataTypes.DATE,
      allowNull: false,
      validate: { isDate: { msg: 'Tanggal tidak valid' } },
    },
    note: DataTypes.TEXT,
    counterparty: DataTypes.STRING,
  }, {
    sequelize,
    modelName: 'Transaction',
  });

  return Transaction;
};
