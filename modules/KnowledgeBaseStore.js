/**
 * KnowledgeBaseStore.js
 * Keeps an editable copy of the knowledge base in localStorage so that rules can be added,
 * edited, enabled/disabled and deleted without touching the NLP or 3D code.
 * The shipped data/kb.json is never modified; "Reset" restores it.
 */
(function (g) {
  'use strict';
  const NS = (g.SMSFD = g.SMSFD || {});
  if (!NS.Inference && typeof require === 'function') { try { require('../core/InferenceEngine'); } catch (e) { /* ignore */ } }
  const KEY = 'smsfd.kb.v1';
  const clone = o => JSON.parse(JSON.stringify(o));
  const mem = { v: null };
  function store() { try { const s = g.localStorage; s.setItem('__t', '1'); s.removeItem('__t'); return s; } catch (e) { return null; } }

  const KnowledgeBaseStore = {
    /** Returns {kb, custom}. A stored copy is used only if it is structurally valid. */
    load(defaultKb) {
      const s = store();
      try {
        const raw = s ? s.getItem(KEY) : mem.v;
        if (raw) {
          const kb = JSON.parse(raw);
          if (kb && Array.isArray(kb.rules) && kb.rules.length && kb.rules.every(r => NS.Inference.validateRule(r).length === 0)) return { kb, custom: true };
        }
      } catch (e) { /* fall through */ }
      return { kb: clone(defaultKb), custom: false };
    },
    save(kb) {
      const raw = JSON.stringify(kb), s = store();
      try { if (s) s.setItem(KEY, raw); else mem.v = raw; return true; } catch (e) { return false; }
    },
    reset() { const s = store(); try { if (s) s.removeItem(KEY); else mem.v = null; } catch (e) { /* ignore */ } },

    addRule(kb, rule) {
      const errs = NS.Inference.validateRule(rule, kb.rules.map(r => r.id));
      if (errs.length) return { ok: false, errors: errs };
      kb.rules.push(rule); return { ok: true, errors: [] };
    },
    updateRule(kb, id, rule) {
      const i = kb.rules.findIndex(r => r.id === id);
      if (i < 0) return { ok: false, errors: ['Rule not found'] };
      const errs = NS.Inference.validateRule(rule, kb.rules.filter(r => r.id !== id).map(r => r.id));
      if (errs.length) return { ok: false, errors: errs };
      kb.rules[i] = rule; return { ok: true, errors: [] };
    },
    setEnabled(kb, id, enabled) { const r = kb.rules.find(x => x.id === id); if (r) r.enabled = !!enabled; return !!r; },
    removeRule(kb, id) { const n = kb.rules.length; kb.rules = kb.rules.filter(r => r.id !== id); return kb.rules.length < n; },
    /** Validate a whole imported KB object. Returns array of error strings. */
    validateKb(kb) {
      if (!kb || !Array.isArray(kb.rules)) return ['File must contain a "rules" array'];
      const errs = [], seen = [];
      kb.rules.forEach(r => { NS.Inference.validateRule(r, seen).forEach(e => errs.push((r && r.id || '?') + ': ' + e)); if (r && r.id) seen.push(r.id); });
      return errs;
    }
  };

  NS.KnowledgeBaseStore = KnowledgeBaseStore;
  if (typeof module !== 'undefined' && module.exports) module.exports = KnowledgeBaseStore;
})(typeof window !== 'undefined' ? window : globalThis);
