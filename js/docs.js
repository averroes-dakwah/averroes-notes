/* Averroes Notes — dokumen teks & set belajar (kartu hafalan) */
'use strict';
(function () {
  const AV = window.AV, h = AV.h, store = AV.store;
  const backHash = it => (it.parent && AV.items.get(it.parent) ? '#/f/' + it.parent : '#/');
  const DAY = 86400000;

  function topBar(view, ...right) {
    const it = view.item;
    const title = h('button', {
      class: 'ed-title', title: 'Ganti nama',
      onclick: async () => { const n = await AV.prompt('Ganti nama', it.name); if (n) { it.name = n; title.textContent = n; store.save(it); } },
    }, it.name);
    return h('header', { class: 'ed-top' },
      h('div', { class: 'ed-side' }, AV.ibtn('back', 'Kembali ke pustaka', () => { location.hash = backHash(it); }), title),
      h('div', { class: 'ed-side' }, right));
  }

  /* ================= dokumen teks ================= */
  class TextDoc {
    constructor(root, item, doc) {
      this.root = root; this.item = item; this.doc = doc;
      this.saveSoon = AV.debounce(() => this.save(), 600);
      const paper = (this.paper = h('div', { class: 'td-paper', contentEditable: 'true', spellcheck: false, 'data-ph': 'Mulai menulis…' }));
      paper.innerHTML = AV.sanitize(doc.html || '');
      const cmd = (c, v) => { paper.focus(); document.execCommand(c, false, v); this.changed(); };
      const tbtn = (label, title, on, cls) => h('button', { class: 'td-b' + (cls ? ' ' + cls : ''), title, 'aria-label': title, onpointerdown: e => e.preventDefault(), onclick: on }, label);
      const block = h('select', { class: 'td-sel', title: 'Gaya paragraf', 'aria-label': 'Gaya paragraf', onchange: () => { cmd('formatBlock', block.value); block.value = 'p'; } },
        [['p', 'Paragraf'], ['h1', 'Judul 1'], ['h2', 'Judul 2'], ['h3', 'Judul 3'], ['blockquote', 'Kutipan'], ['pre', 'Kode']].map(([v, l]) => h('option', { value: v }, l)));
      const bar = h('div', { class: 'td-bar' }, block,
        tbtn('B', 'Tebal (Ctrl+B)', () => cmd('bold'), 'b'), tbtn('I', 'Miring (Ctrl+I)', () => cmd('italic'), 'i'),
        tbtn('U', 'Garis bawah (Ctrl+U)', () => cmd('underline'), 'u'), tbtn('S', 'Coret', () => cmd('strikeThrough'), 's'),
        tbtn(AV.icon('highlighter', 18), 'Stabilo', () => cmd('hiliteColor', '#ffe14d')),
        h('span', { class: 'vsep' }),
        tbtn(AV.icon('list', 18), 'Daftar butir', () => cmd('insertUnorderedList')),
        tbtn('1.', 'Daftar bernomor', () => cmd('insertOrderedList')),
        tbtn(AV.icon('check', 18), 'Daftar centang', () => cmd('insertHTML', '<ul data-todo="1"><li>Tugas</li></ul><p><br></p>')),
        h('span', { class: 'vsep' }),
        tbtn(AV.icon('grid', 18), 'Tabel 3×3', () => cmd('insertHTML', '<table><tbody>' + '<tr><td><br></td><td><br></td><td><br></td></tr>'.repeat(3) + '</tbody></table><p><br></p>')),
        tbtn(AV.icon('image', 18), 'Gambar', () => this.addImage(cmd)),
        tbtn('🔗', 'Tautan', async () => { const sel = this.keepSel(); const u = await AV.prompt('Alamat tautan', 'https://', 'Sisipkan'); this.restoreSel(sel); if (u && /^(https?:|mailto:)/i.test(u)) cmd('createLink', u); else if (u) AV.toast('Tautan harus diawali http(s):// atau mailto:'); }),
        tbtn('—', 'Garis pemisah', () => cmd('insertHorizontalRule')),
        h('span', { class: 'vsep' }),
        tbtn(AV.icon('undo', 18), 'Urungkan', () => cmd('undo')), tbtn(AV.icon('redo', 18), 'Ulangi', () => cmd('redo')));
      this.count = h('div', { class: 'ed-info static' });
      paper.addEventListener('input', () => this.changed());
      paper.addEventListener('click', e => {
        const li = e.target.closest('ul[data-todo] > li');
        if (li && e.offsetX < 0) { if (li.dataset.done) delete li.dataset.done; else li.dataset.done = '1'; this.changed(); }
        const a = e.target.closest('a[href]');
        if (a && (e.ctrlKey || e.metaKey)) window.open(a.href, '_blank', 'noopener');
      });
      paper.addEventListener('paste', e => {
        const html = e.clipboardData.getData('text/html');
        if (html) { e.preventDefault(); document.execCommand('insertHTML', false, AV.sanitize(html)); }
      });
      this.el = h('div', { class: 'editor textdoc' },
        topBar(this, AV.ibtn('share', 'Ekspor', e => this.exportMenu(e.currentTarget))),
        bar, h('div', { class: 'td-scroll' }, paper, this.count));
      root.append(this.el);
      this.updCount();
      this._vis = () => { if (document.hidden) this.saveSoon.flush(); };
      document.addEventListener('visibilitychange', this._vis);
    }
    keepSel() { const s = getSelection(); return s.rangeCount && this.paper.contains(s.anchorNode) ? s.getRangeAt(0).cloneRange() : null; }
    restoreSel(r) { if (!r) return; this.paper.focus(); const s = getSelection(); s.removeAllRanges(); s.addRange(r); }
    async addImage(cmd) {
      const sel = this.keepSel();
      const [f] = await AV.pickFile('image/*');
      const url = URL.createObjectURL(f), im = new Image();
      im.onload = () => {
        const k = Math.min(1, 1400 / Math.max(im.naturalWidth, im.naturalHeight)), cv = document.createElement('canvas');
        cv.width = Math.round(im.naturalWidth * k); cv.height = Math.round(im.naturalHeight * k);
        cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height);
        URL.revokeObjectURL(url);
        this.restoreSel(sel);
        cmd('insertHTML', '<img src="' + cv.toDataURL('image/jpeg', 0.85) + '" alt="">');
      };
      im.src = url;
    }
    changed() { this._dirty = true; this.saveSoon(); this.updCount(); }
    updCount() { const t = this.paper.innerText.trim(); this.count.textContent = (t ? t.split(/\s+/).length : 0) + ' kata'; }
    async save() {
      if (!this._dirty) return;
      this._dirty = false;
      this.doc.html = this.paper.innerHTML;
      this.item.text = this.paper.innerText.slice(0, 20000);
      this.item.modified = Date.now();
      try { await AV.db.put('content', this.doc); await store.save(this.item); }
      catch (err) { this._dirty = true; AV.toast('Gagal menyimpan: ' + (err && err.message || err)); }
    }
    exportMenu(anchor) {
      AV.menu(anchor, [
        { title: 'Ekspor' },
        { icon: 'download', label: 'Cetak / simpan PDF', on: () => window.print() },
        { icon: 'textdoc', label: 'Berkas HTML', on: () => AV.download(new Blob(['<!doctype html><meta charset="utf-8"><title>' + this.item.name.replace(/[<&]/g, '') + '</title><body style="font:16px/1.6 system-ui,sans-serif;max-width:720px;margin:40px auto;padding:0 20px">' + this.paper.innerHTML], { type: 'text/html' }), AV.safeName(this.item.name) + '.html') },
        { icon: 'share', label: 'Berkas Averroes (.averroes)', on: async () => { await this.saveSoon.flush(); AV.io.exportNative([this.item.id]); } },
      ], { align: 'right' });
    }
    async destroy() {
      document.removeEventListener('visibilitychange', this._vis);
      AV.closePops();
      await this.saveSoon.flush();
      this.el.remove();
    }
  }
  AV.TextDoc = TextDoc;

  /* ================= set belajar ================= */
  class Study {
    constructor(root, item, doc) {
      this.root = root; this.item = item; this.doc = doc;
      if (!Array.isArray(doc.cards)) doc.cards = [];
      this.saveSoon = AV.debounce(() => this.save(), 500);
      this.body = h('div', { class: 'st-body' });
      this.el = h('div', { class: 'editor study' },
        topBar(this, AV.ibtn('share', 'Ekspor .averroes', async () => { await this.saveSoon.flush(); AV.io.exportNative([this.item.id]); })),
        this.body);
      root.append(this.el);
      this.list();
    }
    changed() { this._dirty = true; this.saveSoon(); }
    async save() {
      if (!this._dirty) return;
      this._dirty = false;
      const c = this.doc.cards;
      this.item.cards = c.length;
      this.item.text = c.map(x => x.q + '\n' + x.a).join('\n').slice(0, 20000);
      this.item.modified = Date.now();
      try { await AV.db.put('content', this.doc); await store.save(this.item); }
      catch (err) { this._dirty = true; AV.toast('Gagal menyimpan: ' + (err && err.message || err)); }
    }
    due() { const now = Date.now(); return this.doc.cards.filter(c => (c.q || c.a) && (!c.due || c.due <= now)); }
    list() {
      const cards = this.doc.cards, due = this.due().length, known = cards.filter(c => (c.ivl || 0) >= 21).length;
      const stat = (n, l) => h('div', { class: 'stat' }, h('b', null, String(n)), h('span', null, l));
      const rows = h('div', { class: 'st-rows' });
      const grow = ta => { ta.style.height = 'auto'; ta.style.height = ta.scrollHeight + 2 + 'px'; };
      const addRow = (c, focus) => {
        const mk = (key, ph) => { const ta = h('textarea', { class: 'inp', rows: 1, placeholder: ph, value: c[key] || '', oninput: () => { c[key] = ta.value; grow(ta); this.changed(); } }); setTimeout(() => grow(ta), 0); return ta; };
        const q = mk('q', 'Depan — pertanyaan / istilah'), a = mk('a', 'Belakang — jawaban');
        const row = h('div', { class: 'st-row' }, h('span', { class: 'st-n' }), q, a,
          AV.ibtn('trash', 'Hapus kartu', () => { cards.splice(cards.indexOf(c), 1); row.remove(); this.changed(); }, 'sm'));
        rows.append(row);
        if (focus) q.focus();
      };
      cards.forEach(c => addRow(c));
      const add = () => { const c = { id: AV.uid(), q: '', a: '', ivl: 0, ease: 2.5, due: 0 }; cards.push(c); addRow(c, true); this.changed(); };
      this.body.replaceChildren(h('div', { class: 'st-wrap' },
        h('div', { class: 'st-head' },
          h('div', { class: 'stats' }, stat(cards.length, 'kartu'), stat(due, 'perlu ditinjau'), stat(known, 'dikuasai')),
          h('div', { class: 'row gap' },
            h('button', { class: 'btn', onclick: () => this.bulk() }, 'Tempel banyak'),
            h('button', { class: 'btn primary', onclick: () => this.study() }, AV.icon('play', 18), due ? 'Belajar (' + due + ')' : 'Latihan bebas'))),
        rows,
        h('button', { class: 'btn block add', onclick: add }, AV.icon('plus', 18), 'Tambah kartu'),
        cards.length ? null : h('p', { class: 'muted center' }, 'Buat kartu hafalan: istilah di depan, jawaban di belakang. Jadwal tinjau diatur otomatis (pengulangan berjarak).')));
    }
    bulk() {
      const ta = h('textarea', { class: 'inp', rows: 9, placeholder: 'Satu kartu per baris, pisahkan depan dan belakang dengan tanda |\n\nIbn Rushd | Filsuf & hakim dari Kordoba (1126–1198)\nFotosintesis | Proses tumbuhan mengubah cahaya menjadi energi' });
      AV.dialog({
        title: 'Tempel banyak kartu', body: ta,
        actions: [{ label: 'Batal' }, {
          label: 'Tambahkan', primary: true, on: () => {
            let n = 0;
            for (const line of ta.value.split('\n')) {
              const i = line.indexOf('|');
              if (i < 1) continue;
              const q = line.slice(0, i).trim(), a = line.slice(i + 1).trim();
              if (q && a) { this.doc.cards.push({ id: AV.uid(), q, a, ivl: 0, ease: 2.5, due: 0 }); n++; }
            }
            if (n) { this.changed(); this.list(); }
            AV.toast(n ? n + ' kartu ditambahkan' : 'Tidak ada baris berformat "depan | belakang"');
          },
        }],
      });
      setTimeout(() => ta.focus(), 30);
    }
    study() {
      let queue = this.due();
      const free = !queue.length;
      if (free) queue = this.doc.cards.filter(c => c.q || c.a);
      if (!queue.length) return AV.toast('Tambahkan kartu dulu');
      queue = queue.slice().sort(() => Math.random() - 0.5);
      const total = queue.length;
      let done = 0, flipped = false;
      const rate = g => {
        const c = queue.shift(), now = Date.now();
        c.ease = c.ease || 2.5; c.ivl = c.ivl || 0;
        if (g === 0) { c.ivl = 0; c.ease = Math.max(1.3, c.ease - 0.2); c.due = now + 60000; queue.push(c); }
        else {
          if (g === 1) { c.ivl = Math.max(1, c.ivl * 1.2); c.ease = Math.max(1.3, c.ease - 0.15); }
          else if (g === 2) c.ivl = c.ivl ? c.ivl * c.ease : 1;
          else { c.ivl = c.ivl ? c.ivl * c.ease * 1.3 : 4; c.ease += 0.15; }
          c.due = now + c.ivl * DAY;
          done++;
        }
        this.changed();
        flipped = false;
        show();
      };
      const show = () => {
        if (!queue.length) {
          this.body.replaceChildren(h('div', { class: 'st-wrap center' }, h('h2', null, 'Selesai! 🎉'), h('p', { class: 'muted' }, done + ' kartu ditinjau. Kartu akan muncul lagi sesuai jadwalnya.'),
            h('button', { class: 'btn primary', onclick: () => this.list() }, 'Kembali ke daftar kartu')));
          return;
        }
        const c = queue[0];
        const card = h('button', { class: 'flash' + (flipped ? ' flipped' : ''), 'aria-label': 'Balik kartu', onclick: () => { flipped = !flipped; show(); } },
          h('span', { class: 'flash-side' }, flipped ? 'Belakang' : 'Depan'),
          h('div', { class: 'flash-text' }, flipped ? c.a : c.q),
          flipped ? null : h('span', { class: 'flash-hint' }, 'Ketuk untuk melihat jawaban'));
        const r = (g, l, cls) => h('button', { class: 'btn ' + cls, onclick: () => rate(g) }, l);
        this.body.replaceChildren(h('div', { class: 'st-wrap study-mode' },
          h('div', { class: 'row gap between' }, h('button', { class: 'btn ghost', onclick: () => this.list() }, AV.icon('close', 18), 'Akhiri'),
            h('span', { class: 'muted' }, (free ? 'Latihan bebas · ' : '') + Math.min(done + 1, total) + ' / ' + total)),
          h('div', { class: 'bar' }, h('i', { style: { width: (done / total) * 100 + '%' } })),
          card,
          flipped ? h('div', { class: 'rate' }, r(0, 'Lagi', 'danger'), r(1, 'Sulit', ''), r(2, 'Bagus', ''), r(3, 'Mudah', 'primary'))
            : h('div', { class: 'rate' }, h('button', { class: 'btn primary', onclick: () => { flipped = true; show(); } }, 'Lihat jawaban'))));
      };
      show();
    }
    async destroy() { AV.closePops(); await this.saveSoon.flush(); this.el.remove(); }
  }
  AV.Study = Study;
})();
