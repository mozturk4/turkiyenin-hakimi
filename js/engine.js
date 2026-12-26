/* Oyun kuralları. DOM kullanmaz; tüm durum TH.S içinde düz JSON olarak durur. */
window.TH = window.TH || {};
{
  const M = TH.MAP, C = TH.CITY, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const ids = M.provinces.map(p => p.id), P = {}, NB = {};
  for (const p of M.provinces) { P[p.id] = p; NB[p.id] = []; }
  for (const [a, b] of M.borders) { NB[a].push(b); NB[b].push(a); }

  /* Nüfustan türeyen sabitler */
  const eco0 = id => Math.round(20 + 80 * Math.log(C[id][0] / 86) / Math.log(15656 / 86));
  const base = {};
  for (const id of ids) {
    const e = eco0(id), [pop, kind, val, title] = C[id];
    base[id] = { eco: e, pop: pop * 1000, kind, val, title, troops: Math.round((260 + e * 6 + (kind === 'savunma' || kind === 'lojistik' ? 80 : 0)) / 10) * 10,
      militia: Math.round(100 + e * 2) };
  }
  const MAXL = 10, LUCK = .14, TEN = 10;
  let S = null;
  const city = id => S.city[id], fac = id => S.fac[id];
  const owned = f => ids.filter(i => S.city[i].o === f);
  const perkSum = (f, kind) => { let s = 0; for (const i of ids) if (S.city[i].o === f && base[i].kind === kind) s += base[i].val; return s; };

  const E = TH.E = {
    ids, P, NB, base, MAXL,
    get S() { return S; }, set S(v) { S = v; },
    owned, perkSum,

    newGame(me, color, diff) {
      const D = TH.DIFF[diff];
      S = { v: 1, turn: 1, me, color, diff, over: 0, city: {}, fac: {}, log: [], st: { battles: 0, won: 0, lost: 0, kills: 0, peak: 1 } };
      for (const id of ids) {
        const b = base[id];
        S.city[id] = { o: id, t: b.troops, d: b.kind === 'savunma' ? 2 : 1, e: 0, a: 0 };
        S.fac[id] = { m: 150 + Math.round(Math.random() * 200), k: 0, p: (id * 7 + Math.floor(Math.random() * 3)) % TH.PERS.length };
      }
      S.city[me].t += D.troops; S.fac[me].m = D.money;
      return S;
    },

    name: f => P[f].n,
    ecoOf: id => base[id].eco + S.city[id].e * 6,
    cityIncome(id) {
      const c = S.city[id], b = base[id];
      return Math.round(b.eco * 4 * (1 + .15 * c.e) * (b.kind === 'gelir' ? 1 + b.val / 100 : 1));
    },
    income(f) {
      let s = 0; for (const i of ids) if (S.city[i].o === f) s += E.cityIncome(i);
      return Math.round(s * (1 + perkSum(f, 'ticaret') / 100) * (f === S.me ? 1 : TH.DIFF[S.diff].inc)) + (f === S.me ? TH.DIFF[S.diff].cap : 0);
    },
    /* 100 askerin fiyatı */
    troopCost: f => Math.round(150 * (1 - Math.min(.35, perkSum(f, 'sanayi') / 100))),
    defCost: id => 180 + 140 * S.city[id].d,
    ecoCost: id => Math.round((160 + 130 * S.city[id].e) * (.6 + base[id].eco / 100)),
    techCost: f => Math.round(500 * Math.pow(1.45, S.fac[f].k) * (1 - Math.min(.4, perkSum(f, 'teknoloji') / 100)) / 10) * 10,
    techMul: f => 1 + .08 * S.fac[f].k,

    totalTroops: f => ids.reduce((s, i) => s + (S.city[i].o === f ? S.city[i].t : 0), 0),
    targets: id => NB[id].filter(n => S.city[n].o !== S.city[id].o),
    sources: (f, target) => NB[target].filter(n => S.city[n].o === f),
    isFront: id => NB[id].some(n => S.city[n].o !== S.city[id].o),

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
    atkPower: (srcs, pct) => srcs.reduce((s, i) => s + Math.floor(S.city[i].t * pct) * E.atkMul(i), 0),
    /* İki tarafın şansı da ±%14 aralığında düzgün dağılır */
    chance(a, d) {
      if (d <= 0) return 1; let s = 0; const n = 40;
      for (let i = 0; i < n; i++) { const v = 1 - LUCK + 2 * LUCK * (i + .5) / n; s += clamp((1 + LUCK - d * v / a) / (2 * LUCK), 0, 1); }
      return a ? s / n : 0;
    },

    recruit(id, n) {
      const c = S.city[id], F = S.fac[c.o], cost = Math.ceil(E.troopCost(c.o) * n / 100);
      if (n <= 0 || F.m < cost) return false; F.m -= cost; c.t += n; return true;
    },
    maxRecruit: id => Math.floor(S.fac[S.city[id].o].m / E.troopCost(S.city[id].o)) * 100,
    upDef(id) { const c = S.city[id], k = E.defCost(id), F = S.fac[c.o]; if (c.d >= MAXL || F.m < k) return false; F.m -= k; c.d++; return true; },
    upEco(id) { const c = S.city[id], k = E.ecoCost(id), F = S.fac[c.o]; if (c.e >= MAXL || F.m < k) return false; F.m -= k; c.e++; return true; },
    upTech(f) { const k = E.techCost(f), F = S.fac[f]; if (F.k >= MAXL || F.m < k) return false; F.m -= k; F.k++; return true; },

    /* Kendi topraklarından ulaşılabilen, bu tur hareket etmemiş şehirler */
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

    /* Savaşı çözer ve durumu değiştirir. Dönen kayıt animasyon için yeterlidir. */
    attack(srcs, pct, target) {
      const atk = S.city[srcs[0]].o, T = S.city[target], def = T.o, sent = E.sent(srcs, pct), own = T.t;
      const A = E.atkPower(srcs, pct) * (1 - LUCK + Math.random() * 2 * LUCK), D = E.defPower(target) * (1 - LUCK + Math.random() * 2 * LUCK);
      const win = A > D; let lossA, lossD;
      let loot = 0;
      if (win) {
        loot = E.cityIncome(target); S.fac[atk].m += loot;                     /* ganimet */
        lossA = Math.round(sent * clamp(.62 * Math.pow(D / A, 1.4), .04, .9)); lossD = own;
        for (const i of srcs) { S.city[i].t -= Math.floor(S.city[i].t * pct); S.city[i].a = 1; }
        Object.assign(T, { o: atk, t: Math.max(TEN, sent - lossA), a: 1, d: Math.max(0, T.d - 1), e: Math.max(0, T.e - 1) });
        if (!ids.some(i => S.city[i].o === def)) { S.fac[atk].m += Math.round(S.fac[def].m * .5); S.fac[def].m = 0; }
      } else {
        const r = clamp(.55 + .25 * (1 - A / D), .55, .8); lossA = 0;
        for (const i of srcs) { const n = Math.floor(S.city[i].t * pct), l = Math.round(n * r); S.city[i].t -= l; lossA += l; S.city[i].a = 1; }
        lossD = Math.round(own * clamp(.5 * Math.pow(A / D, 1.4), .03, .5)); T.t -= lossD;
      }
      const me = S.me;
      if (atk === me || def === me) {
        S.st.battles++; S.st.kills += atk === me ? lossD : lossA;
        if (atk === me && win) S.st.won++; if (def === me && win) S.st.lost++;
        S.st.peak = Math.max(S.st.peak, owned(me).length);
      }
      const ev = { atk, def, srcs: [...srcs], target, win, sent, own, loot, lossA, lossD, A: Math.round(A), D: Math.round(D), left: S.city[target].t, turn: S.turn };
      if (atk === me || def === me) { S.log.unshift(ev); S.log.length = Math.min(S.log.length, 40); }
      const n = owned(me).length; if (n === 81) S.over = 1; else if (!n) S.over = 2;
      return ev;
    },

    /* Oyuncunun turu biter: rakipler oynar, yeni tur başlar, gelir yatar. */
    endTurn() {
      const ev = TH.AI.play();
      if (!S.over) {
        S.turn++;
        for (const i of ids) { const c = S.city[i], b = base[i]; c.a = 0; c.t += (b.kind === 'tarim' ? b.val : 0) + 5; }
        S.fac[S.me].m += E.income(S.me);
      }
      return ev;
    }
  };
}
