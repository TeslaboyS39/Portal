require('dotenv').config();
const path = require('path');
const express = require('express');
const session = require('express-session');
const { attachUser, flash } = require('./middlewares/auth');
const F = require('./helpers/format');
const { icon } = require('./helpers/icons');

const app = express();
const port = Number(process.env.PORT) || 3000;

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

app.use(express.static(path.join(__dirname, 'public'), { maxAge: '1h' }));
app.use(express.urlencoded({ extended: false }));
app.use(session({
  secret: process.env.SESSION_SECRET || 'portal-dev-secret',
  resave: false,
  saveUninitialized: false,
  cookie: { httpOnly: true, sameSite: 'lax', maxAge: 1000 * 60 * 60 * 24 * 14 },
}));

app.use((req, res, next) => {
  res.locals.F = F;
  res.locals.icon = icon;
  res.locals.path = req.path;
  res.locals.originalUrl = req.originalUrl;
  next();
});
app.use(flash);
app.use(attachUser);
app.use(require('./routes'));

app.use((req, res) => res.status(404).render('error', { title: 'Halaman tidak ditemukan', message: 'Alamat yang kamu buka tidak ada.' }));
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).render('error', { title: 'Terjadi kesalahan', message: 'Ada yang salah di server. Coba lagi sebentar.' });
});

app.listen(port, () => {
  console.log(`Portal berjalan di http://localhost:${port}`);
});
