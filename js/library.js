/* Averroes Notes — pustaka: folder, dokumen, favorit, cari, sampah */
'use strict';
(function () {
  const AV = window.AV, h = AV.h, ink = AV.ink, S = AV.settings, store = AV.store;

  const COVER_COLORS = ['#111111', '#E63B2E', '#1F5FBF', '#1F8F5A', '#7A4BC2', '#C47A12', '#0E7C86', '#8A2D4F'];
  const FOLDER_COLORS = ['#E63B2E', '#F59E0B', '#1F8F5A', '#1F5FBF', '#7A4BC2', '#6B7280'];
  const PATTERNS = [['kisi', 'Kisi'], ['lengkung', 'Lengkung'], ['garis', 'Garis'], ['polos', 'Polos']];
  const KIND_ICON = { whiteboard: 'board', text: 'textdoc', study: 'cards', notebook: 'book', folder: 'folder' };
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  /* sampul buku: pola geometris ala Andalusia (kisi bintang, lengkung tapal kuda) */
  AV.coverSvg = (name, cover) => {
    const c = cover || { color: '#111111', pattern: 'kisi' }, id = 'p' + AV.uid();
    const pats = {
      kisi: `<pattern id="${id}" width="36" height="36" patternUnits="userSpaceOnUse"><g fill="none" stroke="#fff" stroke-opacity=".2" stroke-width="1.2"><rect x="8" y="8" width="20" height="20"/><rect x="8" y="8" width="20" height="20" transform="rotate(45 18 18)"/></g></pattern>`,
      lengkung: `<pattern id="${id}" width="40" height="46" patternUnits="userSpaceOnUse"><path d="M4 46V24a16 16 0 0 1 32 0v22" fill="none" stroke="#fff" stroke-opacity=".2" stroke-width="1.4"/><path d="M12 46V26a8 8 0 0 1 16 0v20" fill="none" stroke="#fff" stroke-opacity=".12" stroke-width="1.2"/></pattern>`,
      garis: `<pattern id="${id}" width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(35)"><path d="M0 0v14" stroke="#fff" stroke-opacity=".16" stroke-width="3"/></pattern>`,
    };
    const pat = Object.prototype.hasOwnProperty.call(pats, c.pattern) ? pats[c.pattern] : '';
    const t = name.length > 34 ? name.slice(0, 33) + '…' : name;
    const words = t.split(' '), lines = [''];
    for (const w of words) { if ((lines[lines.length - 1] + ' ' + w).trim().length > 15 && lines[lines.length - 1]) lines.push(w); else lines[lines.length - 1] = (lines[lines.length - 1] + ' ' + w).trim(); }
    const ls = lines.slice(0, 3);
    const el = h('div', { class: 'cover' });
    el.innerHTML = `<svg viewBox="0 0 150 200" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>${pat || ''}</defs>
      <rect width="150" height="200" fill="${esc(c.color)}"/>
      ${pat ? `<rect width="150" height="200" fill="url(#${id})"/>` : ''}
      <rect width="13" height="200" fill="#000" fill-opacity=".28"/>
      <rect x="26" y="44" width="110" height="${26 + ls.length * 15}" rx="3" fill="#fff" fill-opacity=".95"/>
      <rect x="26" y="44" width="110" height="3" fill="#E63B2E"/>
      ${ls.map((l, i) => `<text x="34" y="${67 + i * 15}" font-family="system-ui,Segoe UI,Arial,sans-serif" font-size="11.500" font-weight="700" fill="#111">${esc(l)}</text>`).join('')}
      <circle cx="131" cy="186" r="3.200" fill="#fff" fill-opacity=".9"/>
    </svg>`;
    return el;
  };
  AV.art = it => {
    if (it.kind === 'folder') {
      const el = h('div', { class: 'art-folder', style: { '--c': it.color || FOLDER_COLORS[0] } });
      el.innerHTML = '<svg viewBox="0 0 120 96" aria-hidden="true"><path d="M6 14a8 8 0 0 1 8-8h28l10 11h54a8 8 0 0 1 8 8v8H6z" fill="var(--c)" opacity=".75"/><rect x="6" y="24" width="108" height="66" rx="8" fill="var(--c)"/></svg>';
      return el;
    }
    if (it.kind === 'notebook') {
      if (it.cover) return AV.coverSvg(it.name, it.cover);
      if (it.thumb) return h('div', { class: 'cover img' }, h('img', { src: it.thumb, alt: '' }));
      return AV.coverSvg(it.name, null);
    }
    return h('div', { class: 'art-tile k-' + it.kind }, AV.icon(KIND_ICON[it.kind] || 'textdoc', 40));
  };

  class Library {
    constructor(root, route) {
      this.root = root; this.route = route; this.q = '';
      this.build();
    }
    destroy() { AV.closePops(); this.el.remove(); }
    get folder() { return this.route.view === 'docs' ? this.route.folder || null : null; }

    build() {
      const v = this.route.view;
      const nav = (id, icon, label, href, n) => h('a', { class: 'nav' + (v === id ? ' on' : ''), href }, AV.icon(icon, 20), h('span', { class: 'grow' }, label), n ? h('span', { class: 'n' }, String(n)) : null);
      const trashN = [...AV.items.values()].filter(i => i.trashed).length;
      const side = h('aside', { class: 'side' },
        h('a', { class: 'logo', href: '#/' }, h('span', { class: 'logo-mark' }, 'A', h('i')), h('span', { class: 'logo-word' }, 'Averroes'), h('span', { class: 'logo-sub' }, 'Notes')),
        h('nav', null,
          nav('docs', 'home', 'Dokumen', '#/'), nav('fav', 'star', 'Favorit', '#/fav'),
          nav('search', 'search', 'Cari', '#/search'), nav('trash', 'trash', 'Sampah', '#/trash', trashN)),
        h('div', { class: 'grow' }),
        h('button', { class: 'nav', onclick: () => this.settings() }, AV.icon('settings', 20), h('span', null, 'Pengaturan')));
      this.gridEl = h('div', { class: 'lib-grid' });
      this.headEl = h('div', { class: 'lib-head' });
      const main = h('main', { class: 'lib-main' }, this.headEl, this.gridEl);
      main.addEventListener('dragover', e => { e.preventDefault(); main.classList.add('drop'); });
      main.addEventListener('dragleave', () => main.classList.remove('drop'));
      main.addEventListener('drop', async e => {
        e.preventDefault(); main.classList.remove('drop');
        if (e.dataTransfer.files.length) { await AV.io.importFiles([...e.dataTransfer.files], this.folder); this.renderGrid(); }
      });
      this.el = h('div', { class: 'lib' }, side, main);
      this.root.append(this.el);
      this.renderHead();
      this.renderGrid();
    }

    renderHead() {
      const v = this.route.view, f = this.folder;
      let title;
      if (v === 'docs') {
        const path = f ? store.path(f) : [];
        title = h('div', { class: 'crumbs' }, h('a', { href: '#/', class: path.length ? '' : 'cur' }, 'Dokumen'),
          path.map((p, i) => [AV.icon('chev', 14), h('a', { href: '#/f/' + p.id, class: i === path.length - 1 ? 'cur' : '' }, p.name)]));
      } else title = h('div', { class: 'crumbs' }, h('span', { class: 'cur' }, { fav: 'Favorit', search: 'Cari', trash: 'Sampah' }[v]));
      const tools = h('div', { class: 'lib-tools' });
      if (v === 'search') {
        const inp = h('input', { class: 'inp search', type: 'search', placeholder: 'Cari judul, teks ketikan, catatan tempel, kartu…', value: this.q, oninput: AV.debounce(() => { this.q = inp.value; this.renderGrid(); }, 120) });
        tools.append(inp);
        setTimeout(() => inp.focus(), 30);
      }
      if (v === 'trash') tools.append(h('button', { class: 'btn danger', onclick: () => this.emptyTrash() }, 'Kosongkan sampah'));
      if (v === 'docs' || v === 'fav') {
        const sorts = { modified: 'Terakhir diubah', name: 'Nama', kind: 'Jenis' };
        tools.append(
          h('button', { class: 'btn ghost', title: 'Urutkan', onclick: e => AV.menu(e.currentTarget, [{ title: 'Urutkan' }, ...Object.entries(sorts).map(([k, l]) => ({ label: l, checked: S.sort === k, on: () => { S.sort = k; AV.saveSettings(); this.renderHead(); this.renderGrid(); } }))], { align: 'right' }) }, AV.icon('sort', 18), h('span', { class: 'hide-s' }, sorts[S.sort])),
          AV.ibtn(S.view === 'grid' ? 'list' : 'grid', S.view === 'grid' ? 'Tampilan daftar' : 'Tampilan kisi', () => { S.view = S.view === 'grid' ? 'list' : 'grid'; AV.saveSettings(); this.renderHead(); this.renderGrid(); }));
      }
      if (v === 'docs') tools.append(h('button', { class: 'btn primary', onclick: e => this.newMenu(e.currentTarget) }, AV.icon('plus', 18), 'Baru'));
      this.headEl.replaceChildren(title, tools);
    }

    list() {
      const v = this.route.view, all = [...AV.items.values()];
      let out;
      if (v === 'docs') out = store.children(this.folder);
      else if (v === 'fav') out = all.filter(i => i.fav && !store.isTrashed(i));
      else if (v === 'trash') out = all.filter(i => i.trashed).sort((a, b) => b.trashed - a.trashed);
      else {
        const q = this.q.trim().toLowerCase();
        if (!q) return [];
        out = all.filter(i => !store.isTrashed(i) && (i.name.toLowerCase().includes(q) || (i.text || '').toLowerCase().includes(q)));
      }
      if (v !== 'trash') {
        const by = { modified: (a, b) => b.modified - a.modified, name: (a, b) => a.name.localeCompare(b.name, 'id'), kind: (a, b) => a.kind.localeCompare(b.kind) || a.name.localeCompare(b.name, 'id') }[S.sort] || (() => 0);
        out.sort((a, b) => (a.kind === 'folder') === (b.kind === 'folder') ? by(a, b) : a.kind === 'folder' ? -1 : 1);
      }
      return out;
    }
    renderGrid() {
      const v = this.route.view, items = this.list(), g = this.gridEl;
      g.className = 'lib-grid' + (S.view === 'list' ? ' as-list' : '');
      if (!items.length) {
        const msg = {
          docs: ['Belum ada apa-apa di sini', 'Ketuk "Baru" untuk membuat buku catatan, papan tulis, dokumen teks, atau set belajar. Kamu juga bisa menyeret PDF/gambar ke sini.'],
          fav: ['Belum ada favorit', 'Tandai dokumen dengan bintang supaya cepat ditemukan.'],
          trash: ['Sampah kosong', 'Dokumen yang dibuang muncul di sini dan bisa dipulihkan.'],
          search: this.q.trim() ? ['Tidak ditemukan', 'Coba kata lain. Pencarian mencakup judul dan teks yang diketik (tulisan tangan belum dikenali).'] : ['Cari di seluruh pustaka', 'Ketik untuk mencari judul, kotak teks, catatan tempel, dokumen teks, dan kartu belajar.'],
        }[v];
        g.replaceChildren(h('div', { class: 'empty' }, h('h3', null, msg[0]), h('p', null, msg[1])));
        return;
      }
      g.replaceChildren(...items.map(it => this.card(it)));
    }
    snippet(it) {
      const q = this.q.trim().toLowerCase(), t = it.text || '', i = t.toLowerCase().indexOf(q);
      if (!q || i < 0) return null;
      return '…' + t.slice(Math.max(0, i - 24), i + q.length + 40).replace(/\s+/g, ' ') + '…';
    }
    card(it) {
      const v = this.route.view, trash = v === 'trash';
      const open = () => { if (trash) return; location.hash = (it.kind === 'folder' ? '#/f/' : '#/d/') + it.id; };
      let sub = AV.KIND[it.kind];
      if (it.kind === 'folder') sub = store.children(it.id).length + ' item';
      else if (it.kind === 'notebook' && it.pages) sub = it.pages + ' hal';
      else if (it.kind === 'study') sub = (it.cards || 0) + ' kartu';
      const snip = v === 'search' ? this.snippet(it) : null;
      return h('div', {
        class: 'card k-' + it.kind, tabindex: 0, role: 'button', 'aria-label': it.name,
        onclick: open, onkeydown: e => { if (e.key === 'Enter') open(); },
        oncontextmenu: e => { e.preventDefault(); this.itemMenu({ x: e.clientX, y: e.clientY }, it); },
      },
        h('div', { class: 'card-art' }, AV.art(it), it.fav && !trash ? h('span', { class: 'card-fav' }, AV.icon('starFill', 14)) : null),
        h('div', { class: 'card-meta' },
          h('div', { class: 'card-name' }, it.name),
          h('div', { class: 'card-sub' }, snip || sub + ' · ' + AV.fmtDate(trash ? it.trashed : it.modified))),
        h('button', { class: 'ibtn sm card-more', title: 'Opsi', 'aria-label': 'Opsi ' + it.name, onclick: e => { e.stopPropagation(); this.itemMenu(e.currentTarget, it); } }, AV.icon('more', 18)));
    }
    refresh() { this.renderHead(); this.renderGrid(); const n = this.el.querySelector('.side .n'); const c = [...AV.items.values()].filter(i => i.trashed).length; if (n) n.textContent = c || ''; }

    itemMenu(anchor, it) {
      const done = () => this.refresh();
      if (this.route.view === 'trash') {
        return AV.menu(anchor, [
          { icon: 'restore', label: 'Pulihkan', on: async () => { it.trashed = 0; if (it.parent && (!AV.items.get(it.parent) || store.isTrashed(AV.items.get(it.parent)))) it.parent = null; await store.save(it); done(); } },
          { icon: 'trash', label: 'Hapus permanen', danger: true, on: async () => { if (await AV.confirm('Hapus permanen?', '"' + it.name + '" tidak bisa dipulihkan lagi.', 'Hapus', true)) { await store.purge(it.id); await store.gc(); done(); } } },
        ]);
      }
      AV.menu(anchor, [
        { icon: KIND_ICON[it.kind], label: 'Buka', on: () => { location.hash = (it.kind === 'folder' ? '#/f/' : '#/d/') + it.id; } },
        { icon: 'pen', label: 'Ganti nama', on: async () => { const n = await AV.prompt('Ganti nama', it.name); if (n) { it.name = n; await store.save(it); done(); } } },
        { icon: it.fav ? 'starFill' : 'star', label: it.fav ? 'Hapus dari favorit' : 'Tambah ke favorit', on: async () => { it.fav = !it.fav; await store.save(it); done(); } },
        { icon: 'copy', label: 'Duplikat', on: async () => { await store.duplicate(it.id); done(); } },
        { icon: 'move', label: 'Pindahkan…', on: () => this.moveDialog(it) },
        it.kind === 'notebook' ? { icon: 'book', label: 'Ubah sampul…', on: () => this.coverDialog(it) } : null,
        it.kind === 'folder' ? { icon: 'folder', label: 'Warna folder…', on: () => this.folderColor(anchor, it) } : null,
        { icon: 'share', label: 'Ekspor .averroes', on: () => AV.io.exportNative([it.id]).catch(err => AV.toast('Ekspor gagal: ' + err.message)) },
        '-',
        { icon: 'trash', label: 'Buang ke sampah', danger: true, on: async () => { it.trashed = Date.now(); await store.save(it); done(); AV.toast('Dipindahkan ke Sampah'); } },
      ]);
    }
    folderColor(anchor, it) {
      let close = () => {};
      close = AV.popover(anchor, h('div', { class: 'pal' }, FOLDER_COLORS.map(c => h('button', { class: 'sw', style: { '--c': c }, onclick: async () => { close(); it.color = c; await store.save(it); this.refresh(); } }))));
    }
    moveDialog(it) {
      const blocked = new Set();
      const mark = id => { blocked.add(id); for (const c of AV.items.values()) if (c.parent === id) mark(c.id); };
      if (it.kind === 'folder') mark(it.id);
      let target = it.parent || null;
      const list = h('div', { class: 'tree' });
      const row = (id, name, depth) => {
        const b = h('button', { class: 'tree-row' + (target === id ? ' on' : ''), style: { paddingLeft: 12 + depth * 20 + 'px' }, onclick: () => { target = id; for (const r of list.children) r.classList.toggle('on', r === b); } }, AV.icon(id ? 'folder' : 'home', 18), name);
        list.append(b);
        for (const c of store.children(id).filter(c => c.kind === 'folder' && !blocked.has(c.id)).sort((a, b2) => a.name.localeCompare(b2.name, 'id'))) row(c.id, c.name, depth + 1);
      };
      row(null, 'Dokumen', 0);
      AV.dialog({ title: 'Pindahkan "' + it.name + '"', body: list, actions: [{ label: 'Batal' }, { label: 'Pindahkan ke sini', primary: true, on: () => { it.parent = target; store.save(it).then(() => this.refresh()); } }] });
    }
    coverPicker(state, onChange) {
      const prev = h('div', { class: 'cover-prev' });
      const draw = () => { prev.replaceChildren(AV.coverSvg(state.name || 'Buku Catatan', state.cover)); if (onChange) onChange(); };
      const colors = h('div', { class: 'chips' }, COVER_COLORS.map(c => h('button', { class: 'sw' + (state.cover.color === c ? ' on' : ''), type: 'button', style: { '--c': c }, 'aria-label': 'Warna sampul', onclick: e => { state.cover.color = c; for (const b of colors.children) b.classList.toggle('on', b === e.currentTarget); draw(); } })));
      draw();
      return { prev, draw, controls: h('div', { class: 'col' }, h('label', { class: 'lbl' }, 'Warna sampul'), colors, h('label', { class: 'lbl' }, 'Pola'), AV.seg(PATTERNS, state.cover.pattern, v => { state.cover.pattern = v; draw(); })) };
    }
    coverDialog(it) {
      const state = { name: it.name, cover: { ...(it.cover || { color: COVER_COLORS[0], pattern: 'kisi' }) } };
      const cp = this.coverPicker(state);
      AV.dialog({ title: 'Ubah sampul', body: h('div', { class: 'row gap' }, cp.prev, cp.controls), actions: [{ label: 'Batal' }, { label: 'Simpan', primary: true, on: () => { it.cover = state.cover; store.save(it).then(() => this.refresh()); } }] });
    }

    newMenu(anchor) {
      AV.menu(anchor, [
        { icon: 'book', label: 'Buku Catatan', hint: 'tulis tangan', on: () => this.newNotebook() },
        { icon: 'bolt', label: 'Catatan Cepat', hint: 'langsung tulis', on: () => this.quickNote() },
        { icon: 'board', label: 'Papan Tulis', hint: 'kanvas tak terbatas', on: () => this.newSimple('whiteboard', 'Papan Tulis', { pages: [{ id: AV.uid(), inf: true, objs: [], cam: { x: -160, y: -120, z: 1 } }] }) },
        { icon: 'textdoc', label: 'Dokumen Teks', hint: 'ketik', on: () => this.newSimple('text', 'Dokumen Teks', { html: '' }) },
        { icon: 'cards', label: 'Set Belajar', hint: 'kartu hafalan', on: () => this.newSimple('study', 'Set Belajar', { cards: [] }) },
        '-',
        { icon: 'folder', label: 'Folder', on: async () => { const n = await AV.prompt('Folder baru', 'Folder baru', 'Buat'); if (n) { await store.create('folder', n, this.folder, { color: FOLDER_COLORS[(AV.items.size) % FOLDER_COLORS.length] }); this.refresh(); } } },
        { icon: 'upload', label: 'Impor', hint: 'PDF · gambar · .averroes', on: async () => { const f = await AV.pickFile('.pdf,.averroes,.json,image/*', true); const it = await AV.io.importFiles(f, this.folder); this.refresh(); if (it && f.length === 1 && it.kind !== 'folder') location.hash = '#/d/' + it.id; } },
      ], { align: 'right' });
    }
    async newSimple(kind, def, content) {
      const n = await AV.prompt(AV.KIND[kind] + ' baru', def, 'Buat');
      if (!n) return;
      const it = await store.create(kind, n, this.folder, {}, content);
      location.hash = '#/d/' + it.id;
    }
    async quickNote() {
      const d = new Date();
      const name = 'Catatan Cepat ' + d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' }) + ' ' + d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
      const [w, hh] = ink.SIZES.a4;
      const it = await store.create('notebook', name, this.folder, { cover: { color: '#E63B2E', pattern: 'garis' }, pages: 1 }, { pages: [{ id: AV.uid(), tpl: 'ruled', paper: 'white', w, h: hh, objs: [] }], def: { tpl: 'ruled', paper: 'white' } });
      location.hash = '#/d/' + it.id;
    }
    newNotebook() {
      const st = { name: 'Buku Catatan', cover: { color: COVER_COLORS[0], pattern: 'kisi' }, tpl: 'ruled', paper: 'white', size: 'a4', land: false };
      const name = h('input', { class: 'inp', type: 'text', value: st.name, oninput: () => { st.name = name.value; cp.draw(); } });
      const cp = this.coverPicker(st);
      const tplBox = h('div');
      const drawTpl = () => tplBox.replaceChildren(AV.tplGrid(st.tpl, st.paper, id => { st.tpl = id; }));
      drawTpl();
      const body = h('div', { class: 'nb-form' },
        h('div', { class: 'row gap' }, cp.prev, h('div', { class: 'col grow' }, h('label', { class: 'lbl' }, 'Judul'), name, cp.controls)),
        h('div', { class: 'row gap wrap' },
          h('div', { class: 'col' }, h('label', { class: 'lbl' }, 'Warna kertas'), AV.seg(Object.entries(ink.PAPERS).map(([k, v]) => [k, v.name]), st.paper, v => { st.paper = v; drawTpl(); })),
          h('div', { class: 'col' }, h('label', { class: 'lbl' }, 'Ukuran'), AV.seg(Object.entries(ink.SIZES).map(([k, v]) => [k, v[2]]), st.size, v => { st.size = v; })),
          h('div', { class: 'col' }, h('label', { class: 'lbl' }, 'Orientasi'), AV.seg([[false, 'Potret'], [true, 'Lanskap']], st.land, v => { st.land = v; }))),
        h('label', { class: 'lbl' }, 'Templat kertas'), tplBox);
      AV.dialog({
        title: 'Buku catatan baru', wide: true, body,
        actions: [{ label: 'Batal' }, {
          label: 'Buat', primary: true, on: () => {
            let [w, hh] = ink.SIZES[st.size];
            if (st.land) [w, hh] = [hh, w];
            store.create('notebook', st.name.trim() || 'Buku Catatan', this.folder, { cover: st.cover, pages: 1 },
              { pages: [{ id: AV.uid(), tpl: st.tpl, paper: st.paper, w, h: hh, objs: [] }], def: { tpl: st.tpl, paper: st.paper } })
              .then(it => { location.hash = '#/d/' + it.id; });
          },
        }],
      });
      setTimeout(() => { name.focus(); name.select(); }, 30);
    }
    async emptyTrash() {
      const t = [...AV.items.values()].filter(i => i.trashed);
      if (!t.length) return AV.toast('Sampah sudah kosong');
      if (!(await AV.confirm('Kosongkan sampah?', t.length + ' item akan dihapus permanen dan tidak bisa dipulihkan.', 'Hapus semua', true))) return;
      for (const i of t) await store.purge(i.id);
      await store.gc();
      this.refresh();
    }
    settings() {
      const usage = h('p', { class: 'muted sm' }, 'Menghitung penyimpanan…');
      if (navigator.storage && navigator.storage.estimate) navigator.storage.estimate().then(e => { usage.textContent = 'Penyimpanan terpakai di perangkat ini: ' + ((e.usage || 0) / 1048576).toFixed(1) + ' MB'; }).catch(() => { usage.textContent = ''; });
      else usage.textContent = '';
      const body = h('div', { class: 'col gap' },
        h('div', { class: 'opt-row' }, h('span', { class: 'opt-l' }, 'Tema'), AV.seg([['auto', 'Otomatis'], ['light', 'Terang'], ['dark', 'Gelap']], S.theme, v => { S.theme = v; AV.saveSettings(); AV.applyTheme(); })),
        h('div', { class: 'opt-row' }, h('span', { class: 'opt-l' }, 'Gambar dengan jari'), AV.seg([['auto', 'Otomatis'], ['on', 'Selalu'], ['off', 'Tidak']], S.finger, v => { S.finger = v; AV.saveSettings(); })),
        h('p', { class: 'muted sm' }, 'Otomatis: jari menggambar sampai stylus (mis. Apple Pencil) terdeteksi; setelah itu jari hanya menggeser dan mencubit untuk zoom.'),
        h('div', { class: 'opt-row' }, h('span', { class: 'opt-l' }, 'Posisi toolbar'), AV.seg([['top', 'Atas'], ['bottom', 'Bawah']], S.toolbar, v => { S.toolbar = v; AV.saveSettings(); })),
        h('hr'),
        h('div', { class: 'row gap wrap' },
          h('button', { class: 'btn', onclick: () => AV.io.backupAll().catch(err => AV.toast('Cadangan gagal: ' + err.message)) }, AV.icon('download', 18), 'Cadangkan semua'),
          h('button', { class: 'btn', onclick: async () => { const f = await AV.pickFile('.averroes,.json'); try { await AV.io.importNative(f[0], null); this.refresh(); } catch (err) { AV.toast('Gagal memulihkan: ' + err.message); } } }, AV.icon('upload', 18), 'Pulihkan dari cadangan')),
        usage,
        h('p', { class: 'muted sm' }, 'Averroes Notes menyimpan semua catatan di perangkat ini (tanpa akun, tanpa server). Cadangkan secara berkala supaya aman.'));
      AV.dialog({ title: 'Pengaturan', body, actions: [{ label: 'Selesai', primary: true }] });
    }
  }
  AV.Library = Library;
})();
