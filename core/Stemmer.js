/**
 * Stemmer.js
 * Stage 4 of the NLP pipeline: stemming and morphological processing.
 *  - English: Porter (1980) suffix-stripping algorithm.
 *  - Kiswahili: rule-based analysis of verb morphology
 *    [negation][subject][tense][object]ROOT[extension/final vowel]
 *    against a list of known verb roots from the lexicon.
 */
(function (g) {
  'use strict';
  const NS = (g.SMSFD = g.SMSFD || {});

  // ------------------------------------------------------------ Porter (English)
  const isCons = (w, i) => {
    const c = w[i];
    if ('aeiou'.indexOf(c) >= 0) return false;
    if (c === 'y') return i === 0 ? true : !isCons(w, i - 1);
    return true;
  };
  function measure(s) {
    let n = 0, i = 0; const L = s.length;
    while (i < L && isCons(s, i)) i++;
    while (i < L) {
      while (i < L && !isCons(s, i)) i++;
      if (i >= L) break;
      n++;
      while (i < L && isCons(s, i)) i++;
    }
    return n;
  }
  const hasVowel = s => { for (let i = 0; i < s.length; i++) if (!isCons(s, i)) return true; return false; };
  const endsDouble = s => s.length >= 2 && s[s.length - 1] === s[s.length - 2] && isCons(s, s.length - 1);
  function cvc(s) {
    const L = s.length;
    if (L < 3) return false;
    if (!isCons(s, L - 1) || isCons(s, L - 2) || !isCons(s, L - 3)) return false;
    return 'wxy'.indexOf(s[L - 1]) < 0;
  }

  function porter(word) {
    let w = word;
    if (w.length <= 2) return w;
    // step 1a
    if (/sses$/.test(w)) w = w.slice(0, -2);
    else if (/ies$/.test(w)) w = w.slice(0, -2);
    else if (/ss$/.test(w)) { /* keep */ }
    else if (/s$/.test(w) && w.length > 3) w = w.slice(0, -1);
    // step 1b
    let flag = false;
    if (/eed$/.test(w)) { if (measure(w.slice(0, -3)) > 0) w = w.slice(0, -1); }
    else if (/ed$/.test(w) && hasVowel(w.slice(0, -2))) { w = w.slice(0, -2); flag = true; }
    else if (/ing$/.test(w) && hasVowel(w.slice(0, -3))) { w = w.slice(0, -3); flag = true; }
    if (flag) {
      if (/(at|bl|iz)$/.test(w)) w += 'e';
      else if (endsDouble(w) && !/[lsz]$/.test(w)) w = w.slice(0, -1);
      else if (measure(w) === 1 && cvc(w)) w += 'e';
    }
    // step 1c
    if (/y$/.test(w) && hasVowel(w.slice(0, -1))) w = w.slice(0, -1) + 'i';
    // step 2
    const s2 = [['ational', 'ate'], ['tional', 'tion'], ['izer', 'ize'], ['ation', 'ate'], ['ator', 'ate'], ['alism', 'al'], ['iveness', 'ive'], ['fulness', 'ful'], ['ousness', 'ous'], ['aliti', 'al'], ['iviti', 'ive'], ['biliti', 'ble']];
    for (const [suf, rep] of s2) if (w.endsWith(suf)) { const st = w.slice(0, -suf.length); if (measure(st) > 0) w = st + rep; break; }
    // step 3
    const s3 = [['icate', 'ic'], ['ative', ''], ['alize', 'al'], ['iciti', 'ic'], ['ical', 'ic'], ['ful', ''], ['ness', '']];
    for (const [suf, rep] of s3) if (w.endsWith(suf)) { const st = w.slice(0, -suf.length); if (measure(st) > 0) w = st + rep; break; }
    // step 4
    const s4 = ['al', 'ance', 'ence', 'er', 'ic', 'able', 'ible', 'ant', 'ement', 'ment', 'ent', 'ion', 'ou', 'ism', 'ate', 'iti', 'ous', 'ive', 'ize'];
    for (const suf of s4.sort((a, b) => b.length - a.length)) {
      if (w.endsWith(suf)) {
        const st = w.slice(0, -suf.length);
        if (measure(st) > 1 && (suf !== 'ion' || /[st]$/.test(st))) w = st;
        break;
      }
    }
    // step 5
    if (/e$/.test(w)) {
      const st = w.slice(0, -1), m = measure(st);
      if (m > 1 || (m === 1 && !cvc(st))) w = st;
    }
    if (measure(w) > 1 && /ll$/.test(w)) w = w.slice(0, -1);
    return w;
  }

  // ------------------------------------------------------------ Kiswahili
  const DEFAULT_PREFIX = /^(ha|si)?(ni|u|a|tu|m|wa|i|li|ya|ki|vi|zi|ku|pa|hu)?(na|me|li|ta|ka|ki|hu|sha|ja|nge|ngali|ku)?(ni|ku|m|tu|wa|mw|i|li|ya|ki|vi|zi|u|pa)?$/;
  const DEFAULT_ENDINGS = ['ishia', 'iwa', 'ewa', 'ika', 'eka', 'isha', 'esha', 'iana', 'ana', 'wa', 'ia', 'ie', 'ea', 'ee', 'a', 'e', 'i'];

  class Stemmer {
    /**
     * @param {object} lex lexicon (uses swahiliVerbs, swahiliEndings, preserve lists)
     * @param {Set<string>} [protectedWords] English words that must not be treated as Swahili verbs
     */
    constructor(lex, protectedWords) {
      lex = lex || {};
      this.roots = (lex.swahiliVerbs || []).map(v => v.replace(/a$/, '')).filter(r => r.length >= 3).sort((a, b) => b.length - a.length);
      this.endings = new Set([''].concat(lex.swahiliEndings || DEFAULT_ENDINGS));
      this.prefixRx = DEFAULT_PREFIX;
      this.protectedWords = protectedWords || new Set();
      this.cache = new Map();
    }

    /** Kiswahili morphological analysis. Returns {root, prefix, suffix} or null. */
    analyseSwahili(tok) {
      if (tok.length < 4 || this.protectedWords.has(tok) || /\d|[<>]/.test(tok)) return null;
      for (const root of this.roots) {
        const idx = tok.indexOf(root);
        if (idx < 0) continue;
        const prefix = tok.slice(0, idx), suffix = tok.slice(idx + root.length);
        if (!this.endings.has(suffix)) continue;
        if (prefix === '' && suffix === '') continue;
        if (prefix !== '' && !this.prefixRx.test(prefix)) continue;
        if (prefix === '' && suffix !== 'a') continue; // bare form must be the infinitive-like verb itself
        return { root, prefix, suffix };
      }
      return null;
    }

    /** Stem a single normalised token. Placeholders and numbers are returned untouched. */
    stem(tok) {
      if (!tok || tok[0] === '<' || /\d/.test(tok)) return tok;
      const hit = this.cache.get(tok);
      if (hit !== undefined) return hit;
      let out;
      const sw = this.analyseSwahili(tok);
      out = sw ? sw.root : porter(tok);
      this.cache.set(tok, out);
      return out;
    }

    kind(tok) { return this.analyseSwahili(tok) ? 'sw' : 'en'; }
  }

  const API = { Stemmer, porter, measure };
  NS.Stemmer = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
