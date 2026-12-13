# Test Plan and Test Cases

## Scope and approach
Automated tests (`tests/TestSuite.js`) check each module against the specification's testing list: tokenisation, stop-words, stemming and normalisation, entity recognition, n-grams, urgency scoring, knowledge-base rule execution, conflict resolution, certainty calculation, classification, explainability, 3D integration and exports. They run in Node (`node tests/run-node.js`) and in the browser (tests.html). Visual and interaction aspects (themes, layout at phone width, 3D rendering) were checked manually in a headless browser and cannot be proven by the Node tests.

## Latest automated results
| Group | Tests | Passed | Failed |
|---|---|---|---|
| 1. Tokenization | 5 | 5 | 0 |
| 2. Stop-word handling | 4 | 4 | 0 |
| 3. Stemming and normalisation | 6 | 6 | 0 |
| 4. Named entity recognition | 10 | 10 | 0 |
| 5. N-gram analysis | 6 | 6 | 0 |
| 6. Fuzzy urgency and coercion scoring | 6 | 6 | 0 |
| 7. Similarity (TF-IDF cosine) | 2 | 2 | 0 |
| 8. Knowledge-base structure | 9 | 9 | 0 |
| 9. Inference engine and conflict resolution | 9 | 9 | 0 |
| 10. Certainty-factor calculation | 7 | 7 | 0 |
| 11. Classification (developer-authored sets) | 9 | 9 | 0 |
| 12. Explainability | 6 | 6 | 0 |
| 13. Security and safety | 6 | 6 | 0 |
| 14. History and knowledge-base storage | 7 | 7 | 0 |
| 15. 3D integration (scene state) | 6 | 6 | 0 |
| 16. Exports and packaging | 6 | 6 | 0 |

**Total: 104 of 104 passed.**

### 1. Tokenization

| Result | Test case | Detail |
|---|---|---|
| PASS | splits words and keeps character offsets |  |
| PASS | handles empty input without error |  |
| PASS | counts sentences |  |
| PASS | keeps entities as single placeholder tokens |  |
| PASS | handles very long input safely |  |

### 2. Stop-word handling

| Result | Test case | Detail |
|---|---|---|
| PASS | marks English stop-words |  |
| PASS | marks Kiswahili stop-words |  |
| PASS | content words exclude stop-words |  |
| PASS | negation words are not discarded as stop-words (never ask is neutralised) |  |

### 3. Stemming and normalisation

| Result | Test case | Detail |
|---|---|---|
| PASS | Porter stems English suffixes |  |
| PASS | Porter conflates inflections |  |
| PASS | Kiswahili verb root extraction |  |
| PASS | case and punctuation normalised |  |
| PASS | leet-speak brand de-obfuscation |  |
| PASS | SMS abbreviation expansion keeps content words |  |

### 4. Named entity recognition

| Result | Test case | Detail |
|---|---|---|
| PASS | extracts a valid M-Pesa transaction code |  |
| PASS | extracts phone numbers (07xx and +254) |  |
| PASS | extracts Ksh amounts |  |
| PASS | extracts and classifies shortened URLs |  |
| PASS | recognises official domain |  |
| PASS | extracts USSD codes |  |
| PASS | flags USSD call-forwarding string |  |
| PASS | Levenshtein distance is correct |  |
| PASS | look-alike domain detected |  |
| PASS | no false entities in plain text |  |

### 5. N-gram analysis

| Result | Test case | Detail |
|---|---|---|
| PASS | generates bigrams |  |
| PASS | generates trigrams |  |
| PASS | returns nothing when n exceeds length |  |
| PASS | noisy-OR combination |  |
| PASS | multi-word fraud phrase matched in message |  |
| PASS | n-gram frequency table produced |  |

### 6. Fuzzy urgency and coercion scoring

| Result | Test case | Detail |
|---|---|---|
| PASS | urgent message scores high urgency |  |
| PASS | calm message scores low urgency |  |
| PASS | scores bounded 0..1 |  |
| PASS | membership degrees sum within range |  |
| PASS | more evidence never lowers urgency (monotonic) |  |
| PASS | negated urgency not counted |  |

