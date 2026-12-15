'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class Category extends Model {
    static associate(models) {
      Category.belongsTo(models.User);
      Category.belongsTo(Category, { as: 'parent', foreignKey: 'ParentId' });
      Category.hasMany(Category, { as: 'children', foreignKey: 'ParentId' });
      Category.hasMany(models.Transaction);
      Category.hasOne(models.Budget);
    }
  }

  Category.init({
    UserId: { type: DataTypes.INTEGER, allowNull: false },
    name: {
      type: DataTypes.STRING,
      allowNull: false,
      validate: { notEmpty: { msg: 'val.categoryName' } },
    },
    type: {
      type: DataTypes.STRING(7),
      allowNull: false,
      validate: { isIn: { args: [['income', 'expense']], msg: 'val.categoryType' } },
    },
    ParentId: DataTypes.INTEGER,
    position: { type: DataTypes.INTEGER, defaultValue: 0 },
  }, {
    sequelize,
    modelName: 'Category',
  });

  return Category;
};
