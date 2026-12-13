# Technical Report: M-Pesa and SMS Mobile Money Social-Engineering Phishing Detector

**Course:** COM 316 Assignment 2, Group B (NLP), Case Study B2

**Group members**

| Name | Registration No. |
|---|---|
| Laban Murimi | P101/4238G/24 |
| Stanley Makanga | P101/4437G/23 |
| Clement Mwangi | P101/4789G/24 |
| Cornelius Musyoka | P101/4766G/24 |

**Generated:** 2026-12-13 (from the project source, knowledge base and test results)

## Contents

1. Executive summary
2. Problem statement and case study
3. Objectives and scope
4. Requirements traceability
5. System architecture
6. Technology stack
7. Data design and data structures
8. NLP pipeline overview
9. Normalisation and tokenisation
10. Stop-word handling and stemming
11. Named entity recognition
12. N-gram analysis
13. Fuzzy urgency and coercion scoring
14. Similarity analysis
15. Knowledge base design
16. Inference engine and conflict resolution
17. Certainty factor calculation
18. Explainable NLP
19. 3D Security Operations Centre
20. User interface and accessibility
21. Security, privacy and safeguards
22. Testing and evaluation
23. Limitations and ethical considerations
24. Conclusion, future work and references

## 1. Executive summary

This project is a browser-only web application that analyses SMS messages for M-Pesa and mobile-money social-engineering fraud (Case Study B2). A message is processed by an eight-stage Natural Language Processing pipeline, then by a forward-chaining expert system that applies 58 IF-THEN rules with Certainty Factors, and is classified as **Legitimate**, **Suspicious** or **High Risk** with a Fraud Certainty Score from 0 to 99 percent. Every result is accompanied by a plain-language explanation, the rules that fired, the evidence that was suppressed, and answers to the fifteen security analysis questions in the specification.

The system is implemented in HTML5, CSS3 and JavaScript (ES6+) with JSON data files and A-Frame 1.8.0 for a 3D Security Operations Centre. There is no server, no external NLP or cloud API and no account system: all processing happens in the browser, and history and rule edits are stored in the browser's localStorage only.

The knowledge base contains 47 scoring rules and 11 derivation rules; the lexicon holds 551 weighted terms in 31 categories (English, Kiswahili and Sheng). The automated test suite executed 104 tests when this report was generated: 104 passed and 0 failed.

The evaluation data are small and developer-authored (26 sample messages and 28 independent cases). The results therefore show that the implementation behaves as designed on those messages; they are **not** an estimate of accuracy on real traffic.

## 2. Problem statement and case study

Mobile-money fraud in Kenya relies heavily on SMS social engineering: fake "reversal" requests claiming money was sent by mistake, fraudulent Fuliza limit upgrades, impersonated customer care, requests for a PIN or one-time code, USSD strings that redirect calls, and links to look-alike sites. These messages succeed by combining a believable brand voice with pressure (urgency, threats, secrecy).

Case Study B2 asks for a system that takes a message, extracts what it contains (numbers, codes, links, USSD), measures the linguistic pressure, reasons over explicit rules, and explains its conclusion. A rule-based and explainable design suits this task because a person must be able to see why a message was flagged, and because the behaviours involved (asking for a PIN, claiming a reversal) are well described by compound conditions rather than by statistical patterns that need large labelled corpora.

## 3. Objectives and scope

**Objectives.** (1) Implement a client-side NLP pipeline with the stages required by the specification. (2) Encode fraud knowledge as at least 25 compound IF-THEN rules in a separate JSON knowledge base executed by a separate inference engine with explicit conflict resolution. (3) Classify into three classes with a transparent certainty calculation. (4) Explain every result. (5) Provide a 3D demonstration, an interactive knowledge-base explorer, a history and dashboard, an automated test module and a documentation generator.

**In scope.** Analysis of the text of a single SMS plus an optional sender ID; English, Kiswahili and Sheng vocabulary; local history; rule editing in the browser.

**Out of scope.** Verifying that a sender ID or number is genuine (sender IDs can be spoofed and the system has no carrier access); contacting numbers; opening links; reading the phone's inbox; any server-side protection; and learning from data. The system never asks for, stores or transmits a real PIN or one-time code.

