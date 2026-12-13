/**
 * painters.js
 * Canvas 2D painters used by the A-Frame "canvas-panel" component. A-Frame's default text font is
 * downloaded from a CDN, so all 3D text is drawn on canvases to keep the scene fully offline.
 * Every painter receives the scene state produced by SMSFD.SceneState.fromRecord() (real analysis data).
 * Text is drawn with fillText, so message content can never be interpreted as markup.
 */
(function (g) {
  'use strict';
  const NS = (g.SMSFD3D = g.SMSFD3D || {});

  NS.THEMES = {
    dark: { bg: '#0b1220', panel: '#111a2b', panel2: '#172236', text: '#e6edf7', muted: '#9fb0c8', border: '#2a3a55', accent: '#53a1ff', floor: '#0e1626', wall: '#101a2c', desk: '#1a2740' },
    light: { bg: '#e9eef5', panel: '#ffffff', panel2: '#eef2f8', text: '#14202e', muted: '#4a5b73', border: '#b8c5d6', accent: '#175cd3', floor: '#cfd8e3', wall: '#dde5ef', desk: '#b9c6d8' }
  };
  NS.theme = 'dark';
  NS.ui = { phoneView: 0, rulePage: 0, xaiView: 0, stage: -1 };
  NS.painters = {};

  const FONT = '"Segoe UI", Roboto, Helvetica, Arial, sans-serif';
  const font = (px, w) => (w || 400) + ' ' + px + 'px ' + FONT;

  function rrect(ctx, x, y, w, h, r) {
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  function fit(ctx, text, maxW) {
    if (ctx.measureText(text).width <= maxW) return text;
    let t = text; while (t.length > 1 && ctx.measureText(t + '...').width > maxW) t = t.slice(0, -1);
    return t + '...';
  }
  function wrap(ctx, text, maxW) {
    const lines = [];
    for (const para of String(text).split(/\n/)) {
      let line = '';
      for (const w of para.split(/\s+/).filter(Boolean)) {
        const t = line ? line + ' ' + w : w;
        if (ctx.measureText(t).width <= maxW || !line) line = t; else { lines.push(line); line = w; }
      }
      lines.push(line);
    }
    return lines;
  }
  function chip(ctx, text, x, y, color, h) {
    ctx.font = font(h * 0.55, 700);
    const w = ctx.measureText(text).width + h * 0.9;
    ctx.fillStyle = color; rrect(ctx, x, y, w, h, h / 2); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.textBaseline = 'middle'; ctx.fillText(text, x + h * 0.45, y + h / 2 + 1);
    return w;
  }
  function frame(ctx, w, h, T, title, state) {
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = T.panel; rrect(ctx, 0, 0, w, h, 18); ctx.fill();
    ctx.strokeStyle = state && state.id ? state.color : T.border; ctx.lineWidth = 4; rrect(ctx, 2, 2, w - 4, h - 4, 18); ctx.stroke();
    ctx.fillStyle = T.panel2; ctx.fillRect(4, 4, w - 8, 56);
    ctx.fillStyle = T.muted; ctx.font = font(24, 700); ctx.textBaseline = 'middle'; ctx.fillText(title, 24, 33);
    if (state && state.id) { ctx.font = font(24, 700); const cw = ctx.measureText(state.label).width + 36; chip(ctx, state.label, w - cw - 20, 12, state.color, 36); }
    ctx.textBaseline = 'alphabetic';
  }
  function idle(ctx, w, h, T, msg) {
    ctx.fillStyle = T.muted; ctx.font = font(30, 500); ctx.textAlign = 'center';
    const lines = wrap(ctx, msg, w - 120); lines.forEach((l, i) => ctx.fillText(l, w / 2, h / 2 - (lines.length - 1) * 22 + i * 44)); ctx.textAlign = 'left';
  }

  /** Flow styled text segments with word wrap. Returns the y position after the last line. */
  function flow(ctx, segs, x, y, maxW, lineH, T, px) {
    ctx.font = font(px, 500); ctx.textBaseline = 'alphabetic';
    let cx = x, cy = y;
    for (const seg of segs) {
      for (const tk of seg.text.split(/(\s+)/)) {
        if (!tk) continue;
        if (/\n/.test(tk)) { cx = x; cy += lineH; continue; }
        const ws = /^\s+$/.test(tk), wd = ctx.measureText(tk).width;
        if (ws && cx === x) continue;
        if (!ws && cx + wd > x + maxW && cx > x) { cx = x; cy += lineH; }
        const ph = seg.phrase;
        if (ph && !ws) {
          if (ph.kind === 'risk') { ctx.fillStyle = ph.weight >= 0.8 ? 'rgba(217,45,32,0.35)' : 'rgba(247,144,9,0.38)'; ctx.fillRect(cx - 2, cy - px * 0.85, wd + 4, px * 1.15); }
        }
        ctx.fillStyle = T.text; ctx.fillText(tk, cx, cy);
        if (ph && ph.kind === 'negated' && !ws) { ctx.fillStyle = T.muted; ctx.fillRect(cx, cy - px * 0.3, wd, 2); }
        if (seg.entity && !ws) { ctx.fillStyle = T.accent; ctx.fillRect(cx, cy + 4, wd, 3); }
        cx += wd;
      }
    }
    return cy + lineH;
  }

  // ---------------------------------------------------------------- painters
  NS.painters.analysis = function (ctx, w, h, s, T) {
    frame(ctx, w, h, T, 'MESSAGE ANALYSIS CONSOLE', s);
    if (!s.id) return idle(ctx, w, h, T, 'Awaiting message. Submit an SMS in the control panel to start the analysis.');
    ctx.fillStyle = T.panel2; rrect(ctx, 24, 80, 700, 470, 14); ctx.fill();
    ctx.fillStyle = T.muted; ctx.font = font(22, 600); ctx.fillText('FROM  ' + (s.sender || 'not supplied'), 44, 118);
    const y = flow(ctx, s.segments, 44, 166, 660, 38, T, 28);
    ctx.font = font(20, 500); let lx = 44; const ly = 520;
    ctx.fillStyle = 'rgba(247,144,9,0.5)'; ctx.fillRect(lx, ly - 16, 26, 20); ctx.fillStyle = T.muted; ctx.fillText('suspicious phrase', lx + 34, ly); lx += 220;
    ctx.fillStyle = T.accent; ctx.fillRect(lx, ly, 26, 3); ctx.fillStyle = T.muted; ctx.fillText('entity', lx + 34, ly); lx += 120;
    ctx.fillStyle = T.muted; ctx.fillRect(lx, ly - 7, 26, 2); ctx.fillText('negated', lx + 34, ly);
    if (y > 500) { ctx.fillStyle = T.muted; ctx.font = font(20, 500); ctx.fillText('(message continues)', 560, 535); }
    ctx.textAlign = 'center'; ctx.fillStyle = s.color; ctx.font = font(110, 800); ctx.fillText(s.score + '%', 990, 190);
    ctx.fillStyle = T.muted; ctx.font = font(24, 600); ctx.fillText('FRAUD CERTAINTY SCORE', 990, 232);
    ctx.font = font(26, 700); ctx.fillStyle = T.text; ctx.fillText(s.label + '  |  confidence ' + s.confidence + '%', 990, 282); ctx.textAlign = 'left';
    ctx.fillStyle = T.muted; ctx.font = font(22, 700); ctx.fillText('EXTRACTED ENTITIES', 760, 336);
    ctx.font = font(23, 500);
    const ents = s.entities.slice(0, 6);
    if (!ents.length) { ctx.fillStyle = T.muted; ctx.fillText('none', 760, 372); }
    ents.forEach((e, i) => { ctx.fillStyle = T.accent; ctx.fillText(fit(ctx, e.type, 170), 760, 372 + i * 34); ctx.fillStyle = T.text; ctx.fillText(fit(ctx, e.value, 290), 940, 372 + i * 34); });
    if (s.entities.length > 6) { ctx.fillStyle = T.muted; ctx.fillText('+ ' + (s.entities.length - 6) + ' more', 760, 372 + 6 * 34); }
    ctx.fillStyle = T.panel2; ctx.fillRect(24, 580, w - 48, 118);
    ctx.fillStyle = T.text; ctx.font = font(23, 500);
    wrap(ctx, s.xai.summary, w - 90).slice(0, 3).forEach((l, i) => ctx.fillText(l, 44, 616 + i * 32));
  };

  NS.painters.phone = function (ctx, w, h, s, T) {
    const D = NS.THEMES.dark;
    ctx.clearRect(0, 0, w, h); ctx.fillStyle = D.panel; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = D.panel2; ctx.fillRect(0, 0, w, 110);
    ctx.fillStyle = D.text; ctx.font = font(30, 700); ctx.textBaseline = 'alphabetic'; ctx.fillText(fit(ctx, s.id ? (s.sender || 'Unknown sender') : 'Messages', w - 70), 30, 62);
    ctx.fillStyle = D.muted; ctx.font = font(20, 500); ctx.fillText('SMS under analysis (demonstration view)', 30, 92);
    const v = NS.ui.phoneView % 3;
    if (!s.id) { ctx.fillStyle = D.muted; ctx.font = font(26, 500); wrap(ctx, 'No message loaded. Submit an SMS in the control panel.', w - 80).forEach((l, i) => ctx.fillText(l, 40, 200 + i * 36)); return; }
    if (v === 0) {
      ctx.fillStyle = '#1d2c47'; rrect(ctx, 20, 140, w - 40, 560, 22); ctx.fill();
      flow(ctx, s.segments, 42, 190, w - 84, 36, D, 26);
      ctx.fillStyle = s.color; ctx.fillRect(20, 740, w - 40, 6);
      ctx.fillStyle = D.text; ctx.font = font(34, 800); ctx.fillText(s.label, 30, 800); ctx.fillStyle = D.muted; ctx.font = font(24, 500); ctx.fillText('Fraud Certainty Score ' + s.score + '%', 30, 836);
    } else if (v === 1) {
      ctx.fillStyle = D.muted; ctx.font = font(22, 700); ctx.fillText('NAMED ENTITIES', 30, 160);
      const ents = s.entities.slice(0, 10); ctx.font = font(24, 500);
      if (!ents.length) { ctx.fillText('none found', 30, 204); }
      ents.forEach((e, i) => { ctx.fillStyle = D.accent; ctx.fillText(fit(ctx, e.type, w - 60), 30, 204 + i * 74); ctx.fillStyle = D.text; ctx.fillText(fit(ctx, e.value, w - 60), 30, 236 + i * 74); });
    } else {
      ctx.fillStyle = D.muted; ctx.font = font(22, 700); ctx.fillText('WHY IT WAS FLAGGED', 30, 160); ctx.font = font(24, 500);
      const ph = s.phrases.slice(0, 9);
      if (!ph.length) { ctx.fillStyle = D.text; ctx.fillText('No suspicious phrases found.', 30, 204); }
      ph.forEach((p, i) => { ctx.fillStyle = p.weight >= 0.8 ? '#ff7a70' : '#ffb84d'; ctx.fillText(fit(ctx, '"' + p.surface + '"', w - 60), 30, 204 + i * 78); ctx.fillStyle = D.muted; ctx.fillText(p.label + '  ' + p.weight.toFixed(2), 30, 238 + i * 78); });
    }
    ctx.fillStyle = D.muted; ctx.font = font(20, 500); ctx.fillText('Tap the phone to switch view ' + (v + 1) + '/3', 30, h - 28);
  };

  NS.painters.rules = function (ctx, w, h, s, T) {
    frame(ctx, w, h, T, 'KNOWLEDGE-BASE REASONING', s);
    if (!s.id) return idle(ctx, w, h, T, 'No rules have fired yet.');
    const per = 5, pages = Math.max(1, Math.ceil(s.rules.length / per)), pg = NS.ui.rulePage % pages;
    ctx.fillStyle = T.muted; ctx.font = font(22, 600);
    ctx.fillText(s.stats.scoring + ' scoring + ' + (s.stats.fired - s.stats.scoring) + ' derivation rules fired in ' + s.stats.cycles + ' cycles, ' + s.groups + ' evidence group(s)', 24, 96);
    if (!s.rules.length) { ctx.fillStyle = T.text; ctx.font = font(28, 500); ctx.fillText('No scoring rule fired: no fraud indicators combined.', 24, 190); }
    s.rules.slice(pg * per, pg * per + per).forEach((r, i) => {
      const y = 124 + i * 82, col = r.cf < 0 ? '#12b76a' : r.classification === 'high_risk' ? '#d92d20' : '#f79009';
      ctx.fillStyle = T.panel2; rrect(ctx, 20, y, w - 40, 70, 10); ctx.fill();
      chip(ctx, r.id, 34, y + 17, col, 36);
      ctx.fillStyle = T.text; ctx.font = font(24, 600); ctx.fillText(fit(ctx, r.name, 560), 120, y + 32);
      ctx.fillStyle = T.muted; ctx.font = font(18, 500); ctx.fillText(r.group + (s.suppressed.length ? '' : ''), 120, y + 58);
      const bx = 730, bw = 200, m = Math.min(1, Math.abs(r.cf));
      ctx.fillStyle = T.border; ctx.fillRect(bx, y + 28, bw, 14); ctx.fillStyle = col; ctx.fillRect(bx, y + 28, bw * m, 14);
      ctx.fillStyle = T.text; ctx.font = font(22, 700); ctx.fillText('CF ' + r.cf.toFixed(2), bx + bw + 16, y + 42);
    });
    ctx.fillStyle = T.muted; ctx.font = font(20, 500);
    ctx.fillText('Combined CF ' + s.combinedCf.toFixed(2) + ' -> score ' + s.score + '%   |   page ' + (pg + 1) + '/' + pages + (pages > 1 ? '  (click panel for next page)' : ''), 24, h - 22);
  };

  NS.painters.xai = function (ctx, w, h, s, T) {
    frame(ctx, w, h, T, 'EXPLAINABLE AI', s);
    if (!s.id) return idle(ctx, w, h, T, 'The explanation will appear here after an analysis.');
    const v = NS.ui.xaiView % 3; ctx.fillStyle = T.muted; ctx.font = font(22, 700);
    ctx.fillText(['WHY THIS CLASSIFICATION', 'RECOMMENDED ACTIONS', 'LINGUISTIC SIGNALS'][v] + '   (' + (v + 1) + '/3, click panel)', 24, 100);
    ctx.fillStyle = T.text; ctx.font = font(24, 500);
    let y = 140;
    const bullets = v === 0 ? s.xai.why : v === 1 ? s.xai.recommendations : null;
    if (bullets) {
      for (const b of bullets) { const ls = wrap(ctx, b, w - 90); if (y + ls.length * 31 > h - 20) break; ctx.fillStyle = s.color; ctx.fillRect(26, y - 16, 8, 8); ctx.fillStyle = T.text; ls.forEach((l, i) => ctx.fillText(l, 48, y + i * 31)); y += ls.length * 31 + 12; }
    } else {
      [['Urgency', s.fuzzy.urgency], ['Coercion', s.fuzzy.coercion], ['Combined pressure', s.fuzzy.pressure]].forEach((r, i) => {
        const yy = 150 + i * 62; ctx.fillStyle = T.text; ctx.font = font(24, 600); ctx.fillText(r[0], 24, yy);
        ctx.fillStyle = T.border; ctx.fillRect(280, yy - 22, 560, 22); ctx.fillStyle = r[1] >= 0.6 ? '#d92d20' : r[1] >= 0.3 ? '#f79009' : '#12b76a'; ctx.fillRect(280, yy - 22, 560 * r[1], 22);
        ctx.fillStyle = T.text; ctx.fillText(r[1].toFixed(2), 860, yy);
      });
      ctx.fillStyle = T.muted; ctx.font = font(22, 700); ctx.fillText('TECHNIQUES', 24, 370); ctx.fillStyle = T.text; ctx.font = font(24, 500);
      if (!s.xai.techniques.length) ctx.fillText('none detected', 24, 408);
      s.xai.techniques.slice(0, 5).forEach((t, i) => ctx.fillText('- ' + fit(ctx, t, w - 80), 24, 408 + i * 34));
    }
    if (s.xai.inconclusive) { ctx.fillStyle = '#f79009'; ctx.font = font(20, 700); ctx.fillText('Possibly inconclusive: see report', 24, h - 18); }
  };

  NS.painters.title = function (ctx, w, h, s, T) {
    ctx.clearRect(0, 0, w, h); ctx.fillStyle = T.panel; rrect(ctx, 0, 0, w, h, 16); ctx.fill();
    ctx.strokeStyle = s && s.id ? s.color : T.accent; ctx.lineWidth = 4; rrect(ctx, 2, 2, w - 4, h - 4, 16); ctx.stroke();
    ctx.fillStyle = T.text; ctx.font = font(h * 0.46, 800); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('M-PESA SMS FRAUD OPERATIONS CENTRE', w / 2, h / 2 + 2); ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  };

  NS.painters.stage = function (ctx, w, h, s, T) {
    frame(ctx, w, h, T, 'NLP PROCESSING PIPELINE', s);
    const i = NS.ui.stage;
    if (!s.id || !s.pipeline.length) return idle(ctx, w, h, T, 'Eight NLP stages will light up in order when a message is analysed. Click a stage node for details.');
    const st = s.pipeline[i >= 0 && i < s.pipeline.length ? i : s.pipeline.length - 1];
    ctx.fillStyle = s.color; ctx.font = font(30, 800); ctx.fillText('Stage ' + st.id + ': ' + st.name, 24, 120);
    ctx.fillStyle = T.text; ctx.font = font(24, 500); wrap(ctx, st.detail, w - 60).slice(0, 4).forEach((l, k) => ctx.fillText(l, 24, 164 + k * 32));
    ctx.fillStyle = T.muted; ctx.font = font(20, 500); ctx.fillText('processing time ' + st.ms + ' ms   |   click a stage node to inspect it', 24, h - 18);
  };

  // generic label used by gauges and nodes
  NS.painters.label = function (ctx, w, h, s, T, opts) {
    ctx.clearRect(0, 0, w, h); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = opts && opts.color || T.text; const txt = opts && opts.text || ''; let px = h * (opts && opts.size || 0.5); ctx.font = font(px, 800);
    const maxW = w * 0.94; const mw = ctx.measureText(txt).width; if (mw > maxW) { px = Math.floor(px * maxW / mw); ctx.font = font(px, 800); }
    ctx.fillText(txt, w / 2, h / 2);
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = NS;
})(typeof window !== 'undefined' ? window : globalThis);
