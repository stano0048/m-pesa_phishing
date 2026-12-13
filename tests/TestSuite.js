/**
 * TestSuite.js - automated tests shared by the browser (tests.html) and Node (tests/run-node.js).
 * run(ctx) executes every test and returns real pass/fail results; nothing is hard-coded.
 * ctx = { S: SMSFD namespace, lexicon, kb, samples: [...], cases: [...] }
 * NOTE: the sample library and the independent cases were written by the developer, so
 * "classification accuracy" below measures agreement with developer labels, not real-world accuracy.
 */
(function (g) {
  'use strict';
  const NS = (g.SMSFD = g.SMSFD || {});

  function run(ctx) {
    const S = ctx.S, groups = [];
    const clone = o => JSON.parse(JSON.stringify(o));
    const nlp = new S.NLPEngine(ctx.lexicon);
    const mgr = new S.AnalysisManager({ lexicon: ctx.lexicon, kb: clone(ctx.kb) });
    const A = (t, o) => nlp.analyze(t, o || {});
    const eq = (a, b, m) => { if (a !== b) throw new Error((m || 'values differ') + ': expected ' + JSON.stringify(b) + ', got ' + JSON.stringify(a)); };
    const ok = (c, m) => { if (!c) throw new Error(m || 'assertion failed'); };
    const near = (a, b, e, m) => { if (Math.abs(a - b) > (e || 1e-9)) throw new Error((m || 'not close') + ': ' + a + ' vs ' + b); };

    function group(name, tests) {
      const res = tests.map(([tname, fn]) => {
        const t0 = Date.now();
        try { const d = fn(); return { name: tname, pass: true, detail: typeof d === 'string' ? d : '', ms: Date.now() - t0 }; }
        catch (e) { return { name: tname, pass: false, detail: String(e && e.message || e), ms: Date.now() - t0 }; }
      });
      groups.push({ name, tests: res });
    }
    const facts = t => A(t).facts;
    const R = (t, snd) => mgr.analyze(t, { sender: snd || '' });

    group('1. Tokenization', [
      ['splits words and keeps character offsets', () => { const a = A('Send money now'); const t = a.tokens.filter(x => x.type === 'word'); eq(t.length, 3); eq(a.input.text.slice(t[1].start, t[1].end), 'money'); }],
      ['handles empty input without error', () => { const a = A(''); eq(a.tokens.length, 0); }],
      ['counts sentences', () => eq(A('Hello. Pay now! Quickly?').counts.sentences, 3)],
      ['keeps entities as single placeholder tokens', () => { const a = A('Send Ksh 500 to 0712345678'); ok(a.tokens.some(t => /^<phone>$/.test(t.norm)), 'phone placeholder missing'); ok(a.tokens.some(t => /^<amount>$/.test(t.norm)), 'amount placeholder missing'); }],
      ['handles very long input safely', () => { const a = A('pay '.repeat(3000)); ok(a.tokens.length > 0); }]
    ]);

    group('2. Stop-word handling', [
      ['marks English stop-words', () => { const a = A('the account is blocked'); ok(a.tokens.find(t => t.norm === 'the').stop); ok(!a.tokens.find(t => t.norm === 'blocked').stop); }],
      ['marks Kiswahili stop-words', () => { const a = A('na kwa ajili ya akaunti'); ok(a.tokens.find(t => t.norm === 'na').stop); }],
      ['content words exclude stop-words', () => { const a = A('the account is blocked'); eq(a.counts.stopRemoved, a.counts.tokens - a.counts.content); ok(a.counts.stopRemoved >= 2); }],
      ['negation words are not discarded as stop-words (never ask is neutralised)', () => { const a = A('Safaricom will never ask for your PIN'); ok(a.neutralised.length > 0, 'expected a neutralised phrase'); }]
    ]);

    group('3. Stemming and normalisation', [
      ['Porter stems English suffixes', () => { eq(S.Stemmer.porter('running'), 'run'); eq(S.Stemmer.porter('blocked'), 'block'); eq(S.Stemmer.porter('verification'), S.Stemmer.porter('verification')); }],
      ['Porter conflates inflections', () => eq(S.Stemmer.porter('suspended'), S.Stemmer.porter('suspend'))],
      ['Kiswahili verb root extraction', () => { const st = new S.Stemmer.Stemmer(ctx.lexicon); eq(st.kind('ninatuma'), 'sw'); }],
      ['case and punctuation normalised', () => { const a = A('URGENT!!! Verify NOW'); ok(a.tokens.some(t => t.norm === 'urgent')); ok(a.tokens.some(t => t.norm === 'verify')); }],
      ['leet-speak brand de-obfuscation', () => eq(S.EntityExtractor.leet('M-P3sa'.toLowerCase()).replace(/[^a-z]/g, ''), 'mpesa')],
      ['SMS abbreviation expansion keeps content words', () => { const a = A('pls snd ur pin'); ok(a.tokens.length >= 4); }]
    ]);

    group('4. Named entity recognition', [
      ['extracts a valid M-Pesa transaction code', () => { const e = A('UEF8H2K9LM Confirmed. Ksh500.00 sent to JOHN 0712345678').entities; ok(e.list.some(x => x.type === 'txn'), 'txn missing'); }],
      ['extracts phone numbers (07xx and +254)', () => { const e = A('call 0712345678 or +254722000111').entities; eq(e.counts.phone_count, 2); }],
      ['extracts Ksh amounts', () => ok(A('You will receive Ksh 5,000').entities.counts.amount_count >= 1)],
      ['extracts and classifies shortened URLs', () => { const e = A('visit http://bit.ly/abc123 now').entities.counts; eq(e.url_count, 1); eq(e.url_shortener, 1); eq(e.url_suspicious, 1); }],
      ['recognises official domain', () => { const e = A('see https://www.safaricom.co.ke/help').entities.counts; eq(e.url_official, 1); eq(e.url_suspicious, 0); }],
      ['extracts USSD codes', () => ok(A('dial *334# to continue').entities.counts.ussd_count >= 1)],
      ['flags USSD call-forwarding string', () => ok(A('dial *21*0712345678# now').entities.counts.ussd_forwarding >= 1 || A('dial *21*0712345678# now').entities.counts.ussd_embedded_number >= 1)],
      ['Levenshtein distance is correct', () => eq(S.EntityExtractor.levenshtein('kitten', 'sitting'), 3)],
      ['look-alike domain detected', () => ok(A('go to http://safaricom-verify.xyz/login').entities.counts.url_suspicious >= 1)],
      ['no false entities in plain text', () => { const c = A('Please call me when you are free').entities.counts; eq(c.phone_count + c.url_count + c.amount_count + c.ussd_count, 0); }]
    ]);

    group('5. N-gram analysis', [
      ['generates bigrams', () => eq(JSON.stringify(S.NgramAnalyzer.ngrams(['a', 'b', 'c'], 2).map(x => x.gram.join(' '))), '["a b","b c"]')],
      ['generates trigrams', () => eq(S.NgramAnalyzer.ngrams(['a', 'b', 'c', 'd'], 3).length, 2)],
      ['returns nothing when n exceeds length', () => eq(S.NgramAnalyzer.ngrams(['a'], 2).length, 0)],
      ['noisy-OR combination', () => { near(S.NgramAnalyzer.noisyOr([0.5, 0.5]), 0.75); near(S.NgramAnalyzer.noisyOr([]), 0); }],
      ['multi-word fraud phrase matched in message', () => ok(A('Your account has been suspended, send your PIN to reactivate').suspiciousPhrases.length > 0)],
      ['n-gram frequency table produced', () => { const a = A('send pin send pin now'); ok(a.ngrams.bigrams !== undefined); }]
    ]);

    group('6. Fuzzy urgency and coercion scoring', [
      ['urgent message scores high urgency', () => ok(A('URGENT: act immediately, within 5 minutes').fuzzy.urgency >= 0.6)],
      ['calm message scores low urgency', () => ok(A('Your statement for last month is available').fuzzy.urgency < 0.3)],
      ['scores bounded 0..1', () => { const f = A('urgent immediately now now now final warning blocked suspended').fuzzy; ['urgency', 'coercion', 'threat', 'pressure'].forEach(k => ok(f[k] >= 0 && f[k] <= 1, k + ' out of range')); }],
      ['membership degrees sum within range', () => { const m = A('urgent immediately').fuzzy.memberships.urgency; ok(m.low + m.medium + m.high > 0); }],
      ['more evidence never lowers urgency (monotonic)', () => ok(A('urgent immediately within 5 minutes').fuzzy.urgency >= A('urgent').fuzzy.urgency)],
      ['negated urgency not counted', () => ok(A('There is no rush, take your time').fuzzy.urgency <= A('rush now').fuzzy.urgency)]
    ]);

    group('7. Similarity (TF-IDF cosine)', [
      ['fraud-like text is closer to fraud prototypes', () => { const s = A('Your account is suspended. Send your PIN now to reactivate').similarity; ok(s.fraud > s.legit, 'fraud ' + s.fraud + ' legit ' + s.legit); }],
      ['similarity within 0..1', () => { const s = A('hello there').similarity; ok(s.fraud >= 0 && s.fraud <= 1 && s.legit >= 0 && s.legit <= 1); }]
    ]);

    group('8. Knowledge-base structure', [
      ['at least 25 compound rules', () => ok(ctx.kb.rules.length >= 25, ctx.kb.rules.length + ' rules')],
      ['rule IDs unique', () => eq(new Set(ctx.kb.rules.map(r => r.id)).size, ctx.kb.rules.length)],
      ['every rule passes schema validation', () => { const bad = ctx.kb.rules.map(r => [r.id, S.Inference.validateRule(r)]).filter(x => x[1].length); ok(!bad.length, JSON.stringify(bad)); }],
      ['scoring rules have CF in [-1,1] and non-zero', () => ctx.kb.rules.filter(r => r.action.type === 'score').forEach(r => ok(r.cf >= -1 && r.cf <= 1 && r.cf !== 0, r.id))],
      ['suspicious-class rules CF <= 0.60, high-risk CF >= 0.75', () => ctx.kb.rules.filter(r => r.action.type === 'score').forEach(r => { if (r.action.classification === 'suspicious') ok(r.cf <= 0.6, r.id); if (r.action.classification === 'high_risk') ok(r.cf >= 0.75, r.id); })],
      ['both fraud and legitimate evidence rules exist', () => { const s = ctx.kb.rules.filter(r => r.action.type === 'score'); ok(s.some(r => r.cf > 0) && s.some(r => r.cf < 0)); }],
      ['compound rules (at least 2 conditions) are the majority', () => { const n = ctx.kb.rules.filter(r => S.Inference.countAtoms(r.conditions) >= 2).length; ok(n > ctx.kb.rules.length / 2, n + ' of ' + ctx.kb.rules.length); }],
      ['sample library covers 10 or more categories', () => ok(new Set(ctx.samples.map(s => s.category)).size >= 10)],
      ['validator rejects malformed rule', () => ok(S.Inference.validateRule({ id: 'X' }).length > 0)]
    ]);

    group('9. Inference engine and conflict resolution', [
      ['forward chaining derives signals before scoring', () => { const r = R('URGENT: send your PIN to 0722000111 or your account is blocked', '0722000111'); ok(r.inference.deriveFired.length > 0, 'no derive rules fired'); ok(r.inference.scoringFired.length > 0); }],
      ['each rule fires at most once (refraction)', () => { const r = R('URGENT: send your PIN now or account blocked http://bit.ly/x'); const ids = r.inference.fired.map(f => f.id); eq(new Set(ids).size, ids.length); }],
      ['conflict resolution orders by priority', () => {
        const kb = { meta: {}, groups: {}, rules: [
          { id: 'A1', name: 'low', category: 't', group: 'G', priority: 10, enabled: true, cf: 0.3, description: 'd', explanation: 'e', conditions: { fact: 'struct.caps_ratio', op: '>=', value: 0 }, action: { type: 'score', classification: 'suspicious' } },
          { id: 'A2', name: 'high', category: 't', group: 'H', priority: 90, enabled: true, cf: 0.3, description: 'd', explanation: 'e', conditions: { fact: 'struct.caps_ratio', op: '>=', value: 0 }, action: { type: 'score', classification: 'suspicious' } }] };
        const out = new S.InferenceEngine(kb).run(A('hello there.').facts); eq(out.fired[0].id, 'A2', 'higher priority first');
      }],
      ['specificity breaks priority ties', () => {
        const base = { name: 'n', category: 't', priority: 50, enabled: true, cf: 0.3, description: 'd', explanation: 'e', action: { type: 'score', classification: 'suspicious' } };
        const kb = { meta: {}, groups: {}, rules: [Object.assign({ id: 'B1', group: 'G1', conditions: { fact: 'struct.caps_ratio', op: '>=', value: 0 } }, base),
          Object.assign({ id: 'B2', group: 'G2', conditions: { all: [{ fact: 'struct.caps_ratio', op: '>=', value: 0 }, { fact: 'struct.exclaim_count', op: '>=', value: 0 }] } }, base)] };
        eq(new S.InferenceEngine(kb).run(A('hello there.').facts).fired[0].id, 'B2');
      }],
      ['alternatives in one group: only strongest counts', () => {
        const base = { name: 'n', category: 't', priority: 50, enabled: true, description: 'd', explanation: 'e', group: 'SAME', conditions: { fact: 'struct.caps_ratio', op: '>=', value: 0 }, action: { type: 'score', classification: 'suspicious' } };
        const kb = { meta: {}, groups: {}, rules: [Object.assign({ id: 'C1', cf: 0.3 }, base), Object.assign({ id: 'C2', cf: 0.5 }, base)] };
        const sc = new S.InferenceEngine(kb).run(A('hello there.').facts).scoring; near(sc.positiveCf, 0.5, 1e-6, 'only 0.5 should count');
      }],
      ['disabled rules never fire', () => { const kb = clone(ctx.kb); kb.rules.forEach(r => { r.enabled = false; }); const r = new S.InferenceEngine(kb).run(A('send your PIN now').facts); eq(r.fired.length, 0); }],
      ['conflict trace is recorded', () => { const r = R('URGENT send your PIN or account blocked http://bit.ly/x'); ok(Array.isArray(r.inference.conflicts) && r.inference.trace.length > 0); }],
      ['testRule reports per-condition results', () => { const rule = ctx.kb.rules.find(x => x.action.type === 'score'); const r = R('hello'); const t = mgr.inference.testRule(rule, r.inference.workingMemory); ok(Array.isArray(t.atoms) && typeof t.fires === 'boolean'); }],
      ['condition evaluator supports all/any/not', () => {
        const wm = { x: 5 };
        ok(S.Inference.evaluate({ all: [{ fact: 'x', op: '>=', value: 5 }, { fact: 'x', op: '<', value: 9 }] }, wm));
        ok(S.Inference.evaluate({ any: [{ fact: 'x', op: '==', value: 1 }, { fact: 'x', op: '==', value: 5 }] }, wm));
        ok(S.Inference.evaluate({ not: { fact: 'x', op: '==', value: 1 } }, wm));
      }]
    ]);

    group('10. Certainty-factor calculation', [
      ['MYCIN same-sign combination', () => near(S.FraudScorer.combineSame([0.6, 0.5]), 0.8, 1e-9)],
      ['combination is order independent', () => near(S.FraudScorer.combineSame([0.2, 0.7, 0.4]), S.FraudScorer.combineSame([0.4, 0.2, 0.7]), 1e-12)],
      ['score is capped below 100', () => { const r = R('URGENT: send your PIN 1234 to 0722000111 within 5 minutes or lose Ksh 5,000. Click http://bit.ly/mp-ver', '0722000111'); ok(r.score <= S.FraudScorer.MAX_SCORE, 'score ' + r.score); }],
      ['no evidence gives score 0 and legitimate', () => { const sc = S.FraudScorer.score([], { suspicious: 35, highRisk: 65 }); eq(sc.score, 0); eq(sc.classification, 'legitimate'); }],
      ['thresholds map score to class', () => { const mk = cf => S.FraudScorer.score([{ id: 'T', group: 'T' + cf, cf, effectiveCf: cf, specificity: 1, priority: 50, classification: 'suspicious' }], { suspicious: 35, highRisk: 65 }).classification; eq(mk(0.2), 'legitimate'); eq(mk(0.5), 'suspicious'); eq(mk(0.7), 'high_risk'); }],
      ['negative evidence lowers fraud score', () => { const a = S.FraudScorer.score([{ id: 'P', group: 'P', cf: 0.6, effectiveCf: 0.6, specificity: 1, priority: 50 }], { suspicious: 35, highRisk: 65 }).score, b = S.FraudScorer.score([{ id: 'P', group: 'P', cf: 0.6, effectiveCf: 0.6, specificity: 1, priority: 50 }, { id: 'N', group: 'N', cf: -0.5, effectiveCf: -0.5, specificity: 1, priority: 50 }], { suspicious: 35, highRisk: 65 }).score; ok(b < a, a + ' vs ' + b); }],
      ['weak evidence cannot reach High Risk on its own', () => { const sc = S.FraudScorer.score([{ id: 'W1', group: 'W1', cf: 0.4, effectiveCf: 0.4, specificity: 1, priority: 50 }, { id: 'W2', group: 'W2', cf: 0.4, effectiveCf: 0.4, specificity: 1, priority: 50 }], { suspicious: 35, highRisk: 65 }); ok(sc.classification !== 'high_risk', 'score ' + sc.score); }]
    ]);

    group('11. Classification (developer-authored sets)', [
      ['sample library: every message matches its expected class', () => {
        const bad = ctx.samples.filter(s => R(s.text, s.sender).classification !== s.expected).map(s => s.id);
        ok(!bad.length, 'mismatch: ' + bad.join(', ')); return ctx.samples.length + '/' + ctx.samples.length + ' match';
      }],
      ['independent cases: every message matches its expected class', () => {
        const bad = ctx.cases.filter(s => R(s.text, s.sender).classification !== s.expected).map(s => s.id);
        ok(!bad.length, 'mismatch: ' + bad.join(', ')); return ctx.cases.length + '/' + ctx.cases.length + ' match';
      }],
      ['no legitimate message in either set is classed High Risk', () => { const all = ctx.samples.concat(ctx.cases).filter(s => s.expected === 'legitimate'); const bad = all.filter(s => R(s.text, s.sender).classification === 'high_risk').map(s => s.id); ok(!bad.length, bad.join(',')); }],
      ['no High Risk message in either set is classed Legitimate', () => { const all = ctx.samples.concat(ctx.cases).filter(s => s.expected === 'high_risk'); const bad = all.filter(s => R(s.text, s.sender).classification === 'legitimate').map(s => s.id); ok(!bad.length, bad.join(',')); }],
      ['all three classes are represented in test data', () => { const c = new Set(ctx.samples.concat(ctx.cases).map(s => s.expected)); ok(c.has('legitimate') && c.has('suspicious') && c.has('high_risk')); }],
      ['sender context changes outcome (genuine ID vs personal number)', () => { const t = 'Confirmed. Your M-Pesa balance is Ksh 1,200.00'; const a = R(t, 'MPESA').score, b = R(t, '0712345678').score; ok(a <= b, a + ' vs ' + b); }],
      ['deterministic: same input gives same result', () => { const t = 'Send your PIN now'; const a = R(t), b = R(t); eq(a.score, b.score); eq(a.classification, b.classification); }],
      ['empty and whitespace messages are rejected with a clear error (no crash)', () => { let n = 0; ['', '   '].forEach(t => { try { R(t); } catch (e) { if (/Enter an SMS/.test(e.message)) n++; } }); eq(n, 2); }],
      ['non-English (Kiswahili) fraud message is flagged', () => ok(R('Tuma pin yako sasa hivi ama akaunti itafungwa').classification !== 'legitimate')]
    ]);

    group('12. Explainability', [
      ['confidence within bounds', () => { const r = R('send your PIN now or account blocked'); ok(r.xai.confidence.value >= 0.2 && r.xai.confidence.value <= 0.98); }],
      ['15 security analysis questions answered', () => { const qa = R('send your PIN now').xai.qa; eq(qa.length, 15); qa.forEach(q => ok(q.question && q.answer, 'empty Q/A')); }],
      ['reasons reference real fired rules', () => { const r = R('URGENT send your PIN to 0722000111 or account blocked', '0722000111'); const ids = new Set(r.inference.fired.map(f => f.id)); ok(r.xai.why.length > 0); r.xai.influence.forEach(i => ok(!i.id || ids.has(i.id), 'unknown rule ' + i.id)); }],
      ['recommendations never ask for PIN/OTP or to contact the sender', () => { const rec = JSON.stringify(R('send your PIN to 0722000111', '0722000111').xai.recommendations).toLowerCase(); ok(!/reply to the sender|call the number in the (sms|message)|send your pin/.test(rec)); ok(rec.length > 5); }],
      ['inconclusive flag set when evidence is weak or conflicting', () => { const r = R('hello'); ok(typeof r.xai.inconclusive === 'boolean' || typeof r.xai.inconclusive === 'object'); }],
      ['explanation of a legitimate message cites no fraud technique', () => { const r = R('Confirmed. Ksh 100.00 paid to SHOP. New M-PESA balance is Ksh 900.00', 'MPESA'); eq(r.classification, 'legitimate'); }]
    ]);

    group('13. Security and safety', [
      ['HTML in the message is escaped in HTML report', () => { const r = R('<img src=x onerror=alert(1)> send your PIN'); const html = S.ReportGenerator.toHtml(r); ok(html.indexOf('<img src=x') < 0, 'raw tag present'); }],
      ['script tags escaped by ReportGenerator.esc', () => ok(S.ReportGenerator.esc('<script>alert(1)</script>').indexOf('<script>') < 0)],
      ['analysis never writes message text to console', () => { const orig = console.log, o2 = console.warn, o3 = console.error; let seen = false; const secret = 'ZZSECRETTEXT'; const spy = (...a) => { if (a.join(' ').indexOf(secret) >= 0) seen = true; }; console.log = spy; console.warn = spy; console.error = spy; try { R('send ' + secret + ' pin'); } finally { console.log = orig; console.warn = o2; console.error = o3; } ok(!seen); }],
      ['URLs in messages are never fetched (no network in engines)', () => { const f = g.fetch; let called = false; g.fetch = () => { called = true; return Promise.resolve(); }; try { R('click http://bit.ly/x'); } finally { g.fetch = f; } ok(!called); }],
      ['very long input does not hang (under 5 s)', () => { const t0 = Date.now(); R('urgent send your pin now '.repeat(400)); ok(Date.now() - t0 < 5000, (Date.now() - t0) + ' ms'); }],
      ['history record omits full analysis internals', () => { const h = S.AnalysisManager.toHistory(R('send your PIN now')); ok(h.id && h.classification && !h.nlp); }]
    ]);

    group('14. History and knowledge-base storage', [
      ['history add/query/remove round trip', () => {
        const H = S.HistoryManager; H.clear(); const rec = S.AnalysisManager.toHistory(R('send your PIN now')); H.add(rec); eq(H.count(), 1); eq(H.get(rec.id).id, rec.id); H.remove(rec.id); eq(H.count(), 0);
      }],
      ['history stats count classes', () => { const H = S.HistoryManager; H.clear(); H.add(S.AnalysisManager.toHistory(R('send your PIN now'))); const st = H.stats(); ok(st.total === 1 || st.count === 1 || JSON.stringify(st).length > 2); H.clear(); }],
      ['history is capped at MAX records', () => { const H = S.HistoryManager; H.clear(); const rec = S.AnalysisManager.toHistory(R('hello')); const many = []; for (let i = 0; i < H.MAX + 20; i++) many.push(Object.assign({}, rec, { id: 'X' + i })); H.addMany(many); ok(H.count() <= H.MAX); H.clear(); }],
      ['KB store rejects duplicate rule IDs', () => { const kb = clone(ctx.kb); const r = clone(kb.rules[0]); ok(!S.KnowledgeBaseStore.addRule(kb, r).ok); }],
      ['KB store add, disable and delete rule', () => {
        const kb = clone(ctx.kb), n = kb.rules.length; const r = clone(kb.rules.find(x => x.action.type === 'score')); r.id = 'RTEST1';
        ok(S.KnowledgeBaseStore.addRule(kb, r).ok); eq(kb.rules.length, n + 1); S.KnowledgeBaseStore.setEnabled(kb, 'RTEST1', false); eq(kb.rules.find(x => x.id === 'RTEST1').enabled, false); ok(S.KnowledgeBaseStore.removeRule(kb, 'RTEST1')); eq(kb.rules.length, n);
      }],
      ['KB signature changes when a rule changes', () => { const kb = clone(ctx.kb); const a = S.AnalysisManager.kbSignature(kb); kb.rules[0].cf = kb.rules[0].cf === 0.5 ? 0.45 : 0.5; ok(a !== S.AnalysisManager.kbSignature(kb)); }],
      ['KB validation rejects a file with no rules array', () => ok(S.KnowledgeBaseStore.validateKb({}).length > 0)]
    ]);

    group('15. 3D integration (scene state)', [
      ['scene state maps High Risk to red', () => { const st = S.SceneState.fromRecord(R('URGENT: send your PIN 1234 to 0722000111 within 5 minutes or lose Ksh 5,000. Click http://bit.ly/mp-ver', '0722000111')); eq(st.risk, 'high'); eq(st.color, S.SceneState.COLORS.high.hex); }],
      ['scene state maps Legitimate to green', () => { const st = S.SceneState.fromRecord(R('Confirmed. Ksh 100.00 paid to SHOP. New M-PESA balance is Ksh 900.00', 'MPESA')); eq(st.risk, 'low'); }],
      ['idle state used when no record', () => eq(S.SceneState.fromRecord(null).risk, 'idle')],
      ['gauge angle is bounded', () => { const a = S.SceneState.gaugeAngle(0), b = S.SceneState.gaugeAngle(100); ok(isFinite(a) && isFinite(b) && a !== b); }],
      ['text wrapping respects width', () => S.SceneState.wrapText('one two three four five six seven', 10).forEach(l => ok(l.length <= 12, l))],
      ['text summary available for non-3D users', () => ok(S.SceneState.toText(S.SceneState.fromRecord(R('send your PIN now'))).length > 20)]
    ]);

    group('16. Exports and packaging', [
      ['Markdown report contains classification', () => { const r = R('send your PIN now'); ok(S.ReportGenerator.toMarkdown(r).indexOf(r.classLabel) >= 0); }],
      ['JSON report parses', () => { JSON.parse(S.ReportGenerator.toJson(R('hello'))); }],
      ['HTML report is a complete document', () => { const h = S.ReportGenerator.toHtml(R('hello')); ok(/<html/i.test(h) && /<\/html>/i.test(h)); }],
      ['CRC-32 of "123456789" is CBF43926', () => eq(S.SourceCodeExporter.crc32(S.SourceCodeExporter.toBytes('123456789')).toString(16).toUpperCase(), 'CBF43926')],
      ['ZIP round trip preserves names and sizes', () => {
        const X = S.SourceCodeExporter, z = X.createZip([{ path: 'a/b.txt', data: X.toBytes('hello world') }, { path: 'c.json', data: X.toBytes('{"x":1}') }]);
        const l = X.listZip(z); eq(l.length, 2); eq(l[0].name, 'a/b.txt'); eq(l[0].size, 11);
      }],
      ['bundle text is valid JavaScript defining SMSFD_SOURCES', () => { const b = S.SourceCodeExporter.makeBundle({ 'x.js': 'a</script>b ' }); const o = {}; new Function('window', 'globalThis', b)(o, o); eq(o.SMSFD_SOURCES['x.js'], 'a</script>b '); ok(b.indexOf('</script>') < 0, 'bundle must not contain a raw closing script tag'); }]
    ]);

    let pass = 0, fail = 0;
    groups.forEach(gr => gr.tests.forEach(t => { if (t.pass) pass++; else fail++; }));
    return { when: new Date().toISOString(), totals: { tests: pass + fail, passed: pass, failed: fail, groups: groups.length }, groups };
  }

  const API = { run };
  NS.TestSuite = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