## 4. Requirements traceability

The table maps the specification requirements to where they are implemented. Test evidence is in section 22.

| Requirement | Implementation | Evidence |
|---|---|---|
| Client-side NLP pipeline, 8 stages | core/NLPEngine.js, EntityExtractor.js, Stemmer.js, NgramAnalyzer.js | Group 1-7 tests |
| Separate knowledge base, 25+ compound rules | data/kb.json (58 rules) | Group 8 tests |
| Separate inference engine, conflict resolution | core/InferenceEngine.js | Group 9 tests |
| Certainty calculation and classification | core/FraudScorer.js | Group 10-11 tests |
| Explainable NLP, 15 security questions | core/XAIEngine.js, assets/js/report-view.js | Group 12 tests |
| 3D demonstration (A-Frame) | aframe/, soc.html | Group 15 tests (state mapping); rendering checked manually |
| Sample library, 10 categories, labelled fictional | data/sample-messages.json | Group 8, 11 |
| Dark and light theme, persisted | assets/css/app.css, assets/js/app.js | Manual check |
| History, dashboard | modules/HistoryManager.js, history.html, dashboard.html | Group 14 tests |
| Knowledge-base explorer with edit mode | knowledge-base.html, modules/KnowledgeBaseStore.js | Group 14 tests |
| Testing module with real results | tests/TestSuite.js, tests.html | This suite |
| Documentation generator / Project Builder | documentation.html, modules/DocumentationGenerator.js | Group 16 tests (ZIP and exports) |
| Safeguards (no PIN requests, no link opening, escaping) | Throughout; see section 21 | Group 13 tests |


## 5. System architecture

The application is a static multi-page site. Each page loads the same layered modules: data, NLP layer, reasoning layer, modules, presentation. Pages communicate only through localStorage and URL parameters.

![System architecture](diagrams/architecture.svg)

Source size by area (counted from the project files when this report was generated):

| Area | Files | Lines |
|---|---|---|
| HTML pages | 8 | 437 |
| aframe (3D) | 9 | 682 |
| assets/css | 1 | 177 |
| assets/js (UI) | 11 | 984 |
| core (NLP and reasoning) | 7 | 1388 |
| data (JSON) | 4 | 5711 |
| modules | 8 | 1157 |
| other | 1 | 2 |
| tests | 3 | 273 |
| tools | 2 | 46 |

Each core file is written as a UMD-style module: it attaches to `window.SMSFD` in the browser and to `module.exports` in Node, which allows the same code to be unit-tested in Node and run in the browser unchanged.

## 6. Technology stack

| Technology | Use |
|---|---|
| HTML5 / CSS3 | Semantic pages, CSS custom properties for two themes, responsive grid, print stylesheet |
| JavaScript ES6+ | No framework and no build step for the application; classes, modules by namespace, Map and Set |
| JSON | Lexicon, knowledge base, sample messages, test cases |
| A-Frame 1.8.0 | Bundled locally in assets/js/vendor so that the 3D page works offline; all 3D text is drawn on canvas textures |
| localStorage | Theme, history, edited knowledge base, last input |
| Node (optional) | Only for tests/run-node.js and tools/build-bundle.js; not needed to use the application |

No external NLP service, cloud API, web font or CDN is used at run time.

## 7. Data design and data structures

**Lexicon (data/lexicon.json).** 31 categories of weighted terms. Each entry is `[term, weight, language]` with weight 0 to 1. Further sections hold abbreviation and Kiswahili/Sheng normalisation maps, stop-words, negation words and exceptions, Kiswahili verb roots and endings, official sender IDs, shortcodes, phones and domains, known USSD codes, URL shorteners, suspicious top-level domains, and 19 fraud and genuine prototype messages for the similarity stage.

**Knowledge base (data/kb.json).** An object with `meta` (version, thresholds, design principles), `groups` (evidence groups) and `rules`. A rule has: `id`, `name`, `category`, `group`, `priority`, `enabled`, `cf`, `description`, `explanation`, `conditions` and `action`. Conditions form a tree of `all`, `any`, `not` and atoms `{fact, op, value}`. Actions are either `derive` (assert facts) or `score` (classification, technique).

