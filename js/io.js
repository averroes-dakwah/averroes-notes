/* Averroes Notes — impor & ekspor (PDF, gambar, berkas .averroes, cadangan) */
'use strict';
(function () {
  const AV = window.AV, ink = AV.ink;
  const CDN = 'https://cdnjs.cloudflare.com/ajax/libs/';
  const loaded = {};
  const loadScript = src => loaded[src] || (loaded[src] = new Promise((res, rej) => {
    const s = document.createElement('script');
    s.src = src; s.onload = res;
    s.onerror = () => { delete loaded[src]; s.remove(); rej(new Error('pustaka tidak bisa dimuat — perlu koneksi internet')); };
    document.head.append(s);
  }));
  const toBlob = (cv, type, q) => new Promise(res => cv.toBlob(res, type, q));
  const dataUrl = blob => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(r.error); r.readAsDataURL(blob); });
  const fromDataUrl = async url => (await fetch(url)).blob();
  const baseName = n => n.replace(/\.[^.]+$/, '');

  async function ensureAssets(pages) {
    const ids = new Set();
    for (const p of pages) for (const a of ink.assetsOf(p)) ids.add(a);
    await Promise.all([...ids].map(id => AV.assets.ready(id)));
  }
  function rasterize(page, maxPx = 6e6, maxScale = 2.5) {
    const sc = Math.min(maxScale, Math.sqrt(maxPx / (page.w * page.h)));
    const cv = document.createElement('canvas');
    cv.width = Math.round(page.w * sc); cv.height = Math.round(page.h * sc);
    const ctx = cv.getContext('2d');
    ctx.setTransform(cv.width / page.w, 0, 0, cv.height / page.h, 0, 0);
    ink.renderPage(ctx, page, { img: AV.assets.img });
    return cv;
  }
  /* papan tulis → satu "halaman" seukuran isi */
  function boardPage(page) {
    const b = ink.union(page.objs), m = 48;
    if (!page.objs.length) return { w: 800, h: 600, tpl: 'blank', paper: 'white', objs: [] };
    return { w: Math.ceil(b.w + m * 2), h: Math.ceil(b.h + m * 2), tpl: 'blank', paper: 'white', objs: page.objs.map(o => ink.translate(o, m - b.x, m - b.y)) };
  }
  const flat = doc => doc.pages.map(p => (p.inf ? boardPage(p) : p));

  AV.io = {
    thumbOf(page) {
      try {
        if (!page || page.inf) return null;
        const cv = document.createElement('canvas');
        cv.width = 240; cv.height = Math.round((240 * page.h) / page.w);
        const ctx = cv.getContext('2d');
        ctx.setTransform(240 / page.w, 0, 0, 240 / page.w, 0, 0);
        ink.renderPage(ctx, page, { img: AV.assets.img });
        return cv.toDataURL('image/jpeg', 0.72);
      } catch (e) { return null; }
    },

    /* ----- impor ----- */
    async pdfPages(file) {
      if (!window.pdfjsLib) {
        await loadScript(CDN + 'pdf.js/3.11.174/pdf.min.js');
        window.pdfjsLib.GlobalWorkerOptions.workerSrc = CDN + 'pdf.js/3.11.174/pdf.worker.min.js';
      }
      const pdf = await window.pdfjsLib.getDocument({ data: await file.arrayBuffer() }).promise;
      const pages = [];
      for (let i = 1; i <= pdf.numPages; i++) {
        AV.toast('Mengimpor PDF… halaman ' + i + ' dari ' + pdf.numPages, 0);
        const pg = await pdf.getPage(i);
        const base = pg.getViewport({ scale: 96 / 72 });
        const sc = Math.min(2, 2400 / Math.max(base.width, base.height));
        const vp = pg.getViewport({ scale: (96 / 72) * sc });
        const cv = document.createElement('canvas');
        cv.width = Math.round(vp.width); cv.height = Math.round(vp.height);
        const ctx = cv.getContext('2d');
        ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, cv.width, cv.height);
        await pg.render({ canvasContext: ctx, viewport: vp }).promise;
        const asset = await AV.assets.put(await toBlob(cv, 'image/jpeg', 0.88));
        pages.push({ id: AV.uid(), tpl: 'blank', paper: 'white', w: Math.round(base.width), h: Math.round(base.height), bg: asset, objs: [] });
      }
      AV.toast('PDF diimpor: ' + pdf.numPages + ' halaman');
      return pages;
    },
    async imagePages(files) {
      const pages = [];
      for (const f of files) {
        const asset = await AV.assets.put(f);
        if (!(await AV.assets.ready(asset))) continue;
        const im = AV.assets.img(asset), w = 794;
        pages.push({ id: AV.uid(), tpl: 'blank', paper: 'white', w, h: Math.round(AV.clamp((w * im.naturalHeight) / im.naturalWidth, 200, 4000)), bg: asset, objs: [] });
      }
      return pages;
    },
    async importFiles(files, parent) {
      let last = null;
      const imgs = [];
      for (const f of files) {
        const name = f.name.toLowerCase();
        try {
          if (name.endsWith('.pdf') || f.type === 'application/pdf') {
            const pages = await this.pdfPages(f);
            last = await AV.store.create('notebook', baseName(f.name), parent, { src: 'pdf', pages: pages.length }, { pages, def: { tpl: 'ruled', paper: 'white' } });
            last.thumb = await this.firstThumb(pages); await AV.store.save(last);
          } else if (name.endsWith('.averroes') || name.endsWith('.json')) {
            last = (await this.importNative(f, parent)) || last;
          } else if (f.type.startsWith('image/')) imgs.push(f);
          else AV.toast('Jenis berkas tidak dikenal: ' + f.name);
        } catch (err) { AV.toast('Gagal mengimpor ' + f.name + ': ' + (err && err.message || err), 5000); }
      }
      if (imgs.length) {
        const pages = await this.imagePages(imgs);
        if (pages.length) {
          last = await AV.store.create('notebook', baseName(imgs[0].name), parent, { src: 'image', pages: pages.length }, { pages, def: { tpl: 'ruled', paper: 'white' } });
          last.thumb = await this.firstThumb(pages); await AV.store.save(last);
        }
      }
      return last;
    },
    async firstThumb(pages) { await ensureAssets(pages.slice(0, 1)); return this.thumbOf(pages[0]); },

    /* ----- berkas asli .averroes ----- */
    async bundle(ids) {
      const items = [], contents = [], assets = {};
      const walk = async id => {
        const it = AV.items.get(id);
        if (!it) return;
        items.push(it);
        if (it.kind === 'folder') { for (const c of [...AV.items.values()].filter(i => i.parent === id)) await walk(c.id); return; }
        const c = await AV.db.get('content', id);
        if (c) contents.push(c);
      };
      for (const id of ids) await walk(id);
      const used = new Set();
      JSON.stringify(contents).replace(/"(?:asset|bg)":"([^"]+)"/g, (m, a) => (used.add(a), m));
      for (const a of used) { const b = await AV.assets.blob(a); if (b) assets[a] = await dataUrl(b); }
      return { app: 'averroes-notes', v: 1, exported: Date.now(), roots: ids, items, contents, assets };
    },
    async exportNative(ids, name) {
      const data = await this.bundle(ids);
      const first = AV.items.get(ids[0]);
      AV.download(new Blob([JSON.stringify(data)], { type: 'application/json' }), AV.safeName(name || (first && first.name)) + '.averroes');
    },
    async importNative(file, parent) {
      let data;
      try { data = JSON.parse(await file.text()); } catch (e) { throw new Error('bukan berkas Averroes yang valid'); }
      if (!data || data.app !== 'averroes-notes' || !Array.isArray(data.items)) throw new Error('bukan berkas Averroes yang valid');
      const idMap = new Map(), aMap = new Map();
      for (const it of data.items) idMap.set(it.id, AV.uid());
      for (const [old, url] of Object.entries(data.assets || {})) {
        if (typeof url !== 'string' || !/^data:(image|audio|video)\//.test(url)) continue;
        aMap.set(old, await AV.assets.put(await fromDataUrl(url)));
      }
      const fixAssets = v => {
        if (Array.isArray(v)) return v.map(fixAssets);
        if (v && typeof v === 'object') {
          const o = {};
          for (const k in v) o[k] = (k === 'asset' || k === 'bg') && typeof v[k] === 'string' ? aMap.get(v[k]) || v[k] : fixAssets(v[k]);
          return o;
        }
        return v;
      };
      let first = null;
      for (const c of data.contents || []) {
        if (!idMap.has(c.id)) continue;
        const nc = fixAssets(c);
        nc.id = idMap.get(c.id);
        if (typeof nc.html === 'string') nc.html = AV.sanitize(nc.html);
        await AV.db.put('content', nc);
      }
      const kinds = new Set(Object.keys(AV.KIND));
      for (const it of data.items) {
        if (!kinds.has(it.kind)) continue;
        const ni = { ...it, id: idMap.get(it.id), name: String(it.name || 'Tanpa judul').slice(0, 200), parent: idMap.get(it.parent) || parent || null, trashed: 0 };
        if (ni.thumb && !/^data:image\//.test(ni.thumb)) delete ni.thumb;
        await AV.store.save(ni);
        if (!first && (!Array.isArray(data.roots) || data.roots.includes(it.id))) first = ni;
      }
      AV.toast('Diimpor: ' + data.items.length + ' item');
      return first;
    },
    async backupAll() {
      const roots = [...AV.items.values()].filter(i => !i.parent).map(i => i.id);
      if (!roots.length) return AV.toast('Belum ada data untuk dicadangkan');
      AV.toast('Menyiapkan cadangan…', 0);
      await this.exportNative(roots, 'Cadangan Averroes Notes ' + new Date().toISOString().slice(0, 10));
      AV.toast('Cadangan diunduh');
    },

    /* ----- ekspor ----- */
    async exportPdf(item, doc) {
      AV.toast('Menyiapkan PDF…', 0);
      if (!window.jspdf) await loadScript(CDN + 'jspdf/2.5.1/jspdf.umd.min.js');
      const pages = flat(doc);
      await ensureAssets(pages);
      let pdf = null;
      for (let i = 0; i < pages.length; i++) {
        const p = pages[i], w = p.w * 0.75, hh = p.h * 0.75, o = w > hh ? 'l' : 'p';
        AV.toast('Membuat PDF… halaman ' + (i + 1) + ' dari ' + pages.length, 0);
        const data = rasterize(p).toDataURL('image/jpeg', 0.9);
        if (!pdf) pdf = new window.jspdf.jsPDF({ unit: 'pt', format: [w, hh], orientation: o, compress: true });
        else pdf.addPage([w, hh], o);
        pdf.addImage(data, 'JPEG', 0, 0, w, hh, undefined, 'FAST');
        await new Promise(r => setTimeout(r, 0));
      }
      pdf.save(AV.safeName(item.name) + '.pdf');
      AV.toast('PDF diunduh');
    },
    async exportPng(item, doc, idx) {
      const pages = flat(doc), p = pages[AV.clamp(idx || 0, 0, pages.length - 1)];
      await ensureAssets([p]);
      const blob = await toBlob(rasterize(p, 8e6, 3), 'image/png');
      AV.download(blob, AV.safeName(item.name) + (pages.length > 1 ? ' - hal ' + ((idx || 0) + 1) : '') + '.png');
    },
  };
})();
