require('dotenv').config();
const path = require('path');
const express = require('express');
const session = require('express-session');
const { attachUser, flash } = require('./middlewares/auth');
const { prefs, setPrefs } = require('./middlewares/prefs');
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

app.use(prefs);
app.use((req, res, next) => {
  res.locals.icon = icon;
  res.locals.path = req.path;
  res.locals.originalUrl = req.originalUrl;
  next();
});
app.use(flash);
app.use(attachUser);
app.get('/prefs', setPrefs);
app.use(require('./routes'));

app.use((req, res) => res.status(404).render('error', { title: req.t('err.notFound'), message: req.t('err.notFoundText') }));
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  console.error(err);
  const t = req.t || ((k) => k);
  res.status(500).render('error', { title: t('err.server'), message: t('err.serverText') });
});

app.listen(port, () => {
  console.log(`Portal running at http://localhost:${port}`);
});
