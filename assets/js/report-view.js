/**
 * report-view.js - renders one analysis record as an accessible tabbed report.
 * Used by the Analysis workspace and the History "view full analysis" dialog.
 * All text goes through DOM text nodes, so message content cannot inject markup.
 */
(function (g) {
  'use strict';
  const NS = (g.SMSFD = g.SMSFD || {});
  const A = () => NS.App, h = (...a) => A().h(...a);
  const f2 = x => (typeof x === 'number' ? x.toFixed(2) : String(x));

  function table(head, rows, opts) {
    return h('div', { class: 'table-wrap' }, h('table', {}, h('thead', {}, h('tr', {}, head.map(c => h('th', { class: c.num ? 'num' : null, text: c.label || c })))),
      h('tbody', {}, rows.length ? rows.map(r => h('tr', {}, r.map((c, i) => h('td', { class: head[i] && head[i].num ? 'num' : null }, c)))) : h('tr', {}, h('td', { colspan: head.length, class: 'muted', text: (opts && opts.empty) || 'None.' })))));
  }
  function meter(value, cls, label) {
    return h('div', { class: 'meter ' + (cls || ''), role: 'img', 'aria-label': label + ' ' + Math.round(value * 100) + ' percent' }, h('span', { style: 'width:' + Math.round(Math.max(0, Math.min(1, value)) * 100) + '%' }));
  }
  const level = v => (v >= 0.6 ? 'danger' : v >= 0.3 ? 'warn' : 'ok');

  /** Highlighted message element. */
  function messageBox(rec) {
    const segs = NS.NLPEngine.segments(rec.input.text, rec.nlp.highlights, rec.nlp.entities.list);
    const box = h('div', { class: 'msgbox', 'aria-label': 'Submitted message with highlights' });
    segs.forEach(s => {
      let node = s.text;
      if (s.entity) node = h('span', { class: 'ent', title: 'Entity: ' + s.entity }, node);
      if (s.phrase && s.phrase.kind === 'risk') node = h('mark', { class: 'ph' + (s.phrase.weight >= 0.8 ? ' strong' : ''), title: 'Suspicious phrase (' + (NS.NLPEngine.CAT_LABEL[s.phrase.category] || s.phrase.category) + ')' }, node);
      else if (s.phrase && s.phrase.kind === 'negated') node = h('span', { class: 'ph-neg', title: 'Neutralised by negation' }, node);
      box.appendChild(typeof node === 'string' ? document.createTextNode(node) : node);
    });
    return box;
  }

  function summaryTab(rec) {
    const x = rec.xai, n = rec.nlp, cls = rec.classification;
    const root = h('div', {});
    root.appendChild(h('div', { class: 'result-head ' + cls },
      h('div', {}, h('div', { class: 'score-big ' + cls, text: rec.score + '%' }), h('div', { class: 'muted small', text: 'Fraud Certainty Score' })),
      h('div', {}, A().badge(cls), h('p', { class: 'small', style: 'margin:8px 0 0' }, 'Risk level: ', h('strong', { text: x.risk }), ' | Confidence: ', h('strong', { text: x.confidence.label + ' (' + Math.round(x.confidence.value * 100) + '%)' }))),
      h('div', { style: 'flex:1;min-width:220px' }, h('p', { style: 'margin:0', text: x.summary }))));
    if (x.inconclusive.flag) root.appendChild(h('div', { class: 'alert alert-warn', style: 'margin-top:14px', role: 'note' }, h('strong', { text: 'Possibly inconclusive. ' }), x.inconclusive.reasons.join(' ')));
    if (rec.input.truncated) root.appendChild(h('div', { class: 'alert alert-warn' }, 'The message was longer than 2000 characters, so only the first 2000 were analysed.'));
    root.appendChild(h('h3', { style: 'margin-top:20px', text: 'Message' }));
    root.appendChild(h('p', { class: 'muted small', style: 'margin:0 0 6px' }, 'Sender: ', h('strong', { text: rec.input.sender || 'not supplied' }), rec.input.category ? ' | Category: ' + rec.input.category : '', ' | ', rec.source === 'sample' ? 'Built-in demonstration message (fictional)' : 'User submitted'));
    root.appendChild(messageBox(rec));
    root.appendChild(h('p', { class: 'small muted', style: 'margin-top:6px' }, h('mark', { class: 'ph', text: 'highlighted' }), ' suspicious phrase  ', h('span', { class: 'ent', text: 'underlined' }), ' entity  ', h('span', { class: 'ph-neg', text: 'struck through' }), ' neutralised by negation'));
    root.appendChild(h('h3', { text: 'Detected social-engineering techniques' }));
    root.appendChild(x.techniques.length ? h('ul', { class: 'chips' }, x.techniques.map(t => h('li', { class: 'chip chip-danger', text: t }))) : h('p', { class: 'muted', text: 'None detected.' }));
    root.appendChild(h('h3', { style: 'margin-top:16px', text: 'Structural anomalies' }));
    root.appendChild(n.anomalies.length ? h('ul', { style: 'padding-left:20px;margin:0' }, n.anomalies.map(a => h('li', {}, h('span', { class: 'chip ' + (a.severity === 'high' ? 'chip-danger' : a.severity === 'medium' ? 'chip-warn' : ''), text: a.severity }), ' ', h('strong', { text: a.label }), ': ' + a.detail))) : h('p', { class: 'muted', text: 'None detected.' }));
    root.appendChild(h('h3', { style: 'margin-top:16px', text: 'Final reasoning' }));
    root.appendChild(h('ul', { style: 'padding-left:20px;margin:0' }, x.why.map(w => h('li', { text: w }))));
    root.appendChild(h('h3', { style: 'margin-top:16px', text: 'Recommendations' }));
    root.appendChild(h('ul', { style: 'padding-left:20px;margin:0' }, x.recommendations.map(w => h('li', { text: w }))));
    return root;
  }

  function entitiesTab(rec) {
    const n = rec.nlp, x = rec.xai, root = h('div', {});
    root.appendChild(h('h3', { text: 'Extracted entities (' + x.entities.length + ')' }));
    root.appendChild(table(['Type', 'Value', 'Detail'], x.entities.map(e => [e.type, h('span', { class: 'mono', text: e.value }), e.detail]), { empty: 'No entities were extracted.' }));
    root.appendChild(h('h3', { style: 'margin-top:20px', text: 'Suspicious phrases (' + n.suspiciousPhrases.length + ')' }));
    root.appendChild(table(['Phrase in message', 'Indicator', { label: 'Weight', num: true }, 'Language'], n.suspiciousPhrases.map(p => [h('mark', { class: 'ph' + (p.weight >= 0.8 ? ' strong' : ''), text: p.surface }), p.label, f2(p.weight), p.lang === 'en' ? 'English' : p.lang === 'sw' ? 'Kiswahili' : 'Sheng'])));
    if (n.neutralised.length) {
      root.appendChild(h('h3', { style: 'margin-top:20px', text: 'Neutralised by negation' }));
      root.appendChild(table(['Phrase', 'Indicator', 'Negated by'], n.neutralised.map(p => [h('span', { class: 'ph-neg', text: p.surface }), NS.NLPEngine.CAT_LABEL[p.category] || p.category, p.negatedBy])));
    }
    if (n.context.length) {
      root.appendChild(h('h3', { style: 'margin-top:20px', text: 'Context indicators (not suspicious on their own)' }));
      root.appendChild(h('ul', { class: 'chips' }, n.context.map(c => h('li', { class: 'chip', text: c.surface + ' (' + c.label + ')' }))));
    }
    const s = n.sender;
    root.appendChild(h('h3', { style: 'margin-top:20px', text: 'Sender analysis' }));
    root.appendChild(h('dl', { class: 'kv' }, h('dt', { text: 'Sender' }), h('dd', { text: s.provided ? s.raw : 'not supplied' }), h('dt', { text: 'Type' }), h('dd', { text: s.kind }), h('dt', { text: 'Checks' }), h('dd', { text: s.flags.join('; ') })));
    return root;
  }

  function linguisticTab(rec) {
    const n = rec.nlp, root = h('div', {});
    root.appendChild(h('h3', { text: 'Text statistics' }));
    root.appendChild(h('dl', { class: 'kv' },
      h('dt', { text: 'Characters / tokens' }), h('dd', { text: n.counts.characters + ' / ' + n.counts.tokens }), h('dt', { text: 'Sentences' }), h('dd', { text: String(n.counts.sentences) }),
      h('dt', { text: 'Stop words removed' }), h('dd', { text: n.counts.stopRemoved + ' (' + n.counts.content + ' content tokens kept)' }),
      h('dt', { text: 'Dominant language' }), h('dd', { text: n.language.dominant + (n.language.mixed ? ' (English and Kiswahili/Sheng mixed)' : '') + ' [English words ' + n.language.en + ', Kiswahili/Sheng ' + n.language.sw + ']' }),
      h('dt', { text: 'Capital-letter ratio' }), h('dd', { text: Math.round(n.structure.caps_ratio * 100) + '%' }), h('dt', { text: 'Exclamation marks' }), h('dd', { text: String(n.structure.exclaim_count) })));
    root.appendChild(h('h3', { style: 'margin-top:20px', text: 'Fuzzy urgency and coercion' }));
    const fz = n.fuzzy, rows = [['Urgency', fz.urgency, fz.labels.urgency], ['Coercion (threat, suspension, loss, secrecy)', fz.coercion, fz.labels.coercion], ['Threat', fz.threat, fz.labels.threat], ['Requests for confidential data', fz.confidential, ''], ['Combined pressure', fz.pressure, fz.labels.pressure]];
    root.appendChild(table(['Indicator', { label: 'Score', num: true }, 'Level', 'Meter'], rows.map(r => [r[0], f2(r[1]), r[2], meter(r[1], level(r[1]), r[0])])));
    root.appendChild(h('h3', { style: 'margin-top:20px', text: 'N-gram evidence' }));
    root.appendChild(table(['Matched n-gram', 'Size', 'Indicator', { label: 'Weight', num: true }], n.ngrams.hits.map(x => [h('span', { class: 'mono', text: x.surface }), x.n === 2 ? 'bigram' : x.n === 3 ? 'trigram' : x.n + '-gram', NS.NLPEngine.CAT_LABEL[x.category] || x.category, f2(x.weight)]), { empty: 'No suspicious multi-word n-grams matched.' }));
    root.appendChild(h('div', { class: 'grid g2', style: 'margin-top:12px' },
      h('div', {}, h('h4', { text: 'Most frequent bigrams' }), table(['Bigram', { label: 'Count', num: true }], n.ngrams.bigrams.slice(0, 8).map(x => [h('span', { class: 'mono', text: x.gram }), String(x.count)]))),
      h('div', {}, h('h4', { text: 'Most frequent trigrams' }), table(['Trigram', { label: 'Count', num: true }], n.ngrams.trigrams.slice(0, 8).map(x => [h('span', { class: 'mono', text: x.gram }), String(x.count)])))));
    root.appendChild(h('h3', { style: 'margin-top:20px', text: 'Similarity to known patterns (TF-IDF cosine)' }));
    root.appendChild(h('p', { class: 'small muted', text: 'Fraud templates ' + f2(n.similarity.fraud) + ' | genuine templates ' + f2(n.similarity.legit) + ' | margin ' + f2(n.similarity.margin) + ' (' + n.similarity.prototypes + ' prototypes)' }));
    root.appendChild(table(['Prototype', 'Type', { label: 'Similarity', num: true }], n.similarity.top.map(t => [t.name, t.type === 'fraud' ? 'fraud template' : 'genuine template', f2(t.score)])));
    root.appendChild(h('h3', { style: 'margin-top:20px', text: 'Pipeline stages' }));
    root.appendChild(table(['#', 'Stage', 'What happened', { label: 'ms', num: true }], n.stages.map(s => [String(s.id), s.name, s.detail, String(s.ms)])));
    root.appendChild(h('details', { style: 'margin-top:16px' }, h('summary', { text: 'Token table (' + n.tokens.filter(t => t.type !== 'boundary').length + ' tokens)' }),
      table(['Original', 'Normalised', 'Stem', 'Type', 'Stop word'], n.tokens.filter(t => t.type !== 'boundary').map(t => [h('span', { class: 'mono', text: t.raw }), h('span', { class: 'mono', text: t.norm }), h('span', { class: 'mono', text: t.stem }), t.type, t.stop ? 'yes' : '']))));
    return root;
  }

  function rulesTab(rec) {
    const inf = rec.inference, sc = inf.scoring, root = h('div', {});
    root.appendChild(h('h3', { text: 'Triggered scoring rules (' + inf.scoringFired.length + ')' }));
    root.appendChild(table(['Rule', 'Name', 'Category', 'Group', { label: 'CF', num: true }, 'Explanation'], inf.scoringFired.map(r => [h('strong', { text: r.id }), r.name, r.category, r.group + (sc.suppressed.some(s => s.id === r.id) ? ' (subsumed)' : ''), f2(r.effectiveCf), r.explanation]), { empty: 'No scoring rule fired: no combination of fraud indicators was found.' }));
    if (inf.scoringFired.length) {
      root.appendChild(h('details', { style: 'margin-top:12px' }, h('summary', { text: 'Evidence behind each rule (fact values at firing time)' }),
        table(['Rule', 'Satisfied conditions'], inf.scoringFired.map(r => [r.id, h('ul', { style: 'margin:0;padding-left:18px' }, r.evidence.map(e => h('li', { class: 'mono small', text: e.fact + ' ' + e.op + (e.value !== undefined ? ' ' + JSON.stringify(e.value) : '') + '  (actual ' + JSON.stringify(e.actual) + ')' })))]))));
    }
    root.appendChild(h('h3', { style: 'margin-top:20px', text: 'Derived signals (forward chaining)' }));
    root.appendChild(inf.deriveFired.length ? h('ul', { class: 'chips' }, inf.deriveFired.map(d => h('li', { class: 'chip', title: d.explanation, text: d.id + ' ' + d.name.replace(/^Derive: /, '') }))) : h('p', { class: 'muted', text: 'No intermediate signals were derived.' }));
    root.appendChild(h('h3', { style: 'margin-top:20px', text: 'Conflict resolution' }));
    root.appendChild(h('p', { class: 'small', text: 'Engine strategy: refraction (each rule fires once), then priority, specificity (number of conditions), certainty factor and rule id. Scoring: rules in the same group are alternatives for one behaviour, so only the strongest contributes.' }));
    root.appendChild(table(['Subsumed rule', { label: 'CF', num: true }, 'Subsumed by', 'Reason'], sc.suppressed.map(s => [s.id + ' ' + s.name, f2(s.effectiveCf), s.subsumedBy, s.reason]), { empty: 'No rules were subsumed.' }));
    root.appendChild(h('p', { class: 'small muted', style: 'margin-top:8px', text: inf.stats.conflictCycles + ' of ' + inf.stats.cycles + ' inference cycles had more than one applicable rule.' }));
    root.appendChild(h('h3', { style: 'margin-top:20px', text: 'Fraud Certainty Score calculation' }));
    root.appendChild(h('ol', { style: 'padding-left:22px' }, sc.steps.map(s => h('li', { text: s }))));
    root.appendChild(h('details', {}, h('summary', { text: 'Forward-chaining trace (' + inf.trace.length + ' cycles)' }),
      table(['Cycle', 'Selected', 'Applicable rules', 'Why chosen', 'Facts asserted'], inf.trace.map(t => [String(t.cycle), t.selected, t.conflictSet.join(', '), t.strategy, Object.keys(t.changes).join(', ')]))));
    root.appendChild(h('h3', { style: 'margin-top:20px', text: 'Influence of each feature' }));
    root.appendChild(table(['Feature', 'Value', 'Effect'], rec.xai.influence.slice(0, 10).map(i => [i.name, f2(i.value), i.direction])));
    return root;
  }

  function questionsTab(rec) {
    const qs = rec.xai.qa, answer = h('div', { class: 'qanswer', 'aria-live': 'polite' });
    const buttons = [];
    function show(i) {
      const q = qs[i]; A().clear(answer);
      buttons.forEach((b, k) => b.setAttribute('aria-pressed', String(k === i)));
      answer.appendChild(h('h4', { text: q.id + '. ' + q.question }));
      answer.appendChild(h('p', { text: q.answer }));
      if (!q.supported) answer.appendChild(h('p', { class: 'small', style: 'color:var(--warn-text)', text: 'Limited evidence: this answer reflects missing information rather than a firm finding.' }));
      if (q.evidence && q.evidence.length) answer.appendChild(h('p', { class: 'small muted', text: 'Evidence: ' + q.evidence.slice(0, 8).join(', ') }));
    }
    const list = h('ul', { class: 'qlist' }, qs.map((q, i) => { const b = h('button', { type: 'button', class: 'qbtn', 'aria-pressed': 'false', onclick: () => show(i) }, q.id + '. ' + q.question); buttons.push(b); return h('li', {}, b); }));
    show(0);
    return h('div', {}, h('p', { class: 'muted', text: 'Select a question. Answers are generated only from this message\'s analysis; where evidence is missing the answer says so.' }), h('div', { class: 'qa' }, list, answer));
  }

  /** Render the report. opts.actions: Node placed above the tabs. */
  function render(container, rec, opts) {
    opts = opts || {};
    A().clear(container);
    const tabs = [['Summary', summaryTab], ['Entities and phrases', entitiesTab], ['Linguistic analysis', linguisticTab], ['Rules and reasoning', rulesTab], ['Security analysis questions', questionsTab]];
    const bar = h('div', { class: 'tabs', role: 'tablist', 'aria-label': 'Report sections' }), panels = [], btns = [];
    const holder = h('div', {});
    tabs.forEach(([name, fn], i) => {
      const id = 'rv-' + rec.id + '-' + i;
      const b = h('button', { type: 'button', class: 'tab', role: 'tab', id: id + '-t', 'aria-controls': id, 'aria-selected': i === 0 ? 'true' : 'false', tabindex: i === 0 ? '0' : '-1', onclick: () => select(i) }, name);
      const p = h('div', { role: 'tabpanel', id, 'aria-labelledby': id + '-t', hidden: i === 0 ? null : true });
      btns.push(b); panels.push({ el: p, fn, built: false }); bar.appendChild(b); holder.appendChild(p);
    });
    function select(i) {
      btns.forEach((b, k) => { b.setAttribute('aria-selected', String(k === i)); b.setAttribute('tabindex', k === i ? '0' : '-1'); });
      panels.forEach((p, k) => { if (k === i) { p.el.removeAttribute('hidden'); if (!p.built) { p.el.appendChild(p.fn(rec)); p.built = true; } } else p.el.setAttribute('hidden', ''); });
    }
    bar.addEventListener('keydown', e => {
      const cur = btns.findIndex(b => b.getAttribute('aria-selected') === 'true');
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { const n = (cur + (e.key === 'ArrowRight' ? 1 : -1) + btns.length) % btns.length; select(n); btns[n].focus(); e.preventDefault(); }
    });
    if (opts.actions) container.appendChild(opts.actions);
    container.appendChild(bar); container.appendChild(holder); select(0);
  }

  NS.ReportView = { render, messageBox };
})(typeof window !== 'undefined' ? window : globalThis);
