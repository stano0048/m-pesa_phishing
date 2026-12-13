/**
 * InferenceEngine.js
 * Forward-chaining production-rule engine over the declarative knowledge base (kb.json).
 *
 * Cycle:  MATCH   - find all enabled, not-yet-fired rules whose conditions hold in working memory
 *         RESOLVE - conflict resolution picks ONE rule (refraction, priority, specificity, |CF|, id)
 *         ACT     - "derive" rules assert new facts (which may enable further rules);
 *                   "score" rules are added to the agenda of evidence
 *         repeat until the conflict set is empty.
 * Final scoring (group conflict resolution + Certainty Factor combination) is done by FraudScorer.
 *
 * Condition grammar (JSON):
 *   {"all":[...]}  {"any":[...]}  {"not":{...}}  {"fact":"lex.pin","op":">=","value":0.6}
 *   An atom with no op is true when the fact is truthy. Ops: == != >= > <= < in contains
 */
(function (g) {
  'use strict';
  const NS = (g.SMSFD = g.SMSFD || {});
  if (!NS.FraudScorer && typeof require === 'function') { try { require('./FraudScorer'); } catch (e) { /* ignore */ } }

  const OPS = ['==', '!=', '>=', '>', '<=', '<', 'in', 'contains'];
  const MAX_CYCLES = 500;

  function compare(actual, op, value) {
    if (actual === undefined && typeof value === 'number') actual = 0;
    switch (op) {
      case '==': return actual === value;
      case '!=': return actual !== value;
      case '>=': return typeof actual === 'number' && actual >= value;
      case '>': return typeof actual === 'number' && actual > value;
      case '<=': return typeof actual === 'number' && actual <= value;
      case '<': return typeof actual === 'number' && actual < value;
      case 'in': return Array.isArray(value) && value.indexOf(actual) >= 0;
      case 'contains': return typeof actual === 'string' && actual.indexOf(value) >= 0;
      default: return false;
    }
  }

  /** Evaluate a condition node; returns {ok, atoms:[{fact,op,value,actual,ok,negated}]}. */
  function evaluate(node, wm, negated) {
    if (!node || typeof node !== 'object') return { ok: false, atoms: [] };
    if (node.all) {
      const parts = node.all.map(n => evaluate(n, wm, negated));
      return { ok: parts.every(p => p.ok), atoms: [].concat(...parts.map(p => p.atoms)) };
    }
    if (node.any) {
      const parts = node.any.map(n => evaluate(n, wm, negated));
      return { ok: parts.some(p => p.ok), atoms: [].concat(...parts.map(p => p.atoms)) };
    }
    if (node.not) {
      const inner = evaluate(node.not, wm, !negated);
      return { ok: !inner.ok, atoms: inner.atoms };
    }
    if (typeof node.fact === 'string') {
      const actual = wm[node.fact];
      const ok = node.op ? compare(actual, node.op, node.value) : Boolean(actual);
      return { ok, atoms: [{ fact: node.fact, op: node.op || 'is true', value: node.value, actual, ok, negated: !!negated }] };
    }
    return { ok: false, atoms: [] };
  }

  function countAtoms(node) {
    if (!node) return 0;
    if (node.all) return node.all.reduce((s, n) => s + countAtoms(n), 0);
    if (node.any) return node.any.reduce((s, n) => s + countAtoms(n), 0);
    if (node.not) return countAtoms(node.not);
    return node.fact ? 1 : 0;
  }

  /** Human-readable IF-text for a condition tree. */
  function toText(node, depth) {
    depth = depth || 0;
    if (!node) return '';
    if (node.all) return node.all.map(n => toText(n, depth + 1)).map(s => (node.all.length > 1 && /\sOR\s/.test(s) ? '(' + s + ')' : s)).join(' AND ');
    if (node.any) { const s = node.any.map(n => toText(n, depth + 1)).join(' OR '); return depth > 0 ? '(' + s + ')' : s; }
    if (node.not) return 'NOT ' + toText(node.not, depth + 1);
    if (node.fact) return node.op ? node.fact + ' ' + node.op + ' ' + JSON.stringify(node.value) : node.fact;
    return '';
  }

  function validateCondition(node, path, errs) {
    path = path || 'conditions'; errs = errs || [];
    if (!node || typeof node !== 'object' || Array.isArray(node)) { errs.push(path + ': must be an object'); return errs; }
    const keys = ['all', 'any', 'not', 'fact'].filter(k => k in node);
    if (keys.length !== 1) { errs.push(path + ': exactly one of all/any/not/fact is required'); return errs; }
    if (node.all || node.any) {
      const arr = node.all || node.any;
      if (!Array.isArray(arr) || !arr.length) errs.push(path + ': must be a non-empty array');
      else arr.forEach((n, i) => validateCondition(n, path + '[' + i + ']', errs));
    } else if (node.not) validateCondition(node.not, path + '.not', errs);
    else {
      if (typeof node.fact !== 'string' || !node.fact) errs.push(path + ': fact must be a non-empty string');
      if (node.op !== undefined && OPS.indexOf(node.op) < 0) errs.push(path + ': unknown operator ' + node.op);
      if (node.op !== undefined && node.value === undefined) errs.push(path + ': value is required with an operator');
    }
    return errs;
  }

  function validateRule(rule, existingIds) {
    const errs = [];
    if (!rule || typeof rule !== 'object') return ['Rule must be an object'];
    if (!rule.id || !/^[A-Za-z][A-Za-z0-9_-]{0,15}$/.test(rule.id)) errs.push('id: letters/digits, starts with a letter, max 16 characters');
    if (existingIds && existingIds.indexOf(rule.id) >= 0) errs.push('id: "' + rule.id + '" already exists');
    if (!rule.name || !String(rule.name).trim()) errs.push('name is required');
    if (!rule.category || !String(rule.category).trim()) errs.push('category is required');
    if (!rule.group || !String(rule.group).trim()) errs.push('group is required');
    if (typeof rule.cf !== 'number' || isNaN(rule.cf) || rule.cf < -1 || rule.cf > 1) errs.push('cf must be a number between -1 and 1');
    if (!rule.explanation || !String(rule.explanation).trim()) errs.push('explanation is required');
    if (typeof rule.priority !== 'number' || isNaN(rule.priority)) errs.push('priority must be a number');
    validateCondition(rule.conditions, 'conditions', errs);
    const a = rule.action;
    if (!a || (a.type !== 'derive' && a.type !== 'score')) errs.push('action.type must be "derive" or "score"');
    else if (a.type === 'score' && ['legitimate', 'suspicious', 'high_risk'].indexOf(a.classification) < 0) errs.push('action.classification must be legitimate, suspicious or high_risk');
    else if (a.type === 'derive' && (!a.assert || typeof a.assert !== 'object' || !Object.keys(a.assert).length)) errs.push('action.assert must list at least one fact');
    return errs;
  }

  class InferenceEngine {
    constructor(kb) {
      if (!kb || !Array.isArray(kb.rules)) throw new Error('InferenceEngine requires a knowledge base with rules[]');
      this.kb = kb;
      this.thresholds = (kb.meta && kb.meta.thresholds) || undefined;
    }

    /**
     * Run forward chaining.
     * @param {object} facts flat fact map from NLPEngine
     * @returns {{fired:Array, trace:Array, derived:object, workingMemory:object, scoring:object, stats:object}}
     */
    run(facts) {
      const wm = Object.assign({}, facts);
      const rules = this.kb.rules.filter(r => r.enabled !== false).map(r => Object.assign({ _spec: countAtoms(r.conditions) }, r));
      const done = new Set(), trace = [], fired = [], derived = {}, conflicts = [];
      let cycle = 0;
      while (cycle < MAX_CYCLES) {
        const cs = [];
        for (const r of rules) {
          if (done.has(r.id)) continue;
          const ev = evaluate(r.conditions, wm);
          if (ev.ok) cs.push({ rule: r, atoms: ev.atoms });
        }
        if (!cs.length) break;
        // CONFLICT RESOLUTION: priority > specificity > |CF| > id
        cs.sort((a, b) => b.rule.priority - a.rule.priority || b.rule._spec - a.rule._spec || Math.abs(b.rule.cf) - Math.abs(a.rule.cf) || a.rule.id.localeCompare(b.rule.id));
        const pick = cs[0], r = pick.rule;
        cycle++;
        const entry = { cycle, conflictSet: cs.map(c => c.rule.id), selected: r.id, strategy: null, changes: {} };
        if (cs.length > 1) {
          const second = cs[1].rule;
          entry.strategy = r.priority !== second.priority ? 'priority (' + r.priority + ' > ' + second.priority + ')' : r._spec !== second._spec ? 'specificity (' + r._spec + ' conditions > ' + second._spec + ')' : Math.abs(r.cf) !== Math.abs(second.cf) ? 'higher certainty factor' : 'rule id order';
          conflicts.push({ cycle, selected: r.id, deferred: cs.slice(1).map(c => c.rule.id), strategy: entry.strategy });
        } else entry.strategy = 'only applicable rule';
        done.add(r.id);
        const info = { id: r.id, name: r.name, category: r.category, group: r.group, type: r.action.type, cf: r.cf, priority: r.priority, specificity: r._spec, critical: !!r.critical,
          classification: r.action.classification || null, technique: r.action.technique || null, explanation: r.explanation, description: r.description, cycle,
          evidence: pick.atoms.filter(a => a.ok && !a.negated).map(a => ({ fact: a.fact, op: a.op, value: a.value, actual: a.actual })), effectiveCf: r.cf };
        if (r.action.type === 'derive') {
          for (const k of Object.keys(r.action.assert)) if (wm[k] !== r.action.assert[k]) { wm[k] = r.action.assert[k]; derived[k] = r.action.assert[k]; entry.changes[k] = r.action.assert[k]; }
        } else {
          if (r.scaleBy) { const f = Number(wm[r.scaleBy]); info.effectiveCf = r.cf * (isNaN(f) ? 1 : Math.max(0, Math.min(1, f))); info.scaledBy = r.scaleBy; info.scaleValue = f; }
        }
        fired.push(info); trace.push(entry);
      }
      const scoringFired = fired.filter(f => f.type === 'score');
      const scoring = NS.FraudScorer.score(scoringFired, this.thresholds);
      return {
        fired, scoringFired, deriveFired: fired.filter(f => f.type === 'derive'), trace, conflicts, derived, workingMemory: wm, scoring,
        stats: { rulesTotal: this.kb.rules.length, rulesEnabled: rules.length, cycles: cycle, fired: fired.length, scoringFired: scoringFired.length, conflictCycles: conflicts.length }
      };
    }

    /** Evaluate a single rule against a working memory (used by the KB Explorer "Test rule" feature). */
    testRule(rule, wm) {
      const ev = evaluate(rule.conditions, wm);
      return { fires: ev.ok, atoms: ev.atoms };
    }
  }

  const API = { InferenceEngine, evaluate, toText, validateRule, validateCondition, countAtoms, OPS };
  NS.InferenceEngine = InferenceEngine; NS.Inference = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = InferenceEngine, module.exports.api = API;
})(typeof window !== 'undefined' ? window : globalThis);
