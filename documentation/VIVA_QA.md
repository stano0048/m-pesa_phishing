# Viva Preparation: Questions and Answers

These answers describe this implementation. Use them to rehearse, then explain in your own words.

**1. Why a rule-based expert system rather than machine learning?** The task needs explanations a person can check, and there is no large labelled corpus of Kenyan mobile-money SMS available to this project. Compound IF-THEN rules express behaviours such as "asks for a PIN from a non-official sender under time pressure", and every result can be traced to rules. The limitation is that it detects only what its author anticipated.

**2. List the eight NLP stages.** Text normalisation; Tokenisation; Stop-word filtering; Stemming and morphology; Named entity recognition; N-gram feature extraction; Fuzzy urgency and coercion; Similarity and classification features.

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

**13. How does similarity work?** TF-IDF cosine similarity against 19 fraud and genuine prototype messages written for the project. It is a weak signal by design.

**14. What does the confidence value mean and how does it differ from the score?** The score is the strength of fraud evidence; confidence is how well supported the conclusion is (distance from the class boundary, number of corroborating groups, available context). An inconclusive flag is raised for weak or contradictory evidence.

**15. How do you explain a decision to a user?** The report shows the summary, reasons citing rules, the highlighted entities and phrases, the influence table, the fired and suppressed rules and the 15 answers, each marked as supported by evidence.

**16. What are the main limitations?** Spoofable senders, a developer-written lexicon, small developer-authored test sets, no real-world accuracy measurement, and unencrypted browser-local storage.

**17. Is the evaluation reliable?** Only as a consistency check. The sets were written by the developer and were used while tuning (first run 25 of 26 and 25 of 28 before fixes), so the all-pass result must not be read as accuracy.

**18. How do you protect against malicious input?** Text is inserted with textContent or escaped; reports escape the message; no link is opened or fetched; no network calls are made by the engines; very long inputs are bounded and tested for time.

**19. How is the 3D scene connected to the analysis?** SceneState.fromRecord maps the real record to colours, gauge angles, markers and text; SMSFD3D.setRecord updates every element through a soc-state event. Nothing is scripted independently of the analysis.

**20. Why is the administrator mode not secure?** The app runs entirely in the browser with no server, so any user of the browser can enable it. The page states this.

**21. What would you do next?** Collect a larger, consented, independently labelled corpus; report precision and recall; expand the lexicon from reported scams; and consider a classifier that supplies one bounded piece of evidence to the rule engine.

**22. How would you add a new scam type?** Add vocabulary to the lexicon, add a derivation rule for the new behaviour if needed, add a scoring rule with a CF that respects the design principles, add sample and test messages, and run the tests.
