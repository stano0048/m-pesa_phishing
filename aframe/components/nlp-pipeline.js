/**
 * nlp-pipeline: visualises the 8 NLP stages as nodes along the console. When an analysis arrives, the
 * nodes light up in sequence in the risk colour while a data packet travels along the line. The stage
 * count and the detail text come from the real pipeline log (rec.nlp.stages). Click a node to inspect it.
 */
(function (g) {
  'use strict';
  if (typeof AFRAME === 'undefined') return;
  const NS = (g.SMSFD3D = g.SMSFD3D || {});
  const NAMES = ['Normalise', 'Tokenise', 'Stop-words', 'Stemming', 'NER', 'N-grams', 'Fuzzy', 'Similarity'];
  const STEP = 350;

  AFRAME.registerComponent('nlp-pipeline', {
    schema: { span: { default: 7 } },
    init: function () {
      const span = this.data.span, gap = span / (NAMES.length - 1);
      this.nodes = []; this.lit = []; this.start = null; this.count = 0; this.color = '#2e90fa'; this.xs = [];
      for (let i = 0; i < NAMES.length; i++) {
        const x = -span / 2 + i * gap; this.xs.push(x);
        if (i < NAMES.length - 1) {
          const c = document.createElement('a-cylinder'); c.setAttribute('radius', 0.012); c.setAttribute('height', gap); c.setAttribute('rotation', '0 0 90');
          c.setAttribute('position', (x + gap / 2) + ' 0 0'); c.setAttribute('material', 'color:#53657f;shader:flat'); this.el.appendChild(c);
        }
        const n = document.createElement('a-sphere'); n.setAttribute('radius', 0.14); n.setAttribute('class', 'clickable');
        n.setAttribute('material', 'color:#1b2a44;emissive:#2e90fa;emissiveIntensity:0.08;metalness:0.3;roughness:0.5'); n.setAttribute('position', x + ' 0 0');
        const idx = i; n.addEventListener('click', () => { NS.ui.stage = idx; this.el.sceneEl.emit('soc-redraw'); });
        this.el.appendChild(n); this.nodes.push(n); this.lit.push(false);
        const l = document.createElement('a-entity'); l.setAttribute('canvas-panel', { painter: 'label', cw: 256, ch: 64, w: 0.95, h: 0.24, text: NAMES[i], size: 0.45 });
        l.setAttribute('position', x + ' -0.3 0'); this.el.appendChild(l);
      }
      this.packet = document.createElement('a-sphere'); this.packet.setAttribute('radius', 0.06); this.packet.setAttribute('visible', 'false');
      this.packet.setAttribute('material', 'color:#ffffff;emissive:#ffffff;emissiveIntensity:1;shader:flat'); this.el.appendChild(this.packet);
      this.onState = e => this.begin(e.detail);
      this.el.sceneEl.addEventListener('soc-state', this.onState);
    },
    reset: function () {
      this.nodes.forEach((n, i) => { n.setAttribute('material', { emissive: '#2e90fa', emissiveIntensity: 0.08 }); this.lit[i] = false; });
      this.packet.setAttribute('visible', 'false');
    },
    begin: function (s) {
      this.reset(); this.color = s.color || '#2e90fa';
      this.count = s.id ? Math.min(NAMES.length, (s.pipeline || []).length) : 0;
      NS.ui.stage = -1; this.start = this.count ? performance.now() : null;
    },
    tick: function () {
      if (this.start === null) return;
      const el = performance.now() - this.start, idx = Math.floor(el / STEP);
      for (let i = 0; i < this.count; i++) {
        if (i <= idx && !this.lit[i]) { this.lit[i] = true; this.nodes[i].setAttribute('material', { emissive: this.color, emissiveIntensity: 1 }); this.el.emit('stage-lit', { index: i }); }
      }
      if (idx < this.count) {
        const f = Math.min(this.count - 1, el / STEP), i0 = Math.floor(f), i1 = Math.min(NAMES.length - 1, i0 + 1);
        const x = this.xs[i0] + (this.xs[i1] - this.xs[i0]) * (f - i0);
        this.packet.setAttribute('position', x + ' 0 0.02'); this.packet.setAttribute('visible', 'true');
      } else { this.packet.setAttribute('visible', 'false'); this.start = el > this.count * STEP + 600 ? null : this.start; }
    },
    remove: function () { this.el.sceneEl.removeEventListener('soc-state', this.onState); }
  });
})(typeof window !== 'undefined' ? window : globalThis);
