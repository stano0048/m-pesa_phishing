/* Landing page: live counts from the real data and the demonstration analyser. */
(function () {
  'use strict';
  const A = SMSFD.App, h = A.h;
  if (!A.init({ page: 'index.html' })) return;
  const m = A.getManager(), kb = m.kb, lex = A.data.lexicon;
  const scoring = kb.rules.filter(r => r.action.type === 'score').length;
  let terms = 0; Object.keys(lex.categories).forEach(k => { terms += lex.categories[k].length; });
  A.$$('[data-fill="rules"]').forEach(e => { e.textContent = kb.rules.length + ' (' + scoring + ' scoring)'; });
  A.$$('[data-fill="terms"]').forEach(e => { e.textContent = String(terms); });

  const sel = A.$('#demo-select'), box = A.$('#demo-text'), out = A.$('#demo-result'), open = A.$('#demo-open');
  const samples = A.data.samples.messages;
  samples.forEach(s => sel.appendChild(h('option', { value: s.id, text: s.id + ' - ' + s.title })));
  function current() { return samples.find(s => s.id === sel.value) || samples[0]; }
  function show() {
    const s = current(); box.textContent = s.text;
    open.setAttribute('href', 'analysis.html?sample=' + encodeURIComponent(s.id));
  }
  sel.addEventListener('change', show); show();

  A.$('#demo-run').addEventListener('click', () => {
    const s = current();
    A.clear(out).appendChild(h('p', {}, h('span', { class: 'spinner', 'aria-hidden': 'true' }), ' Analysing...'));
    setTimeout(() => {
      try {
        const rec = m.analyze(s.text, { sender: s.sender, category: s.category, source: 'sample' });
        const x = rec.xai;
        A.clear(out).appendChild(h('div', { class: 'result-head ' + rec.classification },
          h('div', {}, h('div', { class: 'score-big ' + rec.classification, text: rec.score + '%' }), h('div', { class: 'muted small', text: 'Fraud Certainty Score' })),
          h('div', {}, A.badge(rec.classification), h('p', { class: 'small', style: 'margin:8px 0 0', text: 'Expected for this demonstration: ' + A.LABEL[s.expected] }))));
        out.appendChild(h('h4', { style: 'margin-top:16px', text: 'Suspicious phrases' }));
        out.appendChild(rec.nlp.suspiciousPhrases.length ? h('ul', { class: 'chips' }, rec.nlp.suspiciousPhrases.slice(0, 8).map(p => h('li', { class: 'chip chip-warn', text: p.surface }))) : h('p', { class: 'muted', text: 'None found.' }));
        out.appendChild(h('h4', { style: 'margin-top:12px', text: 'Rules fired' }));
        out.appendChild(rec.inference.scoringFired.length ? h('ul', { class: 'chips' }, rec.inference.scoringFired.map(r => h('li', { class: 'chip', title: r.explanation, text: r.id + ' ' + r.name }))) : h('p', { class: 'muted', text: 'No scoring rule fired.' }));
        out.appendChild(h('p', { class: 'small muted', style: 'margin-top:12px', text: x.summary }));
      } catch (e) { A.clear(out).appendChild(h('div', { class: 'alert alert-danger', role: 'alert', text: 'Analysis failed: ' + e.message })); }
    }, 60);
  });
})();
