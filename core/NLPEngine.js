/**
 * NLPEngine.js
 * Custom client-side NLP pipeline for Kenyan SMS (English / Kiswahili / Sheng).
 *
 *  Stage 1 Text normalisation        Stage 5 Named entity recognition
 *  Stage 2 Tokenisation              Stage 6 N-gram feature extraction
 *  Stage 3 Stop-word filtering       Stage 7 Fuzzy urgency / coercion analysis
 *  Stage 4 Stemming / morphology     Stage 8 Similarity (TF-IDF cosine)
 *
 * The engine returns structured data ("facts") for the InferenceEngine. It does
 * NOT decide the final classification; that is the job of the expert system.
 */
(function (g) {
  'use strict';
  const NS = (g.SMSFD = g.SMSFD || {});
  function dep(name, file) {
    if (!NS[name] && typeof require === 'function') { try { require(file); } catch (e) { /* ignore */ } }
    return NS[name];
  }
  const EE = dep('EntityExtractor', './EntityExtractor');
  const ST = dep('Stemmer', './Stemmer');
  const NG = dep('NgramAnalyzer', './NgramAnalyzer');

  const MAX_LEN = 2000;
  const BRANDS = ['mpesa', 'safaricom', 'fuliza', 'mshwari'];
  const PLACEHOLDER = { txn: '<txn>', phone: '<phone>', paybill: '<paybill>', till: '<till>', amount: '<amount>', url: '<url>', ussd: '<ussd>', date: '<date>', time: '<time>' };
  const TOKEN_RX = /<(?:txn|phone|paybill|till|amount|url|ussd|date|time)>|[\p{L}\p{N}@$]+(?:[-'’\/][\p{L}\p{N}]+)*|[.!?;\n]/gu;

  // lexicon category roles
  const RISK_CATS = ['urgency', 'immediate_action', 'threat', 'suspension', 'loss', 'confidential', 'pin', 'otp', 'credential_verb', 'reversal_request', 'mistaken',
    'upgrade', 'prize', 'payment_request', 'fee', 'link_action', 'verify', 'secrecy', 'ussd_action', 'callback', 'customer_care', 'official_voice', 'greeting_generic'];
  const URGENCY_CATS = ['urgency', 'immediate_action'];
  const COERCION_CATS = ['threat', 'suspension', 'loss', 'secrecy'];
  const THREAT_CATS = ['threat', 'suspension'];
  const CAT_LABEL = {
    urgency: 'Urgency', immediate_action: 'Immediate action', threat: 'Threat', suspension: 'Account suspension', loss: 'Financial loss', confidential: 'Confidential information',
    pin: 'PIN', otp: 'OTP / code', credential_verb: 'Credential verb', reversal_request: 'Reversal request', mistaken: 'Mistaken-transfer claim', upgrade: 'Upgrade lure',
    prize: 'Prize claim', payment_request: 'Payment request', fee: 'Advance fee', link_action: 'Link action', verify: 'Verification request', secrecy: 'Secrecy demand',
    ussd_action: 'USSD instruction', callback: 'Callback request', customer_care: 'Customer-care claim', official_voice: 'Official voice', greeting_generic: 'Generic greeting',
    fuliza: 'Fuliza', warning: 'Security advice', genuine_marker: 'Genuine-notice wording', brand_mpesa: 'M-Pesa brand', brand_safaricom: 'Safaricom brand', brand_fuliza: 'Fuliza brand',
    brand_bank: 'Other financial brand', reversal_notice: 'Reversal notice'
  };

  const clamp01 = x => Math.max(0, Math.min(1, x));
  const round3 = x => Math.round(x * 1000) / 1000;
  const tri = (x, a, b, c) => x <= a || x >= c ? 0 : x === b ? 1 : x < b ? (x - a) / (b - a) : (c - x) / (c - b);
  const trapUp = (x, a, b) => x <= a ? 0 : x >= b ? 1 : (x - a) / (b - a);
  const trapDown = (x, a, b) => x <= a ? 1 : x >= b ? 0 : (b - x) / (b - a);
  function memberships(x) {
    return { low: round3(trapDown(x, 0.2, 0.45)), medium: round3(tri(x, 0.25, 0.5, 0.8)), high: round3(trapUp(x, 0.55, 0.8)) };
  }
  function label(x) { const m = memberships(x); return m.high >= m.medium && m.high >= m.low ? 'high' : m.medium >= m.low ? 'medium' : 'low'; }

  class NLPEngine {
    constructor(lexicon) {
      if (!lexicon || !lexicon.categories) throw new Error('NLPEngine requires a lexicon with categories');
      this.lex = lexicon;
      this.abbr = lexicon.abbreviations || {};
      this.swMap = lexicon.swahiliNormalization || {};
      this.shMap = lexicon.shengNormalization || {};
      this.stopEn = new Set(lexicon.stopwords.en);
      this.stopSw = new Set(lexicon.stopwords.sw);
      this.negations = new Set(lexicon.negations);
      this.negExceptions = new Set(lexicon.negationExceptions || []);
      this.preserve = new Set(lexicon.preserveWords || []);
      this.negatable = new Set(lexicon.negatableCategories || []);
      this._buildVocab();
      this.stemmer = new ST.Stemmer(lexicon, this.enVocab);
      this.skip = new Set(lexicon.skipWords || []);
      this.index = NG.buildIndex(lexicon.categories, w => this.stemmer.stem(w), lexicon.skipWords);
      this._buildPrototypes();
    }

    // ------------------------------------------------------------ setup helpers
    _buildVocab() {
      const lex = this.lex, en = new Set(lex.stopwords.en), sw = new Set(lex.stopwords.sw), brand = new Set(BRANDS.concat(['lipa', 'na']));
      for (const cat of Object.keys(lex.categories)) {
        for (const [phrase, , lang] of lex.categories[cat]) {
          for (const w of phrase.toLowerCase().split(/\s+/)) {
            if (w[0] === '<' || brand.has(w)) continue;
            (lang === 'en' ? en : sw).add(w);
          }
        }
      }
      for (const k of Object.keys(this.swMap)) { sw.add(k); sw.add(this.swMap[k]); }
      for (const k of Object.keys(this.shMap)) { sw.add(k); sw.add(this.shMap[k]); }
      for (const v of lex.swahiliVerbs || []) sw.add(v);
      ['pesa', 'simu', 'namba', 'akaunti', 'tafadhali', 'asante', 'karibu', 'mteja', 'hio', 'hiyo', 'hii', 'sasa', 'tuma', 'kwa'].forEach(w => sw.add(w));
      // words present in both lists are treated as English (protected from Swahili verb analysis)
      for (const w of sw) if (en.has(w) && !lex.stopwords.sw.includes(w)) sw.delete(w);
      this.enVocab = en; this.swVocab = sw;
    }

    _collapse(w) {
      const c = w.replace(/(.)\1{2,}/g, '$1$1');
      const single = c.replace(/(.)\1+/g, '$1');
      return (this.enVocab.has(single) || this.swVocab.has(single)) ? single : c;
    }

    /** Stage 1 (per chunk): lower-case, join hyphenated brands, de-obfuscate brands, expand abbreviations, normalise Kiswahili/Sheng. */
    normChunk(raw) {
      const c = raw.toLowerCase().replace(/['’]/g, '');
      if (c === 'a/c') return { words: ['account'], obf: false };
      let parts = [c];
      if (/[-\/]/.test(c)) {
        const joined = c.replace(/[-\/]/g, '');
        if (BRANDS.indexOf(joined) >= 0) return { words: [joined], obf: false };
        parts = c.split(/[-\/]+/).filter(Boolean);
      }
      const words = []; let obf = false;
      for (const part of parts) {
        if (/[a-z]/.test(part) && /[\d@$]/.test(part)) {
          const l = EE.leet(part);
          const b = BRANDS.find(x => l === x || (l.length >= 5 && Math.abs(l.length - x.length) <= 1 && EE.levenshtein(l, x) <= 1));
          if (b) { words.push(b); obf = true; continue; }
        }
        const w = /\d/.test(part) ? part : this._collapse(part);
        const rep = this.abbr[w] !== undefined ? this.abbr[w] : this.swMap[w] !== undefined ? this.swMap[w] : this.shMap[w];
        if (rep !== undefined && rep !== w) words.push.apply(words, rep.split(' ')); else words.push(w);
      }
      return { words, obf };
    }

    /** Stage 2: tokenise with original character offsets. Entities become placeholder tokens. */
    tokenize(text, entities) {
      const tokens = []; let obfuscated = false, pos = 0;
      const scan = (from, to) => {
        const seg = text.slice(from, to);
        TOKEN_RX.lastIndex = 0; let m;
        while ((m = TOKEN_RX.exec(seg))) {
          const start = from + m.index, end = start + m[0].length, raw = m[0];
          if (/^[.!?;\n]$/.test(raw)) { tokens.push({ raw, norm: '.', stem: '.', start, end, type: 'boundary', boundary: true }); continue; }
          if (raw[0] === '<') { tokens.push({ raw, norm: raw, stem: raw, start, end, type: 'placeholder' }); continue; }
          const r = this.normChunk(raw);
          if (r.obf) obfuscated = true;
          for (const w of r.words) tokens.push({ raw, norm: w, stem: '', start, end, type: 'word', obf: r.obf });
        }
      };
      for (const e of entities) {
        if (e.start > pos) scan(pos, e.start);
        tokens.push({ raw: text.slice(e.start, e.end), norm: PLACEHOLDER[e.type], stem: PLACEHOLDER[e.type], start: e.start, end: e.end, type: 'placeholder', entity: e.type });
        pos = e.end;
      }
      if (pos < text.length) scan(pos, text.length);
      return { tokens, obfuscated };
    }

    /** Stage 3 + 4: stop-word marking and stemming. */
    filterAndStem(tokens) {
      let removed = 0;
      for (const t of tokens) {
        if (t.boundary) continue;
        if (t.type === 'word') t.stem = this.stemmer.stem(t.norm);
        const isStop = t.type === 'word' && (this.stopEn.has(t.norm) || this.stopSw.has(t.norm)) && !this.negations.has(t.norm) && !this.preserve.has(t.norm);
        t.stop = isStop;
        if (isStop) removed++;
      }
      return removed;
    }

    _isNegated(tokens, from) {
      let seen = 0;
      for (let k = from - 1; k >= 0 && seen < 3; k--) {
        const t = tokens[k];
        if (t.boundary) return false;
        seen++;
        if (this.negations.has(t.norm)) {
          const nxt = tokens[k + 1];
          if (nxt && !nxt.boundary && this.negExceptions.has(nxt.norm)) continue;
          return t.norm;
        }
      }
      return false;
    }

    _selectNonOverlapping(hits) {
      const sorted = hits.slice().sort((a, b) => b.weight - a.weight || (b.to - b.from) - (a.to - a.from));
      const acc = [];
      for (const h of sorted) if (!acc.some(a => h.from < a.to && a.from < h.to)) acc.push(h);
      return acc;
    }

    // ------------------------------------------------------------ similarity (Stage 8)
    _simFeatures(tokens) {
      const stems = tokens.filter(t => !t.boundary && !t.stop && t.type !== 'boundary').map(t => t.stem);
      const feats = new Map();
      stems.forEach((s, i) => {
        feats.set(s, (feats.get(s) || 0) + 1);
        if (i + 1 < stems.length) { const b = s + '_' + stems[i + 1]; feats.set(b, (feats.get(b) || 0) + 1); }
      });
      return feats;
    }
    _buildPrototypes() {
      const pats = this.lex.patterns || [];
      const docs = pats.map(p => {
        const tk = this.tokenize(p.text.toLowerCase(), []).tokens; this.filterAndStem(tk);
        return { id: p.id, type: p.type, name: p.name, feats: this._simFeatures(tk) };
      });
      const N = docs.length, df = new Map();
      for (const d of docs) for (const k of d.feats.keys()) df.set(k, (df.get(k) || 0) + 1);
      this._idf = k => Math.log((N + 1) / ((df.get(k) || 0) + 1)) + 1;
      this._protos = docs.map(d => ({ id: d.id, type: d.type, name: d.name, vec: this._vec(d.feats) }));
    }
    _vec(feats) {
      const v = new Map(); let n = 0;
      for (const [k, c] of feats) { const w = (1 + Math.log(c)) * this._idf(k); v.set(k, w); n += w * w; }
      n = Math.sqrt(n) || 1;
      for (const [k, w] of v) v.set(k, w / n);
      return v;
    }
    _cos(a, b) { let s = 0; const [x, y] = a.size < b.size ? [a, b] : [b, a]; for (const [k, w] of x) { const o = y.get(k); if (o) s += w * o; } return s; }
    similarity(tokens) {
      const v = this._vec(this._simFeatures(tokens));
      const scored = this._protos.map(p => ({ id: p.id, type: p.type, name: p.name, score: round3(this._cos(v, p.vec)) })).sort((a, b) => b.score - a.score);
      const best = type => (scored.find(s => s.type === type) || { score: 0 }).score;
      const fraud = best('fraud'), legit = best('legit');
      return { fraud, legit, margin: round3(fraud - legit), top: scored.slice(0, 3), prototypes: this._protos.length };
    }

    // ------------------------------------------------------------ main entry
    /**
     * Run the full pipeline.
     * @param {string} rawText SMS body
     * @param {{sender?:string, category?:string}} [opts]
     */
    analyze(rawText, opts) {
      opts = opts || {};
      const stageLog = []; let t0 = (typeof performance !== 'undefined' ? performance.now() : Date.now());
      const mark = (id, name, detail) => { const t1 = (typeof performance !== 'undefined' ? performance.now() : Date.now()); stageLog.push({ id, name, detail, ms: Math.round((t1 - t0) * 100) / 100 }); t0 = t1; };

      let text = String(rawText == null ? '' : rawText).normalize('NFKC').replace(/[​-‍﻿]/g, '');
      const truncated = text.length > MAX_LEN; if (truncated) text = text.slice(0, MAX_LEN);

      // Stage 5 runs on the raw text first so that numbers/codes survive normalisation
      const ents = EE.extract(text, this.lex);
      const sender = EE.analyseSender(opts.sender, this.lex);

      // Stages 1-2
      const tk = this.tokenize(text, ents.list);
      const tokens = tk.tokens;
      const words = tokens.filter(t => !t.boundary);
      mark(1, 'Text normalisation', 'Case folding, abbreviation expansion, Kiswahili/Sheng normalisation, brand de-obfuscation' + (tk.obfuscated ? ' (obfuscated brand found)' : ''));
      mark(2, 'Tokenisation', words.length + ' tokens, ' + ents.list.length + ' entity spans preserved as placeholders');

      // Stages 3-4
      const removed = this.filterAndStem(tokens);
      const content = words.filter(t => !t.stop);
      mark(3, 'Stop-word filtering', removed + ' stop words marked, ' + content.length + ' content tokens kept (negations preserved)');
      mark(4, 'Stemming and morphology', 'English Porter stemming and Kiswahili verb-root analysis applied');
      mark(5, 'Named entity recognition', ents.list.length + ' entities: ' + Object.keys(ents.summary).filter(k => ents.summary[k].length).map(k => k + ' ' + ents.summary[k].length).join(', ') || 'none');

      // Stage 6: phrase / n-gram matching
      // articles are skipped for phrase matching so "pay a Ksh 150" matches "pay <amount>"
      const stream = tokens.filter(t => !(t.type === 'word' && this.skip.has(t.norm)));
      const raw = NG.match(stream, this.index);
      const hits = raw.map(h => {
        const e = h.entry, neg = this.negatable.has(e.category) ? this._isNegated(stream, h.from) : false;
        const first = stream[h.from], last = stream[h.to - 1];
        return { category: e.category, phrase: e.phrase, weight: e.weight, lang: e.lang, n: e.n, from: h.from, to: h.to, start: first.start, end: last.end, surface: text.slice(first.start, last.end), negated: !!neg, negatedBy: neg || null };
      });
      // a hit nested inside a negated hit of the same category is negated too ("never share your PIN": PIN)
      for (const h of hits) {
        if (h.negated) continue;
        const outer = hits.find(o => o.negated && o.category === h.category && o.from <= h.from && h.to <= o.to);
        if (outer) { h.negated = true; h.negatedBy = outer.negatedBy; }
      }
      const active = hits.filter(h => !h.negated);
      const lexScores = {};
      for (const c of Object.keys(this.lex.categories)) lexScores[c] = 0;
      for (const h of active) if (h.weight > lexScores[h.category]) lexScores[h.category] = h.weight;

      const contentWords = words.filter(t => !t.stop).map(t => t.norm);
      const allWords = words.map(t => t.norm);
      const bigramFreq = NG.frequency(allWords, 2).slice(0, 12), trigramFreq = NG.frequency(allWords, 3).slice(0, 12);
      const ngramHits = this._dedupe(active.filter(h => h.n >= 2 && RISK_CATS.indexOf(h.category) >= 0 && h.weight >= 0.5)).sort((a, b) => b.weight - a.weight);
      mark(6, 'N-gram feature extraction', bigramFreq.length + ' bigram / ' + trigramFreq.length + ' trigram features; ' + ngramHits.length + ' suspicious n-gram matches');

      // Stage 7: fuzzy urgency & coercion
      const exclaim = (text.match(/!/g) || []).length;
      const group = cats => NG.noisyOr(this._selectNonOverlapping(active.filter(h => cats.indexOf(h.category) >= 0)).map(h => h.weight));
      let urgency = group(URGENCY_CATS);
      if (urgency > 0) urgency = clamp01(urgency + 0.05 * Math.min(3, exclaim));
      const coercion = group(COERCION_CATS), threat = group(THREAT_CATS);
      const confidential = group(['pin', 'otp', 'confidential']);
      const pressure = clamp01(0.5 * urgency + 0.5 * coercion + 0.5 * Math.min(urgency, coercion));
      const fuzzy = {
        urgency: round3(urgency), coercion: round3(coercion), threat: round3(threat), confidential: round3(confidential), pressure: round3(pressure),
        labels: { urgency: label(urgency), coercion: label(coercion), threat: label(threat), pressure: label(pressure) },
        memberships: { urgency: memberships(urgency), coercion: memberships(coercion), pressure: memberships(pressure) }
      };
      mark(7, 'Fuzzy urgency and coercion', 'urgency ' + fuzzy.urgency.toFixed(2) + ', coercion ' + fuzzy.coercion.toFixed(2) + ', pressure ' + fuzzy.pressure.toFixed(2));

      // Stage 8: similarity
      const sim = this.similarity(tokens);
      mark(8, 'Similarity and classification features', 'TF-IDF cosine vs ' + sim.prototypes + ' prototypes; fraud ' + sim.fraud.toFixed(2) + ', genuine ' + sim.legit.toFixed(2));

      // language mix
      let enHits = 0, swHits = 0, shHits = 0;
      const shSet = new Set(Object.keys(this.shMap).concat(Object.values(this.shMap)));
      for (const t of words) {
        if (t.type !== 'word' || BRANDS.indexOf(t.norm) >= 0 || /\d/.test(t.norm)) continue;
        const isSw = this.swVocab.has(t.norm) || this.stemmer.kind(t.norm) === 'sw';
        if (isSw) { swHits++; if (shSet.has(t.norm)) shHits++; } else if (this.enVocab.has(t.norm)) enHits++;
      }
      const total = enHits + swHits || 1;
      const language = { en: enHits, sw: swHits, sheng: shHits, mixed: swHits >= 2 && enHits >= 2, dominant: swHits === 0 && enHits === 0 ? 'unknown' : swHits > enHits ? (shHits > 0 ? 'Kiswahili/Sheng' : 'Kiswahili') : 'English', swShare: round3(swHits / total) };

      // structure
      const firstEnt = ents.list[0];
      const confirmKeyword = /^\s*(?:[A-Z0-9]{10}\s+)?confirmed\b/i.test(text);
      const hasBalance = /balance/i.test(text);
      const c = ents.counts;
      const confirmComplete = !!(firstEnt && firstEnt.type === 'txn' && firstEnt.meta.valid && firstEnt.start <= 3 && confirmKeyword && c.amount_count >= 1 && hasBalance && (ents.summary.dates.length || ents.summary.times.length));
      const generic = active.some(h => h.category === 'greeting_generic' && h.weight >= 0.5 && h.from <= 6);
      let letters = 0, caps = 0; let stripped = ''; let p = 0;
      for (const e of ents.list) { stripped += text.slice(p, e.start) + ' '; p = e.end; } stripped += text.slice(p);
      for (const ch of stripped) { if (/\p{L}/u.test(ch)) { letters++; if (ch !== ch.toLowerCase() && ch === ch.toUpperCase()) caps++; } }
      const capsRatio = letters >= 12 ? round3(caps / letters) : 0;
      const struct = { obfuscated_brand: tk.obfuscated, confirm_keyword: confirmKeyword, confirm_complete: confirmComplete, mixed_language: language.mixed, generic_greeting: generic, caps_ratio: capsRatio, exclaim_count: exclaim };

      // facts for the inference engine
      const facts = {};
      for (const k of Object.keys(lexScores)) facts['lex.' + k] = lexScores[k];
      for (const k of Object.keys(c)) facts['ent.' + k] = c[k];
      for (const k of Object.keys(struct)) facts['struct.' + k] = struct[k];
      for (const k of ['urgency', 'coercion', 'threat', 'confidential', 'pressure']) facts['fuzzy.' + k] = fuzzy[k];
      facts['sim.fraud'] = sim.fraud; facts['sim.legit'] = sim.legit; facts['sim.margin'] = sim.margin;
      facts['sender.known'] = sender.provided; facts['sender.unknown'] = !sender.provided; facts['sender.official'] = sender.official;
      facts['sender.personal'] = sender.personal; facts['sender.mimic'] = sender.mimic; facts['sender.intl'] = sender.intl;

      const anomalies = this._anomalies({ ents, sender, struct, text, tokens: words.length, truncated });
      const highlights = this._highlights(active.filter(h => RISK_CATS.indexOf(h.category) >= 0 && h.weight >= 0.5), hits.filter(h => h.negated && h.weight >= 0.5));
      const suspiciousPhrases = this._dedupe(active.filter(h => RISK_CATS.indexOf(h.category) >= 0 && h.weight >= 0.5)).sort((a, b) => b.weight - a.weight)
        .map(h => ({ phrase: h.phrase, surface: h.surface, category: h.category, label: CAT_LABEL[h.category] || h.category, weight: h.weight, lang: h.lang, start: h.start, end: h.end }));
      const neutralised = this._dedupe(hits.filter(h => h.negated && h.weight >= 0.5)).map(h => ({ phrase: h.phrase, surface: h.surface, category: h.category, negatedBy: h.negatedBy, start: h.start, end: h.end }));
      const context = this._dedupe(active.filter(h => ['warning', 'genuine_marker', 'brand_mpesa', 'brand_safaricom', 'brand_fuliza', 'brand_bank', 'fuliza'].indexOf(h.category) >= 0 && h.weight >= 0.5))
        .map(h => ({ phrase: h.phrase, surface: h.surface, category: h.category, label: CAT_LABEL[h.category] || h.category, weight: h.weight, start: h.start, end: h.end }));

      return {
        input: { text, sender: sender.raw, category: opts.category || '', truncated },
        tokens: tokens.map(t => ({ raw: t.raw, norm: t.norm, stem: t.stem, type: t.type, stop: !!t.stop, start: t.start, end: t.end })),
        counts: { tokens: words.length, content: content.length, stopRemoved: removed, sentences: (() => { let n = 0, open = false; for (const t of tokens) { if (t.boundary) { if (open) n++; open = false; } else if (t.type === 'word') open = true; } return n + (open ? 1 : 0); })(), characters: text.length },
        contentWords,
        entities: ents, sender,
        lexicon: { scores: lexScores, hits: hits.map(h => ({ category: h.category, phrase: h.phrase, surface: h.surface, weight: h.weight, lang: h.lang, n: h.n, negated: h.negated, negatedBy: h.negatedBy, start: h.start, end: h.end })) },
        suspiciousPhrases, neutralised, context,
        ngrams: { bigrams: bigramFreq, trigrams: trigramFreq, hits: ngramHits.map(h => ({ phrase: h.phrase, surface: h.surface, n: h.n, category: h.category, weight: h.weight })), score: round3(NG.noisyOr(ngramHits.map(h => h.weight))) },
        fuzzy, similarity: sim, language, structure: struct, anomalies, highlights, facts, stages: stageLog
      };
    }

    _dedupe(list) {
      const seen = new Set(), out = [];
      for (const h of list.slice().sort((a, b) => b.weight - a.weight)) {
        const k = h.category + '|' + h.start + '|' + h.end;
        const overl = out.some(o => o.category === h.category && h.start < o.end && o.start < h.end);
        if (seen.has(k) || overl) continue;
        seen.add(k); out.push(h);
      }
      return out;
    }

    _highlights(active, negated) {
      const spans = this._dedupe(active).map(h => ({ start: h.start, end: h.end, category: h.category, weight: h.weight, phrase: h.phrase, kind: 'risk' }));
      for (const h of this._dedupe(negated)) spans.push({ start: h.start, end: h.end, category: h.category, weight: h.weight, phrase: h.phrase, kind: 'negated' });
      return spans.sort((a, b) => a.start - b.start || b.weight - a.weight);
    }

    _anomalies(ctx) {
      const a = [], { ents, sender, struct } = ctx, c = ents.counts;
      const add = (id, label, detail, severity) => a.push({ id, label, detail, severity });
      for (const e of ents.summary.txn) if (!e.meta.valid) add('invalid_txn', 'Invalid transaction code format', '"' + e.value + '": ' + e.meta.reasons.join('; '), 'high');
      if (struct.confirm_keyword && c.txn_valid_count === 0) add('confirm_no_code', 'Confirmation wording without a valid transaction code', 'Genuine M-Pesa confirmations begin with a 10-character code.', 'high');
      if (struct.obfuscated_brand) add('obfuscated_brand', 'Obfuscated brand spelling', 'A brand name is spelt with digits or symbols to evade filters.', 'high');
      if (sender.provided && sender.personal) add('personal_sender', 'Sent from a personal mobile number', 'Official notices use alphanumeric sender IDs, not personal numbers.', 'medium');
      if (sender.mimic) add('mimic_sender', 'Look-alike sender ID', 'Sender "' + sender.raw + '" resembles an official ID.', 'high');
      if (sender.intl) add('intl_sender', 'International sender number', 'Not a Kenyan number.', 'medium');
      if (sender.provided && !sender.official && !sender.personal && !sender.mimic && !sender.intl) add('unverified_sender', 'Sender not on the official reference list', 'Cannot be verified offline.', 'low');
      if (!sender.provided) add('no_sender', 'Sender not supplied', 'Sender-based checks were skipped, which reduces certainty.', 'info');
      if (struct.generic_greeting) add('generic_greeting', 'Generic greeting', 'The message does not address the recipient by name.', 'low');
      if (struct.caps_ratio >= 0.4) add('caps', 'Excessive capital letters', 'Capital-letter ratio ' + Math.round(struct.caps_ratio * 100) + '%.', 'low');
      if (struct.exclaim_count >= 2) add('exclaim', 'Repeated exclamation marks', struct.exclaim_count + ' exclamation marks.', 'low');
      for (const u of ents.summary.urls) if (u.meta.flags.length) add('url', 'Suspicious link: ' + u.meta.host, u.meta.flags.join('; '), u.meta.suspicious ? 'high' : 'low');
      for (const u of ents.summary.ussd) if (u.meta.flags.length && (u.meta.forwarding || u.meta.embeddedNumber || u.meta.unknown)) add('ussd', 'USSD code ' + u.value, u.meta.flags.join('; '), u.meta.forwarding || u.meta.embeddedNumber ? 'high' : 'low');
      for (const p of ents.summary.paybills) if (!p.meta.known) add('paybill', 'Paybill ' + p.value + ' not on the reference list', 'The business name could not be verified offline.', 'low');
      for (const t of ents.summary.tills) add('till', 'Till ' + t.value + ' cannot be verified offline', 'Verify the merchant name on the M-Pesa confirmation screen before paying.', 'low');
      if (ctx.tokens > 0 && ctx.text.length > 320) add('long', 'Unusually long message', ctx.text.length + ' characters.', 'info');
      if (ctx.truncated) add('truncated', 'Input truncated', 'Only the first ' + MAX_LEN + ' characters were analysed.', 'info');
      return a;
    }

    /**
     * Split text into atomic segments for safe rendering.
     * Each segment: {text, entity:type|null, phrase:{category,weight,kind}|null}. Callers must HTML-escape segment.text.
     */
    static segments(text, highlights, entities) {
      const cuts = new Set([0, text.length]);
      (highlights || []).forEach(h => { cuts.add(h.start); cuts.add(h.end); });
      (entities || []).forEach(e => { cuts.add(e.start); cuts.add(e.end); });
      const pts = Array.from(cuts).filter(x => x >= 0 && x <= text.length).sort((a, b) => a - b);
      const out = [];
      for (let i = 0; i + 1 < pts.length; i++) {
        const s = pts[i], e = pts[i + 1]; if (s === e) continue;
        const ph = (highlights || []).filter(h => h.start <= s && h.end >= e).sort((a, b) => (a.kind === 'risk' ? 0 : 1) - (b.kind === 'risk' ? 0 : 1) || b.weight - a.weight)[0] || null;
        const en = (entities || []).find(x => x.start <= s && x.end >= e) || null;
        out.push({ text: text.slice(s, e), entity: en ? en.type : null, phrase: ph ? { category: ph.category, weight: ph.weight, kind: ph.kind } : null });
      }
      return out;
    }
  }

  NLPEngine.CAT_LABEL = CAT_LABEL; NLPEngine.RISK_CATS = RISK_CATS; NLPEngine.memberships = memberships;
  NS.NLPEngine = NLPEngine;
  if (typeof module !== 'undefined' && module.exports) module.exports = NLPEngine;
})(typeof window !== 'undefined' ? window : globalThis);