**Analysis record.** `AnalysisManager.analyze` returns one object holding id, timestamp, source, knowledge-base signature, input, classification, score, confidence, and the full `nlp`, `inference` and `xai` results. A compact projection of it is saved to history (maximum 500 records).

See DATA_STRUCTURES.md for field-level detail.

## 8. NLP pipeline overview

`NLPEngine.analyze(text, {sender, category})` runs eight stages in order and records the time each takes:

| # | Stage | Description (from the engine) |
|---|---|---|
| 1 | Text normalisation | Case folding, abbreviation expansion, Kiswahili/Sheng normalisation, brand de-obfuscation |
| 2 | Tokenisation | 1 tokens, 0 entity spans preserved as placeholders |
| 3 | Stop-word filtering | 0 stop words marked, 1 content tokens kept (negations preserved) |
| 4 | Stemming and morphology | English Porter stemming and Kiswahili verb-root analysis applied |
| 5 | Named entity recognition | 0 entities:  |
| 6 | N-gram feature extraction | 0 bigram / 0 trigram features; 0 suspicious n-gram matches |
| 7 | Fuzzy urgency and coercion | urgency 0.00, coercion 0.00, pressure 0.00 |
| 8 | Similarity and classification features | TF-IDF cosine vs 19 prototypes; fraud 0.00, genuine 0.00 |

![NLP pipeline](diagrams/pipeline.svg)

Entities are extracted from the raw text first and replaced by placeholder tokens (`<txn> <phone> <paybill> <till> <amount> <url> <ussd> <date> <time>`) so that digits and URLs do not pollute the vocabulary, while character offsets are kept so that findings can be highlighted in the original message.

## 9. Normalisation and tokenisation

Normalisation lower-cases the text, expands common SMS abbreviations (for example "pls", "ur"), maps Kiswahili and Sheng variants to canonical forms, and de-obfuscates brand names written with look-alike characters ("M-P3sa" is read as "mpesa"). The tokeniser then splits the text into word and boundary tokens, each with its raw form, normalised form, stem, type and start/end offsets. Sentence count is the number of sentences that contain at least one word (a defect that over-counted a trailing full stop was found by the unit tests and fixed).

## 10. Stop-word handling and stemming

English and Kiswahili stop-word lists are marked on the tokens rather than deleted, so offsets stay valid. Negation words are deliberately preserved because they change meaning ("Safaricom will never ask for your PIN" is the opposite of a PIN request). Articles (a, an, the) are skipped when matching multi-word phrases, so "Pay a Ksh 150 fee" matches the same phrase as "pay Ksh 150 fee".

English words are stemmed with the Porter (1980) algorithm. Kiswahili words are analysed by a rule-based morphological analyser that strips subject and tense prefixes and verb endings against a list of known verb roots (for example "ninatuma" gives the root "tuma", send). Lexicon phrases are matched in stem space, so inflected forms such as "blocked" and "blocking" match "block".

## 11. Named entity recognition

Entities are found with regular expressions and then validated and classified by rules, in priority order so that overlapping matches resolve deterministically: USSD codes, URLs, phone numbers (07xx, 01xx and +254 forms), M-Pesa transaction codes, Paybill and Till numbers, amounts (Ksh), dates and times.

Beyond extraction, the extractor analyses what it finds: whether a transaction code has the expected ten-character format; whether a URL uses a shortener, a suspicious top-level domain, a brand keyword on an unofficial domain, or a domain within a small edit distance (Levenshtein) of an official one; whether a USSD string is a known code, embeds a phone number, or is a call-forwarding string; and whether the sender is an official sender ID or an ordinary mobile number. These become facts such as `ent.url_shortener` and `sender.personal`.

## 12. N-gram analysis

Bigrams and trigrams are generated over the stemmed content stream, and the lexicon's multi-word terms are indexed by n-gram length so that phrases of up to several words are matched in one pass. Each match carries the category and weight of its lexicon entry. Overlapping hits are resolved so the longest match wins, and hits inside a negated span are neutralised and reported separately. Per-category scores combine hits with a probabilistic OR (noisy-OR): `1 - product(1 - w_i)`, which is monotonic in the number of hits and bounded by 1.

