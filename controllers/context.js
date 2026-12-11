// What every signed-in page needs: the ledger, the chosen period, the
// grouping mode and the data the "new transaction" dialog is built from.
const { loadLedger } = require('../services/ledger');
const { resolvePeriod } = require('../services/period');

function categoryTree(categories, type) {
  const own = categories.filter((c) => c.type === type);
  return own
    .filter((c) => !c.ParentId)
    .map((p) => ({ id: p.id, name: p.name, children: own.filter((c) => c.ParentId === p.id).map((c) => ({ id: c.id, name: c.name })) }));
}

async function pageContext(req) {
  const L = await loadLedger(req.user.id);
  const P = resolvePeriod(req, L.months);
  if (req.query.group === 'parent' || req.query.group === 'sub') req.session.group = req.query.group;
  const group = req.session.group || 'sub';
  const last = { 0: null, 1: null };
  for (let i = L.tx.length - 1; i >= 0 && (last[0] == null || last[1] == null); i--) {
    const t = L.tx[i];
    if (last[t.ie] == null) last[t.ie] = t.cid;
  }
  const dialog = {
    cats: { expense: categoryTree(L.categories, 'expense'), income: categoryTree(L.categories, 'income') },
    accounts: L.accounts.map((a) => ({ id: a.id, name: a.name })),
    lastCat: { expense: last[0], income: last[1] },
  };
  return { L, P, group, dialog };
}

/**
 * Message to show the user for an error raised while handling a form, or
 * null when it is a real failure that should reach the error page.
 */
function formErrorMessage(e, t) {
  if (e.name === 'Error') return e.message;
  if (e.name === 'SequelizeValidationError' || e.name === 'SequelizeUniqueConstraintError') return e.errors.map((x) => t(x.message)).join('. ');
  return null;
}

module.exports = { pageContext, categoryTree, formErrorMessage };
