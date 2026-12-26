/* Çevrim içi ekranlar: katılma penceresi, lobi, süreli tur ve sonuç. Kurallar engine.js, ağ net.js içinde. */
{
  const U = TH.UI, N = TH.Net, E = TH.E, V = TH.Map, A = TH.Audio, { $, nf, ic, pop, P, toast, modal, dlg } = U;
  const LIVE = 'https://mozturk4.github.io/turkiyenin-hakimi/', SECS = [30, 60, 90];
  const hosted = !!window.claude || /claude/i.test(location.hostname);   /* Claude içindeki sayfa dış bağlantıya izin vermez */
  const col = c => TH.COLORS[c]?.[1] || '#888';
  let name = ''; try { name = localStorage.getItem('th-ad') || ''; } catch {}
  let queue = [], pumping = false, wait = 0, waitT, inGame = false, away = {}, lastH = 0, offT, ended = false;

  /* ---- Giriş penceresi ---- */
  function door(code = '', err = '') {
    if (hosted) { modal('Online oyna', `<p>Online mod, oyunun herkese açık sayfasında çalışır. Arkadaşlarınla aynı bağlantıyı açın.</p><a class="btn orange" href="${LIVE}" target="_blank" rel="noopener">Oyun sayfasını aç</a><p class="note">${LIVE}</p>`); return; }
    const s = N.session(); modal('Arkadaşlarınla oyna', `${err ? `<p class="note bad">${err}</p>` : ''}<label class="fld" for="nick">Adın<input id="nick" maxlength="12" autocomplete="nickname" placeholder="Örneğin Ali"></label>
      ${s && s.code !== code ? `<button class="btn green" data-act="oback">Odaya geri dön: ${s.code}</button>` : ''}
      <button class="btn orange" data-act="omake">${ic('crown')}Yeni oda kur</button><form id="jf"><label class="fld" for="code">Oda kodu<input id="code" maxlength="6" autocapitalize="characters" autocomplete="off" spellcheck="false" placeholder="6 harf veya rakam"></label><button class="btn teal">Katıl</button></form>
      <p class="note">2-6 kişi aynı haritada, aynı anda oynar. Bağlantı ücretsiz genel aktarım sunucularından geçer; hamleler oda koduyla şifrelenir.</p>`);
    $('nick').value = name; $('code').value = code; if (!name) $('nick').focus();
  }
  const saveName = () => { name = N.clean($('nick')?.value || name); if ($('nick') && !$('nick').value.trim()) { $('nick').focus(); toast('Önce adını yaz'); return false; } try { localStorage.setItem('th-ad', name); } catch {} return true; };
  const waiting = t => { modal('Bağlanılıyor', `<div class="deal">${ic('people')}<p>${t}</p></div><button class="btn white" data-act="ocancel">Vazgeç</button>`); };

  /* ---- Lobi ---- */
  let baseH = 0;
  function lobby() {
    const R = N.R, me = N.me; if (!me) return; const H = N.host, lock = N.locked(), hum = {}, b = me.f && E.base[me.f], cnt = R.ph === 'count', others = R.p.filter(p => p.id !== R.host), ok = R.p.length > 1 && R.p.every(p => p.f && (p.rdy || p.id === R.host));
    for (const p of R.p) if (p.f) hum[p.f] = p.color; document.documentElement.style.setProperty('--me', col(me.color));
    const why = R.p.length < 2 ? 'Arkadaşlarını bekliyorsun' : R.p.some(p => !p.f) ? 'Herkes il seçmeli' : !ok ? 'Herkes hazır olmalı' : 'Oyunu başlat';
    $('setup').innerHTML = `<div class="half"><div class="codebox"><div><span>Oda kodu</span><strong>${N.code}</strong></div><button class="btn teal" data-act="oinv">Davet et</button><button class="ic" data-act="oleave" aria-label="Odadan ayrıl">${ic('x')}</button></div>
      <div class="plist">${R.p.map(p => `<div class="${p.on ? '' : 'off'}"><i style="background:${col(p.color)}">${p.id === R.host ? ic('crown') : ''}</i><b>${p.name}${p.id === me.id ? ' (sen)' : ''}</b><span>${p.f ? P[p.f].n : 'il seçiyor'}</span>${p.id === R.host ? '<em>kurucu</em>' : p.rdy ? '<em class="good">hazır</em>' : '<em>bekliyor</em>'}${H && p.id !== me.id ? `<button class="x" data-act="okick" data-k="${p.id}" aria-label="${p.name} oyuncusunu çıkar">${ic('x')}</button>` : ''}</div>`).join('')}</div></div>
      <div class="half"><div class="pickc sm"><div style="flex:1"><h2>${me.f ? P[me.f].n : 'Haritadan ilini seç'}</h2><p>${b ? `Tur başı destek +${nf(E.evenOut[me.f])}, ${E.NB[me.f].length} komşu` : `Koyu iller başka oyunculara ${N.GAP[R.o.n]} adımdan yakın`}</p></div><button class="ic" data-act="find" aria-label="Şehir bul">${ic('find')}</button><button class="ic" data-act="rand" aria-label="Rastgele uygun il">${ic('dice')}</button></div>
      <div class="sw" role="group" aria-label="Rengin">${TH.COLORS.map((c, i) => { const t = R.p.some(p => p.id !== me.id && p.color === i); return `<button data-act="ocol" data-n="${i}" style="background:${c[1]}" aria-label="${c[0]}${t ? ', dolu' : ''}" aria-pressed="${i === me.color}" ${t ? 'disabled' : ''}></button>`; }).join('')}</div>
      ${H ? `<div class="opts"><div class="seg" role="group" aria-label="Oyuncu sayısı">${[2, 4, 6].map(n => `<button data-act="oset" data-k="n" data-n="${n}" aria-pressed="${R.o.n === n}" ${n < R.p.length ? 'disabled' : ''}>${n} kişi</button>`).join('')}</div><div class="seg" role="group" aria-label="Tur süresi">${SECS.map(n => `<button data-act="oset" data-k="s" data-n="${n}" aria-pressed="${R.o.s === n}">${n} sn</button>`).join('')}</div><div class="seg" role="group" aria-label="Rakip zorluğu">${TH.DIFF.map((d, i) => `<button data-act="oset" data-k="d" data-n="${i}" aria-pressed="${R.o.d === i}">${d.n}</button>`).join('')}</div></div>
      <button class="btn orange" data-act="ogo" ${ok && !cnt ? '' : 'disabled'}>${why}</button>` : `<p class="note">En çok ${R.o.n} kişi, tur ${R.o.s} saniye, rakipler ${TH.DIFF[R.o.d].n.toLocaleLowerCase('tr')}.</p><button class="btn ${me.rdy ? 'white' : 'orange'}" data-act="ordy" ${me.f && !cnt ? '' : 'disabled'}>${me.rdy ? 'Hazırsın, vazgeçmek için dokun' : me.f ? 'Hazırım' : 'Önce ilini seç'}</button>`}</div>`;
    V.V.me = 0; V.palette(hum); for (const i of E.ids) V.V.own[i] = i; V.V.lock = lock; V.V.nick = Object.fromEntries(R.p.filter(p => p.f).map(p => [p.f, p.name])); V.select(me.f || 0); V.sync0();
    const h = $('setup').offsetHeight; if (Math.abs(h - baseH) > 3) { baseH = h; U.pads(); }
  }
  function showLobby() {
    inGame = ended = false; queue = []; U.calm(); E.S = null; U.st.ch = 1; U.look(1); U.id = 0; $('card').hidden = true; document.body.classList.remove('carded'); for (const i of ['hud', 'bar', 'tools', 'over', 'battle', 'tri', 'pls']) $(i).hidden = true;
    $('start').hidden = false; $('start').firstElementChild.textContent = 'Online lobi'; V.V.title = true; baseH = 0; if (dlg.open) dlg.close(); lobby(); requestAnimationFrame(() => { U.pads(); V.fit(400); });
  }

  /* ---- Oyun ---- */
  function enter(fresh) {
    const S = E.S, R = N.R; inGame = true; ended = false; U.busy = false; document.documentElement.style.setProperty('--me', col(S.color)); U.look(1); $('start').hidden = true; if (dlg.open) dlg.close(); for (const i of ['hud', 'bar', 'tools', 'pls']) $(i).hidden = false;
    V.V.title = false; V.V.me = S.me; paint(); V.select(0); U.hud(); U.pads(); const c = E.owned(S.me); if (c.length) { if (fresh) U.open(S.me); else V.focus(c.includes(S.me) ? S.me : c[0], U.isWide() ? .32 : .24, 500); }
    if (fresh) { A.play('win'); toast(`Başladı! İlk ${S.goal} ili alan ya da ayakta kalan son oyuncu kazanır.`, 'good', 4500); }
  }
  /* Renkler başlangıç illerine bağlıdır; ayrılan oyuncunun ili rakip rengine döner */
  let painted = '';
  function paint() { const S = E.S, hum = {}, nick = {}; for (const f in S.pl) { hum[f] = S.pl[f].color; nick[f] = S.pl[f].name; } const k = JSON.stringify(hum); if (k !== painted || !V.colorOf(S.me)) { painted = k; V.palette(hum); } V.V.nick = nick; }
  function strip() {
    const R = N.R, S = E.S; if (!R || !S?.pl) return; $('pls').innerHTML = R.p.filter(p => !p.left).map(p => `<span class="${p.on ? '' : 'off'} ${p.nx ? 'nx' : ''}"><i style="background:${col(p.color)}"></i>${p.id === N.pid ? 'Sen' : p.name}<b>${E.owned(p.f).length}</b></span>`).join('');
    clock();
    const me = N.me, act = R.p.filter(p => p.on && !p.left && S.pl[p.f] && E.alive(p.f)), out = !E.alive(S.me); $('b-end').firstElementChild.textContent = out ? 'İzliyorsun' : me.nx ? `Bekleniyor ${act.filter(p => p.nx).length}/${act.length}` : 'Turum bitti'; $('b-end').disabled = out; $('b-end').classList.toggle('done', !!me.nx);
  }
  function clock() { if (!inGame || !E.S) return; const s = Math.ceil(N.left / 1000); $('h-turn').textContent = E.S.win ? 'Oyun bitti' : `Tur ${E.S.turn} · ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; $('h-turn').classList.toggle('late', s <= 10 && !E.S.win); if (s <= 5 && s > 0 && s !== lastH && !N.me?.nx) { lastH = s; A.play('tap'); } }
  setInterval(clock, 250);

  function act(a, x) { if (wait || E.S.win) return; wait = Math.floor(Math.random() * 1e9) + 1; document.body.classList.add('sending'); clearTimeout(waitT); waitT = setTimeout(() => { free(); toast('Hamle ulaşmadı, bağlantını kontrol edip yeniden dene', 'bad'); }, 5000); N.ask({ t: 'act', a, x, n: wait }); }
  const free = () => { wait = 0; clearTimeout(waitT); document.body.classList.remove('sending'); };
  const TXT = { rec: ['coin', (x, r) => `+${nf(r)} asker`], udef: ['build', () => 'Sur güçlendi'], ueco: ['build', () => 'Ekonomi büyüdü'] };
  function answer(m) {
    const x = m.x, r = m.r, S = E.S;
    if (m.a === 'no') return; if (m.a === 'offer' && r !== null && r !== undefined) { A.play(r ? 'ally' : 'no'); U.allyRes(r, x.f); return; }
    if (!r) { A.play('no'); toast('Bu hamle artık geçerli değil'); return; }
    if (TXT[m.a]) { A.play(TXT[m.a][0]); V.ring(x.c, '#ffe14a', 46); V.floatText(x.c, TXT[m.a][1](x, r), '#ffe14a'); }
    else if (m.a === 'utech') { A.play('tech'); if (dlg.open) U.tech(); }
    else if (m.a === 'gat') { A.play('march'); r.from.forEach((s, i) => V.march(s, x.c, V.colorOf(S.me), false, i * 30)); V.floatText(x.c, `+${nf(r.sum)} asker`, '#ffe14a'); if (U.ui.mode === 'gat') U.ui.mode = 'info'; }
    else if (m.a === 'yes') { A.play('ally'); toast(`${E.nm(x.f)} müttefikin oldu, hediyesi ${nf(r)} altın`, 'good', 3200); }
    else if (m.a === 'betray') { A.play('lose'); toast(`${E.nm(x.f)} ile ittifakını bozdun`, 'bad'); }
  }
  /* Uzaktaki savaşlar oyunu durdurmadan akar */
  function far(e) { e.srcs.forEach(s => V.march(s, e.target, V.colorOf(e.atk), E.human(e.atk))); setTimeout(() => { if (e.win) { V.capture(e.target, e.atk); if (E.human(e.atk)) { V.ring(e.target, V.colorOf(e.atk), 70); A.play('hit'); } } else V.smoke(e.target, 4); }, U.slow() ? 0 : 420); }

  async function pump() {
    if (pumping) return; pumping = true;
    while (queue.length) {
      const m = queue.shift(), S = E.S; if (!S?.pl) continue; paint(); U.hudOnly(); let shown = 0; const late = queue.length > 3;
      if (m.by === N.pid && m.n && m.n === wait) { free(); if (m.a !== 'atk') answer(m); else if (!m.r) { A.play('no'); toast('Bu saldırı artık geçerli değil'); } }
      if (m.a === 'round') { U.id = 0; U.render(); A.play('turn'); }
      if (m.a === 'left') toast(`${m.who} oyundan ayrıldı`); if (m.a === 'host' && N.host) toast('Kurucu koptu, odayı artık senin cihazın yönetiyor', '', 3500);
      for (const e of m.ev || []) {
        const mine = e.atk === S.me, hit = e.def === S.me;
        if ((mine || hit && shown++ < 2) && !late) { U.busy = true; if (U.id) { U.id = 0; U.render(); } const z = V.cam.s; V.focus(e.target, Math.max(z, U.isWide() ? .45 : .36), 260); await new Promise(r => setTimeout(r, U.slow() ? 0 : 200)); if (!E.S?.pl) break; await U.show(e, hit); U.busy = false; if (mine) { V.focus(e.target, z, 380); U.talk(e); } }
        else { far(e); if (hit && e.win) toast(`${P[e.target].n} düştü, alan: ${E.nm(e.atk)}`, 'bad'); if (m.a === 'round') await new Promise(r => setTimeout(r, late || U.slow() ? 0 : 60)); }
        if (e.win && E.human(e.def) && e.gone && !hit) toast(`${E.nm(e.def)} elendi!`, 'foe', 3500);
        if (hit && e.gone) toast('Son şehrin düştü. Oyunu izlemeye devam edebilirsin.', 'bad', 5000);
      }
      if (!E.S?.pl) break; const nw = m.nw || [];
      if (m.a === 'round' && !E.S.win && E.alive(E.S.me)) { A.play('coin'); toast(`Tur ${E.S.turn}: +${nf(E.income(E.S.me))} altın`, 'good'); if (E.S.turn === TH.DIFF[E.S.diff].grace) toast('Barış dönemi bitiyor, rakip beylikler artık sana saldırabilir!', 'bad', 4000); if (E.S.ask) U.proposal(E.S.ask); }
      for (const [t, c] of nw.slice(0, 2)) toast(t, c, 3400);
      if (!queue.length) { if (!m.ev?.length || U.slow()) U.hud(); else { U.hudOnly(); setTimeout(() => { if (inGame && !pumping && E.S?.pl) { U.hud(); if (U.id && !U.busy) U.render(); } }, 1150); } if (U.id && !U.busy && !['atk', 'gat'].includes(U.ui.mode)) U.render(); else if (U.id && !U.busy && ['atk', 'gat'].includes(U.ui.mode) && m.a === 'gat') U.render(); }
    }
    pumping = false; if (E.S?.win) over();
  }

  function over() {
    const S = E.S; if (!S?.pl || !S.win) return false; if (ended) return true; ended = true; U.id = 0; U.render(); if (dlg.open) dlg.close(); const win = S.win === S.me, el = $('over'), L = Object.keys(S.pl).map(Number).sort((a, b) => (b === S.win) - (a === S.win) || E.owned(b).length - E.owned(a).length); el.className = win ? 'win' : '';
    el.innerHTML = (win ? [...Array(46)].map((_, i) => `<i class="cf" style="left:${Math.random() * 100}%;background:${col(i % 8)};animation-duration:${(2.6 + Math.random() * 3).toFixed(2)}s;animation-delay:-${(Math.random() * 5).toFixed(2)}s"></i>`).join('') : '')
      + `<article>${ic(win ? 'crown' : 'castle')}<h2>${win ? 'Zafer senin!' : S.win === -1 ? 'Kimse ayakta kalmadı' : `${E.nm(S.win)} kazandı`}</h2><p>${S.turn}. turda bitti.</p><div class="list">${L.map((f, i) => `<div class="pick rk"><b>${i + 1}</b><i style="background:${V.colorOf(f)}"></i><span>${f === S.me ? 'Sen' : S.pl[f].name}</span><em>${E.owned(f).length} şehir, ${S.pl[f].st.won} fetih</em></div>`).join('')}</div><div id="ov-b"></div></article>`;
    el.hidden = false; overBtn(); A.play(win ? 'grand' : 'lose'); if (win) { V.fit(900); U.confetti(); } return true;
  }
  const overBtn = () => { const b = $('ov-b'); if (b) b.innerHTML = (N.host ? '<button class="btn orange" data-act="oagain">Aynı ekiple yeniden</button>' : '<p class="note">Kurucu yeni oyunu başlatınca lobiye döneceksin.</p>') + '<button class="btn white" data-act="oleave1">Ana ekrana dön</button>'; };

  /* ---- Ağdan gelen durum ---- */
  let cd;
  function countdown() { clearInterval(cd); const el = $('count'); let last = -1; const f = () => { if (N.R?.ph !== 'count') { clearInterval(cd); el.hidden = true; return; } const n = Math.max(1, Math.ceil(N.left / 1000 - .4)); if (n !== last) { last = n; el.hidden = false; el.innerHTML = `<b>${Math.min(3, n)}</b>`; A.play('march'); } }; f(); cd = setInterval(f, 80); }
  N.cb = {
    state(m, self, first) {
      const R = N.R; if (!R) return; if (first && dlg.open) dlg.close();
      for (const p of R.p) if (p.id !== N.pid && !p.left) { if (away[p.id] === undefined) away[p.id] = p.on; else if (away[p.id] !== p.on) { away[p.id] = p.on; toast(p.on ? `${p.name} geri döndü` : `${p.name} koptu, geri dönebilir`); } }
      if (R.ph === 'lobby' || R.ph === 'count') {
        if (inGame || $('start').hidden || $('start').firstElementChild.textContent !== 'Online lobi') showLobby(); else lobby(); if (R.ph === 'count') countdown(); if (m.why && m.by === N.pid) { A.play('no'); toast(m.why, 'bad'); } return;
      }
      $('count').hidden = true; if (!E.S?.pl) return; if (!inGame) { enter(m.a === 'begin'); if (E.S.win) over(); return; }
      if (m.R.ph === 'end') overBtn(); m.nw = E.S.pl[E.S.me]?.nw || []; queue.push(m); if (pumping) { paint(); U.hudOnly(); } pump();
    },
    fail(why) { back(); door(N.code, why); },
    link(ok) { clearTimeout(offT); if (!N.R) return; if (ok) { if ($('net')) $('net').remove(); } else offT = setTimeout(() => { if (N.R && !N.ok && !$('net')) $('app').insertAdjacentHTML('beforeend', '<div id="net" role="status">Bağlantı koptu, yeniden bağlanılıyor</div>'); }, 1500); }
  };
  /* Tek kişilik ekrana dön; kayıtlı oyun varsa kaldığı yerden açılır */
  function back() { inGame = false; free(); queue = []; away = {}; painted = ''; clearInterval(cd); $('net')?.remove(); for (const i of ['count', 'pls', 'over', 'battle', 'tri']) $(i).hidden = true; U.calm(); U.busy = false; $('b-end').disabled = false; $('b-end').classList.remove('done'); $('b-end').firstElementChild.textContent = 'Turu bitir'; $('h-turn').classList.remove('late'); if (E.S?.pl) E.S = null; if (E.S) return; TH.boot({}, true); }

  Object.assign(U.ACT, {
    online() { door(); }, omake() { if (!saveName()) return; prep(); waiting('Oda kuruluyor.'); N.create(name); }, ojoin() { const c = $('code').value.toUpperCase().replace(/[^A-Z0-9]/g, ''); if (c.length !== 6) { $('code').focus(); toast('Oda kodu 6 karakter olmalı'); return; } if (!saveName()) return; prep(); waiting(`${c} odasına katılıyorsun.`); N.join(c, name); },
    oback() { const s = N.session(); if (!s) return; name = s.nick || name; prep(); waiting(`${s.code} odasına dönüyorsun.`); N.join(s.code, name); }, ocancel() { N.leave(); dlg.close(); back(); },
    async oinv() { const url = location.origin + location.pathname + '#' + N.code, t = `Türkiye'nin Hâkimi: odama katıl, kod ${N.code}`; try { if (navigator.share && matchMedia('(pointer:coarse)').matches) { await navigator.share({ title: "Türkiye'nin Hâkimi", text: t, url }); return; } await navigator.clipboard.writeText(url); toast('Davet bağlantısı kopyalandı', 'good'); } catch (e) { if (e?.name !== 'AbortError') modal('Davet et', `<p>Bu bağlantıyı arkadaşlarına gönder:</p><input id="q0" readonly value="${url}" aria-label="Davet bağlantısı">`); } },
    ocol(n) { N.ask({ t: 'set', color: n }); }, ordy() { N.ask({ t: 'set', rdy: !N.me.rdy }); }, oset(n, k) { N.opt({ [k]: n }); }, okick(_, k) { N.kick(k); }, ogo() { N.go(); }, oagain() { N.again(); },
    oleave() { modal('Odadan ayrıl', `<p>${inGame ? 'Şehirlerin yapay zekâya geçer ve geri dönemezsin.' : 'Yerin boşalır, kodla yeniden katılabilirsin.'}</p><div class="row"><button class="btn white" data-act="dclose">Kal</button><button class="btn red" data-act="oleave1">Ayrıl</button></div>`); }, oleave1() { if (dlg.open) dlg.close(); N.leave(); if (location.hash) history.replaceState(null, '', location.pathname); back(); }
  });
  for (const a of ['oleave', 'oleave1', 'oagain', 'ocancel']) U.FREE.add(a);
  const prep = () => { U.busy = false; if (E.S && !E.S.pl) E.S = null; };

  TH.Online = {
    act, over, strip, lobby, pick(id) { const me = N.me; if (N.R.ph !== 'lobby') return; if (me.f === id) return; if (N.locked().has(id)) { A.play('no'); toast(`${P[id].n} kilitli: başka bir oyuncuya ${N.GAP[N.R.o.n]} adımdan yakın`, 'bad'); return; } A.play('pick'); N.ask({ t: 'set', f: id }); },
    rand() { const L = N.locked(), F = E.ids.filter(i => !L.has(i)); if (F.length) this.pick(F[Math.floor(Math.random() * F.length)]); },
    ready() { if (!E.alive(E.S.me)) return; A.play('turn'); N.ask({ t: 'nx', v: !N.me.nx }); },
    menu() { modal('Menü', `<div class="row"><button class="btn ${A.set.sfx ? 'green' : 'white'}" data-act="sfx">Efekt ${A.set.sfx ? 'açık' : 'kapalı'}</button><button class="btn ${A.set.mus ? 'green' : 'white'}" data-act="mus">Müzik ${A.set.mus ? 'açık' : 'kapalı'}</button></div><button class="btn teal" data-act="ohelp">Online nasıl oynanır?</button><button class="btn red" data-act="oleave">Oyundan ayrıl</button><p class="note">Oda ${N.code}. Sayfa kapanırsa aynı bağlantıyla 3 saat içinde dönebilirsin.</p>`); },
    boot() { const h = location.hash.slice(1).toUpperCase(); if (/^[A-Z0-9]{6}$/.test(h) && !N.R) { const s = N.session(); if (s && s.code === h && !hosted) { name = s.nick || name; prep(); waiting(`${h} odasına dönüyorsun.`); N.join(h, name); } else door(h); } }
  };
  U.ACT.ohelp = () => modal('Online nasıl oynanır?', `<div class="how">${[['people', 'Herkes aynı turu aynı anda oynar. Hamlen anında haritaya işlenir, önce davranan kazanır.'], ['flask', 'Süre bitince ya da herkes <b>Turum bitti</b> deyince rakip beylikler oynar ve yeni tur başlar.'], ['castle', '41 ili alan ya da ayakta kalan son oyuncu kazanır.'], ['shield', 'Başlangıçta oyuncuların arasında güvenli mesafe vardır, önce çevreni büyüt.']].map(([i, t]) => `<div>${ic(i)}<p>${t}</p></div>`).join('')}</div>`);
  $('dlg').addEventListener('cancel', e => { if (dlg.querySelector('[data-act=ocancel]')) e.preventDefault(); });
  addEventListener('hashchange', () => TH.Online.boot());
}
