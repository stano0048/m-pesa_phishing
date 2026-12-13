/**
 * NgramAnalyzer.js
 * Stage 6 of the NLP pipeline: unigram/bigram/trigram feature extraction and
 * matching against the lexicon phrase inventory (in stem space, so that
 * "blocked", "blocking" and "block" all match the same n-gram).
 */
(function (g) {
  'use strict';
  const NS = (g.SMSFD = g.SMSFD || {});

  /** Generate all n-grams of size n from an array of items (no boundary crossing). */
  function ngrams(items, n, isBoundary) {
    const out = [];
    for (let i = 0; i + n <= items.length; i++) {
      let ok = true;
      for (let j = i; j < i + n; j++) if (isBoundary && isBoundary(items[j])) { ok = false; break; }
      if (ok) out.push({ i, gram: items.slice(i, i + n) });
    }
    return out;
  }

  /** Frequency table of n-grams over a list of strings. */
  function frequency(words, n) {
    const f = new Map();
    for (const { gram } of ngrams(words, n)) {
      const k = gram.join(' ');
      f.set(k, (f.get(k) || 0) + 1);
    }
    return Array.from(f.entries()).map(([gram, count]) => ({ gram, count })).sort((a, b) => b.count - a.count || a.gram.localeCompare(b.gram));
  }

  /**
   * Build a lookup index of lexicon phrases keyed by their first stem.
   * @param {object} categories lexicon.categories: {cat: [[phrase, weight, lang], ...]}
   * @param {function} stemFn word -> stem
   */
  function buildIndex(categories, stemFn, skipWords) {
    const skip = new Set(skipWords || []);
    const index = new Map();
    let total = 0;
    for (const cat of Object.keys(categories)) {
      for (const [phrase, weight, lang] of categories[cat]) {
        const words = phrase.toLowerCase().split(/\s+/).filter(w => w && !skip.has(w));
        if (!words.length) continue;
        const stems = words.map(stemFn);
        const entry = { category: cat, phrase, weight, lang: lang || 'en', stems, n: stems.length };
        const key = stems[0];
        if (!index.has(key)) index.set(key, []);
        index.get(key).push(entry);
        total++;
      }
    }
    for (const list of index.values()) list.sort((a, b) => b.n - a.n);
    index.total = total;
    return index;
  }

  /**
   * Find lexicon phrases in a token stream.
   * @param {Array<{stem:string, boundary?:boolean}>} tokens token stream including boundary markers
   * @returns {Array} hits {entry, from, to} (token indices, inclusive-exclusive)
   */
  function match(tokens, index) {
    const hits = [];
    for (let i = 0; i < tokens.length; i++) {
      const t = tokens[i];
      if (t.boundary) continue;
      const cands = index.get(t.stem);
      if (!cands) continue;
      for (const e of cands) {
        if (i + e.n > tokens.length) continue;
        let ok = true;
        for (let k = 0; k < e.n; k++) {
          const tk = tokens[i + k];
          if (tk.boundary || tk.stem !== e.stems[k]) { ok = false; break; }
        }
        if (ok) hits.push({ entry: e, from: i, to: i + e.n });
      }
    }
    return hits;
  }

  /** Probabilistic-sum combination of weights (fuzzy algebraic sum / noisy-OR). */
  function noisyOr(ws) { return 1 - ws.reduce((p, w) => p * (1 - w), 1); }

  const API = { ngrams, frequency, buildIndex, match, noisyOr };
  NS.NgramAnalyzer = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
