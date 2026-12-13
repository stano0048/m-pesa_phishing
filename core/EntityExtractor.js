/**
 * EntityExtractor.js
 * Stage 5 of the NLP pipeline: Named Entity Recognition using custom regular
 * expressions plus contextual rules (no external NLP library).
 *
 * Entities: M-Pesa transaction codes, telephone numbers, Paybill numbers,
 * Till numbers, USSD codes, monetary amounts, URLs, dates and times.
 * The sender identifier is analysed separately by analyseSender().
 *
 * Works in the browser (window.SMSFD) and in Node (module.exports).
 */
(function (g) {
  'use strict';
  const NS = (g.SMSFD = g.SMSFD || {});

  // ---------------------------------------------------------------- patterns
  const RX = {
    // *334#, *544*1*0722123456#, **21*0722123456#
    ussd: /(?<![\w*#])\*{1,2}\d{1,4}(?:\*[A-Za-z0-9+.]*)*#/g,
    url: /(?:https?:\/\/|www\.)[^\s"'<>]+|(?<![@\w.-])(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}(?:\/[^\s"'<>]*)?/gi,
    // Kenyan mobile numbers: 07xx, 01xx, +2547xx, 2541xx (spaces/dashes tolerated)
    phone: /(?<![\w.])(?:\+?254|0)[ -]?[71]\d{2}[ -]?\d{3}[ -]?\d{3}(?![\w])/g,
    phoneIntl: /(?<![\w])\+(?!254)\d{1,3}[ -]?\d{6,12}(?!\d)/g,
    txn: /(?<![A-Za-z0-9])[A-Z0-9]{8,12}(?![A-Za-z0-9])/g,
    paybill: /\b(?:pay\s?bill|business\s?(?:no|number|#)|biz\s?no)\.?\s*(?:number|no\.?|#|is)?\s*:?\s*(\d{5,7})\b/gid,
    till: /\b(?:buy\s?goods(?:\s*(?:till|number|no\.?))?|till)(?:\s*(?:number|no\.?|#|is))?\s*:?\s*(\d{5,7})\b/gid,
    amountPre: /(?<![A-Za-z])(?:kshs?|kes|sh)\.?\s*([0-9]{1,3}(?:,[0-9]{3})+(?:\.[0-9]{1,2})?|[0-9]+(?:\.[0-9]{1,2})?)/gi,
    amountPost: /(?<![\d,.])([0-9]{1,3}(?:,[0-9]{3})+(?:\.[0-9]{1,2})?|[0-9]+(?:\.[0-9]{1,2})?)\s*(?:\/=|shillings?\b|bob\b|kshs?\b|kes\b)/gi,
    date: /\b\d{1,2}\/\d{1,2}\/\d{2,4}\b/g,
    time: /\b\d{1,2}:\d{2}(?::\d{2})?\s?(?:[AaPp][Mm])?(?![\w])/g
  };

  const PRIORITY = { ussd: 0, url: 1, paybill: 2, till: 3, txn: 4, amount: 5, phone: 6, date: 7, time: 8 };

  const KNOWN_TLDS = new Set(('com net org info biz co ke xyz top club online site link tk ml ga cf gq icu click live support help work cc buzz monster shop ' +
    'ly gl is io me app tv ru cn us uk in ng tz ug africa store tech page gy id gd at to so vip fun art cloud website space pw ws la mobi name pro dev run ' +
    'edu gov mil int eu de fr za ae asia online today agency finance money cash loan loans bid win xin stream download review trade date racing').split(/\s+/));

  const CALLBACK_CTX = /(call|contact|whatsapp|text|reach|dial|phone|piga|pigia|nipigie|tupigie|wasiliana|simu|namba|number|ring)\b[^.!?\n]{0,40}$/i;
  const SEND_CTX = /(send|pay|tuma|nitumie|rudisha|nirudishie|return|reverse|refund|deposit|lipa|weka)\b[^.!?\n]{0,40}$/i;

  // ---------------------------------------------------------------- helpers
  function normalizePhone(raw) {
    const d = String(raw).replace(/[^\d]/g, '');
    if (/^254\d{9}$/.test(d)) return d;
    if (/^0\d{9}$/.test(d)) return '254' + d.slice(1);
    return d;
  }

  function leet(s) {
    return s.toLowerCase().replace(/0/g, 'o').replace(/[1!|]/g, 'i').replace(/3/g, 'e').replace(/4|@/g, 'a').replace(/5|\$/g, 's').replace(/7/g, 't');
  }

  function levenshtein(a, b) {
    const m = a.length, n = b.length;
    if (!m) return n; if (!n) return m;
    let prev = new Array(n + 1), cur = new Array(n + 1);
    for (let j = 0; j <= n; j++) prev[j] = j;
    for (let i = 1; i <= m; i++) {
      cur[0] = i;
      for (let j = 1; j <= n; j++) {
        cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      }
      [prev, cur] = [cur, prev];
    }
    return prev[n];
  }

  /** Validate an M-Pesa style transaction code: 10 chars, A-Z0-9, starts with a letter, has a digit. */
  function validateTxnCode(code) {
    const reasons = [];
    if (code.length !== 10) reasons.push('length is ' + code.length + ', expected 10');
    if (!/^[A-Z]/.test(code)) reasons.push('does not start with a letter');
    if (!/\d/.test(code)) reasons.push('contains no digit');
    if (!/[A-Z]/.test(code)) reasons.push('contains no letter');
    return { valid: reasons.length === 0, reasons };
  }

  function parseAmount(s) { return parseFloat(String(s).replace(/,/g, '')); }

  // ---------------------------------------------------------------- URL analysis
  function analyseUrl(raw, lex) {
    let url = raw.replace(/[.,;:!?)\]]+$/, '');
    let host = url.replace(/^[a-z]+:\/\//i, '').replace(/^www\./i, '');
    const hasScheme = /^https?:\/\//i.test(url);
    const scheme = hasScheme ? url.split(':')[0].toLowerCase() : null;
    host = host.split(/[\/?#]/)[0];
    let userinfo = false;
    if (host.indexOf('@') >= 0) { userinfo = true; host = host.split('@').pop(); }
    host = host.replace(/:\d+$/, '').toLowerCase();
    const labels = host.split('.');
    const tld = labels[labels.length - 1];
    const flags = [];
    const isIp = /^\d{1,3}(\.\d{1,3}){3}$/.test(host);
    const official = (lex.officialDomains || []).some(d => host === d || host.endsWith('.' + d));
    const shortener = (lex.urlShorteners || []).some(d => host === d || host.endsWith('.' + d));
    const suspiciousTld = !official && (lex.suspiciousTlds || []).indexOf(tld) >= 0;
    const compact = leet(host.replace(/[-_.]/g, ''));
    const brandKw = (lex.urlBrandKeywords || []).filter(k => compact.indexOf(k) >= 0);
    const lookalike = !official && brandKw.length > 0;
    const punycode = host.indexOf('xn--') >= 0;
    if (isIp) flags.push('IP address host');
    if (shortener) flags.push('URL shortener hides destination');
    if (suspiciousTld) flags.push('uncommon top-level domain .' + tld);
    if (lookalike) flags.push('contains brand keyword "' + brandKw[0] + '" but is not an official domain');
    if (punycode) flags.push('punycode (possible look-alike characters)');
    if (userinfo) flags.push('credentials-style "@" in URL');
    if (scheme === 'http' && (lookalike || brandKw.length)) flags.push('unencrypted http');
    if (labels.length >= 5) flags.push('unusually many sub-domains');
    const suspicious = !official && (isIp || shortener || suspiciousTld || lookalike || punycode || userinfo || labels.length >= 5);
    return { url, host, scheme, official, shortener, suspiciousTld, lookalike, ip: isIp, punycode, suspicious, flags };
  }

  // ---------------------------------------------------------------- USSD analysis
  function analyseUssd(code, lex) {
    const body = code.replace(/#$/, '');
    const segs = body.split('*').filter(s => s.length);
    const forwarding = /^\*{1,2}(?:21|61|62|67|004|002)\*/.test(code);
    const hasPhone = segs.slice(1).some(s => /^\+?\d{9,13}$/.test(s));
    const embedded = hasPhone || segs.length >= 3;
    const known = (lex.knownUssd || []).indexOf(code) >= 0;
    const flags = [];
    if (forwarding) flags.push('call-forwarding code');
    if (hasPhone) flags.push('contains a telephone number');
    else if (embedded) flags.push('carries extra parameters');
    if (!known && !forwarding && !embedded) flags.push('not on the reference list of common service menus');
    return { code, segments: segs, forwarding, embeddedNumber: embedded, known, unknown: !known, flags };
  }

  // ---------------------------------------------------------------- sender analysis
  function analyseSender(sender, lex) {
    const raw = String(sender || '').trim();
    const out = { raw, provided: raw.length > 0, kind: 'none', official: false, personal: false, intl: false, mimic: false, shortcode: false, flags: [] };
    if (!out.provided) { out.flags.push('Sender not supplied'); return out; }
    const compact = raw.replace(/[\s\-_.]/g, '');
    if (/^\+?[\d]+$/.test(compact)) {
      const digits = compact.replace(/^\+/, '');
      if (compact.startsWith('+') && !/^\+254/.test(compact)) {
        out.kind = 'international'; out.intl = true; out.flags.push('International (non-Kenyan) number');
      } else if (/^(?:254|0)[71]\d{8}$/.test(digits)) {
        out.kind = 'personal_mobile'; out.personal = true; out.normalized = normalizePhone(digits);
        out.flags.push('Personal mobile number');
      } else if (/^\d{3,6}$/.test(digits)) {
        out.kind = 'shortcode'; out.shortcode = true; out.normalized = digits;
        out.official = (lex.officialShortcodes || []).indexOf(digits) >= 0;
        out.flags.push(out.official ? 'Short code on the official reference list' : 'Short code not on the reference list');
      } else {
        out.kind = 'numeric_other'; out.flags.push('Unrecognised numeric sender');
      }
      if (out.normalized && (lex.officialPhones || []).some(p => normalizePhone(p) === out.normalized)) out.official = true;
    } else {
      out.kind = 'alphanumeric';
      const key = compact.toUpperCase();
      out.normalized = key;
      out.official = (lex.officialSenderIds || []).indexOf(key) >= 0;
      if (out.official) out.flags.push('Alphanumeric sender ID matches an official ID');
      else {
        const brands = ['MPESA', 'SAFARICOM'];
        const lk = leet(key).toUpperCase();
        const contains = brands.some(b => lk.indexOf(b) >= 0);
        const close = brands.some(b => levenshtein(lk, b) <= 2);
        out.mimic = contains || close;
        out.flags.push(out.mimic ? 'Alphanumeric sender resembles an official ID but does not match it' : 'Alphanumeric sender not on the official reference list');
      }
    }
    return out;
  }

  // ---------------------------------------------------------------- main extraction
  function overlaps(a, b) { return a.start < b.end && b.start < a.end; }

  function extract(text, lex) {
    lex = lex || {};
    const cands = [];
    const push = (type, start, end, value, meta) => cands.push({ type, start, end, value, meta: meta || {} });
    let m;

    RX.ussd.lastIndex = 0;
    while ((m = RX.ussd.exec(text))) push('ussd', m.index, m.index + m[0].length, m[0], analyseUssd(m[0], lex));

    RX.url.lastIndex = 0;
    while ((m = RX.url.exec(text))) {
      let s = m[0];
      const bare = !/^(https?:\/\/|www\.)/i.test(s);
      s = s.replace(/[.,;:!?)\]]+$/, '');
      const hostLabels = s.replace(/^[a-z]+:\/\//i, '').split(/[\/?#]/)[0].toLowerCase().split('.');
      const tld = hostLabels[hostLabels.length - 1];
      if (bare) {
        if (!KNOWN_TLDS.has(tld)) continue;
        if (/[a-z]\.[A-Z]/.test(s)) continue; // "hours.Click" : missing space after full stop
        if (/^\d+(\.\d+)*$/.test(s)) continue;
      }
      push('url', m.index, m.index + s.length, s, analyseUrl(s, lex));
    }

    for (const key of ['paybill', 'till']) {
      RX[key].lastIndex = 0;
      while ((m = RX[key].exec(text))) {
        const [s, e] = m.indices[1];
        const meta = { known: key === 'paybill' ? (lex.referencePaybills || {})[m[1]] || null : null };
        if (key === 'paybill') {
          const after = text.slice(e, e + 60);
          const a = /^\s*[,;]?\s*(?:and\s+)?(?:acc(?:ount)?(?:\s*(?:no\.?|number))?|akaunti(?:\s*namba)?|a\/c)\s*[:#]?\s*([A-Za-z0-9]{2,20})/i.exec(after);
          if (a) meta.account = a[1];
        }
        push(key, s, e, m[1], meta);
      }
    }

    RX.txn.lastIndex = 0;
    while ((m = RX.txn.exec(text))) {
      const c = m[0];
      if (!/\d/.test(c) || !/[A-Z]/.test(c)) continue;
      if (/^(KSH|KES|KSHS)\d/.test(c)) continue;
      const before = text.slice(Math.max(0, m.index - 24), m.index);
      const nearStart = m.index <= 40 || /(confirmed|ref|code|transaction|trans|txn|id|reversal)\W*$/i.test(before);
      const v = validateTxnCode(c);
      if (!v.valid && !nearStart) continue;
      push('txn', m.index, m.index + c.length, c, { valid: v.valid, reasons: v.reasons });
    }

    for (const rxName of ['amountPre', 'amountPost']) {
      RX[rxName].lastIndex = 0;
      while ((m = RX[rxName].exec(text))) {
        const val = parseAmount(m[1]);
        if (isNaN(val)) continue;
        push('amount', m.index, m.index + m[0].length, m[0].trim(), { amount: val, currency: 'KES' });
      }
    }

    for (const rxName of ['phone', 'phoneIntl']) {
      RX[rxName].lastIndex = 0;
      while ((m = RX[rxName].exec(text))) {
        const norm = normalizePhone(m[0]);
        push('phone', m.index, m.index + m[0].length, m[0], { normalized: norm, intl: rxName === 'phoneIntl' });
      }
    }

    RX.date.lastIndex = 0; while ((m = RX.date.exec(text))) push('date', m.index, m.index + m[0].length, m[0]);
    RX.time.lastIndex = 0; while ((m = RX.time.exec(text))) push('time', m.index, m.index + m[0].length, m[0].trim());

    // overlap resolution: priority, then longer span
    cands.sort((a, b) => PRIORITY[a.type] - PRIORITY[b.type] || (b.end - b.start) - (a.end - a.start) || a.start - b.start);
    const accepted = [];
    for (const c of cands) if (!accepted.some(a => overlaps(a, c))) accepted.push(c);
    accepted.sort((a, b) => a.start - b.start);

    // contextual flags for phones
    const officialPhones = (lex.officialPhones || []).map(normalizePhone);
    for (const e of accepted) {
      if (e.type !== 'phone') continue;
      const before = text.slice(Math.max(0, e.start - 60), e.start);
      e.meta.official = officialPhones.indexOf(e.meta.normalized) >= 0;
      e.meta.callbackContext = CALLBACK_CTX.test(before);
      e.meta.sendContext = SEND_CTX.test(before);
      e.meta.role = e.meta.official ? 'official reference number' : e.meta.callbackContext ? 'callback number' : e.meta.sendContext ? 'payment/return destination' : 'mentioned number';
    }

    const by = t => accepted.filter(e => e.type === t);
    const urls = by('url'), ussds = by('ussd'), phones = by('phone');
    const summary = {
      txn: by('txn'), phones, paybills: by('paybill'), tills: by('till'), amounts: by('amount'),
      urls, ussd: ussds, dates: by('date'), times: by('time')
    };
    const counts = {
      txn_count: summary.txn.length,
      txn_valid_count: summary.txn.filter(e => e.meta.valid).length,
      txn_invalid_count: summary.txn.filter(e => !e.meta.valid).length,
      phone_count: phones.length,
      phone_callback_count: phones.filter(e => e.meta.callbackContext && !e.meta.official).length,
      mobile_in_body: phones.filter(e => !e.meta.official).length,
      paybill_count: summary.paybills.length,
      till_count: summary.tills.length,
      amount_count: summary.amounts.length,
      url_count: urls.length,
      url_suspicious: urls.filter(e => e.meta.suspicious).length,
      url_shortener: urls.filter(e => e.meta.shortener).length,
      url_lookalike: urls.filter(e => e.meta.lookalike).length,
      url_official: urls.filter(e => e.meta.official).length,
      ussd_count: ussds.length,
      ussd_embedded_number: ussds.filter(e => e.meta.embeddedNumber).length,
      ussd_forwarding: ussds.filter(e => e.meta.forwarding).length,
      ussd_unknown: ussds.filter(e => e.meta.unknown && !e.meta.embeddedNumber && !e.meta.forwarding).length
    };
    return { list: accepted, summary, counts };
  }

  const API = { extract, analyseSender, analyseUrl, analyseUssd, validateTxnCode, normalizePhone, levenshtein, leet, RX, PRIORITY };
  NS.EntityExtractor = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
