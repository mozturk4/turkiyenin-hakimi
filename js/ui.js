/* Arayüz: paneller, savaş gösterimi, kayıt ve oyun akışı. */
{
  const E = TH.E, V = TH.Map, A = TH.Audio, P = new Proxy({}, { get: (_, k) => E.P[k] }), $ = id => document.getElementById(id), KEY = 'th-kayit-1', PRO = 'th-ilerleme';
  const nf = n => Math.round(n).toLocaleString('tr-TR'), ALT = { sword: 'tank', crown: 'star' }, ic = n => `<svg aria-hidden="true"><use href="#i-${E.CH?.id === 2 && ALT[n] || n}"/></svg>`;
  const slim = matchMedia('(max-width:760px) and (orientation:portrait)'), isWide = () => !slim.matches;
  const wait = ms => new Promise(r => setTimeout(r, ms)), calm = matchMedia('(prefers-reduced-motion:reduce)');
  const SFX = { 0: "ı", 1: "i", 2: "si", 3: "ü", 4: "ü", 5: "i", 6: "sı", 7: "si", 8: "i", 9: "u", 10: "u", 20: "si", 30: "u", 40: "ı", 50: "si", 60: "ı", 70: "i", 80: "i" };
  const inin = n => `${n}'${n % 10 ? SFX[n % 10] : SFX[n]}`;
  const pop = n => n >= 1e6 ? (n / 1e6).toFixed(1).replace('.0', '').replace('.', ',') + ' milyon' : nf(n);
  const foe = f => f === E.S.me ? 'Sen' : E.human(f) ? E.nm(f) : `${P[f].n} ${E.CH.side}`;
  /* Çevrim içi oyunda hamleler doğrudan uygulanmaz, hakeme gönderilir */
  const online = () => !!TH.Net.playing, act = (a, x) => TH.Online.act(a, x);
  let ui = { id: 0, mode: 'info' }, busy = false, st = { ch: 1, me: 44, color: 0, diff: 1 }, prog = { av: 0, tech: 0 }, streak = 0, knock = 0, atk = null, skip = null, saveOk = true;

  /* ---- Kayıt: her hamleden sonra bu tarayıcıya yazılır ---- */
  const save = () => { if (E.S?.pl) return; try { localStorage.setItem(KEY, JSON.stringify(E.S)); } catch { saveOk = false; } };
  const valid = s => s && s.v === 1 && s.city && s.fac && TH.CHAP[s.ch || 1] && (E.use(s.ch || 1), 1) && E.ids.every(i => s.city[i] && s.fac[i] && s.fac[s.city[i].o]) && P[s.me] && TH.COLORS[s.color] && TH.DIFF[s.diff];
  const load = () => { try { const s = JSON.parse(localStorage.getItem(KEY)); return valid(s) ? E.upgrade(s) : null; } catch { return null; } };
  try { Object.assign(prog, JSON.parse(localStorage.getItem(PRO) || '{}')); } catch {}
  const saveProg = () => { try { localStorage.setItem(PRO, JSON.stringify(prog)); } catch {} };
  const wipe = () => { try { localStorage.removeItem(KEY); } catch {} };

  function toast(t, c = '', ms = 2300) { const d = document.createElement('div'); d.className = 'toast ' + c; d.textContent = t; $('toasts').append(d); while ($('toasts').children.length > 3) $('toasts').firstChild.remove(); setTimeout(() => d.remove(), ms); }

  /* ---- Üst panel ---- */
  function hud() {
    const S = E.S, me = S.me, n = E.owned(me).length, pct = (n / E.ids.length * 100).toFixed(1).replace('.', ',');
    $('h-name').textContent = S.pl ? E.nm(me) : P[me].n; $('b-online').hidden = !!S.pl; if (S.pl) TH.Online.strip(); else $('h-turn').textContent = `Tur ${S.turn}`; $('h-gold').textContent = nf(S.fac[me].m); $('h-inc').textContent = '+' + nf(E.income(me));
    $('h-army').textContent = nf(E.totalTroops(me)); $('h-city').textContent = `${n}/${E.ids.length}`; $('dom-fill').style.width = n / E.ids.length * 100 + '%'; $('dom-txt').textContent = `${E.ids.length} ${E.CH.id === 2 ? 'bölgenin' : 'ilin'} ${inin(n)} kontrolünde: %${pct} hâkimiyet`; if (S.pl) { $('dom-fill').style.width = Math.min(100, n / S.goal * 100) + '%'; $('dom-txt').textContent = `Hedef ${S.goal} il: ${n} tanesi senin`; }
    $('b-tech').textContent = `Teknoloji ${S.fac[me].k}`; $('b-tech').dataset.k = S.fac[me].k;
    const can = !busy && E.owned(me).some(c => !S.city[c].a && S.city[c].t > 50 && E.targets(c).some(t => E.atkPower([c], .9, t) > E.defPower(t) * .95)); $('b-end').classList.toggle('go', !busy && !can && !(S.pl && TH.Net.me?.nx));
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
      ['shield', 'Savunma', c ? nf(E.defPower(id) - c.t * E.techMul(c.o)) + ` · sv ${c.d}` : nf(b.militia)], ['coin', 'Tur başı gelir', '+' + nf(inc)], ['castle', E.CH.id === 2 ? 'Komşu bölge' : 'Komşu il', E.NB[id].length]].map(([i, l, v]) => `<div>${ic(i)}<span>${l}</span><b>${v}</b></div>`).join('')}</div>`;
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
      const p = rdy.length ? E.chance(E.atkPower(rdy, 1, id), E.defPower(id)) : 0, fr = E.allied(c.o), blk = fr ? '' : E.allyBlock(c.o), hp = E.helpers(id);
      h = `<div class="tags">${E.human(c.o) ? '<span class="tn">Gerçek oyuncu</span>' : ''}<span class="t${E.tier(id)}">${TIER[E.tier(id)]}</span>${c.o === S.nem && !fr ? '<span class="tn">Baş rakibin</span>' : ''}${fr ? `<span class="ta">Müttefikin, ${S.al[c.o] - S.turn + 1} tur</span>` : ''}</div>` + stats(id, S) + perk(id) + (E.human(c.o) ? '' : `<p class="note"><b>${pname(S.fac[c.o].p)}:</b> ${pr.d}</p>`)
        + (fr ? `<p class="note">Birbirinize saldırmıyorsunuz. Komşu olduğu hedeflere saldırırsan ordusunun %30'uyla destek veriyor.</p><button class="btn white" data-act="askbreak">İttifakı boz</button>` : `<div class="row"><button class="btn teal" data-act="ally" ${blk ? 'disabled' : ''}>${ic('hand')}İttifak</button><button class="btn red" data-act="atk" ${rdy.length ? '' : 'disabled'}>${ic('sword')}Saldır${rdy.length ? ` ${pc(p)}` : ''}</button></div>` + (hp.length && rdy.length ? `<p class="note good">Müttefik desteği: +${nf(hp.reduce((s, q) => s + q.n, 0))} asker</p>` : '') + (blk ? `<p class="note">${blk}</p>` : '') + (rdy.length ? '' : `<p class="note">${src.length ? 'Komşu şehirlerindeki ordular bu tur hamlesini yaptı.' : 'Sınırın yok. Yalnızca topraklarına komşu yerlere saldırabilirsin.'}</p>`));
    } else if (mode === 'dev') {
      const tc = E.troopCost(S.me), mx = E.maxRecruit(id), buy = n => `<button class="btn yellow" data-act="rec" data-n="${n}" ${n > 0 && F.m >= Math.ceil(tc * n / 100) ? '' : 'disabled'}>+${nf(n)}<small>${ic('coin')}${nf(Math.ceil(tc * n / 100))}</small></button>`;
      const up = (i, t, d, l, cost, act) => `<div class="buy">${ic(i)}<div><b>${t} · seviye ${l}</b><span>${d}</span>${pips(l)}</div><button class="btn green" data-act="${act}" ${l < E.MAXL && F.m >= cost ? '' : 'disabled'}>${l < E.MAXL ? ic('coin') + nf(cost) : 'Tam'}</button></div>`;
      h = `<div class="buy">${ic('helm')}<div><b>Asker satın al</b><span>Şehirde ${nf(c.t)} asker var. Hazinen: ${nf(F.m)} altın</span></div></div><div class="trio">${buy(100)}${buy(500)}${mx > 0 && mx !== 100 && mx !== 500 ? buy(mx) : buy(1000)}</div>`
        + up('shield', 'Savunma', 'Her seviye savunan orduyu %10 güçlendirir', c.d, E.defCost(id), 'udef') + up('chart', 'Ekonomi', `Tur geliri +${nf(E.cityIncome(id))}, sonraki seviye +${nf(E.cityIncome(id) * (1 + .15 * (c.e + 1)) / (1 + .15 * c.e))}`, c.e, E.ecoCost(id), 'ueco');
    } else if (mode === 'tgt') {
      h = '<p class="note">Hangi komşuya saldıracaksın? Oran, bu şehrin tüm ordusuyla kazanma şansın.</p><div class="list">' + E.targets(id).map(t => { const p = E.chance(E.atkPower([id], 1, t), E.defPower(t)); return `<button class="pick" data-act="aim" data-n="${t}"><i style="background:${V.colorOf(S.city[t].o)}"></i><span>${P[t].n}<br><em>${TIER[E.tier(t)]}</em></span><em>${nf(S.city[t].t)} asker</em><b class="${cls(p)}">${pc(p)}</b></button>`; }).join('') + '</div>';
    } else if (mode === 'atk') {
      h = `<div class="list">${E.sources(S.me, id).map(s => { const x = S.city[s]; return `<button class="pick" data-act="src" data-n="${s}" aria-pressed="${atk.src.includes(s)}" ${x.a || x.t < 1 ? 'disabled' : ''}><i style="background:${V.colorOf(S.me)}"></i><span>${P[s].n}</span><em>${x.a ? 'hamlesini yaptı' : nf(x.t) + ' asker'}</em></button>`; }).join('')}</div>
        <label class="note" for="pct">Gönderilecek asker: <b id="sentn"></b></label><input type="range" id="pct" min="10" max="100" step="5" value="${atk.pct}">
        <div class="odds"><strong id="odd"></strong><span id="odd1"></span><span id="odd2" class="note"></span></div><button class="btn red" id="b-hucum" data-act="fire">${ic('sword')}Hücum!</button>`;
    } else if (mode === 'gat') {
      h = `<p class="note">Topraklarından bağlantılı ${E.gatherable(id).length} şehirden ${P[id].n} şehrine yürüyüş. Asker gönderen şehirler bu tur saldıramaz.</p>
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
  const TIER = ['Zayıf şehir', 'Orta şehir', 'Güçlü şehir'], pname = p => E.CH.id === 2 && p === 2 ? 'Savunmacı' : TH.PERS[p].n;
  /* Kaydırıcı oynarken yalnızca sayılar güncellenir */
  function plan() {
    const S = E.S, id = ui.id, r = $('pct'), p = atk.pct / 100; r.style.setProperty('--p', (atk.pct - 10) / .9 + '%');
    if (ui.mode === 'gat') { $('sentn').textContent = nf(E.sent(E.gatherable(id), p)); return; }
    const n = E.sent(atk.src, p), a = E.atkPower(atk.src, p, id), d = E.defPower(id), q = n ? E.chance(a, d) : 0;
    $('sentn').textContent = nf(n); $('odd').textContent = pc(q); $('odd').className = cls(q); $('odd1').textContent = `Hücum gücü ${nf(a)}, savunma ${nf(d)}`; const hp = E.helpers(id).reduce((s, q) => s + q.n, 0); $('odd2').textContent = hp && n ? `Müttefiklerinden +${nf(hp)} asker dahil` : 'Şans payı iki taraf için ±%14'; $('b-hucum').disabled = !n;
  }
  function open(id, mode = 'info') { const fresh = ui.id !== id || $('card').hidden; ui = { id, mode }; render(fresh); if (id && fresh) { const wide = isWide(); V.focus(id, Math.max(V.cam.s, wide ? .3 : .24), 420); } }

  /* ---- Savaş gösterimi ---- */
  const nap = ms => new Promise(r => { const t = setTimeout(done, ms); function done() { clearTimeout(t); skip = null; r(); } skip = done; });
  function count(el, a, b, ms) { const t0 = performance.now(); (function f(t) { const k = Math.min(1, Math.max(0, (t - t0) / ms)); el.textContent = nf(a + (b - a) * k); if (k < 1 && el.isConnected) requestAnimationFrame(f); })(t0); }
  async function show(ev, quick) {
    const S = E.S, me = S.me, mine = ev.atk === me, good = mine === ev.win, el = $('battle'), ca = V.colorOf(ev.atk), cd = V.colorOf(ev.def), sp = S.pl ? .6 : quick ? .7 : 1;
    const side = (n, t, c, r) => `<div><b>${n}</b><span>${nf(t)}</span><div class="hp ${r}"><i style="width:100%;background:${c}"></i></div></div>`;
    el.innerHTML = `<div class="vs">${side(mine ? 'Ordun' : E.nm(ev.atk), ev.sent, ca, '')}${ic('sword')}${side(P[ev.target].n, ev.own, cd, 'r')}</div>`; el.hidden = false; $('toasts').replaceChildren();
    const [sa, sd] = el.querySelectorAll('.vs span'), [ha, hd] = el.querySelectorAll('.hp i');
    const [m, c] = V.assault(ev, ca, sp); await nap(m);
    A.play('clash'); V.ring(ev.target, '#fff', 50); V.shake(7); const ms = c;
    ha.style.transition = hd.style.transition = `width ${ms}ms ease-out`; const fa = (ev.sent - ev.lossA) / ev.sent, fd = ev.win ? 0 : ev.own ? (ev.own - ev.lossD) / ev.own : .3;
    ha.style.width = Math.max(fa * 100, ev.win ? 6 : 3) + '%'; hd.style.width = fd * 100 + '%'; count(sa, ev.sent, ev.sent - ev.lossA, ms); count(sd, ev.own, ev.own - ev.lossD, ms); await nap(ms);
    const loss = mine ? ev.lossA : ev.lossD, kill = mine ? ev.lossD : ev.lossA;
    V.troops([...ev.srcs, ev.target]); if (ev.win) V.capture(ev.target, ev.atk);
    if (mine && ev.win) {   /* fetih: şehir ne kadar güçlüyse tören o kadar büyük */
      el.hidden = true; streak++; const t = ev.tier, d = V.triumph(ev.target, ca, t), tri = $('tri'); A.play(t === 2 ? 'big' : 'win');
      tri.className = 't' + t; tri.innerHTML = `${t === 2 ? '<i class="rays"></i>' : ''}<div><p>${['Baskın başarılı', 'Zafer', 'Büyük zafer'][t]}</p><h2>${P[ev.target].n}</h2><strong>${ev.nem && ev.gone ? 'Baş rakibin haritadan silindi!' : ev.gone && t ? foe(ev.def) + ' yıkıldı' : 'Topraklarına katıldı'}</strong><span>${ic('coin')}+${nf(ev.loot)} ganimet</span><span>${ic('helm')}−${nf(loss)} asker</span>${streak > 1 ? `<span class="hot">${streak} fetih üst üste</span>` : ''}</div>`;
      tri.hidden = false; if (ev.nem && ev.gone || t === 2) tri.insertAdjacentHTML('beforeend', [...Array(28)].map((_, i) => `<i class="cf" style="left:${Math.random() * 100}%;background:${TH.COLORS[i % 8][1]};animation-duration:${(1.6 + Math.random() * 1.6).toFixed(2)}s;animation-delay:${(Math.random() * .7).toFixed(2)}s"></i>`).join(''));
      await nap(calm.matches ? 1400 : S.pl ? [900, 1300, 1900][t] : [1500, 2100, 3000][t]); tri.hidden = true; return;
    }
    const T = mine ? 'Hücum püskürtüldü' : ev.win ? `${P[ev.target].n} düştü` : `${P[ev.target].n} dayandı!`; if (mine) streak = 0;
    el.insertAdjacentHTML('beforeend', `<div class="res ${good ? 'w' : 'l'}">${T}<small>Kaybın ${nf(loss)} asker, düşman kaybı ${nf(kill)}</small></div>`);
    if (good) { A.play('win'); V.ring(ev.target, '#7dff86', 90); V.spark(ev.target, 30, ['#ffd400', '#fff', '#2fd13a'], 110, 70); }
    else { A.play('lose'); V.ring(ev.target, '#ff5147', 80); V.shake(9); V.smoke(ev.target, 14); V.floatText(mine ? ev.srcs[0] : ev.target, '−' + nf(loss), '#ffb3ad'); }
    await nap(S.pl ? 900 : quick ? 1100 : 1600); el.hidden = true;
  }

  /* ---- Rekabet: haberler, baş rakibin sözleri, ittifak ve sıralama ---- */
  const flush = () => { for (const [t, c] of E.news.splice(0).slice(0, 2)) toast(t, c, 3600); };
  const one = l => l[Math.floor(Math.random() * l.length)], says = (f, l) => toast(`${P[f].n} ${E.CH.leader}: “${one(l)}”`, 'foe', 3600);
  function talk(ev) { const S = E.S; if (S.over || ev.atk !== S.me || !E.alive(ev.def) || ev.def !== S.nem || E.human(ev.def)) return; says(ev.def, ev.win ? ['Bunun hesabını soracağım!', 'Bu şehir sana dar gelecek.', 'Şanslıydın, bir dahaki sefere!'] : ['Surlarımın dibinde kaldın.', 'Daha çok asker getirmeliydin.', 'Bu topraklar kolay alınmaz.']); }
  function taunt() { const S = E.S, f = S.nem; if (!f || !E.alive(f) || E.human(f) || E.allied(f) || S.turn < 5 || Math.random() > .22) return; says(f, E.owned(f).length > E.owned(S.me).length ? ['Haritada senden büyüğüm, unutma.', 'Sıradaki sen olabilirsin.', 'Bu yarışı ben kazanacağım.'] : ['Büyüdün diye korkacak değilim.', 'Tahtını bekle, geliyorum.', 'Zirvede yer tek kişilik.']); }
  function alliance(f) {
    const S = E.S, blk = E.allyBlock(f), q = E.allyChance(f); modal('İttifak teklifi', `<div class="deal">${ic('hand')}<div><b>${foe(f)}</b><p>${pname(S.fac[f].p)}, ${E.owned(f).length} şehir, ${nf(E.totalTroops(f))} asker</p></div></div>
      <div class="odds"><strong class="${cls(q)}">${pc(q)}</strong><span>kabul etme olasılığı</span><span class="note">Hediye: ${nf(E.allyCost(f))} altın, yalnız kabul ederse ödenir</span></div><p class="note">${E.ALLY_TURNS} tur birbirinize saldırmazsınız. Hedefin ona da komşuysa ordusunun %30'uyla destek verir.</p>
      <button class="btn teal" data-act="offer" data-n="${f}" ${blk ? 'disabled' : ''}>Teklifi gönder</button>${blk ? `<p class="note">${blk}</p>` : ''}`);
  }
  function proposal(f) { if (dlg.open) return; A.play('ally'); modal('Elçi geldi', `<div class="deal">${ic('hand')}<div><b>${foe(f)}</b><p>Sana ittifak teklif ediyor. Kabul edersen ${nf(100 + E.owned(f).length * 60)} altın hediye getirecek.</p></div></div><p class="note">${E.ALLY_TURNS} tur boyunca birbirinize saldırmazsınız. ${E.owned(f).length} şehri ve ${nf(E.totalTroops(f))} askeri var.</p><div class="row"><button class="btn white" data-act="no" data-n="${f}">Reddet</button><button class="btn teal" data-act="yes" data-n="${f}">Kabul et</button></div>`); }
  function rank() {
    const S = E.S, L = E.rank(), mine = L.findIndex(r => r.f === S.me), top = L[0].n, show = L.slice(0, 7); if (mine > 6) show.push(L[mine]);
    modal('Sıralama', `<div class="list">${show.map(r => { const i = L.indexOf(r), me = r.f === S.me, al = E.allied(r.f); return `<button class="pick rk" data-act="goto" data-n="${E.owned(r.f).includes(r.f) ? r.f : E.owned(r.f)[0]}"><b>${i + 1}</b><i style="background:${V.colorOf(r.f)}"></i><span>${me ? 'Sen' : E.nm(r.f)}${S.pl && !me && E.human(r.f) ? ' <em class="mid">oyuncu</em>' : ''}${r.f === S.nem && !al ? ' <em class="bad">baş rakip</em>' : al ? ' <em class="good">müttefik</em>' : ''}<u><s style="width:${r.n / top * 100}%;background:${V.colorOf(r.f)}"></s></u></span><em>${r.n} şehir<br>${nf(r.t)} asker</em></button>`; }).join('')}</div><p class="note">${E.allies().length ? 'Müttefiklerin: ' + E.allies().map(f => `${P[f].n} (${S.al[f] - S.turn + 1} tur)`).join(', ') + '.' : 'Henüz müttefikin yok. Bir rakip şehre dokunup İttifak düğmesini kullan.'} Haritada ${E.rivals().length} rakip kaldı.</p>`);
  }

  async function fire() {
    const S = E.S, tgt = ui.id, src = atk.src.filter(i => !S.city[i].a), pct = atk.pct / 100; if (!src.length || busy) return; if (online()) { act('atk', { s: src, p: atk.pct, t: tgt }); ui.id = 0; render(); return; }
    const ev = E.attack(src, pct, tgt); save(); busy = true; ui.id = 0; render(); const z = V.cam.s; V.focus(tgt, Math.max(z, isWide() ? .5 : .42), 350); await nap(calm.matches ? 0 : 260); await show(ev); busy = false; V.focus(tgt, z, 500); talk(ev); flush(); hud(); done() || (V.V.own[tgt] !== S.me && open(tgt));
  }

  /* ---- Tur sonu ---- */
  async function endTurn() {
    if (busy) return; if (online()) { TH.Online.ready(); return; } busy = true; ui.id = 0; render(); A.play('turn'); $('toasts').replaceChildren(); const S = E.S; streak = 0; const n0 = E.owned(S.me).length, evs = E.endTurn(); save(); hudOnly();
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
    if (n1 < n0) V.shake(5); flush(); taunt(); if (S.ask) proposal(S.ask);
  }
  /* Rakip hamleleri oynarken sayılar yenilenir, harita renkleri animasyonu bekler */
  function hudOnly() { const s = V.sync; V.sync = () => {}; try { hud(); } finally { V.sync = s; } }

  /* ---- Oyun sonu ---- */
  let party;
  function done() {
    const S = E.S; if (S.pl) return TH.Online.over(); if (!S.over) return false; const win = S.over === 1, el = $('over'); ui.id = 0; render();
    el.className = win ? 'win' : ''; if (win && S.ch === 1 && !prog.av) { prog.av = 1; prog.tech = S.fac[S.me].k; saveProg(); } const next = win && S.ch === 1; const s = S.st, cells = [['Tur', S.turn], ['Savaş', s.battles], ['Fetih', s.won], win ? ['Büyük zafer', s.big] : ['En çok şehir', s.peak]];
    el.innerHTML = (win ? [...Array(46)].map((_, i) => `<i class="cf" style="left:${Math.random() * 100}%;background:${TH.COLORS[i % 8][1]};animation-duration:${(2.6 + Math.random() * 3).toFixed(2)}s;animation-delay:-${(Math.random() * 5).toFixed(2)}s"></i>`).join('') : '')
      + `<article>${ic(win ? 'crown' : 'castle')}<h2>${win ? E.CH.win + ' sensin!' : 'Son şehrin de düştü'}</h2><p>${win && S.ch === 2 ? `Edirne'den Atlantik'e, ${E.ids.length} bölgenin tamamı tek bayrak altında. İki bölümü de bitirdin.` : win ? `${P[S.me].n} ilinden yola çıktın, ${E.ids.length} ilin tamamını birleştirdin. Şimdi sınırların ötesi seni bekliyor.` : `${P[S.me].n} bu kez dayanamadı. Bir sonraki sefere daha sağlam bir başlangıç yap.`}</p>
      <div class="stats">${cells.map(([l, v], i) => `<div>${ic(['log', 'sword', 'castle', 'helm'][i] === 'log' ? 'chart' : ['', 'sword', 'castle', 'helm'][i])}<span>${l}</span><b>${v}</b></div>`).join('')}</div>
      ${next ? '<button class="btn orange" data-act="europe" id="again">2. Bölüm: Avrupa seferi</button><button class="btn white" data-act="new">Türkiye\'yi yeniden oyna</button>' : '<button class="btn orange" data-act="new" id="again">Yeni oyun</button>'}</article>`;
    el.hidden = false; $('again').focus({ preventScroll: true }); A.play(win ? 'grand' : 'lose'); if (win) { V.fit(900); party = setInterval(() => V.spark(E.ids[Math.floor(Math.random() * E.ids.length)], 26, TH.COLORS.map(c => c[1]), 110, 60), 420); } return true;
  }

  /* ---- Pencereler ---- */
  const dlg = $('dlg'); dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });
  function modal(t, h) { dlg.innerHTML = `<header><h2>${t}</h2><button class="ic" data-act="dclose" aria-label="Kapat">${ic('x')}</button></header><div class="body">${h}</div>`; if (!dlg.open) dlg.showModal(); dlg.scrollTop = 0; }
  const how = () => `<div class="how">${[['castle', E.CH.id === 2 ? 'Birleşik ordunun başındasın. Avrupa haritasının tamamını alan kazanır.' : 'Bir ilin beyisin, diğer 80 ili rakipler yönetiyor. 81 ilin tamamını alınca Avrupa açılır.'], ['sword', 'Kendi şehrine dokun ve <b>Saldır</b> de, ya da parlayan komşu ile dokun. Her ordu turda bir hamle yapar.'],
    ['hammer', '<b>Geliştir</b> ile asker al, sur ör, ekonomini büyüt. Altın tüm ülken için ortaktır.'], ['helm', '<b>Buraya asker topla</b> ile iç şehirlerdeki orduları cepheye çek.'], ['hand', 'Rakibine <b>İttifak</b> teklif et: 10 tur saldırmaz, ortak komşulara karşı asker yollar. Güçlü şehirler daha çok ganimet verir.'], ['flask', 'Teknoloji her seviyede tüm ordularını %8 güçlendirir.'], ['shield', 'Sınırda az asker bırakırsan rakipler fırsatı kaçırmaz.']].map(([i, t]) => `<div>${ic(i)}<p>${t}</p></div>`).join('')}</div>`;
  function menu() {
    const S = E.S; if (S.pl) { TH.Online.menu(); return; } modal('Menü', `<div class="row"><button class="btn ${A.set.sfx ? 'green' : 'white'}" data-act="sfx">${ic(A.set.sfx ? 'snd' : 'mute')}Efekt ${A.set.sfx ? 'açık' : 'kapalı'}</button><button class="btn ${A.set.mus ? 'green' : 'white'}" data-act="mus">${ic(A.set.mus ? 'snd' : 'mute')}Müzik ${A.set.mus ? 'açık' : 'kapalı'}</button></div>
      <button class="btn teal" data-act="help">Nasıl oynanır?</button><button class="btn violet" data-act="online">${ic('people')}Arkadaşlarınla online oyna</button><button class="btn red" data-act="asknew">Yeni oyun</button><p class="note">Zorluk: ${TH.DIFF[S.diff].n}. ${saveOk ? 'Oyun her hamlede bu cihaza kaydedilir; sayfayı kapatıp dönebilirsin.' : 'Bu tarayıcı kayda izin vermiyor; sayfayı kapatırsan oyun silinir.'}</p>`);
  }
  function tech() {
    const S = E.S, F = S.fac[S.me], c = E.techCost(S.me), max = F.k >= E.MAXL;
    modal('Teknoloji', `<div class="buy">${ic('flask')}<div><b>Seviye ${F.k}</b><span>Tüm orduların hem saldırıda hem savunmada %${F.k * 8} daha güçlü.</span>${pips(F.k)}</div></div>
      <button class="btn violet" data-act="utech" ${!max && F.m >= c ? '' : 'disabled'}>${max ? 'En üst seviyedesin' : `Seviye ${F.k + 1} için ${nf(c)} altın`}</button><p class="note">${max ? '' : F.m < c ? `Hazinende ${nf(F.m)} altın var, ${nf(c - F.m)} altın daha gerekiyor.` : `Hazinende ${nf(F.m)} altın var. Güç artışı %${(F.k + 1) * 8} olacak.`}</p>`);
  }
  function log() {
    const S = E.S; modal('Olaylar', S.log.length ? `<div class="list">${S.log.map(e => { const m = e.atk === S.me, g = m === e.win; return `<button class="pick" data-act="goto" data-n="${e.target}"><i style="background:${V.colorOf(m ? e.def : e.atk)}"></i><span>${m ? (e.win ? `${P[e.target].n} fethedildi` : `${P[e.target].n} saldırın başarısız`) : e.win ? `${P[e.target].n} düştü, alan: ${E.nm(e.atk)}` : `${P[e.target].n} saldırıya dayandı`}<br><em>Kaybın ${nf(m ? e.lossA : e.lossD)}, düşman ${nf(m ? e.lossD : e.lossA)}</em></span><b class="${g ? 'good' : 'bad'}">Tur ${e.turn}</b></button>`; }).join('')}</div>` : '<p class="note">Henüz savaşmadın. İlk fethin burada görünecek.</p>');
  }
  const fold = s => s.toLocaleLowerCase('tr').replace(/[çğıöşüâ]/g, c => 'cgiosua'['çğıöşüâ'.indexOf(c)]);
  function find() { modal('Şehir bul', '<input id="q" type="search" placeholder="Şehir adı yaz" autocomplete="off" aria-label="Şehir adı"><div class="list" id="ql"></div>'); hits(''); }
  function hits(q) {
    const S = $('start').hidden ? E.S : null, L = E.ids.filter(i => fold(P[i].n).includes(fold(q.trim()))).sort((a, b) => P[a].n.localeCompare(P[b].n, 'tr'));
    $('ql').innerHTML = L.map(i => `<button class="pick" data-act="goto" data-n="${i}"><i style="background:${V.colorOf(S ? S.city[i].o : i)}"></i><span>${P[i].n}</span><em>${S ? foe(S.city[i].o) : E.NB[i].length + ' komşu'}</em></button>`).join('') || '<p class="note">Bu adda bir şehir yok.</p>';
  }

  /* ---- Başlangıç ekranı ---- */
  const hard = id => { if (E.CH.id === 2) return 'birleşik ordu'; const e = E.base[id].eco; return e >= 64 ? 'güçlü başlangıç' : e >= 44 ? 'orta başlangıç' : 'zorlu başlangıç'; };
  function setup() {
    if (TH.Net.lobby) { TH.Online.lobby(); return; }
    document.documentElement.style.setProperty('--me', TH.COLORS[st.color][1]); const id = st.me;
    $('setup').innerHTML = `<button class="btn violet wide" data-act="online">${ic('people')}Arkadaşlarınla online oyna</button><div class="seg two" role="group" aria-label="Bölüm"><button data-act="chap" data-n="1" aria-pressed="${st.ch === 1}">1. Bölüm: Türkiye</button><button data-act="chap" data-n="2" aria-pressed="${st.ch === 2}">${prog.av ? '' : ic('lock')}2. Bölüm: Avrupa</button></div><div class="half"><div class="pickc"><i>${ic('crown')}</i><div style="flex:1"><h2>${P[id].n}</h2><p>${pop(E.base[id].pop)} nüfus, ${E.NB[id].length} komşu, ${hard(id)}</p></div>
      ${st.ch === 2 ? '' : `<button class="ic" data-act="find" aria-label="Şehir bul">${ic('find')}</button><button class="ic" data-act="rand" aria-label="Rastgele şehir">${ic('dice')}</button>`}</div>${perk(id)}</div>
      <div class="half"><div class="sw" role="group" aria-label="Rengin">${TH.COLORS.map((c, i) => `<button data-act="col" data-n="${i}" style="background:${c[1]}" aria-label="${c[0]}" aria-pressed="${i === st.color}"></button>`).join('')}</div>
      <div class="seg" role="group" aria-label="Zorluk">${TH.DIFF.map((d, i) => `<button data-act="dif" data-n="${i}" aria-pressed="${i === st.diff}">${d.n}</button>`).join('')}</div><p class="note" id="dnote">${TH.DIFF[st.diff].d}</p><button class="btn orange" id="go" data-act="go">${st.ch === 2 ? 'Avrupa seferini başlat' : P[id].n + ' ile başla'}</button></div>`;
    V.V.me = id; V.palette({ [id]: st.color }); for (const i of E.ids) V.V.own[i] = i; V.select(id); V.sync0(); pads();
  }
  V.sync0 = () => { const s = E.S; E.S = { city: Object.fromEntries(E.ids.map(i => [i, { o: i, t: 0 }])) }; V.sync(); E.S = s; };
  /* Bölümün haritasını ve temasını uygular */
  function look(ch) { V.use(ch); document.body.dataset.ch = ch; $('start').firstElementChild.textContent = TH.CHAP[ch].win; if (ch === 2) st.me = TH.CHAP[2].me; else if (!P[st.me]) st.me = 44; }
  function title() {
    clearInterval(party); E.S = null; if (st.ch === 2 && !prog.av) st.ch = 1; look(st.ch); ui.id = 0; $('card').hidden = true; document.body.classList.remove('carded'); for (const i of ['hud', 'bar', 'tools', 'over', 'battle']) $(i).hidden = true; $('start').hidden = false; V.V.title = true; setup(); requestAnimationFrame(() => { pads(); V.fit(500); });
  }
  function enter(first) {
    const S = E.S; look(S.ch); streak = 0; document.documentElement.style.setProperty('--me', TH.COLORS[S.color][1]); $('start').hidden = true; for (const i of ['hud', 'bar', 'tools']) $(i).hidden = false;
    V.V.title = false; V.V.me = S.me; V.palette({ [S.me]: S.color }); V.select(0); hud(); pads(); if (done()) return;
    if (first) { open(S.me); modal(S.ch === 2 ? 'Avrupa seferi başlıyor' : 'Nasıl oynanır?', (S.ch === 2 ? `<p>81 il tek komuta altında birleşti. Karşında ${E.ids.length - 1} Avrupa şehrinin ordusu var. Zayıf şehirlere zırhlı birlikler, orta şehirlere topçu, güçlü şehirlere hava kuvvetleri gider. Kesik çizgiler deniz geçişleridir.</p>` : how()) + `<p class="note">İlk ${TH.DIFF[S.diff].grace} tur rakipler sana saldırmaz. Bu süreyi büyümek için kullan.</p><button class="btn orange" data-act="dclose">Hazırım</button>`); }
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
    rec(n) { if (online()) return act('rec', { c: ui.id, n }); okay(E.recruit(ui.id, n), 'coin', ui.id, `+${nf(n)} asker`); render(); }, udef() { if (online()) return act('udef', { c: ui.id }); okay(E.upDef(ui.id), 'build', ui.id, 'Sur güçlendi'); render(); }, ueco() { if (online()) return act('ueco', { c: ui.id }); okay(E.upEco(ui.id), 'build', ui.id, 'Ekonomi büyüdü'); render(); },
    utech() { if (online()) return act('utech', {}); okay(E.upTech(E.S.me), 'tech'); tech(); if (ui.id) render(); }, tech, log, rank, find,
    ally() { alliance(E.S.city[ui.id].o); }, offer(n) { if (online()) return act('offer', { f: n }); const ok = E.offer(n); if (ok === null) return; save(); A.play(ok ? 'ally' : 'no'); hud(); if (ui.id) render(); allyRes(ok, n); },
    _x(ok, n) { modal(ok ? 'İttifak kuruldu' : 'Teklif reddedildi', `<div class="deal">${ic(ok ? 'hand' : 'shield')}<p>${ok ? `${foe(n)} artık yanında. ${E.ALLY_TURNS} tur birbirinize saldırmayacaksınız, komşu olduğu hedeflerde sana asker yollayacak.` : `${P[n].n} ${E.CH.leader} teklifini geri çevirdi. Altının sende kaldı, 3 tur sonra yeniden sorabilirsin.`}</p></div><button class="btn orange" data-act="dclose">Tamam</button>`); },
    yes(n) { if (online()) { dlg.close(); return act('yes', { f: n }); } const g = E.accept(n); save(); dlg.close(); A.play(g ? 'ally' : 'no'); hud(); if (g) toast(`${P[n].n} müttefikin oldu, hediyesi ${nf(g)} altın`, 'good', 3200); }, no(n) { if (online()) { dlg.close(); return act('no', { f: n }); } E.refuse(n); save(); dlg.close(); },
    askbreak() { const f = E.S.city[ui.id].o; modal('İttifakı boz', `<p>${foe(f)} bunu unutmaz: 10 tur boyunca öncelikle seni hedef alır, diğerleri de teklifine daha soğuk bakar.</p><div class="row"><button class="btn white" data-act="dclose">Vazgeç</button><button class="btn red" data-act="betray" data-n="${f}">İttifakı boz</button></div>`); }, betray(n) { if (online()) { dlg.close(); return act('betray', { f: n }); } E.betray(n); save(); dlg.close(); A.play('lose'); hud(); render(); toast(`${P[n].n} ile ittifakını bozdun`, 'bad'); },
    chap(n) { if (n === 2 && !prog.av) { if (++knock >= 5) { prog.av = 1; saveProg(); A.play('ally'); $('toasts').replaceChildren(); toast('Avrupa bölümü açıldı', 'good'); } else { A.play('no'); $('toasts').replaceChildren(); toast('81 ilin tamamını alınca açılır'); return; } } st.ch = n; look(n); setup(); requestAnimationFrame(() => { pads(); V.fit(500); }); },
    europe() { clearInterval(party); Object.assign(st, { ch: 2, me: TH.CHAP[2].me, color: E.S.color, diff: E.S.diff }); wipe(); title(); }, menu, help() { modal('Nasıl oynanır?', how()); }, end: endTurn,
    asknew() { modal('Yeni oyun', '<p>Şu anki oyunun silinecek ve şehir seçimine döneceksin.</p><div class="row"><button class="btn white" data-act="dclose">Vazgeç</button><button class="btn red" data-act="new">Sil ve başla</button></div>'); },
    new() { if (dlg.open) dlg.close(); wipe(); title(); },
    mute() { const on = A.set.sfx || A.set.mus; for (const k of ['sfx', 'mus']) if (A.set[k] === on) A.toggle(k); $('b-mute').innerHTML = ic(on ? 'mute' : 'snd'); }, sfx() { A.toggle('sfx'); $('b-mute').innerHTML = ic(A.set.sfx || A.set.mus ? 'snd' : 'mute'); menu(); }, mus() { A.toggle('mus'); $('b-mute').innerHTML = ic(A.set.sfx || A.set.mus ? 'snd' : 'mute'); menu(); },
    zin() { V.zoom(1.4); }, zout() { V.zoom(1 / 1.4); }, fit() { V.fit(450); }, home() { const c = E.owned(E.S.me); if (c.length) V.focus(c.includes(E.S.me) ? E.S.me : c[0], isWide() ? .36 : .28, 450); },
    goto(n) { dlg.close(); if ($('start').hidden) { if (!busy) open(n); } else choose(n); }, rand() { if (TH.Net.lobby) { TH.Online.rand(); return; } choose(E.ids[Math.floor(Math.random() * E.ids.length)]); }, col(n) { st.color = n; setup(); }, dif(n) { st.diff = n; setup(); },
    go() { E.newGame(st.ch, st.me, st.color, st.diff, st.ch === 2 ? Math.min(2, prog.tech >> 1) : 0); save(); A.play('win'); enter(true); }
  };
  function gather(list) { const id = ui.id; if (online() && list.length) { act('gat', { c: id, p: atk.pct, i: list.every(i => !E.isFront(i)) }); return; } if (!list.length) { A.play('no'); toast('İç bölgede bekleyen ordu yok'); return; } const r = E.gather(id, list, atk.pct / 100); r.from.forEach((s, i) => V.march(s, id, V.colorOf(E.S.me), false, i * 30)); A.play('march'); ui.mode = 'info'; save(); hud(); render(); V.floatText(id, `+${nf(r.sum)} asker`, '#ffe14a'); }
  function choose(id) { if (TH.Net.lobby) { TH.Online.pick(id); return; } st.me = id; A.play('pick'); setup(); V.ring(id, '#fff', 60); if (!isWide()) V.focus(id, Math.max(V.cam.s, .16), 400); }
  const FREE = new Set(['mute', 'zin', 'zout', 'fit', 'home', 'dclose', 'menu', 'sfx', 'mus', 'help', 'log', 'rank']);
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-act]'); if (e.target.closest('#battle,#tri')) { skip?.(); return; } if (!b || b.disabled) return; const a = b.dataset.act; if (busy && !FREE.has(a)) return;
    if (!['fire', 'end', 'rec', 'udef', 'ueco', 'utech', 'go'].includes(a)) A.play('tap'); ACT[a]?.(b.dataset.n === undefined ? undefined : +b.dataset.n, b.dataset.k);
  });
  document.addEventListener('input', e => { if (e.target.id === 'pct') { atk.pct = +e.target.value; plan(); } else if (e.target.id === 'q') hits(e.target.value); });
  document.addEventListener('submit', e => { e.preventDefault(); if (e.target.id === 'jf') ACT.ojoin(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !dlg.open && ui.id && !busy) ACT.close(); });
  V.onTap = id => {
    if (busy) { skip?.(); return; } if (!$('start').hidden) { if (TH.Net.lobby) { if (id) TH.Online.pick(id); return; } if (id && st.ch === 1) choose(id); else if (id) toast('Avrupa seferi birleşik Türkiye ordusuyla başlar'); return; } if (!E.S || (E.S.pl ? E.S.win : E.S.over)) return;
    if (!id) { if (ui.id) ACT.close(); return; } A.play('pick');
    /* kendi şehrin seçiliyken parlayan komşuya dokunmak doğrudan saldırı planını açar */
    const S = E.S, from = ui.id; if (from && S.city[from].o === S.me && !S.city[from].a && S.city[from].t > 0 && S.city[id].o !== S.me && !E.allied(S.city[id].o) && E.NB[from].includes(id)) { atk = { src: [from], pct: 90 }; ui = { id, mode: 'atk' }; render(true); V.focus(id, V.cam.s, 350); } else open(id);
  };

  const allyRes = (ok, n) => ACT._x(ok, n);
  /* Çevrim içi ekranların kullandığı parçalar (js/online.js) */
  TH.UI = { $, nf, ic, pop, P, toast, modal, hud, hudOnly, pads, render, show, look, title, setup, perk, foe, talk, taunt, proposal, allyRes, how, tech, dlg, ACT, st, FREE, stats,
    get ui() { return ui; }, get busy() { return busy; }, set busy(v) { busy = v; }, get id() { return ui.id; }, set id(v) { ui.id = v; }, open, load, confetti: () => { party = setInterval(() => V.spark(E.ids[Math.floor(Math.random() * 81)], 26, TH.COLORS.map(c => c[1]), 110, 60), 420); }, calm: () => { clearInterval(party); }, isWide, slow: () => calm.matches };

  /* ---- Açılış ---- */
  TH.boot = (d, again) => { const s = load() || (valid(d?.s) ? E.upgrade(d.s) : null); E.use(1); if (!again) V.start(); if (s) { E.S = s; enter(false); } else title(); if (!again) TH.Online.boot(); };
  try { window.claude?.hot?.snapshot(() => ({ s: E.S?.pl ? null : E.S })); } catch {}
  addEventListener('DOMContentLoaded', () => { if (window.claude?.hot?.ready) window.claude.hot.ready(TH.boot); else TH.boot(window.claude?.hot?.data ?? {}); });
}
