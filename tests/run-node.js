#!/usr/bin/env node
/* Runs the automated test suite in Node: `node tests/run-node.js` (add --json to write tests/results.json). */
'use strict';
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
global.SMSFD = global.SMSFD || {};
['core/EntityExtractor', 'core/Stemmer', 'core/NgramAnalyzer', 'core/FraudScorer', 'core/NLPEngine', 'core/InferenceEngine', 'core/XAIEngine',
  'modules/AnalysisManager', 'modules/HistoryManager', 'modules/KnowledgeBaseStore', 'modules/ReportGenerator', 'modules/SourceCodeExporter',
  'aframe/components/scene-state', 'tests/TestSuite'].forEach(f => require(path.join(root, f + '.js')));
const rd = f => JSON.parse(fs.readFileSync(path.join(root, 'data', f), 'utf8'));
const res = SMSFD.TestSuite.run({ S: SMSFD, lexicon: rd('lexicon.json'), kb: rd('kb.json'), samples: rd('sample-messages.json').messages, cases: rd('test-cases.json').cases });
res.groups.forEach(g => {
  const p = g.tests.filter(t => t.pass).length;
  console.log('\n' + g.name + '  (' + p + '/' + g.tests.length + ')');
  g.tests.forEach(t => console.log('  ' + (t.pass ? 'PASS' : 'FAIL') + '  ' + t.name + (t.pass ? '' : '\n        -> ' + t.detail)));
});
console.log('\nTotal: ' + res.totals.passed + ' passed, ' + res.totals.failed + ' failed of ' + res.totals.tests);
if (process.argv.includes('--json')) fs.writeFileSync(path.join(root, 'tests', 'results.json'), JSON.stringify(res, null, 2));
process.exit(res.totals.failed ? 1 : 0);