## 13. Fuzzy urgency and coercion scoring

Urgency and coercion are scored as fuzzy quantities in [0, 1] from the weighted lexicon hits (noisy-OR over non-overlapping hits). They are then fuzzified into low, medium and high membership degrees with overlapping triangular/trapezoidal membership functions (after Zadeh, 1965). A combined **pressure** value is `clamp(0.5u + 0.5c + 0.5 min(u, c))`, which rewards messages that are both urgent and coercive. Rules read these values as facts (for example `fuzzy.urgency >= 0.6`), and the `scaleBy` option of a rule lets its Certainty Factor scale with the fuzzy value.

## 14. Similarity analysis

The message is compared with 19 prototype messages (fraud patterns F01-F14 and genuine patterns L01-L05, written for this project with placeholder tokens) using TF-IDF vectors and cosine similarity (Salton and Buckley, 1988). The engine reports the best fraud similarity, the best genuine similarity and their margin, plus the top three matching prototypes. Similarity is deliberately a weak signal: the rules that use it have a Certainty Factor of at most 0.40, so template similarity alone cannot produce a High Risk result.

## 15. Knowledge base design

The knowledge base has **58 rules**: 11 derivation rules that build intermediate signals (for example "a credential is being requested", "the sender is not official") and 47 scoring rules (42 fraud evidence, 5 genuine evidence). 55 of the 58 rules have two or more conditions. Rules are grouped by category as follows:

| Category | Rules |
|---|---|
| Derived signals | 11 |
| Fake customer-care numbers | 4 |
| Fake transaction reversals | 4 |
| Fraudulent Fuliza upgrades | 3 |
| Fraudulent links | 5 |
| Legitimacy evidence | 5 |
| M-Pesa impersonation | 3 |
| Malicious USSD instructions | 3 |
| PIN and OTP harvesting | 3 |
| Sender identity anomalies | 4 |
| Structural anomalies | 4 |
| Suspicious payment requests | 5 |
| Urgency and coercion | 4 |

**Design principles** (stored in `kb.meta.designPrinciples`): suspicious-class rules have CF of 0.60 or less and high-risk-class rules 0.75 or more, so one rule cannot jump a class by itself; weak contextual evidence is capped at CF 0.40, so any two such rules together stay below the High Risk threshold; evidence about the same behaviour is placed in one group so that overlapping rules are not added together; and rules that detect credential theft or USSD hijacking are marked *critical*.

The complete rule table:

