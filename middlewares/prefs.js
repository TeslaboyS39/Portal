// Language and theme preferences, kept in plain cookies so they survive
// signing out and work on the login page too.
const { LANGS, DEFAULT_LANG, locale, clientStrings } = require('../helpers/i18n');
const { backTo } = require('./auth');

const THEMES = ['system', 'light', 'dark'];
const YEAR = 1000 * 60 * 60 * 24 * 365;

function readCookies(header = '') {
  const out = {};
  for (const part of header.split(';')) {
    const i = part.indexOf('=');
    if (i > 0) { try { out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim()); } catch { /* ignore a malformed cookie */ } }
  }
  return out;
}

/** Sets req.t / req.F and the matching view locals for every request. */
function prefs(req, res, next) {
  const c = readCookies(req.headers.cookie);
  const { lang, t, F } = locale(LANGS.includes(c.lang) ? c.lang : DEFAULT_LANG);
  req.lang = lang;
  req.t = t;
  req.F = F;
  res.locals.lang = lang;
  res.locals.t = t;
  res.locals.F = F;
  res.locals.clientStrings = clientStrings(t);
  res.locals.theme = THEMES.includes(c.theme) ? c.theme : 'system';
  res.locals.langs = LANGS;
  res.locals.themes = THEMES;
  next();
}

/** GET /prefs?lang=id&theme=dark&back=/analytics — the no-JS path for the switches. */
function setPrefs(req, res) {
  const opts = { maxAge: YEAR, sameSite: 'lax', path: '/' };
  if (LANGS.includes(req.query.lang)) res.cookie('lang', req.query.lang, opts);
  if (THEMES.includes(req.query.theme)) res.cookie('theme', req.query.theme, opts);
  res.redirect(backTo(req, '/'));
}

module.exports = { prefs, setPrefs, THEMES };
