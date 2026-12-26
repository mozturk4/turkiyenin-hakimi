/* Çevrim içi oda. Kendi sunucumuz yok: oyuncular, ücretsiz genel MQTT aktarım sunucuları üzerinden mesajlaşır.
   Mesajlar oda kodundan türetilen anahtarla şifrelenir (AES-GCM). Odayı kuran cihaz hakemdir: hamleleri sırayla
   işler ve herkese aynı durumu yollar. Hakem koparsa sıradaki oyuncu hakemliği devralır. */
window.TH = window.TH || {};
{
  TH.BROKERS = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt', 'wss://test.mosquitto.org:8081/mqtt', 'wss://mqtt.eclipseprojects.io:443/mqtt'];
  const E = TH.E, enc = new TextEncoder(), dec = new TextDecoder(), now = () => performance.now();
  const rnd = (n, a) => [...crypto.getRandomValues(new Uint8Array(n))].map(b => a[b % a.length]).join('');
  const cat = (...a) => { const o = new Uint8Array(a.reduce((s, x) => s + x.length, 0)); let i = 0; for (const x of a) { o.set(x, i); i += x.length; } return o; };

  /* ---- Küçük MQTT 3.1.1 istemcisi (QoS 0) ---- */
  const str = s => { const b = enc.encode(s); return cat([b.length >> 8, b.length & 255], b); };
  const pkt = (h, ...parts) => { const b = cat(...parts), l = []; let n = b.length; do { let d = n % 128; n = n >> 7; if (n) d |= 128; l.push(d); } while (n); return cat([h], l, b); };
  function link(url, topic, onMsg, onUp) {
    let ws, ok = false, dead = false, ping, tries = 0, buf = new Uint8Array(0), last = 0;
    const open = () => {
      if (dead) return; try { ws = new WebSocket(url, 'mqtt'); } catch { return; } ws.binaryType = 'arraybuffer'; buf = new Uint8Array(0); const w = ws, limit = setTimeout(() => !ok && w.close(), 8000);
      ws.onopen = () => w.send(pkt(0x10, str('MQTT'), [4, 2, 0, 30], str('th' + rnd(16, 'abcdefghijklmnopqrstuvwxyz0123456789'))));
      ws.onmessage = e => {
        last = now(); buf = cat(buf, new Uint8Array(e.data));
        for (;;) {
          if (buf.length < 2) return; let n = 0, m = 1, i = 1, d; do { if (i >= buf.length) return; d = buf[i++]; n += (d & 127) * m; m *= 128; } while (d & 128 && i < 5); if (buf.length < i + n) return;
          const t = buf[0] >> 4, b = buf.slice(i, i + n); buf = buf.slice(i + n);
          if (t === 2) { if (b[1]) { w.close(); return; } w.send(pkt(0x82, [0, 1], str(topic), [0])); }
          else if (t === 9) { ok = true; tries = 0; clearInterval(ping); ping = setInterval(() => { if (now() - last > 45000) w.close(); else if (w.readyState === 1) w.send(new Uint8Array([0xC0, 0])); }, 15000); onUp(); }
          else if (t === 3) onMsg(b.slice(2 + (b[0] << 8 | b[1])));
        }
      };
      ws.onclose = () => { clearTimeout(limit); clearInterval(ping); const was = ok; ok = false; if (was) onUp(); if (!dead) setTimeout(open, Math.min(15000, 1000 * 2 ** tries++)); };
    };
    open();
    return { get ok() { return ok; }, send(b) { if (ok && ws.readyState === 1) ws.send(pkt(0x30, str(topic), b)); }, close() { dead = true; clearInterval(ping); try { ws?.close(); } catch {} } };
  }

  /* ---- Şifreli kanal: aynı mesaj her sunucudan gider, ilk gelen işlenir ---- */
  const pipe = async (b, S) => new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(S)).arrayBuffer());
  async function channel(code, onMsg, onUp) {
    const k = await crypto.subtle.importKey('raw', enc.encode(code), 'PBKDF2', false, ['deriveBits']);
    const bits = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode('turkiyenin-hakimi-1'), iterations: 80000 }, k, 384));
    const key = await crypto.subtle.importKey('raw', bits.slice(0, 32), 'AES-GCM', false, ['encrypt', 'decrypt']), topic = 'thakim/' + [...bits.slice(32)].map(x => x.toString(16).padStart(2, '0')).join('');
    const seen = new Set(); let inq = Promise.resolve(), outq = Promise.resolve();
    const recv = raw => { inq = inq.then(async () => {
      try {
        const id = raw.slice(0, 12).join(); if (seen.has(id)) return; seen.add(id); if (seen.size > 600) seen.delete(seen.values().next().value);
        let b = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: raw.slice(0, 12) }, key, raw.slice(12)));
        b = b[0] ? await pipe(b.slice(1), new DecompressionStream('deflate-raw')) : b.slice(1);
        /* gelen her metin arayüze yazılabilir: işaretleme karakterleri burada ayıklanır */
        onMsg(JSON.parse(dec.decode(b), (_, v) => typeof v === 'string' ? v.replace(/[<>&"`]/g, '').replace(/'/g, '’').slice(0, 200) : v));
      } catch {} }); };
    const L = TH.BROKERS.map(u => link(u, topic, recv, () => onUp(L.some(l => l.ok))));
    return {
      get ok() { return L.some(l => l.ok); }, close() { L.forEach(l => l.close()); },
      send(o) { const j = enc.encode(JSON.stringify(o)); outq = outq.then(async () => { let b = j, z = 0; if (j.length > 900 && window.CompressionStream && window.DecompressionStream) { b = await pipe(j, new CompressionStream('deflate-raw')); z = 1; }
        const iv = crypto.getRandomValues(new Uint8Array(12)), c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, cat([z], b))), m = cat(iv, c); L.forEach(l => l.send(m)); }).catch(() => {}); return outq; }
    };
  }

  /* ---- Oda ---- */
  const KEY = 'th-online', AWAY = 14000, LOST = 12000;
  /* Oyuncu sayısına göre başlangıç illeri arasındaki en az adım. Bu değerlerle herkese her zaman yer kalır */
  const GAP = { 2: 5, 3: 4, 4: 4, 5: 3, 6: 3 };
  let ch = null, R = null, pid = '', code = '', nick = '', dl = 0, lastHost = 0, lastEcho = 0, lastTick = 0, hold = 0, tick, joinT, seen = {}, joined = false, sent = 0;
  const cb = () => TH.Net.cb, host = () => R && R.host === pid, meP = () => R?.p.find(p => p.id === pid);
  const store = full => { try { localStorage.setItem(KEY, JSON.stringify({ code, pid, nick, t: Date.now(), snap: full && R?.ph === 'play' ? { R, S: E.pack() } : undefined })); } catch {} };
  const session = () => { try { const s = JSON.parse(localStorage.getItem(KEY)); return s && s.code && Date.now() - s.t < 3 * 36e5 ? s : null; } catch { return null; } };
  const clean = s => String(s || '').replace(/[^\p{L}\p{N} _-]/gu, '').trim().slice(0, 12) || 'Oyuncu';
  const send = o => ch?.send({ ...o, id: pid });

  function cast(x = {}) {   /* hakem: yeni durumu herkese yollar ve kendi ekranına da aynı yoldan verir */
    R.q++; const m = { t: 'st', R, left: Math.max(0, dl - now()), ...x }; if (R.ph === 'play' || R.ph === 'end') m.S = E.pack();
    const j = JSON.stringify(m); send(JSON.parse(j)); store(true); for (const f in m.S?.pl || {}) E.S.pl[f].nw = []; cb().state(JSON.parse(j), true);
  }
  const gap = () => GAP[R.o.n], far = (a, b) => E.dist(a)[b] >= gap();
  const free = (f, id) => R.p.every(p => p.id === id || !p.f || far(p.f, f));
  const color = () => { const u = R.p.map(p => p.color); return TH.COLORS.findIndex((_, i) => !u.includes(i)); };
  const enter = (id, name) => { const base = clean(name); let n = base, i = 2; while (R.p.some(p => p.id !== id && p.name === n)) n = base.slice(0, 10) + ' ' + i++; R.p.push({ id, name: n, color: color(), f: 0, rdy: false, nx: false, on: true }); };

  /* Hakem bir oyuncunun hamlesini doğrular ve uygular */
  function run(p, m) {
    const f = p.f, S = E.S, x = m.x || {}, c = S.city[x.c], mine = c && c.o === f, int = Number.isInteger; let r = null, ev;
    if (R.ph !== 'play' || !S.pl[f] || !E.alive(f) || S.win) return;
    E.as(f, () => {
      const pct = Math.min(100, Math.max(10, +x.p || 0)) / 100;
      switch (m.a) {
        case 'atk': { const s = [...new Set(Array.isArray(x.s) ? x.s : [])].filter(i => S.city[i]?.o === f && !S.city[i].a && S.city[i].t > 0 && E.NB[i].includes(x.t)); if (S.city[x.t] && S.city[x.t].o !== f && !E.allied(S.city[x.t].o) && s.length && E.sent(s, pct) > 0) { ev = E.attack(s, pct, x.t); r = true; } break; }
        case 'rec': r = mine && int(x.n) && x.n > 0 && E.recruit(x.c, x.n) && x.n; break;
        case 'udef': r = mine && E.upDef(x.c); break; case 'ueco': r = mine && E.upEco(x.c); break; case 'utech': r = E.upTech(f); break;
        case 'gat': if (mine) { const L = E.gatherable(x.c).filter(i => !x.i || !E.isFront(i)); r = L.length ? E.gather(x.c, L, pct) : false; } break;
        case 'offer': if (E.alive(x.f) && !E.allied(x.f) && x.f !== f) r = E.offer(x.f); break; case 'yes': r = E.accept(x.f); break; case 'no': if (S.ask === x.f) E.refuse(x.f); r = true; break;
        case 'betray': if (E.allied(x.f)) { E.betray(x.f); r = true; } break;
      }
    });
    if (S.win) R.ph = 'end'; cast({ by: p.id, n: m.n, a: m.a, x, r, ev: ev ? [ev] : [] });
  }
  function round() { const ev = E.endRound(); for (const p of R.p) p.nx = false; dl = now() + R.o.s * 1000 + 4000; if (E.S.win) R.ph = 'end'; cast({ a: 'round', ev }); }
  function begin() {
    E.newOnline(R.p.map(p => ({ f: p.f, color: p.color, name: p.name })), R.o.d, 41); R.ph = 'play'; for (const p of R.p) p.nx = false; dl = now() + R.o.s * 1000 + 8000; cast({ a: 'begin' });
  }
  /* Hakeme gelen istekler; hakemin kendi istekleri de buradan geçer */
  function asHost(m) {
    const p = R.p.find(q => q.id === m.id); seen[m.id] = now();
    if (m.t === 'hi') {
      if (p) { p.on = true; cast(); } else if (R.ph !== 'lobby') send({ t: 'deny', to: m.id, why: 'Bu odada oyun başlamış.' }); else if (R.p.length >= R.o.n) send({ t: 'deny', to: m.id, why: 'Oda dolu.' }); else { enter(m.id, m.name); cast(); }
      return;
    }
    if (!p) return; if (!p.on) { p.on = true; cast(); }
    if (m.t === 'sync') cast(); else if (m.t === 'act') run(p, m); else if (m.t === 'nx') { p.nx = !!m.v; cast(); }
    else if (m.t === 'bye') { if (R.ph === 'lobby') R.p = R.p.filter(q => q !== p); else { p.on = false; p.left = 1; if (E.S.pl?.[p.f]) { const own = p.f; E.leave(own); } if (R.ph === 'play' && E.S.win) R.ph = 'end'; } cast({ a: 'left', who: p.name }); }
    else if (m.t === 'set' && R.ph === 'lobby') {
      let why = '';
      if (m.f !== undefined) { if (!m.f) p.f = 0; else if (!E.P[m.f]) return; else if (free(m.f, p.id)) p.f = m.f; else why = 'Bu il başka bir oyuncuya çok yakın.'; if (!p.f) p.rdy = false; }
      if (Number.isInteger(m.color) && TH.COLORS[m.color]) { if (R.p.some(q => q !== p && q.color === m.color)) why = 'Bu renk dolu.'; else p.color = m.color; }
      if (m.rdy !== undefined) p.rdy = !!m.rdy && !!p.f; cast(why ? { by: p.id, why } : {});
    }
  }
  function onMsg(m) {
    if (!m || typeof m.id !== 'string') return; if (m.id === pid) { lastEcho = now(); return; }
    if (m.t === 'deny') { if (m.to === pid && !joined) fail(m.why); return; }
    if (m.t === 'st' || m.t === 'hb') {
      const e = m.t === 'st' ? m.R?.e : m.e; if (!Number.isInteger(e)) return;
      if (host()) { if (e > R.e || e === R.e && m.id < pid) { R.host = m.id; if (m.t === 'hb') { send({ t: 'sync' }); return; } } else return; }
      if (R && joined && e < R.e) return; lastHost = now(); hold = 0;
      if (m.t === 'hb') { if (R && (m.q !== R.q || e !== R.e)) send({ t: 'sync' }); else if (R) dl = now() + m.left; return; }
      if (!Array.isArray(m.R.p) || !m.R.p.some(p => p.id === pid)) { if (joined) { leave(true); cb().fail('Odadan çıkarıldın.'); } return; }
      if (R && joined && e === R.e && m.R.q <= R.q && m.R.host === R.host) return;
      if (m.S && !(m.S.pl && E.ids.every(i => m.S.city?.[i] && m.S.fac?.[m.S.city[i].o]))) return;
      R = m.R; R.host = m.give || m.id; dl = now() + (+m.left || 0); clearTimeout(joinT); const first = !joined; joined = true; if (m.S) { const f = meP().f; E.use(1); E.unpack(m.S, f); }
      store(true); if (m.give === pid) { takeover(); return; } cb().state(m, false, first); return;
    }
    if (host() && now() > hold) asHost(m); else if (m.t === 'ping' && R) seen[m.id] = now();
  }
  function beat() {
    const t = now(), gapT = t - lastTick; lastTick = t;
    if (gapT > 6000) { lastHost = t; hold = t + 3500; for (const k in seen) seen[k] = t; if (!host()) send({ t: 'sync' }); }   /* telefon uykudan döndü */
    if (!R || !joined) return;
    if (t - sent > 3500) { sent = t; send(host() && t > hold ? { t: 'hb', e: R.e, q: R.q, left: Math.max(0, dl - t) } : { t: 'ping' }); }
    if (host()) {
      if (t < hold || t - lastEcho > 9000 && ch.ok === false) return; let ch2 = false;
      for (const p of R.p) { const on = p.id === pid || !p.left && t - (seen[p.id] ??= t) < AWAY; if (on !== p.on) { p.on = on; ch2 = true; } }
      if (R.ph === 'lobby') { const n = R.p.length; R.p = R.p.filter(p => p.id === pid || t - seen[p.id] < 45000); ch2 ||= n !== R.p.length; }
      if (R.ph === 'count' && t >= dl) begin(); else if (R.ph === 'play' && (t >= dl || R.p.every(p => p.nx || !p.on || !E.alive(p.f) || !E.S.pl[p.f]))) round(); else if (ch2) cast();
    } else if (t - lastHost > LOST && t - lastEcho < 5000) {   /* hakem kayıp, benim bağlantım sağlam: sıradaki devralır */
      const L = R.p.filter(p => p.id !== R.host && !p.left && (p.id === pid || t - (seen[p.id] || 0) < 9000)), i = L.findIndex(p => p.id === pid);
      if (t - lastHost > LOST + i * 3000) takeover();
    }
  }
  function takeover() { R.e++; R.host = pid; for (const p of R.p) seen[p.id] ??= now(); if (R.ph !== 'lobby') dl = Math.max(dl, now() + 15000); if (R.ph === 'count') R.ph = 'lobby'; cast({ a: 'host' }); }
  const fail = why => { leave(true); cb().fail(why); };
  async function start(c, name, make) {
    leave(true); const s = session(); code = c; nick = clean(name); pid = s && s.code === c ? s.pid : rnd(10, 'abcdefghijkmnpqrstuvwxyz23456789'); joined = false; let up = false;
    E.use(1); lastTick = lastEcho = lastHost = now(); seen = {}; hold = 0; const mine = {}; TH.Net.token = mine;
    const c2 = await channel(c, m => TH.Net.token === mine && onMsg(m), ok => {
      if (TH.Net.token !== mine) return; cb().link(ok); if (!ok) return; lastHost = now();
      if (joined) { send({ t: host() ? 'ping' : 'sync' }); return; } if (up) return; up = true;
      if (make) { R = { e: 1, q: 0, host: pid, ph: 'lobby', o: { n: 4, d: 1, s: 60 }, p: [] }; enter(pid, nick); joined = true; seen[pid] = now(); clearTimeout(joinT); store(); cast(); }
      else { send({ t: 'hi', name: nick }); setTimeout(() => !joined && send({ t: 'hi', name: nick }), 2500);
        clearTimeout(joinT); joinT = setTimeout(() => { if (joined) return; if (s && s.code === c && s.snap) { R = s.snap.R; E.use(1); E.unpack(s.snap.S, meP().f); joined = true; takeover(); } else fail('Bu kodla açık bir oda bulunamadı. Kodu ve odanın açık olduğunu kontrol et.'); }, 7000); }
    });
    if (TH.Net.token !== mine) { c2.close(); return; } ch = c2; tick = setInterval(beat, 500);
    joinT = setTimeout(() => !up && fail('Aktarım sunucularına ulaşılamadı. İnternetini kontrol edip yeniden dene; okul ya da iş ağları bu bağlantıyı engelleyebilir.'), 14000);
  }
  function leave(quiet) {
    clearInterval(tick); clearTimeout(joinT); TH.Net.token = null; const c = ch; ch = null;
    if (c) { if (!quiet && joined) { if (host()) { const n = R.p.find(p => p.id !== pid && p.on); if (n) { if (R.ph === 'lobby') R.p = R.p.filter(p => p.id !== pid); else { const p = meP(); p.on = false; p.left = 1; E.leave(p.f); if (E.S.win) R.ph = 'end'; } R.q++; R.e++; const m = { t: 'st', R: { ...R, host: n.id }, give: n.id, left: Math.max(0, dl - now()), id: pid }; if (R.ph !== 'lobby') m.S = E.pack(); c.send(m); } } else c.send({ t: 'bye', id: pid }); try { localStorage.removeItem(KEY); } catch {} } setTimeout(() => c.close(), 600); }
    R = null; joined = false;
  }
  addEventListener('pagehide', () => store(true));

  TH.Net = {
    cb: null, token: null, session, GAP, clean,
    get R() { return R; }, get pid() { return pid; }, get code() { return code; }, get host() { return host(); }, get me() { return meP(); }, get left() { return Math.max(0, dl - now()); }, get ok() { return !!ch?.ok; },
    get playing() { return !!R && joined && (R.ph === 'play' || R.ph === 'end'); }, get lobby() { return !!R && joined && (R.ph === 'lobby' || R.ph === 'count'); },
    create: name => start(rnd(6, 'ABCDEFGHJKLMNPRSTUVYZ23456789'), name, true), join: (c, name) => start(c, name, false), leave,
    /* Lobide seçilemeyen iller */
    locked() { const s = new Set(); for (const p of R.p) if (p.id !== pid && p.f) { const d = E.dist(p.f); for (const i of E.ids) if (d[i] < gap()) s.add(i); } return s; },
    ask(o) { if (host()) asHost({ ...o, id: pid }); else send(o); },
    opt(o) { if (!host() || R.ph !== 'lobby') return; Object.assign(R.o, o); if (R.o.n < R.p.length) R.o.n = R.p.length; const keep = []; for (const p of R.p) { if (p.f && keep.some(k => !far(k, p.f))) { p.f = 0; p.rdy = false; } if (p.f) keep.push(p.f); } cast(); },
    kick(id) { if (host() && R.ph === 'lobby' && id !== pid) { R.p = R.p.filter(p => p.id !== id); cast(); } },
    go() { if (!host() || R.ph !== 'lobby' || R.p.length < 2 || !R.p.every(p => p.f && (p.rdy || p.id === pid))) return; R.ph = 'count'; dl = now() + 3400; cast({ a: 'count' }); },
    again() { if (!host() || R.ph !== 'end') return; R.ph = 'lobby'; R.p = R.p.filter(p => !p.left && p.on); for (const p of R.p) { p.rdy = false; p.nx = false; } cast(); }
  };
}
