# M-Pesa and SMS Mobile Money Social-Engineering Phishing Detector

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
2. Open `index.html` in a current Chrome, Edge or Firefox. It works directly from the file system (no server needed) because the data are bundled in `data/bundle.js`.
3. Open **Analysis** and choose a sample message, or paste your own. Do not paste real PINs or codes.

## What it does

- Eight-stage NLP pipeline: normalisation, tokenisation, stop-words, stemming (English and Kiswahili), named entities, n-grams, fuzzy urgency and coercion, TF-IDF similarity.
- 58 IF-THEN rules (47 scoring, 11 derivation) in `data/kb.json`, executed by `core/InferenceEngine.js` with explicit conflict resolution.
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

`node tests/run-node.js` runs 104 automated tests in Node, or open `tests.html`. Result when this file was generated: 104 passed, 0 failed.

## Important limitations

- The sample and test messages are **fictional** and written by the developer; results on them do not measure real-world accuracy.
- Sender IDs can be spoofed and the system sees only the text. "Legitimate" means "insufficient evidence of fraud", not "safe".
- History and rule edits are stored in this browser's localStorage only (unencrypted, per browser, lost when site data is cleared).
- The knowledge-base administrator switch is not authentication.
- No external NLP or cloud service is used. The system never opens links, contacts numbers or starts transactions.

See `documentation/` for the full technical report and other documents (generated 2026-12-13).
