/**
 * DocContent.js - text builders for the technical report and the other project documents.
 * Every number comes from the facts object computed from the real source files, knowledge base,
 * lexicon, data sets and test results. Nothing here invents measurements or references.
 */
(function (g) {
  'use strict';
  const NS = (g.SMSFD = g.SMSFD || {});
  const T = (rows, head) => '| ' + head.join(' | ') + ' |\n|' + head.map(() => '---').join('|') + '|\n' + rows.map(r => '| ' + r.map(c => String(c).replace(/\|/g, '\\|').replace(/\n/g, ' ')).join(' | ') + ' |').join('\n') + '\n';
  const pct = (a, b) => b ? Math.round(1000 * a / b) / 10 + '%' : 'n/a';
  const cls = c => ({ legitimate: 'Legitimate', suspicious: 'Suspicious', high_risk: 'High Risk' }[c] || c);

  const REFERENCES = [
    'COM 316 Assignment 2 Project Specification, Group B (NLP), Case Study B2: M-Pesa and SMS Mobile Money Social-Engineering Phishing Detector. Course handout.',
    'Shortliffe, E. H. and Buchanan, B. G. (1975). A model of inexact reasoning in medicine. Mathematical Biosciences, 23(3-4), 351-379. (Certainty factors.)',
    'Zadeh, L. A. (1965). Fuzzy sets. Information and Control, 8(3), 338-353.',
    'Porter, M. F. (1980). An algorithm for suffix stripping. Program, 14(3), 130-137.',
    'Salton, G. and Buckley, C. (1988). Term-weighting approaches in automatic text retrieval. Information Processing and Management, 24(5), 513-523. (TF-IDF.)',
    'Forgy, C. L. (1982). Rete: a fast algorithm for the many pattern/many object pattern match problem. Artificial Intelligence, 19(1), 17-37. (Cited as background on production systems; this project uses a simple match-resolve-act loop, not Rete.)',
    'Russell, S. and Norvig, P. Artificial Intelligence: A Modern Approach. Pearson. (Knowledge-based agents, forward chaining.)',
    'Giarratano, J. and Riley, G. Expert Systems: Principles and Programming. Course Technology. (Production systems and conflict resolution.)',
    'Hadnagy, C. (2010). Social Engineering: The Art of Human Hacking. Wiley.',
    'A-Frame documentation, https://aframe.io/docs/ (A-Frame 1.8.0 is bundled with this project).'
  ];

  function reportSections(f) {
    const kb = f.kb, lx = f.lex, tr = f.tests, S = [];
    const fileTable = T(f.areas.map(a => [a.area, a.files, a.lines]), ['Area', 'Files', 'Lines']);
    const catRows = Object.keys(kb.byCategory).sort().map(c => [c, kb.byCategory[c]]);
    const ruleRows = kb.rules.map(r => [r.id, r.name, r.type, r.group, r.type === 'score' ? r.cf.toFixed(2) : '-', r.priority, r.specificity]);
    const testRows = tr ? tr.groups.map(gr => [gr.name, gr.tests.filter(t => t.pass).length + ' / ' + gr.tests.length]) : [];

    S.push(['Executive summary',
`This project is a browser-only web application that analyses SMS messages for M-Pesa and mobile-money social-engineering fraud (Case Study B2). A message is processed by an eight-stage Natural Language Processing pipeline, then by a forward-chaining expert system that applies ${kb.total} IF-THEN rules with Certainty Factors, and is classified as **Legitimate**, **Suspicious** or **High Risk** with a Fraud Certainty Score from 0 to 99 percent. Every result is accompanied by a plain-language explanation, the rules that fired, the evidence that was suppressed, and answers to the fifteen security analysis questions in the specification.

The system is implemented in HTML5, CSS3 and JavaScript (ES6+) with JSON data files and A-Frame ${f.aframe} for a 3D Security Operations Centre. There is no server, no external NLP or cloud API and no account system: all processing happens in the browser, and history and rule edits are stored in the browser's localStorage only.

The knowledge base contains ${kb.score} scoring rules and ${kb.derive} derivation rules; the lexicon holds ${lx.terms} weighted terms in ${lx.cats} categories (English, Kiswahili and Sheng). ${tr ? 'The automated test suite executed ' + tr.totals.tests + ' tests when this report was generated: ' + tr.totals.passed + ' passed and ' + tr.totals.failed + ' failed.' : 'The automated test suite had not been run when this report was generated, so no test results are quoted.'}

The evaluation data are small and developer-authored (${f.samples.n} sample messages and ${f.cases.n} independent cases). The results therefore show that the implementation behaves as designed on those messages; they are **not** an estimate of accuracy on real traffic.`]);

    S.push(['Problem statement and case study',
`Mobile-money fraud in Kenya relies heavily on SMS social engineering: fake "reversal" requests claiming money was sent by mistake, fraudulent Fuliza limit upgrades, impersonated customer care, requests for a PIN or one-time code, USSD strings that redirect calls, and links to look-alike sites. These messages succeed by combining a believable brand voice with pressure (urgency, threats, secrecy).

Case Study B2 asks for a system that takes a message, extracts what it contains (numbers, codes, links, USSD), measures the linguistic pressure, reasons over explicit rules, and explains its conclusion. A rule-based and explainable design suits this task because a person must be able to see why a message was flagged, and because the behaviours involved (asking for a PIN, claiming a reversal) are well described by compound conditions rather than by statistical patterns that need large labelled corpora.`]);

    S.push(['Objectives and scope',
`**Objectives.** (1) Implement a client-side NLP pipeline with the stages required by the specification. (2) Encode fraud knowledge as at least 25 compound IF-THEN rules in a separate JSON knowledge base executed by a separate inference engine with explicit conflict resolution. (3) Classify into three classes with a transparent certainty calculation. (4) Explain every result. (5) Provide a 3D demonstration, an interactive knowledge-base explorer, a history and dashboard, an automated test module and a documentation generator.

**In scope.** Analysis of the text of a single SMS plus an optional sender ID; English, Kiswahili and Sheng vocabulary; local history; rule editing in the browser.

**Out of scope.** Verifying that a sender ID or number is genuine (sender IDs can be spoofed and the system has no carrier access); contacting numbers; opening links; reading the phone's inbox; any server-side protection; and learning from data. The system never asks for, stores or transmits a real PIN or one-time code.`]);

    S.push(['Requirements traceability',
`The table maps the specification requirements to where they are implemented. Test evidence is in section 22.

` + T([
      ['Client-side NLP pipeline, 8 stages', 'core/NLPEngine.js, EntityExtractor.js, Stemmer.js, NgramAnalyzer.js', 'Group 1-7 tests'],
      ['Separate knowledge base, 25+ compound rules', 'data/kb.json (' + kb.total + ' rules)', 'Group 8 tests'],
      ['Separate inference engine, conflict resolution', 'core/InferenceEngine.js', 'Group 9 tests'],
      ['Certainty calculation and classification', 'core/FraudScorer.js', 'Group 10-11 tests'],
      ['Explainable NLP, 15 security questions', 'core/XAIEngine.js, assets/js/report-view.js', 'Group 12 tests'],
      ['3D demonstration (A-Frame)', 'aframe/, soc.html', 'Group 15 tests (state mapping); rendering checked manually'],
      ['Sample library, 10 categories, labelled fictional', 'data/sample-messages.json', 'Group 8, 11'],
      ['Dark and light theme, persisted', 'assets/css/app.css, assets/js/app.js', 'Manual check'],
      ['History, dashboard', 'modules/HistoryManager.js, history.html, dashboard.html', 'Group 14 tests'],
      ['Knowledge-base explorer with edit mode', 'knowledge-base.html, modules/KnowledgeBaseStore.js', 'Group 14 tests'],
      ['Testing module with real results', 'tests/TestSuite.js, tests.html', 'This suite'],
      ['Documentation generator / Project Builder', 'documentation.html, modules/DocumentationGenerator.js', 'Group 16 tests (ZIP and exports)'],
      ['Safeguards (no PIN requests, no link opening, escaping)', 'Throughout; see section 21', 'Group 13 tests']
    ], ['Requirement', 'Implementation', 'Evidence'])]);

    S.push(['System architecture',
`The application is a static multi-page site. Each page loads the same layered modules: data, NLP layer, reasoning layer, modules, presentation. Pages communicate only through localStorage and URL parameters.

![System architecture](diagrams/architecture.svg)

Source size by area (counted from the project files when this report was generated):

${fileTable}
Each core file is written as a UMD-style module: it attaches to \`window.SMSFD\` in the browser and to \`module.exports\` in Node, which allows the same code to be unit-tested in Node and run in the browser unchanged.`]);

    S.push(['Technology stack',
T([
      ['HTML5 / CSS3', 'Semantic pages, CSS custom properties for two themes, responsive grid, print stylesheet'],
      ['JavaScript ES6+', 'No framework and no build step for the application; classes, modules by namespace, Map and Set'],
      ['JSON', 'Lexicon, knowledge base, sample messages, test cases'],
      ['A-Frame ' + f.aframe, 'Bundled locally in assets/js/vendor so that the 3D page works offline; all 3D text is drawn on canvas textures'],
      ['localStorage', 'Theme, history, edited knowledge base, last input'],
      ['Node (optional)', 'Only for tests/run-node.js and tools/build-bundle.js; not needed to use the application']
    ], ['Technology', 'Use']) + `
No external NLP service, cloud API, web font or CDN is used at run time.`]);

    S.push(['Data design and data structures',
`**Lexicon (data/lexicon.json).** ${lx.cats} categories of weighted terms. Each entry is \`[term, weight, language]\` with weight 0 to 1. Further sections hold abbreviation and Kiswahili/Sheng normalisation maps, stop-words, negation words and exceptions, Kiswahili verb roots and endings, official sender IDs, shortcodes, phones and domains, known USSD codes, URL shorteners, suspicious top-level domains, and ${f.patternCount} fraud and genuine prototype messages for the similarity stage.

**Knowledge base (data/kb.json).** An object with \`meta\` (version, thresholds, design principles), \`groups\` (evidence groups) and \`rules\`. A rule has: \`id\`, \`name\`, \`category\`, \`group\`, \`priority\`, \`enabled\`, \`cf\`, \`description\`, \`explanation\`, \`conditions\` and \`action\`. Conditions form a tree of \`all\`, \`any\`, \`not\` and atoms \`{fact, op, value}\`. Actions are either \`derive\` (assert facts) or \`score\` (classification, technique).

**Analysis record.** \`AnalysisManager.analyze\` returns one object holding id, timestamp, source, knowledge-base signature, input, classification, score, confidence, and the full \`nlp\`, \`inference\` and \`xai\` results. A compact projection of it is saved to history (maximum 500 records).

See DATA_STRUCTURES.md for field-level detail.`]);

    S.push(['NLP pipeline overview',
`\`NLPEngine.analyze(text, {sender, category})\` runs eight stages in order and records the time each takes:

` + T(f.stages.map(s => [s.id, s.name, s.detail]), ['#', 'Stage', 'Description (from the engine)']) + `
![NLP pipeline](diagrams/pipeline.svg)

Entities are extracted from the raw text first and replaced by placeholder tokens (\`<txn> <phone> <paybill> <till> <amount> <url> <ussd> <date> <time>\`) so that digits and URLs do not pollute the vocabulary, while character offsets are kept so that findings can be highlighted in the original message.`]);

    S.push(['Normalisation and tokenisation',
`Normalisation lower-cases the text, expands common SMS abbreviations (for example "pls", "ur"), maps Kiswahili and Sheng variants to canonical forms, and de-obfuscates brand names written with look-alike characters ("M-P3sa" is read as "mpesa"). The tokeniser then splits the text into word and boundary tokens, each with its raw form, normalised form, stem, type and start/end offsets. Sentence count is the number of sentences that contain at least one word (a defect that over-counted a trailing full stop was found by the unit tests and fixed).`]);

    S.push(['Stop-word handling and stemming',
`English and Kiswahili stop-word lists are marked on the tokens rather than deleted, so offsets stay valid. Negation words are deliberately preserved because they change meaning ("Safaricom will never ask for your PIN" is the opposite of a PIN request). Articles (a, an, the) are skipped when matching multi-word phrases, so "Pay a Ksh 150 fee" matches the same phrase as "pay Ksh 150 fee".

English words are stemmed with the Porter (1980) algorithm. Kiswahili words are analysed by a rule-based morphological analyser that strips subject and tense prefixes and verb endings against a list of known verb roots (for example "ninatuma" gives the root "tuma", send). Lexicon phrases are matched in stem space, so inflected forms such as "blocked" and "blocking" match "block".`]);

    S.push(['Named entity recognition',
`Entities are found with regular expressions and then validated and classified by rules, in priority order so that overlapping matches resolve deterministically: USSD codes, URLs, phone numbers (07xx, 01xx and +254 forms), M-Pesa transaction codes, Paybill and Till numbers, amounts (Ksh), dates and times.

Beyond extraction, the extractor analyses what it finds: whether a transaction code has the expected ten-character format; whether a URL uses a shortener, a suspicious top-level domain, a brand keyword on an unofficial domain, or a domain within a small edit distance (Levenshtein) of an official one; whether a USSD string is a known code, embeds a phone number, or is a call-forwarding string; and whether the sender is an official sender ID or an ordinary mobile number. These become facts such as \`ent.url_shortener\` and \`sender.personal\`.`]);

    S.push(['N-gram analysis',
`Bigrams and trigrams are generated over the stemmed content stream, and the lexicon's multi-word terms are indexed by n-gram length so that phrases of up to several words are matched in one pass. Each match carries the category and weight of its lexicon entry. Overlapping hits are resolved so the longest match wins, and hits inside a negated span are neutralised and reported separately. Per-category scores combine hits with a probabilistic OR (noisy-OR): \`1 - product(1 - w_i)\`, which is monotonic in the number of hits and bounded by 1.`]);

    S.push(['Fuzzy urgency and coercion scoring',
`Urgency and coercion are scored as fuzzy quantities in [0, 1] from the weighted lexicon hits (noisy-OR over non-overlapping hits). They are then fuzzified into low, medium and high membership degrees with overlapping triangular/trapezoidal membership functions (after Zadeh, 1965). A combined **pressure** value is \`clamp(0.5u + 0.5c + 0.5 min(u, c))\`, which rewards messages that are both urgent and coercive. Rules read these values as facts (for example \`fuzzy.urgency >= 0.6\`), and the \`scaleBy\` option of a rule lets its Certainty Factor scale with the fuzzy value.`]);

    S.push(['Similarity analysis',
`The message is compared with ${f.patternCount} prototype messages (fraud patterns F01-F14 and genuine patterns L01-L05, written for this project with placeholder tokens) using TF-IDF vectors and cosine similarity (Salton and Buckley, 1988). The engine reports the best fraud similarity, the best genuine similarity and their margin, plus the top three matching prototypes. Similarity is deliberately a weak signal: the rules that use it have a Certainty Factor of at most 0.40, so template similarity alone cannot produce a High Risk result.`]);

    S.push(['Knowledge base design',
`The knowledge base has **${kb.total} rules**: ${kb.derive} derivation rules that build intermediate signals (for example "a credential is being requested", "the sender is not official") and ${kb.score} scoring rules (${kb.pos} fraud evidence, ${kb.neg} genuine evidence). ${kb.compound} of the ${kb.total} rules have two or more conditions. Rules are grouped by category as follows:

${T(catRows, ['Category', 'Rules'])}
**Design principles** (stored in \`kb.meta.designPrinciples\`): suspicious-class rules have CF of 0.60 or less and high-risk-class rules 0.75 or more, so one rule cannot jump a class by itself; weak contextual evidence is capped at CF 0.40, so any two such rules together stay below the High Risk threshold; evidence about the same behaviour is placed in one group so that overlapping rules are not added together; and rules that detect credential theft or USSD hijacking are marked *critical*.

The complete rule table:

${T(ruleRows, ['ID', 'Name', 'Type', 'Group', 'CF', 'Priority', 'Conditions'])}
KB_RULES.md documents each rule in IF-THEN form with its explanation text.`]);

    S.push(['Inference engine and conflict resolution',
`The engine is a forward-chaining production system in a separate file (\`core/InferenceEngine.js\`). Working memory is the fact set produced by the NLP layer. In each cycle the engine builds the conflict set of enabled rules whose conditions hold and that have not yet fired, picks one by the **conflict-resolution strategy**, fires it, and repeats until the conflict set is empty. Derivation rules assert new facts that later rules can use.

The strategy, applied in this order, is: (1) **refraction** - a rule fires at most once; (2) **priority** - higher priority first (derivation rules 100 and above, scoring rules 50); (3) **specificity** - the rule with more atomic conditions first; (4) **absolute Certainty Factor** - larger |CF| first; (5) rule id for a deterministic final tie-break. Every cycle is recorded in a trace, and each conflict (several eligible rules) is recorded with the selected rule and the deferred ones, so the explanation can show it.

![Inference flow](diagrams/inference.svg)

A second kind of conflict is handled when scoring: rules in the same evidence group are alternatives, so only the strongest counts and the others are listed as suppressed with the reason.`]);

    S.push(['Certainty factor calculation',
`The score is calculated by \`core/FraudScorer.js\` as follows.

1. The effective CF of each fired scoring rule is its CF, multiplied by a fuzzy scale factor if the rule declares one.
2. Within each group only the rule with the largest |CF| counts (ties: specificity, priority, id).
3. Positive (fraud) group winners are combined with the MYCIN rule for same-sign evidence (Shortliffe and Buchanan, 1975): \`CF(a, b) = a + b(1 - a)\`. Negative (genuine) winners are combined the same way on their magnitudes.
4. If a *critical* rule fired, the genuine evidence is reduced by 60 percent so that reassuring wording cannot mask credential theft.
5. Mixed evidence is combined as \`CF = (P - N) / (1 - min(P, N))\`.
6. The Fraud Certainty Score is \`min(99, round(100 x max(0, CF)))\`. The cap expresses that a rule-based system is never completely certain.
7. Classification uses the thresholds in \`kb.meta.thresholds\`: **${kb.thresholds.suspicious}** or more is Suspicious and **${kb.thresholds.highRisk}** or more is High Risk.

**Worked example (computed by the tests).** Two weak rules of CF 0.40 in different groups combine to 0.40 + 0.40 x 0.60 = 0.64, which is 64 percent, below the High Risk threshold of 65 percent. This is the property the 0.40 cap is designed to guarantee, and the test "weak evidence cannot reach High Risk on its own" checks it.`]);

    S.push(['Explainable NLP',
`\`XAIEngine.explain\` turns the engine output into: a one-paragraph summary; the techniques identified (for example credential harvesting under pressure); a list of reasons that each cite a rule or a measured value; an influence table of the features that moved the score; recommendations; and **answers to the fifteen security analysis questions**. Each answer is built from the analysis record and carries a \`supported\` flag and its evidence, so an answer is never given without something in the record to support it. If the evidence does not support a claim, the answer says so.

The system also reports a **confidence** value, separate from the score: \`clamp(0.40 + 0.40 x margin + 0.10 x corroboration + 0.10 x context, 0.20, 0.98)\`, where margin is how far the score lies inside its class (from the nearest threshold, scaled to 0-1), corroboration is the number of independent evidence groups supporting a fraud class divided by 3 (capped at 1; for Legitimate it is 1 only if genuine evidence was found), and context is 0.5 if a sender was supplied plus 0.5 if the message has at least 8 tokens. An **inconclusive** flag is raised, with reasons, when the evidence is weak or contradictory, so that the interface can say so instead of presenting a confident label.

Recommendations never tell the user to reply to the sender, call a number in the message, open a link or share a PIN or code. They point to official channels (the customer-care contact printed on the SIM pack or shown in the official app or website, the official M-Pesa menu for checking statements, and Safaricom's published scam-reporting short code) and to not acting under time pressure. Users should confirm current official contact details themselves, because this system does not look them up.`]);

    S.push(['3D Security Operations Centre',
`The 3D page (\`soc.html\`) builds a room with A-Frame ${f.aframe}: a main analysis monitor, an interactive phone showing the message with highlighted findings, a row of eight pipeline nodes that animate stage by stage, orbiting markers for extracted entities and phrases, two threat gauges (score and confidence), a knowledge-base reasoning panel, an explainable-AI panel, and an alarm light and floor ring that take the colour of the risk class (green, amber, red).

![3D data binding](diagrams/threed.svg)

All data come from the real analysis record through \`SceneState.fromRecord\`, a pure function that is unit-tested in Node. All text in the scene is drawn onto canvas textures, so no web font or CDN is needed. Viewpoint buttons move the camera to named positions; WASD and mouse-look work on desktop and touch drag on mobile. If WebGL is unavailable, the page shows a message and a text summary of what the scene would show. Rendering itself cannot be asserted by the Node tests; it was checked in a headless browser (see section 22).`]);

    S.push(['User interface and accessibility',
`The interface uses a solid-colour design system with no gradients and no emoji: deep navy and charcoal for the dark theme, white and light grey for the light theme, one professional blue accent, and red, amber and green reserved for High Risk, Suspicious and Legitimate. The theme toggle is a labelled text control; the choice is stored in localStorage and applied before first paint to avoid a flash. Layouts are responsive (single column on phones, multi-column on wider screens), controls have visible focus outlines and labels, risk classes are always shown with text as well as colour, dynamic regions use \`aria-live\`, there is a skip link, and a print stylesheet supports saving reports as PDF.`]);

    S.push(['Security, privacy and safeguards',
`- **Untrusted input.** The SMS text is treated as untrusted. All dynamic output is inserted with \`textContent\` or escaped (\`ReportGenerator.esc\`); the generated HTML report escapes the message. Tests check that markup in a message does not appear unescaped.
- **No actions on the message.** The system never fetches a URL, opens a link, dials a number, sends a message or starts a transaction. Test group 13 checks that analysis performs no network call.
- **No real credentials.** The interface asks users not to paste real PINs or codes; the system never asks for them. It also does not write message text to the console.
- **Privacy and storage.** History and edited rules are stored in localStorage, which is unencrypted, readable by anyone with access to the browser profile, specific to one browser and cleared with site data. Nothing leaves the device.
- **Administrator mode.** The knowledge-base editor's administrator switch is a convenience, not authentication: a browser-only application cannot enforce access control, and the page says so. Edits change only the local copy.
- **Simulation versus reality.** The sample messages are fictional and clearly labelled. The system does not claim to protect devices or to provide any server-side security.`]);

    S.push(['Testing and evaluation',
tr ? `The test suite (\`tests/TestSuite.js\`) is shared by the Node runner and the in-browser Tests page. It was run when this report was generated, and the figures below are those results, not typed-in values.

**${tr.totals.passed} of ${tr.totals.tests} tests passed** (${tr.totals.failed} failed) in ${tr.totals.groups} groups.

${T(testRows, ['Group', 'Passed'])}
**Classification data sets.** The ${f.samples.n}-message sample library (${f.samples.dist}) and the ${f.cases.n}-case independent set (${f.cases.dist}) are developer-authored. ${f.samplesMatch}

**Calibration history (honest account).** The first run of the sample library, before any tuning, matched ${f.hist.s1} messages, and the first run of the independent cases matched ${f.hist.c1}. The failures led to concrete changes: a genuine OTP-delivery message was over-flagged because "verification" counted as a request to verify, so the verify threshold was raised; a promotion from a personal number was missed because "safaricom promotion" was in the official-voice list, so it was removed; a phrase with an article ("Pay a Ksh 150") was missed, so articles are now skipped in matching; and two weak rules combined to a High Risk score, so weak rules were capped at CF 0.40. The current all-pass results are therefore **after tuning on the same sets**, which means they measure consistency with the developer's labels and are optimistic as evidence of generalisation.

**Not measured.** Accuracy, precision and recall on real messages; robustness against messages written to evade the lexicon; and performance on devices other than the one used for development. ${f.coverage ? 'Code coverage was measured with c8 on the Node runner (core, modules and the 3D state mapper): ' + (/All files\s*\|\s*([\d.]+)\s*\|\s*([\d.]+)\s*\|\s*([\d.]+)\s*\|\s*([\d.]+)/.exec(f.coverage) ? (m => m[1] + ' percent of statements, ' + m[2] + ' percent of branches, ' + m[3] + ' percent of functions')(/All files\s*\|\s*([\d.]+)\s*\|\s*([\d.]+)\s*\|\s*([\d.]+)\s*\|\s*([\d.]+)/.exec(f.coverage)) : 'see TEST_PLAN.md') + '. UI page scripts and most A-Frame components are not covered by automated tests.' : 'No coverage figure is stated because none was measured with this build.'}` : 'The suite had not been run when this report was generated. Open tests.html and run it; then regenerate this report so that it quotes real results.']);

    S.push(['Limitations and ethical considerations',
`- A rule-based system recognises what its authors anticipated. New scam wording, other languages and deliberate obfuscation can evade it, and unusual genuine messages can be flagged (false positives).
- The system cannot verify the sender: sender IDs and numbers can be spoofed, and it sees only the text supplied. A genuine-looking message from a spoofed ID can score low.
- A **Legitimate** result means "insufficient evidence of fraud", not "safe". The interface and the answers say so, and inconclusive cases are flagged.
- The lexicon and rules reflect the author's knowledge of Kenyan mobile-money scams at the time of writing; scam tactics change, so the knowledge base needs maintenance (the explorer supports editing).
- Test data are small and written by the developer. No real customer messages were used, which also avoids handling personal data.
- Users may over-trust a confident-looking score. This is why the system shows evidence, confidence and an inconclusive flag, and why recommendations are conservative.
- Browser storage is not private from other users of the same device profile.`]);

    S.push(['Conclusion, future work and references',
`The project delivers the required modules as a working browser application: an eight-stage NLP pipeline, a ${kb.total}-rule knowledge base executed by a separate forward-chaining engine with explicit conflict resolution, transparent certainty calculation, explanations with fifteen supported answers, a 3D operations centre, history and dashboard, a rule explorer, an automated test page and a documentation generator that works from the real code and results.

**Future work.** Evaluate on a larger, independently labelled and consented corpus; add precision and recall reporting; extend the lexicon from reported scam messages; add per-rule enable/disable analytics; support importing messages from a file; and consider a hybrid approach in which a trained classifier supplies a bounded extra piece of evidence to the rule engine while the explanations remain rule-based.

**References**

` + REFERENCES.map((r, i) => (i + 1) + '. ' + r).join('\n')]);

    return S;
  }

  function report(f) {
    const secs = reportSections(f);
    let md = '# Technical Report: M-Pesa and SMS Mobile Money Social-Engineering Phishing Detector\n\n' +
      '**Course:** COM 316 Assignment 2, Group B (NLP), Case Study B2\n\n**Group members**\n\n| Name | Registration No. |\n|---|---|\n| Laban Murimi | P101/4238G/24 |\n| Stanley Makanga | P101/4437G/23 |\n| Clement Mwangi | P101/4789G/24 |\n| Cornelius Musyoka | P101/4766G/24 |\n\n**Generated:** ' + f.date + ' (from the project source, knowledge base and test results)\n\n' +
      '## Contents\n\n' + secs.map((s, i) => (i + 1) + '. ' + s[0]).join('\n') + '\n\n';
    secs.forEach((s, i) => { md += '## ' + (i + 1) + '. ' + s[0] + '\n\n' + s[1] + '\n\n'; });
    return { md, sections: secs.length };
  }

  NS.DocContent = { report, reportSections, REFERENCES, T, pct, cls };
  if (typeof module !== 'undefined' && module.exports) module.exports = NS.DocContent;
})(typeof window !== 'undefined' ? window : globalThis);
