#!/usr/bin/env node
/* Generates data/bundle.js (SMSFD_SOURCES) from the project's real source files. Run: node tools/build-bundle.js */
'use strict';
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const X = require(path.join(root, 'modules', 'SourceCodeExporter.js'));
function walk(dir, out) {
  for (const n of fs.readdirSync(dir)) {
    const full = path.join(dir, n), rel = path.relative(root, full).split(path.sep).join('/');
    const st = fs.statSync(full);
    if (st.isDirectory()) { if (!/^(node_modules|\.git|outputs|coverage)$/.test(n)) walk(full, out); }
    else if (X.isSourcePath(rel)) out[rel] = fs.readFileSync(full, 'utf8');
  }
  return out;
}
const sources = walk(root, {});
delete sources['tests/results.json'];
Object.keys(sources).forEach(k => { if (/^documentation\//.test(k) || k === 'README.md') delete sources[k]; });
fs.writeFileSync(path.join(root, 'data', 'bundle.js'), X.makeBundle(sources));
console.log('Wrote data/bundle.js with ' + Object.keys(sources).length + ' files.');
