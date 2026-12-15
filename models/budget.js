'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class Budget extends Model {
    static associate(models) {
      Budget.belongsTo(models.User);
      Budget.belongsTo(models.Category);
    }
  }

  Budget.init({
    UserId: { type: DataTypes.INTEGER, allowNull: false },
    CategoryId: { type: DataTypes.INTEGER, allowNull: false },
    amount: {
      type: DataTypes.DECIMAL(15, 2),
      allowNull: false,
      validate: { min: { args: [0.01], msg: 'val.amount' } },
      get() { return Number(this.getDataValue('amount')); },
    },
  }, {
    sequelize,
    modelName: 'Budget',
  });

  return Budget;
};
