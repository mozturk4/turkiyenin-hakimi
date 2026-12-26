/* Oyun kuralları. DOM kullanmaz; tüm durum E.S içinde düz JSON olarak durur. */
window.TH = window.TH || {};
{
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), R = Math.random;
  const MAXL = 10, LUCK = .14, ALLY_TURNS = 10, ALLY_MAX = 2;
  let S = null, ids = [], P = {}, NB = {}, base = {}, CH = null;
  let evenOut = {};
  const owned = f => ids.filter(i => S.city[i].o === f);
  const alive = f => ids.some(i => S.city[i].o === f);
  const perkSum = (f, kind) => { let s = 0; for (const i of ids) if (S.city[i].o === f && base[i].kind === kind) s += base[i].val; return s; };

  /* Çevrim içi oyun: S.pl[il] her insan oyuncunun kişisel durumunu (ittifak, günlük, istatistik) taşır.
     E.as(il, iş) kuralları o oyuncunun gözünden çalıştırır; tek kişilik oyunda S.pl yoktur. */
  const CTX = ['al', 'cool', 'mad', 'rep', 'ask', 'nem', 'log', 'st', 'over', 'color'];
  const stash = () => { const p = S.pl?.[S.me]; if (p) for (const k of CTX) p[k] = S[k]; };
  const bind = f => { stash(); S.me = f; const p = S.pl[f]; if (p) for (const k of CTX) S[k] = p[k]; };

  const E = TH.E = {
    human: f => S.pl ? !!S.pl[f] : f === S.me,
    nm: f => S.pl?.[f]?.name || P[f].n,
    as(f, fn) { const prev = S.me, news = E.news; E.news = []; bind(f); try { return fn(); } finally { if (S.pl[f]) S.pl[f].nw.push(...E.news); E.news = news; bind(prev); } },
    /* Çevrim içi denge: ilk iki halkadaki zenginlik ne kadar azsa destek o kadar çok olur */
    get evenOut() { return evenOut; },
    /* players: [{f, color, name}] */
    newOnline(players, diff, goal) {
      E.newGame(1, players[0].f, players[0].color, diff); const D = TH.DIFF[diff], me = S.me; S.pl = {}; S.goal = goal; S.win = 0;
      const blank = () => ({ al: {}, cool: {}, mad: {}, rep: 0, ask: 0, nem: 0, log: [], over: 0, nw: [], st: { battles: 0, won: 0, lost: 0, kills: 0, peak: 1, big: 0 } });
      for (const p of players) { if (p.f !== me) { S.fac[p.f].m = D.money; } S.city[p.f].t = 620 + D.troops; S.city[p.f].d = 1; S.pl[p.f] = { ...blank(), color: p.color, name: p.name }; }
      for (const k of CTX) S[k] = S.pl[me][k]; return S;
    },
    pack() { stash(); const o = { ...S }; delete o.me; for (const k of CTX) delete o[k]; return o; },
    unpack(s, me) { S = s; S.me = me; const p = S.pl[me]; if (p) for (const k of CTX) S[k] = p[k]; return S; },
    leave(f) { if (S.me === f) stash(); delete S.pl[f]; judge(); },
    /* Herkesin turu biter: rakipler bir kez oynar, her oyuncu gelirini alır */
    endRound() {
      E.share = Math.max(...Object.keys(S.pl).map(f => owned(+f).length)) / ids.length; const ev = TH.AI.play(); E.share = undefined; judge();
      if (S.win) return ev; S.turn++; upkeep(); for (const f of Object.keys(S.pl).map(Number)) if (alive(f)) E.as(f, fresh); return ev;
    },
    dist(a) { const d = { [a]: 0 }, q = [a]; while (q.length) { const c = q.shift(); for (const n of NB[c]) if (d[n] === undefined) { d[n] = d[c] + 1; q.push(n); } } return d; },
    MAXL, ALLY_TURNS, ALLY_MAX, news: [],
    get S() { return S; }, set S(v) { S = v; },
    get ids() { return ids; }, get P() { return P; }, get NB() { return NB; }, get base() { return base; }, get CH() { return CH; },
    owned, alive, perkSum,

    /* Bölümü yükler: şehirler, komşuluklar ve nüfustan türeyen sabitler */
    use(ch) {
      CH = TH.CHAP[ch]; CH.id = ch; const M = CH.map, C = CH.city; P = {}; NB = {}; base = {}; ids = M.provinces.map(p => p.id);
      for (const p of M.provinces) { P[p.id] = p; NB[p.id] = []; }
      for (const [a, b] of [...M.borders, ...(M.sea || [])]) { NB[a].push(b); NB[b].push(a); }
      const pops = ids.map(i => C[i][0]).sort((a, b) => a - b), lo = pops[0], hi = pops[pops.length - (ch === 2 ? 2 : 1)];
      for (const id of ids) {
        const [pop, kind, val, title, land] = C[id], e = Math.round(clamp(20 + 80 * Math.log(pop / lo) / Math.log(hi / lo), 20, 100));
        base[id] = { eco: e, pop: pop * 1000, kind, val, title, land, militia: Math.round(100 + e * 2),
          troops: Math.round((260 + e * 6 + (kind === 'savunma' || kind === 'lojistik' ? 80 : 0)) * (CH.army || 1) / 10) * 10 };
      }
      E.calcEven();
    },

    calcEven() { evenOut = {}; for (const f of ids) { const d = E.dist(f); let w = base[f].eco * 4 * (base[f].kind === 'gelir' ? 1 + base[f].val / 100 : 1), near = 0, n = 0; for (const i of ids) if (d[i] === 1 || d[i] === 2) { near += base[i].eco; n++; } evenOut[f] = clamp(1250 - w * 2.1 - (near / n - 45) * 16 + (n - 13) * 22 - (base[f].kind === 'ticaret' ? base[f].val * 12 : 0), 120, 1100); } },

    newGame(ch, me, color, diff, tech = 0) {
      E.use(ch); const D = TH.DIFF[diff];
      S = { v: 1, ch, turn: 1, me, color, diff, over: 0, city: {}, fac: {}, log: [], al: {}, cool: {}, mad: {}, rep: 0, ask: 0, nem: 0, st: { battles: 0, won: 0, lost: 0, kills: 0, peak: 1, big: 0 } };
      for (const id of ids) {
        const b = base[id];
        S.city[id] = { o: id, t: Math.round(b.troops * (id === me ? 1 : D.army) / 10) * 10, d: b.kind === 'savunma' ? 2 : 1, e: 0, a: 0 };
        S.fac[id] = { m: 150 + Math.round(R() * 200), k: 0, p: (id * 7 + Math.floor(R() * 3)) % TH.PERS.length };
      }
      S.city[me].t += D.troops; S.fac[me].m = D.money; S.fac[me].k = tech;
      return S;
    },
    /* Eski sürüm kayıtlarını bu sürüme taşır */
    upgrade(s) { s.ch ??= 1; s.al ??= {}; s.cool ??= {}; s.mad ??= {}; s.rep ??= 0; s.ask ??= 0; s.nem ??= 0; s.st.big ??= 0; return s; },

    ecoOf: id => base[id].eco + S.city[id].e * 6,
    cityIncome(id) {
      const c = S.city[id], b = base[id];
      return Math.round(b.eco * 4 * (1 + .15 * c.e) * (b.kind === 'gelir' ? 1 + b.val / 100 : 1));
    },
    /* Küçük illerle başlayan oyuncu daha çok merkez desteği alır; zorluk böylece her ilde aynı hissedilir */
    support: f => S.pl ? Math.round(E.evenOut[f] ?? 400) : TH.DIFF[S.diff].cap + Math.round((62 - base[f].eco) * (base[f].eco > 62 ? 3 : 5)),
    income(f) {
      let s = 0; for (const i of ids) if (S.city[i].o === f) s += E.cityIncome(i);
      s = s * (1 + perkSum(f, 'ticaret') / 100); if (E.human(f)) return Math.round(s) + E.support(f);
      const D = TH.DIFF[S.diff], share = E.share ?? owned(S.me).length / ids.length;
      return Math.round(s * D.inc * (1 + D.rise * Math.min(.5, share)));
    },
    troopCost: f => Math.round(150 * (1 - Math.min(.35, perkSum(f, 'sanayi') / 100))),
    defCost: id => 180 + 140 * S.city[id].d,
    ecoCost: id => Math.round((160 + 130 * S.city[id].e) * (.6 + base[id].eco / 100)),
    techCost: f => Math.round(500 * Math.pow(1.45, S.fac[f].k) * (1 - Math.min(.4, perkSum(f, 'teknoloji') / 100)) / 10) * 10,
    techMul: f => 1 + .08 * S.fac[f].k,

    totalTroops: f => ids.reduce((s, i) => s + (S.city[i].o === f ? S.city[i].t : 0), 0),
    allied: f => !!S.al[f] && S.al[f] >= S.turn && f !== S.me,
    /* Saldırılabilecek komşular (müttefikler hariç) */
    targets(id) { const o = S.city[id].o; return NB[id].filter(n => S.city[n].o !== o && !(o === S.me && E.allied(S.city[n].o))); },
    sources: (f, target) => NB[target].filter(n => S.city[n].o === f),
    isFront: id => E.targets(id).length > 0,

    defMul(id) {
      const c = S.city[id], b = base[id];
      return E.techMul(c.o) * (1 + .1 * c.d + (b.kind === 'savunma' || b.kind === 'lojistik' ? b.val / 100 : 0) + Math.min(.2, perkSum(c.o, 'yonetim') / 100));
    },
    defPower: id => (S.city[id].t + base[id].militia) * E.defMul(id),
    atkMul(src) {
      const b = base[src];
      return E.techMul(S.city[src].o) * (1 + (b.kind === 'taarruz' ? b.val / 100 : b.kind === 'lojistik' ? b.val / 200 : 0));
    },
    sent: (srcs, pct) => srcs.reduce((s, i) => s + Math.floor(S.city[i].t * pct), 0),
    /* Hedefe komşu müttefik şehirler ordularının %30'unu destek olarak yollar */
    helpers: target => NB[target].filter(n => E.allied(S.city[n].o) && S.city[n].o !== S.city[target].o && S.city[n].t > 60).map(id => ({ id, n: Math.floor(S.city[id].t * .3) })),
    atkPower(srcs, pct, target) {
      let s = 0; for (const i of srcs) s += Math.floor(S.city[i].t * pct) * E.atkMul(i);
      if (target && s && S.city[srcs[0]].o === S.me) for (const h of E.helpers(target)) s += h.n * E.techMul(S.city[h.id].o);
      return s;
    },
    /* İki tarafın şansı da ±%14 aralığında düzgün dağılır */
    chance(a, d) {
      if (d <= 0) return 1; let s = 0; const n = 40;
      for (let i = 0; i < n; i++) { const v = 1 - LUCK + 2 * LUCK * (i + .5) / n; s += clamp((1 + LUCK - d * v / a) / (2 * LUCK), 0, 1); }
      return a ? s / n : 0;
    },
    /* Şehir kademesi: 0 zayıf, 1 orta, 2 güçlü. Animasyonu, ganimeti ve kutlamayı belirler */
    tier(id) {
      const L = ids.filter(i => S.city[i].o !== S.me), avg = L.reduce((s, i) => s + E.defPower(i), 0) / Math.max(1, L.length), r = E.defPower(id) / avg;
      return r > 1.3 || base[id].eco >= 74 ? 2 : r < (CH.id === 2 ? .92 : .85) && base[id].eco < 52 ? 0 : 1;
    },

    recruit(id, n) {
      const c = S.city[id], F = S.fac[c.o], cost = Math.ceil(E.troopCost(c.o) * n / 100);
      if (n <= 0 || F.m < cost) return false; F.m -= cost; c.t += n; return true;
    },
    maxRecruit: id => Math.floor(S.fac[S.city[id].o].m / E.troopCost(S.city[id].o)) * 100,
    upDef(id) { const c = S.city[id], k = E.defCost(id), F = S.fac[c.o]; if (c.d >= MAXL || F.m < k) return false; F.m -= k; c.d++; return true; },
    upEco(id) { const c = S.city[id], k = E.ecoCost(id), F = S.fac[c.o]; if (c.e >= MAXL || F.m < k) return false; F.m -= k; c.e++; return true; },
    upTech(f) { const k = E.techCost(f), F = S.fac[f]; if (F.k >= MAXL || F.m < k) return false; F.m -= k; F.k++; return true; },

    /* Kendi topraklarından ulaşılabilen şehirler */
    linked(id) {
      const o = S.city[id].o, seen = new Set([id]), q = [id];
      while (q.length) for (const n of NB[q.pop()]) if (S.city[n].o === o && !seen.has(n)) { seen.add(n); q.push(n); }
      seen.delete(id); return [...seen];
    },
    gatherable: id => E.linked(id).filter(i => !S.city[i].a && S.city[i].t >= 20),
    gather(id, list, pct) {
      let sum = 0; const from = [];
      for (const i of list) { const n = Math.floor(S.city[i].t * pct); if (n < 1) continue; S.city[i].t -= n; S.city[i].a = 1; sum += n; from.push(i); }
      S.city[id].t += sum; return { sum, from };
    },

    /* ---- İttifak ---- */
    allies: () => Object.keys(S.al).map(Number).filter(f => E.allied(f) && alive(f)),
    allyCost: f => Math.round((120 + owned(f).reduce((s, i) => s + base[i].eco, 0) * 3) / 10) * 10,
    allyChance(f) {
      const mine = E.totalTroops(S.me), th = E.totalTroops(f);
      return clamp(.55 + TH.ALLY[S.fac[f].p] + (mine > th ? .1 : -.05) + perkSum(S.me, 'yonetim') / 100 - S.rep * .2 - S.diff * .06 - (S.mad[f] >= S.turn ? .4 : 0), .05, .95);
    },
    /* Teklif edilemiyorsa nedenini döndürür */
    allyBlock(f) {
      if (S.pl?.[f]) return 'Bu gerçek bir oyuncu. Anlaşmayı aranızda konuşarak yapabilirsiniz.';
      if (E.allies().length >= ALLY_MAX) return `En çok ${ALLY_MAX} müttefikin olabilir.`;
      if (S.cool[f] > S.turn) return `Teklifini düşünmek için zaman istedi. ${S.cool[f] - S.turn} tur sonra yeniden sor.`;
      if (rivals().length <= 2) return 'Sona yaklaştın, artık kimse ittifak yapmıyor.';
      if (S.fac[S.me].m < E.allyCost(f)) return `Hediye için ${E.allyCost(f)} altın gerekiyor.`; return '';
    },
    offer(f) {
      if (E.allyBlock(f)) return null; const ok = R() < E.allyChance(f);
      if (ok) { S.fac[S.me].m -= E.allyCost(f); S.al[f] = S.turn + ALLY_TURNS; delete S.mad[f]; } else S.cool[f] = S.turn + 3; return ok;
    },
    accept(f) { if (S.ask !== f) return false; S.ask = 0; if (!alive(f) || E.allies().length >= ALLY_MAX) return false; S.al[f] = S.turn + ALLY_TURNS; delete S.mad[f]; const g = 100 + owned(f).length * 60; S.fac[S.me].m += g; return g; },
    refuse(f) { S.ask = 0; S.cool[f] = S.turn + 3; },
    betray(f) { delete S.al[f]; S.rep++; S.cool[f] = S.turn + 6; S.mad[f] = S.turn + 10; },

    /* Sıralama: şehir sayısı, eşitlikte asker */
    rank() {
      const m = {}; for (const i of ids) { const c = S.city[i], r = m[c.o] ??= { f: c.o, n: 0, t: 0 }; r.n++; r.t += c.t; }
      return Object.values(m).sort((a, b) => b.n - a.n || b.t - a.t);
    },

    /* Savaşı çözer ve durumu değiştirir. Dönen kayıt animasyon için yeterlidir. */
    attack(srcs, pct, target) {
      const me = S.me, atk = S.city[srcs[0]].o, T = S.city[target], def = T.o, sent = E.sent(srcs, pct), own = T.t, tier = atk === me || def === me ? E.tier(target) : 1;
      const help = atk === me ? E.helpers(target) : [], capital = target === def && owned(def).length > 1, nem = atk === me && def === S.nem;
      const A = E.atkPower(srcs, pct, target) * (1 - LUCK + R() * 2 * LUCK), D = E.defPower(target) * (1 - LUCK + R() * 2 * LUCK);
      const win = A > D; let lossA, lossD, loot = 0;
      for (const h of help) S.city[h.id].t -= Math.round(h.n * (win ? .25 : .5));
      const foePl = S.pl?.[def];
      if (win) {
        loot = Math.round(E.cityIncome(target) * [1, 1.5, 3][tier] * (nem && capital ? 2 : 1)); S.fac[atk].m += loot;
        lossA = Math.round(sent * clamp(.62 * Math.pow(D / A, 1.4), .04, .9)); lossD = own;
        for (const i of srcs) { S.city[i].t -= Math.floor(S.city[i].t * pct); S.city[i].a = 1; }
        Object.assign(T, { o: atk, t: Math.max(10, sent - lossA), a: 1, d: Math.max(0, T.d - 1), e: Math.max(0, T.e - 1) });
        if (!alive(def)) { S.fac[atk].m += Math.round(S.fac[def].m * .5); S.fac[def].m = 0; }
      } else {
        const r = clamp(.55 + .25 * (1 - A / D), .55, .8); lossA = 0;
        for (const i of srcs) { const n = Math.floor(S.city[i].t * pct), l = Math.round(n * r); S.city[i].t -= l; lossA += l; S.city[i].a = 1; }
        lossD = Math.round(own * clamp(.5 * Math.pow(A / D, 1.4), .03, .5)); T.t -= lossD;
      }
      const ev = { atk, def, srcs: [...srcs], target, win, sent, own, loot, lossA, lossD, A: Math.round(A), D: Math.round(D), tier, help, gone: win && !alive(def), nem: nem && win, turn: S.turn };
      if (atk === me || def === me) {
        S.st.battles++; S.st.kills += atk === me ? lossD : lossA;
        if (atk === me && win) { S.st.won++; if (tier === 2) S.st.big++; } if (def === me && win) S.st.lost++;
        S.st.peak = Math.max(S.st.peak, owned(me).length); S.log.unshift(ev); S.log.length = Math.min(S.log.length, 40);
      }
      if (foePl && atk === me) { foePl.log.unshift(ev); foePl.log.length = Math.min(foePl.log.length, 40); foePl.st.battles++; if (win) foePl.st.lost++; if (!alive(def)) foePl.over = 2; }
      const n = owned(me).length; if (n === ids.length) S.over = 1; else if (!n) S.over = 2; else tidy();
      judge();
      return ev;
    },

    /* Oyuncunun turu biter: rakipler oynar, yeni tur başlar, gelir yatar. */
    endTurn() {
      E.share = owned(S.me).length / ids.length; const ev = TH.AI.play(); E.share = undefined;
      if (!S.over) {
        S.turn++; upkeep(); fresh();
      }
      return ev;
    }
  };
  const upkeep = () => { for (const i of ids) { const c = S.city[i], b = base[i]; c.a = 0; c.t += (b.kind === 'tarim' ? b.val : 0) + 5; } };
  /* Oyuncunun yeni turu: gelir, ittifak süreleri, elçiler, baş rakip */
  function fresh() {
        S.ask = 0; S.fac[S.me].m += E.income(S.me); tidy();
        for (const f of E.allies()) if (S.al[f] === S.turn + 1) E.news.push([`${P[f].n} ile ittifakın 2 tur sonra bitiyor.`, '']);
        /* Sıkışan bir komşu kapını çalabilir */
        if (S.turn > 3 && E.allies().length < ALLY_MAX && R() < .14 - S.rep * .04) {
          const near = [...new Set(owned(S.me).flatMap(i => NB[i]).map(n => S.city[n].o))].filter(f => !E.human(f) && !E.allied(f) && !(S.cool[f] > S.turn) && f !== S.nem && rivals().length > 2);
          if (near.length) S.ask = near[Math.floor(R() * near.length)];
        }
        const top = E.rank().find(r => r.f !== S.me && !E.allied(r.f)); if (top && top.f !== S.nem && (!S.nem || !alive(S.nem) || E.allied(S.nem) || top.n > owned(S.nem).length)) { S.nem = top.f; if (S.turn > 3) E.news.push([`Baş rakibin artık ${E.nm(top.f)}${E.human(top.f) ? '' : ' ' + CH.side}: ${top.n} şehir.`, 'bad']); }
  }
  /* Çevrim içi kazanan: hedef şehir sayısına ulaşan ya da ayakta kalan son oyuncu. -1: kimse kalmadı */
  function judge() {
    if (!S.pl || S.win) return; const L = Object.keys(S.pl).map(Number).filter(alive), g = L.find(f => owned(f).length >= S.goal);
    if (g) S.win = g; else if (L.length < 2) S.win = L[0] || -1;
  }
  const rivals = () => [...new Set(ids.map(i => S.city[i].o))].filter(f => f !== S.me);
  E.rivals = rivals;
  /* Biten ittifakları temizler; yalnız müttefikler kaldıysa ittifaklar sona erer */
  function tidy() {
    for (const f in S.al) if (!alive(+f)) delete S.al[f]; else if (S.al[f] < S.turn) { delete S.al[f]; E.news.push([`${P[f].n} ile ittifakın sona erdi.`, 'bad']); }
    const r = rivals(); if (r.length && r.every(E.allied)) { S.al = {}; E.news.push(['Son perde: geriye yalnız müttefikler kaldı, ittifaklar bozuldu!', 'bad']); }
  }
}
