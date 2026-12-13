/**
 * app.js - shared UI layer: data loading, theme, navigation, DOM helpers, toasts, modal dialogs, downloads.
 * All dynamic content is created with textContent / DOM nodes (never innerHTML with user data).
 */
(function (g) {
  'use strict';
  const NS = (g.SMSFD = g.SMSFD || {});
  const doc = g.document;
  const THEME_KEY = 'smsfd.theme';

  // ------------------------------------------------------------------ DOM helpers
  /** h('div', {class:'x', onclick:fn, 'aria-label':'y'}, child, 'text', ...) */
  function h(tag, props) {
    const el = tag === 'svg' || (props && props.ns) ? doc.createElementNS('http://www.w3.org/2000/svg', tag) : doc.createElement(tag);
    if (props) for (const k of Object.keys(props)) {
      const v = props[k];
      if (v === undefined || v === null || v === false || k === 'ns') continue;
      if (k === 'class') el.setAttribute('class', v);
      else if (k === 'text') el.textContent = v;
      else if (k.slice(0, 2) === 'on' && typeof v === 'function') el.addEventListener(k.slice(2), v);
      else if (k === 'value') el.value = v;
      else el.setAttribute(k, v === true ? '' : String(v));
    }
    for (let i = 2; i < arguments.length; i++) append(el, arguments[i]);
    return el;
  }
  function append(el, c) {
    if (c === undefined || c === null || c === false) return;
    if (Array.isArray(c)) c.forEach(x => append(el, x));
    else el.appendChild(c.nodeType ? c : doc.createTextNode(String(c)));
  }
  function clear(el) { while (el.firstChild) el.removeChild(el.firstChild); return el; }
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const $ = (sel, root) => (root || doc).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || doc).querySelectorAll(sel));

  // ------------------------------------------------------------------ theme
  function savedTheme() { try { return g.localStorage.getItem(THEME_KEY); } catch (e) { return null; } }
  function currentTheme() { return doc.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark'; }
  function applyTheme(t, persist) {
    doc.documentElement.setAttribute('data-theme', t);
    if (persist) { try { g.localStorage.setItem(THEME_KEY, t); } catch (e) { /* storage unavailable */ } }
    const btn = $('#theme-toggle');
    if (btn) {
      const next = t === 'dark' ? 'light' : 'dark';
      btn.setAttribute('aria-label', 'Switch to ' + next + ' mode'); btn.setAttribute('aria-pressed', String(t === 'dark'));
      const lbl = $('.theme-label', btn); if (lbl) lbl.textContent = next === 'light' ? 'Light mode' : 'Dark mode';
      const ic = $('.theme-icon', btn); if (ic) { clear(ic); ic.appendChild(themeIcon(next)); }
    }
    g.dispatchEvent(new CustomEvent('smsfd-theme', { detail: { theme: t } }));
  }
  function themeIcon(kind) {
    const s = h('svg', { viewBox: '0 0 24 24', width: 18, height: 18, fill: 'none', stroke: 'currentColor', 'stroke-width': 2, 'stroke-linecap': 'round', 'aria-hidden': 'true' });
    if (kind === 'light') { s.appendChild(h('circle', { cx: 12, cy: 12, r: 4 })); ['M12 2v2', 'M12 20v2', 'M4.9 4.9l1.4 1.4', 'M17.7 17.7l1.4 1.4', 'M2 12h2', 'M20 12h2', 'M4.9 19.1l1.4-1.4', 'M17.7 6.3l1.4-1.4'].forEach(d => s.appendChild(h('path', { d }))); }
    else s.appendChild(h('path', { d: 'M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z' }));
    return s;
  }
  function initTheme() {
    let t = savedTheme();
    if (t !== 'light' && t !== 'dark') t = (g.matchMedia && g.matchMedia('(prefers-color-scheme: light)').matches) ? 'light' : 'dark';
    applyTheme(t, false);
  }

  // ------------------------------------------------------------------ navigation
  const NAV = [
    ['index.html', 'Home'], ['dashboard.html', 'Dashboard'], ['analysis.html', 'Analysis'], ['soc.html', '3D Operations Centre'],
    ['history.html', 'History'], ['knowledge-base.html', 'Knowledge Base'], ['documentation.html', 'Project Builder'], ['tests.html', 'Tests']
  ];
  function logo() {
    const NSV = 'http://www.w3.org/2000/svg', mk = (t, at) => { const e = doc.createElementNS(NSV, t); Object.keys(at).forEach(k => e.setAttribute(k, at[k])); return e; };
    const s = mk('svg', { viewBox: '0 0 32 32', width: 28, height: 28, 'aria-hidden': 'true', class: 'logo' });
    s.appendChild(mk('path', { d: 'M16 3l11 4v8c0 7-4.6 12.4-11 14C9.6 27.4 5 22 5 15V7z', fill: 'currentColor' }));
    s.appendChild(mk('path', { d: 'M11 16l3.6 3.6L21.5 12', fill: 'none', stroke: 'var(--bg)', 'stroke-width': 2.6, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }));
    return s;
  }
  function renderChrome(active) {
    const header = $('#site-header');
    if (header) {
      clear(header);
      const links = h('nav', { id: 'main-nav', class: 'nav', 'aria-label': 'Main' });
      NAV.forEach(([href, label]) => links.appendChild(h('a', { href, class: 'nav-link', 'aria-current': href === active ? 'page' : null, text: label })));
      const toggle = h('button', { id: 'theme-toggle', type: 'button', class: 'btn btn-ghost theme-btn', onclick: () => applyTheme(currentTheme() === 'dark' ? 'light' : 'dark', true) },
        h('span', { class: 'theme-icon' }), h('span', { class: 'theme-label' }));
      const menu = h('button', { type: 'button', class: 'btn btn-ghost menu-btn', 'aria-expanded': 'false', 'aria-controls': 'main-nav', 'aria-label': 'Toggle navigation menu',
        onclick: e => { const open = links.classList.toggle('open'); e.currentTarget.setAttribute('aria-expanded', String(open)); } }, 'Menu');
      header.appendChild(h('div', { class: 'container header-inner' }, h('a', { href: 'index.html', class: 'brand' }, logo(), h('span', { class: 'brand-text' }, 'M-Pesa SMS Fraud Detector')), links, toggle, menu));
    }
    const footer = $('#site-footer');
    if (footer) {
      clear(footer);
      footer.appendChild(h('div', { class: 'container footer-inner' },
        h('p', { text: 'COM 316 Group B project: client-side NLP, expert system, explainable AI and 3D visualisation. Runs entirely in your browser; no message leaves your device.' }),
        h('p', { class: 'muted', text: 'Decision support only. Demonstration messages are fictional. Verify any suspicious message through official Safaricom channels before acting.' })));
    }
    applyTheme(currentTheme(), false);
  }

  // ------------------------------------------------------------------ toast / modal / download
  function toast(message, type) {
    let box = $('#toasts');
    if (!box) { box = h('div', { id: 'toasts', class: 'toasts', role: 'status', 'aria-live': 'polite' }); doc.body.appendChild(box); }
    const t = h('div', { class: 'toast toast-' + (type || 'info'), text: message }); box.appendChild(t);
    g.setTimeout(() => { t.classList.add('hide'); g.setTimeout(() => t.remove(), 300); }, type === 'error' ? 6000 : 3500);
  }
  /** Modal dialog. body: Node. actions: [{label, kind, onclick(close)}]. */
  function modal(title, body, actions, opts) {
    const dlg = h('dialog', { class: 'modal' + (opts && opts.wide ? ' modal-wide' : ''), 'aria-labelledby': 'modal-title' });
    const close = () => { try { dlg.close(); } catch (e) { /* ignore */ } dlg.remove(); };
    dlg.appendChild(h('div', { class: 'modal-head' }, h('h2', { id: 'modal-title', text: title }), h('button', { type: 'button', class: 'btn btn-ghost', 'aria-label': 'Close dialog', onclick: close }, 'Close')));
    dlg.appendChild(h('div', { class: 'modal-body' }, body));
    if (actions && actions.length) dlg.appendChild(h('div', { class: 'modal-foot' }, actions.map(a => h('button', { type: 'button', class: 'btn ' + (a.kind || 'btn-secondary'), onclick: () => a.onclick(close) }, a.label))));
    dlg.addEventListener('close', () => dlg.remove());
    doc.body.appendChild(dlg);
    if (typeof dlg.showModal === 'function') dlg.showModal(); else dlg.setAttribute('open', '');
    return { dlg, close };
  }
  function confirmDialog(title, message, okLabel, onOk) {
    modal(title, h('p', { text: message }), [{ label: 'Cancel', kind: 'btn-ghost', onclick: c => c() }, { label: okLabel || 'Confirm', kind: 'btn-danger', onclick: c => { c(); onOk(); } }]);
  }
  function downloadBlob(name, data, mime) {
    const blob = new Blob([data], { type: mime || 'application/octet-stream' });
    const a = h('a', { href: URL.createObjectURL(blob), download: name }); doc.body.appendChild(a); a.click();
    g.setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }

  // ------------------------------------------------------------------ data + manager
  const S = g.SMSFD_SOURCES || {};
  function parse(p) { try { return JSON.parse(S[p]); } catch (e) { return null; } }
  const data = { lexicon: parse('data/lexicon.json'), kb: parse('data/kb.json'), samples: parse('data/sample-messages.json'), tests: parse('data/test-cases.json') };
  data.ok = !!(data.lexicon && data.kb && data.samples && data.tests);
  let manager = null, kbInfo = { custom: false };
  function getManager() {
    if (manager) return manager;
    if (!data.ok) throw new Error('Data bundle is missing. Run "node tools/build-bundle.js" in the project folder, then reload.');
    const loaded = NS.KnowledgeBaseStore.load(data.kb); kbInfo = { custom: loaded.custom };
    manager = new NS.AnalysisManager({ lexicon: data.lexicon, kb: loaded.kb });
    return manager;
  }
  function reloadKnowledgeBase(kb, custom) { const m = getManager(); m.setKnowledgeBase(kb); kbInfo.custom = !!custom; }

  const LABEL = { legitimate: 'Legitimate', suspicious: 'Suspicious', high_risk: 'High Risk' };
  function badge(cls, text) { return h('span', { class: 'badge badge-' + (cls || 'none') }, text || LABEL[cls] || cls); }
  function fmtDate(iso) { try { return new Date(iso).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' }); } catch (e) { return iso; } }

  function init(opts) {
    opts = opts || {};
    initTheme(); renderChrome(opts.page);
    if (!data.ok) {
      const main = $('main') || doc.body;
      main.insertBefore(h('div', { class: 'alert alert-danger container', role: 'alert' }, h('strong', { text: 'Data bundle not found. ' }), 'The file data/bundle.js is missing or incomplete. Run "node tools/build-bundle.js" and reload this page.'), main.firstChild);
    }
    return data.ok;
  }

  Object.assign(NS, { App: { h, clear, esc, $, $$, init, toast, modal, confirmDialog, downloadBlob, badge, fmtDate, getManager, reloadKnowledgeBase, data, kbInfo: () => kbInfo, applyTheme, currentTheme, LABEL, NAV } });
})(typeof window !== 'undefined' ? window : globalThis);
