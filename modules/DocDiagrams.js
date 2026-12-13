/**
 * DocDiagrams.js - generates the SVG diagrams used by the documentation (solid colours, no gradients).
 * Labels come from the real stage and module names; nothing is drawn that the code does not do.
 */
(function (g) {
  'use strict';
  const NS = (g.SMSFD = g.SMSFD || {});
  const C = { bg: '#ffffff', ink: '#14202e', line: '#4a5b73', blue: '#175cd3', blueBg: '#e0ecff', grey: '#eef2f8', red: '#b42318', redBg: '#fef3f2', amber: '#93370d', amberBg: '#fffaeb', green: '#05603a', greenBg: '#ecfdf3' };
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  function svg(w, h, title, body) {
    return '<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + w + ' ' + h + '" width="' + w + '" height="' + h + '" role="img" aria-label="' + esc(title) + '" font-family="Segoe UI, Arial, sans-serif" font-size="13">\n<title>' + esc(title) + '</title>\n<defs><marker id="ar" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="' + C.line + '"/></marker></defs>\n<rect width="' + w + '" height="' + h + '" fill="' + C.bg + '"/>\n' + body + '</svg>\n';
  }
  function box(x, y, w, h, lines, fill, stroke) {
    const L = Array.isArray(lines) ? lines : [lines], lh = 16, y0 = y + h / 2 - ((L.length - 1) * lh) / 2 + 4;
    return '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="8" fill="' + (fill || C.grey) + '" stroke="' + (stroke || C.line) + '" stroke-width="1.5"/>' +
      L.map((t, i) => '<text x="' + (x + w / 2) + '" y="' + (y0 + i * lh) + '" text-anchor="middle" fill="' + C.ink + '"' + (i === 0 && L.length > 1 ? ' font-weight="700"' : '') + '>' + esc(t) + '</text>').join('');
  }
  function arrow(x1, y1, x2, y2, label) {
    return '<line x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '" stroke="' + C.line + '" stroke-width="1.6" marker-end="url(#ar)"/>' +
      (label ? '<text x="' + ((x1 + x2) / 2 + 6) + '" y="' + ((y1 + y2) / 2 - 4) + '" fill="' + C.line + '" font-size="11">' + esc(label) + '</text>' : '');
  }
  function heading(t) { return '<text x="20" y="28" font-size="16" font-weight="700" fill="' + C.ink + '">' + esc(t) + '</text>'; }

  function architecture() {
    let b = heading('System architecture (all components run in the browser)');
    b += box(20, 50, 880, 56, ['Presentation layer', 'index, analysis, dashboard, history, soc (3D), knowledge-base, documentation, tests pages  |  app.js, charts.js, report-view.js'], C.blueBg, C.blue);
    b += box(20, 130, 280, 70, ['Modules', 'AnalysisManager, HistoryManager,', 'KnowledgeBaseStore, ReportGenerator,', 'SourceCodeExporter, DocumentationGenerator'], C.grey);
    b += box(320, 130, 280, 70, ['3D layer (A-Frame 1.8.0)', 'soc-scene, canvas-panel, threat-gauge,', 'threat-markers, nlp-pipeline,', 'phone-sms, soc-controller, SceneState'], C.grey);
    b += box(620, 130, 280, 70, ['Persistence (browser only)', 'localStorage: theme, history (max 500),', 'edited knowledge base, last input', 'No server, no database, no cloud API'], C.amberBg, C.amber);
    b += box(20, 230, 280, 96, ['NLP layer (core/)', 'NLPEngine: 8 stages', 'EntityExtractor, Stemmer,', 'NgramAnalyzer'], C.greenBg, C.green);
    b += box(320, 230, 280, 96, ['Reasoning layer (core/)', 'InferenceEngine (forward chaining,', 'conflict resolution), FraudScorer (CF),', 'XAIEngine (explanations, 15 Q&A)'], C.greenBg, C.green);
    b += box(620, 230, 280, 96, ['Knowledge and data (data/)', 'lexicon.json, kb.json (IF-THEN rules),', 'sample-messages.json, test-cases.json,', 'bundle.js (source bundle for file://)'], C.grey);
    b += arrow(160, 106, 160, 130) + arrow(460, 106, 460, 130) + arrow(760, 106, 760, 130) + arrow(160, 200, 160, 230) + arrow(460, 200, 460, 230) + arrow(300, 278, 320, 278) + arrow(600, 278, 620, 278);
    return svg(920, 350, 'System architecture', b);
  }

  function pipeline(stages) {
    const names = (stages && stages.length ? stages : ['Text normalisation', 'Tokenisation', 'Stop-word filtering', 'Stemming and morphology', 'Named entity recognition', 'N-gram feature extraction', 'Fuzzy urgency and coercion', 'Similarity and classification features']);
    let b = heading('NLP pipeline (NLPEngine.analyze)');
    b += box(20, 50, 130, 44, ['Raw SMS', '+ sender'], C.amberBg, C.amber);
    names.forEach((n, i) => {
      const col = i % 4, row = Math.floor(i / 4), x = 190 + col * 190, y = 50 + row * 90;
      b += box(x, y, 170, 52, [(i + 1) + '. ' + n.replace(/ and /, ' / ')], C.blueBg, C.blue);
      if (col < 3) b += arrow(x + 170, y + 26, x + 190, y + 26); else if (row === 0) b += '<path d="M' + (x + 85) + ',' + (y + 52) + ' L' + (x + 85) + ',' + (y + 70) + ' L' + 275 + ',' + (y + 70) + ' L' + 275 + ',' + (y + 90) + '" fill="none" stroke="' + C.line + '" stroke-width="1.6" marker-end="url(#ar)"/>';
    });
    b += arrow(150, 72, 190, 76);
    b += box(190, 220, 750, 50, ['Fact set (struct.*, lex.*, ent.*, fuzzy.*, sim.*, sender.*)', 'handed to the InferenceEngine as working memory'], C.greenBg, C.green);
    b += arrow(560, 192, 560, 220);
    return svg(960, 290, 'NLP pipeline', b);
  }

  function inference(thr) {
    const t = thr || { suspicious: 35, highRisk: 65 };
    let b = heading('Inference and scoring flow');
    b += box(20, 50, 190, 56, ['Working memory', 'facts from NLP stage'], C.grey);
    b += box(250, 50, 200, 56, ['Match enabled rules', 'conditions: all / any / not'], C.blueBg, C.blue);
    b += box(490, 50, 220, 56, ['Conflict resolution', 'refraction, priority, specificity,', '|CF|, rule id'], C.amberBg, C.amber);
    b += box(750, 50, 190, 56, ['Fire selected rule', 'derive: assert signal', 'score: record CF'], C.blueBg, C.blue);
    b += arrow(210, 78, 250, 78) + arrow(450, 78, 490, 78) + arrow(710, 78, 750, 78);
    b += '<path d="M845,106 L845,140 L120,140 L120,106" fill="none" stroke="' + C.line + '" stroke-width="1.6" marker-end="url(#ar)"/><text x="400" y="134" fill="' + C.line + '" font-size="11">new facts: repeat until no rule is eligible</text>';
    b += box(20, 180, 220, 70, ['Group resolution', 'strongest rule per evidence group', 'counts (no double counting)'], C.amberBg, C.amber);
    b += box(280, 180, 220, 70, ['MYCIN combination', 'a + b(1 - a) per sign;', 'mixed: (P - N) / (1 - min(P, N))'], C.blueBg, C.blue);
    b += box(540, 180, 190, 70, ['Critical-rule discount', 'genuine evidence x 0.4 if a', 'credential or USSD rule fired'], C.amberBg, C.amber);
    b += box(770, 180, 170, 70, ['Score', 'min(99, round(100 x CF))'], C.grey);
    b += arrow(240, 215, 280, 215) + arrow(500, 215, 540, 215) + arrow(730, 215, 770, 215);
    b += box(20, 290, 270, 50, ['Score < ' + t.suspicious, 'Legitimate'], C.greenBg, C.green);
    b += box(325, 290, 270, 50, [t.suspicious + ' <= score < ' + t.highRisk, 'Suspicious'], C.amberBg, C.amber);
    b += box(630, 290, 310, 50, ['Score >= ' + t.highRisk, 'High Risk'], C.redBg, C.red);
    b += arrow(855, 250, 855, 270) + '<line x1="155" y1="270" x2="785" y2="270" stroke="' + C.line + '" stroke-width="1.6"/>' + arrow(155, 270, 155, 290) + arrow(460, 270, 460, 290) + arrow(785, 270, 785, 290);
    return svg(960, 360, 'Inference and scoring flow', b);
  }

  function dataflow() {
    const cols = [['User', 70], ['Analysis page', 230], ['AnalysisManager', 410], ['NLPEngine', 590], ['InferenceEngine', 740], ['XAIEngine', 880]];
    let b = heading('Sequence of one analysis');
    cols.forEach(c => { b += box(c[1] - 55, 44, 110, 34, [c[0]], C.blueBg, C.blue) + '<line x1="' + c[1] + '" y1="78" x2="' + c[1] + '" y2="330" stroke="' + C.line + '" stroke-dasharray="4 4"/>'; });
    const m = [[0, 1, 110, 'paste SMS + sender'], [1, 2, 140, 'analyze(text, options)'], [2, 3, 170, 'analyze(): 8 stages'], [3, 2, 200, 'facts + entities'], [2, 4, 230, 'run(facts)'], [4, 2, 255, 'fired rules + score'], [2, 5, 280, 'explain(nlp, inference)'], [5, 2, 305, 'class, why, 15 Q&A'], [2, 1, 328, 'record -> report, history, 3D']];
    m.forEach(x => { b += arrow(cols[x[0]][1], x[2], cols[x[1]][1], x[2], x[3]); });
    return svg(960, 350, 'Sequence of one analysis', b);
  }

  function threeD() {
    let b = heading('3D Security Operations Centre data binding');
    b += box(20, 50, 200, 60, ['Analysis record', 'from AnalysisManager'], C.greenBg, C.green);
    b += box(270, 50, 200, 60, ['SceneState.fromRecord', 'pure mapper (Node-testable)'], C.blueBg, C.blue);
    b += box(520, 50, 200, 60, ['SMSFD3D.setRecord', 'emits soc-state event'], C.blueBg, C.blue);
    b += arrow(220, 80, 270, 80) + arrow(470, 80, 520, 80);
    const t = ['canvas-panel: analysis, XAI, rules', 'threat-gauge: score and confidence', 'threat-markers: entities and phrases', 'nlp-pipeline: 8 animated stages', 'phone-sms: message with highlights', 'alarm light and floor ring: risk colour'];
    t.forEach((s, i) => { const x = 20 + (i % 3) * 300, y = 170 + Math.floor(i / 3) * 70; b += box(x, y, 280, 46, [s], C.grey) + arrow(620, 110, x + 140, y); });
    return svg(940, 300, '3D data binding', b);
  }

  NS.DocDiagrams = { architecture, pipeline, inference, dataflow, threeD };
  if (typeof module !== 'undefined' && module.exports) module.exports = NS.DocDiagrams;
})(typeof window !== 'undefined' ? window : globalThis);
