/* Averroes Notes — fondasi: utilitas, ikon, UI dasar, penyimpanan */
'use strict';
(function () {
  const AV = (window.AV = {});

  AV.uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  AV.clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  AV.debounce = (fn, ms) => {
    let t = 0;
    const d = (...a) => { clearTimeout(t); t = setTimeout(() => { t = 0; fn(...a); }, ms); };
    d.flush = (...a) => { if (t) { clearTimeout(t); t = 0; } return fn(...a); };
    return d;
  };

  function add(el, kids) {
    for (const k of kids) {
      if (k == null || k === false) continue;
      if (Array.isArray(k)) add(el, k);
      else el.append(k.nodeType ? k : document.createTextNode(String(k)));
    }
  }
  /* hyperscript kecil: h('div', {class:'x', onclick:fn}, anak…) */
  const h = (AV.h = function (tag, attrs, ...kids) {
    const el = document.createElement(tag);
    if (attrs) for (const k in attrs) {
      const v = attrs[k];
      if (v == null || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k === 'style' && typeof v === 'object') {
        for (const p in v) { if (p.startsWith('--')) el.style.setProperty(p, v[p]); else el.style[p] = v[p]; }
      } else if (k === 'data') Object.assign(el.dataset, v);
      else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else if (k in el) { try { el[k] = v; } catch (e) { el.setAttribute(k, v); } }
      else el.setAttribute(k, v === true ? '' : v);
    }
    add(el, kids);
    return el;
  });

  /* ---------- ikon (garis, 24px) ---------- */
  const ICONS = {
    back: '<path d="M15 5l-7 7 7 7"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    close: '<path d="M6 6l12 12M18 6L6 18"/>',
    more: '<circle cx="5" cy="12" r="1.5" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none"/><circle cx="19" cy="12" r="1.5" fill="currentColor" stroke="none"/>',
    search: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>',
    star: '<path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9-5.2-2.8-5.2 2.8 1-5.9-4.3-4.1 5.9-.8z"/>',
    starFill: '<path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9-5.2-2.8-5.2 2.8 1-5.9-4.3-4.1 5.9-.8z" fill="currentColor"/>',
    folder: '<path d="M3 7.5A1.5 1.5 0 0 1 4.5 6h4.6l2 2.2h8.4A1.5 1.5 0 0 1 21 9.7V18a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 18z"/>',
    book: '<path d="M6 3.5h11A1.5 1.5 0 0 1 18.5 5v14a1.5 1.5 0 0 1-1.5 1.5H6z"/><path d="M6 3.5v17M9.5 8H15"/>',
    board: '<rect x="3" y="4.5" width="18" height="12.5" rx="1.5"/><path d="M8.5 20.5l1.8-3.5M15.5 20.5L13.7 17M7 12.5c2-4 3.5 2 5.5-1.5s2.8-1 4.5-.5"/>',
    textdoc: '<path d="M6.5 3.5H14l4 4V20a.5.5 0 0 1-.5.5h-11A.5.5 0 0 1 6 20V4a.5.5 0 0 1 .5-.5z"/><path d="M14 3.5v4h4M9 12h6M9 15.5h6"/>',
    cards: '<rect x="3.5" y="8" width="13" height="10" rx="1.5"/><path d="M7.5 8V6.5A1.5 1.5 0 0 1 9 5h10a1.5 1.5 0 0 1 1.5 1.5v7A1.5 1.5 0 0 1 19 15h-2.5"/>',
    bolt: '<path d="M13 3L5.5 13.5H11L10 21l8-11h-5.5z"/>',
    trash: '<path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l.8 12.5h9.4L17.5 7M10 10.5v6M14 10.5v6"/>',
    grid: '<rect x="4" y="4" width="6.5" height="6.5" rx="1"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1"/>',
    list: '<path d="M9 6.5h11M9 12h11M9 17.5h11"/><circle cx="4.8" cy="6.5" r="1" fill="currentColor" stroke="none"/><circle cx="4.8" cy="12" r="1" fill="currentColor" stroke="none"/><circle cx="4.8" cy="17.5" r="1" fill="currentColor" stroke="none"/>',
    sort: '<path d="M7 5v14M4 16l3 3 3-3M13 7h7M13 12h5M13 17h3"/>',
    undo: '<path d="M8 5L4 9l4 4"/><path d="M4 9h9.5a5.5 5.5 0 0 1 0 11H9"/>',
    redo: '<path d="M16 5l4 4-4 4"/><path d="M20 9h-9.5a5.5 5.5 0 0 0 0 11H15"/>',
    pen: '<path d="M4 20l1-4.5L16.5 4a2.1 2.1 0 0 1 3 3L8 18.5z"/><path d="M14.5 6l3 3"/>',
    highlighter: '<path d="M9 14.5L16.5 5l3.5 2.8-7.5 9.5z"/><path d="M9 14.5l-1.5 3.8 5-1M4 20.5h8"/>',
    eraser: '<path d="M8.5 19.5L4 15a1.4 1.4 0 0 1 0-2l8.5-8.5a1.4 1.4 0 0 1 2 0l5 5a1.4 1.4 0 0 1 0 2l-8 8z"/><path d="M8.5 9.5L15 16M8.500 19.5h11"/>',
    lasso: '<ellipse cx="12" cy="9.5" rx="8" ry="5.5" stroke-dasharray="2.6 2.6"/><path d="M8.5 14.6c-2 .6-2 3 0 3 1.800 0 1.800-2.300 0-2.300-2.500 0-2.500 3.500-4.500 5.200"/>',
    shapes: '<rect x="3.5" y="11" width="9.5" height="9.5" rx="1"/><circle cx="15" cy="9" r="5.500"/>',
    text: '<path d="M5 7V5h14v2M12 5v14.5M9 19.5h6"/>',
    image: '<rect x="3.5" y="5" width="17" height="14" rx="1.5"/><circle cx="8.500" cy="10" r="1.500"/><path d="M4 17l5-4.5 3.500 3 3-2.500 5 4"/>',
    sticky: '<path d="M4.500 4.500h15V14L14 19.500H4.500z"/><path d="M19.500 14H14v5.500"/>',
    tape: '<path d="M3.500 9.500l13-3.500 4 8.500-13 3.500z"/><path d="M8.300 8.200l1.500 3.200M12.500 7.100l1.500 3.200"/>',
    laser: '<circle cx="12" cy="12" r="2.600" fill="currentColor" stroke="none"/><path d="M12 3.500v3M12 17.500v3M3.500 12h3M17.500 12h3M6 6l2 2M16 16l2 2M18 6l-2 2M8 16l-2 2"/>',
    smile: '<circle cx="12" cy="12" r="8.500"/><path d="M8.500 14c1 1.500 2.200 2 3.500 2s2.500-.500 3.500-2"/><circle cx="9" cy="9.800" r="1" fill="currentColor" stroke="none"/><circle cx="15" cy="9.800" r="1" fill="currentColor" stroke="none"/>',
    hand: '<path d="M12 3.500v17M3.500 12h17M9.500 6L12 3.500 14.500 6M9.500 18l2.500 2.500 2.500-2.500M6 9.500L3.500 12 6 14.500M18 9.500l2.500 2.500-2.500 2.500"/>',
    pages: '<rect x="3.500" y="4" width="7" height="7" rx="1"/><rect x="3.500" y="13.500" width="7" height="7" rx="1"/><path d="M14 6h6.500M14 9.500h4M14 15.500h6.500M14 19h4"/>',
    bookmark: '<path d="M7 4h10v16.500l-5-4-5 4z"/>',
    bookmarkFill: '<path d="M7 4h10v16.500l-5-4-5 4z" fill="currentColor"/>',
    share: '<path d="M12 15V4M8 7.500l4-4 4 4M5.500 11.500V19a1 1 0 0 0 1 1h11a1 1 0 0 0 1-1v-7.500"/>',
    settings: '<path d="M4 7h7M15 7h5M4 12h3M11 12h9M4 17h9M17 17h3"/><circle cx="13" cy="7" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="15" cy="17" r="2"/>',
    mic: '<rect x="9" y="3.500" width="6" height="10.500" rx="3"/><path d="M5.500 11.500a6.500 6.500 0 0 0 13 0M12 18v3"/>',
    play: '<path d="M8 5.500v13l10.500-6.500z" fill="currentColor"/>',
    pause: '<path d="M8.500 5.500v13M15.500 5.500v13" stroke-width="2.600"/>',
    check: '<path d="M5 12.500l4.500 4.500L19 7.500"/>',
    chev: '<path d="M9 6l6 6-6 6"/>',
    down: '<path d="M6 9l6 6 6-6"/>',
    up: '<path d="M6 15l6-6 6 6"/>',
    copy: '<rect x="8.500" y="8.500" width="11" height="11" rx="1.500"/><path d="M5.500 15.500h-1v-11h11v1"/>',
    download: '<path d="M12 4v11M8 11.500l4 4 4-4M5 19.500h14"/>',
    upload: '<path d="M12 15.500v-11M8 8.500l4-4 4 4M5 19.500h14"/>',
    move: '<path d="M3 7.500A1.500 1.500 0 0 1 4.500 6h4.600l2 2.200h8.400A1.500 1.500 0 0 1 21 9.700V18a1.500 1.500 0 0 1-1.500 1.500h-15A1.500 1.500 0 0 1 3 18z"/><path d="M9.500 14h5.500M12.800 11.800L15 14l-2.200 2.200"/>',
    restore: '<path d="M4.500 12a7.500 7.500 0 1 0 2.300-5.400"/><path d="M4.500 4.500v4h4"/>',
    present: '<rect x="3" y="4.500" width="18" height="12" rx="1.500"/><path d="M12 16.500V20M8.500 20h7"/><path d="M10.500 8.300v4.400l3.700-2.200z" fill="currentColor"/>',
    home: '<path d="M4 11l8-6.500 8 6.500v8.500h-5.500V14h-5v5.500H4z"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  };
  const NS = 'http://www.w3.org/2000/svg';
  AV.icon = (name, size = 22) => {
    const s = document.createElementNS(NS, 'svg');
    s.setAttribute('viewBox', '0 0 24 24');
    s.setAttribute('width', size);
    s.setAttribute('height', size);
    s.setAttribute('class', 'ic');
    s.setAttribute('aria-hidden', 'true');
    s.innerHTML = ICONS[name] || '';
    return s;
  };
  AV.ibtn = (icon, title, on, cls) =>
    h('button', { class: 'ibtn' + (cls ? ' ' + cls : ''), title, 'aria-label': title, onclick: on }, AV.icon(icon));

  /* ---------- popover, menu, dialog, toast ---------- */
  const pops = [];
  AV.closePops = () => { while (pops.length) pops[pops.length - 1].close(); };
  AV.popover = function (anchor, content, opts = {}) {
    const isEl = anchor && anchor.nodeType;
    if (isEl && anchor._pc && performance.now() - anchor._pc < 300) return () => {};
    const wrap = h('div', { class: 'pop' + (opts.cls ? ' ' + opts.cls : '') }, content);
    document.body.append(wrap);
    const r = isEl ? anchor.getBoundingClientRect()
      : { left: anchor.x, right: anchor.x, top: anchor.y, bottom: anchor.y, width: 0, height: 0 };
    const pw = wrap.offsetWidth, ph = wrap.offsetHeight, vw = innerWidth, vh = innerHeight;
    let x = opts.align === 'right' ? r.right - pw : opts.align === 'center' ? r.left + r.width / 2 - pw / 2 : r.left;
    let y = r.bottom + 6;
    if (opts.above || y + ph > vh - 8) { const up = r.top - ph - 6; if (up >= 8 || opts.above) y = Math.max(8, up); }
    if (y + ph > vh - 8) y = Math.max(8, vh - ph - 8);
    wrap.style.left = AV.clamp(x, 8, Math.max(8, vw - pw - 8)) + 'px';
    wrap.style.top = y + 'px';
    const me = { wrap, close };
    function close() {
      const i = pops.indexOf(me);
      if (i < 0) return;
      for (let j = pops.length - 1; j > i; j--) pops[j].close();
      pops.splice(i, 1);
      wrap.remove();
      document.removeEventListener('pointerdown', onDoc, true);
      document.removeEventListener('keydown', onKey, true);
      if (opts.onClose) opts.onClose();
    }
    function onDoc(e) {
      const i = pops.indexOf(me);
      for (let j = i; j < pops.length; j++) if (pops[j].wrap.contains(e.target)) return;
      if (isEl && anchor.contains(e.target)) anchor._pc = performance.now();
      close();
    }
    function onKey(e) { if (e.key === 'Escape' && pops[pops.length - 1] === me) { e.stopPropagation(); close(); } }
    pops.push(me);
    setTimeout(() => {
      if (pops.indexOf(me) < 0) return;
      document.addEventListener('pointerdown', onDoc, true);
      document.addEventListener('keydown', onKey, true);
    }, 0);
    return close;
  };
  AV.menu = function (anchor, items, opts) {
    const m = h('div', { class: 'menu', role: 'menu' });
    let close = () => {};
    for (const it of items) {
      if (!it) continue;
      if (it === '-') { m.append(h('hr')); continue; }
      if (it.title) { m.append(h('div', { class: 'menu-title' }, it.title)); continue; }
      m.append(h('button', {
        class: 'menu-item' + (it.danger ? ' danger' : ''), role: 'menuitem',
        onclick: () => { if (!it.keep) close(); if (it.on) it.on(); },
      }, it.icon ? AV.icon(it.icon, 18) : h('span', { class: 'ic-sp' }),
        h('span', { class: 'grow' }, it.label),
        it.hint ? h('span', { class: 'hint' }, it.hint) : null,
        it.checked ? AV.icon('check', 16) : null));
    }
    close = AV.popover(anchor, m, opts);
    return close;
  };
  AV.dialog = function ({ title, body, actions = [], wide, onClose }) {
    let open = true;
    const back = h('div', { class: 'modal-back' });
    const close = () => { if (!open) return; open = false; back.remove(); document.removeEventListener('keydown', onKey, true); if (onClose) onClose(); };
    const onKey = e => { if (e.key === 'Escape' && !pops.length) { e.stopPropagation(); close(); } };
    back.append(h('div', { class: 'modal' + (wide ? ' wide' : ''), role: 'dialog', 'aria-modal': 'true' },
      h('div', { class: 'modal-head' }, h('h2', null, title), AV.ibtn('close', 'Tutup', close)),
      h('div', { class: 'modal-body' }, body),
      actions.length ? h('div', { class: 'modal-foot' }, actions.map(a => h('button', {
        class: 'btn' + (a.primary ? ' primary' : '') + (a.danger ? ' danger' : ''),
        onclick: () => { if (a.on && a.on() === false) return; close(); },
      }, a.label))) : null));
    back.addEventListener('pointerdown', e => { if (e.target === back) close(); });
    document.addEventListener('keydown', onKey, true);
    document.body.append(back);
    return close;
  };
  AV.prompt = (title, value = '', ok = 'Simpan') => new Promise(res => {
    let out = null;
    const inp = h('input', { class: 'inp', type: 'text', value, onkeydown: e => { if (e.key === 'Enter') { out = inp.value.trim() || null; close(); } } });
    const close = AV.dialog({
      title, body: inp, onClose: () => res(out),
      actions: [{ label: 'Batal' }, { label: ok, primary: true, on: () => { out = inp.value.trim() || null; } }],
    });
    setTimeout(() => { inp.focus(); inp.select(); }, 30);
  });
  AV.confirm = (title, text, ok = 'Ya', danger) => new Promise(res => {
    let out = false;
    AV.dialog({
      title, body: h('p', { class: 'muted' }, text), onClose: () => res(out),
      actions: [{ label: 'Batal' }, { label: ok, primary: !danger, danger, on: () => { out = true; } }],
    });
  });
  let toastEl = null, toastT = 0;
  AV.toast = (msg, ms = 2600) => {
    if (!toastEl) { toastEl = h('div', { class: 'toast', role: 'status' }); document.body.append(toastEl); }
    toastEl.textContent = msg;
    toastEl.classList.add('on');
    clearTimeout(toastT);
    if (ms) toastT = setTimeout(() => toastEl.classList.remove('on'), ms);
  };
  AV.seg = (opts, value, on) => {
    const el = h('div', { class: 'seg' });
    for (const [v, label] of opts) el.append(h('button', {
      class: v === value ? 'on' : '',
      onclick: e => { for (const b of el.children) b.classList.toggle('on', b === e.currentTarget); on(v); },
    }, label));
    return el;
  };
  AV.toggle = (label, value, on) => {
    const inp = h('input', { type: 'checkbox', checked: !!value, onchange: () => on(inp.checked) });
    return h('label', { class: 'toggle' }, h('span', { class: 'grow' }, label), inp, h('i'));
  };
  AV.download = (blob, name) => {
    const a = h('a', { href: URL.createObjectURL(blob), download: name });
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 20000);
  };
  AV.pickFile = (accept, multiple) => new Promise(res => {
    const inp = h('input', { type: 'file', accept, multiple: !!multiple, style: { display: 'none' } });
    inp.addEventListener('change', () => { const f = [...inp.files]; inp.remove(); if (f.length) res(f); });
    document.body.append(inp); inp.click();
  });
  AV.fmtDate = ts => {
    const d = new Date(ts), now = new Date();
    const same = d.toDateString() === now.toDateString();
    return same ? 'Hari ini, ' + d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })
      : d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: d.getFullYear() === now.getFullYear() ? undefined : 'numeric' });
  };
  AV.fmtDur = ms => { const s = Math.max(0, Math.round(ms / 1000)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  AV.safeName = n => (n || 'averroes').replace(/[\\/:*?"<>|]+/g, ' ').trim().slice(0, 80) || 'averroes';

  /* ---------- pembersih HTML (dokumen teks, terutama hasil impor) ---------- */
  const OK_TAGS = new Set('P DIV BR H1 H2 H3 B STRONG I EM U S STRIKE UL OL LI BLOCKQUOTE A SPAN MARK TABLE TBODY THEAD TR TD TH IMG HR CODE PRE FONT SUB SUP'.split(' '));
  const DROP = new Set('SCRIPT STYLE IFRAME OBJECT EMBED LINK META SVG MATH FORM INPUT BUTTON TEXTAREA SELECT'.split(' '));
  const OK_ATTR = new Set(['href', 'src', 'colspan', 'rowspan', 'data-todo', 'data-done', 'color', 'alt']);
  AV.sanitize = html => {
    const doc = new DOMParser().parseFromString('<body>' + (html || '') + '</body>', 'text/html');
    const walk = node => {
      for (const el of [...node.children]) {
        if (DROP.has(el.tagName)) { el.remove(); continue; }
        walk(el);
        if (!OK_TAGS.has(el.tagName)) { el.replaceWith(...el.childNodes); continue; }
        for (const a of [...el.attributes]) {
          const n = a.name.toLowerCase(), v = a.value.trim();
          if (n === 'style') {
            const keep = v.split(';').map(s => s.trim()).filter(s => /^(text-align|color|background-color|font-weight|font-style|text-decoration[a-z-]*)\s*:/i.test(s) && !/url|expression/i.test(s));
            if (keep.length) el.setAttribute('style', keep.join(';')); else el.removeAttribute('style');
          } else if (!OK_ATTR.has(n)) el.removeAttribute(a.name);
          else if (n === 'href' && !/^(https?:|mailto:|#)/i.test(v)) el.removeAttribute(a.name);
          else if (n === 'src' && !/^data:image\/(png|jpe?g|gif|webp);/i.test(v)) el.removeAttribute(a.name);
        }
        if (el.tagName === 'A') { el.setAttribute('target', '_blank'); el.setAttribute('rel', 'noopener noreferrer'); }
      }
    };
    walk(doc.body);
    return doc.body.innerHTML;
  };

  /* ---------- IndexedDB ---------- */
  let dbp = null;
  const openDb = () => dbp || (dbp = new Promise((res, rej) => {
    const r = indexedDB.open('averroes-notes', 1);
    r.onupgradeneeded = () => {
      const d = r.result;
      for (const s of ['items', 'content', 'assets']) if (!d.objectStoreNames.contains(s)) d.createObjectStore(s, { keyPath: 'id' });
      if (!d.objectStoreNames.contains('kv')) d.createObjectStore('kv');
    };
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  }));
  const tx = (store, mode, fn) => openDb().then(d => new Promise((res, rej) => {
    const t = d.transaction(store, mode);
    const rq = fn(t.objectStore(store));
    t.oncomplete = () => res(rq ? rq.result : undefined);
    t.onerror = t.onabort = () => rej(t.error);
  }));
  AV.db = {
    get: (s, k) => tx(s, 'readonly', o => o.get(k)),
    all: s => tx(s, 'readonly', o => o.getAll()),
    keys: s => tx(s, 'readonly', o => o.getAllKeys()),
    put: (s, v, k) => tx(s, 'readwrite', o => (k !== undefined ? o.put(v, k) : o.put(v))),
    del: (s, k) => tx(s, 'readwrite', o => o.delete(k)),
  };

  /* ---------- pustaka (folder & dokumen) ---------- */
  const items = (AV.items = new Map());
  AV.KIND = { folder: 'Folder', notebook: 'Buku catatan', whiteboard: 'Papan tulis', text: 'Dokumen teks', study: 'Set belajar' };
  AV.store = {
    async load() { items.clear(); for (const i of await AV.db.all('items')) items.set(i.id, i); },
    save(item) { items.set(item.id, item); return AV.db.put('items', item); },
    children(pid) { pid = pid || null; return [...items.values()].filter(i => (i.parent || null) === pid && !i.trashed); },
    isTrashed(i) { let n = 0; while (i && n++ < 50) { if (i.trashed) return true; i = i.parent ? items.get(i.parent) : null; } return false; },
    path(id) { const p = []; let i = items.get(id), n = 0; while (i && n++ < 50) { p.unshift(i); i = i.parent ? items.get(i.parent) : null; } return p; },
    async create(kind, name, parent, extra, content) {
      const now = Date.now();
      const item = { id: AV.uid(), kind, name, parent: parent || null, created: now, modified: now, fav: false, trashed: 0, ...extra };
      if (content) await AV.db.put('content', { ...content, id: item.id });
      await this.save(item);
      return item;
    },
    async purge(id) {
      const it = items.get(id);
      if (!it) return;
      if (it.kind === 'folder') for (const c of [...items.values()].filter(i => i.parent === id)) await this.purge(c.id);
      else await AV.db.del('content', id);
      items.delete(id);
      await AV.db.del('items', id);
    },
    async duplicate(id, parent, keepName) {
      const it = items.get(id), now = Date.now();
      const copy = { ...it, id: AV.uid(), name: keepName ? it.name : it.name + ' (salinan)', created: now, modified: now, fav: false };
      if (parent !== undefined) copy.parent = parent;
      if (it.kind === 'folder') {
        await this.save(copy);
        for (const c of this.children(id)) await this.duplicate(c.id, copy.id, true);
      } else {
        const content = await AV.db.get('content', id);
        if (content) await AV.db.put('content', { ...content, id: copy.id });
        await this.save(copy);
      }
      return copy;
    },
    /* hapus aset (gambar/audio/PDF) yang tidak lagi dipakai dokumen mana pun */
    async gc() {
      const used = new Set();
      const scan = v => JSON.stringify(v).replace(/"(?:asset|bg)":"([^"]+)"/g, (m, a) => (used.add(a), m));
      for (const c of await AV.db.all('content')) scan(c);
      scan((await AV.db.get('kv', 'elements')) || []);
      for (const k of await AV.db.keys('assets')) if (!used.has(k)) await AV.db.del('assets', k);
    },
  };

  /* ---------- aset biner ---------- */
  const imgs = new Map();
  AV.assets = {
    onload: null,
    async put(blob) { const id = AV.uid(); await AV.db.put('assets', { id, blob, type: blob.type }); return id; },
    async blob(id) { const a = await AV.db.get('assets', id); return a ? a.blob : null; },
    img(id) {
      let e = imgs.get(id);
      if (e) return e.ok ? e.img : null;
      e = { ok: false, img: new Image() };
      imgs.set(id, e);
      AV.assets.blob(id).then(b => {
        if (!b) return;
        e.img.onload = () => { e.ok = true; if (AV.assets.onload) AV.assets.onload(id); };
        e.img.src = URL.createObjectURL(b);
      });
      return null;
    },
    ready(id) {
      return new Promise(res => {
        if (AV.assets.img(id)) return res(true);
        const e = imgs.get(id), t0 = Date.now();
        const t = setInterval(() => { if (e.ok || Date.now() - t0 > 8000) { clearInterval(t); res(e.ok); } }, 25);
      });
    },
  };

  /* ---------- pengaturan ---------- */
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem('av-settings') || '{}') || {}; } catch (e) { saved = {}; }
  const S = (AV.settings = Object.assign({ theme: 'auto', finger: 'auto', toolbar: 'top', view: 'grid', sort: 'modified', tools: null, lastTool: 'pen', penSeen: false }, saved));
  AV.saveSettings = () => { try { localStorage.setItem('av-settings', JSON.stringify(S)); } catch (e) { /* penyimpanan penuh/terblokir */ } };
  AV.applyTheme = () => {
    const dark = S.theme === 'dark' || (S.theme === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  };
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => AV.applyTheme());
})();
