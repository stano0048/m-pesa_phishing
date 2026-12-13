/* 3D SOC page: feeds real analysis records into the A-Frame scene. */
(function () {
  'use strict';
  const A = SMSFD.App, h = A.h;
  if (!A.init({ page: 'soc.html' })) return;
  const manager = A.getManager(), samples = A.data.samples.messages;
  const msg = A.$('#msg'), sender = A.$('#sender'), err = A.$('#err'), sel = A.$('#sample'), summary = A.$('#summary');
  const scene = A.$('a-scene');
  let record = null, ready = false, pending = null;

  // WebGL availability
  (function () {
    let ok = false;
    try { const c = document.createElement('canvas'); ok = !!(window.WebGLRenderingContext && (c.getContext('webgl') || c.getContext('experimental-webgl'))); } catch (e) { ok = false; }
    if (!ok) { A.$('#nowebgl').style.display = 'block'; A.$('#stage').style.display = 'none'; }
  })();

  samples.forEach(s => sel.appendChild(h('option', { value: s.id, text: s.id + ' - ' + s.title })));
  sel.addEventListener('change', () => { const s = samples.find(x => x.id === sel.value); if (s) { msg.value = s.text; sender.value = s.sender; } });

  function theme() { return A.currentTheme(); }
  function setSummary(rec) {
    A.clear(summary);
    if (!rec) { summary.textContent = 'No message analysed yet.'; return; }
    const st = SMSFD.SceneState.fromRecord(rec);
    summary.appendChild(h('p', {}, A.badge(rec.xai.classification), ' Fraud Certainty Score ' + rec.xai.score + '%.'));
    summary.appendChild(h('pre', { style: 'max-height:240px;white-space:pre-wrap', text: SMSFD.SceneState.toText(st) }));
  }

  function push(rec) {
    record = rec; setSummary(rec);
    if (ready && window.SMSFD3D && SMSFD3D.setRecord) SMSFD3D.setRecord(rec); else pending = rec;
  }

  function analyse() {
    err.textContent = '';
    if (!msg.value.trim()) { err.textContent = 'Enter or choose an SMS message first.'; msg.focus(); return; }
    try {
      const rec = manager.analyze(msg.value, { sender: sender.value.trim(), source: sel.value ? 'sample' : 'user' });
      try { localStorage.setItem('smsfd.last', JSON.stringify({ text: msg.value, sender: sender.value.trim(), source: rec.source })); } catch (e) { /* ignore */ }
      push(rec);
    } catch (e) { err.textContent = 'Analysis failed: ' + e.message; }
  }

  function onReady() {
    ready = true;
    if (window.SMSFD3D) { SMSFD3D.theme = theme(); if (SMSFD3D.setTheme) SMSFD3D.setTheme(theme()); }
    Object.keys((window.SMSFD3D && SMSFD3D.views) || {}).forEach(name => {
      A.$('#views').appendChild(h('button', { type: 'button', class: 'btn btn-secondary btn-sm', onclick: () => SMSFD3D.goTo(name) }, name.charAt(0).toUpperCase() + name.slice(1)));
    });
    if (pending) { SMSFD3D.setRecord(pending); pending = null; }
  }

  A.$('#go').addEventListener('click', analyse);
  A.$('#again').addEventListener('click', () => { if (record) push(record); else err.textContent = 'Analyse a message first.'; });
  window.addEventListener('smsfd-theme', e => { if (window.SMSFD3D && SMSFD3D.setTheme && ready) SMSFD3D.setTheme(e.detail.theme); });

  if (scene) { if (scene.hasLoaded) onReady(); else scene.addEventListener('loaded', onReady); }

  // pre-fill: ?sample=ID or ?from=last
  const params = new URLSearchParams(location.search);
  const sid = params.get('sample');
  if (sid) { const s = samples.find(x => x.id === sid); if (s) { msg.value = s.text; sender.value = s.sender; sel.value = s.id; analyse(); } }
  else if (params.get('from') === 'last') {
    try { const l = JSON.parse(localStorage.getItem('smsfd.last') || 'null'); if (l && l.text) { msg.value = l.text; sender.value = l.sender || ''; analyse(); } } catch (e) { /* ignore */ }
  }
})();
