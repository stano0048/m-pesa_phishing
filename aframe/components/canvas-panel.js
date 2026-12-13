/**
 * canvas-panel: a flat panel whose texture is drawn by a painter from SMSFD3D.painters using the
 * live scene state (real analysis data). Redraws on 'soc-state' / 'soc-redraw'. Click behaviour by painter:
 * phone -> next phone view, rules -> next page, xai -> next explanation view.
 */
(function (g) {
  'use strict';
  if (typeof AFRAME === 'undefined') return;
  const NS = (g.SMSFD3D = g.SMSFD3D || {});

  AFRAME.registerComponent('canvas-panel', {
    schema: { painter: { default: 'analysis' }, cw: { default: 1024 }, ch: { default: 640 }, w: { default: 3 }, h: { default: 1.9 }, text: { default: '' }, color: { default: '' }, size: { default: 0.5 } },
    init: function () {
      const THREE = AFRAME.THREE, d = this.data;
      this.canvas = document.createElement('canvas'); this.canvas.width = d.cw; this.canvas.height = d.ch;
      this.ctx = this.canvas.getContext('2d');
      this.tex = new THREE.CanvasTexture(this.canvas);
      if (THREE.SRGBColorSpace) this.tex.colorSpace = THREE.SRGBColorSpace;
      this.tex.generateMipmaps = false; this.tex.minFilter = THREE.LinearFilter;
      this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(d.w, d.h), new THREE.MeshBasicMaterial({ map: this.tex, transparent: true, toneMapped: false }));
      this.el.setObject3D('mesh', this.mesh);
      this.redraw = this.draw.bind(this);
      this.el.sceneEl.addEventListener('soc-state', this.redraw);
      this.el.sceneEl.addEventListener('soc-redraw', this.redraw);
      this.onClick = () => {
        const p = this.data.painter, ui = NS.ui;
        if (p === 'phone') ui.phoneView++; else if (p === 'rules') ui.rulePage++; else if (p === 'xai') ui.xaiView++; else return;
        this.el.sceneEl.emit('soc-redraw');
      };
      this.el.addEventListener('click', this.onClick);
      this.draw();
    },
    update: function () { if (this.ctx) this.draw(); },
    draw: function () {
      const d = this.data, painter = NS.painters && NS.painters[d.painter];
      if (!painter) return;
      const state = NS.state || (g.SMSFD && g.SMSFD.SceneState && g.SMSFD.SceneState.IDLE) || { id: null, entities: [], rules: [], markers: [], pipeline: [], segments: [], phrases: [], xai: { why: [], recommendations: [], techniques: [], summary: '' }, fuzzy: { urgency: 0, coercion: 0, pressure: 0 }, stats: {} };
      painter(this.ctx, d.cw, d.ch, state, NS.THEMES[NS.theme] || NS.THEMES.dark, { text: d.text, color: d.color || undefined, size: d.size });
      this.tex.needsUpdate = true;
    },
    remove: function () {
      this.el.sceneEl.removeEventListener('soc-state', this.redraw); this.el.sceneEl.removeEventListener('soc-redraw', this.redraw);
      this.el.removeEventListener('click', this.onClick);
      if (this.tex) this.tex.dispose(); if (this.mesh) { this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
      this.el.removeObject3D('mesh');
    }
  });
})(typeof window !== 'undefined' ? window : globalThis);
