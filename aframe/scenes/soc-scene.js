/**
 * soc-scene.js
 * Builds the 3D Cybersecurity Operations Centre entity tree inside an <a-scene>.
 * Layout (metres, viewer starts at 0,0,2.6 looking down -z):
 *   centre back : main message-analysis monitor + desk + NLP pipeline nodes + orbiting threat markers
 *   left        : large interactive smartphone, knowledge-base reasoning panel
 *   right       : explainable-AI panel, two threat gauges
 * Every data-bearing element (canvas panels, gauges, markers, pipeline) reads the live scene state.
 */
(function (g) {
  'use strict';
  const NS = (g.SMSFD3D = g.SMSFD3D || {});

  function add(parent, tag, attrs) {
    const e = document.createElement(tag);
    for (const k of Object.keys(attrs || {})) e.setAttribute(k, attrs[k]);
    parent.appendChild(e); return e;
  }
  const T = () => NS.THEMES[NS.theme] || NS.THEMES.dark;

  function panel(parent, painter, cw, ch, w, h, pos, rot, extra) {
    const grp = add(parent, 'a-entity', { position: pos, rotation: rot || '0 0 0' });
    add(grp, 'a-box', { width: w + 0.12, height: h + 0.12, depth: 0.06, position: '0 0 -0.045', material: 'color:#0a0f1a;shader:flat' });
    const cp = add(grp, 'a-entity', Object.assign({ class: 'clickable', 'canvas-panel': 'painter:' + painter + ';cw:' + cw + ';ch:' + ch + ';w:' + w + ';h:' + h }, extra || {}));
    return grp;
  }

  NS.buildScene = function (scene) {
    const th = T();
    scene.setAttribute('background', 'color:' + th.bg);
    // ---- lights
    add(scene, 'a-entity', { id: 'ambient', light: 'type:ambient;color:#ffffff;intensity:' + (NS.theme === 'light' ? 1.1 : 0.55) });
    add(scene, 'a-entity', { light: 'type:directional;color:#ffffff;intensity:0.6', position: '2 6 4' });
    add(scene, 'a-entity', { id: 'alarm-light', light: 'type:point;color:#2e90fa;intensity:0.8;distance:14;decay:1.5', position: '0 3.2 -2.6' });

    // ---- camera rig (WASD + mouse look; mouse clicks raycast against .clickable)
    const rig = add(scene, 'a-entity', { id: 'rig', position: '0 0 2.6' });
    add(rig, 'a-entity', { camera: '', 'look-controls': 'pointerLockEnabled:false', 'wasd-controls': 'acceleration:35', position: '0 1.6 0' });

    // ---- floor, grid and wall
    add(scene, 'a-plane', { 'data-part': 'floor', rotation: '-90 0 0', width: 40, height: 40, material: 'color:' + th.floor + ';roughness:1' });
    const gridHolder = add(scene, 'a-entity', { id: 'grid', position: '0 0.01 0' });
    NS.rebuildGrid = function () {
      const THREE = AFRAME.THREE, c = NS.theme === 'light' ? [0x9fb0c6, 0xb9c7d9] : [0x24385a, 0x182a46];
      const old = gridHolder.getObject3D('grid'); if (old) { old.geometry.dispose(); old.material.dispose(); }
      gridHolder.setObject3D('grid', new THREE.GridHelper(40, 40, c[0], c[1]));
    };
    NS.rebuildGrid();
    add(scene, 'a-box', { 'data-part': 'wall', width: 30, height: 9, depth: 0.2, position: '0 4.5 -7.4', material: 'color:' + th.wall + ';roughness:1' });
    add(scene, 'a-ring', { id: 'floor-ring', rotation: '-90 0 0', position: '0 0.03 -3.4', 'radius-inner': 2.5, 'radius-outer': 2.62, material: 'color:#2e90fa;emissive:#2e90fa;emissiveIntensity:0.9;shader:standard' });

    // ---- title banner
    const ban = add(scene, 'a-entity', { position: '0 4.45 -7.2' });
    add(ban, 'a-entity', { 'canvas-panel': 'painter:title;cw:1400;ch:120;w:7;h:0.6' });

    // ---- central console: desk, main monitor, pipeline, markers
    add(scene, 'a-box', { 'data-part': 'desk', width: 7.6, height: 0.9, depth: 1.3, position: '0 0.45 -4', material: 'color:' + th.desk + ';roughness:0.7' });
    panel(scene, 'analysis', 1280, 720, 5.0, 2.8125, '0 2.65 -5.4');
    add(scene, 'a-box', { width: 0.3, height: 0.9, depth: 0.2, position: '0 0.95 -5.45', material: 'color:#0a0f1a' });
    const pipe = add(scene, 'a-entity', { position: '0 1.15 -3.85', 'nlp-pipeline': 'span:6.4' });
    add(scene, 'a-entity', { id: 'markers', position: '0 0 -3.4', 'threat-markers': 'radius:1.9;height:2.2' });
    panel(scene, 'stage', 1024, 340, 3.6, 1.2, '0 0.3 -3.2', '-35 0 0', {});

    // ---- left: smartphone and knowledge-base panel
    const phone = add(scene, 'a-entity', { id: 'phone', position: '-3.6 1.6 -1.6', rotation: '0 18 0', 'phone-sms': 'baseY:18;amp:7' });
    add(phone, 'a-box', { width: 1.34, height: 2.62, depth: 0.14, material: 'color:#0a0f1a;metalness:0.6;roughness:0.35' });
    add(phone, 'a-entity', { class: 'clickable', position: '0 0 0.075', 'canvas-panel': 'painter:phone;cw:480;ch:1056;w:1.18;h:2.6' });
    add(phone, 'a-cylinder', { radius: 0.38, height: 0.3, position: '0 -1.45 0', material: 'color:#0a0f1a;metalness:0.5' });
    panel(scene, 'rules', 1024, 640, 3.4, 2.125, '-5.6 2.5 -4.6', '0 24 0');

    // ---- right: XAI panel and gauges
    panel(scene, 'xai', 1024, 640, 3.4, 2.125, '5.6 2.5 -4.6', '0 -24 0');
    add(scene, 'a-entity', { id: 'gauge-score', position: '2.5 1.45 -1.8', 'threat-gauge': 'source:score;title:FRAUD CERTAINTY SCORE;radius:0.95' });
    add(scene, 'a-entity', { id: 'gauge-confidence', position: '4.7 1.45 -1.8', 'threat-gauge': 'source:confidence;title:SYSTEM CONFIDENCE;radius:0.95' });
    return scene;
  };
})(typeof window !== 'undefined' ? window : globalThis);
