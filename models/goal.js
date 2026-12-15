'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class Goal extends Model {
    static associate(models) {
      Goal.belongsTo(models.User);
    }
  }

  Goal.init({
    UserId: { type: DataTypes.INTEGER, allowNull: false },
    name: {
      type: DataTypes.STRING,
      allowNull: false,
      validate: { notEmpty: { msg: 'val.goalName' } },
    },
    target: {
      type: DataTypes.DECIMAL(15, 2),
      allowNull: false,
      validate: { min: { args: [0.01], msg: 'val.amount' } },
      get() { return Number(this.getDataValue('target')); },
    },
    saved: {
      type: DataTypes.DECIMAL(15, 2),
      allowNull: false,
      defaultValue: 0,
      validate: { min: { args: [0], msg: 'val.goalSaved' } },
      get() { return Number(this.getDataValue('saved')); },
    },
    deadline: DataTypes.DATEONLY,
  }, {
    sequelize,
    modelName: 'Goal',
  });

  return Goal;
};
