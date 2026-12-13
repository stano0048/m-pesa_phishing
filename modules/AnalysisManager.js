/**
 * AnalysisManager.js
 * Orchestrates one analysis: NLPEngine -> InferenceEngine (+FraudScorer) -> XAIEngine.
 * Holds the active lexicon and knowledge base and produces a single "analysis record".
 * Message text is never written to the console.
 */
(function (g) {
  'use strict';
  const NS = (g.SMSFD = g.SMSFD || {});
  function dep(name, file) { if (!NS[name] && typeof require === 'function') { try { require(file); } catch (e) { /* ignore */ } } return NS[name]; }
  ['EntityExtractor', 'Stemmer', 'NgramAnalyzer', 'FraudScorer', 'NLPEngine', 'InferenceEngine', 'XAIEngine'].forEach(n => dep(n, '../core/' + n));

  /** Small deterministic hash (djb2) used to detect knowledge-base changes. */
  function hash(str) { let h = 5381; for (let i = 0; i < str.length; i++) h = ((h << 5) + h + str.charCodeAt(i)) | 0; return (h >>> 0).toString(16); }
  function kbSignature(kb) {
    return hash(JSON.stringify(kb.rules.filter(r => r.enabled !== false).map(r => [r.id, r.cf, r.priority, r.group, r.conditions, r.action])));
  }

  function newId(now) {
    const d = now || new Date();
    const p = n => String(n).padStart(2, '0');
    const rnd = Math.floor(Math.random() * 36 ** 4).toString(36).toUpperCase().padStart(4, '0');
    return 'SMS-' + d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + '-' + rnd;
  }

  class AnalysisManager {
    constructor(data) {
      if (!data || !data.lexicon || !data.kb) throw new Error('AnalysisManager needs {lexicon, kb}');
      this.lexicon = data.lexicon;
      this.nlp = new NS.NLPEngine(data.lexicon);
      this.setKnowledgeBase(data.kb);
    }

    setKnowledgeBase(kb) {
      this.kb = kb;
      this.inference = new NS.InferenceEngine(kb);
      this.kbSig = kbSignature(kb);
    }

    /**
     * Analyse one SMS.
     * @param {string} text
     * @param {{sender?:string, category?:string, source?:string, timestamp?:Date}} [opts]
     */
    analyze(text, opts) {
      opts = opts || {};
      if (typeof text !== 'string' || !text.trim()) throw new Error('Enter an SMS message to analyse.');
      const nlp = this.nlp.analyze(text, { sender: opts.sender, category: opts.category });
      const inf = this.inference.run(nlp.facts);
      const xai = NS.XAIEngine.explain(nlp, inf);
      const when = opts.timestamp || new Date();
      return {
        id: newId(when), timestamp: when.toISOString(), source: opts.source || 'user', kbSig: this.kbSig, kbVersion: (this.kb.meta && this.kb.meta.version) || '',
        input: nlp.input, classification: inf.scoring.classification, classLabel: xai.classLabel, score: inf.scoring.score, risk: xai.risk,
        confidence: xai.confidence, nlp, inference: inf, xai
      };
    }

    /** Compact record for history storage (no tokens or traces). */
    static toHistory(rec) {
      const s = rec.nlp.entities.summary;
      return {
        id: rec.id, timestamp: rec.timestamp, source: rec.source, kbSig: rec.kbSig,
        input: { text: rec.input.text, sender: rec.input.sender, category: rec.input.category },
        classification: rec.classification, classLabel: rec.classLabel, score: rec.score, risk: rec.risk,
        confidence: { value: rec.confidence.value, label: rec.confidence.label },
        rules: rec.inference.scoringFired.map(r => r.id), ruleNames: rec.inference.scoringFired.map(r => r.id + ' ' + r.name),
        techniques: rec.xai.techniques, inconclusive: rec.xai.inconclusive.flag,
        entityCounts: { txn: s.txn.length, phones: s.phones.length, paybills: s.paybills.length, tills: s.tills.length, urls: s.urls.length, ussd: s.ussd.length, amounts: s.amounts.length }
      };
    }
  }

  AnalysisManager.kbSignature = kbSignature; AnalysisManager.hash = hash; AnalysisManager.newId = newId;
  NS.AnalysisManager = AnalysisManager;
  if (typeof module !== 'undefined' && module.exports) module.exports = AnalysisManager;
})(typeof window !== 'undefined' ? window : globalThis);
