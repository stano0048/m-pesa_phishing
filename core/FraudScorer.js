/**
 * FraudScorer.js
 * Fraud Certainty Score from the fired scoring rules.
 *
 * Method (documented in the technical report, section "Certainty Factor calculations"):
 *  1. Effective CF of a rule = rule.cf  x  (fuzzy scale factor, if the rule declares "scaleBy").
 *  2. Conflict resolution by GROUP: rules in the same group describe the same behaviour,
 *     so only the strongest rule of a group contributes (tie-break: specificity, priority, id).
 *     This prevents overlapping rules from being added together.
 *  3. Group winners are combined with the MYCIN rule for same-sign evidence:
 *         CF(a,b) = a + b(1 - a)             (positive evidence, "fraud")
 *         CF(a,b) = -( |a| + |b|(1 - |a|) )  (negative evidence, "genuine")
 *  4. If a rule marked "critical" (credential theft, USSD hijack) fired, negative evidence is
 *     discounted by 60 percent so genuine-looking wording cannot mask credential theft.
 *  5. Mixed evidence:  CF = (P - N) / (1 - min(P, N)),  P = positive total, N = negative total.
 *  6. Fraud Certainty Score = min(99, round(100 x max(0, CF))); the cap reflects that a rule-based system is never fully certain.
 *  7. Classification by thresholds from kb.meta.thresholds (default: >=35 Suspicious, >=65 High Risk).
 */
(function (g) {
  'use strict';
  const NS = (g.SMSFD = g.SMSFD || {});
  const DEFAULT_T = { suspicious: 35, highRisk: 65 };
  const CRITICAL_DISCOUNT = 0.6;
  const MAX_SCORE = 99; // a rule-based system is never 100% certain
  const r3 = x => Math.round(x * 1000) / 1000;

  function combineSame(cfs) {
    // MYCIN same-sign combination on magnitudes
    return cfs.reduce((acc, c) => acc + c * (1 - acc), 0);
  }

  /**
   * @param {Array} fired fired scoring rules: {id,name,group,cf,effectiveCf,priority,specificity,critical,classification,technique,explanation,category}
   * @param {{suspicious:number,highRisk:number}} thresholds
   */
  function score(fired, thresholds) {
    const T = Object.assign({}, DEFAULT_T, thresholds || {});
    const byGroup = new Map();
    for (const r of fired) { if (!byGroup.has(r.group)) byGroup.set(r.group, []); byGroup.get(r.group).push(r); }

    const winners = [], suppressed = [];
    for (const [group, rules] of byGroup) {
      const sorted = rules.slice().sort((a, b) => Math.abs(b.effectiveCf) - Math.abs(a.effectiveCf) || b.specificity - a.specificity || b.priority - a.priority || a.id.localeCompare(b.id));
      const win = sorted[0];
      winners.push(win);
      for (const loser of sorted.slice(1)) {
        suppressed.push({ id: loser.id, name: loser.name, group, effectiveCf: loser.effectiveCf, subsumedBy: win.id,
          reason: 'Same group "' + group + '": ' + win.id + ' has ' + (Math.abs(win.effectiveCf) > Math.abs(loser.effectiveCf) ? 'higher certainty (' + win.effectiveCf.toFixed(2) + ' vs ' + loser.effectiveCf.toFixed(2) + ')' : 'equal certainty and higher specificity/priority') + '; overlapping evidence is not added.' });
      }
    }

    const pos = winners.filter(w => w.effectiveCf > 0), neg = winners.filter(w => w.effectiveCf < 0);
    const critical = pos.filter(w => w.critical);
    let P = combineSame(pos.map(w => w.effectiveCf));
    let N = combineSame(neg.map(w => -w.effectiveCf));
    const discounted = critical.length > 0 && N > 0;
    const Nraw = N;
    if (discounted) N = N * (1 - CRITICAL_DISCOUNT);
    const cf = (P === 0 && N === 0) ? 0 : (P - N) / (1 - Math.min(P, N));
    const fraudScore = Math.min(MAX_SCORE, Math.round(100 * Math.max(0, cf)));
    const genuineScore = Math.min(MAX_SCORE, Math.round(100 * Math.max(0, -cf)));
    let classification = 'legitimate';
    if (fraudScore >= T.highRisk) classification = 'high_risk'; else if (fraudScore >= T.suspicious) classification = 'suspicious';

    const contributions = winners.map(w => ({ id: w.id, name: w.name, group: w.group, cf: r3(w.effectiveCf), classification: w.classification, technique: w.technique, critical: !!w.critical }))
      .sort((a, b) => Math.abs(b.cf) - Math.abs(a.cf));

    return {
      score: fraudScore, genuineScore, combinedCf: r3(cf), positiveCf: r3(P), negativeCf: r3(Nraw), negativeAfterDiscount: r3(N), criticalDiscount: discounted,
      classification, thresholds: T, contributions, suppressed, groups: winners.length,
      steps: [
        'Fired scoring rules: ' + fired.length + ' in ' + byGroup.size + ' group(s).',
        'After group conflict resolution: ' + winners.length + ' contributing, ' + suppressed.length + ' subsumed.',
        'Positive evidence P = ' + r3(P) + (pos.length ? ' (' + pos.map(w => w.id + ':' + w.effectiveCf.toFixed(2)).join(', ') + ')' : ''),
        'Negative evidence N = ' + r3(Nraw) + (discounted ? ' discounted to ' + r3(N) + ' because a critical rule fired' : ''),
        'Combined CF = (P - N) / (1 - min(P,N)) = ' + r3(cf),
        'Fraud Certainty Score = min(99, round(100 x max(0, CF))) = ' + fraudScore + '%'
      ]
    };
  }

  const API = { score, combineSame, DEFAULT_T, CRITICAL_DISCOUNT, MAX_SCORE };
  NS.FraudScorer = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
