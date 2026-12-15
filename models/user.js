'use strict';
const { Model } = require('sequelize');
const bcrypt = require('bcrypt');

module.exports = (sequelize, DataTypes) => {
  class User extends Model {
    static associate(models) {
      User.hasMany(models.Account);
      User.hasMany(models.Category);
      User.hasMany(models.Transaction);
      User.hasMany(models.Transfer);
      User.hasMany(models.Budget);
      User.hasMany(models.Goal);
    }

    checkPassword(plain) {
      return bcrypt.compareSync(plain, this.password);
    }

    get displayName() {
      return this.name || this.email.split('@')[0];
    }
  }

  User.init({
    email: {
      type: DataTypes.STRING,
      allowNull: false,
      unique: { msg: 'val.emailTaken' },
      validate: {
        notNull: { msg: 'val.emailRequired' },
        notEmpty: { msg: 'val.emailRequired' },
        isEmail: { msg: 'val.emailFormat' },
      },
    },
    password: {
      type: DataTypes.STRING,
      allowNull: false,
      validate: {
        notNull: { msg: 'val.passwordRequired' },
        len: { args: [6, 72], msg: 'val.passwordLength' },
      },
    },
    name: {
      type: DataTypes.STRING,
      validate: { len: { args: [0, 80], msg: 'val.nameLength' } },
    },
    role: { type: DataTypes.STRING, defaultValue: 'user' },
    resetTokenHash: DataTypes.STRING(64),
    resetTokenExpires: DataTypes.DATE,
  }, {
    sequelize,
    modelName: 'User',
  });

  // Hash only when the password itself changed, so profile edits don't re-hash the hash.
  User.beforeSave((user) => {
    if (user.changed('password')) user.password = bcrypt.hashSync(user.password, 10);
  });

  return User;
};
