/**
 * ReportGenerator.js
 * Builds a downloadable forensic report for ONE analysed SMS (HTML, Markdown or JSON).
 * All user-supplied text is HTML-escaped before it is placed in markup.
 */
(function (g) {
  'use strict';
  const NS = (g.SMSFD = g.SMSFD || {});

  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const COLORS = { legitimate: '#1b7f3b', suspicious: '#a15c00', high_risk: '#b42318' };

  /** Markdown-safe single line (no pipes/newlines). */
  const md = s => String(s == null ? '' : s).replace(/\r?\n/g, ' ').replace(/\|/g, '\\|');

  function toMarkdown(rec) {
    const x = rec.xai, n = rec.nlp, inf = rec.inference, L = [];
    L.push('# SMS Fraud Analysis Report', '', '- Reference: ' + rec.id, '- Date: ' + rec.timestamp, '- Sender: ' + (rec.input.sender || 'not supplied'), '- Category: ' + (rec.input.category || 'not specified'),
      '- Source: ' + (rec.source === 'sample' ? 'Built-in demonstration message' : 'User submitted'), '- Knowledge base: v' + (rec.kbVersion || '?') + ' (signature ' + rec.kbSig + ')', '',
      '## Message', '', '```', rec.input.text, '```', '',
      '## Result', '', '- Classification: **' + x.classLabel + '**', '- Fraud Certainty Score: **' + rec.score + '%**', '- Risk level: ' + x.risk,
      '- Confidence: ' + x.confidence.label + ' (' + Math.round(x.confidence.value * 100) + '%)', x.inconclusive.flag ? '- Inconclusive: ' + x.inconclusive.reasons.join(' ') : '- Inconclusive: no', '', x.summary, '',
      '## Extracted entities', '');
    L.push(x.entities.length ? '| Type | Value | Detail |\n|---|---|---|\n' + x.entities.map(e => '| ' + md(e.type) + ' | ' + md(e.value) + ' | ' + md(e.detail) + ' |').join('\n') : 'None.', '');
    L.push('## Suspicious phrases', '', n.suspiciousPhrases.length ? n.suspiciousPhrases.map(p => '- "' + md(p.surface) + '" (' + p.label + ', ' + p.weight.toFixed(2) + ')').join('\n') : 'None.', '');
    L.push('## Linguistic analysis', '', '- Tokens: ' + n.counts.tokens + ' (' + n.counts.content + ' after stop-word filtering)', '- Dominant language: ' + n.language.dominant + (n.language.mixed ? ' (code-switching detected)' : ''),
      '- Fuzzy urgency: ' + n.fuzzy.urgency.toFixed(2) + ' (' + n.fuzzy.labels.urgency + ')', '- Fuzzy coercion: ' + n.fuzzy.coercion.toFixed(2) + ' (' + n.fuzzy.labels.coercion + ')',
      '- Combined pressure: ' + n.fuzzy.pressure.toFixed(2) + ' (' + n.fuzzy.labels.pressure + ')', '- Similarity to fraud templates: ' + n.similarity.fraud.toFixed(2) + '; to genuine templates: ' + n.similarity.legit.toFixed(2), '');
    L.push('## Social-engineering techniques', '', x.techniques.length ? x.techniques.map(t => '- ' + t).join('\n') : 'None detected.', '');
    L.push('## Structural anomalies', '', n.anomalies.length ? n.anomalies.map(a => '- [' + a.severity + '] ' + a.label + ': ' + a.detail).join('\n') : 'None.', '');
    L.push('## Triggered rules', '', inf.scoringFired.length ? '| Rule | Name | Group | CF |\n|---|---|---|---|\n' + inf.scoringFired.map(r => '| ' + r.id + ' | ' + md(r.name) + ' | ' + r.group + ' | ' + r.effectiveCf.toFixed(2) + ' |').join('\n') : 'No scoring rule fired.', '');
    L.push('### Score calculation', '', inf.scoring.steps.map(s => '1. ' + s).join('\n'), '');
    L.push('## Reasoning', '', x.why.map(w => '- ' + w).join('\n'), '', '## Recommendations', '', x.recommendations.map(w => '- ' + w).join('\n'), '');
    L.push('## Security analysis questions', '');
    x.qa.forEach(q => L.push('**' + q.id + '. ' + q.question + '**', '', q.answer, ''));
    L.push('---', 'Generated locally in the browser by the M-Pesa SMS Fraud Detector. Rule-based decision support, not a guarantee: verify through official channels before acting.');
    return L.join('\n');
  }

  function toHtml(rec) {
    const x = rec.xai, n = rec.nlp, inf = rec.inference, col = COLORS[rec.classification];
    const segs = NS.NLPEngine.segments(rec.input.text, n.highlights, n.entities.list).map(s => {
      const t = esc(s.text);
      if (s.phrase && s.phrase.kind === 'risk') return '<mark>' + t + '</mark>';
      if (s.phrase && s.phrase.kind === 'negated') return '<span style="text-decoration:line-through">' + t + '</span>';
      if (s.entity) return '<u>' + t + '</u>';
      return t;
    }).join('');
    const rows = (arr, f) => arr.map(f).join('');
    return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Report ' + esc(rec.id) + '</title>' +
      '<style>body{font:15px/1.55 system-ui,Segoe UI,Arial,sans-serif;max-width:860px;margin:24px auto;padding:0 16px;color:#17202a}h1{font-size:24px}h2{font-size:18px;margin-top:28px;border-bottom:1px solid #d0d7de;padding-bottom:4px}' +
      'table{border-collapse:collapse;width:100%}td,th{border:1px solid #d0d7de;padding:6px 8px;text-align:left;vertical-align:top;font-size:14px}th{background:#f3f5f7}mark{background:#ffe08a}' +
      '.badge{display:inline-block;padding:4px 12px;border-radius:4px;color:#fff;font-weight:600;background:' + col + '}.msg{background:#f6f8fa;border:1px solid #d0d7de;padding:12px;border-radius:6px;white-space:pre-wrap;word-break:break-word}.note{color:#57606a;font-size:13px}</style></head><body>' +
      '<h1>SMS Fraud Analysis Report</h1><p class="note">Reference ' + esc(rec.id) + ' &middot; ' + esc(rec.timestamp) + ' &middot; Sender: ' + esc(rec.input.sender || 'not supplied') + ' &middot; ' + (rec.source === 'sample' ? 'Built-in demonstration message' : 'User submitted') + '</p>' +
      '<p><span class="badge">' + esc(x.classLabel) + '</span> &nbsp; Fraud Certainty Score <strong>' + rec.score + '%</strong> &middot; Risk ' + esc(x.risk) + ' &middot; Confidence ' + esc(x.confidence.label) + ' (' + Math.round(x.confidence.value * 100) + '%)</p>' +
      '<p>' + esc(x.summary) + '</p>' + (x.inconclusive.flag ? '<p><strong>Possibly inconclusive:</strong> ' + esc(x.inconclusive.reasons.join(' ')) + '</p>' : '') +
      '<h2>Message</h2><div class="msg">' + segs + '</div><p class="note">Highlighted = suspicious phrase; underlined = extracted entity; struck through = neutralised by negation.</p>' +
      '<h2>Extracted entities</h2>' + (x.entities.length ? '<table><tr><th>Type</th><th>Value</th><th>Detail</th></tr>' + rows(x.entities, e => '<tr><td>' + esc(e.type) + '</td><td>' + esc(e.value) + '</td><td>' + esc(e.detail) + '</td></tr>') + '</table>' : '<p>None.</p>') +
      '<h2>Suspicious phrases</h2>' + (n.suspiciousPhrases.length ? '<ul>' + rows(n.suspiciousPhrases, p => '<li>&ldquo;' + esc(p.surface) + '&rdquo; &mdash; ' + esc(p.label) + ' (' + p.weight.toFixed(2) + ')</li>') + '</ul>' : '<p>None.</p>') +
      '<h2>Linguistic analysis</h2><ul><li>Tokens: ' + n.counts.tokens + ' (' + n.counts.content + ' after stop-word filtering)</li><li>Dominant language: ' + esc(n.language.dominant) + (n.language.mixed ? ' (code-switching)' : '') + '</li><li>Urgency ' + n.fuzzy.urgency.toFixed(2) + ', coercion ' + n.fuzzy.coercion.toFixed(2) + ', pressure ' + n.fuzzy.pressure.toFixed(2) + '</li><li>Similarity to fraud templates ' + n.similarity.fraud.toFixed(2) + ', genuine templates ' + n.similarity.legit.toFixed(2) + '</li></ul>' +
      '<h2>Social-engineering techniques</h2>' + (x.techniques.length ? '<ul>' + rows(x.techniques, t => '<li>' + esc(t) + '</li>') + '</ul>' : '<p>None detected.</p>') +
      '<h2>Structural anomalies</h2>' + (n.anomalies.length ? '<ul>' + rows(n.anomalies, a => '<li>[' + esc(a.severity) + '] ' + esc(a.label) + ': ' + esc(a.detail) + '</li>') + '</ul>' : '<p>None.</p>') +
      '<h2>Triggered rules</h2>' + (inf.scoringFired.length ? '<table><tr><th>Rule</th><th>Name</th><th>Group</th><th>CF</th><th>Explanation</th></tr>' + rows(inf.scoringFired, r => '<tr><td>' + esc(r.id) + '</td><td>' + esc(r.name) + '</td><td>' + esc(r.group) + '</td><td>' + r.effectiveCf.toFixed(2) + '</td><td>' + esc(r.explanation) + '</td></tr>') + '</table>' : '<p>No scoring rule fired.</p>') +
      '<h3>Score calculation</h3><ol>' + rows(inf.scoring.steps, s => '<li>' + esc(s) + '</li>') + '</ol>' +
      '<h2>Reasoning</h2><ul>' + rows(x.why, w => '<li>' + esc(w) + '</li>') + '</ul><h2>Recommendations</h2><ul>' + rows(x.recommendations, w => '<li>' + esc(w) + '</li>') + '</ul>' +
      '<h2>Security analysis questions</h2>' + rows(x.qa, q => '<p><strong>' + esc(q.id) + '. ' + esc(q.question) + '</strong><br>' + esc(q.answer) + '</p>') +
      '<hr><p class="note">Generated locally in the browser. Rule-based decision support, not a guarantee: verify through official channels before acting.</p></body></html>';
  }

  function toJson(rec) {
    return JSON.stringify({ id: rec.id, timestamp: rec.timestamp, input: rec.input, classification: rec.classification, score: rec.score, risk: rec.risk, confidence: rec.confidence,
      entities: rec.xai.entities, suspiciousPhrases: rec.nlp.suspiciousPhrases, techniques: rec.xai.techniques, anomalies: rec.nlp.anomalies, fuzzy: rec.nlp.fuzzy, similarity: rec.nlp.similarity,
      firedRules: rec.inference.scoringFired.map(r => ({ id: r.id, name: r.name, group: r.group, cf: r.effectiveCf, explanation: r.explanation })), scoreSteps: rec.inference.scoring.steps,
      reasoning: rec.xai.why, recommendations: rec.xai.recommendations, questions: rec.xai.qa.map(q => ({ id: q.id, question: q.question, answer: q.answer })) }, null, 2);
  }

  const API = { toMarkdown, toHtml, toJson, esc };
  NS.ReportGenerator = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