### 7. Similarity (TF-IDF cosine)

| Result | Test case | Detail |
|---|---|---|
| PASS | fraud-like text is closer to fraud prototypes |  |
| PASS | similarity within 0..1 |  |

### 8. Knowledge-base structure

| Result | Test case | Detail |
|---|---|---|
| PASS | at least 25 compound rules |  |
| PASS | rule IDs unique |  |
| PASS | every rule passes schema validation |  |
| PASS | scoring rules have CF in [-1,1] and non-zero |  |
| PASS | suspicious-class rules CF <= 0.60, high-risk CF >= 0.75 |  |
| PASS | both fraud and legitimate evidence rules exist |  |
| PASS | compound rules (at least 2 conditions) are the majority |  |
| PASS | sample library covers 10 or more categories |  |
| PASS | validator rejects malformed rule |  |

### 9. Inference engine and conflict resolution

| Result | Test case | Detail |
|---|---|---|
| PASS | forward chaining derives signals before scoring |  |
| PASS | each rule fires at most once (refraction) |  |
| PASS | conflict resolution orders by priority |  |
| PASS | specificity breaks priority ties |  |
| PASS | alternatives in one group: only strongest counts |  |
| PASS | disabled rules never fire |  |
| PASS | conflict trace is recorded |  |
| PASS | testRule reports per-condition results |  |
| PASS | condition evaluator supports all/any/not |  |

### 10. Certainty-factor calculation

| Result | Test case | Detail |
|---|---|---|
| PASS | MYCIN same-sign combination |  |
| PASS | combination is order independent |  |
| PASS | score is capped below 100 |  |
| PASS | no evidence gives score 0 and legitimate |  |
| PASS | thresholds map score to class |  |
| PASS | negative evidence lowers fraud score |  |
| PASS | weak evidence cannot reach High Risk on its own |  |

### 11. Classification (developer-authored sets)

| Result | Test case | Detail |
|---|---|---|
| PASS | sample library: every message matches its expected class | 26/26 match |
| PASS | independent cases: every message matches its expected class | 28/28 match |
| PASS | no legitimate message in either set is classed High Risk |  |
| PASS | no High Risk message in either set is classed Legitimate |  |
| PASS | all three classes are represented in test data |  |
| PASS | sender context changes outcome (genuine ID vs personal number) |  |
| PASS | deterministic: same input gives same result |  |
| PASS | empty and whitespace messages are rejected with a clear error (no crash) |  |
| PASS | non-English (Kiswahili) fraud message is flagged |  |

### 12. Explainability

| Result | Test case | Detail |
|---|---|---|
| PASS | confidence within bounds |  |
| PASS | 15 security analysis questions answered |  |
| PASS | reasons reference real fired rules |  |
| PASS | recommendations never ask for PIN/OTP or to contact the sender |  |
| PASS | inconclusive flag set when evidence is weak or conflicting |  |
| PASS | explanation of a legitimate message cites no fraud technique |  |

### 13. Security and safety

| Result | Test case | Detail |
|---|---|---|
| PASS | HTML in the message is escaped in HTML report |  |
| PASS | script tags escaped by ReportGenerator.esc |  |
| PASS | analysis never writes message text to console |  |
| PASS | URLs in messages are never fetched (no network in engines) |  |
| PASS | very long input does not hang (under 5 s) |  |
| PASS | history record omits full analysis internals |  |

### 14. History and knowledge-base storage

| Result | Test case | Detail |
|---|---|---|
| PASS | history add/query/remove round trip |  |
| PASS | history stats count classes |  |
| PASS | history is capped at MAX records |  |
| PASS | KB store rejects duplicate rule IDs |  |
| PASS | KB store add, disable and delete rule |  |
| PASS | KB signature changes when a rule changes |  |
| PASS | KB validation rejects a file with no rules array |  |

### 15. 3D integration (scene state)

