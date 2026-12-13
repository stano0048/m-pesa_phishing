/* Knowledge Base Explorer: inspect, test and (admin mode) edit production rules. */
(function () {
  'use strict';
  const A = SMSFD.App, h = A.h, KS = SMSFD.KnowledgeBaseStore, INF = SMSFD.Inference;
  if (!A.init({ page: 'knowledge-base.html' })) return;
  const manager = A.getManager(), kb = manager.kb;
  let admin = false;
  try { admin = sessionStorage.getItem('smsfd.admin') === '1'; } catch (e) { /* ignore */ }
  const list = A.$('#list'), clone = o => JSON.parse(JSON.stringify(o));

  function persist() { manager.setKnowledgeBase(kb); const ok = KS.save(kb); A.reloadKnowledgeBase(kb, true); if (!ok) A.toast('Rule change applied, but could not be saved to browser storage.', 'error'); render(); }
  const typeOf = r => r.action.type === 'score' ? 'Scoring' : 'Derivation';
  const actionText = r => r.action.type === 'derive' ? 'ASSERT ' + Object.keys(r.action.assert).map(k => k + ' = ' + JSON.stringify(r.action.assert[k])).join(', ')
    : 'CLASSIFY AS ' + r.action.classification.toUpperCase().replace('_', ' ') + ' with CF ' + r.cf.toFixed(2) + (r.scaleBy ? ' x ' + r.scaleBy : '') + (r.action.technique ? ' [technique: ' + r.action.technique + ']' : '');

  function drawStats() {
    const sc = kb.rules.filter(r => r.action.type === 'score').length, en = kb.rules.filter(r => r.enabled !== false).length, cats = new Set(kb.rules.map(r => r.category)).size;
    const t = (cls, n, l) => h('div', { class: 'stat ' + cls }, h('div', { class: 'num', text: String(n) }), h('div', { class: 'lbl', text: l }));
    A.clear(A.$('#stats')).append(t('info', kb.rules.length, 'Total rules'), t('info', sc, 'Scoring rules (CF)'), t('info', kb.rules.length - sc, 'Derivation rules'), t(en === kb.rules.length ? 'ok' : 'warn', en, 'Enabled of ' + kb.rules.length + (A.kbInfo().custom ? ' (edited copy)' : ' (default)')));
    const cat = A.$('#f-cat'), cur = cat.value; A.clear(cat).appendChild(h('option', { value: '', text: 'All categories' }));
    Array.from(new Set(kb.rules.map(r => r.category))).sort().forEach(c => cat.appendChild(h('option', { value: c, text: c })));
    cat.value = cur;
  }

  function filtered() {
    const q = A.$('#q').value.trim().toLowerCase(), c = A.$('#f-cat').value, t = A.$('#f-type').value, e = A.$('#f-en').value;
    return kb.rules.filter(r => (!c || r.category === c) && (!t || r.action.type === t) && (!e || (e === 'on') === (r.enabled !== false)) &&
      (!q || (r.id + ' ' + r.name + ' ' + r.description + ' ' + r.explanation + ' ' + r.category).toLowerCase().indexOf(q) >= 0));
  }

  function render() {
    drawStats();
    ['add', 'import', 'reset'].forEach(id => { A.$('#' + id).hidden = !admin; });
    A.$('#admin').checked = admin;
    const rows = filtered(); A.clear(list);
    if (!rows.length) { list.appendChild(h('div', { class: 'empty' }, h('h3', { text: 'No rules match' }), h('p', { text: 'Adjust the filters.' }))); return; }
    const head = ['ID', 'Rule', 'Category', 'Type', 'CF', 'Group', 'Status', 'Actions'].map(t => h('th', { text: t, class: t === 'CF' ? 'num' : null }));
    const body = rows.map(r => h('tr', {},
      h('td', {}, h('strong', { text: r.id })), h('td', {}, h('div', { text: r.name }), h('div', { class: 'small muted', text: r.description })), h('td', { text: r.category }), h('td', { text: typeOf(r) }),
      h('td', { class: 'num', text: r.action.type === 'score' ? r.cf.toFixed(2) : '-' }), h('td', { text: r.group }),
      h('td', {}, h('span', { class: 'badge ' + (r.enabled !== false ? 'badge-legitimate' : 'badge-none'), text: r.enabled !== false ? 'Enabled' : 'Disabled' })),
      h('td', {}, h('div', { class: 'btn-row' },
        h('button', { type: 'button', class: 'btn btn-secondary btn-sm', onclick: () => detail(r), 'aria-label': 'View rule ' + r.id }, 'View'),
        h('button', { type: 'button', class: 'btn btn-secondary btn-sm', onclick: () => testRule(r), 'aria-label': 'Test rule ' + r.id }, 'Test'),
        admin ? [h('button', { type: 'button', class: 'btn btn-secondary btn-sm', onclick: () => editor(r), 'aria-label': 'Edit rule ' + r.id }, 'Edit'),
          h('button', { type: 'button', class: 'btn btn-secondary btn-sm', onclick: () => { KS.setEnabled(kb, r.id, r.enabled === false); persist(); A.toast(r.id + (r.enabled === false ? ' disabled' : ' enabled'), 'success'); } }, r.enabled === false ? 'Enable' : 'Disable'),
          h('button', { type: 'button', class: 'btn btn-danger btn-sm', onclick: () => A.confirmDialog('Delete rule', 'Delete rule ' + r.id + ' (' + r.name + ')? Other rules that depend on the facts it derives may stop firing.', 'Delete', () => { KS.removeRule(kb, r.id); persist(); A.toast('Rule deleted', 'success'); }) }, 'Delete')] : null))));
    list.appendChild(h('div', { class: 'table-wrap' }, h('table', {}, h('thead', {}, h('tr', {}, head)), h('tbody', {}, body))));
  }

  function detail(r) {
    const body = h('div', {}, h('dl', { class: 'kv' },
      h('dt', { text: 'Rule ID' }), h('dd', { text: r.id }), h('dt', { text: 'Name' }), h('dd', { text: r.name }), h('dt', { text: 'Category / group' }), h('dd', { text: r.category + ' / ' + r.group }),
      h('dt', { text: 'Type' }), h('dd', { text: typeOf(r) }), h('dt', { text: 'Certainty Factor' }), h('dd', { text: r.action.type === 'score' ? r.cf.toFixed(2) + (r.cf < 0 ? ' (evidence of a genuine message)' : ' (evidence of fraud)') : 'not applicable (derivation)' }),
      h('dt', { text: 'Priority' }), h('dd', { text: r.priority + ', specificity ' + INF.countAtoms(r.conditions) + ' condition(s)' + (r.critical ? ', critical rule' : '') }),
      h('dt', { text: 'Description' }), h('dd', { text: r.description }), h('dt', { text: 'Explanation' }), h('dd', { text: r.explanation })),
      h('h3', { style: 'margin-top:16px', text: 'IF (conditions)' }), h('pre', { text: INF.toText(r.conditions) }),
      h('h3', { text: 'THEN (action)' }), h('pre', { text: actionText(r) }),
      h('details', {}, h('summary', { text: 'Rule as JSON' }), h('pre', { text: JSON.stringify(r, null, 2) })));
    A.modal(r.id + ' ' + r.name, body, [{ label: 'Close', kind: 'btn-secondary', onclick: c => c() }]);
  }

  function testRule(r) {
    const ta = h('textarea', { rows: 4, id: 'tr-msg', 'aria-label': 'Message to test' }), snd = h('input', { type: 'text', id: 'tr-snd', placeholder: 'Sender (optional)', 'aria-label': 'Sender' });
    const sel = h('select', { 'aria-label': 'Load a sample message' }, h('option', { value: '', text: 'Load a sample message...' }), A.data.samples.messages.map(s => h('option', { value: s.id, text: s.id + ' - ' + s.title })));
    sel.addEventListener('change', () => { const s = A.data.samples.messages.find(x => x.id === sel.value); if (s) { ta.value = s.text; snd.value = s.sender; } });
    const out = h('div', { 'aria-live': 'polite', style: 'margin-top:12px' });
    const run = () => {
      if (!ta.value.trim()) { A.clear(out).appendChild(h('p', { class: 'field-error', text: 'Enter or load a message to test.' })); return; }
      try {
        const nlp = manager.nlp.analyze(ta.value, { sender: snd.value.trim() }), inf = manager.inference.run(nlp.facts);
        const res = manager.inference.testRule(r, inf.workingMemory), fired = inf.fired.some(f => f.id === r.id);
        A.clear(out).append(
          h('div', { class: 'alert ' + (res.fires ? 'alert-ok' : 'alert-warn') }, h('strong', { text: res.fires ? 'Conditions satisfied: this rule fires. ' : 'Conditions not satisfied: this rule does not fire. ' }), !r.enabled && r.enabled === false ? 'The rule is currently disabled, so it would not run in a real analysis.' : fired ? 'It fired in the full run.' : ''),
          h('div', { class: 'table-wrap' }, h('table', {}, h('thead', {}, h('tr', {}, ['Fact tested', 'Condition', 'Actual value', 'Met'].map(t => h('th', { text: t })))), h('tbody', {}, res.atoms.map(a => h('tr', {}, h('td', { class: 'mono', text: a.fact }), h('td', { class: 'mono', text: (a.negated ? 'NOT ' : '') + a.op + (a.value !== undefined ? ' ' + JSON.stringify(a.value) : '') }), h('td', { class: 'mono', text: JSON.stringify(a.actual === undefined ? null : a.actual) }), h('td', { text: a.ok ? 'yes' : 'no' })))))),
          h('p', { class: 'small muted', style: 'margin-top:8px', text: 'Whole-message result with the current knowledge base: ' + inf.scoring.classification.replace('_', ' ') + ', score ' + inf.scoring.score + '%.' }));
      } catch (e) { A.clear(out).appendChild(h('div', { class: 'alert alert-danger', text: 'Test failed: ' + e.message })); }
    };
    A.modal('Test rule ' + r.id, h('div', {}, h('p', { class: 'small', text: INF.toText(r.conditions) }), h('div', { class: 'field' }, sel), h('div', { class: 'field' }, ta), h('div', { class: 'field' }, snd), out),
      [{ label: 'Close', kind: 'btn-ghost', onclick: c => c() }, { label: 'Run test', kind: 'btn-primary', onclick: run }], { wide: true });
  }

  function editor(existing) {
    const r = existing ? clone(existing) : { id: '', name: '', category: '', group: '', priority: 50, enabled: true, cf: 0.5, description: '', explanation: '', conditions: { all: [{ fact: 'lex.pin', op: '>=', value: 0.6 }] }, action: { type: 'score', classification: 'suspicious', technique: '' } };
    const f = (id, label, el, hint) => h('div', { class: 'field' }, h('label', { for: id, text: label }), el, hint ? h('div', { class: 'hint', text: hint }) : null);
    const inp = (id, v, type) => h('input', { id, type: type || 'text', value: v == null ? '' : v });
    const cats = h('datalist', { id: 'dl-cat' }, Array.from(new Set(kb.rules.map(x => x.category))).map(c => h('option', { value: c })));
    const grps = h('datalist', { id: 'dl-grp' }, Array.from(new Set(kb.rules.map(x => x.group))).map(c => h('option', { value: c })));
    const fId = inp('e-id', r.id), fName = inp('e-name', r.name), fCat = inp('e-cat', r.category), fGrp = inp('e-grp', r.group), fCf = inp('e-cf', r.cf, 'number'), fPri = inp('e-pri', r.priority, 'number');
    fCat.setAttribute('list', 'dl-cat'); fGrp.setAttribute('list', 'dl-grp'); fCf.setAttribute('step', '0.05'); fCf.setAttribute('min', '-1'); fCf.setAttribute('max', '1');
    if (existing) fId.setAttribute('readonly', '');
    const fType = h('select', { id: 'e-type' }, h('option', { value: 'score', text: 'Scoring (adds a Certainty Factor)' }), h('option', { value: 'derive', text: 'Derivation (asserts facts)' })); fType.value = r.action.type;
    const fCls = h('select', { id: 'e-cls' }, ['legitimate', 'suspicious', 'high_risk'].map(c => h('option', { value: c, text: A.LABEL[c] }))); fCls.value = r.action.classification || 'suspicious';
    const fTech = inp('e-tech', r.action.technique || '');
    const fAssert = h('textarea', { id: 'e-assert', rows: 3, class: 'mono' }, r.action.assert ? JSON.stringify(r.action.assert, null, 1) : '{ "signal.my_signal": true }');
    const fDesc = h('textarea', { id: 'e-desc', rows: 2 }, r.description), fExp = h('textarea', { id: 'e-exp', rows: 2 }, r.explanation);
    const fCond = h('textarea', { id: 'e-cond', rows: 9, class: 'mono', spellcheck: 'false' }, JSON.stringify(r.conditions, null, 2));
    const fCrit = h('input', { type: 'checkbox', id: 'e-crit' }); fCrit.checked = !!r.critical;
    const preview = h('pre', { id: 'e-preview', style: 'max-height:140px' }), errBox = h('div', { class: 'field-error', role: 'alert' });
    const upd = () => { try { preview.textContent = 'IF ' + INF.toText(JSON.parse(fCond.value)); } catch (e) { preview.textContent = 'Conditions JSON is not valid yet: ' + e.message; } };
    fCond.addEventListener('input', upd); upd();
    const body = h('div', {}, cats, grps,
      h('div', { class: 'grid g2' }, f('e-id', 'Rule ID', fId, existing ? 'The ID cannot be changed.' : 'Letters and digits, e.g. R90'), f('e-name', 'Rule name', fName)),
      h('div', { class: 'grid g2' }, f('e-cat', 'Category', fCat), f('e-grp', 'Evidence group', fGrp, 'Rules in one group are alternatives: only the strongest counts.')),
      h('div', { class: 'grid g3' }, f('e-type', 'Rule type', fType), f('e-cf', 'Certainty Factor (-1 to 1)', fCf, 'Suspicious class: 0.60 or less. High risk: 0.75 or more. Negative = genuine evidence.'), f('e-pri', 'Priority', fPri, 'Derivation rules use 100+; scoring rules 50.')),
      h('div', { class: 'grid g2' }, f('e-cls', 'Classification (scoring rules)', fCls), f('e-tech', 'Technique label', fTech)),
      f('e-assert', 'Facts asserted (derivation rules, JSON object)', fAssert), f('e-desc', 'Description', fDesc), f('e-exp', 'Explanation shown to users', fExp),
      f('e-cond', 'Conditions (JSON: all / any / not / fact with op and value)', fCond, 'Facts available: lex.*, ent.*, struct.*, fuzzy.*, sim.*, sender.*, signal.* (derived).'), preview,
      h('label', { class: 'check' }, fCrit, ' Critical rule (credential theft or USSD hijack: discounts genuine evidence)'), errBox);
    const save = close => {
      let cond, asrt = null;
      try { cond = JSON.parse(fCond.value); } catch (e) { errBox.textContent = 'Conditions are not valid JSON: ' + e.message; return; }
      const action = fType.value === 'score' ? { type: 'score', classification: fCls.value, technique: fTech.value.trim() } : (() => { try { asrt = JSON.parse(fAssert.value); } catch (e) { return null; } return { type: 'derive', assert: asrt }; })();
      if (!action) { errBox.textContent = 'Facts asserted must be a valid JSON object.'; return; }
      const rule = Object.assign({}, existing || {}, { id: fId.value.trim(), name: fName.value.trim(), category: fCat.value.trim(), group: fGrp.value.trim(), priority: Number(fPri.value), enabled: existing ? existing.enabled : true,
        cf: action.type === 'derive' ? 0 : Number(fCf.value), description: fDesc.value.trim(), explanation: fExp.value.trim(), conditions: cond, action });
      if (fCrit.checked) rule.critical = true; else delete rule.critical;
      const res = existing ? KS.updateRule(kb, existing.id, rule) : KS.addRule(kb, rule);
      if (!res.ok) { errBox.textContent = res.errors.join(' | '); return; }
      close(); persist(); A.toast('Rule ' + rule.id + (existing ? ' updated' : ' added'), 'success');
    };
    A.modal(existing ? 'Edit rule ' + existing.id : 'Add rule', body, [{ label: 'Cancel', kind: 'btn-ghost', onclick: c => c() }, { label: 'Save rule', kind: 'btn-primary', onclick: save }], { wide: true });
  }

  // controls
  ['q', 'f-cat', 'f-type', 'f-en'].forEach(id => A.$('#' + id).addEventListener('input', render));
  A.$('#admin').addEventListener('change', e => {
    const on = e.target.checked;
    if (on) A.confirmDialog('Enable administrator mode', 'Changes to rules alter every future analysis in this browser. This switch is not an access-control mechanism. Continue?', 'Enable', () => { admin = true; try { sessionStorage.setItem('smsfd.admin', '1'); } catch (x) { /* ignore */ } render(); });
    else { admin = false; try { sessionStorage.removeItem('smsfd.admin'); } catch (x) { /* ignore */ } render(); }
    e.target.checked = admin;
  });
  A.$('#add').addEventListener('click', () => editor(null));
  A.$('#export').addEventListener('click', () => A.downloadBlob('kb.json', JSON.stringify(kb, null, 2), 'application/json'));
  A.$('#import').addEventListener('click', () => A.$('#file').click());
  A.$('#file').addEventListener('change', e => {
    const file = e.target.files[0]; e.target.value = ''; if (!file) return;
    const rd = new FileReader();
    rd.onload = () => {
      try {
        const nk = JSON.parse(rd.result), errs = KS.validateKb(nk);
        if (errs.length) { A.toast('Import rejected: ' + errs.slice(0, 3).join(' | '), 'error'); return; }
        kb.rules = nk.rules; if (nk.meta) kb.meta = nk.meta; if (nk.groups) kb.groups = nk.groups; persist(); A.toast('Imported ' + nk.rules.length + ' rules', 'success');
      } catch (x) { A.toast('Import failed: not a valid JSON file', 'error'); }
    };
    rd.onerror = () => A.toast('Could not read the file', 'error'); rd.readAsText(file);
  });
  A.$('#reset').addEventListener('click', () => A.confirmDialog('Reset knowledge base', 'Discard all edits and restore the shipped rules?', 'Reset', () => { KS.reset(); const d = clone(A.data.kb); kb.rules = d.rules; kb.meta = d.meta; kb.groups = d.groups; manager.setKnowledgeBase(kb); A.reloadKnowledgeBase(kb, false); A.toast('Default knowledge base restored', 'success'); render(); }));
  render();
})();
