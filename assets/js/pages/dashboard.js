/* Dashboard: every number is computed from HistoryManager records. */
(function () {
  'use strict';
  const A = SMSFD.App, h = A.h, HM = SMSFD.HistoryManager, C = SMSFD.Charts;
  if (!A.init({ page: 'dashboard.html' })) return;
  const content = A.$('#content'), note = A.$('#source-note');

  function tile(cls, num, label) { return h('div', { class: 'stat ' + cls }, h('div', { class: 'num', text: String(num) }), h('div', { class: 'lbl', text: label })); }
  function card(title, node, extra) { return h('section', { class: 'card', 'aria-label': title }, h('div', { class: 'card-title' }, h('h2', { text: title }), extra || null), node); }

  function render() {
    const recs = HM.all(), st = HM.stats(recs);
    note.textContent = '';
    note.appendChild(h('span', {}, h('strong', { text: 'Data source: ' }), st.total + ' record(s) in this browser: ' + st.user + ' user analyses and ' + st.demo + ' from the built-in demonstration library (clearly marked "Demo" below). ' + (HM.persistent() ? 'Stored in localStorage; clearing site data removes them.' : 'Browser storage is unavailable, so records last only until you leave this page.')));
    A.$('#remove-demo').disabled = st.demo === 0;
    A.clear(content);
    if (!st.total) {
      content.appendChild(h('div', { class: 'empty' }, h('h3', { text: 'No analyses yet' }), h('p', { text: 'Analyse a message, or run the built-in demonstration library to populate the dashboard with clearly labelled demo records.' })));
      return;
    }
    content.appendChild(h('div', { class: 'grid g4', style: 'margin-bottom:16px' },
      tile('info', st.total, 'SMS messages analysed'), tile('ok', st.legitimate, 'Legitimate'), tile('warn', st.suspicious, 'Suspicious'), tile('danger', st.high_risk, 'High risk')));
    content.appendChild(h('div', { class: 'grid g3', style: 'margin-bottom:16px' }, tile('info', st.avgScore + '%', 'Average Fraud Certainty Score'),
      tile('info', (st.avgByClass.high_risk === null ? '-' : st.avgByClass.high_risk + '%'), 'Average score, high-risk messages'), tile('info', st.inconclusive, 'Results flagged possibly inconclusive')));

    const dist = h('div', {}); C.donut(dist, [{ label: 'Legitimate', value: st.legitimate, color: C.COLOR.legitimate }, { label: 'Suspicious', value: st.suspicious, color: C.COLOR.suspicious }, { label: 'High risk', value: st.high_risk, color: C.COLOR.high_risk }], { title: 'Fraud classification distribution' });
    const trend = h('div', {});
    C.line(trend, [{ name: 'Legitimate', color: 'var(--ok)', points: st.trend.map(d => ({ x: d.day.slice(5), y: d.legitimate })) }, { name: 'Suspicious', color: 'var(--warn)', points: st.trend.map(d => ({ x: d.day.slice(5), y: d.suspicious })) }, { name: 'High risk', color: 'var(--danger)', points: st.trend.map(d => ({ x: d.day.slice(5), y: d.high_risk })) }], { title: 'Detections per day' });
    content.appendChild(h('div', { class: 'grid g2', style: 'margin-bottom:16px' }, card('Fraud classification distribution', dist), card('Detection trend by day', trend, h('span', { class: 'small muted', text: 'messages per day (month-day)' }))));

    const recent = recs.slice(0, 20).reverse();
    const scoreTrend = h('div', {}); C.line(scoreTrend, [{ name: 'Fraud Certainty Score', color: 'var(--primary-text)', points: recent.map((r, i) => ({ x: String(i + 1), y: r.score })) }], { title: 'Fraud Certainty Score of the latest analyses', ymax: 100 });
    const techs = h('div', {}); C.bars(techs, st.topTechniques.map(t => ({ label: t.name, value: t.count, color: 'var(--danger)' })), { title: 'Most frequent fraud patterns' });
    if (!st.topTechniques.length) techs.appendChild(h('p', { class: 'muted', text: 'No fraud techniques have been detected yet.' }));
    const rules = h('div', {}); C.bars(rules, st.topRules.map(t => ({ label: t.name, value: t.count })), { title: 'Most triggered rules' });
    if (!st.topRules.length) rules.appendChild(h('p', { class: 'muted', text: 'No scoring rules have fired yet.' }));
    content.appendChild(h('div', { class: 'grid g2', style: 'margin-bottom:16px' }, card('Score of the latest analyses', scoreTrend, h('span', { class: 'small muted', text: 'oldest to newest, up to 20' })), card('Most frequently detected fraud patterns', techs)));
    content.appendChild(card('Most frequently triggered rules', rules));

    content.appendChild(h('div', { style: 'height:16px' }));
    content.appendChild(card('Recent analysis activity', h('div', { class: 'table-wrap' }, h('table', {}, h('thead', {}, h('tr', {}, ['Reference', 'Date', 'Sender', 'Classification', 'Score', 'Origin'].map(t => h('th', { text: t })))),
      h('tbody', {}, recs.slice(0, 8).map(r => h('tr', {}, h('td', { class: 'mono', text: r.id }), h('td', { text: A.fmtDate(r.timestamp) }), h('td', { text: r.input.sender || 'not supplied' }), h('td', {}, A.badge(r.classification)), h('td', { class: 'num', text: r.score + '%' }), h('td', { text: r.source === 'sample' ? 'Demo' : 'User' })))))),
      h('a', { class: 'btn btn-secondary btn-sm', href: 'history.html' }, 'Open full history')));
  }

  A.$('#load-demo').addEventListener('click', () => {
    const b = A.$('#load-demo'); b.disabled = true; b.textContent = 'Analysing...';
    setTimeout(() => {
      try {
        const m = A.getManager(); HM.removeSource('sample');
        const recs = A.data.samples.messages.map(s => SMSFD.AnalysisManager.toHistory(m.analyze(s.text, { sender: s.sender, category: s.category, source: 'sample' })));
        HM.addMany(recs); A.toast('Analysed ' + recs.length + ' demonstration messages (marked Demo)', 'success'); render();
      } catch (e) { A.toast('Could not analyse the library: ' + e.message, 'error'); }
      b.disabled = false; b.textContent = 'Analyse the demonstration library';
    }, 40);
  });
  A.$('#remove-demo').addEventListener('click', () => A.confirmDialog('Remove demonstration records', 'Delete all records that came from the built-in demonstration library? Your own analyses are kept.', 'Remove', () => { HM.removeSource('sample'); A.toast('Demonstration records removed', 'success'); render(); }));
  render();
})();
