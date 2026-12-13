/* Analysis workspace: form handling, sample library, report rendering and exports. */
(function () {
  'use strict';
  const A = SMSFD.App, h = A.h;
  if (!A.init({ page: 'analysis.html' })) return;
  const manager = A.getManager(), samples = A.data.samples.messages;
  const msg = A.$('#msg'), sender = A.$('#sender'), category = A.$('#category'), err = A.$('#msg-err'), result = A.$('#result'), btn = A.$('#analyse');
  let sampleSource = null, last = null, cursor = 0;

  A.data.samples.meta.categories.forEach(c => category.appendChild(h('option', { value: c, text: c })));
  category.appendChild(h('option', { value: 'Other', text: 'Other' }));
  const sel = A.$('#sample-select');
  A.data.samples.meta.categories.forEach(c => {
    const items = samples.filter(s => s.category === c); if (!items.length) return;
    sel.appendChild(h('optgroup', { label: c }, items.map(s => h('option', { value: s.id, text: s.id + ' - ' + s.title }))));
  });
  const counter = A.$('#counter');
  const upd = () => { counter.textContent = msg.value.length + ' characters' + (msg.value.length > 2000 ? ' (only the first 2000 are analysed)' : ''); };
  msg.addEventListener('input', () => { upd(); sampleSource = null; err.textContent = ''; msg.removeAttribute('aria-invalid'); });

  function loadSample(id) {
    const s = samples.find(x => x.id === id); if (!s) return false;
    msg.value = s.text; sender.value = s.sender; category.value = s.category; sel.value = s.id; sampleSource = s.id; upd();
    A.$('#sample-note').textContent = s.id + ': fictional demonstration. Expected classification: ' + A.LABEL[s.expected] + '. ' + A.data.samples.meta.notice.split('.')[0] + '.';
    return true;
  }

  function actions(rec) {
    const base = 'sms-analysis-' + rec.id;
    return h('div', { class: 'btn-row no-print', style: 'margin-bottom:16px' },
      h('button', { type: 'button', class: 'btn btn-secondary btn-sm', onclick: () => A.downloadBlob(base + '.html', SMSFD.ReportGenerator.toHtml(rec), 'text/html') }, 'Export HTML report'),
      h('button', { type: 'button', class: 'btn btn-secondary btn-sm', onclick: () => A.downloadBlob(base + '.md', SMSFD.ReportGenerator.toMarkdown(rec), 'text/markdown') }, 'Export Markdown'),
      h('button', { type: 'button', class: 'btn btn-secondary btn-sm', onclick: () => A.downloadBlob(base + '.json', SMSFD.ReportGenerator.toJson(rec), 'application/json') }, 'Export JSON'),
      h('button', { type: 'button', class: 'btn btn-secondary btn-sm', onclick: () => window.print() }, 'Print / save PDF'),
      h('a', { class: 'btn btn-primary btn-sm', href: 'soc.html?from=last' }, 'View in 3D Operations Centre'));
  }

  function run() {
    err.textContent = ''; msg.removeAttribute('aria-invalid');
    if (!msg.value.trim()) { err.textContent = 'Enter an SMS message to analyse.'; msg.setAttribute('aria-invalid', 'true'); msg.focus(); return; }
    btn.disabled = true; btn.textContent = 'Analysing...';
    A.clear(result).appendChild(h('div', { class: 'card' }, h('span', { class: 'spinner', 'aria-hidden': 'true' }), ' Running the NLP pipeline and expert system...'));
    setTimeout(() => {
      try {
        const rec = manager.analyze(msg.value, { sender: sender.value.trim(), category: category.value, source: sampleSource ? 'sample' : 'user' });
        last = rec;
        SMSFD.ReportView.render(result, rec, { actions: actions(rec) });
        try { localStorage.setItem('smsfd.last', JSON.stringify({ text: msg.value, sender: sender.value.trim(), category: category.value, source: rec.source })); } catch (e) { /* ignore */ }
        if (A.$('#save').checked) {
          const ok = SMSFD.HistoryManager.add(SMSFD.AnalysisManager.toHistory(rec));
          A.toast(ok ? 'Analysis saved to history (' + rec.id + ')' : 'Analysis done, but history could not be saved (browser storage unavailable or full).', ok ? 'success' : 'error');
        } else A.toast('Analysis complete', 'success');
        result.scrollIntoView({ behavior: 'smooth', block: 'start' });
      } catch (e) {
        A.clear(result).appendChild(h('div', { class: 'alert alert-danger', role: 'alert' }, h('strong', { text: 'Analysis failed. ' }), e.message));
        A.toast('Analysis failed', 'error');
      } finally { btn.disabled = false; btn.textContent = 'Analyse Message'; }
    }, 40);
  }

  A.$('#form').addEventListener('submit', e => { e.preventDefault(); run(); });
  A.$('#clear').addEventListener('click', () => {
    msg.value = ''; sender.value = ''; category.value = ''; sampleSource = null; err.textContent = ''; upd(); A.$('#sample-note').textContent = ''; last = null;
    A.clear(result).appendChild(h('div', { class: 'empty' }, h('h3', { text: 'No analysis yet' }), h('p', { text: 'Enter a message, or load a sample, then choose Analyse Message.' })));
    msg.focus();
  });
  A.$('#load-sample').addEventListener('click', () => {
    if (!sel.value) { cursor = (cursor + 1) % samples.length; sel.value = samples[cursor].id; }
    loadSample(sel.value); msg.focus();
  });
  sel.addEventListener('change', () => { cursor = samples.findIndex(s => s.id === sel.value); });
  A.$('#browse').addEventListener('click', () => {
    const rows = samples.map(s => h('tr', {}, h('td', { text: s.id }), h('td', {}, h('strong', { text: s.title }), h('div', { class: 'small muted', text: s.category })), h('td', {}, A.badge(s.expected)),
      h('td', {}, h('button', { type: 'button', class: 'btn btn-secondary btn-sm', onclick: () => { loadSample(s.id); m.close(); msg.focus(); } }, 'Load'))));
    const body = h('div', {}, h('p', { class: 'alert alert-warn', text: A.data.samples.meta.notice }),
      h('div', { class: 'table-wrap' }, h('table', {}, h('thead', {}, h('tr', {}, ['ID', 'Message', 'Expected', ''].map(t => h('th', { text: t })))), h('tbody', {}, rows))));
    const m = A.modal('Sample SMS testing library (' + samples.length + ' fictional messages)', body, [{ label: 'Close', kind: 'btn-secondary', onclick: c => c() }], { wide: true });
  });

  // deep links: analysis.html?sample=S06
  const q = new URLSearchParams(location.search);
  if (q.get('sample') && loadSample(q.get('sample'))) run();
})();