| ID | Name | Type | Group | CF | Priority | Conditions |
|---|---|---|---|---|---|---|
| D01 | Derive: brand claim | derive | DERIVE | - | 100 | 5 |
| D02 | Derive: unofficial origin | derive | DERIVE | - | 100 | 2 |
| D03 | Derive: security advice | derive | DERIVE | - | 110 | 1 |
| D04 | Derive: credential request | derive | DERIVE | - | 100 | 6 |
| D05 | Derive: callback request | derive | DERIVE | - | 100 | 1 |
| D06 | Derive: payment demand | derive | DERIVE | - | 100 | 6 |
| D07 | Derive: pressure | derive | DERIVE | - | 100 | 3 |
| D08 | Derive: confirmation-like text | derive | DERIVE | - | 100 | 4 |
| D09 | Derive: mistaken-transfer claim | derive | DERIVE | - | 100 | 2 |
| D10 | Derive: account threat | derive | DERIVE | - | 100 | 2 |
| D11 | Derive: prize claim | derive | DERIVE | - | 100 | 1 |
| R01 | Official voice from personal mobile number | score | IMP | 0.60 | 50 | 3 |
| R02 | Look-alike sender ID claiming a brand | score | IMP | 0.60 | 50 | 2 |
| R03 | Obfuscated brand spelling with a request | score | IMP | 0.60 | 50 | 5 |
| R04 | Mistaken transfer claim with contact or payment destination | score | REV | 0.75 | 50 | 4 |
| R05 | Forged confirmation plus return request from unofficial sender | score | REV | 0.85 | 50 | 4 |
| R06 | Reversal request under time pressure | score | REV | 0.60 | 50 | 2 |
| R07 | Code-switched reversal request | score | REV | 0.60 | 50 | 5 |
| R08 | Fuliza limit upgrade requiring a fee | score | FUL | 0.88 | 50 | 3 |
| R09 | Fuliza upgrade with callback, link or payment destination | score | FUL | 0.85 | 50 | 7 |
| R10 | Fuliza upgrade offer from unofficial sender | score | FUL | 0.60 | 50 | 4 |
| R11 | Customer-care claim with unofficial callback number | score | CARE | 0.60 | 50 | 3 |
| R12 | Customer-care callback from unofficial sender | score | CARE | 0.80 | 50 | 4 |
| R13 | Brand message demanding a call to a personal number under pressure | score | CARE | 0.60 | 50 | 3 |
| R14 | PIN request in a brand message | score | CRED | 0.80 | 50 | 3 |
| R15 | OTP or verification code request | score | CRED | 0.75 | 50 | 2 |
| R16 | Credential request under pressure | score | CRED | 0.88 | 50 | 2 |
| R17 | Credential request from unofficial sender | score | SND | 0.85 | 50 | 2 |
| R18 | USSD string with embedded number or amount | score | USSD | 0.85 | 50 | 4 |
| R19 | Call-forwarding USSD instruction | score | USSD | 0.90 | 50 | 4 |
| R20 | Unrecognised USSD code under pressure | score | USSD | 0.60 | 50 | 2 |
| R21 | Advance fee to a Paybill, Till or personal number | score | PAY | 0.80 | 50 | 8 |
| R22 | Payment demand to personal mobile number under pressure | score | PAY | 0.60 | 50 | 3 |
| R23 | Code-switched urgency with money request | score | PAY | 0.55 | 50 | 4 |
| R24 | Prize claim requiring payment or contact | score | PRIZE | 0.85 | 50 | 4 |
| R25 | Prize claim in a brand message | score | PRIZE | 0.50 | 50 | 2 |
| R26 | Suspicious link in a brand message | score | LINK | 0.80 | 50 | 2 |
| R27 | Shortened link with an action request | score | LINK | 0.60 | 50 | 2 |
| R28 | Look-alike brand domain | score | LINK | 0.85 | 50 | 3 |
| R29 | Verification link on a non-official domain | score | LINK | 0.60 | 50 | 4 |
| R30 | Suspension threat with a deadline | score | COER | 0.60 | 50 | 2 |
| R31 | High fuzzy pressure (scaled by pressure degree) | score | COER | 0.60 | 50 | 2 |
| R32 | Threat combined with a request for confidential information | score | COER | 0.80 | 50 | 2 |
| R33 | Secrecy demand | score | COER | 0.60 | 50 | 4 |
| R34 | Transaction confirmation from a personal mobile number | score | SND | 0.60 | 50 | 2 |
| R35 | Brand message from personal number with a financial request | score | SND | 0.80 | 50 | 6 |
| R36 | International sender claiming a local brand | score | SND | 0.55 | 50 | 2 |
| R37 | Confirmation wording without a valid transaction code | score | STRUCT | 0.60 | 50 | 3 |
| R38 | Generic greeting with a request | score | STRUCT | 0.40 | 50 | 5 |
| R39 | Shouting with pressure | score | STRUCT | 0.40 | 50 | 3 |
| R40 | High similarity to a known fraud pattern | score | SIM | 0.40 | 50 | 7 |
| R41 | Payment demand tied to a suspicious link | score | LINK | 0.60 | 50 | 2 |
| R42 | Verification request with an unofficial callback number | score | CARE | 0.40 | 50 | 2 |
| L01 | Complete confirmation from official sender | score | LEG | -0.85 | 50 | 4 |
| L02 | Complete confirmation with no sender supplied | score | LEG | -0.50 | 50 | 5 |
| L03 | Anti-fraud security advice | score | LEG | -0.50 | 50 | 4 |
| L04 | Official sender with genuine content and no red flags | score | LEG | -0.60 | 50 | 7 |
| L05 | Official sender with an official domain link only | score | LEG | -0.40 | 50 | 4 |

