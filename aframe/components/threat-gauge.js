/**
 * threat-gauge: a 3D semicircular dial. 'source' selects the data shown:
 *   score      -> Fraud Certainty Score (0-100), segments coloured green / amber / red using the
 *                 same thresholds as the knowledge base (35 and 65)
 *   confidence -> system confidence (0-100)
 * The needle animates to the value of the latest real analysis; lit segments and needle take the risk colour.
 */
(function (g) {
  'use strict';
  if (typeof AFRAME === 'undefined') return;
  const NS = (g.SMSFD3D = g.SMSFD3D || {});
  const N = 36;

  AFRAME.registerComponent('threat-gauge', {
    schema: { source: { default: 'score' }, title: { default: 'FRAUD CERTAINTY' }, radius: { default: 1 }, suspicious: { default: 35 }, high: { default: 65 } },
    init: function () {
      const THREE = AFRAME.THREE, r = this.data.radius, d = this.data;
      this.group = new THREE.Group(); this.segs = []; this.current = 0; this.target = 0; this.color = new THREE.Color('#2e90fa');
      for (let i = 0; i < N; i++) {
        const ratio = (i / (N - 1)) * 100, th = Math.PI - (i / (N - 1)) * Math.PI;
        const base = ratio < d.suspicious ? '#12b76a' : ratio < d.high ? '#f79009' : '#d92d20';
        const mat = new THREE.MeshStandardMaterial({ color: base, emissive: base, emissiveIntensity: 0.06, roughness: 0.5, metalness: 0.2 });
        const m = new THREE.Mesh(new THREE.BoxGeometry(0.075 * r, 0.2 * r, 0.09 * r), mat);
        m.position.set(Math.cos(th) * r, Math.sin(th) * r, 0); m.rotation.z = th - Math.PI / 2; m.userData.ratio = ratio;
        this.group.add(m); this.segs.push(m);
      }
      this.needle = new THREE.Group();
      this.needleMat = new THREE.MeshStandardMaterial({ color: '#e6edf7', emissive: '#2e90fa', emissiveIntensity: 0.8 });
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.045 * r, 0.88 * r, 0.05 * r), this.needleMat); bar.position.y = 0.44 * r; this.needle.add(bar);
      this.group.add(this.needle);
      const hub = new THREE.Mesh(new THREE.SphereGeometry(0.09 * r, 16, 12), this.needleMat); this.group.add(hub);
      this.el.setObject3D('gauge', this.group);
      // labels (canvas panels as child entities)
      const mk = (text, y, w, h, size) => { const e = document.createElement('a-entity'); e.setAttribute('canvas-panel', { painter: 'label', cw: 512, ch: 128, w: w, h: h, text: text, size: size }); e.setAttribute('position', '0 ' + y + ' 0.06'); this.el.appendChild(e); return e; };
      this.valueEl = mk('0%', -0.32 * r, 1.4 * r, 0.35 * r, 0.7);
      this.titleEl = mk(d.title, -0.68 * r, 1.8 * r, 0.26 * r, 0.42);
      this.onState = e => this.setState(e.detail);
      this.el.sceneEl.addEventListener('soc-state', this.onState);
      this.setState(NS.state || { id: null, score: 0, confidence: 0, color: '#2e90fa' });
    },
    setState: function (s) {
      this.target = this.data.source === 'confidence' ? (s.confidence || 0) : (s.score || 0);
      this.color.set(s.color || '#2e90fa');
      this.needleMat.emissive.copy(this.color);
      const text = s.id ? Math.round(this.target) + '%' : '--';
      this.valueEl.setAttribute('canvas-panel', { text: text, color: s.id ? s.color : '' });
    },
    tick: function (t, dt) {
      const k = Math.min(1, (dt || 16) * 0.004);
      this.current += (this.target - this.current) * k;
      if (Math.abs(this.target - this.current) < 0.05) this.current = this.target;
      const ang = Math.max(0, Math.min(100, this.current)) * 1.8 * Math.PI / 180;
      this.needle.rotation.z = Math.PI / 2 - ang;
      for (const m of this.segs) {
        const lit = m.userData.ratio <= this.current + 0.01 && (this.current > 0.5);
        m.material.emissiveIntensity = lit ? 0.95 : 0.06;
      }
    },
    remove: function () {
      this.el.sceneEl.removeEventListener('soc-state', this.onState);
      this.group.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
      this.el.removeObject3D('gauge');
    }
  });
})(typeof window !== 'undefined' ? window : globalThis);
