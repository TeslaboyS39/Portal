'use strict';

/**
 * Planning features:
 * - Transfers move money between two of a user's accounts. They change
 *   account balances but are neither income nor expense, so they live in
 *   their own table and never reach the cash-flow figures.
 * - Budgets set a monthly spending limit on one expense category
 *   (a parent budget also counts its sub-categories).
 * - Goals are savings envelopes: a target, an amount set aside so far and
 *   an optional deadline.
 * - Users gain a password-reset token (stored hashed) and its expiry.
 */
module.exports = {
  async up(queryInterface, Sequelize) {
    const timestamps = {
      createdAt: { allowNull: false, type: Sequelize.DATE },
      updatedAt: { allowNull: false, type: Sequelize.DATE },
    };
    const id = { allowNull: false, autoIncrement: true, primaryKey: true, type: Sequelize.INTEGER };
    const userRef = {
      type: Sequelize.INTEGER,
      allowNull: false,
      references: { model: 'Users', key: 'id' },
      onDelete: 'CASCADE',
    };
    const accountRef = {
      type: Sequelize.INTEGER,
      allowNull: false,
      references: { model: 'Accounts', key: 'id' },
      onDelete: 'RESTRICT',
    };

    await queryInterface.createTable('Transfers', {
      id,
      UserId: userRef,
      FromAccountId: accountRef,
      ToAccountId: accountRef,
      amount: { type: Sequelize.DECIMAL(15, 2), allowNull: false },
      date: { type: Sequelize.DATE, allowNull: false },
      note: { type: Sequelize.TEXT },
      ...timestamps,
    });
    await queryInterface.addIndex('Transfers', ['UserId', 'date']);

    await queryInterface.createTable('Budgets', {
      id,
      UserId: userRef,
      CategoryId: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: { model: 'Categories', key: 'id' },
        onDelete: 'CASCADE',
      },
      amount: { type: Sequelize.DECIMAL(15, 2), allowNull: false },
      ...timestamps,
    });
    await queryInterface.addIndex('Budgets', ['UserId', 'CategoryId'], { unique: true });

    await queryInterface.createTable('Goals', {
      id,
      UserId: userRef,
      name: { type: Sequelize.STRING, allowNull: false },
      target: { type: Sequelize.DECIMAL(15, 2), allowNull: false },
      saved: { type: Sequelize.DECIMAL(15, 2), allowNull: false, defaultValue: 0 },
      deadline: { type: Sequelize.DATEONLY },
      ...timestamps,
    });

    await queryInterface.addColumn('Users', 'resetTokenHash', { type: Sequelize.STRING(64) });
    await queryInterface.addColumn('Users', 'resetTokenExpires', { type: Sequelize.DATE });
  },

  async down(queryInterface) {
    await queryInterface.removeColumn('Users', 'resetTokenExpires');
    await queryInterface.removeColumn('Users', 'resetTokenHash');
    await queryInterface.dropTable('Goals');
    await queryInterface.dropTable('Budgets');
    await queryInterface.dropTable('Transfers');
  },
};
