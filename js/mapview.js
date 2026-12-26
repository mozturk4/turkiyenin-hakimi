/* Harita: gerçek il sınırlarını canvas üzerinde çizer; kamera, dokunma ve efektler burada. */
window.TH = window.TH || {};
{
  const M = TH.MAP, E = TH.E, P = E.P, ids = E.ids, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const cv = document.getElementById('map'), main = cv.getContext('2d');
  /* Zemin ve yazılar ayrı katmanda saklanır; kamera oynamadıkça yeniden çizilmez */
  const baseCv = document.createElement('canvas'), textCv = document.createElement('canvas'), gb = baseCv.getContext('2d'), gt = textCv.getContext('2d');
  let g = main, ver = 0, baseKey = '', textKey = '';
  const calm = matchMedia('(prefers-reduced-motion:reduce)');
  let W = 1, H = 1, dpr = 1, dirty = true, last = 0, fitS = .1;
  const pad = { t: 0, r: 0, b: 0, l: 0 };
  const cam = { x: M.w / 2, y: M.h / 2, s: .2 }; let fly = null;
  for (const p of M.provinces) p.path = new Path2D(p.d);
  const outline = new Path2D(M.outline), land = new Path2D(M.land), halo = new Path2D(M.halo), bl = M.borders.map(([a, b, d]) => [a, b, new Path2D(d)]);

  /* ---- Renkler: oyuncunun tonu rakiplere hiç verilmez, komşular farklı aileden seçilir ---- */
  const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const mix = (a, b, k) => { const A = hex(a), B = hex(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * k).toString(16).padStart(2, '0')).join(''); };
  let col = {}, lite = {}, deep = {}, grad = {};
  function palette(meId, ci) {
    const fam = TH.COLORS.map((c, i) => i).filter(i => i !== ci && !(ci === 2 && i === 7) && !(ci === 7 && i === 2));
    /* koyu tonlar griye değil, kendi ailesinin doygun koyusuna gider */
    const dark = ['#0090b8', '#4d12c4', '#c20080', '#e64a00', '#ffa800', '#0a35c8', '#009a46', '#cf1530'];
    const tones = [(c, f) => c, (c, f) => mix(c, '#ffffff', .24), (c, f) => mix(c, dark[f], .8), (c, f) => mix(c, '#ffffff', .12), (c, f) => mix(c, dark[f], .4), (c, f) => mix(c, '#ffffff', .34), (c, f) => mix(c, dark[f], .6)];
    const got = {}, use = {}; col = {};
    const order = [...ids].sort((a, b) => E.NB[b].length - E.NB[a].length || a - b);
    for (const id of order) {
      if (id === meId) { col[id] = TH.COLORS[ci][1]; continue; }
      let best, bs = 1e9;
      for (const f of fam) {
        let s = (use[f] || 0) * .35 + ((id * 13 + f * 7) % 5) * .05;
        for (const n of E.NB[id]) { if (got[n] === f) s += 50; for (const m of E.NB[n]) if (m !== id && got[m] === f) s += 1.2; }
        if (s < bs) { bs = s; best = f; }
      }
      got[id] = best; col[id] = tones[(use[best] = (use[best] || 0) + 1) % tones.length](TH.COLORS[best][1], best);
      const k = use[best]; if (k > 7) col[id] = mix(col[id], TH.COLORS[(best + 1) % 8][1], .1);
    }
    grad = {}; for (const i of ids) { lite[i] = mix(col[i], '#ffffff', .22); deep[i] = mix(col[i], '#5a10a0', .07); }
  }
  const fillOf = (id, o) => { const k = id + '_' + o; if (!grad[k]) { const b = P[id].b, l = g.createLinearGradient(0, b[1], 0, b[3]); l.addColorStop(0, lite[o]); l.addColorStop(.55, col[o]); l.addColorStop(1, deep[o]); grad[k] = l; } return grad[k]; };

  /* ---- Ekranda görünen durum (animasyon bitene kadar gerçek durumun gerisinde kalabilir) ---- */
  const V = { own: {}, troops: {}, sel: 0, hot: new Set(), me: 0, title: true };
  let inPath, outPath, mePath;
  function rebuild() {
    inPath = new Path2D(); outPath = new Path2D(); mePath = new Path2D();
    for (const [a, b, p] of bl) { const x = V.own[a], y = V.own[b]; (x === y ? inPath : outPath).addPath(p); if (x !== y && (x === V.me || y === V.me)) mePath.addPath(p); }
    ver++; dirty = true;
  }

  /* ---- Efektler ---- */
  let fx = [], shake = 0;
  const now = () => performance.now();
  const add = (dur, draw, delay = 0) => { fx.push({ t0: now() + delay, dur, draw }); dirty = true; };
  const sx = x => (x - cam.x) * cam.s + W / 2 + (pad.l - pad.r) / 2, sy = y => (y - cam.y) * cam.s + H / 2 + (pad.t - pad.b) / 2;
  const Q = { march: 620, wipe: 620 };
  const spark = (id, n, cols, spd, grav) => {
    if (calm.matches) return; const p = P[id], a = [...Array(n)].map(() => ({ a: Math.random() * 6.283, v: spd * (.35 + Math.random() * .65), c: cols[Math.floor(Math.random() * cols.length)], r: 2 + Math.random() * 3, w: Math.random() * 6 }));
    add(1000, (k, G) => { G.globalAlpha = 1 - k * k; for (const q of a) { const d = q.v * (1 - Math.pow(1 - k, 2)); G.save(); G.translate(sx(p.x) + Math.cos(q.a) * d, sy(p.y) + Math.sin(q.a) * d + grav * k * k); G.rotate(q.w + k * 6); G.fillStyle = q.c; G.fillRect(-q.r, -q.r * .6, q.r * 2, q.r * 1.2); G.restore(); } G.globalAlpha = 1; });
  };
  function march(src, dst, color, big, delay = 0) {
    const a = P[src], b = P[dst], n = big ? 7 : 3;
    add(Q.march, (k, G) => {
      const x0 = sx(a.x), y0 = sy(a.y), x1 = sx(b.x), y1 = sy(b.y), L = Math.hypot(x1 - x0, y1 - y0), mx = (x0 + x1) / 2, my = (y0 + y1) / 2 - Math.min(60, L * .35);
      const at = u => [(1 - u) ** 2 * x0 + 2 * u * (1 - u) * mx + u * u * x1, (1 - u) ** 2 * y0 + 2 * u * (1 - u) * my + u * u * y1];
      G.lineCap = 'round'; G.beginPath(); G.moveTo(x0, y0); for (let u = .05; u <= k; u += .05) G.lineTo(...at(u)); G.lineTo(...at(k));
      G.strokeStyle = '#2b0b5a'; G.lineWidth = big ? 9 : 5; G.stroke(); G.strokeStyle = '#fff'; G.lineWidth = big ? 5 : 2.5; G.stroke();
      for (let i = 0; i < n; i++) { const u = k - i * .07; if (u <= 0) continue; const [x, y] = at(u), r = big ? 6 : 3.5; G.beginPath(); G.arc(x, y - Math.abs(Math.sin(u * 22)) * 4, r, 0, 7); G.fillStyle = color; G.fill(); G.lineWidth = 2; G.strokeStyle = '#2b0b5a'; G.stroke(); }
    }, delay);
  }
  function ring(id, color, r = 60) { const p = P[id]; add(520, (k, G) => { G.globalAlpha = 1 - k; G.lineWidth = 7 * (1 - k) + 1; G.strokeStyle = color; G.beginPath(); G.arc(sx(p.x), sy(p.y), r * (1 - (1 - k) ** 3) + 4, 0, 7); G.stroke(); G.globalAlpha = 1; }); }
  function smoke(id, n = 9) { const p = P[id], a = [...Array(n)].map(() => [Math.random() * 60 - 30, Math.random() * 30 - 15, 8 + Math.random() * 12]); add(900, (k, G) => { G.fillStyle = '#5b4a72'; for (const q of a) { G.globalAlpha = .55 * (1 - k); G.beginPath(); G.arc(sx(p.x) + q[0] * (1 + k), sy(p.y) + q[1] - k * 34, q[2] * (.5 + k), 0, 7); G.fill(); } G.globalAlpha = 1; }); }
  function clash(id) { const p = P[id]; add(700, (k, G) => { const x = sx(p.x), y = sy(p.y), s = 16 + Math.sin(k * 40) * 3; for (const d of [-1, 1]) { G.save(); G.translate(x, y); G.rotate(d * (.75 + Math.sin(k * 26) * .22)); G.lineCap = 'round'; G.strokeStyle = '#2b0b5a'; G.lineWidth = 8; G.beginPath(); G.moveTo(0, s); G.lineTo(0, -s); G.moveTo(-6, s * .5); G.lineTo(6, s * .5); G.stroke(); G.strokeStyle = '#fff'; G.lineWidth = 4; G.stroke(); G.restore(); } }); }
  const wipes = {};
  function capture(id, o) { wipes[id] = { o, t0: now() }; dirty = true; }
  function floatText(id, txt, color) { const p = P[id]; add(1300, (k, G) => { G.globalAlpha = Math.min(1, (1 - k) * 2.5); G.font = '800 19px "Baloo 2",sans-serif'; G.textAlign = 'center'; G.lineWidth = 5; G.lineJoin = 'round'; G.strokeStyle = '#2b0b5a'; const y = sy(p.y) - 24 - 34 * (1 - (1 - k) ** 2); G.strokeText(txt, sx(p.x), y); G.fillStyle = color; G.fillText(txt, sx(p.x), y); G.globalAlpha = 1; }); }

  /* ---- Çizim ---- */
  const boats = [[700, 300, 1], [1900, 60, -1], [2900, 170, 1], [90, 1050, 1], [1250, 1580, -1], [2050, 1560, 1]];
  const seas = [['Karadeniz', 1960, 175], ['Akdeniz', 1330, 1490], ['Ege Denizi', -40, 860]];
  const fmt = n => n >= 10000 ? (n / 1000).toFixed(n < 1e5 ? 1 : 0).replace('.', ',') + 'B' : n.toLocaleString('tr-TR');
  const world = () => g.setTransform(dpr * cam.s, 0, 0, dpr * cam.s, dpr * sx(0), dpr * sy(0));

  const seen = p => sx(p.b[2]) > -20 && sx(p.b[0]) < W + 20 && sy(p.b[3]) > -20 && sy(p.b[1]) < H + 20;
  const reset = c => { g = c; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height); };

  function drawBase(px, z) {
    reset(gb); world(); g.lineJoin = g.lineCap = 'round';
    /* deniz: sığ su halkaları, komşu kara */
    g.strokeStyle = 'rgba(255,255,255,.16)'; g.lineWidth = 90; g.stroke(halo); g.lineWidth = 44; g.stroke(halo);
    g.fillStyle = '#ffe6ae'; g.fill(land); g.strokeStyle = '#fff6da'; g.lineWidth = 2 * px; g.stroke(land);
    g.font = 'italic 700 58px "Baloo 2",sans-serif'; g.textAlign = 'center'; g.fillStyle = 'rgba(255,255,255,.8)'; for (const [n, x, y] of seas) g.fillText(n, x, y);
    /* kalınlık (oyun tahtası etkisi) */
    const lift = clamp(7 * px, 8, 34); g.save(); g.translate(0, lift); g.fillStyle = '#3a1378'; g.fill(outline); g.lineWidth = 3 * px; g.strokeStyle = '#3a1378'; g.stroke(outline); g.restore();
    for (const id of ids) if (seen(P[id])) { const o = V.own[id]; g.fillStyle = fillOf(id, o); g.fill(P[id].path); g.strokeStyle = col[o]; g.lineWidth = 1.2 * px; g.stroke(P[id].path); }
    g.strokeStyle = 'rgba(43,11,90,.35)'; g.lineWidth = 1 * px; g.stroke(inPath);
    g.strokeStyle = '#2b0b5a'; g.lineWidth = 3.4 * z * px; g.stroke(outPath); g.strokeStyle = '#fff'; g.lineWidth = 1.7 * z * px; g.stroke(outPath);
    g.lineWidth = 2.6 * z * px; g.stroke(outline);
    if (V.me && !V.title) { g.strokeStyle = '#2b0b5a'; g.lineWidth = 6 * z * px; g.stroke(mePath); g.strokeStyle = '#fff'; g.lineWidth = 3.4 * z * px; g.stroke(mePath); }
  }

  function draw(t) {
    const px = 1 / cam.s, z = clamp(cam.s / .35, .55, 1.5), key = [cam.x, cam.y, cam.s, W, H, dpr, pad.t, pad.r, pad.b, pad.l, ver].join();
    if (key !== baseKey) { baseKey = key; drawBase(px, z); }
    const tk = key + V.sel + '|' + [...V.hot]; if (tk !== textKey) { textKey = tk; reset(gt); g.setTransform(dpr, 0, 0, dpr, 0, 0); labels(); }
    reset(main); let qx = 0, qy = 0; if (shake > .3) { qx = (Math.random() - .5) * shake * dpr; qy = (Math.random() - .5) * shake * dpr; shake *= .88; } else shake = 0;
    g.drawImage(baseCv, qx, qy);
    world(); g.lineJoin = g.lineCap = 'round';
    for (const [x, y, d] of boats) { const b = calm.matches ? 0 : Math.sin(t / 900 + x) * 5; g.save(); g.translate(x + b * 3 * d, y + b); g.scale(d * 1.3, 1.3); g.rotate(b * .012); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(0, -46); g.lineTo(0, -8); g.lineTo(28, -8); g.fill(); g.fillStyle = '#ffd400'; g.beginPath(); g.moveTo(-4, -40); g.lineTo(-4, -8); g.lineTo(-20, -8); g.fill(); g.fillStyle = '#ff5147'; g.beginPath(); g.moveTo(-28, -3); g.lineTo(32, -3); g.quadraticCurveTo(24, 14, 10, 14); g.lineTo(-14, 14); g.quadraticCurveTo(-25, 12, -28, -3); g.fill(); g.restore(); }
    /* fetih: yeni renk şehrin ortasından yayılır */
    for (const id in wipes) {
      const w = wipes[id], k = calm.matches ? 1 : (now() - w.t0) / Q.wipe, p = P[id];
      if (k >= 1) { V.own[id] = w.o; delete wipes[id]; rebuild(); g.fillStyle = fillOf(id, w.o); g.fill(p.path); continue; }
      const R = Math.hypot(p.b[2] - p.b[0], p.b[3] - p.b[1]); g.save(); g.clip(p.path); g.beginPath(); g.arc(p.x, p.y, R * k, 0, 7); g.fillStyle = col[w.o]; g.fill(); g.lineWidth = R * .12 * (1 - k); g.strokeStyle = '#fff'; g.stroke(); g.restore();
    }
    const pulse = calm.matches ? .5 : .5 + .5 * Math.sin(t / 260);
    g.fillStyle = `rgba(255,255,255,${.1 + .26 * pulse})`; g.strokeStyle = '#fff'; g.lineWidth = 2.4 * z * px; for (const id of V.hot) { g.fill(P[id].path); g.stroke(P[id].path); }
    if (V.sel && !wipes[V.sel]) {
      const p = P[V.sel]; g.save(); g.fillStyle = 'rgba(43,11,90,.45)'; g.fill(p.path); g.translate(0, -5 * px); g.fillStyle = fillOf(V.sel, V.own[V.sel]); g.fill(p.path);
      g.strokeStyle = '#2b0b5a'; g.lineWidth = 6.5 * px; g.stroke(p.path); g.strokeStyle = '#ffe600'; g.lineWidth = 3.6 * px; g.stroke(p.path); g.restore();
    }
    g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(textCv, qx, qy); g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const T = now(); fx = fx.filter(f => T < f.t0 + f.dur); for (const f of fx) if (T >= f.t0) { g.save(); f.draw((T - f.t0) / f.dur, g); g.restore(); }
  }

  function labels() {
    const used = [], hit = r => used.some(u => r[0] < u[2] && r[2] > u[0] && r[1] < u[3] && r[3] > u[1]);
    const pri = id => (id === V.sel ? 1e9 : 0) + (V.hot.has(id) ? 4e7 : 0) + (V.own[id] === V.me && V.me ? 2e7 : 0) + (P[id].b[2] - P[id].b[0]) * (P[id].b[3] - P[id].b[1]);
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    for (const id of [...ids].sort((a, b) => pri(b) - pri(a))) {
      const p = P[id], x = sx(p.x), y = sy(p.y) - (id === V.sel ? 5 : 0); if (x < -60 || x > W + 60 || y < -30 || y > H + 30) continue;
      const pw = (p.b[2] - p.b[0]) * cam.s, vip = id === V.sel || V.hot.has(id);
      let fs = clamp(pw / (p.n.length * .56), 0, clamp(cam.s * 44, 11, 18)); if (vip) fs = Math.max(fs, 12); if (fs < 9.5) continue;
      g.font = `800 ${fs.toFixed(1)}px "Baloo 2",sans-serif`;
      const w = g.measureText(p.n).width, badge = !V.title && fs > 10.4 && (cam.s > .2 || vip), txt = badge ? fmt(V.troops[id] || 0) : '', bh = fs * 1.12;
      const y0 = badge ? y - bh * .55 : y, r = [x - w / 2 - 1, y0 - fs * .55, x + w / 2 + 1, y0 + fs * .55 + (badge ? bh : 0)];
      if (hit(r)) continue; used.push(r);
      const cap = V.me === id && !V.title;
      g.lineWidth = fs * .3; g.strokeStyle = 'rgba(43,11,90,.92)'; g.strokeText(p.n, x, y0); g.fillStyle = '#fff'; g.fillText(p.n, x, y0);
      if (cap) { const c = fs * .7, cy = y0 - fs * .95; g.beginPath(); g.moveTo(x - c, cy + c * .5); g.lineTo(x - c * 1.1, cy - c * .5); g.lineTo(x - c * .45, cy); g.lineTo(x, cy - c * .8); g.lineTo(x + c * .45, cy); g.lineTo(x + c * 1.1, cy - c * .5); g.lineTo(x + c, cy + c * .5); g.closePath(); g.lineWidth = 3.5; g.strokeStyle = '#2b0b5a'; g.stroke(); g.fillStyle = '#ffd400'; g.fill(); }
      if (badge) {
        g.font = `800 ${(fs * .84).toFixed(1)}px Nunito,sans-serif`; const bw = g.measureText(txt).width + fs * .9, by = y0 + bh * 1.02;
        const mine = V.own[id] === V.me; g.beginPath(); g.roundRect(x - bw / 2, by - bh / 2, bw, bh, bh / 2); g.fillStyle = mine ? '#fff' : 'rgba(43,11,90,.82)'; g.fill(); g.fillStyle = mine ? '#2b0b5a' : '#fff'; g.fillText(txt, x, by + .5);
      }
    }
  }

  /* ---- Kamera ---- */
  function limits() {
    const w = W - pad.l - pad.r, h = H - pad.t - pad.b; fitS = Math.min((w - 16) / M.w, (h - 20) / (M.h + 30)); fitS = Math.max(fitS, .05);
    cam.s = clamp(cam.s, fitS * .95, 1.5);
    const mx = Math.max(0, M.w / 2 - w / 2 / cam.s * .6), my = Math.max(0, M.h / 2 - h / 2 / cam.s * .6);
    cam.x = clamp(cam.x, M.w / 2 - mx - 1, M.w / 2 + mx + 1); cam.y = clamp(cam.y, M.h / 2 - my - 1, M.h / 2 + my + 1);
  }
  function zoomAt(k, x, y) { const wx = (x - sx(0)) / cam.s, wy = (y - sy(0)) / cam.s; cam.s = clamp(cam.s * k, fitS * .95, 1.5); cam.x = wx - (x - W / 2 - (pad.l - pad.r) / 2) / cam.s; cam.y = wy - (y - H / 2 - (pad.t - pad.b) / 2) / cam.s; limits(); dirty = true; }
  function flyTo(x, y, s, ms = 520) { fly = { x0: cam.x, y0: cam.y, s0: cam.s, x, y, s: clamp(s, fitS, 1.5), t0: now(), ms: calm.matches ? 1 : ms }; dirty = true; }
  function resize() { const r = cv.getBoundingClientRect(); if (!r.width) return; W = r.width; H = r.height; dpr = Math.min(2, devicePixelRatio || 1); for (const c of [cv, baseCv, textCv]) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); } baseKey = textKey = ''; limits(); dirty = true; }
  const ro = new ResizeObserver(resize); ro.observe(cv);

  function hitTest(x, y, slack = 16) {
    const wx = (x - sx(0)) / cam.s, wy = (y - sy(0)) / cam.s; g.setTransform(1, 0, 0, 1, 0, 0);
    for (const id of ids) { const b = P[id].b; if (wx >= b[0] - 60 && wx <= b[2] + 60 && wy >= b[1] - 60 && wy <= b[3] + 60 && g.isPointInPath(P[id].path, wx, wy)) return id; }
    let best = 0, bd = slack / cam.s; for (const id of ids) { const d = Math.hypot(P[id].x - wx, P[id].y - wy); if (d < bd) { bd = d; best = id; } } return best;
  }

  /* ---- Dokunma, fare, tekerlek ---- */
  const pt = new Map(); let moved = 0, vx = 0, vy = 0, pinch = 0;
  cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); pt.set(e.pointerId, [e.offsetX, e.offsetY]); if (pt.size === 1) moved = 0; else moved = 99; vx = vy = 0; pinch = 0; fly = null; });
  cv.addEventListener('pointermove', e => {
    const p = pt.get(e.pointerId); if (!p) { if (e.pointerType === 'mouse') cv.style.cursor = hitTest(e.offsetX, e.offsetY, 0) ? 'pointer' : 'grab'; return; }
    const dx = e.offsetX - p[0], dy = e.offsetY - p[1]; moved += Math.abs(dx) + Math.abs(dy); p[0] = e.offsetX; p[1] = e.offsetY;
    if (pt.size === 1) { if (moved > 7) { cam.x -= dx / cam.s; cam.y -= dy / cam.s; vx = dx; vy = dy; limits(); dirty = true; } }
    else if (pt.size === 2) { const [a, b] = [...pt.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) { cam.x -= dx / 2 / cam.s; cam.y -= dy / 2 / cam.s; zoomAt(d / pinch, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); } pinch = d; }
  });
  const up = e => { if (!pt.delete(e.pointerId)) return; pinch = 0; if (e.type === 'pointerup' && moved <= 7 && !pt.size) TH.Map.onTap?.(hitTest(e.offsetX, e.offsetY)); };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  cv.addEventListener('wheel', e => { e.preventDefault(); fly = null; zoomAt(Math.exp(-clamp(e.deltaY, -120, 120) * .0022), e.offsetX, e.offsetY); }, { passive: false });

  function frame(t) {
    requestAnimationFrame(frame); if (document.hidden) return;
    if (fly) { const k = Math.min(1, (now() - fly.t0) / fly.ms), e = 1 - (1 - k) ** 3; cam.x = fly.x0 + (fly.x - fly.x0) * e; cam.y = fly.y0 + (fly.y - fly.y0) * e; cam.s = fly.s0 * Math.pow(fly.s / fly.s0, e); if (k >= 1) fly = null; limits(); dirty = true; }
    else if (!pt.size && (Math.abs(vx) > .4 || Math.abs(vy) > .4)) { cam.x -= vx / cam.s; cam.y -= vy / cam.s; vx *= .92; vy *= .92; limits(); dirty = true; }
    if (dirty || fx.length || shake || Object.keys(wipes).length || (!calm.matches && t - last > (V.hot.size ? 40 : 90))) { dirty = false; last = t; draw(t); }
  }

  TH.Map = {
    V, cam, onTap: null, march, ring, smoke, clash, spark, capture, floatText, flyTo, hitTest, screen: id => [sx(P[id].x), sy(P[id].y)],
    troops(list) { for (const i of list) V.troops[i] = E.S.city[i].t; ver++; dirty = true; },
    colorOf: id => col[id], palette, shake: v => { if (!calm.matches) shake = v; },
    setPad(p) {   /* panel açılınca harita sıçramasın: kamera kayma kadar düzeltilir */
      const ax = (pad.l - pad.r) / 2, ay = (pad.t - pad.b) / 2; Object.assign(pad, p); if (V.title) { cam.s = 0; limits(); cam.x = M.w / 2; cam.y = M.h / 2; } else { cam.x += ((pad.l - pad.r) / 2 - ax) / cam.s; cam.y += ((pad.t - pad.b) / 2 - ay) / cam.s; limits(); } dirty = true;
    },
    sync() { const S = E.S; for (const id of ids) { if (!wipes[id]) V.own[id] = S.city[id].o; V.troops[id] = S.city[id].t; } rebuild(); },
    select(id, hot = []) { V.sel = id; V.hot = new Set(hot); dirty = true; },
    fit(ms) { flyTo(M.w / 2, M.h / 2, fitS, ms); }, get fitS() { return fitS; },
    focus(id, s, ms) { flyTo(P[id].x, P[id].y, s || Math.max(cam.s, .3), ms); },
    zoom: k => { fly = null; zoomAt(k, W / 2 + (pad.l - pad.r) / 2, H / 2 + (pad.t - pad.b) / 2); }, dirty: () => { dirty = true; },
    start() { resize(); cam.s = fitS; requestAnimationFrame(frame); document.fonts?.ready.then(() => { ver++; dirty = true; }); document.fonts?.load?.('800 16px "Baloo 2"', 'ğşİ').then(() => { ver++; dirty = true; }).catch(() => {}); }
  };
  Object.defineProperty(TH.Map, 'busy', { get: () => fx.length > 0 || Object.keys(wipes).length > 0 });
}
