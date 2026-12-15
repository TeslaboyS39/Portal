// Page behaviour: the transaction dialog, confirm prompts, flash toast,
// period picker, theme switch and keyboard shortcut. Server-rendered pages
// work without it; this only makes them quicker to use.
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const LANG = document.documentElement.lang || 'en';
  const nf = new Intl.NumberFormat(LANG === 'id' ? 'id-ID' : 'en-US', { maximumFractionDigits: 0 });
  const I18N = window.I18N || {};
  const tr = (k, p = {}) => (I18N[k] || k).replace(/\{(\w+)\}/g, (m, x) => (p[x] ?? m));
  const pad = (n) => String(n).padStart(2, '0');
  const localInput = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;

  // Same rules as parseAmount in helpers/format.js.
  function parseAmount(input) {
    let s = String(input ?? '').toLowerCase().replace(/\s|rp|idr/g, '');
    let mul = 1;
    const m = s.match(/(juta|jt|ribu|rb|k|mio|mn|m)$/);
    if (m) { mul = /^(juta|jt|mio|mn|m)$/.test(m[1]) ? 1e6 : 1e3; s = s.slice(0, -m[1].length); }
    if (!/^[\d.,]+$/.test(s) || !/\d/.test(s)) return NaN;
    const seps = s.match(/[.,]/g) || [];
    if (seps.length) {
      const last = Math.max(s.lastIndexOf('.'), s.lastIndexOf(','));
      const thousandsOnly = new Set(seps).size === 1 && (seps.length > 1 || /^\d{3}$/.test(s.slice(last + 1)));
      s = thousandsOnly ? s.replace(/[.,]/g, '') : s.slice(0, last).replace(/[.,]/g, '') + '.' + s.slice(last + 1);
    }
    if (!/^\d+(\.\d+)?$/.test(s)) return NaN;
    return Math.round(parseFloat(s) * mul * 100) / 100;
  }

  const DATA = window.PORTAL || null;

  /* ---------- transaction dialog ---------- */
  const dlg = $('#dlg-tx');
  if (dlg && DATA) {
    const form = $('#tx-form');
    const amt = $('#tx-amount'), hint = $('#tx-amount-hint');
    const catSel = $('#tx-category');
    const HINT = hint.textContent;
    let type = 'expense';

    const fillCats = (t, selected) => {
      catSel.textContent = '';
      for (const p of DATA.cats[t]) {
        const g = document.createElement('optgroup');
        g.label = p.name;
        const self = document.createElement('option');
        self.value = p.id; self.textContent = p.children.length ? tr('tx.general', { name: p.name }) : p.name;
        g.appendChild(self);
        for (const c of p.children) {
          const o = document.createElement('option');
          o.value = c.id; o.textContent = c.name;
          g.appendChild(o);
        }
        catSel.appendChild(g);
      }
      const want = selected ?? DATA.lastCat[t];
      if (want != null && $(`option[value="${want}"]`, catSel)) catSel.value = String(want);
    };
    const setType = (t, selected) => {
      type = t;
      $$('input[name="type"]', form).forEach((r) => { r.checked = r.value === t; });
      fillCats(t, selected);
    };
    const updHint = () => {
      const v = parseAmount(amt.value);
      hint.textContent = !amt.value ? HINT : Number.isNaN(v) ? tr('tx.amountUnknown') : `= Rp${nf.format(v)}`;
      hint.classList.toggle('bad', !!amt.value && Number.isNaN(v));
    };

    $$('input[name="type"]', form).forEach((r) => r.addEventListener('change', () => setType(r.value)));
    amt.addEventListener('input', updHint);

    window.openTx = (tx, { duplicate = false } = {}) => {
      const editing = tx && !duplicate;
      form.action = editing ? `/transactions/${tx.id}` : '/transactions';
      $('#tx-title').textContent = tr(editing ? 'tx.edit' : duplicate ? 'tx.duplicateTitle' : 'tx.new');
      $('#tx-delete').hidden = !editing;
      $('#tx-duplicate').hidden = !editing;
      $('#tx-delete').formAction = editing ? `/transactions/${tx.id}/delete` : '';
      setType(tx ? tx.type : 'expense', tx ? tx.cid : null);
      amt.value = tx ? nf.format(tx.v) : '';
      $('#tx-date').value = tx && !duplicate ? tx.date : localInput(new Date());
      $('#tx-note').value = tx ? tx.n : '';
      $('#tx-who').value = tx ? tx.w : '';
      $('#tx-account').value = String(tx ? tx.aid : DATA.accounts[0]?.id ?? '');
      dlg.dataset.tx = tx ? JSON.stringify(tx) : '';
      updHint();
      dlg.showModal();
      setTimeout(() => amt.focus(), 20);
    };

    $('#tx-duplicate').addEventListener('click', () => {
      const tx = JSON.parse(dlg.dataset.tx || 'null');
      dlg.close();
      window.openTx(tx, { duplicate: true });
    });
    $('#tx-cancel').addEventListener('click', () => dlg.close());
    form.addEventListener('submit', (e) => {
      if (e.submitter?.id === 'tx-delete') return; // handled by the confirm flow
      if (!(parseAmount(amt.value) > 0)) {
        e.preventDefault();
        hint.textContent = tr('tx.amountPositive');
        hint.classList.add('bad');
        amt.focus();
      }
    });

    document.addEventListener('click', (e) => {
      const opener = e.target.closest('[data-new-tx]');
      if (opener) { e.preventDefault(); window.openTx(null); return; }
      const row = e.target.closest('[data-tx]');
      if (row && !e.target.closest('a, form')) { e.preventDefault(); window.openTx(JSON.parse(row.dataset.tx)); }
    });
    document.addEventListener('keydown', (e) => {
      if (e.key.toLowerCase() !== 'n' || e.ctrlKey || e.metaKey || e.altKey) return;
      if ($('dialog[open]') || /INPUT|SELECT|TEXTAREA/.test(document.activeElement?.tagName || '')) return;
      e.preventDefault();
      window.openTx(null);
    });
  }

  /* ---------- generic dialogs: [data-open="#id"] opens, [data-close] closes ---------- */
  document.addEventListener('click', (e) => {
    const o = e.target.closest('[data-open]');
    if (o) {
      const d = $(o.dataset.open);
      if (!d) return;
      e.preventDefault();
      if (o.dataset.fill) {
        const values = JSON.parse(o.dataset.fill);
        for (const [k, v] of Object.entries(values)) {
          const field = d.querySelector(`[data-field="${k}"]`);
          if (!field) continue;
          if (k === 'action' || k.endsWith('Action')) field.action = v;
          else if (field.tagName === 'INPUT' || field.tagName === 'SELECT') field.value = v ?? '';
          else if (k.endsWith('Hidden')) field.hidden = !!v;
          else field.textContent = v ?? '';
        }
        d.dispatchEvent(new CustomEvent('filled', { detail: values }));
      }
      d.showModal();
      const first = d.querySelector('input:not([type=hidden]):not([type=radio]), select');
      if (first) setTimeout(() => first.focus(), 20);
    }
    if (e.target.closest('[data-close]')) e.target.closest('dialog')?.close();
  });
  // Clicking the backdrop closes a dialog.
  document.addEventListener('click', (e) => {
    if (e.target.tagName === 'DIALOG') {
      const r = e.target.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) e.target.close();
    }
  });

  /* ---------- confirm before destructive submits: data-confirm on the button ---------- */
  const ask = $('#dlg-confirm');
  document.addEventListener('submit', (e) => {
    const btn = e.submitter;
    const msg = btn?.dataset.confirm || e.target.dataset.confirm;
    if (!msg || !ask || e.target.dataset.confirmed) return;
    e.preventDefault();
    const [title, ...rest] = msg.split('\n');
    $('#confirm-title').textContent = title;
    $('#confirm-text').textContent = rest.join(' ');
    $('#confirm-ok').textContent = btn?.dataset.confirmOk || tr('common.delete');
    const formEl = e.target;
    btn?.closest('dialog')?.close();
    ask.returnValue = '';
    ask.onclose = () => {
      if (ask.returnValue !== 'ok') return;
      formEl.dataset.confirmed = '1';
      if (btn && btn.formAction && btn.formAction !== formEl.action) formEl.action = btn.formAction;
      formEl.noValidate = true;
      formEl.submit();
    };
    ask.showModal();
  });

  /* ---------- period picker: custom month range submits on change ---------- */
  $$('[data-autosubmit]').forEach((f) => f.addEventListener('change', () => f.requestSubmit()));

  /* ---------- theme switch: instant, remembered in a cookie (the links also work without JS) ---------- */
  document.addEventListener('click', (e) => {
    const a = e.target.closest('[data-theme-set]');
    if (!a) return;
    e.preventDefault();
    const mode = a.dataset.themeSet;
    document.documentElement.dataset.theme = mode;
    document.cookie = `theme=${mode}; path=/; max-age=31536000; samesite=lax`;
    $$('[data-theme-set]').forEach((x) => x.setAttribute('aria-current', String(x.dataset.themeSet === mode)));
  });

  /* ---------- flash toast ---------- */
  const toast = $('#toast');
  if (toast) setTimeout(() => toast.classList.add('gone'), toast.classList.contains('error') ? 9000 : 4500);
})();
