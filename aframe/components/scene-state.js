/**
 * scene-state.js
 * Pure (DOM-free, A-Frame-free) mapping from a real analysis record to everything the 3D
 * Security Operations Centre displays. Keeping this separate makes the link between the
 * NLP/inference results and the 3D visuals testable in Node.
 */
(function (g) {
  'use strict';
  const NS = (g.SMSFD = g.SMSFD || {});

  const COLORS = {
    high: { hex: '#d92d20', name: 'red' }, medium: { hex: '#f79009', name: 'amber' }, low: { hex: '#12b76a', name: 'green' }, idle: { hex: '#2e90fa', name: 'blue' }
  };
  const TYPE_COLOR = { high_risk: COLORS.high.hex, suspicious: COLORS.medium.hex, legitimate: COLORS.low.hex };

  function riskOf(classification) { return classification === 'high_risk' ? 'high' : classification === 'suspicious' ? 'medium' : classification === 'legitimate' ? 'low' : 'idle'; }

  /** Greedy word wrap into lines of at most max characters. */
  function wrapText(text, max) {
    const lines = [];
    for (const para of String(text).split(/\r?\n/)) {
      let line = '';
      for (const w of para.split(/\s+/).filter(Boolean)) {
        if (!line) line = w;
        else if ((line + ' ' + w).length <= max) line += ' ' + w;
        else { lines.push(line); line = w; }
        while (line.length > max) { lines.push(line.slice(0, max)); line = line.slice(max); }
      }
      lines.push(line);
    }
    return lines;
  }

  /** Needle angle in degrees for a 0..100 score on a 180 degree dial: 0 = far left, 180 = far right. */
  function gaugeAngle(score) { return Math.round(Math.max(0, Math.min(100, score)) * 1.8 * 10) / 10; }

  const IDLE = {
    risk: 'idle', color: COLORS.idle.hex, colorName: COLORS.idle.name, score: 0, label: 'Awaiting message', gaugeAngle: 0, confidence: 0, confidenceAngle: 0,
    message: '', sender: '', segments: [], phrases: [], stats: { cycles: 0, fired: 0, scoring: 0, conflicts: 0 }, combinedCf: 0, groups: 0, fuzzy: { urgency: 0, coercion: 0, pressure: 0 }, entities: [], markers: [], rules: [], pipeline: [], xai: { summary: 'Submit an SMS to start the analysis.', why: [], recommendations: [], techniques: [] }, id: null
  };

  /** Convert an analysis record into the scene state. */
  function fromRecord(rec) {
    if (!rec) return Object.assign({}, IDLE);
    const risk = riskOf(rec.classification), c = COLORS[risk], inf = rec.inference, n = rec.nlp, x = rec.xai;
    const markers = inf.scoringFired.slice().sort((a, b) => Math.abs(b.effectiveCf) - Math.abs(a.effectiveCf)).slice(0, 12).map((r, i) => ({
      id: r.id, label: r.id, name: r.name, cf: Math.round(r.effectiveCf * 100) / 100, group: r.group,
      color: r.effectiveCf < 0 ? COLORS.low.hex : TYPE_COLOR[r.classification] || COLORS.medium.hex, index: i
    }));
    return {
      id: rec.id, risk, color: c.hex, colorName: c.name, score: rec.score, label: rec.classLabel, gaugeAngle: gaugeAngle(rec.score),
      confidence: Math.round(rec.confidence.value * 100), confidenceAngle: gaugeAngle(rec.confidence.value * 100), confidenceLabel: rec.confidence.label,
      message: rec.input.text, sender: rec.input.sender || '',
      segments: NS.NLPEngine.segments(rec.input.text, n.highlights, n.entities.list),
      phrases: n.suspiciousPhrases.map(p => ({ surface: p.surface, label: p.label, weight: p.weight })),
      stats: { cycles: inf.stats.cycles, fired: inf.stats.fired, scoring: inf.stats.scoringFired, conflicts: inf.stats.conflictCycles }, combinedCf: inf.scoring.combinedCf, groups: inf.scoring.groups,
      entities: x.entities.map(e => ({ type: e.type, value: e.value, detail: e.detail })),
      markers,
      rules: inf.scoringFired.map(r => ({ id: r.id, name: r.name, cf: Math.round(r.effectiveCf * 100) / 100, group: r.group, classification: r.classification, explanation: r.explanation, evidence: r.evidence.slice(0, 3) })),
      suppressed: inf.scoring.suppressed.map(s => s.id),
      pipeline: n.stages.map(s => ({ id: s.id, name: s.name, detail: s.detail, ms: s.ms })),
      scoreSteps: inf.scoring.steps,
      xai: { summary: x.summary, why: x.why, recommendations: x.recommendations, techniques: x.techniques, inconclusive: x.inconclusive.flag, inconclusiveReasons: x.inconclusive.reasons },
      fuzzy: { urgency: n.fuzzy.urgency, coercion: n.fuzzy.coercion, pressure: n.fuzzy.pressure }
    };
  }

  /** Plain-text summary of the scene state (used for the accessible text alternative and for tests). */
  function toText(s) {
    if (!s.id) return s.xai.summary;
    return s.label + ' - Fraud Certainty Score ' + s.score + '%, confidence ' + s.confidence + '%. ' + s.rules.length + ' scoring rule(s) fired' + (s.rules.length ? ': ' + s.rules.map(r => r.id).join(', ') : '') + '. ' + s.xai.summary;
  }

  const API = { COLORS, TYPE_COLOR, riskOf, wrapText, gaugeAngle, fromRecord, toText, IDLE };
  NS.SceneState = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
