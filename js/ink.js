/* Averroes Notes — mesin tinta: model objek, geometri, templat kertas, render */
'use strict';
(function () {
  const AV = window.AV, h = AV.h;
  const ink = (AV.ink = {});

  const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';
  const FAMS = {
    sans: FONT,
    serif: 'Georgia, "Times New Roman", serif',
    mono: 'ui-monospace, "Cascadia Mono", Consolas, Menlo, monospace',
    hand: '"Segoe Print", "Bradley Hand", "Chalkboard SE", "Comic Sans MS", cursive',
  };
  const EMOJI = '"Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
  const LH = 1.35;
  ink.FAMS = FAMS;
  ink.LH = LH;

  /* ukuran kertas dalam px logis (96 dpi), potret */
  ink.SIZES = { a4: [794, 1123, 'A4'], letter: [816, 1056, 'Letter'], a5: [559, 794, 'A5'], wide: [720, 1280, 'Layar 16:9'] };
  ink.PAPERS = {
    white: { name: 'Putih', bg: '#ffffff', line: '#cfd8e3', strong: '#9eadc0', text: '#8a97a8', margin: '#efb1ab' },
    cream: { name: 'Krem', bg: '#fbf5e6', line: '#ddd0b0', strong: '#c4b388', text: '#a2946e', margin: '#e8b3a2' },
    dark: { name: 'Gelap', bg: '#1f1f1f', line: '#3a3a3a', strong: '#5a5a5a', text: '#7d7d7d', margin: '#6b3b37', dark: true },
  };
  ink.TEMPLATES = [
    ['blank', 'Polos'], ['ruled', 'Bergaris'], ['narrow', 'Garis rapat'], ['grid', 'Kotak'], ['dots', 'Titik'],
    ['cornell', 'Cornell'], ['kajian', 'Catatan Kajian'], ['weekly', 'Planner Mingguan'], ['daily', 'Agenda Harian'],
    ['todo', 'Daftar Tugas'], ['music', 'Not Balok'],
  ];

  /* ---------- templat kertas ---------- */
  ink.drawTemplate = function (ctx, tpl, w, h, paperKey, lw = 1) {
    const P = ink.PAPERS[paperKey] || ink.PAPERS.white;
    ctx.save();
    ctx.fillStyle = P.bg;
    ctx.fillRect(0, 0, w, h);
    ctx.lineWidth = lw;
    ctx.strokeStyle = P.line;
    ctx.fillStyle = P.text;
    ctx.textBaseline = 'alphabetic';
    const hl = (y, x1 = 0, x2 = w) => { ctx.beginPath(); ctx.moveTo(x1, y); ctx.lineTo(x2, y); ctx.stroke(); };
    const vl = (x, y1 = 0, y2 = h) => { ctx.beginPath(); ctx.moveTo(x, y1); ctx.lineTo(x, y2); ctx.stroke(); };
    const label = (t, x, y, size = 11, bold) => { ctx.font = (bold ? '600 ' : '') + size + 'px ' + FONT; ctx.fillText(t, x, y); };
    const strong = () => { ctx.strokeStyle = P.strong; ctx.lineWidth = lw * 1.2; };
    const soft = () => { ctx.strokeStyle = P.line; ctx.lineWidth = lw; };
    const box = (x, y, bw, bh) => { ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, bw, bh, 6) : ctx.rect(x, y, bw, bh); ctx.stroke(); };
    const m = Math.round(w * 0.05);
    switch (tpl) {
      case 'ruled':
      case 'narrow': {
        const gap = tpl === 'ruled' ? 32 : 24;
        for (let y = 96; y < h - 32; y += gap) hl(y);
        ctx.strokeStyle = P.margin; vl(Math.round(w * 0.1));
        break;
      }
      case 'grid': {
        const g = 24, x0 = (w % g) / 2, y0 = (h % g) / 2;
        for (let x = x0; x <= w; x += g) vl(x);
        for (let y = y0; y <= h; y += g) hl(y);
        break;
      }
      case 'dots': {
        const g = 24, x0 = (w % g) / 2 + g / 2, y0 = (h % g) / 2 + g / 2;
        ctx.fillStyle = P.strong;
        for (let y = y0; y < h; y += g) for (let x = x0; x < w; x += g) { ctx.beginPath(); ctx.arc(x, y, 1.1 * lw, 0, 7); ctx.fill(); }
        break;
      }
      case 'cornell': {
        const top = 92, cue = Math.round(w * 0.3), sum = Math.round(h * 0.8);
        for (let y = top + 44; y < sum - 8; y += 30) hl(y, cue + 12, w - m);
        strong(); hl(top, m, w - m); vl(cue, top, sum); hl(sum, m, w - m);
        label('Topik', m, 44, 11, true); label('Tanggal', w - m - 190, 44, 11, true);
        soft(); hl(66, m, w - m - 210); hl(66, w - m - 190, w - m);
        label('Kata kunci / pertanyaan', m, top + 20, 10.5, true);
        label('Catatan', cue + 14, top + 20, 10.5, true);
        label('Ringkasan', m, sum + 20, 10.5, true);
        break;
      }
      case 'kajian': {
        const top = 48, hw = (w - m * 2 - 16) / 2, bot = h - 228;
        const field = (t, x, y) => { label(t, x, y, 10.5, true); hl(y + 26, x, x + hw); };
        field('Tema', m, top); field('Pemateri', m + hw + 16, top);
        field('Tanggal', m, top + 52); field('Tempat', m + hw + 16, top + 52);
        for (let y = top + 132; y < bot - 12; y += 30) hl(y, m, w - m);
        strong();
        box(m, bot, hw, 180); box(m + hw + 16, bot, hw, 180);
        label('Poin penting', m + 12, bot + 22, 10.5, true);
        label('Amalan / tindak lanjut', m + hw + 28, bot + 22, 10.5, true);
        break;
      }
      case 'weekly': {
        const top = 96, days = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Ahad', 'Catatan'];
        const cw = (w - m * 2 - 14) / 2, ch = (h - top - m - 42) / 4;
        label('Minggu ini', m, 56, 22, true);
        hl(72, m, w - m);
        strong();
        days.forEach((d, i) => {
          const x = m + (i % 2) * (cw + 14), y = top + Math.floor(i / 2) * (ch + 14);
          box(x, y, cw, ch);
          label(d, x + 12, y + 22, 11, true);
        });
        break;
      }
      case 'daily': {
        const top = 96, split = Math.round(w * 0.56);
        label('Agenda hari ini', m, 56, 22, true);
        hl(72, m, w - m);
        const rows = 18, rh = (h - top - m) / rows;
        for (let i = 0; i < rows; i++) {
          const y = top + i * rh;
          label(String(5 + i).padStart(2, '0') + '.00', m, y + 15, 10);
          hl(y + rh, m + 44, split - 16);
        }
        strong(); vl(split, top, h - m);
        label('Prioritas', split + 16, top + 14, 11, true);
        soft();
        for (let i = 0; i < 3; i++) { const y = top + 36 + i * 34; ctx.strokeRect(split + 16, y, 14, 14); hl(y + 16, split + 40, w - m); }
        label('Catatan', split + 16, top + 172, 11, true);
        for (let y = top + 206; y < h - m; y += 30) hl(y, split + 16, w - m);
        break;
      }
      case 'todo': {
        label('Daftar tugas', m, 56, 22, true);
        hl(72, m, w - m);
        for (let y = 108; y < h - m; y += 36) { ctx.strokeRect(m, y - 15, 15, 15); hl(y + 2, m + 28, w - m); }
        break;
      }
      case 'music': {
        for (let y = 96; y + 40 < h - m; y += 104) for (let i = 0; i < 5; i++) hl(y + i * 10, m, w - m);
        break;
      }
    }
    ctx.restore();
  };

  /* kisi pilihan templat (dipakai di dialog buku baru & tambah halaman) */
  AV.tplGrid = (cur, paper, onPick) => {
    const g = h('div', { class: 'tpl-grid' });
    for (const [id, name] of ink.TEMPLATES) {
      const cv = h('canvas', { width: 120, height: 170 });
      const ctx = cv.getContext('2d');
      ctx.scale(120 / 794, 120 / 794);
      ink.drawTemplate(ctx, id, 794, 1123, paper, 4);
      g.append(h('button', {
        class: 'tpl' + (id === cur ? ' on' : ''), type: 'button',
        onclick: e => { for (const b of g.children) b.classList.toggle('on', b === e.currentTarget); onPick(id); },
      }, cv, h('span', null, name)));
    }
    return g;
  };

  /* ---------- teks ---------- */
  const mctx = document.createElement('canvas').getContext('2d');
  const wrapCache = new WeakMap();
  ink.fontOf = o => (o.bold ? '600 ' : '') + (o.fs || 15) + 'px ' + (FAMS[o.font] || FONT);
  function wrap(text, maxW, font) {
    mctx.font = font;
    const out = [];
    for (const para of String(text).split('\n')) {
      if (!para) { out.push(''); continue; }
      let line = '';
      for (const tok of para.split(/(\s+)/)) {
        if (!tok) continue;
        if (mctx.measureText(line + tok).width <= maxW || !line) {
          if (mctx.measureText(tok).width > maxW && !line.trim()) {
            for (const ch of tok) { if (mctx.measureText(line + ch).width > maxW && line) { out.push(line); line = ''; } line += ch; }
          } else line += tok;
        } else { out.push(line.replace(/\s+$/, '')); line = /^\s+$/.test(tok) ? '' : tok; }
      }
      out.push(line);
    }
    return out;
  }
  ink.lines = o => {
    let l = wrapCache.get(o);
    if (!l) { l = wrap(o.text || '', o.t === 'st' ? o.w - 24 : o.w, ink.fontOf(o)); wrapCache.set(o, l); }
    return l;
  };
  /* rapatkan lebar kotak teks ke isi */
  ink.fitText = o => {
    mctx.font = ink.fontOf(o);
    let mw = 0;
    for (const l of wrap(o.text || '', o.w, ink.fontOf(o))) mw = Math.max(mw, mctx.measureText(l).width);
    return { ...o, w: Math.max(24, Math.min(o.w, Math.ceil(mw) + 6)) };
  };

  /* ---------- geometri ---------- */
  const bbCache = new WeakMap();
  ink.bbox = o => { let b = bbCache.get(o); if (!b) { b = calcBB(o); bbCache.set(o, b); } return b; };
  function calcBB(o) {
    switch (o.t) {
      case 's': {
        const p = o.pts;
        let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity;
        for (let i = 0; i < p.length; i += 3) { if (p[i] < a) a = p[i]; if (p[i] > c) c = p[i]; if (p[i + 1] < b) b = p[i + 1]; if (p[i + 1] > d) d = p[i + 1]; }
        const pad = o.size * (o.pen === 'brush' ? 1.1 : 0.75);
        return { x: a - pad, y: b - pad, w: c - a + pad * 2, h: d - b + pad * 2 };
      }
      case 'sh':
      case 'tp': {
        const pad = o.size / 2 + (o.kind === 'arrow' ? Math.max(8, o.size * 3) : 0);
        const x = Math.min(o.x1, o.x2), y = Math.min(o.y1, o.y2);
        return { x: x - pad, y: y - pad, w: Math.abs(o.x2 - o.x1) + pad * 2, h: Math.abs(o.y2 - o.y1) + pad * 2 };
      }
      case 'tx': return { x: o.x, y: o.y, w: o.w, h: Math.max(1, ink.lines(o).length) * o.fs * LH };
      case 'el': return { x: o.x, y: o.y, w: o.s, h: o.s };
      default: return { x: o.x, y: o.y, w: o.w, h: o.h };
    }
  }
  ink.union = (objs, pad = 0) => {
    let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity;
    for (const o of objs) { const r = ink.bbox(o); a = Math.min(a, r.x); b = Math.min(b, r.y); c = Math.max(c, r.x + r.w); d = Math.max(d, r.y + r.h); }
    if (a === Infinity) return { x: 0, y: 0, w: 0, h: 0 };
    return { x: a - pad, y: b - pad, w: c - a + pad * 2, h: d - b + pad * 2 };
  };
  const r2 = v => Math.round(v * 100) / 100;
  ink.r2 = r2;
  ink.clone = o => ({ ...o, id: AV.uid() });
  ink.translate = (o, dx, dy) => {
    switch (o.t) {
      case 's': { const p = o.pts.slice(); for (let i = 0; i < p.length; i += 3) { p[i] = r2(p[i] + dx); p[i + 1] = r2(p[i + 1] + dy); } return { ...o, pts: p }; }
      case 'sh': case 'tp': return { ...o, x1: o.x1 + dx, y1: o.y1 + dy, x2: o.x2 + dx, y2: o.y2 + dy };
      default: return { ...o, x: o.x + dx, y: o.y + dy };
    }
  };
  ink.scale = (o, ax, ay, k) => {
    const sx = x => ax + (x - ax) * k, sy = y => ay + (y - ay) * k;
    switch (o.t) {
      case 's': { const p = o.pts.slice(); for (let i = 0; i < p.length; i += 3) { p[i] = r2(sx(p[i])); p[i + 1] = r2(sy(p[i + 1])); } return { ...o, pts: p, size: o.size * k }; }
      case 'sh': case 'tp': return { ...o, x1: sx(o.x1), y1: sy(o.y1), x2: sx(o.x2), y2: sy(o.y2), size: o.size * k };
      case 'tx': return { ...o, x: sx(o.x), y: sy(o.y), w: o.w * k, mw: (o.mw || o.w) * k, fs: o.fs * k };
      case 'st': return { ...o, x: sx(o.x), y: sy(o.y), w: o.w * k, h: o.h * k, fs: (o.fs || 15) * k };
      case 'el': return { ...o, x: sx(o.x), y: sy(o.y), s: o.s * k };
      default: return { ...o, x: sx(o.x), y: sy(o.y), w: o.w * k, h: o.h * k };
    }
  };
  ink.recolor = (o, color) => (o.t === 'im' || o.t === 'el' ? o : { ...o, color });

  function distSeg(px, py, ax, ay, bx, by) {
    const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
    let t = l2 ? ((px - ax) * dx + (py - ay) * dy) / l2 : 0;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    return Math.hypot(px - ax - dx * t, py - ay - dy * t);
  }
  function shapePts(o) {
    const x1 = Math.min(o.x1, o.x2), x2 = Math.max(o.x1, o.x2), y1 = Math.min(o.y1, o.y2), y2 = Math.max(o.y1, o.y2);
    const cx = (x1 + x2) / 2, cy = (y1 + y2) / 2;
    if (o.kind === 'tri') return [cx, y1, x2, y2, x1, y2];
    if (o.kind === 'diamond') return [cx, y1, x2, cy, cx, y2, x1, cy];
    return [x1, y1, x2, y1, x2, y2, x1, y2];
  }
  /* apakah titik (x,y) dengan radius r mengenai objek */
  ink.hit = (o, x, y, r) => {
    const b = ink.bbox(o);
    if (x < b.x - r || x > b.x + b.w + r || y < b.y - r || y > b.y + b.h + r) return false;
    if (o.t === 's') {
      const p = o.pts, rr = r + o.size / 2;
      if (p.length === 3) return Math.hypot(x - p[0], y - p[1]) <= rr;
      for (let i = 3; i < p.length; i += 3) if (distSeg(x, y, p[i - 3], p[i - 2], p[i], p[i + 1]) <= rr) return true;
      return false;
    }
    if (o.t === 'tp') return distSeg(x, y, o.x1, o.y1, o.x2, o.y2) <= r + o.size / 2;
    if (o.t === 'sh') {
      const rr = r + o.size / 2 + 2;
      if (o.kind === 'line' || o.kind === 'arrow') return distSeg(x, y, o.x1, o.y1, o.x2, o.y2) <= rr;
      if (o.fill) return true;
      if (o.kind === 'ellipse') {
        const rx = Math.abs(o.x2 - o.x1) / 2 || 1, ry = Math.abs(o.y2 - o.y1) / 2 || 1;
        const d = Math.hypot((x - (o.x1 + o.x2) / 2) / rx, (y - (o.y1 + o.y2) / 2) / ry);
        return Math.abs(d - 1) * Math.min(rx, ry) <= rr;
      }
      const q = shapePts(o), n = q.length;
      for (let i = 0; i < n; i += 2) if (distSeg(x, y, q[i], q[i + 1], q[(i + 2) % n], q[(i + 3) % n]) <= rr) return true;
      return false;
    }
    return true;
  };
  function inPolyPt(x, y, P) {
    let c = false;
    for (let i = 0, j = P.length - 2; i < P.length; j = i, i += 2) {
      if ((P[i + 1] > y) !== (P[j + 1] > y) && x < ((P[j] - P[i]) * (y - P[i + 1])) / (P[j + 1] - P[i + 1]) + P[i]) c = !c;
    }
    return c;
  }
  ink.inPoly = (o, P) => {
    if (o.t === 's') {
      const p = o.pts, n = p.length / 3;
      let k = 0;
      for (let i = 0; i < p.length; i += 3) if (inPolyPt(p[i], p[i + 1], P)) k++;
      return k >= n * 0.6;
    }
    const b = ink.bbox(o);
    return inPolyPt(b.x + b.w / 2, b.y + b.h / 2, P);
  };

  /* hapus sebagian goresan di sekitar ruas (a→b) radius r; null bila tak tersentuh */
  ink.erasePartial = (s, ax, ay, bx, by, r) => {
    const b = ink.bbox(s);
    if (Math.max(ax, bx) + r < b.x || Math.min(ax, bx) - r > b.x + b.w || Math.max(ay, by) + r < b.y || Math.min(ay, by) - r > b.y + b.h) return null;
    const src = s.pts, n = src.length / 3, rr = r + s.size * 0.3;
    if (n === 1) return distSeg(src[0], src[1], ax, ay, bx, by) < rr ? [] : null;
    let any = false;
    for (let i = 3; i < src.length && !any; i += 3) {
      // uji kasar: adakah ruas goresan yang dekat dengan ruas penghapus
      const mx = (src[i - 3] + src[i]) / 2, my = (src[i - 2] + src[i + 1]) / 2, half = Math.hypot(src[i] - src[i - 3], src[i + 1] - src[i - 2]) / 2;
      if (distSeg(mx, my, ax, ay, bx, by) < rr + half) any = true;
    }
    if (!any) return null;
    const step = Math.max(1.5, r * 0.5), d = [];
    for (let i = 0; i < n; i++) {
      const x = src[i * 3], y = src[i * 3 + 1], p = src[i * 3 + 2];
      d.push(x, y, p);
      if (i < n - 1) {
        const x2 = src[i * 3 + 3], y2 = src[i * 3 + 4], p2 = src[i * 3 + 5];
        const k = Math.floor(Math.hypot(x2 - x, y2 - y) / step);
        for (let j = 1; j <= k; j++) { const t = j / (k + 1); d.push(r2(x + (x2 - x) * t), r2(y + (y2 - y) * t), r2(p + (p2 - p) * t)); }
      }
    }
    const out = [];
    let cur = [], touched = false;
    for (let i = 0; i < d.length; i += 3) {
      if (distSeg(d[i], d[i + 1], ax, ay, bx, by) < rr) { touched = true; if (cur.length >= 6) out.push(cur); cur = []; }
      else cur.push(d[i], d[i + 1], d[i + 2]);
    }
    if (cur.length >= 6) out.push(cur);
    if (!touched) return null;
    return out.map(pts => ({ ...s, id: AV.uid(), pts }));
  };

  /* kenali garis / persegi / elips dari goresan tangan ("gambar lalu tahan") */
  ink.recognize = (s, lineOnly) => {
    const p = s.pts, n = p.length / 3;
    if (n < 6) return null;
    let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity, L = 0;
    for (let i = 0; i < p.length; i += 3) {
      a = Math.min(a, p[i]); c = Math.max(c, p[i]); b = Math.min(b, p[i + 1]); d = Math.max(d, p[i + 1]);
      if (i) L += Math.hypot(p[i] - p[i - 3], p[i + 1] - p[i - 2]);
    }
    const w = c - a, hh = d - b;
    if (Math.hypot(w, hh) < 24) return null;
    const ex = p[p.length - 3], ey = p[p.length - 2], D = Math.hypot(ex - p[0], ey - p[1]);
    const base = { id: s.id, t: 'sh', color: s.color, size: s.size, fill: false, ts: s.ts };
    if (D > L * 0.93) return { ...base, kind: 'line', x1: p[0], y1: p[1], x2: ex, y2: ey };
    if (lineOnly || D > L * 0.22 || w < 12 || hh < 12) return null;
    const cx = (a + c) / 2, cy = (b + d) / 2, rx = w / 2, ry = hh / 2, mr = Math.min(rx, ry);
    let eErr = 0, rErr = 0;
    for (let i = 0; i < p.length; i += 3) {
      const x = p[i], y = p[i + 1];
      eErr += Math.abs(Math.hypot((x - cx) / rx, (y - cy) / ry) - 1);
      rErr += Math.min(Math.abs(x - a), Math.abs(x - c), Math.abs(y - b), Math.abs(y - d)) / mr;
    }
    eErr /= n; rErr /= n;
    if (Math.min(eErr, rErr) > 0.22) return null;
    return { ...base, kind: rErr < eErr * 0.85 ? 'rect' : 'ellipse', x1: a, y1: b, x2: c, y2: d };
  };

  /* ---------- render objek ---------- */
  const wf = (s, pr) => (s.pen === 'brush' ? 0.15 + pr * 1.9 : 0.4 + pr * 1.05);
  function drawStroke(ctx, s, env) {
    const p = s.pts, n = p.length / 3;
    ctx.save();
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.strokeStyle = s.color; ctx.fillStyle = s.color;
    const hl = s.tool === 'hl';
    if (hl) { ctx.globalAlpha *= 0.42; if (!env || !env.dark) ctx.globalCompositeOperation = 'multiply'; }
    const flat = hl || s.pen === 'ball';
    if (n === 1) {
      ctx.beginPath(); ctx.arc(p[0], p[1], Math.max(0.5, (flat ? s.size : s.size * wf(s, p[2])) / 2), 0, 7); ctx.fill();
    } else if (flat) {
      ctx.lineWidth = s.size;
      ctx.beginPath(); ctx.moveTo(p[0], p[1]);
      for (let i = 1; i < n - 1; i++) ctx.quadraticCurveTo(p[i * 3], p[i * 3 + 1], (p[i * 3] + p[i * 3 + 3]) / 2, (p[i * 3 + 1] + p[i * 3 + 4]) / 2);
      ctx.lineTo(p[(n - 1) * 3], p[(n - 1) * 3 + 1]);
      ctx.stroke();
    } else {
      let px = p[0], py = p[1];
      for (let i = 1; i < n; i++) {
        const x = p[i * 3], y = p[i * 3 + 1], last = i === n - 1;
        const ex = last ? x : (x + p[i * 3 + 3]) / 2, ey = last ? y : (y + p[i * 3 + 4]) / 2;
        ctx.lineWidth = Math.max(0.35, s.size * wf(s, (p[i * 3 - 1] + p[i * 3 + 2]) / 2));
        ctx.beginPath(); ctx.moveTo(px, py);
        if (last) ctx.lineTo(ex, ey); else ctx.quadraticCurveTo(x, y, ex, ey);
        ctx.stroke();
        px = ex; py = ey;
      }
    }
    ctx.restore();
  }
  function drawShape(ctx, o) {
    ctx.save();
    ctx.strokeStyle = o.color; ctx.fillStyle = o.color;
    ctx.lineWidth = o.size; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath();
    if (o.kind === 'line' || o.kind === 'arrow') {
      ctx.moveTo(o.x1, o.y1); ctx.lineTo(o.x2, o.y2);
      if (o.kind === 'arrow') {
        const a = Math.atan2(o.y2 - o.y1, o.x2 - o.x1), l = Math.max(10, o.size * 4);
        ctx.moveTo(o.x2 - l * Math.cos(a - 0.45), o.y2 - l * Math.sin(a - 0.45)); ctx.lineTo(o.x2, o.y2);
        ctx.lineTo(o.x2 - l * Math.cos(a + 0.45), o.y2 - l * Math.sin(a + 0.45));
      }
    } else if (o.kind === 'ellipse') {
      ctx.ellipse((o.x1 + o.x2) / 2, (o.y1 + o.y2) / 2, Math.abs(o.x2 - o.x1) / 2, Math.abs(o.y2 - o.y1) / 2, 0, 0, Math.PI * 2);
    } else {
      const q = shapePts(o);
      ctx.moveTo(q[0], q[1]);
      for (let i = 2; i < q.length; i += 2) ctx.lineTo(q[i], q[i + 1]);
      ctx.closePath();
    }
    if (o.fill && o.kind !== 'line' && o.kind !== 'arrow') { const g = ctx.globalAlpha; ctx.globalAlpha = g * 0.2; ctx.fill(); ctx.globalAlpha = g; }
    ctx.stroke();
    ctx.restore();
  }
  function drawTape(ctx, o) {
    ctx.save();
    if (o.open) ctx.globalAlpha *= 0.16;
    ctx.lineCap = 'butt';
    ctx.strokeStyle = o.color; ctx.lineWidth = o.size;
    ctx.beginPath(); ctx.moveTo(o.x1, o.y1); ctx.lineTo(o.x2, o.y2); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,.38)'; ctx.lineWidth = o.size * 0.42;
    ctx.setLineDash([o.size * 0.45, o.size * 0.45]);
    ctx.beginPath(); ctx.moveTo(o.x1, o.y1); ctx.lineTo(o.x2, o.y2); ctx.stroke();
    ctx.restore();
  }
  function drawText(ctx, o) {
    ctx.save();
    ctx.font = ink.fontOf(o); ctx.fillStyle = o.color; ctx.textBaseline = 'middle';
    const lh = o.fs * LH;
    ink.lines(o).forEach((l, i) => ctx.fillText(l, o.x, o.y + i * lh + lh / 2));
    ctx.restore();
  }
  function drawSticky(ctx, o) {
    const fs = o.fs || 15, f = Math.min(18, o.w * 0.14);
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,.22)'; ctx.shadowBlur = 10; ctx.shadowOffsetY = 3;
    ctx.fillStyle = o.color;
    ctx.beginPath();
    ctx.moveTo(o.x, o.y); ctx.lineTo(o.x + o.w, o.y); ctx.lineTo(o.x + o.w, o.y + o.h - f); ctx.lineTo(o.x + o.w - f, o.y + o.h); ctx.lineTo(o.x, o.y + o.h);
    ctx.closePath(); ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.fillStyle = 'rgba(0,0,0,.12)';
    ctx.beginPath(); ctx.moveTo(o.x + o.w, o.y + o.h - f); ctx.lineTo(o.x + o.w - f, o.y + o.h - f); ctx.lineTo(o.x + o.w - f, o.y + o.h); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.rect(o.x, o.y, o.w, o.h); ctx.clip();
    ctx.font = ink.fontOf(o); ctx.fillStyle = '#26221a'; ctx.textBaseline = 'middle';
    const lh = fs * LH, pad = 12 * (fs / 15);
    ink.lines(o).forEach((l, i) => ctx.fillText(l, o.x + pad, o.y + pad + i * lh + lh / 2));
    ctx.restore();
  }
  ink.draw = (ctx, o, env) => {
    switch (o.t) {
      case 's': return drawStroke(ctx, o, env);
      case 'sh': return drawShape(ctx, o);
      case 'tp': return drawTape(ctx, o);
      case 'tx': return drawText(ctx, o);
      case 'st': return drawSticky(ctx, o);
      case 'im': {
        const im = env && env.img && env.img(o.asset);
        if (im) ctx.drawImage(im, o.x, o.y, o.w, o.h);
        else { ctx.save(); ctx.fillStyle = 'rgba(128,128,128,.18)'; ctx.fillRect(o.x, o.y, o.w, o.h); ctx.restore(); }
        return;
      }
      case 'el':
        ctx.save();
        ctx.font = o.s * 0.84 + 'px ' + EMOJI; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#111';
        ctx.fillText(o.glyph, o.x + o.s / 2, o.y + o.s / 2 + o.s * 0.05);
        ctx.restore();
    }
  };

  /* render satu halaman penuh ke ctx (transform sudah diatur pemanggil) */
  ink.renderPage = (ctx, page, env = {}) => {
    const P = ink.PAPERS[page.paper] || ink.PAPERS.white;
    if (!page.inf) {
      ink.drawTemplate(ctx, page.tpl, page.w, page.h, page.paper);
      if (page.bg) { const im = env.img && env.img(page.bg); if (im) ctx.drawImage(im, 0, 0, page.w, page.h); }
    }
    const e = { dark: !!P.dark && !page.inf, img: env.img }, v = env.view;
    for (const o of page.objs) {
      if (env.skip && env.skip.has(o.id)) continue;
      if (v) { const b = ink.bbox(o); if (b.x > v.x + v.w || b.x + b.w < v.x || b.y > v.y + v.h || b.y + b.h < v.y) continue; }
      if (env.dim && env.dim(o)) { ctx.save(); ctx.globalAlpha = 0.16; ink.draw(ctx, o, e); ctx.restore(); }
      else ink.draw(ctx, o, e);
    }
  };
  ink.textOf = page => page.objs.filter(o => (o.t === 'tx' || o.t === 'st') && o.text).map(o => o.text).join('\n');
  ink.assetsOf = page => { const a = []; if (page.bg) a.push(page.bg); for (const o of page.objs) if (o.t === 'im') a.push(o.asset); return a; };
})();
