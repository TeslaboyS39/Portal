'use strict';
const fs = require('fs');
const bcrypt = require('bcrypt');

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  up(queryInterface) {
    const now = new Date();
    const users = JSON.parse(fs.readFileSync('./data/users.json', 'utf-8')).map((u) => ({
      ...u,
      password: bcrypt.hashSync(u.password, 10),
      createdAt: now,
      updatedAt: now,
    }));
    return queryInterface.bulkInsert('Users', users, {});
  },

  // Truncate with restartIdentity so a re-seed gets ids 1..n again
  // (cascade also clears the demo user's accounts, categories and transactions).
  down(queryInterface) {
    return queryInterface.bulkDelete('Users', null, { truncate: true, cascade: true, restartIdentity: true });
  },
};
