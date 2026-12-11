// Tiny translation layer: t('key', { name: 'x', n: 3 }) looks the key up in the
// active language, falls back to English, and fills {placeholders}. When the
// params carry n === 1 and the language has a 'key_one' entry, that one is used.
const F = require('./format');

const DICTS = { en: require('../locales/en'), id: require('../locales/id') };
const LANGS = Object.keys(DICTS);
const DEFAULT_LANG = 'en';

function translator(lang) {
  const d = DICTS[lang] || DICTS[DEFAULT_LANG];
  const fb = DICTS[DEFAULT_LANG];
  return function t(key, params = {}) {
    let s = (String(params.n) === '1' && d[`${key}_one`]) || d[key] || fb[key] || key;
    return s.replace(/\{(\w+)\}/g, (m, k) => (params[k] ?? m));
  };
}

/** Everything a request needs to speak one language. */
function locale(lang) {
  const l = LANGS.includes(lang) ? lang : DEFAULT_LANG;
  return { lang: l, t: translator(l), F: F.make(l) };
}

/** Subset of strings the browser scripts need (public/js/app.js, charts.js). */
function clientStrings(t) {
  const keys = ['tx.new', 'tx.edit', 'tx.duplicateTitle', 'tx.amountUnknown', 'tx.amountPositive', 'tx.general', 'common.delete'];
  return Object.fromEntries(keys.map((k) => [k, t(k)]));
}

module.exports = { LANGS, DEFAULT_LANG, locale, translator, clientStrings };
