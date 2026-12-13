/**
 * soc-controller: glue component on <a-scene>. Builds the scene, owns the shared state, and exposes
 *   SMSFD3D.setRecord(record)  - feed a real analysis record; every 3D element updates from it
 *   SMSFD3D.setTheme('dark'|'light')
 *   SMSFD3D.goTo(viewName)     - move the camera rig to a named viewpoint
 */
(function (g) {
  'use strict';
  if (typeof AFRAME === 'undefined') return;
  const NS = (g.SMSFD3D = g.SMSFD3D || {});
  const VIEWS = {
    overview: [0, 0, 2.6], phone: [-3.0, 0, 0.6], console: [0, 0, -1.0], pipeline: [0, 0, -0.9], rules: [-3.8, 0, -1.4], xai: [3.8, 0, -1.4], gauges: [3.6, 0, 0.2]
  };

  AFRAME.registerComponent('soc-controller', {
    init: function () {
      const scene = this.el; NS.scene = scene; NS.views = VIEWS;
      NS.state = g.SMSFD.SceneState.IDLE;
      this.pulse = 0.4; this.risk = 'idle';
      NS.buildScene(scene);
      this.alarm = scene.querySelector('#alarm-light'); this.ring = scene.querySelector('#floor-ring');
      NS.setRecord = rec => {
        NS.state = g.SMSFD.SceneState.fromRecord(rec); NS.ui.rulePage = 0; NS.ui.phoneView = 0; NS.ui.xaiView = 0;
        this.apply(NS.state); scene.emit('soc-state', NS.state);
        if (typeof NS.onState === 'function') NS.onState(NS.state);
      };
      NS.setTheme = theme => {
        NS.theme = theme === 'light' ? 'light' : 'dark'; const T = NS.THEMES[NS.theme];
        scene.setAttribute('background', 'color', T.bg);
        scene.querySelectorAll('[data-part]').forEach(e => { const p = e.getAttribute('data-part'); if (T[p]) e.setAttribute('material', 'color', T[p]); });
        if (NS.rebuildGrid) NS.rebuildGrid();
        const amb = scene.querySelector('#ambient'); if (amb) amb.setAttribute('light', 'intensity', NS.theme === 'light' ? 1.1 : 0.55);
        scene.emit('soc-redraw');
      };
      NS.goTo = name => {
        const v = VIEWS[name]; if (!v) return false;
        const rig = scene.querySelector('#rig'); rig.setAttribute('animation__goto', { property: 'position', to: v.join(' '), dur: 900, easing: 'easeInOutQuad' });
        return true;
      };
      this.apply(NS.state);
    },
    apply: function (s) {
      this.risk = s.risk;
      const col = s.color;
      if (this.alarm) this.alarm.setAttribute('light', 'color', col);
      if (this.ring) this.ring.setAttribute('material', { color: col, emissive: col });
      this.pulseRate = s.risk === 'high' ? 6 : s.risk === 'medium' ? 3 : 1.2;
    },
    tick: function (t) {
      if (!this.alarm) return;
      const base = this.risk === 'idle' ? 0.5 : 1.2, amp = this.risk === 'high' ? 0.9 : this.risk === 'medium' ? 0.5 : 0.2;
      this.alarm.setAttribute('light', 'intensity', base + amp * Math.sin((t / 1000) * (this.pulseRate || 1.2)));
    }
  });
})(typeof window !== 'undefined' ? window : globalThis);