KB_RULES.md documents each rule in IF-THEN form with its explanation text.

## 16. Inference engine and conflict resolution

The engine is a forward-chaining production system in a separate file (`core/InferenceEngine.js`). Working memory is the fact set produced by the NLP layer. In each cycle the engine builds the conflict set of enabled rules whose conditions hold and that have not yet fired, picks one by the **conflict-resolution strategy**, fires it, and repeats until the conflict set is empty. Derivation rules assert new facts that later rules can use.

The strategy, applied in this order, is: (1) **refraction** - a rule fires at most once; (2) **priority** - higher priority first (derivation rules 100 and above, scoring rules 50); (3) **specificity** - the rule with more atomic conditions first; (4) **absolute Certainty Factor** - larger |CF| first; (5) rule id for a deterministic final tie-break. Every cycle is recorded in a trace, and each conflict (several eligible rules) is recorded with the selected rule and the deferred ones, so the explanation can show it.

![Inference flow](diagrams/inference.svg)

A second kind of conflict is handled when scoring: rules in the same evidence group are alternatives, so only the strongest counts and the others are listed as suppressed with the reason.

## 17. Certainty factor calculation

The score is calculated by `core/FraudScorer.js` as follows.

1. The effective CF of each fired scoring rule is its CF, multiplied by a fuzzy scale factor if the rule declares one.
2. Within each group only the rule with the largest |CF| counts (ties: specificity, priority, id).
3. Positive (fraud) group winners are combined with the MYCIN rule for same-sign evidence (Shortliffe and Buchanan, 1975): `CF(a, b) = a + b(1 - a)`. Negative (genuine) winners are combined the same way on their magnitudes.
4. If a *critical* rule fired, the genuine evidence is reduced by 60 percent so that reassuring wording cannot mask credential theft.
5. Mixed evidence is combined as `CF = (P - N) / (1 - min(P, N))`.
6. The Fraud Certainty Score is `min(99, round(100 x max(0, CF)))`. The cap expresses that a rule-based system is never completely certain.
7. Classification uses the thresholds in `kb.meta.thresholds`: **35** or more is Suspicious and **65** or more is High Risk.

**Worked example (computed by the tests).** Two weak rules of CF 0.40 in different groups combine to 0.40 + 0.40 x 0.60 = 0.64, which is 64 percent, below the High Risk threshold of 65 percent. This is the property the 0.40 cap is designed to guarantee, and the test "weak evidence cannot reach High Risk on its own" checks it.

## 18. Explainable NLP

`XAIEngine.explain` turns the engine output into: a one-paragraph summary; the techniques identified (for example credential harvesting under pressure); a list of reasons that each cite a rule or a measured value; an influence table of the features that moved the score; recommendations; and **answers to the fifteen security analysis questions**. Each answer is built from the analysis record and carries a `supported` flag and its evidence, so an answer is never given without something in the record to support it. If the evidence does not support a claim, the answer says so.

The system also reports a **confidence** value, separate from the score: `clamp(0.40 + 0.40 x margin + 0.10 x corroboration + 0.10 x context, 0.20, 0.98)`, where margin is how far the score lies inside its class (from the nearest threshold, scaled to 0-1), corroboration is the number of independent evidence groups supporting a fraud class divided by 3 (capped at 1; for Legitimate it is 1 only if genuine evidence was found), and context is 0.5 if a sender was supplied plus 0.5 if the message has at least 8 tokens. An **inconclusive** flag is raised, with reasons, when the evidence is weak or contradictory, so that the interface can say so instead of presenting a confident label.

