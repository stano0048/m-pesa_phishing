/**
 * phone-sms: gentle sway for the large interactive smartphone (pauses while the pointer is over it so the
 * screen can be read). Clicking the screen cycles SMS / entities / reasons (handled by canvas-panel).
 */
(function (g) {
  'use strict';
  if (typeof AFRAME === 'undefined') return;
  AFRAME.registerComponent('phone-sms', {
    schema: { baseY: { default: 18 }, amp: { default: 7 } },
    init: function () {
      this.hover = false; this.t0 = 0; this.y0 = this.el.object3D.position.y;
      // cursor events are emitted on the intersected child (the screen), so listen on the clickable children too
      const targets = [this.el].concat(Array.from(this.el.querySelectorAll('.clickable')));
      targets.forEach(t => { t.addEventListener('mouseenter', () => { this.hover = true; }); t.addEventListener('mouseleave', () => { this.hover = false; }); });
    },
    tick: function (t, dt) {
      if (this.hover) return;
      this.t0 += dt || 16;
      this.el.object3D.rotation.y = AFRAME.THREE.MathUtils.degToRad(this.data.baseY + Math.sin(this.t0 / 1800) * this.data.amp);
      this.el.object3D.position.y = this.y0 + Math.sin(this.t0 / 900) * 0.04;
    }
  });
})(typeof window !== 'undefined' ? window : globalThis);
