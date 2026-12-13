#!/usr/bin/env node
/* Generates README.md, documentation/* and tests/results.json from the real project files and test results.
 *   node tools/generate-docs.js          write the documents
 *   node tools/generate-docs.js --zip out.zip   also write a complete project ZIP (includes the vendored A-Frame) */
'use strict';
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
global.SMSFD = global.SMSFD || {};
['core/EntityExtractor', 'core/Stemmer', 'core/NgramAnalyzer', 'core/FraudScorer', 'core/NLPEngine', 'core/InferenceEngine', 'core/XAIEngine', 'modules/AnalysisManager', 'modules/HistoryManager', 'modules/KnowledgeBaseStore', 'modules/ReportGenerator', 'modules/SourceCodeExporter', 'modules/DocDiagrams', 'modules/DocContent', 'modules/DocumentationGenerator', 'aframe/components/scene-state', 'tests/TestSuite'].forEach(f => require(path.join(root, f + '.js')));
const S = SMSFD, rd = f => JSON.parse(fs.readFileSync(path.join(root, 'data', f), 'utf8'));
const sources = {};
(function walk(d) { for (const n of fs.readdirSync(d)) { const p = path.join(d, n), r = path.relative(root, p).split(path.sep).join('/'); if (fs.statSync(p).isDirectory()) { if (!/^(node_modules|\.git|outputs|coverage)$/.test(n)) walk(p); } else if (S.SourceCodeExporter.isSourcePath(r) && !/^documentation\//.test(r) && r !== 'README.md' && r !== 'tests/results.json') sources[r] = fs.readFileSync(p, 'utf8'); } })(root);
const ctx = { S, sources, lexicon: rd('lexicon.json'), kb: rd('kb.json'), samples: rd('sample-messages.json').messages, cases: rd('test-cases.json').cases, date: new Date().toISOString().slice(0, 10) };
ctx.testResults = S.TestSuite.run(ctx);
const gen = S.DocumentationGenerator.generate(ctx);
gen.files.forEach(f => { const out = path.join(root, f.path); fs.mkdirSync(path.dirname(out), { recursive: true }); fs.writeFileSync(out, f.content); });
fs.writeFileSync(path.join(root, 'tests', 'results.json'), JSON.stringify(ctx.testResults, null, 2));
console.log('Wrote ' + gen.files.length + ' documents. Tests: ' + ctx.testResults.totals.passed + '/' + ctx.testResults.totals.tests + ' passed.');
const zi = process.argv.indexOf('--zip');
if (zi > 0) {
  const vend = { 'assets/js/vendor/aframe.min.js': fs.readFileSync(path.join(root, 'assets/js/vendor/aframe.min.js')) };
  const z = S.SourceCodeExporter.createZip(S.DocumentationGenerator.projectEntries(ctx, gen, vend));
  fs.writeFileSync(process.argv[zi + 1], z); console.log('ZIP written: ' + process.argv[zi + 1] + ' (' + z.length + ' bytes)');
}
