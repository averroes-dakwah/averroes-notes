/* Averroes Notes — editor buku catatan & papan tulis */
'use strict';
(function () {
  const AV = window.AV, h = AV.h, ink = AV.ink, S = AV.settings, r2 = ink.r2;

  const INK3 = ['#111111', '#1d4ed8', '#E63B2E'];
  const DEF = {
    pen: { type: 'fountain', colors: INK3.slice(), ci: 0, sizes: [1.6, 2.6, 4.2], si: 1, snap: true, smooth: 0.4 },
    hl: { colors: ['#ffe14d', '#7ee0a1', '#ff9ec4'], ci: 0, sizes: [12, 18, 26], si: 1, straight: false },
    eraser: { mode: 'standard', sizes: [10, 20, 36], si: 1, hlOnly: false },
    lasso: { mode: 'free' },
    shape: { kind: 'rect', fill: false, colors: INK3.slice(), ci: 0, sizes: [1.6, 2.6, 4.2], si: 1 },
    text: { colors: INK3.slice(), ci: 0, sizes: [14, 18, 28], si: 1, font: 'sans' },
    sticky: { colors: ['#ffe98a', '#bfe8ff', '#ffc9d6'], ci: 0 },
    tape: { colors: ['#f2c19b', '#a9d6b8', '#c5bdee'], ci: 0, sizes: [14, 22, 34], si: 1 },
    laser: { mode: 'trail', colors: ['#E63B2E', '#16a34a', '#2563eb'], ci: 0 },
  };
  const RANGE = { pen: [0.5, 12, 0.1], shape: [0.5, 12, 0.1], hl: [6, 48, 1], eraser: [4, 64, 1], tape: [8, 60, 1], text: [10, 72, 1] };
  const TOOLS = [
    ['pen', 'pen', 'Pena (P)'], ['hl', 'highlighter', 'Stabilo (H)'], ['eraser', 'eraser', 'Penghapus (E)'],
    ['lasso', 'lasso', 'Laso (L)'], ['shape', 'shapes', 'Bentuk (S)'], ['text', 'text', 'Teks (T)'],
    ['sticky', 'sticky', 'Catatan tempel (N)'], ['image', 'image', 'Gambar'], ['tape', 'tape', 'Selotip'],
    ['element', 'smile', 'Elemen'], ['laser', 'laser', 'Laser (K)'], ['hand', 'hand', 'Geser'],
  ];
  const PALETTE = ['#111111', '#4b5563', '#9ca3af', '#ffffff', '#7c2d12', '#E63B2E', '#f97316', '#f59e0b',
    '#facc15', '#84cc16', '#16a34a', '#0d9488', '#06b6d4', '#2563eb', '#1e3a8a', '#7c3aed',
    '#c026d3', '#db2777', '#fda4af', '#fde68a', '#bbf7d0', '#bae6fd', '#ddd6fe', '#f5e6d3'];
  const ELEMENTS = [
    ['Penanda', ['⭐', '❗', '❓', '✅', '❌', '📌', '🔖', '💡', '🔥', '⚠️', '➡️', '⬅️', '⬆️', '⬇️', '🎯', '🏆']],
    ['Belajar', ['📚', '📖', '✏️', '🖊️', '📝', '📐', '🧮', '🔬', '🧪', '🧠', '🎓', '🗓️', '⏰', '💻', '🔍', '📎']],
    ['Ekspresi', ['😀', '😊', '😍', '🤔', '😴', '😭', '😎', '🥳', '😤', '🤯', '👍', '👏', '🙏', '💪', '❤️', '✨']],
    ['Suasana', ['🌙', '☀️', '🌿', '🌸', '🌊', '🕌', '🌍', '☕', '🍃', '🌧️', '⛰️', '🕊️', '🕯️', '🧭', '🏡', '🎧']],
  ];
  const SHAPES = [['rect', 'Persegi'], ['ellipse', 'Elips'], ['tri', 'Segitiga'], ['diamond', 'Belah ketupat'], ['line', 'Garis'], ['arrow', 'Panah']];

  function toolCfg() {
    const t = S.tools || {}, out = {};
    for (const k in DEF) out[k] = { ...DEF[k], ...(t[k] || {}) };
    S.tools = out;
    return out;
  }

  /* ---------- permukaan gambar: satu halaman, atau kanvas tak terbatas ---------- */
  class Surface {
    constructor(ed, page) {
      this.ed = ed; this.page = page; this.inf = !!page.inf;
      this.el = h('div', { class: 'page' + (this.inf ? ' inf' : '') });
      this.el._surface = this;
      this.mounted = false; this.scale = 1; this.ox = 0; this.oy = 0; this.k = 1;
      this.skip = null; this.live = null; this.lasso = null; this.er = null; this.selXf = null;
    }
    dark() { return !this.inf && !!(ink.PAPERS[this.page.paper] || {}).dark; }
    layout() {
      if (this.inf) {
        const c = this.page.cam || (this.page.cam = { x: -160, y: -120, z: 1 });
        this.scale = c.z; this.ox = c.x; this.oy = c.y;
      } else {
        this.scale = this.ed.zoom;
        this.el.style.width = Math.round(this.page.w * this.scale) + 'px';
        this.el.style.height = Math.round(this.page.h * this.scale) + 'px';
      }
    }
    mount() {
      if (this.mounted) return;
      this.cv = h('canvas', { class: 'cv' }); this.ov = h('canvas', { class: 'ov' });
      this.el.prepend(this.cv, this.ov);
      this.mounted = true;
      this.resize();
    }
    unmount() {
      if (!this.mounted || this.inf) return;
      const ed = this.ed;
      if ((ed.editing && ed.editing.s === this) || (ed.sel && ed.sel.s === this) || (ed.act && ed.actS === this)) return;
      this.cv.remove(); this.ov.remove(); this.cv = this.ov = null; this.mounted = false;
    }
    cssSize() { return this.inf ? [this.el.clientWidth, this.el.clientHeight] : [this.page.w * this.scale, this.page.h * this.scale]; }
    resize() {
      if (!this.mounted) return;
      const [w, hh] = this.cssSize();
      if (!w || !hh) return;
      let r = window.devicePixelRatio || 1;
      const max = 12e6;
      if (w * hh * r * r > max) r = Math.sqrt(max / (w * hh));
      const W = Math.max(1, Math.round(w * r)), H = Math.max(1, Math.round(hh * r));
      for (const c of [this.cv, this.ov]) { if (c.width !== W) c.width = W; if (c.height !== H) c.height = H; }
      this.k = this.inf ? r : W / this.page.w;
      this.render(); this.drawOverlay();
    }
    xf(ctx) {
      if (this.inf) { const k = this.k * this.scale; ctx.setTransform(k, 0, 0, k, -this.ox * k, -this.oy * k); }
      else ctx.setTransform(this.k, 0, 0, this.k, 0, 0);
    }
    toWorld(e) {
      const b = this.el.getBoundingClientRect();
      return { x: (e.clientX - b.left) / this.scale + this.ox, y: (e.clientY - b.top) / this.scale + this.oy };
    }
    render() {
      if (!this.mounted) return;
      const ctx = this.cv.getContext('2d');
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      let view = null;
      if (this.inf) {
        const W = this.cv.width, H = this.cv.height, k = this.k * this.scale;
        ctx.fillStyle = '#fcfcfa'; ctx.fillRect(0, 0, W, H);
        let step = 32; while (step * k < 14) step *= 2;
        const d = Math.max(1, 1.3 * this.k);
        ctx.fillStyle = '#c5cbd3';
        for (let y = Math.floor(this.oy / step) * step; (y - this.oy) * k < H; y += step)
          for (let x = Math.floor(this.ox / step) * step; (x - this.ox) * k < W; x += step)
            ctx.fillRect((x - this.ox) * k - d / 2, (y - this.oy) * k - d / 2, d, d);
        view = { x: this.ox, y: this.oy, w: W / k, h: H / k };
      }
      this.xf(ctx);
      ink.renderPage(ctx, this.page, { skip: this.skip, dim: this.ed.dimFn, img: AV.assets.img, view });
    }
    drawOverlay() {
      if (!this.mounted) return;
      const ctx = this.ov.getContext('2d'), ed = this.ed;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, this.ov.width, this.ov.height);
      this.xf(ctx);
      const env = { dark: this.dark(), img: AV.assets.img }, px = 1 / this.scale;
      if (this.live) ink.draw(ctx, this.live, env);
      if (this.lasso && this.lasso.length >= 4) {
        const L = this.lasso;
        ctx.save();
        ctx.beginPath(); ctx.moveTo(L[0], L[1]);
        for (let i = 2; i < L.length; i += 2) ctx.lineTo(L[i], L[i + 1]);
        ctx.closePath();
        ctx.fillStyle = 'rgba(230,59,46,.07)'; ctx.fill();
        ctx.strokeStyle = '#E63B2E'; ctx.lineWidth = 1.5 * px; ctx.setLineDash([6 * px, 4 * px]); ctx.stroke();
        ctx.restore();
      }
      const sel = ed.sel;
      if (sel && sel.s === this) {
        let b = sel.bb;
        const t = this.selXf;
        if (t) {
          ctx.save();
          ctx.translate(t.dx + t.ax, t.dy + t.ay); ctx.scale(t.k, t.k); ctx.translate(-t.ax, -t.ay);
          for (const o of sel.objs) ink.draw(ctx, o, env);
          ctx.restore();
          b = { x: t.ax + (b.x - t.ax) * t.k + t.dx, y: t.ay + (b.y - t.ay) * t.k + t.dy, w: b.w * t.k, h: b.h * t.k };
        }
        ctx.save();
        ctx.strokeStyle = '#E63B2E'; ctx.lineWidth = 1.5 * px; ctx.setLineDash([5 * px, 4 * px]);
        ctx.strokeRect(b.x, b.y, b.w, b.h);
        ctx.setLineDash([]); ctx.fillStyle = '#fff';
        const q = 5 * px;
        for (const [x, y] of [[b.x, b.y], [b.x + b.w, b.y], [b.x + b.w, b.y + b.h], [b.x, b.y + b.h]]) {
          ctx.beginPath(); ctx.arc(x, y, q, 0, 7); ctx.fill(); ctx.stroke();
        }
        ctx.restore();
      }
      if (this.er) {
        ctx.save();
        ctx.beginPath(); ctx.arc(this.er.x, this.er.y, this.er.r, 0, 7);
        ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,.55)'; ctx.lineWidth = px; ctx.stroke();
        ctx.restore();
      }
      const now = performance.now();
      for (const L of ed.lasers) {
        if (L.s !== this) continue;
        const p = L.pts, n = p.length;
        ctx.save();
        ctx.globalAlpha = L.end ? Math.max(0, 1 - (now - L.end) / 900) : 1;
        ctx.shadowColor = L.color; ctx.shadowBlur = 14;
        ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        if (!L.dot && n > 2) {
          ctx.beginPath(); ctx.moveTo(p[0], p[1]);
          for (let i = 2; i < n; i += 2) ctx.lineTo(p[i], p[i + 1]);
          ctx.strokeStyle = L.color; ctx.lineWidth = 5 * px; ctx.stroke();
          ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.6 * px; ctx.stroke();
        }
        ctx.beginPath(); ctx.arc(p[n - 2], p[n - 1], (L.dot ? 7 : 4.5) * px, 0, 7); ctx.fillStyle = L.color; ctx.fill();
        ctx.beginPath(); ctx.arc(p[n - 2], p[n - 1], (L.dot ? 2.6 : 1.6) * px, 0, 7); ctx.fillStyle = '#fff'; ctx.fill();
        ctx.restore();
      }
    }
  }

  /* ---------- editor ---------- */
  class Editor {
    constructor(root, item, doc) {
      this.root = root; this.item = item; this.doc = doc;
      this.board = item.kind === 'whiteboard';
      this.cfg = toolCfg();
      this.tool = DEF[S.lastTool] || S.lastTool === 'hand' ? S.lastTool : 'pen';
      this.undoS = []; this.redoS = [];
      this.sel = null; this.editing = null; this.act = null; this.gest = null;
      this.touches = new Map(); this.lasers = []; this.surfaces = [];
      this.zoom = 1; this.autoFit = true; this.curIdx = 0; this.thFilter = 'all'; this.dimFn = null; this.play = null; this.rec = null;
      this.saveSoon = AV.debounce(() => this.save(), 700);
      this.resizeSoon = AV.debounce(() => { for (const s of this.surfaces) if (s.mounted) s.resize(); }, 140);
      this.build();
    }

    build() {
      const b = this.board, ib = AV.ibtn;
      this.titleEl = h('button', { class: 'ed-title', title: 'Ganti nama', onclick: () => this.rename() }, this.item.name);
      this.undoBtn = ib('undo', 'Urungkan (Ctrl+Z)', () => this.undo());
      this.redoBtn = ib('redo', 'Ulangi (Ctrl+Shift+Z)', () => this.redo());
      this.bmBtn = b ? null : ib('bookmark', 'Penanda halaman', () => this.toggleBookmark());
      this.micBtn = ib('mic', 'Rekam audio', () => this.toggleRecord(), 'mic');
      this.audBtn = ib('play', 'Putar rekaman', () => this.showAudio((this.doc.recs || []).length - 1));
      const top = h('header', { class: 'ed-top' },
        h('div', { class: 'ed-side' }, ib('back', 'Kembali ke pustaka', () => this.close()),
          b ? null : ib('pages', 'Daftar halaman', () => this.toggleThumbs()), this.titleEl),
        h('div', { class: 'ed-side' }, this.undoBtn, this.redoBtn, h('span', { class: 'vsep' }),
          b ? null : ib('plus', 'Tambah halaman', e => this.addPageMenu(e.currentTarget)), this.bmBtn, this.micBtn, this.audBtn,
          ib('share', 'Ekspor', e => this.exportMenu(e.currentTarget)), ib('more', 'Lainnya', e => this.moreMenu(e.currentTarget))));
      this.tb = h('div', { class: 'toolbar' });
      this.thumbsEl = h('aside', { class: 'thumbs', hidden: true });
      this.pagesEl = h('div', { class: 'pages' });
      this.vp = h('div', { class: 'vp' + (b ? ' board' : '') }, this.pagesEl);
      this.info = h('div', { class: 'ed-info' });
      this.audioBar = h('div', { class: 'audiobar', hidden: true });
      this.exitBtn = h('button', { class: 'btn present-exit', onclick: () => this.present(false) }, 'Keluar presentasi');
      this.main = h('div', { class: 'ed-main' }, this.vp, this.tb, this.info, this.audioBar, this.exitBtn);
      this.el = h('div', { class: 'editor' + (S.toolbar === 'bottom' ? ' tb-bottom' : '') }, top, h('div', { class: 'ed-body' }, this.thumbsEl, this.main));
      this.root.append(this.el);

      if (!b) {
        const p0 = this.doc.pages[0];
        this.zoom = this.fitZoom(p0);
        this.io = new IntersectionObserver(es => {
          for (const en of es) { const s = en.target._surface; if (!s) continue; if (en.isIntersecting) s.mount(); else s.unmount(); }
        }, { root: this.vp, rootMargin: '120% 0px' });
      } else {
        this.ro = new ResizeObserver(() => { const s = this.surfaces[0]; if (s) s.resize(); });
        this.ro.observe(this.vp);
      }
      this.setupSurfaces();
      this.renderToolbar();
      this.updUndo(); this.updInfo(); this.updAudioBtn();
      this.bind();
      AV.assets.onload = AV.debounce(() => { this.renderAll(); this.buildThumbs(); }, 60);
    }
    fitZoom(p) { return AV.clamp((this.vp.clientWidth - 48) / p.w, 0.25, 1.6); }
    /* selama pengguna belum zoom manual, halaman selalu mengikuti lebar jendela */
    refit() {
      if (this.board || !this.autoFit) return;
      const z = this.fitZoom(this.doc.pages[this.curIdx] || this.doc.pages[0]);
      if (Math.abs(z - this.zoom) < 1e-3) return;
      if (this.editing) this.commitEdit();
      const vp = this.vp, ratio = vp.scrollTop / Math.max(1, vp.scrollHeight);
      this.zoom = z;
      for (const s of this.surfaces) s.layout();
      vp.scrollTop = ratio * vp.scrollHeight;
      this.resizeSoon(); this.posSelBar(); this.updInfo();
    }

    setupSurfaces() {
      const old = new Map(this.surfaces.map(s => [s.page.id, s]));
      this.surfaces = this.doc.pages.map(p => old.get(p.id) || new Surface(this, p));
      this.pagesEl.replaceChildren(...this.surfaces.map(s => s.el));
      if (this.io) this.io.disconnect();
      for (const s of this.surfaces) {
        s.layout();
        if (this.board) s.mount(); else this.io.observe(s.el);
      }
    }
    surfaceOf(page) { return this.surfaces.find(s => s.page === page); }
    cur() { return this.surfaces[this.board ? 0 : AV.clamp(this.curIdx, 0, this.surfaces.length - 1)]; }
    viewCenter(s) {
      const r = this.vp.getBoundingClientRect();
      const p = s.toWorld({ clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 });
      if (!s.inf) { p.x = AV.clamp(p.x, 40, s.page.w - 40); p.y = AV.clamp(p.y, 40, s.page.h - 40); }
      return p;
    }
    reqOv(s) { if (!s._ro) s._ro = requestAnimationFrame(() => { s._ro = 0; s.drawOverlay(); }); }
    reqRender(s) { if (!s._rr) s._rr = requestAnimationFrame(() => { s._rr = 0; s.render(); }); }
    renderAll() { for (const s of this.surfaces) if (s.mounted) this.reqRender(s); }

    /* ----- toolbar ----- */
    renderToolbar() {
      const tb = this.tb;
      const row = h('div', { class: 'tb-row' });
      for (const [id, ic, label] of TOOLS) {
        row.append(h('button', {
          class: 'tbtn' + (this.tool === id ? ' on' : ''), title: label, 'aria-label': label, data: { tool: id },
          onclick: e => this.pickTool(id, e.currentTarget),
        }, AV.icon(ic, 22)));
      }
      const c = this.cfg[this.tool];
      let opt = null;
      if (c && (c.sizes || c.colors)) {
        opt = h('div', { class: 'tb-row tb-opt' });
        if (c.sizes) c.sizes.forEach((sz, i) => opt.append(h('button', {
          class: 'sz' + (c.si === i ? ' on' : ''), title: 'Ukuran ' + sz, 'aria-label': 'Ukuran ' + (i + 1),
          onclick: e => { if (c.si === i) this.sizePop(e.currentTarget, c, i); else { c.si = i; this.saveCfg(); } },
        }, h('i', { style: { width: 6 + i * 4 + 'px', height: 6 + i * 4 + 'px' } }))));
        if (c.sizes && c.colors) opt.append(h('span', { class: 'vsep' }));
        if (c.colors) c.colors.forEach((col, i) => opt.append(h('button', {
          class: 'sw' + (c.ci === i ? ' on' : ''), style: { '--c': col }, title: 'Warna', 'aria-label': 'Warna ' + (i + 1),
          onclick: e => { if (c.ci === i) this.colorPop(e.currentTarget, v => { c.colors[i] = v; this.saveCfg(); }); else { c.ci = i; this.saveCfg(); } },
        })));
      }
      tb.replaceChildren(row, ...(opt ? [opt] : []));
      this.vp.dataset.tool = this.tool;
    }
    saveCfg() { AV.saveSettings(); this.renderToolbar(); }
    setTool(id) {
      if (this.tool === id) return;
      this.commitEdit();
      this.tool = id; S.lastTool = id; AV.saveSettings();
      if (id !== 'lasso') this.clearSel();
      this.renderToolbar();
    }
    pickTool(id, btn) {
      if (id === 'image') return this.insertImage();
      if (id === 'element') return this.elementPop(btn);
      if (this.tool === id) return this.toolOptions(btn);
      this.setTool(id);
    }
    toolOptions(btn) {
      const t = this.tool, c = this.cfg[t], box = h('div', { class: 'opts' });
      const save = () => AV.saveSettings();
      const row = (label, el) => box.append(h('div', { class: 'opt-row' }, h('span', { class: 'opt-l' }, label), el));
      if (t === 'pen') {
        row('Jenis pena', AV.seg([['fountain', 'Pulpen'], ['ball', 'Bolpoin'], ['brush', 'Kuas']], c.type, v => { c.type = v; save(); }));
        const sl = h('input', { type: 'range', min: 0, max: 1, step: 0.05, value: c.smooth, oninput: () => { c.smooth = +sl.value; save(); } });
        row('Stabilisasi', sl);
        box.append(AV.toggle('Gambar lalu tahan → bentuk rapi', c.snap, v => { c.snap = v; save(); }));
      } else if (t === 'hl') {
        box.append(AV.toggle('Selalu garis lurus', c.straight, v => { c.straight = v; save(); }));
      } else if (t === 'eraser') {
        row('Mode', AV.seg([['precise', 'Presisi'], ['standard', 'Standar'], ['stroke', 'Goresan']], c.mode, v => { c.mode = v; save(); }));
        box.append(AV.toggle('Hanya hapus stabilo', c.hlOnly, v => { c.hlOnly = v; save(); }));
        box.append(h('button', { class: 'btn danger block', onclick: () => { close(); this.clearPage(); } }, 'Kosongkan halaman ini'));
      } else if (t === 'lasso') {
        row('Bentuk seleksi', AV.seg([['free', 'Bebas'], ['rect', 'Kotak']], c.mode, v => { c.mode = v; save(); }));
      } else if (t === 'shape') {
        row('Bentuk', AV.seg(SHAPES, c.kind, v => { c.kind = v; save(); }));
        box.append(AV.toggle('Isi warna', c.fill, v => { c.fill = v; save(); }));
      } else if (t === 'text') {
        row('Huruf', AV.seg([['sans', 'Sans'], ['serif', 'Serif'], ['mono', 'Mono'], ['hand', 'Tulis']], c.font, v => { c.font = v; save(); }));
      } else if (t === 'laser') {
        row('Mode', AV.seg([['trail', 'Jejak'], ['dot', 'Titik']], c.mode, v => { c.mode = v; save(); }));
      } else if (t === 'tape') {
        box.append(h('p', { class: 'muted sm' }, 'Seret untuk menutup teks. Ketuk selotip untuk membuka/menutup — cocok untuk menghafal.'));
      } else if (t === 'sticky') {
        box.append(h('p', { class: 'muted sm' }, 'Ketuk di halaman untuk menempel catatan, lalu ketik isinya.'));
      } else return;
      const close = AV.popover(this.tb, box, { align: 'center', above: S.toolbar === 'bottom' });
    }
    colorPop(anchor, onPick) {
      const g = h('div', { class: 'pal' });
      let close = () => {};
      for (const c of PALETTE) g.append(h('button', { class: 'sw', style: { '--c': c }, title: c, onclick: () => { close(); onPick(c); } }));
      const custom = h('input', { type: 'color', value: '#E63B2E', onchange: () => { close(); onPick(custom.value); } });
      g.append(h('label', { class: 'sw custom', title: 'Warna lain' }, custom));
      close = AV.popover(anchor, g, { align: 'center', above: S.toolbar === 'bottom' });
    }
    sizePop(anchor, c, i) {
      const [min, max, step] = RANGE[this.tool] || [1, 40, 1];
      const out = h('span', { class: 'mono' }, String(c.sizes[i]));
      const sl = h('input', { type: 'range', min, max, step, value: c.sizes[i], oninput: () => { c.sizes[i] = +sl.value; out.textContent = sl.value; AV.saveSettings(); } });
      AV.popover(anchor, h('div', { class: 'opts' }, h('div', { class: 'opt-row' }, h('span', { class: 'opt-l' }, 'Ukuran'), sl, out)), { align: 'center', above: S.toolbar === 'bottom' });
    }
    async elementPop(btn) {
      const mineList = (await AV.db.get('kv', 'elements')) || [];
      const box = h('div', { class: 'elpop' });
      let close = () => {};
      for (const [name, list] of ELEMENTS) {
        box.append(h('div', { class: 'menu-title' }, name),
          h('div', { class: 'el-grid' }, list.map(g => h('button', { class: 'el', onclick: () => { close(); this.insertEmoji(g); } }, g))));
      }
      box.append(h('div', { class: 'menu-title' }, 'Elemenku'));
      if (!mineList.length) box.append(h('p', { class: 'muted sm' }, 'Pilih coretan dengan laso, lalu "Simpan sebagai elemen".'));
      else box.append(h('div', { class: 'el-grid' }, mineList.map(el => {
        const cv = h('canvas', { width: 96, height: 96 });
        const ctx = cv.getContext('2d'), k = Math.min(88 / el.w, 88 / el.h);
        ctx.setTransform(k, 0, 0, k, (96 - el.w * k) / 2, (96 - el.h * k) / 2);
        for (const o of el.objs) ink.draw(ctx, o, { img: AV.assets.img });
        return h('div', { class: 'el mine' },
          h('button', { class: 'el-use', title: 'Sisipkan', onclick: () => { close(); this.insertSaved(el); } }, cv),
          h('button', { class: 'el-del', title: 'Hapus elemen', onclick: async e => { await AV.db.put('kv', mineList.filter(x => x.id !== el.id), 'elements'); mineList.splice(mineList.indexOf(el), 1); e.currentTarget.parentNode.remove(); } }, '×'));
      })));
      close = AV.popover(btn, box, { align: 'center', above: S.toolbar === 'bottom' });
    }

    /* ----- undo / simpan ----- */
    push(entry) { this.undoS.push(entry); if (this.undoS.length > 200) this.undoS.shift(); this.redoS.length = 0; this.updUndo(); }
    apply(page, after) {
      const before = page.objs;
      if (before === after) return;
      page.objs = after;
      this.push({ undo: () => { page.objs = before; this.refresh(page); }, redo: () => { page.objs = after; this.refresh(page); } });
      this.touch(page);
    }
    refresh(page) { this.clearSel(); const s = this.surfaceOf(page); if (s) s.render(); this.touch(page); }
    touch(page) { this.dirty(); this.queueThumb(page); }
    undo() { this.commitEdit(); const e = this.undoS.pop(); if (!e) return; e.undo(); this.redoS.push(e); this.updUndo(); }
    redo() { this.commitEdit(); const e = this.redoS.pop(); if (!e) return; e.redo(); this.undoS.push(e); this.updUndo(); }
    updUndo() { this.undoBtn.disabled = !this.undoS.length; this.redoBtn.disabled = !this.redoS.length; }
    dirty() { this._dirty = true; this.saveSoon(); }
    async save() {
      if (!this._dirty) return;
      this._dirty = false;
      const it = this.item;
      it.modified = Date.now();
      it.pages = this.doc.pages.length;
      it.text = this.doc.pages.map(ink.textOf).filter(Boolean).join('\n').slice(0, 20000);
      try { await AV.db.put('content', this.doc); await AV.store.save(it); }
      catch (err) { this._dirty = true; AV.toast('Gagal menyimpan: ' + (err && err.message || err)); }
    }

    /* ----- masukan ----- */
    bind() {
      const vp = this.vp;
      vp.addEventListener('pointerdown', e => this.onDown(e));
      vp.addEventListener('pointermove', e => this.onMove(e));
      const end = e => this.onUp(e);
      vp.addEventListener('pointerup', end);
      vp.addEventListener('pointercancel', end);
      vp.addEventListener('wheel', e => this.onWheel(e), { passive: false });
      vp.addEventListener('scroll', () => { if (!this._sc) this._sc = requestAnimationFrame(() => { this._sc = 0; this.updInfo(); this.posSelBar(); }); }, { passive: true });
      vp.addEventListener('contextmenu', e => e.preventDefault());
      vp.addEventListener('dragover', e => e.preventDefault());
      vp.addEventListener('drop', e => { e.preventDefault(); for (const f of e.dataTransfer.files) if (f.type.startsWith('image/')) this.addImageBlob(f); });
      this._key = e => this.key(e);
      this._keyup = e => { if (e.key === ' ') { this.space = false; vp.classList.remove('grab'); } };
      this._paste = e => this.onPaste(e);
      this._vis = () => { if (document.hidden) this.saveSoon.flush(); };
      this._fs = () => { if (!document.fullscreenElement && this.presenting) this.present(false); };
      this._rs = () => { if (!this.board) { this.refit(); this.resizeSoon(); } this.posSelBar(); };
      document.addEventListener('keydown', this._key);
      document.addEventListener('keyup', this._keyup);
      document.addEventListener('paste', this._paste);
      document.addEventListener('visibilitychange', this._vis);
      document.addEventListener('fullscreenchange', this._fs);
      window.addEventListener('pagehide', this._vis);
      window.addEventListener('resize', this._rs);
    }
    fingerDraws() { return S.finger === 'on' || (S.finger === 'auto' && !S.penSeen); }
    surfaceFrom(e) { const el = e.target.closest && e.target.closest('.page'); return el ? el._surface : null; }
    onDown(e) {
      if (e.target.closest('textarea')) return;
      const wasEditing = !!this.editing;
      if (wasEditing) this.commitEdit();
      const pen = e.pointerType === 'pen';
      if (pen && !S.penSeen) { S.penSeen = true; AV.saveSettings(); }
      const touch = e.pointerType === 'touch', vp = this.vp;
      // ujung penghapus (button 5) atau tombol samping stylus (S Pen, Surface Pen) → menghapus
      const penErase = pen && (e.button === 5 || e.button === 2 || (e.buttons & 34) !== 0);
      this.stopInertia();
      if (pen) {
        this.lastPen = e.timeStamp;
        // telapak yang mendarat lebih dulu tidak boleh menggeser halaman saat pena mulai menulis
        if (this.gest) { this.gest = null; this.touches.clear(); vp.classList.remove('grabbing'); }
      }
      if (touch) {
        // penolakan telapak tangan: abaikan sentuhan saat pena sedang/baru saja menulis, atau bidang sentuh lebar
        if (!this.fingerDraws() && ((this.act && this.actPen) || e.timeStamp - (this.lastPen || -1e9) < 450 || Math.max(e.width || 0, e.height || 0) > 70)) return;
        this.touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (this.touches.size >= 2) {
          if (this.act) { const a = this.act; this.act = null; if (a.cancel) a.cancel(); }
          this.gest = this.pinchStart();
          return;
        }
        if (!this.fingerDraws() || this.tool === 'hand') { this.capture(e); this.gest = this.panStart(e, true); return; }
      } else if (e.button === 1 || (e.button === 0 && (this.space || this.tool === 'hand'))) {
        e.preventDefault(); this.capture(e); this.gest = this.panStart(e, false); return;
      }
      if ((e.button !== 0 && !penErase) || this.act) return;
      const s = this.surfaceFrom(e);
      if (!s) { this.clearSel(); return; }
      e.preventDefault();
      if (wasEditing) return;
      if (!s.mounted) s.mount();
      this.capture(e);
      if (this.tool !== 'lasso' || penErase) this.clearSel();
      this.actId = e.pointerId; this.actS = s; this.actPen = pen;
      this.act = penErase ? this.eraserAct(s, e) : this.begin(s, e);
    }
    capture(e) { try { this.vp.setPointerCapture(e.pointerId); } catch (err) { /* abaikan */ } }
    onMove(e) {
      const t = this.touches.get(e.pointerId);
      if (t) { t.x = e.clientX; t.y = e.clientY; }
      if (e.pointerType === 'pen') this.lastPen = e.timeStamp;
      if (this.act && e.pointerId === this.actId) { this.act.move(e); return; }
      if (this.gest && (t || e.pointerType !== 'touch')) this.gest.move(e);
    }
    onUp(e) {
      const known = this.touches.delete(e.pointerId);
      if (e.pointerType === 'pen') this.lastPen = e.timeStamp;
      if (this.gest && (known || e.pointerType !== 'touch') && !(this.act && e.pointerId === this.actId)) { if (this.gest.up(e)) this.gest = null; return; }
      if (this.act && e.pointerId === this.actId) {
        const a = this.act; this.act = null;
        if (e.type === 'pointercancel' && a.cancel) a.cancel(); else a.up(e);
      }
    }
    onWheel(e) {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        this.zoomAt(e.clientX, e.clientY, this.getZoom() * Math.exp(-AV.clamp(e.deltaY, -40, 40) * 0.008));
      } else if (this.board) { e.preventDefault(); this.panBy(-e.deltaX, -e.deltaY); }
    }
    getZoom() { return this.board ? this.surfaces[0].page.cam.z : this.zoom; }
    panBy(dx, dy) {
      if (this.board) {
        const s = this.surfaces[0], c = s.page.cam;
        c.x -= dx / c.z; c.y -= dy / c.z;
        s.layout(); this.reqRender(s); this.reqOv(s); this.posSelBar(); this.saveCam();
      } else { this.vp.scrollLeft -= dx; this.vp.scrollTop -= dy; }
    }
    saveCam() { this._dirty = true; this.saveSoon(); }
    panStart(e, inertia) {
      let lx = e.clientX, ly = e.clientY, vx = 0, vy = 0, lt = e.timeStamp;
      const id = e.pointerId;
      this.vp.classList.add('grabbing');
      return {
        move: ev => {
          if (ev.pointerId !== id) return;
          const dx = ev.clientX - lx, dy = ev.clientY - ly, dt = Math.max(1, ev.timeStamp - lt);
          this.panBy(dx, dy);
          vx = vx * 0.6 + (dx / dt) * 0.4; vy = vy * 0.6 + (dy / dt) * 0.4;
          lx = ev.clientX; ly = ev.clientY; lt = ev.timeStamp;
        },
        up: ev => {
          if (ev.pointerId !== id) return false;
          this.vp.classList.remove('grabbing');
          if (inertia && ev.timeStamp - lt < 80 && Math.hypot(vx, vy) > 0.25) this.inertia(vx, vy);
          return true;
        },
      };
    }
    inertia(vx, vy) {
      let last = performance.now();
      const tick = now => {
        const dt = Math.min(40, now - last); last = now;
        this.panBy(vx * dt, vy * dt);
        const f = Math.pow(0.95, dt / 16);
        vx *= f; vy *= f;
        this._in = Math.hypot(vx, vy) > 0.02 ? requestAnimationFrame(tick) : 0;
      };
      this._in = requestAnimationFrame(tick);
    }
    stopInertia() { if (this._in) { cancelAnimationFrame(this._in); this._in = 0; } }
    pinchStart() {
      const two = () => [...this.touches.values()];
      let [a, b] = two();
      const d0 = Math.hypot(a.x - b.x, a.y - b.y) || 1, z0 = this.getZoom();
      let mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      return {
        move: () => {
          [a, b] = two();
          if (!b) return;
          const nx = (a.x + b.x) / 2, ny = (a.y + b.y) / 2;
          this.panBy(nx - mx, ny - my);
          mx = nx; my = ny;
          this.zoomAt(nx, ny, (z0 * Math.hypot(a.x - b.x, a.y - b.y)) / d0);
        },
        up: () => this.touches.size < 2,
      };
    }
    zoomAt(cx, cy, z) {
      if (this.board) {
        z = AV.clamp(z, 0.1, 8);
        const s = this.surfaces[0], c = s.page.cam, r = s.el.getBoundingClientRect();
        const wx = (cx - r.left) / c.z + c.x, wy = (cy - r.top) / c.z + c.y;
        if (this.editing) this.commitEdit();
        c.z = z; c.x = wx - (cx - r.left) / z; c.y = wy - (cy - r.top) / z;
        s.layout(); this.reqRender(s); this.reqOv(s); this.posSelBar(); this.updInfo(); this.saveCam();
        return;
      }
      z = AV.clamp(z, 0.25, 4);
      if (Math.abs(z - this.zoom) < 1e-4) return;
      this.autoFit = false;
      if (this.editing) this.commitEdit();
      const hit = document.elementFromPoint(cx, cy);
      const s = (hit && hit.closest('.page') && hit.closest('.page')._surface) || this.cur();
      const r = s.el.getBoundingClientRect(), wx = (cx - r.left) / this.zoom, wy = (cy - r.top) / this.zoom;
      this.zoom = z;
      for (const q of this.surfaces) q.layout();
      const n = s.el.getBoundingClientRect();
      this.vp.scrollLeft += n.left + wx * z - cx;
      this.vp.scrollTop += n.top + wy * z - cy;
      this.resizeSoon(); this.posSelBar(); this.updInfo();
    }
    key(e) {
      if (e.target.closest && e.target.closest('input,textarea,select,[contenteditable]')) return;
      if (document.querySelector('.modal-back')) return;
      const mod = e.ctrlKey || e.metaKey, k = e.key.toLowerCase();
      if (mod && k === 'z') { e.preventDefault(); if (e.shiftKey) this.redo(); else this.undo(); }
      else if (mod && k === 'y') { e.preventDefault(); this.redo(); }
      else if (mod && k === 'c' && this.sel) this.copySel();
      else if (mod && k === 'x' && this.sel) this.cutSel();
      else if (mod && k === 'd' && this.sel) { e.preventDefault(); this.dupSel(); }
      else if ((k === 'delete' || k === 'backspace') && this.sel) { e.preventDefault(); this.delSel(); }
      else if (k === 'escape') { if (this.presenting) this.present(false); else this.clearSel(); }
      else if (k === ' ') { e.preventDefault(); this.space = true; this.vp.classList.add('grab'); }
      else if (this.presenting && !this.board && ['arrowdown', 'arrowright', 'pagedown'].includes(k)) { e.preventDefault(); this.goPage(this.curIdx + 1); }
      else if (this.presenting && !this.board && ['arrowup', 'arrowleft', 'pageup'].includes(k)) { e.preventDefault(); this.goPage(this.curIdx - 1); }
      else if (!mod && !e.altKey) {
        const map = { p: 'pen', h: 'hl', e: 'eraser', l: 'lasso', s: 'shape', t: 'text', n: 'sticky', k: 'laser' };
        if (map[k]) this.setTool(map[k]);
      }
    }
    onPaste(e) {
      if (e.target.closest && e.target.closest('input,textarea,[contenteditable]')) return;
      if (document.querySelector('.modal-back')) return;
      const items = (e.clipboardData && e.clipboardData.items) || [];
      for (const it of items) if (it.type.startsWith('image/')) { const f = it.getAsFile(); if (f) { e.preventDefault(); this.addImageBlob(f); return; } }
      if (AV.clip && AV.clip.length) { e.preventDefault(); this.paste(); }
    }

    /* ----- alat ----- */
    begin(s, e) {
      switch (this.tool) {
        case 'pen': case 'hl': return this.penAct(s, e);
        case 'eraser': return this.eraserAct(s, e);
        case 'lasso': return this.lassoAct(s, e);
        case 'shape': return this.shapeAct(s, e);
        case 'tape': return this.tapeAct(s, e);
        case 'laser': return this.laserAct(s, e);
        case 'text': case 'sticky': return this.tapAct(s, e);
      }
      return { move() {}, up() {} };
    }
    addObj(s, o) {
      const page = s.page;
      this.apply(page, [...page.objs, o]);
      if (s.mounted) {
        if (this.dimFn && this.dimFn(o)) s.render();
        else { const ctx = s.cv.getContext('2d'); s.xf(ctx); ink.draw(ctx, o, { dark: s.dark(), img: AV.assets.img }); }
      }
      s.drawOverlay();
    }
    penAct(s, e) {
      const isHl = this.tool === 'hl', c = this.cfg[this.tool], real = e.pointerType === 'pen';
      const p0 = s.toWorld(e);
      let pr = real && e.pressure > 0 ? e.pressure : 0.3;
      const st = { id: AV.uid(), t: 's', tool: isHl ? 'hl' : 'pen', color: c.colors[c.ci], size: c.sizes[c.si], pts: [r2(p0.x), r2(p0.y), r2(pr)], ts: Date.now() };
      if (!isHl) st.pen = c.type;
      let sx = p0.x, sy = p0.y, lx = p0.x, ly = p0.y, lt = e.timeStamp, snapped = null, hold = 0, hx = e.clientX, hy = e.clientY;
      const a = isHl ? 1 : 1 - (c.smooth || 0) * 0.65, canSnap = isHl || c.snap;
      const arm = () => {
        clearTimeout(hold);
        if (canSnap) hold = setTimeout(() => {
          const sh = ink.recognize(st, isHl);
          if (!sh) return;
          snapped = isHl ? { ...st, pts: [sh.x1, sh.y1, 0.5, sh.x2, sh.y2, 0.5] } : sh;
          s.live = snapped; this.reqOv(s);
        }, 550);
      };
      const add = ev => {
        const w = s.toWorld(ev);
        sx += (w.x - sx) * a; sy += (w.y - sy) * a;
        const d = Math.hypot(sx - lx, sy - ly);
        if (d * s.scale < 0.7) return;
        if (real && ev.pressure > 0) pr = ev.pressure;
        else { const v = (d * s.scale) / Math.max(1, ev.timeStamp - lt); pr += (AV.clamp(1.05 - v * 0.32, 0.22, 1) - pr) * 0.3; }
        st.pts.push(r2(sx), r2(sy), r2(pr));
        lx = sx; ly = sy; lt = ev.timeStamp;
      };
      s.live = st; this.reqOv(s);
      return {
        move: ev => {
          if (snapped) return;
          const list = ev.getCoalescedEvents ? ev.getCoalescedEvents() : null;
          if (list && list.length) for (const q of list) add(q); else add(ev);
          if (Math.hypot(ev.clientX - hx, ev.clientY - hy) > 3) { hx = ev.clientX; hy = ev.clientY; arm(); }
          this.reqOv(s);
        },
        up: ev => {
          clearTimeout(hold);
          let o = snapped;
          if (!o) {
            const w = s.toWorld(ev);
            if (Math.hypot(w.x - lx, w.y - ly) * s.scale > 0.5) st.pts.push(r2(w.x), r2(w.y), r2(real ? pr : pr * 0.6));
            o = st;
            const n = st.pts.length;
            if (isHl && c.straight && n > 3) o = { ...st, pts: [st.pts[0], st.pts[1], 0.5, st.pts[n - 3], st.pts[n - 2], 0.5] };
          }
          s.live = null;
          this.addObj(s, o);
        },
        cancel: () => { clearTimeout(hold); s.live = null; this.reqOv(s); },
      };
    }
    eraserAct(s, e) {
      const c = this.cfg.eraser, page = s.page, before = page.objs, partial = c.mode !== 'stroke';
      const r = (c.sizes[c.si] * (c.mode === 'precise' ? 0.4 : 1)) / 2 / s.scale;
      let last = s.toWorld(e);
      const ok = o => (c.hlOnly ? o.t === 's' && o.tool === 'hl' : o.t === 's' || o.t === 'sh' || o.t === 'tp' || (!partial && o.t === 'el'));
      const run = (a, b) => {
        let ch = false;
        const out = [], n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / Math.max(r, 0.5)));
        for (const o of page.objs) {
          if (!ok(o)) { out.push(o); continue; }
          if (o.t === 's' && partial) {
            const parts = ink.erasePartial(o, a.x, a.y, b.x, b.y, r);
            if (parts) { ch = true; for (const q of parts) out.push(q); } else out.push(o);
            continue;
          }
          let hit = false;
          for (let i = 0; i <= n && !hit; i++) { const t = i / n; hit = ink.hit(o, a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, r); }
          if (hit) ch = true; else out.push(o);
        }
        if (ch) { page.objs = out; this.reqRender(s); }
      };
      run(last, last);
      s.er = { x: last.x, y: last.y, r }; this.reqOv(s);
      return {
        move: ev => { const p = s.toWorld(ev); run(last, p); last = p; s.er = { x: p.x, y: p.y, r }; this.reqOv(s); },
        up: () => {
          s.er = null; this.reqOv(s);
          const after = page.objs;
          if (after !== before) { page.objs = before; this.apply(page, after); s.render(); }
        },
        cancel: () => { page.objs = before; s.er = null; s.render(); s.drawOverlay(); },
      };
    }
    handleAt(s, p) {
      const b = this.sel.bb, r = 14 / s.scale;
      const cs = [[b.x, b.y, b.x + b.w, b.y + b.h], [b.x + b.w, b.y, b.x, b.y + b.h], [b.x + b.w, b.y + b.h, b.x, b.y], [b.x, b.y + b.h, b.x + b.w, b.y]];
      for (const [x, y, ax, ay] of cs) if (Math.hypot(p.x - x, p.y - y) <= r) return { ax, ay };
      return null;
    }
    lassoAct(s, e) {
      const p0 = s.toWorld(e), sel = this.sel;
      if (sel && sel.s === s) {
        const hd = this.handleAt(s, p0);
        if (hd) return this.xfAct(s, e, hd);
        const b = sel.bb;
        if (p0.x >= b.x && p0.x <= b.x + b.w && p0.y >= b.y && p0.y <= b.y + b.h) return this.xfAct(s, e, null);
      }
      this.clearSel();
      const rect = this.cfg.lasso.mode === 'rect', L = [p0.x, p0.y], cx = e.clientX, cy = e.clientY;
      let moved = false;
      return {
        move: ev => {
          const p = s.toWorld(ev);
          if (Math.hypot(ev.clientX - cx, ev.clientY - cy) > 4) moved = true;
          if (rect) s.lasso = [p0.x, p0.y, p.x, p0.y, p.x, p.y, p0.x, p.y]; else { L.push(p.x, p.y); s.lasso = L; }
          this.reqOv(s);
        },
        up: () => {
          const poly = s.lasso, ids = new Set(), objs = s.page.objs;
          s.lasso = null;
          if (!moved || !poly) { for (let i = objs.length - 1; i >= 0; i--) if (ink.hit(objs[i], p0.x, p0.y, 6 / s.scale)) { ids.add(objs[i].id); break; } }
          else for (const o of objs) if (ink.inPoly(o, poly)) ids.add(o.id);
          s.drawOverlay();
          this.setSel(s, ids);
        },
        cancel: () => { s.lasso = null; s.drawOverlay(); },
      };
    }
    xfAct(s, e, hd) {
      const sel = this.sel, p0 = s.toWorld(e);
      this.hideSelBar();
      s.skip = sel.ids; s.render();
      const t = (s.selXf = { dx: 0, dy: 0, ax: hd ? hd.ax : 0, ay: hd ? hd.ay : 0, k: 1 });
      const d0 = hd ? Math.hypot(p0.x - hd.ax, p0.y - hd.ay) || 1 : 1;
      this.reqOv(s);
      const done = () => { s.skip = null; s.selXf = null; };
      return {
        move: ev => {
          const p = s.toWorld(ev);
          if (hd) t.k = AV.clamp(Math.hypot(p.x - hd.ax, p.y - hd.ay) / d0, 0.05, 20); else { t.dx = p.x - p0.x; t.dy = p.y - p0.y; }
          this.reqOv(s);
        },
        up: () => {
          done();
          const ids = sel.ids;
          if (t.k !== 1 || t.dx || t.dy) this.apply(s.page, s.page.objs.map(o => (ids.has(o.id) ? (hd ? ink.scale(o, t.ax, t.ay, t.k) : ink.translate(o, t.dx, t.dy)) : o)));
          s.render();
          this.setSel(s, ids);
        },
        cancel: () => { done(); s.render(); this.setSel(s, sel.ids); },
      };
    }
    shapeAct(s, e) {
      const c = this.cfg.shape, p0 = s.toWorld(e);
      const mk = (p, shift) => {
        let x2 = p.x, y2 = p.y;
        if (shift) {
          if (c.kind === 'line' || c.kind === 'arrow') {
            const a = Math.round(Math.atan2(y2 - p0.y, x2 - p0.x) / (Math.PI / 12)) * (Math.PI / 12), l = Math.hypot(x2 - p0.x, y2 - p0.y);
            x2 = p0.x + Math.cos(a) * l; y2 = p0.y + Math.sin(a) * l;
          } else { const m = Math.max(Math.abs(x2 - p0.x), Math.abs(y2 - p0.y)); x2 = p0.x + Math.sign(x2 - p0.x || 1) * m; y2 = p0.y + Math.sign(y2 - p0.y || 1) * m; }
        }
        return { id: AV.uid(), t: 'sh', kind: c.kind, x1: r2(p0.x), y1: r2(p0.y), x2: r2(x2), y2: r2(y2), color: c.colors[c.ci], size: c.sizes[c.si], fill: !!c.fill, ts: Date.now() };
      };
      return {
        move: ev => { s.live = mk(s.toWorld(ev), ev.shiftKey); this.reqOv(s); },
        up: () => {
          const o = s.live; s.live = null;
          if (o && Math.hypot(o.x2 - o.x1, o.y2 - o.y1) * s.scale > 6) this.addObj(s, o); else s.drawOverlay();
        },
        cancel: () => { s.live = null; s.drawOverlay(); },
      };
    }
    tapeAct(s, e) {
      const c = this.cfg.tape, p0 = s.toWorld(e), cx = e.clientX, cy = e.clientY;
      let moved = false;
      return {
        move: ev => {
          if (Math.hypot(ev.clientX - cx, ev.clientY - cy) > 5) moved = true;
          if (!moved) return;
          const p = s.toWorld(ev);
          let x2 = p.x, y2 = p.y;
          const dx = Math.abs(x2 - p0.x), dy = Math.abs(y2 - p0.y);
          if (dy < dx * 0.09) y2 = p0.y; else if (dx < dy * 0.09) x2 = p0.x;
          s.live = { id: AV.uid(), t: 'tp', x1: r2(p0.x), y1: r2(p0.y), x2: r2(x2), y2: r2(y2), color: c.colors[c.ci], size: c.sizes[c.si], open: false, ts: Date.now() };
          this.reqOv(s);
        },
        up: () => {
          const o = s.live; s.live = null;
          if (moved && o && Math.hypot(o.x2 - o.x1, o.y2 - o.y1) * s.scale > 8) return this.addObj(s, o);
          s.drawOverlay();
          const objs = s.page.objs;
          for (let i = objs.length - 1; i >= 0; i--) {
            const q = objs[i];
            if (q.t === 'tp' && ink.hit(q, p0.x, p0.y, 4 / s.scale)) { this.apply(s.page, objs.map(x => (x === q ? { ...q, open: !q.open } : x))); s.render(); return; }
          }
        },
        cancel: () => { s.live = null; s.drawOverlay(); },
      };
    }
    laserAct(s, e) {
      const c = this.cfg.laser, p = s.toWorld(e);
      const L = { s, pts: [p.x, p.y], end: 0, color: c.colors[c.ci], dot: c.mode === 'dot' };
      this.lasers.push(L);
      this.laserLoop();
      const fin = () => { L.end = performance.now(); };
      return { move: ev => { const q = s.toWorld(ev); if (L.dot) L.pts = [q.x, q.y]; else L.pts.push(q.x, q.y); }, up: fin, cancel: fin };
    }
    laserLoop() {
      if (this._ll) return;
      const tick = () => {
        const now = performance.now();
        this.lasers = this.lasers.filter(L => !L.end || now - L.end < 900);
        const live = new Set(this.lasers.map(L => L.s));
        for (const s of this.surfaces) if (s.mounted && (live.has(s) || s._hadLaser)) { s._hadLaser = live.has(s); s.drawOverlay(); }
        this._ll = this.lasers.length ? requestAnimationFrame(tick) : 0;
      };
      this._ll = requestAnimationFrame(tick);
    }
    tapAct(s, e) {
      const p0 = s.toWorld(e), cx = e.clientX, cy = e.clientY, sticky = this.tool === 'sticky';
      return {
        move() {},
        up: ev => {
          if (Math.hypot(ev.clientX - cx, ev.clientY - cy) > 12) return;
          const objs = s.page.objs;
          for (let i = objs.length - 1; i >= 0; i--) {
            const q = objs[i];
            if ((q.t === 'tx' || q.t === 'st') && ink.hit(q, p0.x, p0.y, 2)) return this.editText(s, q, false);
          }
          if (sticky) {
            const c = this.cfg.sticky;
            const o = { id: AV.uid(), t: 'st', x: r2(p0.x - 90), y: r2(p0.y - 90), w: 180, h: 180, color: c.colors[c.ci], text: '', fs: 15, ts: Date.now() };
            this.apply(s.page, [...objs, o]); s.render();
            this.editText(s, o, false);
          } else {
            const c = this.cfg.text, fs = c.sizes[c.si];
            const mw = s.inf ? 420 : Math.max(120, Math.min(460, s.page.w - p0.x - 24));
            this.editText(s, { id: AV.uid(), t: 'tx', x: r2(p0.x), y: r2(p0.y - (fs * ink.LH) / 2), w: mw, mw, text: '', fs, color: c.colors[c.ci], font: c.font, ts: Date.now() }, true);
          }
        },
      };
    }
    editText(s, o, isNew) {
      this.commitEdit();
      if (!s.mounted) s.mount();
      const st = o.t === 'st', sc = s.scale, fs = (o.fs || 15) * sc, w = st ? o.w : o.mw || o.w;
      const ta = h('textarea', { class: 'txed' + (st ? ' st' : ''), spellcheck: false, value: o.text || '' });
      Object.assign(ta.style, {
        left: (o.x - s.ox) * sc + 'px', top: (o.y - s.oy) * sc + 'px', width: w * sc + 'px', fontSize: fs + 'px',
        lineHeight: String(ink.LH), fontFamily: ink.FAMS[o.font] || ink.FAMS.sans, fontWeight: o.bold ? '600' : '400', color: st ? '#26221a' : o.color,
      });
      if (st) { ta.style.height = o.h * sc + 'px'; ta.style.background = o.color; ta.style.padding = (12 * fs) / 15 + 'px'; }
      s.el.append(ta);
      const grow = () => { if (st) return; ta.style.height = 'auto'; ta.style.height = ta.scrollHeight + 2 + 'px'; };
      ta.addEventListener('input', grow);
      ta.addEventListener('blur', () => setTimeout(() => { if (this.editing && this.editing.ta === ta) this.commitEdit(); }, 0));
      ta.addEventListener('keydown', ev => { ev.stopPropagation(); if (ev.key === 'Escape') ta.blur(); });
      this.editing = { s, o, ta, isNew };
      if (!isNew) { s.skip = new Set([o.id]); s.render(); }
      grow();
      ta.focus();
      ta.setSelectionRange(ta.value.length, ta.value.length);
    }
    commitEdit() {
      const ed = this.editing;
      if (!ed) return;
      this.editing = null;
      const { s, o, ta, isNew } = ed, page = s.page, text = ta.value.replace(/\s+$/, '');
      ta.remove();
      s.skip = null;
      const fit = q => (q.t === 'tx' ? ink.fitText({ ...q, w: q.mw || q.w }) : q);
      if (isNew) { if (text) this.apply(page, [...page.objs, fit({ ...o, text })]); }
      else if (text !== (o.text || '')) {
        if (!text && o.t === 'tx') this.apply(page, page.objs.filter(q => q.id !== o.id));
        else this.apply(page, page.objs.map(q => (q.id === o.id ? fit({ ...o, text }) : q)));
      }
      s.render();
    }

    /* ----- seleksi ----- */
    setSel(s, ids) {
      const objs = ids && ids.size ? s.page.objs.filter(o => ids.has(o.id)) : [];
      if (!objs.length) return this.clearSel();
      const prev = this.sel;
      this.sel = { s, ids: new Set(objs.map(o => o.id)), objs, bb: ink.union(objs, 6 / s.scale) };
      if (prev && prev.s !== s) prev.s.drawOverlay();
      s.drawOverlay();
      this.showSelBar();
    }
    clearSel() {
      const p = this.sel;
      this.sel = null;
      this.hideSelBar();
      if (p) { p.s.selXf = null; p.s.skip = null; p.s.drawOverlay(); }
    }
    hideSelBar() { if (this.selBar) { this.selBar.remove(); this.selBar = null; } }
    showSelBar() {
      this.hideSelBar();
      const sel = this.sel, one = sel.objs.length === 1 ? sel.objs[0] : null;
      const b = (label, on, cls) => h('button', { class: 'selb' + (cls ? ' ' + cls : ''), onclick: on }, label);
      this.selBar = h('div', { class: 'selbar' },
        b('Warna', e => this.colorPop(e.currentTarget, c => this.mapSel(o => ink.recolor(o, c)))),
        one && (one.t === 'tx' || one.t === 'st') ? b('Edit', () => { const s = sel.s; this.clearSel(); this.editText(s, one, false); }) : null,
        b('Duplikat', () => this.dupSel()), b('Salin', () => this.copySel()), b('Potong', () => this.cutSel()),
        b('Hapus', () => this.delSel(), 'danger'),
        h('button', {
          class: 'selb', 'aria-label': 'Lainnya', onclick: e => AV.menu(e.currentTarget, [
            { label: 'Bawa ke depan', on: () => this.orderSel(true) }, { label: 'Kirim ke belakang', on: () => this.orderSel(false) },
            '-', { icon: 'smile', label: 'Simpan sebagai elemen', on: () => this.saveElement() },
          ], { align: 'right' }),
        }, AV.icon('more', 18)));
      this.main.append(this.selBar);
      this.posSelBar();
    }
    posSelBar() {
      const sel = this.sel, bar = this.selBar;
      if (!sel || !bar) return;
      const s = sel.s, r = s.el.getBoundingClientRect(), m = this.main.getBoundingClientRect(), b = sel.bb;
      const x = r.left + (b.x + b.w / 2 - s.ox) * s.scale - m.left;
      let y = r.top + (b.y - s.oy) * s.scale - m.top - 50;
      if (y < 8) y = r.top + (b.y + b.h - s.oy) * s.scale - m.top + 14;
      const half = bar.offsetWidth / 2 + 8;
      bar.style.left = AV.clamp(x, half, Math.max(half, m.width - half)) + 'px';
      bar.style.top = AV.clamp(y, 8, m.height - 52) + 'px';
    }
    mapSel(fn) {
      const { s, ids } = this.sel;
      this.apply(s.page, s.page.objs.map(o => (ids.has(o.id) ? fn(o) : o)));
      s.render(); this.setSel(s, ids);
    }
    dupSel() {
      const { s, objs } = this.sel, d = 18 / s.scale;
      const copies = objs.map(o => ink.translate(ink.clone(o), d, d));
      this.apply(s.page, [...s.page.objs, ...copies]);
      s.render(); this.setSel(s, new Set(copies.map(o => o.id)));
    }
    copySel() { AV.clip = this.sel.objs.slice(); AV.toast('Disalin — tempel dengan Ctrl+V atau menu ⋯'); }
    cutSel() { AV.clip = this.sel.objs.slice(); this.delSel(); }
    delSel() {
      const { s, ids } = this.sel;
      this.clearSel();
      this.apply(s.page, s.page.objs.filter(o => !ids.has(o.id)));
      s.render();
    }
    orderSel(front) {
      const { s, ids } = this.sel, a = s.page.objs.filter(o => ids.has(o.id)), rest = s.page.objs.filter(o => !ids.has(o.id));
      this.apply(s.page, front ? [...rest, ...a] : [...a, ...rest]);
      s.render(); this.setSel(s, ids);
    }
    async saveElement() {
      const { objs } = this.sel, b = ink.union(objs);
      const list = (await AV.db.get('kv', 'elements')) || [];
      list.push({ id: AV.uid(), w: Math.max(1, b.w), h: Math.max(1, b.h), objs: objs.map(o => ink.translate(o, -b.x, -b.y)) });
      await AV.db.put('kv', list, 'elements');
      AV.toast('Tersimpan di Elemen → Elemenku');
    }
    insert(s, objs) {
      this.apply(s.page, [...s.page.objs, ...objs]);
      s.render();
      this.setTool('lasso');
      this.setSel(s, new Set(objs.map(o => o.id)));
    }
    placed(s, objs) {
      const b = ink.union(objs), c = this.viewCenter(s), now = Date.now();
      return objs.map(o => ({ ...ink.translate(o, c.x - b.x - b.w / 2, c.y - b.y - b.h / 2), id: AV.uid(), ts: now }));
    }
    paste() {
      if (!AV.clip || !AV.clip.length) return AV.toast('Belum ada yang disalin');
      const s = this.cur();
      this.insert(s, this.placed(s, AV.clip));
    }
    insertEmoji(g) { const s = this.cur(); this.insert(s, this.placed(s, [{ t: 'el', glyph: g, x: 0, y: 0, s: 64 }])); }
    insertSaved(el) { const s = this.cur(); this.insert(s, this.placed(s, el.objs)); }
    async insertImage() { for (const f of await AV.pickFile('image/*', true)) await this.addImageBlob(f); }
    async addImageBlob(blob) {
      const asset = await AV.assets.put(blob);
      if (!(await AV.assets.ready(asset))) return AV.toast('Gambar tidak bisa dibaca');
      const im = AV.assets.img(asset), s = this.cur();
      const mw = s.inf ? 480 : s.page.w * 0.6, mh = s.inf ? 480 : s.page.h * 0.6;
      const k = Math.min(1, mw / im.naturalWidth, mh / im.naturalHeight);
      this.insert(s, this.placed(s, [{ t: 'im', asset, x: 0, y: 0, w: Math.round(im.naturalWidth * k), h: Math.round(im.naturalHeight * k) }]));
    }

    /* ----- halaman ----- */
    updInfo() {
      if (this.board) { this.info.textContent = Math.round(this.getZoom() * 100) + '%'; return; }
      const r = this.vp.getBoundingClientRect(), mid = r.top + r.height * 0.4;
      let idx = 0;
      for (let i = 0; i < this.surfaces.length; i++) { if (this.surfaces[i].el.getBoundingClientRect().top <= mid) idx = i; else break; }
      if (idx !== this.curIdx) {
        this.curIdx = idx;
        for (const c of this.thumbsEl.querySelectorAll('.th')) c.classList.toggle('on', +c.dataset.i === idx);
      }
      this.info.textContent = idx + 1 + ' / ' + this.surfaces.length + ' · ' + Math.round(this.zoom * 100) + '%';
      const p = this.doc.pages[idx];
      if (this.bmBtn && p && this.bmBtn._bm !== !!p.bm) { this.bmBtn._bm = !!p.bm; this.bmBtn.replaceChildren(AV.icon(p.bm ? 'bookmarkFill' : 'bookmark')); this.bmBtn.classList.toggle('accent', !!p.bm); }
    }
    goPage(i) {
      i = AV.clamp(i, 0, this.surfaces.length - 1);
      this.vp.scrollTop = this.surfaces[i].el.offsetTop - (this.presenting ? 12 : 64);
      this.updInfo();
    }
    setPages(after) {
      const d = this.doc, before = d.pages;
      d.pages = after;
      this.push({ undo: () => { d.pages = before; this.pagesChanged(); }, redo: () => { d.pages = after; this.pagesChanged(); } });
      this.pagesChanged();
    }
    pagesChanged() { this.clearSel(); this.setupSurfaces(); this.buildThumbs(); this.updInfo(); this.dirty(); }
    newPage(tpl) {
      const like = this.doc.pages[this.curIdx] || this.doc.pages[0], d = this.doc.def || {};
      return { id: AV.uid(), tpl: tpl || (like.bg ? d.tpl || 'blank' : like.tpl), paper: like.bg ? d.paper || 'white' : like.paper, w: like.w, h: like.h, objs: [] };
    }
    addPages(pages, where) {
      const all = this.doc.pages.slice(), at = where === 'end' ? all.length : where === 'before' ? this.curIdx : this.curIdx + 1;
      all.splice(at, 0, ...pages);
      this.setPages(all);
      requestAnimationFrame(() => this.goPage(at));
    }
    addPageMenu(anchor) {
      let where = 'after', close = () => {};
      const like = this.doc.pages[this.curIdx];
      const box = h('div', { class: 'opts wide' },
        h('div', { class: 'opt-row' }, h('span', { class: 'opt-l' }, 'Posisi'), AV.seg([['before', 'Sebelum'], ['after', 'Sesudah'], ['end', 'Di akhir']], where, v => { where = v; })),
        AV.tplGrid(null, like.bg ? 'white' : like.paper, id => { close(); this.addPages([this.newPage(id)], where); }),
        h('div', { class: 'opt-row' },
          h('button', { class: 'btn', onclick: async () => { close(); const f = await AV.pickFile('image/*', true); this.addPages(await AV.io.imagePages(f), where); } }, 'Impor gambar'),
          h('button', { class: 'btn', onclick: async () => { close(); const f = await AV.pickFile('.pdf,application/pdf'); try { this.addPages(await AV.io.pdfPages(f[0]), where); } catch (err) { AV.toast('Impor PDF gagal: ' + err.message); } } }, 'Impor PDF')));
      close = AV.popover(anchor, box, { align: 'right' });
    }
    setPageStyle(page, patch) {
      const before = { tpl: page.tpl, paper: page.paper }, after = { ...before, ...patch };
      const set = v => { Object.assign(page, v); const s = this.surfaceOf(page); if (s) s.render(); this.touch(page); };
      set(after);
      this.push({ undo: () => set(before), redo: () => set(after) });
    }
    tplPop(anchor, i) {
      const page = this.doc.pages[i];
      const box = h('div', { class: 'opts wide' },
        h('div', { class: 'opt-row' }, h('span', { class: 'opt-l' }, 'Kertas'),
          AV.seg(Object.entries(ink.PAPERS).map(([k, v]) => [k, v.name]), page.paper, v => this.setPageStyle(page, { paper: v }))),
        AV.tplGrid(page.tpl, page.paper, id => this.setPageStyle(page, { tpl: id })));
      AV.popover(anchor, box, { align: 'right' });
    }
    clearPage(i = this.curIdx) { const s = this.surfaces[this.board ? 0 : i]; this.clearSel(); this.apply(s.page, []); s.render(); }
    deletePage(i = this.curIdx) {
      if (this.doc.pages.length < 2) return AV.toast('Buku catatan butuh minimal satu halaman');
      this.setPages(this.doc.pages.filter((p, j) => j !== i));
    }
    movePage(i, d) {
      const j = i + d, a = this.doc.pages.slice();
      if (j < 0 || j >= a.length) return;
      [a[i], a[j]] = [a[j], a[i]];
      this.setPages(a);
    }
    toggleBookmark(i = this.curIdx) { const p = this.doc.pages[i]; p.bm = !p.bm; this.dirty(); this.updInfo(); this.buildThumbs(); }
    pageMenu(anchor, i) {
      const p = this.doc.pages[i];
      AV.menu(anchor, [
        { icon: 'plus', label: 'Tambah halaman di bawah', on: () => { this.curIdx = i; this.addPages([this.newPage()], 'after'); } },
        { icon: 'copy', label: 'Duplikat', on: () => { this.curIdx = i; this.addPages([{ ...p, id: AV.uid(), objs: p.objs.slice(), bm: false }], 'after'); } },
        { icon: 'up', label: 'Pindah ke atas', on: () => this.movePage(i, -1) },
        { icon: 'down', label: 'Pindah ke bawah', on: () => this.movePage(i, 1) },
        { icon: 'bookmark', label: p.bm ? 'Hapus penanda' : 'Tandai halaman', on: () => this.toggleBookmark(i) },
        { icon: 'pages', label: 'Ganti templat…', on: () => this.tplPop(anchor, i) },
        '-',
        { icon: 'eraser', label: 'Kosongkan', on: () => this.clearPage(i) },
        { icon: 'trash', label: 'Hapus halaman', danger: true, on: () => this.deletePage(i) },
      ]);
    }
    toggleThumbs() {
      this.thumbsEl.hidden = !this.thumbsEl.hidden;
      this.buildThumbs();
      if (!this.board) { this.refit(); this.resizeSoon(); }
    }
    buildThumbs() {
      const el = this.thumbsEl;
      if (!el || el.hidden) return;
      const list = h('div', { class: 'th-list' });
      this._thq = [];
      this.doc.pages.forEach((p, i) => {
        if (this.thFilter === 'bm' && !p.bm) return;
        const cv = h('canvas', { width: 10, height: 10 });
        cv.style.aspectRatio = p.w + ' / ' + p.h;
        list.append(h('div', { class: 'th' + (i === this.curIdx ? ' on' : ''), data: { i: String(i), id: p.id }, onclick: () => this.goPage(i) },
          h('div', { class: 'th-cv' }, cv, p.bm ? h('span', { class: 'th-bm' }, AV.icon('bookmarkFill', 16)) : null),
          h('div', { class: 'th-foot' }, h('span', null, String(i + 1)),
            h('button', { class: 'ibtn sm', title: 'Opsi halaman', onclick: e => { e.stopPropagation(); this.pageMenu(e.currentTarget, i); } }, AV.icon('more', 16)))));
        this._thq.push([cv, p]);
      });
      if (!list.children.length) list.append(h('p', { class: 'muted sm pad' }, 'Belum ada halaman yang ditandai.'));
      el.replaceChildren(h('div', { class: 'th-head' }, AV.seg([['all', 'Semua'], ['bm', 'Penanda']], this.thFilter, v => { this.thFilter = v; this.buildThumbs(); })), list);
      const q = this._thq;
      const pump = () => { if (q !== this._thq) return; for (let n = 0; n < 4 && q.length; n++) { const [cv, p] = q.shift(); this.drawThumb(cv, p); } if (q.length) requestAnimationFrame(pump); };
      pump();
    }
    drawThumb(cv, p) {
      const r = Math.min(2, window.devicePixelRatio || 1), W = Math.round(140 * r);
      cv.width = W; cv.height = Math.round((W * p.h) / p.w);
      const ctx = cv.getContext('2d'), k = W / p.w;
      ctx.setTransform(k, 0, 0, k, 0, 0);
      ink.renderPage(ctx, p, { img: AV.assets.img });
    }
    queueThumb(page) {
      if (!this.thumbsEl || this.thumbsEl.hidden) return;
      clearTimeout(this._tt);
      this._tt = setTimeout(() => {
        const c = this.thumbsEl.querySelector('.th[data-id="' + page.id + '"] canvas');
        if (c) this.drawThumb(c, page);
      }, 450);
    }

    /* ----- menu atas ----- */
    async rename() {
      const n = await AV.prompt('Ganti nama', this.item.name);
      if (!n) return;
      this.item.name = n; this.titleEl.textContent = n;
      AV.store.save(this.item);
    }
    exportMenu(anchor) {
      const run = fn => async () => { try { await fn(); } catch (err) { AV.toast('Ekspor gagal: ' + (err && err.message || err)); } };
      AV.menu(anchor, [
        { title: 'Ekspor' },
        { icon: 'download', label: 'PDF (semua halaman)', on: run(() => AV.io.exportPdf(this.item, this.doc)) },
        { icon: 'image', label: this.board ? 'Gambar PNG' : 'Gambar PNG (halaman ini)', on: run(() => AV.io.exportPng(this.item, this.doc, this.curIdx)) },
        { icon: 'share', label: 'Berkas Averroes (.averroes)', hint: 'bisa diedit lagi', on: run(async () => { await this.saveSoon.flush(); await AV.io.exportNative([this.item.id]); }) },
      ], { align: 'right' });
    }
    moreMenu(anchor) {
      const b = this.board, fl = { auto: 'Otomatis', on: 'Selalu', off: 'Tidak' };
      AV.menu(anchor, [
        b ? null : { icon: 'pages', label: 'Templat halaman…', on: () => this.tplPop(anchor, this.curIdx) },
        { icon: 'copy', label: 'Tempel', hint: 'Ctrl+V', on: () => this.paste() },
        { icon: 'present', label: 'Mode presentasi', on: () => this.present(true) },
        '-',
        b ? { icon: 'home', label: 'Zoom 100%', on: () => { const r = this.vp.getBoundingClientRect(); this.zoomAt(r.left + r.width / 2, r.top + r.height / 2, 1); } }
          : { icon: 'home', label: 'Zoom pas lebar', on: () => { const r = this.vp.getBoundingClientRect(); this.zoomAt(r.left + r.width / 2, r.top + 80, this.fitZoom(this.doc.pages[this.curIdx])); this.autoFit = true; } },
        { icon: 'hand', label: 'Gambar dengan jari: ' + fl[S.finger], on: () => { S.finger = { auto: 'on', on: 'off', off: 'auto' }[S.finger]; AV.saveSettings(); AV.toast('Gambar dengan jari: ' + fl[S.finger]); } },
        { icon: 'settings', label: 'Toolbar di ' + (S.toolbar === 'bottom' ? 'atas' : 'bawah'), on: () => { S.toolbar = S.toolbar === 'bottom' ? 'top' : 'bottom'; AV.saveSettings(); this.el.classList.toggle('tb-bottom', S.toolbar === 'bottom'); } },
        '-',
        { icon: 'eraser', label: b ? 'Kosongkan papan' : 'Kosongkan halaman', on: () => this.clearPage() },
        b ? null : { icon: 'trash', label: 'Hapus halaman', danger: true, on: () => this.deletePage() },
      ], { align: 'right' });
    }
    present(on) {
      if (on === this.presenting) return;
      this.presenting = on;
      this.el.classList.toggle('present', on);
      if (on) {
        this._prevTool = this.tool; this.setTool('laser');
        try { const p = this.el.requestFullscreen && this.el.requestFullscreen(); if (p && p.catch) p.catch(() => {}); } catch (err) { /* layar penuh tidak didukung */ }
      } else {
        this.setTool(this._prevTool || 'pen');
        if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
      }
      if (!this.board) this.resizeSoon();
    }

    /* ----- audio ----- */
    updAudioBtn() { this.audBtn.hidden = !(this.doc.recs && this.doc.recs.length); }
    async toggleRecord() {
      if (this.rec) { this.rec.mr.stop(); return; }
      if (!navigator.mediaDevices || !window.MediaRecorder) return AV.toast('Perekaman audio tidak didukung di peramban ini');
      let stream;
      try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); }
      catch (err) { return AV.toast('Mikrofon tidak bisa diakses (izin ditolak?)'); }
      const mr = new MediaRecorder(stream), chunks = [], t0 = Date.now();
      mr.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data); };
      mr.onstop = async () => {
        stream.getTracks().forEach(t => t.stop());
        clearInterval(this.rec.timer);
        this.rec = null;
        this.micBtn.classList.remove('rec'); delete this.micBtn.dataset.t;
        const asset = await AV.assets.put(new Blob(chunks, { type: mr.mimeType || 'audio/webm' }));
        const recs = this.doc.recs || (this.doc.recs = []);
        recs.push({ id: AV.uid(), asset, t0, dur: Date.now() - t0, name: 'Rekaman ' + (recs.length + 1) });
        this.dirty(); this.updAudioBtn();
        if (!this._dead) { this.showAudio(recs.length - 1); AV.toast('Rekaman disimpan — tulisan tersinkron saat diputar'); }
      };
      mr.start(1000);
      this.rec = { mr, timer: setInterval(() => { this.micBtn.dataset.t = AV.fmtDur(Date.now() - t0); }, 500) };
      this.micBtn.classList.add('rec'); this.micBtn.dataset.t = '0:00';
    }
    hideAudio() {
      if (this.play) { this.play.audio.pause(); this.play = null; }
      this.dimFn = null;
      this.audioBar.hidden = true; this.audioBar.replaceChildren();
      this.renderAll();
    }
    showAudio(i) {
      const recs = this.doc.recs || [];
      this.hideAudio();
      if (!recs.length) return;
      i = AV.clamp(i, 0, recs.length - 1);
      const rec = recs[i], audio = new Audio(), P = (this.play = { rec, audio, cur: 0, active: false });
      AV.assets.blob(rec.asset).then(b => { if (b && this.play === P) audio.src = URL.createObjectURL(b); });
      const playBtn = AV.ibtn('play', 'Putar / jeda', () => { if (audio.paused) audio.play().catch(() => AV.toast('Audio tidak bisa diputar')); else audio.pause(); });
      const range = h('input', { type: 'range', class: 'grow', min: 0, max: rec.dur, step: 100, value: 0, 'aria-label': 'Posisi', oninput: () => { audio.currentTime = range.value / 1000; P.active = true; sync(true); } });
      const time = h('span', { class: 'mono' }, '0:00 / ' + AV.fmtDur(rec.dur));
      const sync = fromRange => {
        P.cur = fromRange ? +range.value : audio.currentTime * 1000;
        if (!fromRange) range.value = P.cur;
        time.textContent = AV.fmtDur(P.cur) + ' / ' + AV.fmtDur(rec.dur);
        this.renderAll();
      };
      audio.ontimeupdate = () => sync(false);
      audio.onplay = audio.onpause = () => { if (!audio.paused) P.active = true; playBtn.replaceChildren(AV.icon(audio.paused ? 'play' : 'pause')); };
      audio.onended = () => { P.cur = rec.dur + 1000; this.renderAll(); };
      const speeds = [1, 1.5, 2, 0.75];
      const spd = h('button', { class: 'btn sm', title: 'Kecepatan', onclick: () => { audio.playbackRate = speeds[(speeds.indexOf(audio.playbackRate) + 1) % speeds.length]; spd.textContent = audio.playbackRate + '×'; } }, '1×');
      const pick = h('button', { class: 'btn sm', onclick: e => AV.menu(e.currentTarget, recs.map((r, j) => ({ label: r.name, hint: AV.fmtDur(r.dur), checked: j === i, on: () => this.showAudio(j) })), { above: true }) }, rec.name);
      const del = AV.ibtn('trash', 'Hapus rekaman', async () => {
        if (!(await AV.confirm('Hapus rekaman?', rec.name + ' akan dihapus permanen.', 'Hapus', true))) return;
        recs.splice(recs.indexOf(rec), 1); this.dirty(); this.updAudioBtn(); this.hideAudio();
      });
      this.audioBar.replaceChildren(playBtn, pick, range, time, spd, del, AV.ibtn('close', 'Tutup', () => this.hideAudio()));
      this.audioBar.hidden = false;
      // tulisan yang dibuat setelah posisi putar diredupkan → "sinkron tulisan"
      this.dimFn = o => P.active && o.ts >= rec.t0 && o.ts <= rec.t0 + rec.dur + 800 && o.ts - rec.t0 > P.cur;
    }

    /* ----- tutup ----- */
    close() {
      const parent = this.item.parent && AV.items.get(this.item.parent) ? '#/f/' + this.item.parent : '#/';
      location.hash = parent;
    }
    async destroy() {
      this._dead = true;
      this.commitEdit();
      if (this.rec) this.rec.mr.stop();
      if (this.play) this.play.audio.pause();
      this.stopInertia();
      AV.closePops();
      if (this.io) this.io.disconnect();
      if (this.ro) this.ro.disconnect();
      document.removeEventListener('keydown', this._key);
      document.removeEventListener('keyup', this._keyup);
      document.removeEventListener('paste', this._paste);
      document.removeEventListener('visibilitychange', this._vis);
      document.removeEventListener('fullscreenchange', this._fs);
      window.removeEventListener('pagehide', this._vis);
      window.removeEventListener('resize', this._rs);
      AV.assets.onload = null;
      if (!this.board && !this.item.cover) this.item.thumb = AV.io.thumbOf(this.doc.pages[0]) || this.item.thumb;
      this._dirty = this._dirty || !!this.item.thumb;
      await this.saveSoon.flush();
      this.el.remove();
    }
  }
  AV.Editor = Editor;
})();
