/**
 * charts.js - small dependency-free SVG charts (donut, horizontal bars, line). Colours come from CSS
 * variables so charts follow the light/dark theme without redrawing. Every chart has a text alternative.
 */
(function (g) {
  'use strict';
  const NS = (g.SMSFD = g.SMSFD || {});
  const A = () => NS.App;
  const svg = (tag, attrs) => A().h(tag, Object.assign({ ns: true }, attrs));
  const COLOR = { legitimate: 'var(--ok)', suspicious: 'var(--warn)', high_risk: 'var(--danger)' };

  /** data: [{label, value, color}] */
  function donut(container, data, opts) {
    opts = opts || {};
    const total = data.reduce((s, d) => s + d.value, 0), size = 200, r = 70, cx = 100, cy = 100, circ = 2 * Math.PI * r;
    const root = svg('svg', { viewBox: '0 0 ' + size + ' ' + size, class: 'chart donut', role: 'img', 'aria-label': (opts.title || 'Distribution') + ': ' + data.map(d => d.label + ' ' + d.value).join(', ') });
    root.appendChild(svg('circle', { cx, cy, r, fill: 'none', stroke: 'var(--border)', 'stroke-width': 26 }));
    let off = 0;
    if (total > 0) data.forEach(d => {
      if (!d.value) return;
      const len = (d.value / total) * circ;
      root.appendChild(svg('circle', { cx, cy, r, fill: 'none', stroke: d.color, 'stroke-width': 26, 'stroke-dasharray': len + ' ' + (circ - len), 'stroke-dashoffset': -off, transform: 'rotate(-90 100 100)' }));
      off += len;
    });
    const t1 = svg('text', { x: cx, y: cy + 4, 'text-anchor': 'middle', class: 'chart-big' }); t1.textContent = String(total); root.appendChild(t1);
    const t2 = svg('text', { x: cx, y: cy + 24, 'text-anchor': 'middle', class: 'chart-small' }); t2.textContent = opts.center || 'messages'; root.appendChild(t2);
    const legend = A().h('ul', { class: 'legend' }, data.map(d => A().h('li', {}, A().h('span', { class: 'swatch', style: 'background:' + d.color }), d.label + ': ', A().h('strong', { text: String(d.value) }), total ? ' (' + Math.round(d.value / total * 100) + '%)' : '')));
    A().clear(container).appendChild(A().h('div', { class: 'donut-wrap' }, root, legend));
  }

  /** data: [{label, value}] horizontal bars */
  function bars(container, data, opts) {
    opts = opts || {};
    A().clear(container);
    if (!data.length) return;
    const max = Math.max.apply(null, data.map(d => d.value)) || 1;
    container.appendChild(A().h('ul', { class: 'bars', 'aria-label': opts.title || 'Bar chart' }, data.map(d => A().h('li', {},
      A().h('span', { class: 'bar-label', text: d.label, title: d.label }),
      A().h('span', { class: 'bar-track' }, A().h('span', { class: 'bar-fill', style: 'width:' + Math.round(d.value / max * 100) + '%;background:' + (d.color || 'var(--primary)') })),
      A().h('span', { class: 'bar-value', text: String(d.value) })))));
  }

  /** series: [{name, color, points:[{x:label, y:number}]}] */
  function line(container, series, opts) {
    opts = opts || {};
    A().clear(container);
    const labels = series[0] ? series[0].points.map(p => p.x) : [];
    if (!labels.length) return;
    const W = 560, H = 220, L = 38, R = 12, T = 12, B = 34, iw = W - L - R, ih = H - T - B;
    const ymax = opts.ymax || Math.max(1, Math.max.apply(null, series.map(s => Math.max.apply(null, s.points.map(p => p.y)))));
    const X = i => L + (labels.length === 1 ? iw / 2 : (i / (labels.length - 1)) * iw), Y = v => T + ih - (v / ymax) * ih;
    const root = svg('svg', { viewBox: '0 0 ' + W + ' ' + H, class: 'chart line', role: 'img', 'aria-label': (opts.title || 'Trend') + ': ' + series.map(s => s.name + ' ' + s.points.map(p => p.x + '=' + p.y).join(' ')).join('; ') });
    [0, 0.5, 1].forEach(f => {
      const y = T + ih - f * ih;
      root.appendChild(svg('line', { x1: L, x2: W - R, y1: y, y2: y, stroke: 'var(--border)', 'stroke-width': 1 }));
      const t = svg('text', { x: L - 6, y: y + 4, 'text-anchor': 'end', class: 'chart-axis' }); t.textContent = String(Math.round(ymax * f)); root.appendChild(t);
    });
    const step = Math.ceil(labels.length / 6);
    labels.forEach((lb, i) => { if (i % step) return; const t = svg('text', { x: X(i), y: H - 12, 'text-anchor': 'middle', class: 'chart-axis' }); t.textContent = lb; root.appendChild(t); });
    series.forEach(s => {
      const pts = s.points.map((p, i) => X(i) + ',' + Y(p.y)).join(' ');
      if (s.points.length > 1) root.appendChild(svg('polyline', { points: pts, fill: 'none', stroke: s.color, 'stroke-width': 2.5, 'stroke-linejoin': 'round' }));
      s.points.forEach((p, i) => { const c = svg('circle', { cx: X(i), cy: Y(p.y), r: 4, fill: s.color }); const tt = svg('title'); tt.textContent = s.name + ' ' + p.x + ': ' + p.y; c.appendChild(tt); root.appendChild(c); });
    });
    const legend = A().h('ul', { class: 'legend legend-row' }, series.map(s => A().h('li', {}, A().h('span', { class: 'swatch', style: 'background:' + s.color }), s.name)));
    container.appendChild(A().h('div', {}, root, legend));
  }

  NS.Charts = { donut, bars, line, COLOR };
})(typeof window !== 'undefined' ? window : globalThis);
