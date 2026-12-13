/**
 * DocumentationGenerator.js - the "Project Builder". Builds every project document from the real
 * source files, knowledge base, lexicon, data sets and test results supplied in ctx.
 * ctx = { S, sources: {path: text}, lexicon, kb, samples, cases, testResults, date }
 * It never invents measurements: when test results are missing it says so.
 */
(function (g) {
  'use strict';
  const NS = (g.SMSFD = g.SMSFD || {});
  const C = () => NS.DocContent, D = () => NS.DocDiagrams, T = (r, h) => C().T(r, h);
  const lines = t => t ? t.split('\n').length : 0;
  const dist = list => { const c = {}; list.forEach(x => { c[x.expected] = (c[x.expected] || 0) + 1; }); return Object.keys(c).map(k => c[k] + ' ' + C().cls(k)).join(', '); };

  const MODULE_NOTES = {
    'core/NLPEngine.js': 'Runs the 8-stage pipeline and returns tokens, entities, lexicon hits, fuzzy scores, similarity, anomalies, highlights and the fact set. Class NLPEngine(lexicon); analyze(text, {sender, category}).',
    'core/EntityExtractor.js': 'Regex extraction and analysis of USSD codes, URLs, phone numbers, M-Pesa transaction codes, Paybill/Till numbers, amounts, dates and times; sender analysis; Levenshtein and leet helpers.',
    'core/Stemmer.js': 'Porter stemmer for English and rule-based Kiswahili verb-root analysis.',
    'core/NgramAnalyzer.js': 'Bigram/trigram generation, n-gram phrase index, phrase matching and noisy-OR combination.',
    'core/InferenceEngine.js': 'Forward-chaining production system with refraction, priority, specificity, |CF| and id conflict resolution; condition evaluator, rule validator, testRule.',
    'core/FraudScorer.js': 'Group-level conflict resolution, MYCIN certainty-factor combination, critical-rule discount, score cap and thresholds.',
    'core/XAIEngine.js': 'Builds summary, reasons, influence table, recommendations, confidence, inconclusive flag and the 15 security analysis answers.',
    'modules/AnalysisManager.js': 'Orchestrates NLP, inference and explanation into one analysis record; knowledge-base signature; history projection.',
    'modules/HistoryManager.js': 'localStorage history (max 500 compact records), query and statistics.',
    'modules/KnowledgeBaseStore.js': 'Loads, saves, validates and edits the knowledge base in browser storage.',
    'modules/ReportGenerator.js': 'Per-message report export to HTML, Markdown and JSON with escaping.',
    'modules/SourceCodeExporter.js': 'CRC-32, ZIP writer/reader (STORE method) and source bundle generation.',
    'modules/DocumentationGenerator.js': 'Builds all project documents from the real sources and results.',
    'modules/DocContent.js': 'Text of the 24-section technical report, computed from the facts object.',
    'modules/DocDiagrams.js': 'SVG diagrams of architecture, pipeline, inference flow, sequence and 3D binding.',
    'aframe/components/scene-state.js': 'Pure mapping from an analysis record to 3D scene state (colours, gauges, markers, text).',
    'aframe/components/painters.js': 'Canvas painters and themes for all 3D text panels.',
    'aframe/components/canvas-panel.js': 'A-Frame component that draws a painter onto a texture and handles clicks.',
    'aframe/components/threat-gauge.js': 'Animated gauge for score or confidence.',
    'aframe/components/threat-markers.js': 'Orbiting markers for entities and phrases.',
    'aframe/components/nlp-pipeline.js': 'Eight animated pipeline nodes driven by stage results.',
    'aframe/components/phone-sms.js': 'Interactive 3D phone showing the message and findings.',
    'aframe/components/soc-controller.js': 'Scene controller: setRecord, setTheme, goTo (viewpoints), alarm pulse.',
    'aframe/scenes/soc-scene.js': 'Builds the SOC entity tree.',
    'assets/js/app.js': 'Shared UI: header/footer, theme, modal, toast, downloads, data and manager access.',
    'assets/js/charts.js': 'SVG donut, bar and line charts.',
    'assets/js/report-view.js': 'Tabbed analysis report view.',
    'tests/TestSuite.js': 'Automated tests shared by Node and the browser.',
    'tests/run-node.js': 'Node test runner.',
    'tools/build-bundle.js': 'Generates data/bundle.js from the project files.'
  };

  function facts(ctx) {
    const S = ctx.S, kb = ctx.kb, srcs = ctx.sources || {};
    const area = p => /^(core)\//.test(p) ? 'core (NLP and reasoning)' : /^modules\//.test(p) ? 'modules' : /^aframe\//.test(p) ? 'aframe (3D)' : /^assets\/js\//.test(p) ? 'assets/js (UI)' : /^assets\/css\//.test(p) ? 'assets/css' : /^tests\//.test(p) ? 'tests' : /^tools\//.test(p) ? 'tools' : /^data\//.test(p) ? 'data (JSON)' : /^[^/]+\.html$/.test(p) ? 'HTML pages' : /^documentation\//.test(p) ? 'documentation' : 'other';
    const am = {}; Object.keys(srcs).forEach(p => { const a = area(p); am[a] = am[a] || { area: a, files: 0, lines: 0 }; am[a].files++; am[a].lines += lines(srcs[p]); });
    const rules = kb.rules.map(r => ({ id: r.id, name: r.name, type: r.action.type, group: r.group, cf: r.cf, priority: r.priority, specificity: S.Inference.countAtoms(r.conditions), category: r.category }));
    const sc = rules.filter(r => r.type === 'score'), byCategory = {}; rules.forEach(r => { byCategory[r.category] = (byCategory[r.category] || 0) + 1; });
    const nlp = new S.NLPEngine(ctx.lexicon), mgr = new S.AnalysisManager({ lexicon: ctx.lexicon, kb });
    const ok = list => list.filter(s => mgr.analyze(s.text, { sender: s.sender }).classification === s.expected).length;
    const sOk = ok(ctx.samples), cOk = ok(ctx.cases);
    const terms = Object.keys(ctx.lexicon.categories).reduce((n, k) => n + ctx.lexicon.categories[k].length, 0);
    return {
      date: ctx.date || new Date().toISOString().slice(0, 10), aframe: '1.8.0',
      areas: Object.keys(am).sort().map(k => am[k]),
      kb: { total: rules.length, score: sc.length, derive: rules.length - sc.length, byCategory, compound: rules.filter(r => r.specificity >= 2).length, pos: sc.filter(r => r.cf > 0).length, neg: sc.filter(r => r.cf < 0).length, thresholds: Object.assign({ suspicious: 35, highRisk: 65 }, kb.meta && kb.meta.thresholds), rules },
      lex: { cats: Object.keys(ctx.lexicon.categories).length, terms }, patternCount: (ctx.lexicon.patterns || []).length,
      stages: nlp.analyze('hello').stages,
      samples: { n: ctx.samples.length, dist: dist(ctx.samples) }, cases: { n: ctx.cases.length, dist: dist(ctx.cases) },
      samplesMatch: 'At generation time ' + sOk + ' of ' + ctx.samples.length + ' sample messages and ' + cOk + ' of ' + ctx.cases.length + ' independent cases matched the expected class under the knowledge base in use.',
      hist: { s1: '25 of 26', c1: '25 of 28' }, tests: ctx.testResults || null, coverage: srcs['tests/coverage-summary.txt'] || null
    };
  }

  function mdToHtml(md, svgs) {
    const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const inline = s => esc(s).replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>').replace(/\*([^*\s][^*]*)\*/g, '<em>$1</em>').replace(/\\\|/g, '|');
    const out = [], L = md.split('\n'); let i = 0;
    const cells = r => r.trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map(c => c.trim());
    while (i < L.length) {
      const l = L[i];
      if (/^```/.test(l)) { const b = []; i++; while (i < L.length && !/^```/.test(L[i])) b.push(L[i++]); i++; out.push('<pre>' + esc(b.join('\n')) + '</pre>'); continue; }
      let m;
      if ((m = /^(#{1,4}) (.*)$/.exec(l))) { out.push('<h' + m[1].length + '>' + inline(m[2]) + '</h' + m[1].length + '>'); i++; continue; }
      if ((m = /^!\[(.*)\]\((.*)\)$/.exec(l.trim()))) { const key = m[2].replace(/^.*\//, ''); out.push('<figure>' + (svgs && svgs[key] ? svgs[key].replace(/^<\?xml[^>]*>\s*/, '') : '') + '<figcaption>' + esc(m[1]) + '</figcaption></figure>'); i++; continue; }
      if (/^\|/.test(l) && /^\|[\s:|-]+\|$/.test(L[i + 1] || '')) {
        const head = cells(l); i += 2; const rows = []; while (i < L.length && /^\|/.test(L[i])) rows.push(cells(L[i++]));
        out.push('<table><thead><tr>' + head.map(c => '<th>' + inline(c) + '</th>').join('') + '</tr></thead><tbody>' + rows.map(r => '<tr>' + r.map(c => '<td>' + inline(c) + '</td>').join('') + '</tr>').join('') + '</tbody></table>'); continue;
      }
      if (/^\s*([-*]|\d+\.) /.test(l)) {
        const ord = /^\s*\d+\./.test(l), items = []; while (i < L.length && /^\s*([-*]|\d+\.) /.test(L[i])) items.push(inline(L[i++].replace(/^\s*([-*]|\d+\.) /, '')));
        out.push('<' + (ord ? 'ol' : 'ul') + '>' + items.map(x => '<li>' + x + '</li>').join('') + '</' + (ord ? 'ol' : 'ul') + '>'); continue;
      }
      if (!l.trim()) { i++; continue; }
      const p = []; while (i < L.length && L[i].trim() && !/^(#{1,4} |```|\|[\s\S]*\||!\[|\s*([-*]|\d+\.) )/.test(L[i])) p.push(L[i++]);
      if (!p.length) { p.push(L[i++]); }
      out.push('<p>' + p.map((x, k) => inline(x.replace(/\s+$/, '')) + (/ {2}$/.test(x) && k < p.length - 1 ? '<br>' : '')).join(' ') + '</p>');
    }
    return out.join('\n');
  }
  const CSS = ':root{color-scheme:light}body{font:15px/1.6 "Segoe UI",Arial,sans-serif;color:#14202e;background:#fff;max-width:900px;margin:0 auto;padding:24px}h1,h2,h3{color:#0b2a5b}h2{border-bottom:1px solid #cbd5e3;padding-bottom:4px;margin-top:2em;break-after:avoid}table{border-collapse:collapse;width:100%;margin:12px 0;font-size:13px}th,td{border:1px solid #cbd5e3;padding:5px 8px;text-align:left;vertical-align:top}th{background:#eef2f8}code{background:#eef2f8;padding:1px 4px;border-radius:3px;font-size:.9em}pre{background:#eef2f8;padding:10px;overflow:auto;border-radius:6px;font-size:12px}figure{margin:16px 0;text-align:center}figure svg{max-width:100%;height:auto;border:1px solid #cbd5e3}figcaption{font-size:12px;color:#4a5b73}@media print{body{max-width:none;padding:0}h2{break-before:auto}tr,figure{break-inside:avoid}}';
  function toHtmlDoc(title, md, svgs) { return '<!doctype html>\n<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>' + title.replace(/</g, '&lt;') + '</title><style>' + CSS + '</style></head><body>\n' + mdToHtml(md, svgs) + '\n</body></html>\n'; }

  const csvCell = v => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
  function casesCsv(ctx) {
    const rows = [['id', 'source', 'sender', 'expected_class', 'category_or_note', 'message_text']];
    ctx.samples.forEach(s => rows.push([s.id, 'sample-library', s.sender, s.expected, s.category, s.text]));
    ctx.cases.forEach(s => rows.push([s.id, 'independent-cases', s.sender, s.expected, s.note || '', s.text]));
    return rows.map(r => r.map(csvCell).join(',')).join('\n') + '\n';
  }

  function simple(f, ctx) {
    const kb = f.kb, today = f.date, tr = f.tests;
    const files = {};
    files.readme = `# M-Pesa and SMS Mobile Money Social-Engineering Phishing Detector

COM 316 Assignment 2, Group B (NLP), Case Study B2. A browser-only expert system that analyses an SMS for mobile-money fraud using a client-side NLP pipeline, a forward-chaining rule engine with Certainty Factors, explanations, and an A-Frame 3D Security Operations Centre.

**Group members**

| Name | Registration No. |
|---|---|
| Laban Murimi | P101/4238G/24 |
| Stanley Makanga | P101/4437G/23 |
| Clement Mwangi | P101/4789G/24 |
| Cornelius Musyoka | P101/4766G/24 |

## Quick start

1. Unzip the project.
2. Open \`index.html\` in a current Chrome, Edge or Firefox. It works directly from the file system (no server needed) because the data are bundled in \`data/bundle.js\`.
3. Open **Analysis** and choose a sample message, or paste your own. Do not paste real PINs or codes.

## What it does

- Eight-stage NLP pipeline: normalisation, tokenisation, stop-words, stemming (English and Kiswahili), named entities, n-grams, fuzzy urgency and coercion, TF-IDF similarity.
- ${kb.total} IF-THEN rules (${kb.score} scoring, ${kb.derive} derivation) in \`data/kb.json\`, executed by \`core/InferenceEngine.js\` with explicit conflict resolution.
- Three classes: Legitimate, Suspicious, High Risk, with a Fraud Certainty Score (0 to 99) and a confidence value.
- Explanations, including the fifteen security analysis questions, for every result.
- 3D Security Operations Centre, history, dashboard, rule explorer and editor, test page, documentation generator.

## Pages

| Page | Purpose |
|---|---|
| index.html | Landing page |
| analysis.html | Analyse an SMS, view and export the report |
| dashboard.html | Statistics from saved history |
| history.html | Saved analyses (this browser only) |
| soc.html | 3D Security Operations Centre |
| knowledge-base.html | Inspect, test and edit rules |
| tests.html | Run the automated tests in the browser |
| documentation.html | Project Builder: generate and download all documentation |

## Tests

\`node tests/run-node.js\` runs ${tr ? tr.totals.tests : 'the'} automated tests in Node, or open \`tests.html\`. ${tr ? 'Result when this file was generated: ' + tr.totals.passed + ' passed, ' + tr.totals.failed + ' failed.' : ''}

## Important limitations

- The sample and test messages are **fictional** and written by the developer; results on them do not measure real-world accuracy.
- Sender IDs can be spoofed and the system sees only the text. "Legitimate" means "insufficient evidence of fraud", not "safe".
- History and rule edits are stored in this browser's localStorage only (unencrypted, per browser, lost when site data is cleared).
- The knowledge-base administrator switch is not authentication.
- No external NLP or cloud service is used. The system never opens links, contacts numbers or starts transactions.

See \`documentation/\` for the full technical report and other documents (generated ${today}).
`;

    files.install = `# Installation and Run Guide

## Requirements
- A current desktop or mobile browser (Chrome, Edge, Firefox, Safari) with JavaScript enabled. WebGL is needed only for the 3D page.
- Node.js 18 or later is **optional**, needed only to run \`tests/run-node.js\` or to rebuild the data bundle.

## Run without a server
1. Extract the ZIP, keeping the folder structure.
2. Double-click \`index.html\`.

All JSON data are loaded from \`data/bundle.js\` (a script file), so no \`fetch\` call is blocked by the browser's file:// rules.

## Run with a local server (optional)
\`\`\`
cd project-folder
python3 -m http.server 8080
\`\`\`
Then open http://localhost:8080/.

## Rebuild the data bundle
If you edit any file in \`data/\` or any source file and want the Project Builder to see the change:
\`\`\`
node tools/build-bundle.js
\`\`\`

## Run the tests
\`\`\`
node tests/run-node.js          # prints each test
node tests/run-node.js --json   # also writes tests/results.json
\`\`\`

## Troubleshooting
| Symptom | Cause and fix |
|---|---|
| Red banner "Data bundle not found" | data/bundle.js is missing. Run \`node tools/build-bundle.js\`. |
| 3D page shows "3D view unavailable" | The browser cannot create a WebGL context. Enable hardware acceleration or use another browser. The Analysis page still works. |
| History is empty after reopening | Browser storage was cleared or a private window was used. |
| Edited rules disappeared | Site data was cleared. Export kb.json from the explorer to keep a copy. |
`;

    files.manual = `# User Manual

## 1. Analyse a message
1. Open **Analysis**.
2. Choose a fictional sample from the list, or paste an SMS. Optionally enter the sender ID or number (official notices come from the sender ID "MPESA"; a personal number sending an M-Pesa message is a warning sign).
3. Press **Analyse Message**.

Never paste a real PIN or one-time code.

## 2. Read the result
- **Classification**: Legitimate, Suspicious or High Risk, with a colour and a text label.
- **Fraud Certainty Score**: 0 to 99. ${kb.thresholds.suspicious} or more is Suspicious; ${kb.thresholds.highRisk} or more is High Risk.
- **Confidence**: how much the evidence supports the conclusion. An **inconclusive** notice means the evidence is weak or contradictory; treat the result with extra care.
- Tabs: **Summary** (why and what to do), **Entities and phrases** (highlighted message), **Linguistic analysis** (pipeline stages), **Rules and reasoning** (fired rules, suppressed rules, trace), **Security analysis questions** (the 15 questions).

## 3. Export
Use the buttons above the report to download HTML, Markdown or JSON, or print to PDF.

## 4. History and dashboard
Analyses are saved in this browser if the box is ticked. **History** lists, filters and deletes them; **Dashboard** shows totals and charts. Nothing is sent anywhere.

## 5. 3D Operations Centre
Open **3D SOC**, choose a sample or paste a message, press **Analyse in 3D**. Drag to look around, W A S D to walk, click the phone, rules and explanation panels to change their page, or use the viewpoint buttons. The text summary beside the scene describes what it shows.

## 6. Knowledge-base explorer
Browse and search rules, view the IF-THEN form, and test a rule against a message. Switching on **Administrator mode** (not a security feature) allows adding, editing, disabling and deleting rules; changes affect every later analysis in this browser. Use **Download kb.json** to keep a copy and **Reset to default** to undo all edits.

## 7. Tests and documentation
**Tests** runs the automated suite and shows pass/fail. **Documentation** generates the technical report and other documents and a ZIP of the project.

## 8. Safety reminders
The system cannot confirm a sender. If a message worries you, do not reply, call, click or dial anything in it; use official channels and the customer-care contact printed on your SIM pack or in the official app.
`;

    files.data = `# Data Structures

## Analysis record (AnalysisManager.analyze)
| Field | Meaning |
|---|---|
| id | SMS-YYYYMMDD-XXXX |
| timestamp | ISO time of analysis |
| source | user, sample or import |
| kbSig / kbVersion | Hash of enabled rules and the knowledge-base version used |
| input | {text, sender, category, truncated} |
| classification, classLabel, score, risk | Result |
| confidence | {value, label, factors, formula} |
| nlp | Pipeline output (below) |
| inference | {fired, scoringFired, deriveFired, trace, conflicts, derived, workingMemory, scoring, stats} |
| xai | {classification, score, confidence, inconclusive, summary, techniques, why, recommendations, influence, entities, qa[15], signals} |

## NLP output (nlp)
tokens (raw, norm, stem, type, stop, start, end), counts, contentWords, entities ({list, summary, counts}), sender, lexicon hits and scores, suspiciousPhrases, neutralised, context, ngrams (bigrams, trigrams, hits, score), fuzzy (urgency, coercion, threat, confidential, pressure, labels, memberships), similarity (fraud, legit, margin, top, prototypes), language, structure, anomalies, highlights, facts, stages.

## Fact names used by rules
${Object.keys(new ctx.S.NLPEngine(ctx.lexicon).analyze('hello').facts).map(k => '\`' + k + '\`').join(', ')}

Derived signals have the prefix \`signal.\` and are asserted by derivation rules.

## Rule object
\`\`\`json
${JSON.stringify(kb.rules.length ? ctx.kb.rules.find(r => r.action.type === 'score') : {}, null, 2)}
\`\`\`
Condition grammar: \`{all:[...]}\`, \`{any:[...]}\`, \`{not:{...}}\`, or an atom \`{fact, op, value}\` where op is one of ${Object.keys(ctx.S.Inference.OPS).map(o => '\`' + o + '\`').join(', ')}.

## Stored data (localStorage)
| Key | Content |
|---|---|
| smsfd.theme | "dark" or "light" |
| smsfd.history.v1 | Array (maximum 500) of compact analysis records |
| smsfd.kb.v1 | Edited knowledge base (absent when the default is used) |
| smsfd.last | Last analysed text and sender, used by the 3D page |

## Source files in this project
${T(Object.keys(ctx.sources).sort().map(p => [p, lines(ctx.sources[p])]), ['File', 'Lines'])}`;

    files.dev = `# Developer Guide and Module Documentation

## Conventions
- No build step. Every file under core/, modules/ and aframe/ is a self-contained script that registers itself on \`window.SMSFD\` (or exports in Node).
- Script load order on pages: data/bundle.js, EntityExtractor, Stemmer, NgramAnalyzer, FraudScorer, NLPEngine, InferenceEngine, XAIEngine, then modules, then app.js and the page script.
- Output is built with DOM APIs (\`textContent\`); never concatenate message text into HTML.
- Never log message text.

## Modules
${T(Object.keys(ctx.sources).sort().filter(p => MODULE_NOTES[p]).map(p => [p, lines(ctx.sources[p]), MODULE_NOTES[p]]), ['File', 'Lines', 'Responsibility'])}
## Extending the system
- **Add a lexicon term:** edit \`data/lexicon.json\` (category array entry \`[term, weight, "en"|"sw"]\`), then run \`node tools/build-bundle.js\`.
- **Add a rule:** use the explorer in Administrator mode, or add it to \`data/kb.json\` following the schema in DATA_STRUCTURES.md; keep CF within the design principles (suspicious class 0.60 or less, high risk 0.75 or more, weak evidence 0.40) and run the tests.
- **Add a test:** append to \`tests/TestSuite.js\` using \`group(name, [[title, fn]])\`; a test passes if \`fn\` returns without throwing.
- **Add a 3D element:** create the entity in \`aframe/scenes/soc-scene.js\` and, if it shows analysis data, listen for the \`soc-state\` event.

## Flow charts and diagrams
See diagrams/architecture.svg, pipeline.svg, inference.svg, dataflow.svg and threed.svg.
`;

    files.kbdoc = `# Knowledge Base Rule Documentation

${kb.total} rules (${kb.score} scoring, ${kb.derive} derivation). Thresholds: Suspicious at ${kb.thresholds.suspicious}, High Risk at ${kb.thresholds.highRisk}. CF below zero is evidence of a genuine message.

${kb.rules.length ? '' : ''}${ctx.kb.rules.map(r => {
      const IE = ctx.S.Inference;
      return '### ' + r.id + ' ' + r.name + '\n\n- **Category / group:** ' + r.category + ' / ' + r.group + '\n- **Type:** ' + (r.action.type === 'score' ? 'scoring' : 'derivation') + (r.critical ? ' (critical)' : '') + '\n- **Priority / specificity:** ' + r.priority + ' / ' + IE.countAtoms(r.conditions) + '\n- **CF:** ' + (r.action.type === 'score' ? r.cf : 'not applicable') + (r.enabled === false ? ' (disabled)' : '') + '\n- **Description:** ' + r.description + '\n- **Explanation shown to users:** ' + r.explanation + '\n\n```\nIF   ' + IE.toText(r.conditions) + '\nTHEN ' + (r.action.type === 'derive' ? 'ASSERT ' + JSON.stringify(r.action.assert) : 'CLASSIFY ' + r.action.classification + ', CF ' + r.cf) + '\n```\n';
    }).join('\n')}`;

    files.testplan = `# Test Plan and Test Cases

## Scope and approach
Automated tests (\`tests/TestSuite.js\`) check each module against the specification's testing list: tokenisation, stop-words, stemming and normalisation, entity recognition, n-grams, urgency scoring, knowledge-base rule execution, conflict resolution, certainty calculation, classification, explainability, 3D integration and exports. They run in Node (\`node tests/run-node.js\`) and in the browser (tests.html). Visual and interaction aspects (themes, layout at phone width, 3D rendering) were checked manually in a headless browser and cannot be proven by the Node tests.

## Latest automated results
${tr ? T(tr.groups.map(gr => [gr.name, gr.tests.length, gr.tests.filter(t => t.pass).length, gr.tests.filter(t => !t.pass).length]), ['Group', 'Tests', 'Passed', 'Failed']) + '\n**Total: ' + tr.totals.passed + ' of ' + tr.totals.tests + ' passed.**\n\n' + tr.groups.map(gr => '### ' + gr.name + '\n\n' + T(gr.tests.map(t => [t.pass ? 'PASS' : 'FAIL', t.name, t.detail || '']), ['Result', 'Test case', 'Detail'])).join('\n') : 'The suite was not run when this document was generated.'}

## Classification data sets
- Sample library: ${f.samples.n} messages (${f.samples.dist}).
- Independent cases: ${f.cases.n} messages (${f.cases.dist}).
- ${f.samplesMatch}
- Both sets are developer-authored. The first-run results before tuning were ${f.hist.s1} (samples) and ${f.hist.c1} (independent cases); the present results come after fixing the causes of those failures, so they are optimistic and not an estimate of real-world accuracy.

The messages are available as test-cases.csv and test-cases.json in this folder.

## Coverage
${f.coverage ? 'Measured with the c8 coverage tool while the Node runner executed the suite (file tests/coverage-summary.txt):\n\n```\n' + f.coverage.trim() + '\n```\n\nCoverage here means lines and branches executed by the tests; it does not mean the behaviour is verified for every input.' : 'No coverage measurement was supplied with this build, so no coverage figure is stated.'}

## Known gaps
No tests on real messages; no tests of adversarial evasion; 3D rendering is not asserted automatically; localStorage behaviour in private windows is only partly tested.
`;

    files.viva = `# Viva Preparation: Questions and Answers

These answers describe this implementation. Use them to rehearse, then explain in your own words.

**1. Why a rule-based expert system rather than machine learning?** The task needs explanations a person can check, and there is no large labelled corpus of Kenyan mobile-money SMS available to this project. Compound IF-THEN rules express behaviours such as "asks for a PIN from a non-official sender under time pressure", and every result can be traced to rules. The limitation is that it detects only what its author anticipated.

**2. List the eight NLP stages.** ${f.stages.map(s => s.name).join('; ')}.

**3. Why are entities replaced by placeholders before tokenising?** So that numbers and URLs do not create thousands of unique tokens and so phrases such as "send <amount> to <phone>" can be matched; offsets are kept to highlight the original text.

**4. How does stemming work here?** English uses the Porter (1980) algorithm. Kiswahili uses a rule-based analyser that removes subject/tense prefixes and verb endings and checks the root against a verb list (ninatuma gives tuma). Phrase matching is done in stem space.

**5. How do you handle negation?** A negation word within three tokens in the same sentence neutralises a hit unless an exception word intervenes; neutralised hits are listed but not scored. "Safaricom will never ask for your PIN" is therefore not a PIN request.

**6. What is the conflict-resolution strategy?** Refraction, then priority, then specificity, then absolute CF, then rule id. Conflicts and their resolution are recorded and shown in the explanation.

**7. What is forward chaining in this system?** Starting from facts produced by the NLP layer, the engine repeatedly selects an eligible rule and fires it. Derivation rules assert signals that later rules use, until no rule is eligible.

**8. Explain the certainty-factor calculation.** Per group the strongest rule counts; positive group winners combine as a + b(1 - a); negative evidence is combined the same way; critical rules discount negative evidence by 60 percent; mixed evidence is (P - N) / (1 - min(P, N)); score = min(99, round(100 x CF)).

**9. Why is the score capped at 99?** A rule-based system is never completely certain, and a displayed 100 percent would overclaim. The cap was added after a test message produced 100.

**10. Why group rules?** Overlapping rules describe the same behaviour; adding them would count the same evidence twice and inflate the score.

**11. Why are weak rules capped at CF 0.40?** Two weak signals combine to 0.64, below the High Risk threshold of 65, so weak evidence alone cannot produce a High Risk result. A test message that scored 75 from two weak rules motivated this.

**12. How are urgency and coercion measured?** Noisy-OR over weighted lexicon hits gives a value in [0, 1], fuzzified into low, medium and high memberships (trapezoids at the ends, a triangle in the middle). Pressure = clamp(0.5u + 0.5c + 0.5 min(u, c)).

**13. How does similarity work?** TF-IDF cosine similarity against ${f.patternCount} fraud and genuine prototype messages written for the project. It is a weak signal by design.

**14. What does the confidence value mean and how does it differ from the score?** The score is the strength of fraud evidence; confidence is how well supported the conclusion is (distance from the class boundary, number of corroborating groups, available context). An inconclusive flag is raised for weak or contradictory evidence.

**15. How do you explain a decision to a user?** The report shows the summary, reasons citing rules, the highlighted entities and phrases, the influence table, the fired and suppressed rules and the 15 answers, each marked as supported by evidence.

**16. What are the main limitations?** Spoofable senders, a developer-written lexicon, small developer-authored test sets, no real-world accuracy measurement, and unencrypted browser-local storage.

**17. Is the evaluation reliable?** Only as a consistency check. The sets were written by the developer and were used while tuning (first run ${f.hist.s1} and ${f.hist.c1} before fixes), so the all-pass result must not be read as accuracy.

**18. How do you protect against malicious input?** Text is inserted with textContent or escaped; reports escape the message; no link is opened or fetched; no network calls are made by the engines; very long inputs are bounded and tested for time.

**19. How is the 3D scene connected to the analysis?** SceneState.fromRecord maps the real record to colours, gauge angles, markers and text; SMSFD3D.setRecord updates every element through a soc-state event. Nothing is scripted independently of the analysis.

**20. Why is the administrator mode not secure?** The app runs entirely in the browser with no server, so any user of the browser can enable it. The page states this.

**21. What would you do next?** Collect a larger, consented, independently labelled corpus; report precision and recall; expand the lexicon from reported scams; and consider a classifier that supplies one bounded piece of evidence to the rule engine.

**22. How would you add a new scam type?** Add vocabulary to the lexicon, add a derivation rule for the new behaviour if needed, add a scoring rule with a CF that respects the design principles, add sample and test messages, and run the tests.
`;
    return files;
  }

  function generate(ctx) {
    const f = facts(ctx), s = simple(f, ctx), rep = C().report(f);
    const svgs = { 'architecture.svg': D().architecture(), 'pipeline.svg': D().pipeline(f.stages.map(x => x.name)), 'inference.svg': D().inference(f.kb.thresholds), 'dataflow.svg': D().dataflow(), 'threed.svg': D().threeD() };
    const F = [];
    const add = (path, title, content, kind) => F.push({ path, title, content, kind: kind || 'md' });
    add('README.md', 'README', s.readme);
    add('documentation/TECHNICAL_REPORT.md', 'Technical report (24 sections)', rep.md);
    add('documentation/TECHNICAL_REPORT.html', 'Technical report (printable HTML)', toHtmlDoc('Technical Report - M-Pesa SMS Fraud Detector', rep.md, svgs), 'html');
    add('documentation/INSTALL_GUIDE.md', 'Installation guide', s.install);
    add('documentation/USER_MANUAL.md', 'User manual', s.manual);
    add('documentation/DEVELOPER_GUIDE.md', 'Developer guide and module documentation', s.dev);
    add('documentation/DATA_STRUCTURES.md', 'Data structures', s.data);
    add('documentation/KB_RULES.md', 'Knowledge base rule documentation', s.kbdoc);
    add('documentation/TEST_PLAN.md', 'Test plan and test cases', s.testplan);
    add('documentation/VIVA_QA.md', 'Viva questions and answers', s.viva);
    Object.keys(svgs).forEach(k => add('documentation/diagrams/' + k, 'Diagram: ' + k.replace('.svg', ''), svgs[k], 'svg'));
    add('documentation/test-cases.csv', 'Test cases (CSV)', casesCsv(ctx), 'csv');
    add('documentation/test-cases.json', 'Test cases (JSON)', JSON.stringify({ samples: ctx.samples, cases: ctx.cases }, null, 2), 'json');
    add('documentation/kb.json', 'Knowledge base (JSON)', JSON.stringify(ctx.kb, null, 2), 'json');
    if (ctx.testResults) add('documentation/test-results.json', 'Test results (JSON)', JSON.stringify(ctx.testResults, null, 2), 'json');
    return { files: F, facts: f, sections: rep.sections, reportMd: rep.md, svgs, toHtmlDoc };
  }

  /** ZIP entries for the complete project: sources + generated documentation (+ optional vendored bytes). */
  function projectEntries(ctx, gen, vendor) {
    const X = NS.SourceCodeExporter, E = [], seen = {};
    const put = (p, d) => { if (seen[p]) return; seen[p] = 1; E.push({ path: p, data: typeof d === 'string' ? X.toBytes(d) : d }); };
    gen.files.forEach(x => put(x.path, x.content));
    Object.keys(ctx.sources).sort().forEach(p => { if (p !== 'data/bundle.js') put(p, ctx.sources[p]); });
    put('data/bundle.js', X.makeBundle(ctx.sources));
    Object.keys(vendor || {}).forEach(p => put(p, vendor[p]));
    return E;
  }

  NS.DocumentationGenerator = { generate, facts, mdToHtml, toHtmlDoc, projectEntries, casesCsv, MODULE_NOTES };
  if (typeof module !== 'undefined' && module.exports) module.exports = NS.DocumentationGenerator;
})(typeof window !== 'undefined' ? window : globalThis);
