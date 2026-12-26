/* Arayüz: paneller, savaş gösterimi, kayıt ve oyun akışı. */
{
  const E = TH.E, V = TH.Map, A = TH.Audio, P = E.P, $ = id => document.getElementById(id), KEY = 'th-kayit-1';
  const nf = n => Math.round(n).toLocaleString('tr-TR'), ic = n => `<svg aria-hidden="true"><use href="#i-${n}"/></svg>`;
  const slim = matchMedia('(max-width:760px) and (orientation:portrait)'), isWide = () => !slim.matches;
  const wait = ms => new Promise(r => setTimeout(r, ms)), calm = matchMedia('(prefers-reduced-motion:reduce)');
  const SFX = { 0: "ı", 1: "i", 2: "si", 3: "ü", 4: "ü", 5: "i", 6: "sı", 7: "si", 8: "i", 9: "u", 10: "u", 20: "si", 30: "u", 40: "ı", 50: "si", 60: "ı", 70: "i", 80: "i" };
  const inin = n => `${n}'${n % 10 ? SFX[n % 10] : SFX[n]}`;
  const pop = n => n >= 1e6 ? (n / 1e6).toFixed(1).replace('.', ',') + ' milyon' : nf(n);
  const foe = f => f === E.S.me ? 'Sen' : `${P[f].n} Beyliği`;
  let ui = { id: 0, mode: 'info' }, busy = false, st = { me: 44, color: 0, diff: 1 }, atk = null, skip = null, saveOk = true;

  /* ---- Kayıt: her hamleden sonra bu tarayıcıya yazılır ---- */
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(E.S)); } catch { saveOk = false; } };
  const valid = s => s && s.v === 1 && s.city && s.fac && E.ids.every(i => s.city[i] && s.fac[i] && s.fac[s.city[i].o]) && P[s.me] && TH.COLORS[s.color] && TH.DIFF[s.diff];
  const load = () => { try { const s = JSON.parse(localStorage.getItem(KEY)); return valid(s) ? s : null; } catch { return null; } };
  const wipe = () => { try { localStorage.removeItem(KEY); } catch {} };

  function toast(t, c = '', ms = 2300) { const d = document.createElement('div'); d.className = 'toast ' + c; d.textContent = t; $('toasts').append(d); while ($('toasts').children.length > 3) $('toasts').firstChild.remove(); setTimeout(() => d.remove(), ms); }

  /* ---- Üst panel ---- */
  function hud() {
    const S = E.S, me = S.me, n = E.owned(me).length, pct = (n / 81 * 100).toFixed(1).replace('.', ',');
    $('h-name').textContent = P[me].n; $('h-turn').textContent = `Tur ${S.turn}`; $('h-gold').textContent = nf(S.fac[me].m); $('h-inc').textContent = '+' + nf(E.income(me));
    $('h-army').textContent = nf(E.totalTroops(me)); $('h-city').textContent = `${n}/81`; $('dom-fill').style.width = n / 81 * 100 + '%'; $('dom-txt').textContent = `81 ilin ${inin(n)} kontrolünde: %${pct} hâkimiyet`;
    $('b-tech').textContent = `Teknoloji ${S.fac[me].k}`;
    const can = !busy && E.owned(me).some(c => !S.city[c].a && S.city[c].t > 50 && E.targets(c).some(t => E.atkPower([c], .9) > E.defPower(t) * .95)); $('b-end').classList.toggle('go', !busy && !can);
    $('b-mute').innerHTML = ic(A.set.sfx || A.set.mus ? 'snd' : 'mute'); V.sync();
  }
  const pads = () => {
    const c = $('card'), wide = isWide(), on = !c.hidden, box = c.getBoundingClientRect(), h = $('hud').hidden ? 0 : $('hud').offsetHeight;
    if (!$('start').hidden) { const s = $('setup').getBoundingClientRect(); V.setPad({ t: $('start').firstElementChild.offsetHeight + 24, b: innerHeight - s.top, l: 0, r: 0 }); return; }
    V.setPad({ t: h, l: 0, r: on && wide ? innerWidth - box.left : 0, b: on && !wide ? innerHeight - box.top : 76 });
  };
  document.fonts?.ready.then(() => pads());
  addEventListener('resize', () => requestAnimationFrame(pads));

  /* ---- Şehir kartı ---- */
  const cls = p => p >= .7 ? 'good' : p >= .4 ? 'mid' : 'bad', pc = p => '%' + Math.round(p * 100);
  const pips = n => `<div class="pips">${[...Array(E.MAXL)].map((_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</div>`;
  const stats = (id, S) => {
    const b = E.base[id], c = S && S.city[id], inc = S ? E.cityIncome(id) : Math.round(b.eco * 4 * (b.kind === 'gelir' ? 1 + b.val / 100 : 1));
    return `<div class="stats">${[['people', 'Nüfus', pop(b.pop)], ['sword', 'Askerî güç', nf(c ? c.t : b.troops)], ['chart', 'Ekonomi', c ? E.ecoOf(id) : b.eco],
      ['shield', 'Savunma', c ? nf(E.defPower(id) - c.t * E.techMul(c.o)) + ` · sv ${c.d}` : nf(b.militia)], ['coin', 'Tur başı gelir', '+' + nf(inc)], ['castle', 'Komşu il', E.NB[id].length]].map(([i, l, v]) => `<div>${ic(i)}<span>${l}</span><b>${v}</b></div>`).join('')}</div>`;
  };
  const perk = id => { const b = E.base[id], k = TH.PERK[b.kind]; return `<div class="perk">${ic(k.icon)}<div><b>${b.title}</b>${k.t(b.val)}</div></div>`; };

  function render(anim) {
    const el = $('card'), { id, mode } = ui, S = E.S; document.body.classList.toggle('carded', !!id);
    if (!id || !S) { el.hidden = true; V.select(0); pads(); return; }
    const c = S.city[id], own = c.o === S.me, F = S.fac[S.me]; let h = '';
    if (mode === 'info' && own) {
      const t = E.targets(id), g = E.gatherable(id);
      h = stats(id, S) + perk(id) + `<div class="row"><button class="btn red" data-act="tgt" ${t.length && !c.a && c.t > 0 ? '' : 'disabled'}>${ic('sword')}Saldır</button><button class="btn green" data-act="dev">${ic('hammer')}Geliştir</button></div>
        <button class="btn teal" data-act="gat" ${g.length ? '' : 'disabled'}>${ic('helm')}Buraya asker topla</button>` + (c.a ? '<p class="note">Bu şehrin ordusu bu tur hamlesini yaptı. Sonraki tur yeniden hazır.</p>' : !t.length ? '<p class="note">Bu şehrin düşman komşusu yok. Askerini cepheye topla.</p>' : '');
    } else if (mode === 'info') {
      const src = E.sources(S.me, id), rdy = src.filter(i => !S.city[i].a && S.city[i].t > 0), pr = TH.PERS[S.fac[c.o].p];
      const p = rdy.length ? E.chance(E.atkPower(rdy, 1), E.defPower(id)) : 0;
      h = stats(id, S) + perk(id) + `<p class="note"><b>${pr.n}:</b> ${pr.d}</p>
        <button class="btn red" data-act="atk" ${rdy.length ? '' : 'disabled'}>${ic('sword')}Saldır${rdy.length ? ` · ${pc(p)} şans` : ''}</button>` + (rdy.length ? '' : `<p class="note">${src.length ? 'Komşu şehirlerindeki ordular bu tur hamlesini yaptı.' : 'Sınırın yok. Yalnızca topraklarına komşu illere saldırabilirsin.'}</p>`);
    } else if (mode === 'dev') {
      const tc = E.troopCost(S.me), mx = E.maxRecruit(id), buy = n => `<button class="btn yellow" data-act="rec" data-n="${n}" ${n > 0 && F.m >= Math.ceil(tc * n / 100) ? '' : 'disabled'}>+${nf(n)}<small>${ic('coin')}${nf(Math.ceil(tc * n / 100))}</small></button>`;
      const up = (i, t, d, l, cost, act) => `<div class="buy">${ic(i)}<div><b>${t} · seviye ${l}</b><span>${d}</span>${pips(l)}</div><button class="btn green" data-act="${act}" ${l < E.MAXL && F.m >= cost ? '' : 'disabled'}>${l < E.MAXL ? ic('coin') + nf(cost) : 'Tam'}</button></div>`;
      h = `<div class="buy">${ic('helm')}<div><b>Asker satın al</b><span>Şehirde ${nf(c.t)} asker var. Hazinen: ${nf(F.m)} altın</span></div></div><div class="trio">${buy(100)}${buy(500)}${mx > 0 && mx !== 100 && mx !== 500 ? buy(mx) : buy(1000)}</div>`
        + up('shield', 'Savunma', 'Her seviye savunan orduyu %10 güçlendirir', c.d, E.defCost(id), 'udef') + up('chart', 'Ekonomi', `Tur geliri +${nf(E.cityIncome(id))}, sonraki seviye +${nf(E.cityIncome(id) * (1 + .15 * (c.e + 1)) / (1 + .15 * c.e))}`, c.e, E.ecoCost(id), 'ueco');
    } else if (mode === 'tgt') {
      h = '<p class="note">Hangi komşuya saldıracaksın? Oran, bu şehrin tüm ordusuyla kazanma şansın.</p><div class="list">' + E.targets(id).map(t => { const p = E.chance(E.atkPower([id], 1), E.defPower(t)); return `<button class="pick" data-act="aim" data-n="${t}"><i style="background:${V.colorOf(S.city[t].o)}"></i><span>${P[t].n}</span><em>${nf(S.city[t].t)} asker</em><b class="${cls(p)}">${pc(p)}</b></button>`; }).join('') + '</div>';
    } else if (mode === 'atk') {
      h = `<div class="list">${E.sources(S.me, id).map(s => { const x = S.city[s]; return `<button class="pick" data-act="src" data-n="${s}" aria-pressed="${atk.src.includes(s)}" ${x.a || x.t < 1 ? 'disabled' : ''}><i style="background:${V.colorOf(S.me)}"></i><span>${P[s].n}</span><em>${x.a ? 'hamlesini yaptı' : nf(x.t) + ' asker'}</em></button>`; }).join('')}</div>
        <label class="note" for="pct">Gönderilecek asker: <b id="sentn"></b></label><input type="range" id="pct" min="10" max="100" step="5" value="${atk.pct}">
        <div class="odds"><strong id="odd"></strong><span id="odd1"></span><span id="odd2" class="note"></span></div><button class="btn red" id="b-hucum" data-act="fire">${ic('sword')}Hücum!</button>`;
    } else if (mode === 'gat') {
      h = `<p class="note">Topraklarından bağlantılı ${E.gatherable(id).length} şehirden ${P[id].n} iline yürüyüş. Asker gönderen şehirler bu tur saldıramaz.</p>
        <label class="note" for="pct">Gelecek asker: <b id="sentn"></b></label><input type="range" id="pct" min="10" max="100" step="5" value="${atk.pct}">
        <div class="row"><button class="btn white" data-act="gin">Yalnız iç şehirlerden</button><button class="btn teal" data-act="gall">Hepsinden</button></div>`;
    }
    el.style.setProperty('--o', V.colorOf(c.o));
    const sub = mode === 'info' ? (own ? (id === S.me ? 'Başkentin' : 'Senin şehrin') : foe(c.o)) : { dev: 'Geliştir', tgt: 'Hedef seç', atk: 'Saldırı planı', gat: 'Asker topla' }[mode];
    const top = el.scrollTop; el.innerHTML = `<header>${mode === 'info' ? '' : `<button class="ic" data-act="back" aria-label="Geri">${ic('back')}</button>`}<div><h2>${P[id].n}</h2><p>${sub}</p></div><button class="ic" data-act="close" aria-label="Kapat">${ic('x')}</button></header><div class="body">${h}</div>`;
    el.hidden = false; el.scrollTop = anim ? 0 : top; if (anim) { el.style.animation = 'none'; void el.offsetWidth; el.style.animation = ''; }
    V.select(id, own && !c.a && mode !== 'dev' && mode !== 'gat' ? E.targets(id) : mode === 'atk' ? atk.src : []);
    if (mode === 'atk' || mode === 'gat') plan(); pads();
  }
  /* Kaydırıcı oynarken yalnızca sayılar güncellenir */
  function plan() {
    const S = E.S, id = ui.id, r = $('pct'), p = atk.pct / 100; r.style.setProperty('--p', (atk.pct - 10) / .9 + '%');
    if (ui.mode === 'gat') { $('sentn').textContent = nf(E.sent(E.gatherable(id), p)); return; }
    const n = E.sent(atk.src, p), a = E.atkPower(atk.src, p), d = E.defPower(id), q = n ? E.chance(a, d) : 0;
    $('sentn').textContent = nf(n); $('odd').textContent = pc(q); $('odd').className = cls(q); $('odd1').textContent = `Hücum gücü ${nf(a)}, savunma ${nf(d)}`; $('odd2').textContent = 'Şans payı iki taraf için ±%14'; $('b-hucum').disabled = !n;
  }
  function open(id, mode = 'info') { const fresh = ui.id !== id || $('card').hidden; ui = { id, mode }; render(fresh); if (id && fresh) { const wide = isWide(); V.focus(id, Math.max(V.cam.s, wide ? .3 : .24), 420); } }

  /* ---- Savaş gösterimi ---- */
  const nap = ms => new Promise(r => { const t = setTimeout(done, ms); function done() { clearTimeout(t); skip = null; r(); } skip = done; });
  function count(el, a, b, ms) { const t0 = performance.now(); (function f(t) { const k = Math.min(1, Math.max(0, (t - t0) / ms)); el.textContent = nf(a + (b - a) * k); if (k < 1 && el.isConnected) requestAnimationFrame(f); })(t0); }
  async function show(ev, quick) {
    const S = E.S, me = S.me, mine = ev.atk === me, good = mine === ev.win, el = $('battle'), ca = V.colorOf(ev.atk), cd = V.colorOf(ev.def), sp = quick ? .7 : 1;
    const side = (n, t, c, r) => `<div><b>${n}</b><span>${nf(t)}</span><div class="hp ${r}"><i style="width:100%;background:${c}"></i></div></div>`;
    el.innerHTML = `<div class="vs">${side(mine ? 'Ordun' : P[ev.atk].n, ev.sent, ca, '')}${ic('sword')}${side(P[ev.target].n, ev.own, cd, 'r')}</div>`; el.hidden = false; $('toasts').replaceChildren();
    const [sa, sd] = el.querySelectorAll('.vs span'), [ha, hd] = el.querySelectorAll('.hp i');
    A.play('march'); ev.srcs.forEach((s, i) => V.march(s, ev.target, ca, true, i * 70)); await nap(620 * sp);
    A.play('clash'); V.clash(ev.target); V.ring(ev.target, '#fff', 50); V.shake(7); const ms = 760 * sp;
    ha.style.transition = hd.style.transition = `width ${ms}ms ease-out`; const fa = (ev.sent - ev.lossA) / ev.sent, fd = ev.win ? 0 : ev.own ? (ev.own - ev.lossD) / ev.own : .3;
    ha.style.width = Math.max(fa * 100, ev.win ? 6 : 3) + '%'; hd.style.width = fd * 100 + '%'; count(sa, ev.sent, ev.sent - ev.lossA, ms); count(sd, ev.own, ev.own - ev.lossD, ms); await nap(ms);
    const loss = mine ? ev.lossA : ev.lossD, kill = mine ? ev.lossD : ev.lossA;
    const T = mine ? (ev.win ? `${P[ev.target].n} senin!` : 'Hücum püskürtüldü') : ev.win ? `${P[ev.target].n} düştü` : `${P[ev.target].n} dayandı!`;
    el.insertAdjacentHTML('beforeend', `<div class="res ${good ? 'w' : 'l'}">${T}<small>Kaybın ${nf(loss)} asker, düşman kaybı ${nf(kill)}${mine && ev.win ? `, ganimet ${nf(ev.loot)} altın` : ''}</small></div>`);
    V.troops([...ev.srcs, ev.target]);
    if (ev.win) { V.capture(ev.target, ev.atk); V.ring(ev.target, ca, 90); V.shake(9); }
    if (good) { A.play('win'); V.spark(ev.target, 34, ['#ffd400', '#ff2fa8', '#00cfc1', '#fff', '#2fd13a'], 120, 70); if (mine) V.floatText(ev.target, '+1 şehir', '#ffe14a'); }
    else { A.play('lose'); V.smoke(ev.target, 12); V.floatText(mine ? ev.srcs[0] : ev.target, '−' + nf(loss), '#ffb3ad'); }
    await nap(quick ? 1000 : 1500); el.hidden = true;
  }

  async function fire() {
    const S = E.S, tgt = ui.id, src = atk.src.filter(i => !S.city[i].a), pct = atk.pct / 100; if (!src.length || busy) return;
    const ev = E.attack(src, pct, tgt); save(); busy = true; ui.id = 0; render(); V.focus(tgt, V.cam.s, 300); await show(ev); busy = false; hud(); done() || open(tgt);
  }

  /* ---- Tur sonu ---- */
  async function endTurn() {
    if (busy) return; busy = true; ui.id = 0; render(); A.play('turn'); $('toasts').replaceChildren(); const S = E.S, n0 = E.owned(S.me).length, evs = E.endTurn(); save(); hudOnly();
    $('b-end').disabled = true; $('b-end').firstElementChild.textContent = 'Rakipler oynuyor'; const others = evs.filter(e => e.atk !== S.me && e.def !== S.me).length, step = calm.matches ? 0 : Math.min(170, 2000 / Math.max(1, others)); let shown = 0, more = 0;
    for (const e of evs) {
      if (e.def === S.me) { if (shown++ < 4) { V.focus(e.target, Math.max(V.cam.s, .22), 350); await wait(calm.matches ? 0 : 300); await show(e, true); } else { more++; if (e.win) V.capture(e.target, e.atk); } }
      else { e.srcs.forEach(s => V.march(s, e.target, V.colorOf(e.atk), false)); setTimeout(() => { if (e.win) { V.capture(e.target, e.atk); A.play('hit'); } else V.smoke(e.target, 4); }, step ? 420 : 0); await wait(step); }
    }
    if (step) await wait(others ? 750 : 150);
    $('b-end').disabled = false; $('b-end').firstElementChild.textContent = 'Turu bitir'; busy = false; hud(); if (done()) return;
    const fall = evs.filter(e => e.win && e.def !== S.me).length, n1 = E.owned(S.me).length; A.play('coin');
    toast(`Tur ${S.turn}: hazineye +${nf(E.income(S.me))} altın`, 'good'); if (more) toast(`${more} saldırı daha oldu, ayrıntılar Olaylar'da`, 'bad', 3200);
    if (S.turn === TH.DIFF[S.diff].grace) toast('Barış dönemi bitiyor. Rakipler bu turdan sonra sana saldırabilir!', 'bad', 4200);
    if (n1 < n0) V.shake(5);
  }
  /* Rakip hamleleri oynarken sayılar yenilenir, harita renkleri animasyonu bekler */
  function hudOnly() { const s = V.sync; V.sync = () => {}; try { hud(); } finally { V.sync = s; } }

  /* ---- Oyun sonu ---- */
  let party;
  function done() {
    const S = E.S; if (!S.over) return false; const win = S.over === 1, el = $('over'); ui.id = 0; render();
    el.className = win ? 'win' : ''; const s = S.st, cells = [['Tur', S.turn], ['Savaş', s.battles], ['Fetih', s.won], win ? ['Yenilen asker', nf(s.kills)] : ['En çok şehir', s.peak]];
    el.innerHTML = (win ? [...Array(46)].map((_, i) => `<i class="cf" style="left:${Math.random() * 100}%;background:${TH.COLORS[i % 8][1]};animation-duration:${(2.6 + Math.random() * 3).toFixed(2)}s;animation-delay:-${(Math.random() * 5).toFixed(2)}s"></i>`).join('') : '')
      + `<article>${ic(win ? 'crown' : 'castle')}<h2>${win ? "Türkiye'nin Hâkimi sensin!" : 'Son şehrin de düştü'}</h2><p>${win ? `${P[S.me].n} ilinden yola çıktın, 81 ilin tamamını birleştirdin.` : `${P[S.me].n} bu kez dayanamadı. Bir sonraki sefere daha sağlam bir başlangıç yap.`}</p>
      <div class="stats">${cells.map(([l, v], i) => `<div>${ic(['log', 'sword', 'castle', 'helm'][i] === 'log' ? 'chart' : ['', 'sword', 'castle', 'helm'][i])}<span>${l}</span><b>${v}</b></div>`).join('')}</div>
      <button class="btn orange" data-act="new" id="again">Yeni oyun</button></article>`;
    el.hidden = false; $('again').focus({ preventScroll: true }); A.play(win ? 'grand' : 'lose'); if (win) { V.fit(900); party = setInterval(() => V.spark(E.ids[Math.floor(Math.random() * 81)], 26, TH.COLORS.map(c => c[1]), 110, 60), 420); } return true;
  }

  /* ---- Pencereler ---- */
  const dlg = $('dlg'); dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });
  function modal(t, h) { dlg.innerHTML = `<header><h2>${t}</h2><button class="ic" data-act="dclose" aria-label="Kapat">${ic('x')}</button></header><div class="body">${h}</div>`; if (!dlg.open) dlg.showModal(); dlg.scrollTop = 0; }
  const how = () => `<div class="how">${[['castle', 'Bir ilin beyisin, diğer 80 ili rakipler yönetiyor. 81 ilin tamamını alan kazanır.'], ['sword', 'Kendi iline dokun ve <b>Saldır</b> de, ya da parlayan komşu ile dokun. Her ordu turda bir hamle yapar.'],
    ['hammer', '<b>Geliştir</b> ile asker al, sur ör, ekonomini büyüt. Altın tüm ülken için ortaktır.'], ['helm', '<b>Buraya asker topla</b> ile iç şehirlerdeki orduları cepheye çek.'], ['flask', 'Teknoloji her seviyede tüm ordularını %8 güçlendirir.'], ['shield', 'Sınırda az asker bırakırsan rakipler fırsatı kaçırmaz.']].map(([i, t]) => `<div>${ic(i)}<p>${t}</p></div>`).join('')}</div>`;
  function menu() {
    const S = E.S; modal('Menü', `<div class="row"><button class="btn ${A.set.sfx ? 'green' : 'white'}" data-act="sfx">${ic(A.set.sfx ? 'snd' : 'mute')}Efekt ${A.set.sfx ? 'açık' : 'kapalı'}</button><button class="btn ${A.set.mus ? 'green' : 'white'}" data-act="mus">${ic(A.set.mus ? 'snd' : 'mute')}Müzik ${A.set.mus ? 'açık' : 'kapalı'}</button></div>
      <button class="btn teal" data-act="help">Nasıl oynanır?</button><button class="btn red" data-act="asknew">Yeni oyun</button><p class="note">Zorluk: ${TH.DIFF[S.diff].n}. ${saveOk ? 'Oyun her hamlede bu cihaza kaydedilir; sayfayı kapatıp dönebilirsin.' : 'Bu tarayıcı kayda izin vermiyor; sayfayı kapatırsan oyun silinir.'}</p>`);
  }
  function tech() {
    const S = E.S, F = S.fac[S.me], c = E.techCost(S.me), max = F.k >= E.MAXL;
    modal('Teknoloji', `<div class="buy">${ic('flask')}<div><b>Seviye ${F.k}</b><span>Tüm orduların hem saldırıda hem savunmada %${F.k * 8} daha güçlü.</span>${pips(F.k)}</div></div>
      <button class="btn violet" data-act="utech" ${!max && F.m >= c ? '' : 'disabled'}>${max ? 'En üst seviyedesin' : `Seviye ${F.k + 1} için ${nf(c)} altın`}</button><p class="note">${max ? '' : F.m < c ? `Hazinende ${nf(F.m)} altın var, ${nf(c - F.m)} altın daha gerekiyor.` : `Hazinende ${nf(F.m)} altın var. Güç artışı %${(F.k + 1) * 8} olacak.`}</p>`);
  }
  function log() {
    const S = E.S; modal('Olaylar', S.log.length ? `<div class="list">${S.log.map(e => { const m = e.atk === S.me, g = m === e.win; return `<button class="pick" data-act="goto" data-n="${e.target}"><i style="background:${V.colorOf(m ? e.def : e.atk)}"></i><span>${m ? (e.win ? `${P[e.target].n} fethedildi` : `${P[e.target].n} saldırın başarısız`) : e.win ? `${P[e.target].n} ${P[e.atk].n} beyliğine geçti` : `${P[e.target].n} saldırıya dayandı`}<br><em>Kaybın ${nf(m ? e.lossA : e.lossD)}, düşman ${nf(m ? e.lossD : e.lossA)}</em></span><b class="${g ? 'good' : 'bad'}">Tur ${e.turn}</b></button>`; }).join('')}</div>` : '<p class="note">Henüz savaşmadın. İlk fethin burada görünecek.</p>');
  }
  const fold = s => s.toLocaleLowerCase('tr').replace(/[çğıöşüâ]/g, c => 'cgiosua'['çğıöşüâ'.indexOf(c)]);
  function find() { modal('Şehir bul', '<input id="q" type="search" placeholder="İl adı yaz" autocomplete="off" aria-label="İl adı"><div class="list" id="ql"></div>'); hits(''); }
  function hits(q) {
    const S = $('start').hidden ? E.S : null, L = E.ids.filter(i => fold(P[i].n).includes(fold(q.trim()))).sort((a, b) => P[a].n.localeCompare(P[b].n, 'tr'));
    $('ql').innerHTML = L.map(i => `<button class="pick" data-act="goto" data-n="${i}"><i style="background:${V.colorOf(S ? S.city[i].o : i)}"></i><span>${P[i].n}</span><em>${S ? foe(S.city[i].o) : E.NB[i].length + ' komşu'}</em></button>`).join('') || '<p class="note">Bu adda bir il yok.</p>';
  }

  /* ---- Başlangıç ekranı ---- */
  const hard = id => { const e = E.base[id].eco; return e >= 64 ? 'güçlü başlangıç' : e >= 44 ? 'orta başlangıç' : 'zorlu başlangıç'; };
  function setup() {
    document.documentElement.style.setProperty('--me', TH.COLORS[st.color][1]); const id = st.me;
    $('setup').innerHTML = `<div class="half"><div class="pickc"><i>${ic('crown')}</i><div style="flex:1"><h2>${P[id].n}</h2><p>${pop(E.base[id].pop)} nüfus, ${E.NB[id].length} komşu, ${hard(id)}</p></div>
      <button class="ic" data-act="find" aria-label="Şehir bul">${ic('find')}</button><button class="ic" data-act="rand" aria-label="Rastgele şehir">${ic('dice')}</button></div>${perk(id)}</div>
      <div class="half"><div class="sw" role="group" aria-label="Rengin">${TH.COLORS.map((c, i) => `<button data-act="col" data-n="${i}" style="background:${c[1]}" aria-label="${c[0]}" aria-pressed="${i === st.color}"></button>`).join('')}</div>
      <div class="seg" role="group" aria-label="Zorluk">${TH.DIFF.map((d, i) => `<button data-act="dif" data-n="${i}" aria-pressed="${i === st.diff}">${d.n}</button>`).join('')}</div><button class="btn orange" id="go" data-act="go">${P[id].n} ile başla</button></div>`;
    V.V.me = id; V.palette(id, st.color); for (const i of E.ids) V.V.own[i] = i; V.select(id); V.sync0(); pads();
  }
  V.sync0 = () => { const s = E.S; E.S = { city: Object.fromEntries(E.ids.map(i => [i, { o: i, t: 0 }])) }; V.sync(); E.S = s; };
  function title() {
    clearInterval(party); E.S = null; ui.id = 0; $('card').hidden = true; document.body.classList.remove('carded'); for (const i of ['hud', 'bar', 'tools', 'over', 'battle']) $(i).hidden = true; $('start').hidden = false; V.V.title = true; setup(); requestAnimationFrame(() => { pads(); V.fit(500); });
  }
  function enter(first) {
    const S = E.S; document.documentElement.style.setProperty('--me', TH.COLORS[S.color][1]); $('start').hidden = true; for (const i of ['hud', 'bar', 'tools']) $(i).hidden = false;
    V.V.title = false; V.V.me = S.me; V.palette(S.me, S.color); V.select(0); hud(); pads(); if (done()) return;
    if (first) { open(S.me); modal('Nasıl oynanır?', how() + `<p class="note">İlk ${TH.DIFF[S.diff].grace} tur rakipler sana saldırmaz. Bu süreyi büyümek için kullan.</p><button class="btn orange" data-act="dclose">Hazırım</button>`); }
    else { const c = E.owned(S.me); V.focus(c.includes(S.me) ? S.me : c[0], isWide() ? .32 : .24, 600); toast(`Kaldığın yerden devam: tur ${S.turn}`, 'good'); }
  }

  /* ---- Eylemler ---- */
  const okay = (r, s, id, txt) => { if (!r) { A.play('no'); return; } A.play(s); save(); hud(); if (id) { V.ring(id, '#ffe14a', 46); V.floatText(id, txt, '#ffe14a'); } };
  const ACT = {
    close() { ui.id = 0; render(); }, back() { ui.mode = 'info'; render(); }, dclose() { dlg.close(); },
    dev() { ui.mode = 'dev'; render(); }, tgt() { ui.mode = 'tgt'; render(); },
    atk() { const S = E.S, s = E.sources(S.me, ui.id).filter(i => !S.city[i].a && S.city[i].t > 0); if (!s.length) return; atk = { src: s, pct: 90 }; ui.mode = 'atk'; render(); },
    aim(n) { const s = ui.id; atk = { src: [s], pct: 90 }; ui = { id: n, mode: 'atk' }; render(); V.focus(n, V.cam.s, 350); },
    src(n) { atk.src = atk.src.includes(n) ? atk.src.filter(i => i !== n) : [...atk.src, n]; render(); }, fire,
    gat() { atk = { src: [], pct: 90 }; ui.mode = 'gat'; render(); }, gin() { gather(E.gatherable(ui.id).filter(i => !E.isFront(i))); }, gall() { gather(E.gatherable(ui.id)); },
    rec(n) { okay(E.recruit(ui.id, n), 'coin', ui.id, `+${nf(n)} asker`); render(); }, udef() { okay(E.upDef(ui.id), 'build', ui.id, 'Sur güçlendi'); render(); }, ueco() { okay(E.upEco(ui.id), 'build', ui.id, 'Ekonomi büyüdü'); render(); },
    utech() { okay(E.upTech(E.S.me), 'tech'); tech(); if (ui.id) render(); }, tech, log, find, menu, help() { modal('Nasıl oynanır?', how()); }, end: endTurn,
    asknew() { modal('Yeni oyun', '<p>Şu anki oyunun silinecek ve şehir seçimine döneceksin.</p><div class="row"><button class="btn white" data-act="dclose">Vazgeç</button><button class="btn red" data-act="new">Sil ve başla</button></div>'); },
    new() { if (dlg.open) dlg.close(); wipe(); title(); },
    mute() { const on = A.set.sfx || A.set.mus; for (const k of ['sfx', 'mus']) if (A.set[k] === on) A.toggle(k); $('b-mute').innerHTML = ic(on ? 'mute' : 'snd'); }, sfx() { A.toggle('sfx'); $('b-mute').innerHTML = ic(A.set.sfx || A.set.mus ? 'snd' : 'mute'); menu(); }, mus() { A.toggle('mus'); $('b-mute').innerHTML = ic(A.set.sfx || A.set.mus ? 'snd' : 'mute'); menu(); },
    zin() { V.zoom(1.4); }, zout() { V.zoom(1 / 1.4); }, fit() { V.fit(450); }, home() { const c = E.owned(E.S.me); if (c.length) V.focus(c.includes(E.S.me) ? E.S.me : c[0], isWide() ? .36 : .28, 450); },
    goto(n) { dlg.close(); if ($('start').hidden) { if (!busy) open(n); } else choose(n); }, rand() { choose(E.ids[Math.floor(Math.random() * 81)]); }, col(n) { st.color = n; setup(); }, dif(n) { st.diff = n; setup(); },
    go() { E.newGame(st.me, st.color, st.diff); save(); A.play('win'); enter(true); }
  };
  function gather(list) { const id = ui.id; if (!list.length) { A.play('no'); toast('İç bölgede bekleyen ordu yok'); return; } const r = E.gather(id, list, atk.pct / 100); r.from.forEach((s, i) => V.march(s, id, V.colorOf(E.S.me), false, i * 30)); A.play('march'); ui.mode = 'info'; save(); hud(); render(); V.floatText(id, `+${nf(r.sum)} asker`, '#ffe14a'); }
  function choose(id) { st.me = id; A.play('pick'); setup(); V.ring(id, '#fff', 60); if (!isWide()) V.focus(id, Math.max(V.cam.s, .16), 400); }
  const FREE = new Set(['mute', 'zin', 'zout', 'fit', 'home', 'dclose', 'menu', 'sfx', 'mus', 'help', 'log']);
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-act]'); if (e.target.closest('#battle')) { skip?.(); return; } if (!b || b.disabled) return; const a = b.dataset.act; if (busy && !FREE.has(a)) return;
    if (!['fire', 'end', 'rec', 'udef', 'ueco', 'utech', 'go'].includes(a)) A.play('tap'); ACT[a]?.(b.dataset.n === undefined ? undefined : +b.dataset.n);
  });
  document.addEventListener('input', e => { if (e.target.id === 'pct') { atk.pct = +e.target.value; plan(); } else if (e.target.id === 'q') hits(e.target.value); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !dlg.open && ui.id && !busy) ACT.close(); });
  V.onTap = id => {
    if (busy) { skip?.(); return; } if (!$('start').hidden) { if (id) choose(id); return; } if (!E.S || E.S.over) return;
    if (!id) { if (ui.id) ACT.close(); return; } A.play('pick');
    /* kendi şehrin seçiliyken parlayan komşuya dokunmak doğrudan saldırı planını açar */
    const S = E.S, from = ui.id; if (from && S.city[from].o === S.me && !S.city[from].a && S.city[from].t > 0 && S.city[id].o !== S.me && E.NB[from].includes(id)) { atk = { src: [from], pct: 90 }; ui = { id, mode: 'atk' }; render(true); V.focus(id, V.cam.s, 350); } else open(id);
  };

  /* ---- Açılış ---- */
  TH.boot = d => { const s = load() || (valid(d?.s) ? d.s : null); V.start(); if (s) { E.S = s; enter(false); } else title(); };
  try { window.claude?.hot?.snapshot(() => ({ s: E.S })); } catch {}
  if (window.claude?.hot?.ready) window.claude.hot.ready(TH.boot); else TH.boot(window.claude?.hot?.data ?? {});
}
