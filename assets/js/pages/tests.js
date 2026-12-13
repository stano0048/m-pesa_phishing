/* Tests page: runs SMSFD.TestSuite in the browser and renders real results. */
(function () {
  'use strict';
  const A = SMSFD.App, h = A.h;
  if (!A.init({ page: 'tests.html' })) return;
  let result = null;
  const out = A.$('#out'), sum = A.$('#summary');

  function render() {
    A.clear(sum); A.clear(out);
    if (!result) return;
    const t = result.totals, tile = (cls, n, l) => h('div', { class: 'stat ' + cls }, h('div', { class: 'num', text: String(n) }), h('div', { class: 'lbl', text: l }));
    sum.append(tile('info', t.tests, 'Tests run'), tile('ok', t.passed, 'Passed'), tile(t.failed ? 'danger' : 'ok', t.failed, 'Failed'), tile('info', t.groups, 'Test groups'));
    const only = A.$('#failonly').checked;
    result.groups.forEach(g => {
      const p = g.tests.filter(x => x.pass).length, rows = g.tests.filter(x => !only || !x.pass);
      if (!rows.length) return;
      out.appendChild(h('details', { class: 'card', open: p < g.tests.length ? '' : null },
        h('summary', { style: 'cursor:pointer;font-weight:700' }, g.name + '  ', h('span', { class: 'badge ' + (p === g.tests.length ? 'badge-legitimate' : 'badge-high_risk'), text: p + ' / ' + g.tests.length + ' passed' })),
        h('div', { class: 'table-wrap', style: 'margin-top:12px' }, h('table', {}, h('thead', {}, h('tr', {}, ['Result', 'Test', 'Detail'].map(x => h('th', { text: x })))),
          h('tbody', {}, rows.map(r => h('tr', {}, h('td', {}, h('span', { class: 'badge ' + (r.pass ? 'badge-legitimate' : 'badge-high_risk'), text: r.pass ? 'PASS' : 'FAIL' })), h('td', { text: r.name }), h('td', { class: 'small', text: r.detail || '' }))))))));
    });
  }

  function run() {
    const btn = A.$('#run'); btn.disabled = true; btn.textContent = 'Running...';
    setTimeout(() => {
      try {
        // keep the person's real history: back it up, run, restore
        let backup = null; try { backup = localStorage.getItem('smsfd.history.v1'); } catch (e) { /* ignore */ }
        try {
          const d = A.data;
          result = SMSFD.TestSuite.run({ S: SMSFD, lexicon: d.lexicon, kb: d.kb, samples: d.samples.messages, cases: d.tests.cases });
        } finally { try { if (backup === null) localStorage.removeItem('smsfd.history.v1'); else localStorage.setItem('smsfd.history.v1', backup); } catch (e) { /* ignore */ } }
        A.$('#dl').disabled = false; render();
        A.toast(result.totals.failed ? result.totals.failed + ' test(s) failed' : 'All ' + result.totals.tests + ' tests passed', result.totals.failed ? 'error' : 'success');
      } catch (e) { A.clear(out).appendChild(h('div', { class: 'alert alert-danger', role: 'alert', text: 'The test runner failed: ' + e.message })); }
      btn.disabled = false; btn.textContent = 'Run all tests';
    }, 30);
  }
  A.$('#run').addEventListener('click', run);
  A.$('#failonly').addEventListener('change', render);
  A.$('#dl').addEventListener('click', () => { if (result) A.downloadBlob('test-results.json', JSON.stringify(result, null, 2), 'application/json'); });
  run();
})();
