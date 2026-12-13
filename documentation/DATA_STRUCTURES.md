# Data Structures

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
`lex.urgency`, `lex.immediate_action`, `lex.threat`, `lex.suspension`, `lex.loss`, `lex.confidential`, `lex.pin`, `lex.otp`, `lex.credential_verb`, `lex.reversal_request`, `lex.reversal_notice`, `lex.mistaken`, `lex.fuliza`, `lex.upgrade`, `lex.customer_care`, `lex.callback`, `lex.official_voice`, `lex.greeting_generic`, `lex.prize`, `lex.payment_request`, `lex.fee`, `lex.link_action`, `lex.verify`, `lex.secrecy`, `lex.warning`, `lex.genuine_marker`, `lex.brand_mpesa`, `lex.brand_safaricom`, `lex.brand_fuliza`, `lex.brand_bank`, `lex.ussd_action`, `ent.txn_count`, `ent.txn_valid_count`, `ent.txn_invalid_count`, `ent.phone_count`, `ent.phone_callback_count`, `ent.mobile_in_body`, `ent.paybill_count`, `ent.till_count`, `ent.amount_count`, `ent.url_count`, `ent.url_suspicious`, `ent.url_shortener`, `ent.url_lookalike`, `ent.url_official`, `ent.ussd_count`, `ent.ussd_embedded_number`, `ent.ussd_forwarding`, `ent.ussd_unknown`, `struct.obfuscated_brand`, `struct.confirm_keyword`, `struct.confirm_complete`, `struct.mixed_language`, `struct.generic_greeting`, `struct.caps_ratio`, `struct.exclaim_count`, `fuzzy.urgency`, `fuzzy.coercion`, `fuzzy.threat`, `fuzzy.confidential`, `fuzzy.pressure`, `sim.fraud`, `sim.legit`, `sim.margin`, `sender.known`, `sender.unknown`, `sender.official`, `sender.personal`, `sender.mimic`, `sender.intl`

Derived signals have the prefix `signal.` and are asserted by derivation rules.

## Rule object
```json
{
  "id": "R01",
  "name": "Official voice from personal mobile number",
  "category": "M-Pesa impersonation",
  "group": "IMP",
  "priority": 50,
  "enabled": true,
  "cf": 0.6,
  "description": "A message that speaks as Safaricom/M-Pesa but is sent from an ordinary personal mobile number.",
  "conditions": {
    "all": [
      {
        "fact": "signal.brand_claim"
      },
      {
        "fact": "sender.personal"
      },
      {
        "fact": "lex.official_voice",
        "op": ">=",
        "value": 0.5
      }
    ]
  },
  "action": {
    "type": "score",
    "classification": "suspicious",
    "technique": "Impersonation of an official entity"
  },
  "explanation": "Official M-Pesa and Safaricom notices are not sent from personal mobile numbers, so an official tone from one is a strong impersonation signal."
}
```
Condition grammar: `{all:[...]}`, `{any:[...]}`, `{not:{...}}`, or an atom `{fact, op, value}` where op is one of `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`.

## Stored data (localStorage)
| Key | Content |
|---|---|
| smsfd.theme | "dark" or "light" |
| smsfd.history.v1 | Array (maximum 500) of compact analysis records |
| smsfd.kb.v1 | Edited knowledge base (absent when the default is used) |
| smsfd.last | Last analysed text and sender, used by the 3D page |

## Source files in this project
| File | Lines |
|---|---|
| aframe/components/canvas-panel.js | 49 |
| aframe/components/nlp-pipeline.js | 60 |
| aframe/components/painters.js | 213 |
| aframe/components/phone-sms.js | 24 |
| aframe/components/scene-state.js | 78 |
| aframe/components/soc-controller.js | 56 |
| aframe/components/threat-gauge.js | 66 |
| aframe/components/threat-markers.js | 58 |
| aframe/scenes/soc-scene.js | 78 |
| analysis.html | 54 |
| assets/css/app.css | 177 |
| assets/images/favicon.svg | 2 |
| assets/js/app.js | 157 |
| assets/js/charts.js | 71 |
| assets/js/pages/analysis.js | 84 |
| assets/js/pages/dashboard.js | 60 |
| assets/js/pages/documentation.js | 69 |
| assets/js/pages/history.js | 66 |
| assets/js/pages/index.js | 41 |
| assets/js/pages/knowledge-base.js | 151 |
| assets/js/pages/soc.js | 68 |
| assets/js/pages/tests.js | 46 |
| assets/js/report-view.js | 171 |
| core/EntityExtractor.js | 292 |
| core/FraudScorer.js | 86 |
| core/InferenceEngine.js | 183 |
| core/NLPEngine.js | 416 |
| core/NgramAnalyzer.js | 90 |
| core/Stemmer.js | 137 |
| core/XAIEngine.js | 184 |
| dashboard.html | 37 |
| data/kb.json | 2134 |
| data/lexicon.json | 3450 |
| data/sample-messages.json | 62 |
| data/test-cases.json | 65 |
| documentation.html | 45 |
| history.html | 38 |
| index.html | 109 |
| knowledge-base.html | 49 |
| modules/AnalysisManager.js | 78 |
| modules/DocContent.js | 236 |
| modules/DocDiagrams.js | 97 |
| modules/DocumentationGenerator.js | 419 |
| modules/HistoryManager.js | 78 |
| modules/KnowledgeBaseStore.js | 61 |
| modules/ReportGenerator.js | 81 |
| modules/SourceCodeExporter.js | 107 |
| soc.html | 70 |
| tests.html | 35 |
| tests/TestSuite.js | 227 |
| tests/coverage-summary.txt | 26 |
| tests/run-node.js | 20 |
| tools/build-bundle.js | 21 |
| tools/generate-docs.js | 25 |
