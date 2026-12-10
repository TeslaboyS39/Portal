'use strict';

/**
 * Restructures the schema into a personal-finance ledger:
 * - Users gain `name`; UserDetails is folded into Users and dropped.
 * - Accounts belong to a user and keep an opening balance; the current
 *   balance is derived from transactions, never stored.
 * - Categories belong to a user, have a type (income / expense) and an
 *   optional parent, giving a two-level tree.
 * - Transactions reference an account and a category.
 *
 * Old tables only ever held demo data, so they are dropped and rebuilt.
 */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.dropTable('UserDetails');
    await queryInterface.dropTable('Transactions');
    await queryInterface.dropTable('Accounts');
    await queryInterface.dropTable('Categories');

    await queryInterface.addColumn('Users', 'name', { type: Sequelize.STRING });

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

    await queryInterface.createTable('Accounts', {
      id,
      UserId: userRef,
      name: { type: Sequelize.STRING, allowNull: false },
      accountNumber: { type: Sequelize.STRING },
      initialBalance: { type: Sequelize.DECIMAL(15, 2), allowNull: false, defaultValue: 0 },
      position: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 0 },
      ...timestamps,
    });

    await queryInterface.createTable('Categories', {
      id,
      UserId: userRef,
      name: { type: Sequelize.STRING, allowNull: false },
      type: { type: Sequelize.STRING(7), allowNull: false },
      ParentId: {
        type: Sequelize.INTEGER,
        references: { model: 'Categories', key: 'id' },
        onDelete: 'RESTRICT',
      },
      position: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 0 },
      ...timestamps,
    });
    await queryInterface.addIndex('Categories', ['UserId', 'type', 'name'], { unique: true });

    await queryInterface.createTable('Transactions', {
      id,
      UserId: userRef,
      AccountId: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: { model: 'Accounts', key: 'id' },
        onDelete: 'RESTRICT',
      },
      CategoryId: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: { model: 'Categories', key: 'id' },
        onDelete: 'RESTRICT',
      },
      type: { type: Sequelize.STRING(7), allowNull: false },
      amount: { type: Sequelize.DECIMAL(15, 2), allowNull: false },
      date: { type: Sequelize.DATE, allowNull: false },
      note: { type: Sequelize.TEXT },
      counterparty: { type: Sequelize.STRING },
      ...timestamps,
    });
    await queryInterface.addIndex('Transactions', ['UserId', 'date']);
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.dropTable('Transactions');
    await queryInterface.dropTable('Categories');
    await queryInterface.dropTable('Accounts');
    await queryInterface.removeColumn('Users', 'name');

    const timestamps = {
      createdAt: { allowNull: false, type: Sequelize.DATE },
      updatedAt: { allowNull: false, type: Sequelize.DATE },
    };
    const id = { allowNull: false, autoIncrement: true, primaryKey: true, type: Sequelize.INTEGER };
    const userRef = { type: Sequelize.INTEGER, references: { model: 'Users', key: 'id' } };

    await queryInterface.createTable('Categories', { id, categoryName: Sequelize.STRING, ...timestamps });
    await queryInterface.createTable('Transactions', {
      id,
      transactionName: Sequelize.STRING,
      transactionDate: Sequelize.DATE,
      amount: Sequelize.INTEGER,
      description: Sequelize.TEXT,
      transactionType: Sequelize.STRING,
      UserId: userRef,
      CategoryId: { type: Sequelize.INTEGER, references: { model: 'Categories', key: 'id' } },
      ...timestamps,
    });
    await queryInterface.createTable('Accounts', {
      id,
      bankName: Sequelize.STRING,
      accountNumber: Sequelize.STRING,
      UserId: userRef,
      accountBalance: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 0 },
      ...timestamps,
    });
    await queryInterface.createTable('UserDetails', {
      id,
      userName: Sequelize.STRING,
      userProfilePicture: Sequelize.STRING,
      userBirthDate: Sequelize.STRING,
      balance: Sequelize.INTEGER,
      ...timestamps,
    });
  },
};
