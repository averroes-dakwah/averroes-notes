/* Averroes Notes — kerangka: rute, buka dokumen, contoh awal */
'use strict';
(function () {
  const AV = window.AV, ink = AV.ink, store = AV.store;
  const root = document.getElementById('app');
  let view = null, token = 0;

  function parse() {
    const p = location.hash.replace(/^#\/?/, '').split('/');
    if (p[0] === 'd' && p[1]) return { view: 'doc', id: p[1] };
    if (p[0] === 'f' && p[1] && AV.items.get(p[1]) && !store.isTrashed(AV.items.get(p[1]))) return { view: 'docs', folder: p[1] };
    if (['fav', 'search', 'trash'].includes(p[0])) return { view: p[0] };
    return { view: 'docs', folder: null };
  }
  async function go() {
    const my = ++token, r = parse();
    AV.closePops();
    for (const m of document.querySelectorAll('.modal-back')) m.remove();
    if (view) { const v = view; view = null; try { await v.destroy(); } catch (e) { console.error(e); } }
    if (my !== token) return;
    root.replaceChildren();
    if (r.view === 'doc') {
      const item = AV.items.get(r.id);
      const doc = item && !store.isTrashed(item) ? await AV.db.get('content', r.id) : null;
      if (my !== token) return;
      if (!doc) { AV.toast('Dokumen tidak ditemukan'); location.hash = '#/'; return; }
      const V = { notebook: AV.Editor, whiteboard: AV.Editor, text: AV.TextDoc, study: AV.Study }[item.kind];
      document.title = item.name + ' — Averroes Notes';
      view = new V(root, item, doc);
    } else {
      document.title = 'Averroes Notes';
      view = new AV.Library(root, r);
    }
  }

  /* buku contoh saat pertama kali dibuka */
  async function seed() {
    const [w, hh] = ink.SIZES.a4, now = Date.now();
    const T = (x, y, text, fs, extra) => ink.fitText({ id: AV.uid(), t: 'tx', x, y, w: 620, mw: 620, text, fs, color: '#111111', font: 'sans', ts: now, ...extra });
    const wave = (x1, x2, y, amp) => { const p = []; for (let x = x1; x <= x2; x += 6) p.push(x, +(y + Math.sin((x - x1) / 26) * amp).toFixed(2), 0.5 + 0.35 * Math.sin((x - x1) / 40)); return p; };
    const objs = [
      { id: AV.uid(), t: 's', tool: 'hl', color: '#ffe14d', size: 20, pts: [96, 86, 0.5, 318, 86, 0.5], ts: now },
      T(96, 60, 'Selamat datang di Averroes Notes', 30, { bold: true }),
      { id: AV.uid(), t: 's', tool: 'pen', pen: 'fountain', color: '#E63B2E', size: 2.6, pts: wave(96, 420, 116, 3), ts: now },
      T(96, 150, 'Buku ini contoh — coret-coret saja, lalu buang kalau sudah tidak perlu.', 16, { color: '#4b5563' }),
      T(96, 214, '✍️  Pena, stabilo, penghapus — pilih di toolbar atas. Ketuk alat yang sedang aktif untuk membuka opsinya (jenis pena, mode penghapus, dll).', 16),
      T(96, 290, '⬜  Gambar garis/lingkaran/kotak lalu TAHAN sebentar: coretan dirapikan jadi bentuk sempurna.', 16),
      T(96, 350, '🪢  Laso: lingkari coretan untuk memindah, mengubah ukuran, mewarnai, menyalin, atau menyimpannya sebagai elemen.', 16),
      T(96, 426, '🩹  Selotip: tutupi kata kunci, ketuk untuk membuka — cocok untuk menghafal.', 16),
      T(96, 486, '🎙️  Rekam audio sambil menulis; saat diputar, tulisan muncul mengikuti suara.', 16),
      T(96, 546, '📄  Tombol + menambah halaman: bergaris, kotak, Cornell, Catatan Kajian, planner, atau impor PDF untuk dicoret.', 16),
      T(96, 622, '👆  Di iPad: Apple Pencil menulis, satu jari menggeser, dua jari mencubit untuk zoom.', 16),
      { id: AV.uid(), t: 'st', x: 520, y: 700, w: 190, h: 170, color: '#ffe98a', text: 'Catatan tempel!\nKetuk dengan alat Teks untuk mengubah isi.', fs: 15, ts: now },
      { id: AV.uid(), t: 'tp', x1: 96, y1: 760, x2: 330, y2: 760, color: '#a9d6b8', size: 26, open: false, ts: now },
      T(100, 748, 'Ketuk selotip ini 👀', 16),
      { id: AV.uid(), t: 'sh', kind: 'arrow', x1: 400, y1: 790, x2: 505, y2: 790, color: '#1d4ed8', size: 2.6, fill: false, ts: now },
      { id: AV.uid(), t: 'el', glyph: '🕌', x: 96, y: 860, s: 64, ts: now },
      { id: AV.uid(), t: 'el', glyph: '📚', x: 176, y: 860, s: 64, ts: now },
      { id: AV.uid(), t: 'el', glyph: '💡', x: 256, y: 860, s: 64, ts: now },
    ];
    // teks harus di atas stabilo & selotip harus di atas teksnya
    const tape = objs.findIndex(o => o.t === 'tp');
    const [tp] = objs.splice(tape, 1);
    objs.splice(tape + 1, 0, tp);
    await store.create('notebook', 'Mulai di sini', null, { cover: { color: '#111111', pattern: 'kisi' }, pages: 1, fav: true },
      { pages: [{ id: AV.uid(), tpl: 'ruled', paper: 'white', w, h: hh, objs }], def: { tpl: 'ruled', paper: 'white' } });
  }

  async function boot() {
    AV.applyTheme();
    try {
      await store.load();
      if (!AV.items.size && !localStorage.getItem('av-seeded')) { await seed(); localStorage.setItem('av-seeded', '1'); }
    } catch (err) {
      root.replaceChildren(AV.h('div', { class: 'empty fatal' }, AV.h('h3', null, 'Penyimpanan tidak tersedia'),
        AV.h('p', null, 'Averroes Notes butuh IndexedDB untuk menyimpan catatan. Coba keluar dari mode privat/penyamaran, atau gunakan peramban lain. (' + (err && err.message || err) + ')')));
      return;
    }
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
    window.addEventListener('hashchange', go);
    await go();
    if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) navigator.serviceWorker.register('sw.js').catch(() => {});
  }
  boot();
})();
