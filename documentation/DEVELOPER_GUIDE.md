# Developer Guide and Module Documentation

## Conventions
- No build step. Every file under core/, modules/ and aframe/ is a self-contained script that registers itself on `window.SMSFD` (or exports in Node).
- Script load order on pages: data/bundle.js, EntityExtractor, Stemmer, NgramAnalyzer, FraudScorer, NLPEngine, InferenceEngine, XAIEngine, then modules, then app.js and the page script.
- Output is built with DOM APIs (`textContent`); never concatenate message text into HTML.
- Never log message text.

## Modules
| File | Lines | Responsibility |
|---|---|---|
| aframe/components/canvas-panel.js | 49 | A-Frame component that draws a painter onto a texture and handles clicks. |
| aframe/components/nlp-pipeline.js | 60 | Eight animated pipeline nodes driven by stage results. |
| aframe/components/painters.js | 213 | Canvas painters and themes for all 3D text panels. |
| aframe/components/phone-sms.js | 24 | Interactive 3D phone showing the message and findings. |
| aframe/components/scene-state.js | 78 | Pure mapping from an analysis record to 3D scene state (colours, gauges, markers, text). |
| aframe/components/soc-controller.js | 56 | Scene controller: setRecord, setTheme, goTo (viewpoints), alarm pulse. |
| aframe/components/threat-gauge.js | 66 | Animated gauge for score or confidence. |
| aframe/components/threat-markers.js | 58 | Orbiting markers for entities and phrases. |
| aframe/scenes/soc-scene.js | 78 | Builds the SOC entity tree. |
| assets/js/app.js | 157 | Shared UI: header/footer, theme, modal, toast, downloads, data and manager access. |
| assets/js/charts.js | 71 | SVG donut, bar and line charts. |
| assets/js/report-view.js | 171 | Tabbed analysis report view. |
| core/EntityExtractor.js | 292 | Regex extraction and analysis of USSD codes, URLs, phone numbers, M-Pesa transaction codes, Paybill/Till numbers, amounts, dates and times; sender analysis; Levenshtein and leet helpers. |
| core/FraudScorer.js | 86 | Group-level conflict resolution, MYCIN certainty-factor combination, critical-rule discount, score cap and thresholds. |
| core/InferenceEngine.js | 183 | Forward-chaining production system with refraction, priority, specificity, \|CF\| and id conflict resolution; condition evaluator, rule validator, testRule. |
| core/NLPEngine.js | 416 | Runs the 8-stage pipeline and returns tokens, entities, lexicon hits, fuzzy scores, similarity, anomalies, highlights and the fact set. Class NLPEngine(lexicon); analyze(text, {sender, category}). |
| core/NgramAnalyzer.js | 90 | Bigram/trigram generation, n-gram phrase index, phrase matching and noisy-OR combination. |
| core/Stemmer.js | 137 | Porter stemmer for English and rule-based Kiswahili verb-root analysis. |
| core/XAIEngine.js | 184 | Builds summary, reasons, influence table, recommendations, confidence, inconclusive flag and the 15 security analysis answers. |
| modules/AnalysisManager.js | 78 | Orchestrates NLP, inference and explanation into one analysis record; knowledge-base signature; history projection. |
| modules/DocContent.js | 236 | Text of the 24-section technical report, computed from the facts object. |
| modules/DocDiagrams.js | 97 | SVG diagrams of architecture, pipeline, inference flow, sequence and 3D binding. |
| modules/DocumentationGenerator.js | 419 | Builds all project documents from the real sources and results. |
| modules/HistoryManager.js | 78 | localStorage history (max 500 compact records), query and statistics. |
| modules/KnowledgeBaseStore.js | 61 | Loads, saves, validates and edits the knowledge base in browser storage. |
| modules/ReportGenerator.js | 81 | Per-message report export to HTML, Markdown and JSON with escaping. |
| modules/SourceCodeExporter.js | 107 | CRC-32, ZIP writer/reader (STORE method) and source bundle generation. |
| tests/TestSuite.js | 227 | Automated tests shared by Node and the browser. |
| tests/run-node.js | 20 | Node test runner. |
| tools/build-bundle.js | 21 | Generates data/bundle.js from the project files. |

## Extending the system
- **Add a lexicon term:** edit `data/lexicon.json` (category array entry `[term, weight, "en"|"sw"]`), then run `node tools/build-bundle.js`.
- **Add a rule:** use the explorer in Administrator mode, or add it to `data/kb.json` following the schema in DATA_STRUCTURES.md; keep CF within the design principles (suspicious class 0.60 or less, high risk 0.75 or more, weak evidence 0.40) and run the tests.
- **Add a test:** append to `tests/TestSuite.js` using `group(name, [[title, fn]])`; a test passes if `fn` returns without throwing.
- **Add a 3D element:** create the entity in `aframe/scenes/soc-scene.js` and, if it shows analysis data, listen for the `soc-state` event.

## Flow charts and diagrams
See diagrams/architecture.svg, pipeline.svg, inference.svg, dataflow.svg and threed.svg.
