/* History page: search, filter, view full analysis, export, delete. */
(function () {
  'use strict';
  const A = SMSFD.App, h = A.h, HM = SMSFD.HistoryManager;
  if (!A.init({ page: 'history.html' })) return;
  const list = A.$('#list'), search = A.$('#search'), PAGE = 50;
  let filter = 'all', shown = PAGE;

  const FILTERS = [['all', 'All'], ['legitimate', 'Legitimate'], ['suspicious', 'Suspicious'], ['high_risk', 'High risk']];
  const fbox = A.$('#filters');
  function drawFilters() {
    A.clear(fbox);
    const all = HM.all();
    FILTERS.forEach(([k, label]) => {
      const n = k === 'all' ? all.length : all.filter(r => r.classification === k).length;
      fbox.appendChild(h('button', { type: 'button', class: 'btn btn-sm ' + (filter === k ? 'btn-primary' : 'btn-secondary'), 'aria-pressed': String(filter === k), onclick: () => { filter = k; shown = PAGE; render(); } }, label + ' (' + n + ')'));
    });
  }

  function reanalyse(r) {
    const rec = A.getManager().analyze(r.input.text, { sender: r.input.sender, category: r.input.category, source: r.source, timestamp: new Date(r.timestamp) });
    rec.id = r.id; return rec;
  }

  function view(r) {
    let rec;
    try { rec = reanalyse(r); } catch (e) { A.toast('Could not rebuild the analysis: ' + e.message, 'error'); return; }
    const body = h('div', {});
    if (rec.kbSig !== r.kbSig || rec.score !== r.score) body.appendChild(h('div', { class: 'alert alert-warn', role: 'note' }, 'The knowledge base has changed since this message was first analysed (stored result: ' + r.classLabel + ' ' + r.score + '%). The report below was regenerated with the current rules.'));
    const box = h('div', {});
    SMSFD.ReportView.render(box, rec, { actions: h('div', { class: 'btn-row', style: 'margin-bottom:12px' },
      h('button', { type: 'button', class: 'btn btn-secondary btn-sm', onclick: () => exportRec(rec, 'html') }, 'Export HTML'), h('button', { type: 'button', class: 'btn btn-secondary btn-sm', onclick: () => exportRec(rec, 'md') }, 'Export Markdown'), h('button', { type: 'button', class: 'btn btn-secondary btn-sm', onclick: () => exportRec(rec, 'json') }, 'Export JSON')) });
    body.appendChild(box);
    A.modal('Analysis ' + r.id, body, [{ label: 'Close', kind: 'btn-secondary', onclick: c => c() }], { wide: true });
  }

  function exportRec(rec, kind) {
    const R = SMSFD.ReportGenerator, name = 'sms-analysis-' + rec.id;
    if (kind === 'html') A.downloadBlob(name + '.html', R.toHtml(rec), 'text/html'); else if (kind === 'md') A.downloadBlob(name + '.md', R.toMarkdown(rec), 'text/markdown'); else A.downloadBlob(name + '.json', R.toJson(rec), 'application/json');
  }

  function render() {
    drawFilters();
    const all = HM.all(), rows = HM.query({ filter, search: search.value });
    A.$('#count').textContent = rows.length + ' of ' + all.length + ' record(s) shown';
    A.clear(list);
    if (!all.length) { list.appendChild(h('div', { class: 'empty' }, h('h3', { text: 'History is empty' }), h('p', { text: 'Analyses you run are saved here automatically (unless you untick the option). You can also analyse the demonstration library from the dashboard.' }), h('a', { class: 'btn btn-primary', href: 'analysis.html' }, 'Analyse a message'))); return; }
    if (!rows.length) { list.appendChild(h('div', { class: 'empty' }, h('h3', { text: 'No matching records' }), h('p', { text: 'Try a different search term or filter.' }))); return; }
    const head = ['Reference', 'Sender', 'Date and time', 'Classification', 'Score', 'Risk', 'Actions'].map(t => h('th', { text: t, class: t === 'Score' ? 'num' : null }));
    const body = rows.slice(0, shown).map(r => h('tr', {},
      h('td', {}, h('span', { class: 'mono', text: r.id }), r.source === 'sample' ? h('div', { class: 'small muted', text: 'Demo record' }) : null, h('div', { class: 'small muted', title: r.input.text, text: r.input.text.length > 60 ? r.input.text.slice(0, 60) + '...' : r.input.text })),
      h('td', { text: r.input.sender || 'not supplied' }), h('td', { text: A.fmtDate(r.timestamp) }), h('td', {}, A.badge(r.classification)), h('td', { class: 'num', text: r.score + '%' }), h('td', { text: r.risk }),
      h('td', {}, h('div', { class: 'btn-row' },
        h('button', { type: 'button', class: 'btn btn-secondary btn-sm', onclick: () => view(r), 'aria-label': 'View full analysis ' + r.id }, 'View'),
        h('button', { type: 'button', class: 'btn btn-secondary btn-sm', 'aria-label': 'Export report ' + r.id, onclick: () => { try { exportRec(reanalyse(r), 'html'); A.toast('Report exported', 'success'); } catch (e) { A.toast('Export failed: ' + e.message, 'error'); } } }, 'Export'),
        h('button', { type: 'button', class: 'btn btn-danger btn-sm', 'aria-label': 'Delete ' + r.id, onclick: () => A.confirmDialog('Delete analysis record', 'Delete ' + r.id + ' permanently from this browser?', 'Delete', () => { HM.remove(r.id); A.toast('Record deleted', 'success'); render(); }) }, 'Delete')))));
    list.appendChild(h('div', { class: 'table-wrap' }, h('table', {}, h('thead', {}, h('tr', {}, head)), h('tbody', {}, body))));
    if (rows.length > shown) list.appendChild(h('p', { style: 'margin-top:12px' }, h('button', { type: 'button', class: 'btn btn-secondary', onclick: () => { shown += PAGE; render(); } }, 'Show more (' + (rows.length - shown) + ' remaining)')));
  }

  search.addEventListener('input', () => { shown = PAGE; render(); });
  A.$('#export-all').addEventListener('click', () => { const all = HM.all(); if (!all.length) { A.toast('Nothing to export', 'error'); return; } A.downloadBlob('sms-fraud-history.json', JSON.stringify(all, null, 2), 'application/json'); });
  A.$('#clear-all').addEventListener('click', () => { if (!HM.count()) { A.toast('History is already empty', 'info'); return; } A.confirmDialog('Clear all history', 'Permanently delete all ' + HM.count() + ' records from this browser?', 'Delete everything', () => { HM.clear(); A.toast('History cleared', 'success'); render(); }); });
  render();
})();
