'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class Transfer extends Model {
    static associate(models) {
      Transfer.belongsTo(models.User);
      Transfer.belongsTo(models.Account, { as: 'from', foreignKey: 'FromAccountId' });
      Transfer.belongsTo(models.Account, { as: 'to', foreignKey: 'ToAccountId' });
    }
  }

  Transfer.init({
    UserId: { type: DataTypes.INTEGER, allowNull: false },
    FromAccountId: { type: DataTypes.INTEGER, allowNull: false },
    ToAccountId: {
      type: DataTypes.INTEGER,
      allowNull: false,
      validate: {
        differs(value) {
          if (Number(value) === Number(this.FromAccountId)) throw new Error('val.transferSame');
        },
      },
    },
    amount: {
      type: DataTypes.DECIMAL(15, 2),
      allowNull: false,
      validate: { min: { args: [0.01], msg: 'val.amount' } },
      get() { return Number(this.getDataValue('amount')); },
    },
    date: {
      type: DataTypes.DATE,
      allowNull: false,
      validate: { isDate: { msg: 'val.date' } },
    },
    note: DataTypes.TEXT,
  }, {
    sequelize,
    modelName: 'Transfer',
  });

  return Transfer;
};