| Result | Test case | Detail |
|---|---|---|
| PASS | scene state maps High Risk to red |  |
| PASS | scene state maps Legitimate to green |  |
| PASS | idle state used when no record |  |
| PASS | gauge angle is bounded |  |
| PASS | text wrapping respects width |  |
| PASS | text summary available for non-3D users |  |

### 16. Exports and packaging

| Result | Test case | Detail |
|---|---|---|
| PASS | Markdown report contains classification |  |
| PASS | JSON report parses |  |
| PASS | HTML report is a complete document |  |
| PASS | CRC-32 of "123456789" is CBF43926 |  |
| PASS | ZIP round trip preserves names and sizes |  |
| PASS | bundle text is valid JavaScript defining SMSFD_SOURCES |  |


## Classification data sets
- Sample library: 26 messages (7 Legitimate, 16 High Risk, 3 Suspicious).
- Independent cases: 28 messages (10 Legitimate, 15 High Risk, 3 Suspicious).
- At generation time 26 of 26 sample messages and 28 of 28 independent cases matched the expected class under the knowledge base in use.
- Both sets are developer-authored. The first-run results before tuning were 25 of 26 (samples) and 25 of 28 (independent cases); the present results come after fixing the causes of those failures, so they are optimistic and not an estimate of real-world accuracy.

The messages are available as test-cases.csv and test-cases.json in this folder.

## Coverage
Measured with the c8 coverage tool while the Node runner executed the suite (file tests/coverage-summary.txt):

```
Line/branch coverage measured with c8 (Node V8 coverage) while running: node tests/run-node.js
Files included: core/*, modules/* (except documentation generator files), aframe/components/scene-state.js.
Not measured: UI page scripts, A-Frame components other than scene-state, documentation generator modules. Measured on 2026-12-11.

------------------------|---------|----------|---------|---------|----------------------------------
File                    | % Stmts | % Branch | % Funcs | % Lines | Uncovered Line #s                
------------------------|---------|----------|---------|---------|----------------------------------
All files               |   97.25 |     83.8 |   90.78 |   97.25 |                                  
 aframe/components      |     100 |       75 |     100 |     100 |                                  
  scene-state.js        |     100 |       75 |     100 |     100 | 9-16,27,48,70-77                 
 core                   |   98.84 |    86.82 |   98.82 |   98.84 |                                  
  EntityExtractor.js    |   97.59 |     76.1 |     100 |   97.59 | 139,144-149                      
  FraudScorer.js        |     100 |    89.47 |     100 |     100 | 21,58,75-85                      
  InferenceEngine.js    |   95.05 |    79.13 |   88.88 |   95.05 | 59,72-79                         
  NLPEngine.js          |     100 |    89.11 |     100 |     100 | ...7,383-384,398-399,403-405,415 
  NgramAnalyzer.js      |     100 |    83.33 |     100 |     100 | 9,16,38,44-46,89                 
  Stemmer.js            |     100 |    92.85 |     100 |     100 | 11,31,44-45,50,94-96,136         
  XAIEngine.js          |     100 |    92.44 |     100 |     100 | ...85,89,116,120,124,167,176-183 
 modules                |   91.25 |    65.43 |   76.47 |   91.25 |                                  
  AnalysisManager.js    |     100 |    70.37 |     100 |     100 | 9-10,20,28,46,53,77              
  HistoryManager.js     |   89.61 |    55.55 |   73.33 |   89.61 | 23-26,43-46                      
  KnowledgeBaseStore.js |   68.33 |    66.66 |      40 |   68.33 | 19-27,30-31,41-45,52-54          
  ReportGenerator.js    |     100 |    59.25 |     100 |     100 | 8-14,19-31,45-46,54,58,60-63,80  
  SourceCodeExporter.js |   92.45 |    83.33 |   81.81 |   92.45 | 94-101                           
------------------------|---------|----------|---------|---------|----------------------------------
```

Coverage here means lines and branches executed by the tests; it does not mean the behaviour is verified for every input.

## Known gaps
No tests on real messages; no tests of adversarial evasion; 3D rendering is not asserted automatically; localStorage behaviour in private windows is only partly tested.
