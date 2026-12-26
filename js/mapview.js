/* Harita: gerçek il sınırlarını canvas üzerinde çizer; kamera, dokunma ve efektler burada. */
window.TH = window.TH || {};
{
  const E = TH.E, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const cv = document.getElementById('map'), main = cv.getContext('2d');
  /* Zemin ve yazılar ayrı katmanda saklanır; kamera oynamadıkça yeniden çizilmez */
  const baseCv = document.createElement('canvas'), textCv = document.createElement('canvas'), gb = baseCv.getContext('2d'), gt = textCv.getContext('2d');
  let g = main, ver = 0, baseKey = '', textKey = '';
  const calm = matchMedia('(prefers-reduced-motion:reduce)');
  let W = 1, H = 1, dpr = 1, dirty = true, last = 0, fitS = .1;
  const pad = { t: 0, r: 0, b: 0, l: 0 };
  const cam = { x: 2000, y: 850, s: .2 }; let fly = null;
  /* Bölüme bağlı veriler: V.use(bölüm) ile yüklenir */
  let M = TH.MAP, P = {}, ids = [], CH = null, TM = null, outline, land, halo, bl = [], routes = [], seaPair = new Set();
  const THEME = {
    1: { land: '#fbeccb', coast: '#fff8e6', edge: '#5b3a9c', ink: '#2b0b5a', line: '#fff', halo: 'rgba(255,255,255,.16)', sea: 'rgba(255,255,255,.8)', tint: null, font: '"Baloo 2",sans-serif', fw: 800 },
    2: { land: '#a3a184', coast: '#d3cead', edge: '#0c120d', ink: '#10170f', line: '#f4eccb', halo: 'rgba(190,225,235,.10)', sea: 'rgba(205,228,232,.6)', tint: '#4b5238', font: '"Saira Stencil One","Baloo 2",sans-serif', fw: 400 }
  };
  const cache = {};
  function use(ch) {
    E.use(ch); CH = E.CH; M = CH.map; P = E.P; ids = E.ids; TM = THEME[ch];
    const c = cache[ch] ??= (() => {
      for (const p of M.provinces) p.path = new Path2D(p.d);
      return { outline: new Path2D(M.outline), land: new Path2D(M.land), halo: new Path2D(M.halo || M.outline), bl: M.borders.map(([a, b, d]) => [a, b, new Path2D(d)]) };
    })();
    ({ outline, land, halo, bl } = c); routes = M.sea || []; seaPair = new Set(routes.flatMap(([a, b]) => [a + '_' + b, b + '_' + a]));
    V.own = {}; V.troops = {}; V.tier = {}; V.fresh.clear(); V.lock = new Set(); V.nick = {}; V.sel = 0; V.hot = new Set(); fx = []; for (const k in wipes) delete wipes[k]; ver++; dirty = true;
  }

  /* ---- Renkler: oyuncunun tonu rakiplere hiç verilmez, komşular farklı aileden seçilir ---- */
  const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const mix = (a, b, k) => { const A = hex(a), B = hex(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * k).toString(16).padStart(2, '0')).join(''); };
  let col = {}, lite = {}, deep = {}, grad = {};
  /* Yumuşak harita tonu: k arttıkça krem beyazına yaklaşır */
  const soft = (c, k) => mix(c, '#fff4e6', k);
  /* hum: {il: renk sırası} insan oyuncular. Rakipler daha açık tonda kalır, oyuncular öne çıkar */
  function palette(hum) {
    const taken = Object.values(hum), solo = taken.length < 2, ci = taken[0];
    const fam = TH.COLORS.map((c, i) => i).filter(i => solo ? i !== ci && !(ci === 2 && i === 7) && !(ci === 7 && i === 2) : !taken.includes(i));
    /* koyu tonlar griye değil, kendi ailesinin doygun koyusuna gider */
    const dark = ['#0090b8', '#4d12c4', '#c20080', '#e64a00', '#ffa800', '#0a35c8', '#009a46', '#cf1530'];
    const tones = [(c, f) => c, (c, f) => mix(c, '#ffffff', .24), (c, f) => mix(c, dark[f], .8), (c, f) => mix(c, '#ffffff', .12), (c, f) => mix(c, dark[f], .4), (c, f) => mix(c, '#ffffff', .34), (c, f) => mix(c, dark[f], .6)];
    const got = {}, use = {}; col = {};
    const order = [...ids].sort((a, b) => E.NB[b].length - E.NB[a].length || a - b);
    for (const id of order) {
      if (hum[id] !== undefined) { col[id] = soft(TH.COLORS[hum[id]][1], .1); continue; }
      let best, bs = 1e9;
      for (const f of fam) {
        let s = (use[f] || 0) * .35 + ((id * 13 + f * 7) % 5) * .05;
        for (const n of E.NB[id]) { if (got[n] === f) s += 50; for (const m of E.NB[n]) if (m !== id && got[m] === f) s += 1.2; }
        if (s < bs) { bs = s; best = f; }
      }
      got[id] = best; col[id] = tones[(use[best] = (use[best] || 0) + 1) % tones.length](TH.COLORS[best][1], best);
      if (TM.tint) col[id] = mix(col[id], TM.tint, .38);
      col[id] = soft(col[id], solo ? .3 : .46);
      const k = use[best]; if (k > 7) col[id] = mix(col[id], TH.COLORS[(best + 1) % 8][1], .1);
    }
    grad = {}; for (const i of ids) { lite[i] = mix(col[i], '#ffffff', .14); deep[i] = mix(col[i], '#5a10a0', .04); }
  }
  const fillOf = (id, o) => { const k = id + '_' + o; if (!grad[k]) { const b = P[id].b, l = g.createLinearGradient(0, b[1], 0, b[3]); l.addColorStop(0, lite[o]); l.addColorStop(.55, col[o]); l.addColorStop(1, deep[o]); grad[k] = l; } return grad[k]; };

  /* ---- Ekranda görünen durum (animasyon bitene kadar gerçek durumun gerisinde kalabilir) ---- */
  const V = { own: {}, troops: {}, tier: {}, fresh: new Set(), ally: new Set(), lock: new Set(), nick: {}, sel: 0, hot: new Set(), me: 0, title: true };
  let inPath, outPath, mePath, myIn;
  /* Topraklara katılmış şehir: adı ve iç sınırı silikleşir */
  const merged = id => (V.own[id] === V.me || V.nick[V.own[id]]) && id !== V.own[id] && !V.fresh.has(id) && !V.title;
  function rebuild() {
    inPath = new Path2D(); myIn = new Path2D(); outPath = new Path2D(); mePath = new Path2D();
    for (const [a, b, p] of bl) { const x = V.own[a], y = V.own[b]; const f = V.fresh.has(a) || V.fresh.has(b); (x !== y || (f && x === V.me) ? outPath : x === V.me || V.nick[x] ? myIn : inPath).addPath(p); if (x !== y && (x === V.me || y === V.me)) mePath.addPath(p); }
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
  function floatText(id, txt, color) { const p = P[id]; add(1300, (k, G) => { G.globalAlpha = Math.min(1, (1 - k) * 2.5); G.font = `${TM.fw} 19px ${TM.font}`; G.textAlign = 'center'; G.lineWidth = 5; G.lineJoin = 'round'; G.strokeStyle = '#2b0b5a'; const y = sy(p.y) - 24 - 34 * (1 - (1 - k) ** 2); G.strokeText(txt, sx(p.x), y); G.fillStyle = color; G.fillText(txt, sx(p.x), y); G.globalAlpha = 1; }); }

  /* ---- Çizim ---- */
  const fmt = n => n >= 10000 ? (n / 1000).toFixed(n < 1e5 ? 1 : 0).replace('.', ',') + 'B' : n.toLocaleString('tr-TR');
  const world = () => g.setTransform(dpr * cam.s, 0, 0, dpr * cam.s, dpr * sx(0), dpr * sy(0));

  const seen = p => sx(p.b[2]) > -20 && sx(p.b[0]) < W + 20 && sy(p.b[3]) > -20 && sy(p.b[1]) < H + 20;
  const reset = c => { g = c; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height); };

  /* Avrupa: taktik harita ızgarası ve deniz geçiş hatları */
  function tactical(px) {
    g.strokeStyle = 'rgba(230,240,210,.10)'; g.lineWidth = 1 * px; g.beginPath(); for (let i = -2000; i <= 6000; i += 250) { g.moveTo(i, -2500); g.lineTo(i, 6500); g.moveTo(-2000, i); g.lineTo(6000, i); } g.stroke();
    g.strokeStyle = 'rgba(255,240,190,.75)'; g.lineWidth = 1.8 * px; g.setLineDash([7 * px, 7 * px]); g.beginPath(); for (const [a, b] of routes) { g.moveTo(P[a].x, P[a].y); g.lineTo(P[b].x, P[b].y); } g.stroke(); g.setLineDash([]);
  }

  function drawBase(px, z) {
    reset(gb); world(); g.lineJoin = g.lineCap = 'round';
    /* deniz: sığ su halkaları, komşu kara */
    g.strokeStyle = TM.halo; g.lineWidth = 90; g.stroke(halo); g.lineWidth = 44; g.stroke(halo);
    g.fillStyle = TM.land; g.fill(land); g.strokeStyle = TM.coast; g.lineWidth = 2 * px; g.stroke(land);
    g.font = `italic ${TM.fw} 58px ${TM.font}`; g.textAlign = 'center'; g.fillStyle = TM.sea; for (const [n, x, y] of CH.seas) g.fillText(n, x, y);
    /* kalınlık (oyun tahtası etkisi) */
    const lift = clamp(7 * px, 8, 34); g.save(); g.translate(0, lift); g.fillStyle = TM.edge; g.fill(outline); g.lineWidth = 3 * px; g.strokeStyle = TM.edge; g.stroke(outline); g.restore();
    for (const id of ids) if (seen(P[id])) { const o = V.own[id]; g.fillStyle = merged(id) || id === V.me && !V.title ? col[o] : fillOf(id, o); g.fill(P[id].path); g.strokeStyle = col[o]; g.lineWidth = 1.2 * px; g.stroke(P[id].path); }
    if (V.lock.size) { g.fillStyle = 'rgba(74,58,110,.62)'; for (const id of V.lock) g.fill(P[id].path); }
    if (CH.id === 2) tactical(px);
    g.strokeStyle = 'rgba(20,8,40,.38)'; g.lineWidth = 1 * px; g.stroke(inPath); g.strokeStyle = 'rgba(20,8,40,.15)'; g.lineWidth = .8 * px; g.stroke(myIn);
    g.strokeStyle = TM.ink; g.lineWidth = 3.4 * z * px; g.stroke(outPath); g.strokeStyle = TM.line; g.lineWidth = 1.7 * z * px; g.stroke(outPath);
    g.lineWidth = 2.6 * z * px; g.stroke(outline);
    if (V.me && !V.title) { g.strokeStyle = TM.ink; g.lineWidth = 6 * z * px; g.stroke(mePath); g.strokeStyle = '#fff'; g.lineWidth = 3.4 * z * px; g.stroke(mePath); }
  }

  function draw(t) {
    const px = 1 / cam.s, z = clamp(cam.s / .35, .55, 1.5), key = [cam.x, cam.y, cam.s, W, H, dpr, pad.t, pad.r, pad.b, pad.l, ver].join();
    if (key !== baseKey) { baseKey = key; drawBase(px, z); }
    const tk = key + V.sel + '|' + [...V.hot]; if (tk !== textKey) { textKey = tk; reset(gt); g.setTransform(dpr, 0, 0, dpr, 0, 0); labels(); }
    reset(main); let qx = 0, qy = 0; if (shake > .3) { qx = (Math.random() - .5) * shake * dpr; qy = (Math.random() - .5) * shake * dpr; shake *= .88; } else shake = 0;
    g.drawImage(baseCv, qx, qy);
    world(); g.lineJoin = g.lineCap = 'round';
    for (const [x, y, d] of CH.boats) { const b = calm.matches ? 0 : Math.sin(t / 900 + x) * 5; g.save(); g.translate(x + b * 3 * d, y + b); g.scale(d * 1.3, 1.3); g.rotate(b * .012); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(0, -46); g.lineTo(0, -8); g.lineTo(28, -8); g.fill(); g.fillStyle = '#ffd400'; g.beginPath(); g.moveTo(-4, -40); g.lineTo(-4, -8); g.lineTo(-20, -8); g.fill(); g.fillStyle = '#ff5147'; g.beginPath(); g.moveTo(-28, -3); g.lineTo(32, -3); g.quadraticCurveTo(24, 14, 10, 14); g.lineTo(-14, 14); g.quadraticCurveTo(-25, 12, -28, -3); g.fill(); g.restore(); }
    /* fetih: yeni renk şehrin ortasından yayılır */
    for (const id in wipes) {
      const w = wipes[id], k = calm.matches ? 1 : (now() - w.t0) / Q.wipe, p = P[id];
      if (k >= 1) { V.own[id] = w.o; delete wipes[id]; rebuild(); g.fillStyle = fillOf(id, w.o); g.fill(p.path); continue; }
      const R = Math.hypot(p.b[2] - p.b[0], p.b[3] - p.b[1]); g.save(); g.clip(p.path); g.beginPath(); g.arc(p.x, p.y, R * k, 0, 7); g.fillStyle = col[w.o]; g.fill(); g.lineWidth = R * .12 * (1 - k); g.strokeStyle = '#fff'; g.stroke(); g.restore();
    }
    if (V.ally.size) { g.strokeStyle = '#7dff86'; g.lineWidth = 2.6 * z * px; g.setLineDash([9 * px, 7 * px]); for (const id of V.ally) if (P[id]) g.stroke(P[id].path); g.setLineDash([]); }
    const pulse = calm.matches ? .5 : .5 + .5 * Math.sin(t / 260);
    g.fillStyle = `rgba(255,255,255,${.1 + .26 * pulse})`; g.strokeStyle = '#fff'; g.lineWidth = 2.4 * z * px; for (const id of V.hot) { g.fill(P[id].path); g.stroke(P[id].path); }
    if (V.sel && !wipes[V.sel]) {
      const p = P[V.sel]; g.save(); g.fillStyle = 'rgba(43,11,90,.45)'; g.fill(p.path); g.translate(0, -5 * px); g.fillStyle = fillOf(V.sel, V.own[V.sel]); g.fill(p.path);
      g.strokeStyle = TM.ink; g.lineWidth = 6.5 * px; g.stroke(p.path); g.strokeStyle = '#ffe600'; g.lineWidth = 3.6 * px; g.stroke(p.path); g.restore();
    }
    g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(textCv, qx, qy); g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const T = now(); fx = fx.filter(f => T < f.t0 + f.dur); for (const f of fx) if (T >= f.t0) { g.save(); f.draw((T - f.t0) / f.dur, g); g.restore(); }
  }

  const CASTLE = new Path2D('M-9 7V-6h3v3h2.500v-3h3v3h1v-3h3v3H6v-3h3V7z');
  function labels() {
    const used = [], hit = r => used.some(u => r[0] < u[2] && r[2] > u[0] && r[1] < u[3] && r[3] > u[1]), nMe = ids.filter(i => V.own[i] === V.me).length;
    const pri = id => (id === V.sel ? 1e9 : 0) + (V.fresh.has(id) ? 5e8 : 0) + (id === V.me || V.nick[id] ? 2e8 : 0) + (V.hot.has(id) ? 4e7 : 0) + (V.own[id] === V.me && V.me && !merged(id) ? 2e7 : 0) - (merged(id) ? 1e8 : 0) + (P[id].b[2] - P[id].b[0]) * (P[id].b[3] - P[id].b[1]);
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    for (const id of [...ids].sort((a, b) => pri(b) - pri(a))) {
      const p = P[id], x = sx(p.x), y = sy(p.y) - (id === V.sel ? 5 : 0); if (x < -60 || x > W + 60 || y < -30 || y > H + 30) continue;
      const pw = (p.b[2] - p.b[0]) * cam.s, vip = id === V.sel || V.hot.has(id) || V.fresh.has(id), faint = merged(id) && !vip, nick = V.own[id] === id && V.nick[id], cap = nick || V.me === id && !V.title && V.own[id] === V.me, nm = nick || p.n;
      let fs = clamp(pw / (p.n.length * .56), 0, clamp(cam.s * 44, 11, 18)); if (vip) fs = Math.max(fs, 12); if (cap) fs = Math.max(fs, 13) * (1 + (V.own[id] === V.me ? Math.min(.7, nMe / 60) : 0)); if (faint) fs = Math.max(8.5, fs * .86); else if (fs < 9.5) continue;
      g.font = `${TM.fw} ${fs.toFixed(1)}px ${TM.font}`;
      /* cephedeki kendi şehirlerinde yalnız asker sayısı kalır, iç bölge sadeleşir */
      const front = faint && E.S?.fac && E.NB[id].some(n => V.own[n] !== V.own[id]);
      const w = g.measureText(nm).width, badge = !V.title && (faint || fs > 9.4) && (cam.s > .2 || vip) && (!faint || front), txt = badge ? fmt(V.troops[id] || 0) : '', bh = fs * 1.12;
      const y0 = badge ? y - bh * .55 : y, r = [x - w / 2 - 1, y0 - fs * .55, x + w / 2 + 1, y0 + fs * .55 + (badge ? bh : 0)];
      if (hit(r)) continue; used.push(r);
      if (faint) { g.globalAlpha = .42; g.fillStyle = '#fff'; g.fillText(nm, x, y0); g.globalAlpha = 1; }
      else { g.lineWidth = fs * .3; g.strokeStyle = TM.ink; g.globalAlpha = .92; g.strokeText(nm, x, y0); g.globalAlpha = 1; g.fillStyle = '#fff'; g.fillText(nm, x, y0); }
      if (cap) { const c = fs * .7, cy = y0 - fs * .95; g.beginPath(); if (CH.id === 2) star(x, cy - 2, c); else { g.moveTo(x - c, cy + c * .5); g.lineTo(x - c * 1.1, cy - c * .5); g.lineTo(x - c * .45, cy); g.lineTo(x, cy - c * .8); g.lineTo(x + c * .45, cy); g.lineTo(x + c * 1.1, cy - c * .5); g.lineTo(x + c, cy + c * .5); g.closePath(); } g.lineWidth = 3.5; g.strokeStyle = TM.ink; g.stroke(); g.fillStyle = '#ffd400'; g.fill(); }
      else if (V.tier[id] === 2 && !V.title && !faint && cam.s > .2) { g.save(); g.translate(x, y0 - fs * 1.05); g.scale(.72, .72); g.lineWidth = 4; g.strokeStyle = TM.ink; g.stroke(CASTLE); g.fillStyle = '#ffe6ae'; g.fill(CASTLE); g.restore(); }
      if (badge) {
        g.font = `800 ${(fs * .84).toFixed(1)}px Nunito,sans-serif`; const bw = g.measureText(txt).width + fs * .9, by = y0 + bh * 1.02;
        const mine = V.own[id] === V.me; g.globalAlpha = faint ? .72 : 1; g.beginPath(); g.roundRect(x - bw / 2, by - bh / 2, bw, bh, bh / 2); g.fillStyle = mine ? '#fff' : TM.ink + 'd4'; g.fill(); g.fillStyle = mine ? TM.ink : '#fff'; g.fillText(txt, x, by + .5); g.globalAlpha = 1;
      }
    }
  }
  function star(x, y, r) { for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * .45 : r; g[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); }

  /* ---- Saldırı sahneleri ----
     1. bölüm: 0 süvari baskını, 1 piyade hücumu, 2 mancınıklı kuşatma. 2. bölüm: 0 zırhlı baskın, 1 topçu ateşi, 2 hava harekâtı */
  const SP = {
    horse: ['M-11 2Q-12-4-5-4L4-4 8-11 12-10 14-7 10-6 8 1 9 9 6 9 4 3-5 3-8 9-11 9-9 3Z', '#7a4a22'], rider: ['M-4-4L-3-11Q0-14 3-11L3-4ZM-3-14a3 3 0 106 0a3 3 0 10-6 0', 0], lance: ['M2-9L18-13', 1],
    man: ['M-4 10L-4-2Q0-6 4-2L4 10 1 10 0 4-1 10Z', 0], helm: ['M-4.5-4.500A4.5 5 0 014.5-4.500Z', '#dfe6f2'], spear: ['M7 10L7-15', 1],
    track: ['M-14 4h28q3 0 3 3q0 5-5 5h-24q-5 0-5-5q0-3 3-3z', '#2e3326'], hull: ['M-13 4L-10-2 11-2 15 4zM-6-2L-5-8 5-8 7-2z', 0], gun: ['M7-5.500L22-6.5', 1],
    jet: ['M20 0L7-3-2-14-6-14-3-3-11-2-15-7-17-7-15 0-17 7-15 7-11 2-3 3-6 14-2 14 7 3Z', '#cfd8dc'], ship: ['M-20 3H20L14 12H-14ZM-8 3V-4H5V3ZM-3-4V-11H0V-4Z', 0], shipgun: ['M6 0L18-4', 1],
    frame: ['M-13 7H13V3H-13ZM-4 3L0-7 4 3Z', '#a8682e'], wheel: ['M-13 9a4.5 4.5 0 109 0a4.5 4.5 0 10-9 0M4 9a4.5 4.5 0 109 0a4.5 4.5 0 10-9 0', '#5d3412'],
    fort: ['M-20 15V-10h7v5h5v-5h6v5h4v-5h6v5h5v-5h7v25z', '#e9d7ab'], gate: ['M-5 15V6a5 5 0 0110 0V15z', '#5d3412'], bunker: ['M-24 14L-18-3Q0-15 18-3L24 14z', '#8f9478'], slit: ['M-11-1H11V4H-11z', '#12180f']
  };
  for (const k in SP) SP[k][0] = new Path2D(SP[k][0]);
  const put = (G, names, x, y, sc, color, rot = 0, flip = 1) => {
    G.save(); G.translate(x, y); if (rot) G.rotate(rot); G.scale(sc * flip, sc); G.lineJoin = G.lineCap = 'round';
    for (const n of names) { const [p, c] = SP[n]; G.strokeStyle = TM.ink; if (c === 1) { G.lineWidth = 4.6; G.stroke(p); G.strokeStyle = '#f4eccb'; G.lineWidth = 2; G.stroke(p); } else { G.lineWidth = 3; G.stroke(p); G.fillStyle = c || color; G.fill(p); } }
    G.restore();
  };
  const arc = (x0, y0, x1, y1, h, u) => [x0 + (x1 - x0) * u, y0 + (y1 - y0) * u - h * 4 * u * (1 - u)];
  function boom(id, dx, dy, delay, r = 24, sound) {
    if (sound) setTimeout(() => TH.Audio.play(sound), delay); const p = P[id], bits = [...Array(9)].map(() => [Math.random() * 6.283, .5 + Math.random() * .8]);
    add(560, (k, G) => {
      const x = sx(p.x) + dx, y = sy(p.y) + dy, e = 1 - (1 - k) ** 3; G.globalAlpha = 1 - k;
      G.fillStyle = '#3b3140'; for (const [a, v] of bits) { G.beginPath(); G.arc(x + Math.cos(a) * r * v * e * 1.2, y + Math.sin(a) * r * v * e * .8 - k * 16, r * .34 * (1 - k * .3), 0, 7); G.fill(); }
      const q = G.createRadialGradient(x, y, 0, x, y, r * (.4 + e)); q.addColorStop(0, '#fffbe0'); q.addColorStop(.35, '#ffd400'); q.addColorStop(.7, '#ff5a1f'); q.addColorStop(1, '#ff5a1f00'); G.globalAlpha = Math.max(0, 1 - k * 1.5); G.fillStyle = q; G.beginPath(); G.arc(x, y, r * (.4 + e), 0, 7); G.fill(); G.globalAlpha = 1;
    }, delay);
    setTimeout(() => { if (!calm.matches) shake = Math.max(shake, r / 5); }, delay);
  }
  const TIMES = [[620, 420], [950, 700], [1750, 850]];
  function assault(ev, color, sp = 1) {
    const [m, c] = TIMES[ev.tier].map(v => v * sp), tot = m + c, war = CH.id === 2, big = ev.tier === 2, T = P[ev.target], snd = TH.Audio;
    if (calm.matches) { ring(ev.target, '#fff'); return [250, 250]; }
    /* savunan mevzi: zayıf şehirde yok, güçlü şehirde büyük; darbe aldıkça sarsılır, düşünce yıkılır */
    if (ev.tier) add(tot + 250, (k, G) => {
      const t = k * (tot + 250), hitk = clamp((t - m * .3) / (tot - m * .3), 0, 1), fall = ev.win ? clamp((t - tot) / 250, 0, 1) : 0, s = (big ? 1.5 : 1.05) * Math.min(1, t / 160), x = sx(T.x) + (hitk > 0 && hitk < 1 ? Math.sin(t / 22) * 1.8 : 0), y = sy(T.y) - 6;
      G.globalAlpha = 1 - fall; G.save(); G.translate(x, y + 15 * s); G.scale(1, 1 - fall * .8); G.translate(-x, -y - 15 * s); put(G, war ? ['bunker', 'slit'] : ['fort', 'gate'], x, y, s, color); G.restore();
      if (hitk > .3) { G.strokeStyle = TM.ink; G.lineWidth = 2; G.beginPath(); G.moveTo(x - 8 * s, y - 6 * s); G.lineTo(x - 4 * s, y); G.lineTo(x - 9 * s, y + 8 * s); if (hitk > .6) { G.moveTo(x + 10 * s, y - 5 * s); G.lineTo(x + 5 * s, y + 3 * s); G.lineTo(x + 9 * s, y + 11 * s); } G.stroke(); } G.globalAlpha = 1;
    });
    const seen2 = new Set(), all = [...ev.srcs.map(i => [i, color, 1]), ...ev.help.map(h => [h.id, col[V.own[h.id]] || '#7dff86', 0])].slice(0, 7);
    all.forEach(([src, cl], si) => {
      const A = P[src], sea = seaPair.has(src + '_' + ev.target), pos = u => [sx(A.x) + (sx(T.x) - sx(A.x)) * u, sy(A.y) + (sy(T.y) - sy(A.y)) * u], dir = () => sx(T.x) < sx(A.x) ? -1 : 1;
      /* birlik yürüyüşü: names çizilir, n birim, u0..u1 arası ilerler */
      const troop = (names, n, dur, delay, u0, u1, sc, gap, hop, dust) => add(dur, (k, G) => {
        const e = k < .85 ? k / .85 : 1; for (let i = n - 1; i >= 0; i--) { const row = i % 3 - 1, u = u0 + (u1 - u0) * clamp(e * 1.25 - i * gap, 0, 1); if (e * 1.25 - i * gap <= 0) continue; let [x, y] = pos(u); const j = Math.abs(Math.sin(k * dur / 55 + i * 1.7)) * hop; y += row * 9; x += (i % 2) * 5;
          if (dust && e < 1) { G.fillStyle = '#fff'; G.globalAlpha = .35; G.beginPath(); G.arc(x - dir() * (14 + i % 3 * 3), y + 9, 4 + j, 0, 7); G.fill(); G.globalAlpha = 1; } put(G, names, x, y - j, sc, cl, 0, dir()); }
        const [fx0, fy0] = pos(u0 + (u1 - u0) * Math.min(1, e * 1.25)), w = Math.sin(k * 30) * 3; G.strokeStyle = TM.ink; G.lineWidth = 3; G.beginPath(); G.moveTo(fx0, fy0 + 4); G.lineTo(fx0, fy0 - 34); G.stroke(); G.beginPath(); G.moveTo(fx0, fy0 - 34); G.quadraticCurveTo(fx0 + 10, fy0 - 38 + w, fx0 + 22, fy0 - 32 + w); G.lineTo(fx0 + 22, fy0 - 20 + w); G.quadraticCurveTo(fx0 + 10, fy0 - 25 + w, fx0, fy0 - 20); G.closePath(); G.lineWidth = 3; G.stroke(); G.fillStyle = cl; G.fill();
      }, delay + si * 70);
      const unit = sea ? ['ship', 'shipgun'] : ['track', 'hull', 'gun'];
      /* tepeden aşan mermi: taş, top mermisi */
      const lob = (u0, delay, dur, h, fire, r) => { const ox = (Math.random() - .5) * (big ? 46 : 30), oy = (Math.random() - .5) * (big ? 30 : 20) - 4; add(dur, (k, G) => { const [x0, y0] = pos(u0), X = sx(T.x) + ox, Y = sy(T.y) + oy; for (let q = 0; q < 6; q++) { const kk = k - q * .035; if (kk < 0) break; const [x, y] = arc(x0, y0, X, Y, h, kk); G.globalAlpha = 1 - q / 6; G.fillStyle = q ? (fire ? ['#ffd400', '#ff8a00', '#ff5a1f'][q % 3] : '#e8e6d8') : TM.ink; G.beginPath(); G.arc(x, y, r * (1 - q * .1), 0, 7); G.fill(); } G.globalAlpha = 1; }, delay); boom(ev.target, ox, oy, delay + dur, r * 4.5, 'boom'); };
      if (!war) {
        if (ev.tier === 0) { if (!si) snd.play('gallop'); troop(['horse', 'rider', 'lance'], 6, tot, 0, .06, .97, .95, .05, 4, 1); }
        else if (ev.tier === 1) { if (!si) snd.play('march'); troop(['man', 'helm', 'spear'], 9, tot, 0, .06, .9, .95, .06, 2.5); }
        else {
          if (!si) snd.play('siege'); add(tot, (k, G) => { for (const o of [-1, 1]) { const [x, y] = pos(.34); const sw = Math.sin(k * tot / 95 + o); put(G, ['frame', 'wheel'], x + o * 20, y + o * 6, 1, cl, 0, dir()); G.save(); G.translate(x + o * 20, y + o * 6 - 5); G.rotate(dir() * (-.9 + Math.max(0, sw) * 1.5)); G.lineCap = 'round'; G.strokeStyle = TM.ink; G.lineWidth = 6; G.beginPath(); G.moveTo(0, 6); G.lineTo(0, -20); G.stroke(); G.strokeStyle = '#c98a45'; G.lineWidth = 3; G.stroke(); G.restore(); } });
          for (let i = 0; i < (si ? 2 : 6); i++) lob(.34, 200 + i * m * .13 + si * 90, 480, 70, 1, 6); troop(['man', 'helm', 'spear'], 9, tot - m * .55, m * .55, .3, .92, .95, .05, 2.5);
        }
      } else {
        if (ev.tier === 0) { if (!si) snd.play('engine'); troop(unit, 4, tot, 0, .06, .82, .95, .12, .8, !sea); for (let i = 0; i < 2; i++) lob(.5, m * .5 + i * 190, 200, 6, 0, 3); }
        else if (ev.tier === 1) { if (!si) snd.play('cannon'); troop(unit, 3, tot, 0, .06, .45, .95, .14, .8); for (let i = 0; i < (si ? 2 : 6); i++) lob(.25, 150 + i * 170 + si * 60, 460, 90, 0, 4.5); }
        else {
          if (!si) { snd.play('jet');
            for (let j = 0; j < 3; j++) { const wv = j - 1; add(1150, (k, G) => { const [x0, y0] = pos(-.3), [x1, y1] = pos(1), vx = x1 - x0, vy = y1 - y0, L = Math.hypot(vx, vy) || 1, u = k * (1 + 260 / L), x = x0 + vx * u - vy / L * wv * 34, y = y0 + vy * u + vx / L * wv * 34 - 26, a = Math.atan2(vy, vx); G.strokeStyle = 'rgba(255,255,255,.55)'; G.lineWidth = 3; G.lineCap = 'round'; G.beginPath(); G.moveTo(x - Math.cos(a) * 24, y - Math.sin(a) * 24); G.lineTo(x - Math.cos(a) * 90, y - Math.sin(a) * 90); G.stroke(); G.globalAlpha = .28; put(G, ['jet'], x + 8, y + 36, 1.15, '#000', a); G.globalAlpha = 1; put(G, ['jet'], x, y, 1.3, cl, a); }, 150 + j * 170); }
            for (let i = 0; i < 9; i++) boom(ev.target, (i % 3 - 1) * 26 + Math.random() * 10, ((i / 3 | 0) - 1) * 18, 780 + i * 105, 26, i % 2 ? 0 : 'boom'); }
          troop(unit, 4, tot - m * .5, m * .5, .1, .85, .95, .12, .8, !sea);
        }
      }
    });
    if (ev.tier) setTimeout(() => clash(ev.target), m); else setTimeout(() => { clash(ev.target); boom(ev.target, 0, 0, 0, 20); }, m);
    return [m, c];
  }

  /* Fetih töreni: bayrak dikilir; şehir güçlendikçe ışık, havai fişek ve sarsıntı artar */
  function triumph(id, color, tier) {
    const p = P[id], dur = [1500, 2100, 3000][tier], cols = CH.id === 2 ? ['#ffd400', '#f4eccb', '#ff8a00', color, '#fff'] : ['#ffd400', '#ff2fa8', '#00cfc1', '#fff', '#2fd13a', color];
    V.fresh.add(id); ver++;
    if (tier === 2) add(dur, (k, G) => { const x = sx(p.x), y = sy(p.y), R = 190 * Math.min(1, k * 4); G.save(); G.translate(x, y); G.rotate(k * 1.4); const q = G.createRadialGradient(0, 0, 8, 0, 0, R); q.addColorStop(0, '#fff6b0'); q.addColorStop(1, '#ffd40000'); G.fillStyle = q; G.globalAlpha = .75 * Math.min(1, (1 - k) * 4); for (let i = 0; i < 12; i++) { G.beginPath(); G.moveTo(0, 0); G.arc(0, 0, R, i * .5236, i * .5236 + .26); G.fill(); } G.restore(); });
    for (let i = 0; i <= tier; i++) setTimeout(() => ring(id, i % 2 ? '#fff' : color, 80 + i * 45), i * 170);
    spark(id, [16, 34, 60][tier], cols, [90, 130, 190][tier], 80);
    if (tier === 2) for (let i = 0; i < 6; i++) setTimeout(() => { firework((Math.random() - .5) * 240, -50 - Math.random() * 130, id, cols); TH.Audio.play('pop'); }, 350 + i * 330);
    add(dur, (k, G) => { const t = k * dur, d = Math.min(1, t / 260), x = sx(p.x), y = sy(p.y) - 4 - (1 - d) * 90, s = [.85, 1.1, 1.45][tier], w = t / 130; G.globalAlpha = Math.min(1, (1 - k) * 6);
      G.save(); G.translate(x, y); G.scale(s, s); G.lineCap = 'round'; G.strokeStyle = TM.ink; G.lineWidth = 6; G.beginPath(); G.moveTo(0, 4); G.lineTo(0, -50); G.stroke(); G.strokeStyle = '#ffd400'; G.lineWidth = 2.6; G.stroke();
      G.beginPath(); G.moveTo(0, -50); for (let i = 0; i <= 8; i++) G.lineTo(i * 5, -50 + Math.sin(w + i * .7) * i * .55); for (let i = 8; i >= 0; i--) G.lineTo(i * 5, -26 + Math.sin(w + i * .7) * i * .55); G.closePath(); G.lineWidth = 4; G.strokeStyle = TM.ink; G.stroke(); G.fillStyle = color; G.fill();
      const c = g; g = G; G.beginPath(); star(19, -38 + Math.sin(w + 2.7) * 2, 8); g = c; G.fillStyle = '#fff'; G.fill(); G.restore(); G.globalAlpha = 1; });
    if (tier) shake = calm.matches ? 0 : 6 + tier * 7;
    /* tören bitince şehir ana topraklara karışır: adı ve sınırı silikleşir */
    setTimeout(() => { if (!V.fresh.delete(id)) return; rebuild(); add(700, (k, G) => { world(); G.fillStyle = '#fff'; G.globalAlpha = .55 * (1 - k); G.fill(p.path); G.setTransform(dpr, 0, 0, dpr, 0, 0); G.globalAlpha = 1; }); }, calm.matches ? 600 : dur);
    return dur;
  }
  function firework(dx, dy, id, cols) { if (calm.matches) return; const p = P[id], c = cols[Math.floor(Math.random() * cols.length)], n = 16; add(850, (k, G) => { const x = sx(p.x) + dx, y = sy(p.y) + dy, e = 1 - (1 - k) ** 3; G.globalAlpha = 1 - k; G.strokeStyle = c; G.lineWidth = 3; G.lineCap = 'round'; G.beginPath(); for (let i = 0; i < n; i++) { const a = i / n * 6.283, r = 50 * e; G.moveTo(x + Math.cos(a) * r * .72, y + Math.sin(a) * r * .72 + k * 14); G.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r + k * 16); } G.stroke(); G.globalAlpha = 1; }); }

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
    V, cam, use, assault, triumph, onTap: null, march, ring, smoke, clash, spark, capture, floatText, flyTo, hitTest, screen: id => [sx(P[id].x), sy(P[id].y)],
    troops(list) { for (const i of list) V.troops[i] = E.S.city[i].t; ver++; dirty = true; },
    colorOf: id => col[id], palette, shake: v => { if (!calm.matches) shake = v; },
    setPad(p) {   /* panel açılınca harita sıçramasın: kamera kayma kadar düzeltilir */
      const ax = (pad.l - pad.r) / 2, ay = (pad.t - pad.b) / 2; Object.assign(pad, p); if (V.title) { cam.s = 0; limits(); cam.x = M.w / 2; cam.y = M.h / 2; } else { cam.x += ((pad.l - pad.r) / 2 - ax) / cam.s; cam.y += ((pad.t - pad.b) / 2 - ay) / cam.s; limits(); } dirty = true;
    },
    sync() { const S = E.S; for (const id of ids) { if (!wipes[id]) V.own[id] = S.city[id].o; V.troops[id] = S.city[id].t; } const L = V.title ? [] : ids.filter(i => S.city[i].o !== S.me); V.tier = {}; for (const i of L) V.tier[i] = E.tier(i); V.ally = new Set(V.title ? [] : L.filter(i => E.allied(S.city[i].o))); rebuild(); },
    select(id, hot = []) { V.sel = id; V.hot = new Set(hot); dirty = true; },
    fit(ms) { flyTo(M.w / 2, M.h / 2, fitS, ms); }, get fitS() { return fitS; },
    focus(id, s, ms) { flyTo(P[id].x, P[id].y, s || Math.max(cam.s, .3), ms); },
    zoom: k => { fly = null; zoomAt(k, W / 2 + (pad.l - pad.r) / 2, H / 2 + (pad.t - pad.b) / 2); }, dirty: () => { dirty = true; },
    start() { resize(); cam.s = fitS; requestAnimationFrame(frame); document.fonts?.ready.then(() => { ver++; dirty = true; }); document.fonts?.load?.('800 16px "Baloo 2"', 'ğşİ').then(() => { ver++; dirty = true; }).catch(() => {}); }
  };
  Object.defineProperty(TH.Map, 'busy', { get: () => fx.length > 0 || Object.keys(wipes).length > 0 });
}
