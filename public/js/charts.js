// Small SVG chart renderer for Portal. Each chart is an element with a
// data-chart attribute holding its JSON spec (written by the EJS views):
//   { kind: 'bars', labels, bars:[{s, v, dim?, strong?}], lines:[{s, v, dots?}], tips, fmt?, ticks? }
//   { kind: 'area', labels, v, hi:[from,to], tips }
// Series keys map to CSS colour roles: in, out, ink, signed (in when >= 0, out when < 0).
(() => {
  const NS = 'http://www.w3.org/2000/svg';
  const MINUS = '−';
  const ID = document.documentElement.lang === 'id';
  const nf = new Intl.NumberFormat(ID ? 'id-ID' : 'en-US', { maximumFractionDigits: 0 });
  // Axis labels: 1.2M / 350K in English, 1,2 jt / 350 rb in Indonesian.
  const UNITS = ID ? [[1e9, ' M'], [1e6, ' jt'], [1e3, ' rb']] : [[1e9, 'B'], [1e6, 'M'], [1e3, 'K']];
  const dec = (v, d) => (ID ? v.toFixed(d).replace('.', ',') : v.toFixed(d));

  function short(v) {
    const a = Math.abs(v), s = v < 0 ? MINUS : '';
    for (const [n, unit] of UNITS) {
      if (a >= n) return s + (n === 1e3 ? Math.round(a / n) : dec(a / n, a >= n * 10 ? 0 : 1)) + unit;
    }
    return s + nf.format(Math.round(a));
  }
  const pct = (v) => (v < 0 ? MINUS : '') + Math.abs(Math.round(v)) + '%';

  function niceStep(range, count) {
    const raw = (range || 1) / count;
    const p = 10 ** Math.floor(Math.log10(raw));
    const n = raw / p;
    return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p;
  }

  function scale(values, count) {
    let max = Math.max(0, ...values), min = Math.min(0, ...values);
    if (max === min) max = min + 1;
    const step = niceStep(max - min, count);
    max = Math.ceil(max / step) * step;
    min = Math.floor(min / step) * step;
    const ticks = [];
    for (let v = min; v <= max + step / 2; v += step) ticks.push(Math.round(v * 100) / 100);
    return { min, max, ticks };
  }

  const colour = (s, v) => (s === 'signed' ? (v >= 0 ? 'var(--in)' : 'var(--out)') : `var(--${s})`);

  /** Bar with a 4px rounded data end and a square baseline end. */
  function barPath(x, w, y0, y1) {
    const h = Math.abs(y1 - y0);
    const r = Math.min(4, w / 2, h);
    if (y1 <= y0) {
      return `M${x},${y0}V${y1 + r}Q${x},${y1} ${x + r},${y1}H${x + w - r}Q${x + w},${y1} ${x + w},${y1 + r}V${y0}Z`;
    }
    return `M${x},${y0}V${y1 - r}Q${x},${y1} ${x + r},${y1}H${x + w - r}Q${x + w},${y1} ${x + w},${y1 - r}V${y0}Z`;
  }

  function el(name, attrs, parent) {
    const n = document.createElementNS(NS, name);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
    if (parent) parent.appendChild(n);
    return n;
  }

  function frame(svg, cfg, values, opts = {}) {
    const W = svg.clientWidth, H = svg.clientHeight;
    const small = W < 520;
    const fmt = cfg.fmt === 'pct' ? pct : short;
    const sc = scale(values, small ? 3 : 4);
    const labelW = Math.max(...sc.ticks.map((t) => fmt(t).length)) * 6.6 + 12;
    const L = Math.max(36, labelW), R = 8, T = 10, B = 26;
    const iw = W - L - R, ih = H - T - B;
    const y = (v) => T + (ih * (sc.max - v)) / (sc.max - sc.min);
    svg.textContent = '';
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    const grid = el('g', { class: 'grid' }, svg);
    for (const t of sc.ticks) {
      el('line', { x1: L, x2: W - R, y1: y(t), y2: y(t), class: t === 0 ? 'zero' : '' }, grid);
      const tx = el('text', { x: L - 8, y: y(t) + 4, 'text-anchor': 'end' }, grid);
      tx.textContent = fmt(t);
    }
    const n = cfg.labels.length;
    const every = Math.ceil(n / (small ? 6 : (cfg.ticks || 12)));
    const xAt = opts.xAt;
    const axis = el('g', { class: 'axis' }, svg);
    cfg.labels.forEach((lb, i) => {
      if (i % every) return;
      const tx = el('text', { x: xAt(i, L, iw, n), y: H - 8, 'text-anchor': 'middle' }, axis);
      tx.textContent = lb;
    });
    return { W, H, L, R, T, B, iw, ih, y, n, small };
  }

  function drawBars(svg, cfg) {
    const bars = cfg.bars || [], lines = cfg.lines || [];
    const values = [...bars.flatMap((b) => b.v), ...lines.flatMap((l) => l.v.filter((x) => x != null && isFinite(x)))];
    const xAt = (i, L, iw, n) => L + (iw / n) * i + iw / n / 2;
    const f = frame(svg, cfg, values, { xAt });
    const { L, iw, y, n } = f;
    const band = iw / n;
    const hl = el('rect', { class: 'hover-band', y: f.T, height: f.ih, width: band, x: -999 }, svg);
    const nb = bars.length || 1;
    const gap = nb > 1 ? 2 : 0;
    const w = Math.max(1, Math.min(24, (band * 0.72 - gap * (nb - 1)) / nb));
    const marks = el('g', { class: 'marks' }, svg);
    bars.forEach((b, k) => b.v.forEach((v, i) => {
      if (!v) return;
      const cx = L + band * i + band / 2;
      const x = cx - (nb * w + gap * (nb - 1)) / 2 + k * (w + gap);
      let fill = colour(b.s, v);
      if (b.dim && b.dim[i]) fill = 'var(--dim)';
      else if (b.strong && !b.strong[i]) fill = `color-mix(in srgb, ${fill} 42%, var(--surface))`;
      el('path', { d: barPath(x, w, y(0), y(v)), fill }, marks);
    }));
    for (const l of lines) {
      let seg = [];
      const flush = () => {
        if (seg.length > 1) el('polyline', { points: seg.join(' '), stroke: colour(l.s, 1), class: 'line' }, marks);
        seg = [];
      };
      l.v.forEach((v, i) => {
        if (v == null || !isFinite(v)) return flush();
        seg.push(`${L + band * i + band / 2},${y(v)}`);
      });
      flush();
      if (l.dots) l.v.forEach((v, i) => {
        if (v != null && isFinite(v)) el('circle', { cx: L + band * i + band / 2, cy: y(v), r: 3.5, fill: colour(l.s, 1), class: 'dot' }, marks);
      });
    }
    hover(svg, cfg, f, (i) => {
      hl.setAttribute('x', L + band * i);
    }, (mx) => Math.floor((mx - L) / band), hl);
  }

  function drawArea(svg, cfg) {
    const v = cfg.v, n = v.length;
    const xAt = (i, L, iw) => L + (n < 2 ? iw / 2 : (iw * i) / (n - 1));
    const f = frame(svg, cfg, v, { xAt });
    const { L, iw, y, T, ih } = f;
    const x = (i) => xAt(i, L, iw);
    if (cfg.hi && cfg.hi[0] >= 0) {
      el('rect', { class: 'period-band', x: x(cfg.hi[0]), y: T, width: Math.max(3, x(cfg.hi[1]) - x(cfg.hi[0])), height: ih }, svg.querySelector('.grid'));
    }
    const pts = v.map((val, i) => `${x(i)},${y(val)}`).join(' ');
    el('path', { d: `M${x(0)},${y(0)} L${pts.replace(/ /g, ' L')} L${x(n - 1)},${y(0)}Z`, class: 'area' }, svg);
    el('polyline', { points: pts, class: 'line', stroke: 'var(--ink)' }, svg);
    const cross = el('line', { class: 'crosshair', y1: T, y2: T + ih, x1: -999, x2: -999 }, svg);
    const dot = el('circle', { r: 4, class: 'dot', fill: 'var(--ink)', cx: -999, cy: -999 }, svg);
    hover(svg, cfg, f, (i) => {
      cross.setAttribute('x1', x(i)); cross.setAttribute('x2', x(i));
      dot.setAttribute('cx', x(i)); dot.setAttribute('cy', y(v[i]));
    }, (mx) => (n < 2 ? 0 : Math.round(((mx - L) / iw) * (n - 1))), cross, dot);
  }

  function hover(svg, cfg, f, place, indexAt, ...hide) {
    const hit = el('rect', { x: f.L, y: f.T, width: f.iw, height: f.ih, fill: 'transparent' }, svg);
    const n = cfg.labels.length;
    const show = (e) => {
      const box = svg.getBoundingClientRect();
      const i = Math.max(0, Math.min(n - 1, indexAt(e.clientX - box.left)));
      place(i);
      if (cfg.tips) Tip.show(cfg.tips[i], e.clientX, e.clientY);
    };
    hit.addEventListener('pointermove', show);
    hit.addEventListener('pointerdown', show);
    hit.addEventListener('pointerleave', () => {
      for (const h of hide) { h.setAttribute(h.tagName === 'circle' ? 'cx' : 'x', -999); if (h.tagName === 'line') h.setAttribute('x2', -999); }
      Tip.hide();
    });
  }

  /** Shared tooltip; also serves any element with data-tip. First line is the title. */
  const Tip = (() => {
    const box = document.createElement('div');
    box.className = 'tip';
    box.setAttribute('role', 'tooltip');
    document.addEventListener('DOMContentLoaded', () => document.body.appendChild(box));
    return {
      show(text, x, y) {
        if (!text) return;
        const [head, ...rest] = String(text).split('\n');
        box.innerHTML = '';
        const b = document.createElement('b'); b.textContent = head; box.appendChild(b);
        for (const r of rest) { const s = document.createElement('span'); s.textContent = r; box.appendChild(s); }
        box.classList.add('on');
        const w = box.offsetWidth, h = box.offsetHeight;
        box.style.left = Math.max(8, Math.min(x + 14, innerWidth - w - 8)) + 'px';
        box.style.top = (y + 16 + h > innerHeight ? y - h - 12 : y + 16) + 'px';
      },
      hide() { box.classList.remove('on'); },
    };
  })();
  window.PortalTip = Tip;

  document.addEventListener('pointermove', (e) => {
    if (e.target.closest?.('svg')) return;
    const t = e.target.closest?.('[data-tip]');
    if (t) Tip.show(t.dataset.tip, e.clientX, e.clientY);
    else if (!e.target.closest?.('.chart')) Tip.hide();
  });

  const charts = new Map();
  function render(node) {
    const cfg = charts.get(node);
    const svg = node.querySelector('svg');
    if (!svg.clientWidth || !svg.clientHeight || !cfg.labels.length) return;
    (cfg.kind === 'area' ? drawArea : drawBars)(svg, cfg);
  }
  const ro = new ResizeObserver((entries) => entries.forEach((e) => render(e.target)));

  document.addEventListener('DOMContentLoaded', () => {
    for (const node of document.querySelectorAll('[data-chart]')) {
      charts.set(node, JSON.parse(node.dataset.chart));
      if (!node.querySelector('svg')) node.appendChild(document.createElementNS(NS, 'svg'));
      node.querySelector('svg').setAttribute('aria-hidden', 'true');
      ro.observe(node);
    }
  });
})();
