/**
 * XAIEngine.js
 * Explainable AI: turns the NLP result and the fired rules into a traceable explanation and
 * answers the 15 "Security Analysis Questions" strictly from the analysis data.
 * When the message lacks evidence for a question, the answer says so instead of guessing.
 */
(function (g) {
  'use strict';
  const NS = (g.SMSFD = g.SMSFD || {});
  const CLASS_LABEL = { legitimate: 'Legitimate', suspicious: 'Suspicious', high_risk: 'High Risk' };
  const pct = x => Math.round(x * 100) + '%';
  const list = a => a.length ? a.join(', ') : 'none';
  const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));

  const FACT_LABEL = {
    'signal.brand_claim': 'Message names a financial brand', 'signal.unofficial_origin': 'Sender is not an official ID', 'signal.security_advice': 'Contains anti-fraud advice',
    'signal.credential_request': 'Asks for a PIN, OTP or confidential data', 'signal.callback_request': 'Asks to call an unofficial number', 'signal.payment_demand': 'Asks for a payment',
    'signal.pressure': 'Applies urgency/coercion pressure', 'signal.confirmation_like': 'Looks like an M-Pesa confirmation', 'signal.mistaken_transfer_claim': 'Claims money was sent by mistake',
    'signal.account_threat': 'Threatens account suspension or legal action', 'signal.prize_claim': 'Announces a prize'
  };

  function confidence(nlp, inf) {
    const s = inf.scoring, T = s.thresholds, cls = s.classification;
    let margin;
    if (cls === 'high_risk') margin = (s.score - T.highRisk) / Math.max(1, 99 - T.highRisk);
    else if (cls === 'suspicious') margin = Math.min(s.score - T.suspicious, T.highRisk - s.score) / ((T.highRisk - T.suspicious) / 2);
    else { margin = (T.suspicious - s.score) / T.suspicious; if (s.genuineScore === 0) margin *= 0.5; }
    margin = clamp(margin, 0, 1);
    const corr = cls === 'legitimate' ? (s.genuineScore > 0 ? 1 : 0) : Math.min(1, s.groups / 3);
    const ctx = (nlp.sender.provided ? 0.5 : 0) + (nlp.counts.tokens >= 8 ? 0.5 : 0);
    const value = clamp(0.4 + 0.4 * margin + 0.1 * corr + 0.1 * ctx, 0.2, 0.98);
    const label = value >= 0.75 ? 'High' : value >= 0.5 ? 'Moderate' : 'Low';
    return { value: Math.round(value * 100) / 100, label, factors: { margin: Math.round(margin * 100) / 100, corroboration: Math.round(corr * 100) / 100, context: ctx },
      formula: 'confidence = clamp(0.40 + 0.40 x margin + 0.10 x corroboration + 0.10 x context, 0.20, 0.98)' };
  }

  function inconclusive(nlp, inf) {
    const s = inf.scoring, T = s.thresholds, r = [], c = nlp.entities.counts, f = nlp.facts;
    if (nlp.counts.tokens < 4) r.push('The message is very short (' + nlp.counts.tokens + ' words), so there is little linguistic evidence.');
    if (s.classification === 'legitimate' && s.genuineScore === 0 && (c.url_count || c.phone_callback_count || c.ussd_count || c.paybill_count || c.till_count)) r.push('No fraud rule fired, but the message contains a link, number or code that could not be verified offline.');
    if (Math.abs(s.score - T.suspicious) <= 5 || Math.abs(s.score - T.highRisk) <= 5) r.push('The score (' + s.score + '%) is within 5 points of a classification threshold.');
    if (s.classification === 'legitimate' && !nlp.sender.provided && f['lex.brand_mpesa'] >= 0.6 && s.genuineScore === 0) r.push('The message mentions a financial brand but no sender was supplied, so impersonation cannot be ruled out.');
    return { flag: r.length > 0, reasons: r };
  }

  function recommendations(nlp, inf, cls) {
    const rec = [], c = nlp.entities.counts, wm = inf.workingMemory;
    if (cls === 'high_risk') rec.push('Do not reply, call, click any link, dial any code or send money in response to this message.');
    else if (cls === 'suspicious') rec.push('Treat this message with caution. Do not act on it until you have verified it through an official channel.');
    else rec.push('No strong fraud indicators were found. Staying alert is still advised: check your balance and statement in the official M-Pesa menu or app if anything looks unexpected.');
    if (wm['signal.credential_request'] || nlp.facts['lex.pin'] >= 0.6 || nlp.facts['lex.otp'] >= 0.6) rec.push('Never share your M-Pesa PIN or any one-time code. Genuine M-Pesa and Safaricom staff do not ask customers for them.');
    if (wm['signal.callback_request'] || c.phone_callback_count) rec.push('Do not call the number in the message. Use the customer-care contact printed on your SIM pack or shown in the official Safaricom app or website.');
    if (wm['signal.mistaken_transfer_claim']) rec.push('Check your M-Pesa statement through the official menu to see whether any money was actually received. A real mistaken transfer is reversed through Safaricom\'s official reversal process, not by sending money to a personal number.');
    if (c.url_count) rec.push('Do not open the link. If you already opened it, do not enter any details.');
    if (c.ussd_count && (c.ussd_embedded_number || c.ussd_forwarding || wm['signal.pressure'])) rec.push('Do not dial the USSD code in the message. Codes that contain a phone number or forwarding prefix can move money or redirect your calls.');
    if (c.paybill_count || c.till_count) rec.push('Do not pay to the Paybill or Till number in the message unless you have independently confirmed the business.');
    if (cls !== 'legitimate') rec.push('Report the message through Safaricom\'s official channels (Safaricom has published a scam-reporting short code; confirm the current one on safaricom.co.ke) and block the sender.');
    if (cls === 'legitimate' && nlp.sender.provided === false) rec.push('Sender was not supplied. Include it when possible: official M-Pesa notices come from the "MPESA" sender ID, not from a personal number.');
    return rec;
  }

  function techniques(inf) {
    const t = [];
    for (const f of inf.scoringFired) if (f.effectiveCf > 0 && f.technique && t.indexOf(f.technique) < 0) t.push(f.technique);
    return t;
  }

  function featureInfluence(nlp, inf) {
    const out = [];
    for (const c of inf.scoring.contributions) out.push({ kind: 'rule', name: c.id + ' ' + c.name, value: c.cf, direction: c.cf > 0 ? 'raises risk' : 'lowers risk', weight: Math.abs(c.cf) });
    const fz = nlp.fuzzy;
    out.push({ kind: 'nlp', name: 'Fuzzy urgency', value: fz.urgency, direction: fz.urgency >= 0.5 ? 'raises risk' : 'neutral', weight: fz.urgency * 0.5 });
    out.push({ kind: 'nlp', name: 'Fuzzy coercion', value: fz.coercion, direction: fz.coercion >= 0.5 ? 'raises risk' : 'neutral', weight: fz.coercion * 0.5 });
    out.push({ kind: 'nlp', name: 'Fuzzy pressure (combined)', value: fz.pressure, direction: fz.pressure >= 0.6 ? 'raises risk' : 'neutral', weight: fz.pressure * 0.5 });
    out.push({ kind: 'nlp', name: 'Similarity to fraud templates', value: nlp.similarity.fraud, direction: nlp.similarity.margin >= 0.15 ? 'raises risk' : nlp.similarity.margin <= -0.15 ? 'lowers risk' : 'neutral', weight: Math.abs(nlp.similarity.margin) * 0.5 });
    out.push({ kind: 'nlp', name: 'Suspicious n-gram evidence', value: nlp.ngrams.score, direction: nlp.ngrams.score >= 0.6 ? 'raises risk' : 'neutral', weight: nlp.ngrams.score * 0.4 });
    return out.sort((a, b) => b.weight - a.weight);
  }

  function entityList(nlp) {
    const s = nlp.entities.summary, out = [];
    const add = (type, arr, fmt) => arr.forEach(e => out.push({ type, value: e.value, detail: fmt ? fmt(e) : '' }));
    add('Transaction code', s.txn, e => e.meta.valid ? 'valid format' : 'invalid: ' + e.meta.reasons.join('; '));
    add('Telephone number', s.phones, e => e.meta.role + (e.meta.intl ? ', international' : ''));
    add('Paybill', s.paybills, e => (e.meta.known ? 'reference list: ' + e.meta.known : 'not on reference list') + (e.meta.account ? ', account ' + e.meta.account : ''));
    add('Till number', s.tills, () => 'cannot be verified offline');
    add('USSD code', s.ussd, e => e.meta.flags.join('; ') || 'common service code');
    add('Amount', s.amounts, e => 'KES ' + e.meta.amount.toLocaleString('en-KE'));
    add('URL', s.urls, e => e.meta.flags.join('; ') || (e.meta.official ? 'official domain' : 'no technical red flags'));
    add('Date', s.dates); add('Time', s.times);
    if (nlp.sender.provided) out.push({ type: 'Sender', value: nlp.sender.raw, detail: nlp.sender.flags.join('; ') });
    return out;
  }

  function buildQA(nlp, inf, cls, conf, inc) {
    const s = inf.scoring, c = nlp.entities.counts, f = nlp.facts, wm = inf.workingMemory, sm = nlp.entities.summary, qa = [];
    const q = (n, question, answer, ok, evidence) => qa.push({ id: 'Q' + n, question, answer, supported: ok !== false, evidence: evidence || [] });
    const fraudRules = inf.scoringFired.filter(r => r.effectiveCf > 0);
    const nm = x => x.id + ' ' + x.name;

    q(1, 'Is this SMS legitimate, suspicious or fraudulent?',
      cls === 'high_risk' ? 'High Risk (likely fraudulent). The Fraud Certainty Score is ' + s.score + '% and ' + fraudRules.length + ' fraud rule(s) fired across ' + s.groups + ' independent evidence group(s).'
        : cls === 'suspicious' ? 'Suspicious. The score is ' + s.score + '%, which shows deceptive indicators but not enough combined evidence for High Risk.'
          : 'Legitimate, meaning there is insufficient evidence of fraud (score ' + s.score + '%). This is not a guarantee: sender IDs can be spoofed and the system works only from the text provided.',
      true, fraudRules.map(nm));

    const brandPhr = nlp.context.filter(x => /^brand_/.test(x.category)).map(x => x.surface);
    const impRules = inf.scoringFired.filter(r => r.group === 'IMP' || r.group === 'SND');
    if (!wm['signal.brand_claim']) q(2, 'Is the message impersonating Safaricom, M-Pesa or another financial service?', 'No reference to Safaricom, M-Pesa, Fuliza or another known financial brand was found, so no impersonation of those brands can be shown.', true);
    else if (!nlp.sender.provided) q(2, 'Is the message impersonating Safaricom, M-Pesa or another financial service?', 'The message refers to ' + list(brandPhr) + ' but no sender was supplied, so the origin cannot be checked. Impersonation is neither confirmed nor ruled out.', false, brandPhr);
    else if (nlp.sender.official) q(2, 'Is the message impersonating Safaricom, M-Pesa or another financial service?', 'The sender "' + nlp.sender.raw + '" matches an official sender ID on the reference list, so no impersonation indicator was found. Sender IDs can be spoofed, which this system cannot detect.', true, brandPhr);
    else q(2, 'Is the message impersonating Safaricom, M-Pesa or another financial service?', 'Possibly. The message refers to ' + list(brandPhr) + ' but the sender is ' + nlp.sender.flags.join('; ').toLowerCase() + '.' + (impRules.length ? ' Rules fired: ' + impRules.map(nm).join('; ') + '.' : ''), true, impRules.map(nm));

    const ph = sm.phones;
    q(3, 'Does the message contain suspicious telephone numbers?', !ph.length ? 'No telephone numbers were found in the message body.'
      : ph.map(p => p.value + ' (' + p.meta.role + ')').join('; ') + '. ' + (c.phone_callback_count ? 'At least one unofficial number is given as a contact or callback number, which is a common fraud pattern.' : c.mobile_in_body ? 'The numbers are personal mobile numbers; whether they are suspicious depends on the request made.' : 'The numbers are on the official reference list.'), true, ph.map(p => p.value));

    const pb = sm.paybills.concat(sm.tills);
    q(4, 'Does it contain suspicious Paybill or Till numbers?', !pb.length ? 'No Paybill or Till numbers were found.'
      : pb.map(p => (p.type === 'paybill' ? 'Paybill ' : 'Till ') + p.value + (p.meta.known ? ' (reference list: ' + p.meta.known + ')' : ' (not verifiable offline)')).join('; ') + '. ' + (wm['signal.payment_demand'] && (f['lex.fee'] >= 0.5 || f['lex.prize'] >= 0.5 || f['lex.reversal_request'] >= 0.5 || f['lex.fuliza'] >= 0.5) ? 'They are used to collect a fee or payment before a promised benefit, which is a fraud indicator.' : 'No fraud context was detected around the payment request.') + ' Business names cannot be verified without the official M-Pesa lookup.', true, pb.map(p => p.value));

    const tx = sm.txn;
    q(5, 'Does it contain a transaction code, and is its format valid?', !tx.length ? 'No transaction code was found.' + (nlp.structure.confirm_keyword ? ' The message says "Confirmed" but has no code, which genuine M-Pesa confirmations always include.' : '')
      : tx.map(t => t.value + ': ' + (t.meta.valid ? 'valid format (10 characters, starts with a letter, includes a digit)' : 'INVALID, ' + t.meta.reasons.join('; '))).join(' | ') + '. Format validity does not prove the transaction exists; check it in your M-Pesa statement.', true, tx.map(t => t.value));

    const credPhr = nlp.suspiciousPhrases.filter(p => ['pin', 'otp', 'confidential', 'credential_verb', 'verify'].indexOf(p.category) >= 0 && ['pin', 'otp', 'confidential'].indexOf(p.category) >= 0).map(p => p.surface);
    q(6, 'Is the message attempting to obtain a PIN, OTP or other confidential information?',
      wm['signal.credential_request'] ? 'Yes. The message mentions ' + list(credPhr) + ' together with a request to provide or verify it.'
        : wm['signal.security_advice'] ? 'No. The message mentions PIN-related words only to warn the reader not to share them (negation/advice detected).'
          : credPhr.length ? 'Credential words (' + list(credPhr) + ') appear but without a clear request to supply them. Not conclusive.' : 'No request for a PIN, OTP or other confidential information was detected.', true, credPhr);

    const uf = sm.urls.map(u => u.value + ' (' + (u.meta.flags.join('; ') || 'no technical red flags') + ')'), ussd = sm.ussd.map(u => u.value + ' (' + (u.meta.flags.join('; ') || 'common service code') + ')');
    q(7, 'Does the message contain suspicious links or USSD instructions?', (!uf.length && !ussd.length) ? 'No links or USSD codes were found.' : (uf.length ? 'Links: ' + uf.join('; ') + '. ' : '') + (ussd.length ? 'USSD: ' + ussd.join('; ') + '.' : ''), true, uf.concat(ussd));

    const fz = nlp.fuzzy;
    q(8, 'Does the message use urgency, fear, threats or coercion to manipulate the recipient?', fz.pressure < 0.3 && fz.urgency < 0.5 && fz.coercion < 0.3 ? 'No significant pressure was detected (urgency ' + fz.urgency.toFixed(2) + ', coercion ' + fz.coercion.toFixed(2) + ').'
      : 'Urgency ' + fz.urgency.toFixed(2) + ' (' + fz.labels.urgency + '), coercion ' + fz.coercion.toFixed(2) + ' (' + fz.labels.coercion + '), combined pressure ' + fz.pressure.toFixed(2) + ' (' + fz.labels.pressure + '). Triggers: ' + list(nlp.suspiciousPhrases.filter(p => ['urgency', 'immediate_action', 'threat', 'suspension', 'loss', 'secrecy'].indexOf(p.category) >= 0).map(p => '"' + p.surface + '"')) + '.', true);

    q(9, 'Which suspicious words and phrases were identified?', nlp.suspiciousPhrases.length ? nlp.suspiciousPhrases.map(p => '"' + p.surface + '" (' + p.label + ', ' + p.weight.toFixed(2) + ')').join('; ') + '.' + (nlp.neutralised.length ? ' Neutralised by negation: ' + nlp.neutralised.map(n => '"' + n.surface + '"').join(', ') + '.' : '') : 'No suspicious words or phrases were identified.', true, nlp.suspiciousPhrases.map(p => p.surface));

    const ents = entityList(nlp);
    q(10, 'Which named entities were extracted?', ents.length ? ents.map(e => e.type + ': ' + e.value).join('; ') + '.' : 'No named entities were extracted.', true);

    q(11, 'Which fraud detection rules were triggered?', inf.scoringFired.length ? inf.scoringFired.map(r => r.id + ' ' + r.name + ' (CF ' + r.effectiveCf.toFixed(2) + ')').join('; ') + '. ' + inf.deriveFired.length + ' derivation rule(s) also fired to build intermediate signals.' + (s.suppressed.length ? ' Subsumed by conflict resolution: ' + s.suppressed.map(x => x.id).join(', ') + '.' : '') : 'No scoring rule fired.', true);

    q(12, 'What is the calculated Fraud Certainty Score?', s.score + '%. ' + s.steps.slice(2).join(' '), true);

    const top = s.contributions.slice(0, 4);
    q(13, 'What evidence supports the final classification?', top.length ? top.map(t => { const r = inf.scoringFired.find(x => x.id === t.id); return t.id + ' (' + t.cf.toFixed(2) + '): ' + r.explanation; }).join(' ') : 'No rule contributed evidence. The classification rests on the absence of fraud indicators.', true, top.map(t => t.id));

    q(14, 'What should the recipient do after receiving this message?', recommendations(nlp, inf, cls).join(' '), true);

    q(15, 'How confident is the system in its conclusion?', conf.label + ' confidence (' + pct(conf.value) + '). ' + (inc.flag ? 'The analysis may be inconclusive: ' + inc.reasons.join(' ') : 'No inconclusive conditions were detected.'), true);
    return qa;
  }

  /** Build the complete explanation object. */
  function explain(nlp, inf) {
    const s = inf.scoring, cls = s.classification;
    const conf = confidence(nlp, inf), inc = inconclusive(nlp, inf), tech = techniques(inf), rec = recommendations(nlp, inf, cls);
    const fraudRules = inf.scoringFired.filter(r => r.effectiveCf > 0), genuineRules = inf.scoringFired.filter(r => r.effectiveCf < 0);
    const why = [];
    if (cls === 'high_risk') why.push('The combined certainty of ' + fraudRules.length + ' fraud rule(s) in ' + s.groups + ' independent group(s) reached ' + s.score + '%, above the High Risk threshold of ' + s.thresholds.highRisk + '%.');
    else if (cls === 'suspicious') why.push('Evidence reached ' + s.score + '%, between the Suspicious (' + s.thresholds.suspicious + '%) and High Risk (' + s.thresholds.highRisk + '%) thresholds.');
    else why.push('Fraud evidence reached only ' + s.score + '%, below the Suspicious threshold of ' + s.thresholds.suspicious + '%.');
    if (genuineRules.length) why.push('Genuine-notice evidence: ' + genuineRules.map(r => r.id + ' ' + r.name).join('; ') + '.');
    if (s.criticalDiscount) why.push('A critical rule (credential theft or USSD hijack) fired, so genuine-looking evidence was discounted by ' + Math.round(NS.FraudScorer.CRITICAL_DISCOUNT * 100) + '%.');
    if (nlp.neutralised.length) why.push('Words that would normally be suspicious were neutralised by negation: ' + nlp.neutralised.map(n => '"' + n.surface + '"').join(', ') + '.');
    why.push('No single keyword decides the outcome: the score comes from rules that combine several features.');
    const summary = (cls === 'high_risk' ? 'This message shows a strong combination of phishing indicators' : cls === 'suspicious' ? 'This message contains patterns that warrant caution' : 'This message shows insufficient evidence of fraud')
      + (tech.length ? ' (' + tech.slice(0, 3).join('; ').toLowerCase() + ')' : '') + '. Fraud Certainty Score ' + s.score + '%, confidence ' + conf.label.toLowerCase() + '.' + (inc.flag ? ' The result may be inconclusive.' : '');
    return {
      classification: cls, classLabel: CLASS_LABEL[cls], score: s.score, risk: cls === 'high_risk' ? 'High' : cls === 'suspicious' ? 'Medium' : 'Low',
      confidence: conf, inconclusive: inc, summary, techniques: tech, why, recommendations: rec,
      influence: featureInfluence(nlp, inf), entities: entityList(nlp), qa: buildQA(nlp, inf, cls, conf, inc),
      signals: Object.keys(inf.derived).filter(k => inf.derived[k] === true).map(k => FACT_LABEL[k] || k)
    };
  }

  const API = { explain, confidence, inconclusive, recommendations, entityList, CLASS_LABEL, FACT_LABEL };
  NS.XAIEngine = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
