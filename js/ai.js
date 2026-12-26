/* Yapay zekâ: her beylik gelirini toplar, karakterine göre harcar, asker kaydırır, fırsat görürse saldırır. */
window.TH = window.TH || {};
{
  const E = TH.E, R = Math.random;
  const pick = w => { let s = w.reduce((a, b) => a + b, 0) * R(); for (let i = 0; i < w.length; i++) if ((s -= w[i]) < 0) return i; return 0; };
  /* Bir şehre komşularından gelebilecek en büyük tehdit */
  const threat = id => { const S = E.S, o = S.city[id].o, by = {}; for (const n of E.NB[id]) { const c = S.city[n]; if (c.o !== o) by[c.o] = (by[c.o] || 0) + c.t * E.atkMul(n); } return Math.max(0, ...Object.values(by)); };

  function spend(f, cities, pers) {
    const S = E.S, F = S.fac[f], front = cities.filter(E.isFront);
    if (!front.length) return;
    const danger = i => threat(i) / E.defPower(i);
    let worst = front.reduce((a, b) => danger(b) > danger(a) ? b : a);
    for (let k = 0; k < cities.length + 2; k++) {
      const w = [...pers.w];
      if (danger(worst) > 1) { w[1] += 4; w[2] += 4; w[0] /= 2; w[3] /= 2; }   /* güçlü rakip karşısında savunmaya geç */
      const act = pick(w);
      if (act === 0) { const c = cities[Math.floor(R() * cities.length)]; if (S.city[c].e < 6) E.upEco(c); }
      else if (act === 1) { const n = Math.min(300, E.maxRecruit(worst)); if (n >= 100) E.recruit(worst, n); }
      else if (act === 2) { if (S.city[worst].d < 7) E.upDef(worst); }
      else E.upTech(f);
      if (F.m < 120) break;
    }
    /* İç bölgedeki askeri en tehlikeli cepheye kaydır */
    const inner = cities.filter(i => !E.isFront(i) && S.city[i].t > 60);
    if (inner.length) { worst = front.reduce((a, b) => danger(b) > danger(a) ? b : a); const link = new Set(E.linked(worst)); E.gather(worst, inner.filter(i => link.has(i)), .85); }
  }

  function strike(f, pers, D) {
    const S = E.S; let best = null; const mine = E.totalTroops(f), tot = {};
    const seen = new Set();
    for (const s of E.owned(f)) for (const t of E.NB[s]) {
      const o = S.city[t].o; if (o === f || seen.has(t)) continue; seen.add(t);
      const hum = E.human(o), cx = hum && (S.pl && o !== S.me ? S.pl[o] : S); if (hum && (S.turn <= D.grace || cx.al[f] >= S.turn)) continue;
      const src = E.sources(f, t).filter(i => !S.city[i].a && S.city[i].t > 80); if (!src.length) continue;
      const ratio = E.atkPower(src, .8) / E.defPower(t); if (ratio < (hum ? Math.max(1.12, pers.r - D.focus * .5) : pers.r)) continue;
      tot[o] ??= E.totalTroops(o); if (tot[o] > mine * (hum ? 3 + D.focus * 6 : 3)) continue;            /* devle dalaşma */
      const score = ratio + (E.owned(o).length === 1 ? .35 : 0) + E.base[t].eco / 120 + R() * .4 + (hum ? D.focus + (cx.mad[f] >= S.turn ? .6 : 0) : 0);
      if (!best || score > best.score) best = { score, src, t };
    }
    if (!best) return null; const go = () => E.attack(best.src, .8, best.t), o = S.city[best.t].o; return S.pl?.[o] && o !== S.me ? E.as(o, go) : go();
  }

  TH.AI = {
    play() {
      const S = E.S, D = TH.DIFF[S.diff], events = [];
      const order = E.ids.filter(f => !E.human(f) && E.owned(f).length).sort(() => R() - .5);
      for (const f of order) {
        let cities = E.owned(f); if (!cities.length) continue;
        const pers = TH.PERS[S.fac[f].p];
        S.fac[f].m += E.income(f);
        spend(f, cities, pers);
        const tries = 1 + Math.floor(cities.length / 5);
        for (let k = 0; k < tries; k++) if (R() < pers.h * D.h) { const e = strike(f, pers, D); if (!e) break; events.push(e); if (S.pl ? S.win : S.over) return events; }
      }
      return events;
    }
  };
}
