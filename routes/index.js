const router = require('express').Router();
const express = require('express');
const { requireAuth, requireAdmin } = require('../middlewares/auth');
const Auth = require('../controllers/authController');
const Dashboard = require('../controllers/dashboardController');
const Tx = require('../controllers/transactionController');
const Cat = require('../controllers/categoryController');
const Acc = require('../controllers/accountController');
const Import = require('../controllers/importController');
const Profile = require('../controllers/profileController');
const Admin = require('../controllers/adminController');
const Transfer = require('../controllers/transferController');
const Budget = require('../controllers/budgetController');
const Goal = require('../controllers/goalController');
const Password = require('../controllers/passwordController');

router.get('/login', Auth.showLogin);
router.post('/login', Auth.login);
router.get('/register', Auth.showRegister);
router.post('/register', Auth.register);
router.post('/logout', Auth.logout);
router.get('/forgot', Password.showForgot);
router.post('/forgot', Password.forgot);
router.get('/reset/:token', Password.showReset);
router.post('/reset/:token', Password.reset);

router.use(requireAuth);

router.get('/', Dashboard.overview);
router.get('/analytics', Dashboard.analytics);

router.get('/transactions', Tx.list);
router.get('/transactions/export.csv', Tx.exportCsv);
router.post('/transactions', Tx.create);
router.post('/transactions/:id', Tx.update);
router.post('/transactions/:id/delete', Tx.destroy);

router.get('/categories', Cat.list);
router.get('/categories/:id', Cat.detail);
router.post('/categories', Cat.create);
router.post('/categories/:id', Cat.update);
router.post('/categories/:id/delete', Cat.destroy);

router.get('/accounts', Acc.list);
router.post('/accounts', Acc.create);
router.post('/accounts/:id', Acc.update);
router.post('/accounts/:id/delete', Acc.destroy);

router.post('/transfers', Transfer.create);
router.post('/transfers/:id', Transfer.update);
router.post('/transfers/:id/delete', Transfer.destroy);

router.get('/budgets', Budget.list);
router.post('/budgets', Budget.create);
router.post('/budgets/:id', Budget.update);
router.post('/budgets/:id/delete', Budget.destroy);

router.get('/goals', Goal.list);
router.post('/goals', Goal.create);
router.post('/goals/:id', Goal.update);
router.post('/goals/:id/money', Goal.money);
router.post('/goals/:id/delete', Goal.destroy);

router.get('/import', Import.show);
router.post('/import', express.raw({ type: 'application/octet-stream', limit: '60mb' }), Import.upload);

router.get('/profile', Profile.show);
router.post('/profile', Profile.update);
router.post('/profile/password', Profile.password);

router.get('/admin', requireAdmin, Admin.users);

module.exports = router;
