/**
 * SourceCodeExporter.js
 * - ZipBuilder: dependency-free ZIP writer (STORE method, CRC-32, UTF-8 names).
 * - makeBundle(): serialises all project source files into data/bundle.js so the app runs from file://
 *   and so the documentation generator reads the REAL implemented source (never invented text).
 * - projectFiles(): the file list placed in the downloadable project archive.
 */
(function (g) {
  'use strict';
  const NS = (g.SMSFD = g.SMSFD || {});

  // ------------------------------------------------------------------ CRC-32
  const CRC_TABLE = (() => {
    const t = new Uint32Array(256);
    for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; }
    return t;
  })();
  function crc32(bytes) {
    let c = 0xFFFFFFFF;
    for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xFF] ^ (c >>> 8);
    return (c ^ 0xFFFFFFFF) >>> 0;
  }
  const enc = s => new TextEncoder().encode(s);
  const toBytes = d => (typeof d === 'string' ? enc(d) : d instanceof Uint8Array ? d : new Uint8Array(d));

  /**
   * Build a ZIP archive.
   * @param {Array<{path:string, data:string|Uint8Array}>} files
   * @param {Date} [when] timestamp stored for every entry
   * @returns {Uint8Array}
   */
  function createZip(files, when) {
    when = when || new Date();
    const dosTime = ((when.getHours() << 11) | (when.getMinutes() << 5) | (when.getSeconds() >> 1)) & 0xFFFF;
    const dosDate = (((when.getFullYear() - 1980) << 9) | ((when.getMonth() + 1) << 5) | when.getDate()) & 0xFFFF;
    const parts = [], central = [];
    let offset = 0;
    const u16 = n => [n & 255, (n >> 8) & 255], u32 = n => [n & 255, (n >>> 8) & 255, (n >>> 16) & 255, (n >>> 24) & 255];
    for (const f of files) {
      const name = enc(f.path.replace(/^\/+/, '')), data = toBytes(f.data), crc = crc32(data);
      const local = new Uint8Array([0x50, 0x4B, 0x03, 0x04, ...u16(20), ...u16(0x0800), ...u16(0), ...u16(dosTime), ...u16(dosDate), ...u32(crc), ...u32(data.length), ...u32(data.length), ...u16(name.length), ...u16(0)]);
      parts.push(local, name, data);
      central.push({ name, crc, size: data.length, offset });
      offset += local.length + name.length + data.length;
    }
    const cdStart = offset;
    for (const c of central) {
      const rec = new Uint8Array([0x50, 0x4B, 0x01, 0x02, ...u16(20), ...u16(20), ...u16(0x0800), ...u16(0), ...u16(dosTime), ...u16(dosDate), ...u32(c.crc), ...u32(c.size), ...u32(c.size), ...u16(c.name.length), ...u16(0), ...u16(0), ...u16(0), ...u16(0), ...u32(0), ...u32(c.offset)]);
      parts.push(rec, c.name); offset += rec.length + c.name.length;
    }
    const cdSize = offset - cdStart;
    parts.push(new Uint8Array([0x50, 0x4B, 0x05, 0x06, ...u16(0), ...u16(0), ...u16(central.length), ...u16(central.length), ...u32(cdSize), ...u32(cdStart), ...u16(0)]));
    let total = 0; for (const p of parts) total += p.length;
    const out = new Uint8Array(total); let pos = 0;
    for (const p of parts) { out.set(p, pos); pos += p.length; }
    return out;
  }

  /** Read back the entry list of a ZIP produced by createZip (used by the self-tests). */
  function listZip(bytes) {
    const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    let eocd = -1;
    for (let i = bytes.length - 22; i >= 0; i--) if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
    if (eocd < 0) throw new Error('Not a ZIP file');
    const n = dv.getUint16(eocd + 10, true); let p = dv.getUint32(eocd + 16, true); const out = [];
    for (let i = 0; i < n; i++) {
      if (dv.getUint32(p, true) !== 0x02014b50) throw new Error('Corrupt central directory');
      const crc = dv.getUint32(p + 16, true), size = dv.getUint32(p + 24, true), nl = dv.getUint16(p + 28, true), el = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), off = dv.getUint32(p + 42, true);
      const name = new TextDecoder().decode(bytes.subarray(p + 46, p + 46 + nl));
      const lnl = dv.getUint16(off + 26, true), lel = dv.getUint16(off + 28, true), ds = off + 30 + lnl + lel;
      const data = bytes.subarray(ds, ds + size);
      out.push({ name, size, crcOk: crc32(data) === crc, data });
      p += 46 + nl + el + cl;
    }
    return out;
  }

  // ------------------------------------------------------------------ bundle
  const EXCLUDE = /(^|\/)(node_modules|vendor|outputs|\.git)(\/|$)|(^|\/)bundle\.js$|\.zip$|\.pdf$/;
  const TEXT_EXT = /\.(html|css|js|json|md|svg|txt|csv)$/i;
  function isSourcePath(p) { return TEXT_EXT.test(p) && !EXCLUDE.test(p); }

  function safeJson(obj) { return JSON.stringify(obj).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029'); }

  /** Text of data/bundle.js. `sources` maps relative path -> file text. Deterministic (sorted keys). */
  function makeBundle(sources) {
    const sorted = {}; Object.keys(sources).sort().forEach(k => { sorted[k] = sources[k]; });
    return '/* AUTO-GENERATED by tools/build-bundle.js (or the Project Builder). Do not edit by hand.\n * Contains the project source files so the app works from file:// and the documentation generator can read the real code. */\n' +
      '(function(g){g.SMSFD_SOURCES=' + safeJson(sorted) + ';})(typeof window!=="undefined"?window:globalThis);\n';
  }

  /** Files placed in the downloadable archive: sources + regenerated bundle + generated documents + optional vendor library. */
  function projectFiles(sources, generated, vendor) {
    const files = [];
    for (const p of Object.keys(sources).sort()) if (p !== 'data/bundle.js') files.push({ path: p, data: sources[p] });
    files.push({ path: 'data/bundle.js', data: makeBundle(sources) });
    for (const p of Object.keys(generated || {}).sort()) files.push({ path: p, data: generated[p] });
    if (vendor && vendor.data) files.push({ path: vendor.path, data: vendor.data });
    else files.push({ path: 'assets/js/vendor/README.txt', data: 'The 3D Operations Centre needs A-Frame 1.8.0.\nDownload aframe.min.js (version 1.8.0) and save it in this folder as aframe.min.js.\nThe archive could not include it automatically because the browser was running from file:// (fetch is blocked) or offline.\n' });
    return files;
  }

  const API = { crc32, createZip, listZip, makeBundle, projectFiles, isSourcePath, toBytes };
  NS.SourceCodeExporter = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
