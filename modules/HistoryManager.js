/**
 * HistoryManager.js
 * Browser-local analysis history (localStorage) plus statistics for the dashboard.
 * Privacy note: records (including message text) stay in this browser only. There is no server.
 * Clearing site data, using a private window or another browser/device means the history is not available.
 */
(function (g) {
  'use strict';
  const NS = (g.SMSFD = g.SMSFD || {});
  const KEY = 'smsfd.history.v1', MAX = 500;
  const mem = { v: null };

  function store() {
    try { const s = g.localStorage; s.setItem('__t', '1'); s.removeItem('__t'); return s; } catch (e) { return null; }
  }
  function read() {
    const s = store();
    try { const raw = s ? s.getItem(KEY) : mem.v; const a = raw ? JSON.parse(raw) : []; return Array.isArray(a) ? a : []; } catch (e) { return []; }
  }
  function write(list) {
    const s = store(), raw = JSON.stringify(list);
    if (!s) { mem.v = raw; return true; }
    try { s.setItem(KEY, raw); return true; } catch (e) {
      // quota: drop oldest 20% and retry once
      try { s.setItem(KEY, JSON.stringify(list.slice(0, Math.floor(list.length * 0.8)))); return true; } catch (e2) { return false; }
    }
  }

  const HistoryManager = {
    persistent() { return !!store(); },
    all() { return read().sort((a, b) => b.timestamp.localeCompare(a.timestamp)); },
    get(id) { return read().find(r => r.id === id) || null; },
    add(rec) { const l = read(); l.push(rec); while (l.length > MAX) l.shift(); return write(l); },
    addMany(recs) { const l = read().concat(recs); while (l.length > MAX) l.shift(); return write(l); },
    remove(id) { return write(read().filter(r => r.id !== id)); },
    clear() { return write([]); },
    removeSource(src) { return write(read().filter(r => r.source !== src)); },
    count() { return read().length; },
    MAX,

    /** Filter + search. filter: 'all'|'legitimate'|'suspicious'|'high_risk'. */
    query(opts) {
      opts = opts || {};
      const q = (opts.search || '').trim().toLowerCase();
      return this.all().filter(r => (!opts.filter || opts.filter === 'all' || r.classification === opts.filter) &&
        (!q || (r.id + ' ' + r.input.sender + ' ' + r.input.text + ' ' + r.classLabel + ' ' + (r.rules || []).join(' ') + ' ' + (r.techniques || []).join(' ')).toLowerCase().indexOf(q) >= 0));
    },

    /** Statistics computed only from stored records. */
    stats(recs) {
      recs = recs || read();
      const out = { total: recs.length, legitimate: 0, suspicious: 0, high_risk: 0, avgScore: 0, avgByClass: {}, topRules: [], topTechniques: [], trend: [], demo: 0, user: 0, inconclusive: 0 };
      if (!recs.length) return out;
      const sums = { legitimate: [0, 0], suspicious: [0, 0], high_risk: [0, 0] }, rc = new Map(), tc = new Map(), byDay = new Map();
      let total = 0;
      for (const r of recs) {
        out[r.classification]++; total += r.score; sums[r.classification][0] += r.score; sums[r.classification][1]++;
        r.source === 'sample' ? out.demo++ : out.user++;
        if (r.inconclusive) out.inconclusive++;
        for (const id of r.ruleNames || []) rc.set(id, (rc.get(id) || 0) + 1);
        for (const t of r.techniques || []) tc.set(t, (tc.get(t) || 0) + 1);
        const day = r.timestamp.slice(0, 10);
        if (!byDay.has(day)) byDay.set(day, { day, legitimate: 0, suspicious: 0, high_risk: 0, avg: 0, n: 0 });
        const d = byDay.get(day); d[r.classification]++; d.avg += r.score; d.n++;
      }
      out.avgScore = Math.round(total / recs.length);
      for (const k of Object.keys(sums)) out.avgByClass[k] = sums[k][1] ? Math.round(sums[k][0] / sums[k][1]) : null;
      const top = m => Array.from(m.entries()).map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)).slice(0, 8);
      out.topRules = top(rc); out.topTechniques = top(tc);
      out.trend = Array.from(byDay.values()).sort((a, b) => a.day.localeCompare(b.day)).map(d => Object.assign(d, { avg: Math.round(d.avg / d.n) }));
      return out;
    }
  };

  NS.HistoryManager = HistoryManager;
  if (typeof module !== 'undefined' && module.exports) module.exports = HistoryManager;
})(typeof window !== 'undefined' ? window : globalThis);