Recommendations never tell the user to reply to the sender, call a number in the message, open a link or share a PIN or code. They point to official channels (the customer-care contact printed on the SIM pack or shown in the official app or website, the official M-Pesa menu for checking statements, and Safaricom's published scam-reporting short code) and to not acting under time pressure. Users should confirm current official contact details themselves, because this system does not look them up.

## 19. 3D Security Operations Centre

The 3D page (`soc.html`) builds a room with A-Frame 1.8.0: a main analysis monitor, an interactive phone showing the message with highlighted findings, a row of eight pipeline nodes that animate stage by stage, orbiting markers for extracted entities and phrases, two threat gauges (score and confidence), a knowledge-base reasoning panel, an explainable-AI panel, and an alarm light and floor ring that take the colour of the risk class (green, amber, red).

![3D data binding](diagrams/threed.svg)

All data come from the real analysis record through `SceneState.fromRecord`, a pure function that is unit-tested in Node. All text in the scene is drawn onto canvas textures, so no web font or CDN is needed. Viewpoint buttons move the camera to named positions; WASD and mouse-look work on desktop and touch drag on mobile. If WebGL is unavailable, the page shows a message and a text summary of what the scene would show. Rendering itself cannot be asserted by the Node tests; it was checked in a headless browser (see section 22).

## 20. User interface and accessibility

The interface uses a solid-colour design system with no gradients and no emoji: deep navy and charcoal for the dark theme, white and light grey for the light theme, one professional blue accent, and red, amber and green reserved for High Risk, Suspicious and Legitimate. The theme toggle is a labelled text control; the choice is stored in localStorage and applied before first paint to avoid a flash. Layouts are responsive (single column on phones, multi-column on wider screens), controls have visible focus outlines and labels, risk classes are always shown with text as well as colour, dynamic regions use `aria-live`, there is a skip link, and a print stylesheet supports saving reports as PDF.

## 21. Security, privacy and safeguards

- **Untrusted input.** The SMS text is treated as untrusted. All dynamic output is inserted with `textContent` or escaped (`ReportGenerator.esc`); the generated HTML report escapes the message. Tests check that markup in a message does not appear unescaped.
- **No actions on the message.** The system never fetches a URL, opens a link, dials a number, sends a message or starts a transaction. Test group 13 checks that analysis performs no network call.
- **No real credentials.** The interface asks users not to paste real PINs or codes; the system never asks for them. It also does not write message text to the console.
- **Privacy and storage.** History and edited rules are stored in localStorage, which is unencrypted, readable by anyone with access to the browser profile, specific to one browser and cleared with site data. Nothing leaves the device.
- **Administrator mode.** The knowledge-base editor's administrator switch is a convenience, not authentication: a browser-only application cannot enforce access control, and the page says so. Edits change only the local copy.
- **Simulation versus reality.** The sample messages are fictional and clearly labelled. The system does not claim to protect devices or to provide any server-side security.

## 22. Testing and evaluation

The test suite (`tests/TestSuite.js`) is shared by the Node runner and the in-browser Tests page. It was run when this report was generated, and the figures below are those results, not typed-in values.

**104 of 104 tests passed** (0 failed) in 16 groups.

| Group | Passed |
|---|---|
| 1. Tokenization | 5 / 5 |
| 2. Stop-word handling | 4 / 4 |
| 3. Stemming and normalisation | 6 / 6 |
| 4. Named entity recognition | 10 / 10 |
| 5. N-gram analysis | 6 / 6 |
| 6. Fuzzy urgency and coercion scoring | 6 / 6 |
| 7. Similarity (TF-IDF cosine) | 2 / 2 |
| 8. Knowledge-base structure | 9 / 9 |
| 9. Inference engine and conflict resolution | 9 / 9 |
| 10. Certainty-factor calculation | 7 / 7 |
| 11. Classification (developer-authored sets) | 9 / 9 |
| 12. Explainability | 6 / 6 |
| 13. Security and safety | 6 / 6 |
| 14. History and knowledge-base storage | 7 / 7 |
| 15. 3D integration (scene state) | 6 / 6 |
| 16. Exports and packaging | 6 / 6 |

**Classification data sets.** The 26-message sample library (7 Legitimate, 16 High Risk, 3 Suspicious) and the 28-case independent set (10 Legitimate, 15 High Risk, 3 Suspicious) are developer-authored. At generation time 26 of 26 sample messages and 28 of 28 independent cases matched the expected class under the knowledge base in use.

**Calibration history (honest account).** The first run of the sample library, before any tuning, matched 25 of 26 messages, and the first run of the independent cases matched 25 of 28. The failures led to concrete changes: a genuine OTP-delivery message was over-flagged because "verification" counted as a request to verify, so the verify threshold was raised; a promotion from a personal number was missed because "safaricom promotion" was in the official-voice list, so it was removed; a phrase with an article ("Pay a Ksh 150") was missed, so articles are now skipped in matching; and two weak rules combined to a High Risk score, so weak rules were capped at CF 0.40. The current all-pass results are therefore **after tuning on the same sets**, which means they measure consistency with the developer's labels and are optimistic as evidence of generalisation.

**Not measured.** Accuracy, precision and recall on real messages; robustness against messages written to evade the lexicon; and performance on devices other than the one used for development. Code coverage was measured with c8 on the Node runner (core, modules and the 3D state mapper): 97.25 percent of statements, 83.8 percent of branches, 90.78 percent of functions. UI page scripts and most A-Frame components are not covered by automated tests.

## 23. Limitations and ethical considerations

- A rule-based system recognises what its authors anticipated. New scam wording, other languages and deliberate obfuscation can evade it, and unusual genuine messages can be flagged (false positives).
- The system cannot verify the sender: sender IDs and numbers can be spoofed, and it sees only the text supplied. A genuine-looking message from a spoofed ID can score low.
- A **Legitimate** result means "insufficient evidence of fraud", not "safe". The interface and the answers say so, and inconclusive cases are flagged.
- The lexicon and rules reflect the author's knowledge of Kenyan mobile-money scams at the time of writing; scam tactics change, so the knowledge base needs maintenance (the explorer supports editing).
- Test data are small and written by the developer. No real customer messages were used, which also avoids handling personal data.
- Users may over-trust a confident-looking score. This is why the system shows evidence, confidence and an inconclusive flag, and why recommendations are conservative.
- Browser storage is not private from other users of the same device profile.

## 24. Conclusion, future work and references

The project delivers the required modules as a working browser application: an eight-stage NLP pipeline, a 58-rule knowledge base executed by a separate forward-chaining engine with explicit conflict resolution, transparent certainty calculation, explanations with fifteen supported answers, a 3D operations centre, history and dashboard, a rule explorer, an automated test page and a documentation generator that works from the real code and results.

**Future work.** Evaluate on a larger, independently labelled and consented corpus; add precision and recall reporting; extend the lexicon from reported scam messages; add per-rule enable/disable analytics; support importing messages from a file; and consider a hybrid approach in which a trained classifier supplies a bounded extra piece of evidence to the rule engine while the explanations remain rule-based.

**References**

1. COM 316 Assignment 2 Project Specification, Group B (NLP), Case Study B2: M-Pesa and SMS Mobile Money Social-Engineering Phishing Detector. Course handout.
2. Shortliffe, E. H. and Buchanan, B. G. (1975). A model of inexact reasoning in medicine. Mathematical Biosciences, 23(3-4), 351-379. (Certainty factors.)
3. Zadeh, L. A. (1965). Fuzzy sets. Information and Control, 8(3), 338-353.
4. Porter, M. F. (1980). An algorithm for suffix stripping. Program, 14(3), 130-137.
5. Salton, G. and Buckley, C. (1988). Term-weighting approaches in automatic text retrieval. Information Processing and Management, 24(5), 513-523. (TF-IDF.)
6. Forgy, C. L. (1982). Rete: a fast algorithm for the many pattern/many object pattern match problem. Artificial Intelligence, 19(1), 17-37. (Cited as background on production systems; this project uses a simple match-resolve-act loop, not Rete.)
7. Russell, S. and Norvig, P. Artificial Intelligence: A Modern Approach. Pearson. (Knowledge-based agents, forward chaining.)
8. Giarratano, J. and Riley, G. Expert Systems: Principles and Programming. Course Technology. (Production systems and conflict resolution.)
9. Hadnagy, C. (2010). Social Engineering: The Art of Human Hacking. Wiley.
10. A-Frame documentation, https://aframe.io/docs/ (A-Frame 1.8.0 is bundled with this project).

