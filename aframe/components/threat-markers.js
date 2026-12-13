/**
 * threat-markers: one animated 3D marker per FIRED scoring rule, orbiting the console.
 * Colour: red = high-risk rule, amber = suspicious rule, green = genuine-evidence rule.
 * Markers are rebuilt from the latest real analysis; with no analysis (or no rule fired) nothing orbits.
 */
(function (g) {
  'use strict';
  if (typeof AFRAME === 'undefined') return;
  const NS = (g.SMSFD3D = g.SMSFD3D || {});

  function labelSprite(THREE, text, color) {
    const c = document.createElement('canvas'); c.width = 128; c.height = 48;
    const x = c.getContext('2d'); x.fillStyle = 'rgba(8,12,20,0.78)'; x.fillRect(0, 0, 128, 48);
    x.fillStyle = color; x.font = '700 28px "Segoe UI", Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, 64, 26);
    const tex = new THREE.CanvasTexture(c); if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
    sp.scale.set(0.42, 0.16, 1); return sp;
  }

  AFRAME.registerComponent('threat-markers', {
    schema: { radius: { default: 1.5 }, height: { default: 1.9 } },
    init: function () {
      this.group = new AFRAME.THREE.Group(); this.el.setObject3D('markers', this.group);
      this.items = []; this.high = false;
      this.onState = e => this.rebuild(e.detail);
      this.el.sceneEl.addEventListener('soc-state', this.onState);
      this.rebuild(NS.state || { markers: [], risk: 'idle' });
    },
    clear: function () {
      this.group.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) { if (o.material.map) o.material.map.dispose(); o.material.dispose(); } });
      while (this.group.children.length) this.group.remove(this.group.children[0]);
      this.items = [];
    },
    rebuild: function (s) {
      const THREE = AFRAME.THREE; this.clear(); this.high = s.risk === 'high';
      (s.markers || []).forEach((m, i) => {
        const grp = new THREE.Group();
        const mesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), new THREE.MeshStandardMaterial({ color: m.color, emissive: m.color, emissiveIntensity: 0.85, roughness: 0.4 }));
        grp.add(mesh);
        const lb = labelSprite(THREE, m.label, m.color); lb.position.y = 0.26; grp.add(lb);
        grp.userData = { base: (i / Math.max(1, s.markers.length)) * Math.PI * 2, phase: i * 0.7, mesh: mesh };
        this.group.add(grp); this.items.push(grp);
      });
      this.el.emit('markers-built', { count: this.items.length });
    },
    tick: function (t) {
      const d = this.data, ts = t / 1000, sp = this.high ? 0.9 : 0.45;
      for (const grp of this.items) {
        const a = grp.userData.base + ts * sp;
        grp.position.set(Math.cos(a) * d.radius, d.height + Math.sin(ts * 1.6 + grp.userData.phase) * 0.14, Math.sin(a) * d.radius * 0.55);
        grp.userData.mesh.rotation.y += 0.03; grp.userData.mesh.rotation.x += 0.012;
        const sc = this.high ? 1 + 0.18 * Math.sin(ts * 6 + grp.userData.phase) : 1; grp.userData.mesh.scale.setScalar(sc);
      }
    },
    remove: function () { this.el.sceneEl.removeEventListener('soc-state', this.onState); this.clear(); this.el.removeObject3D('markers'); }
  });
})(typeof window !== 'undefined' ? window : globalThis);
