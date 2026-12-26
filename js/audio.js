/* Sesler: dosya yok, tümü WebAudio ile üretilir. */
window.TH = window.TH || {};
{
  let ac, sfx, mus, timer, step = 0, next = 0, noiseBuf;
  const set = { sfx: true, mus: true };
  try { Object.assign(set, JSON.parse(localStorage.getItem('th-ses') || '{}')); } catch {}
  const keep = () => { try { localStorage.setItem('th-ses', JSON.stringify(set)); } catch {} };

  function init() {
    if (ac) { if (ac.state !== 'running' && !document.hidden) ac.resume?.().catch(() => {}); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    try {
      ac = new AC(); const comp = ac.createDynamicsCompressor(); comp.connect(ac.destination);
      sfx = ac.createGain(); mus = ac.createGain(); sfx.gain.value = set.sfx ? .5 : 0; mus.gain.value = set.mus ? .16 : 0; sfx.connect(comp); mus.connect(comp);
      noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      next = ac.currentTime + .1; timer = setInterval(sched, 120); ac.resume?.().catch(() => {});
    } catch { ac = null; }
  }
  function tone(f, t, len, type = 'triangle', v = .3, out = sfx, to) {
    const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + .012); g.gain.exponentialRampToValueAtTime(.0001, t + len);
    o.connect(g).connect(out); o.start(t); o.stop(t + len + .05);
  }
  function noise(t, len, freq, v = .4, type = 'lowpass', out = sfx) {
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noiseBuf; f.type = type; f.frequency.value = freq;
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0001, t + len); s.connect(f).connect(g).connect(out); s.start(t, Math.random() * .5, len + .05);
  }
  const hz = n => 220 * Math.pow(2, n / 12);

  /* Müzik: sakin tempoda, bağlama benzeri tellerle dört ölçülük döngü */
  const MEL = [0, , 3, 5, 7, , 5, 3, 7, , 10, 8, 7, , 5, , 3, , 5, 7, 8, , 7, 5, 3, 5, 3, , 0, , , ,];
  const BAS = [0, -4, -7, -5];
  /* 2. bölüm: trampetli askerî marş */
  const MEL2 = [0, , 0, 0, 5, , 5, , 7, , 7, 5, 9, , , , 10, , 9, 7, 5, , 9, , 7, , 5, 4, 5, , , ,], BAS2 = [0, 5, -2, 0];
  function march() {
    const i = step % 32, n = MEL2[i]; if (n !== undefined && (step >> 5) % 2 === 0) { tone(hz(n), next, .28, 'sawtooth', .13, mus); tone(hz(n + 7), next, .24, 'square', .05, mus); }
    if (i % 4 === 0) tone(hz(BAS2[i >> 3] - 12 + (i % 8 ? 7 : 0)), next, .3, 'triangle', .5, mus);
    noise(next, .05, 2600, i % 4 === 0 ? .34 : .13, 'highpass', mus); if (i % 8 === 6) { noise(next + .06, .04, 2600, .16, 'highpass', mus); noise(next + .12, .04, 2600, .2, 'highpass', mus); }
    if (i % 8 === 0) { noise(next, .16, 140, .8, 'lowpass', mus); }
  }
  function sched() {
    if (!ac || ac.state !== 'running') return;
    if (next < ac.currentTime) next = ac.currentTime + .05;
    while (next < ac.currentTime + .35) {
      if (set.mus && TH.E?.CH?.id === 2) march();
      else if (set.mus) {
        const i = step % 32, bar = i >> 3, n = MEL[i], round = (step >> 5) % 3;
        if (n !== undefined && !(round === 2 && i % 4)) { tone(hz(n + 12), next, .5, 'triangle', .34, mus); tone(hz(n + 24), next, .16, 'sine', .12, mus); }
        if (i % 8 === 0) tone(hz(BAS[bar] - 12), next, 1.5, 'sine', .55, mus);
        if (i % 8 === 0 || i % 8 === 3 || i % 8 === 6) noise(next, .09, 300, .3, 'lowpass', mus);
        if (i % 4 === 2) noise(next, .04, 5000, .07, 'highpass', mus);
      }
      step++; next += TH.E?.CH?.id === 2 ? .21 : .25;
    }
  }
  const FX = {
    tap: t => tone(520, t, .07, 'triangle', .22, sfx, 760),
    pick: t => { tone(hz(12), t, .1); tone(hz(19), t + .06, .14); },
    coin: t => { tone(1050, t, .08, 'square', .1); tone(1570, t + .07, .2, 'square', .1); },
    build: t => { noise(t, .07, 1200, .5); noise(t + .13, .07, 1500, .5); tone(hz(16), t + .22, .2, 'triangle', .3); },
    tech: t => [12, 16, 19, 24].forEach((n, i) => tone(hz(n), t + i * .06, .18, 'sine', .28)),
    no: t => tone(190, t, .18, 'square', .1, sfx, 130),
    march: t => { for (let i = 0; i < 5; i++) { noise(t + i * .13, .1, 220, .8); tone(90, t + i * .13, .1, 'sine', .5, sfx, 50); } },
    clash: t => { for (let i = 0; i < 5; i++) { noise(t + i * .16, .12, 3200 + i * 300, .3, 'highpass'); tone(1400 + i * 170, t + i * .16, .12, 'square', .05); } noise(t + .3, .5, 160, .9); },
    gallop: t => { for (let i = 0; i < 12; i++) { const d = i * .085 + (i % 3 === 2 ? .03 : 0); noise(t + d, .05, 420, .7); tone(170, t + d, .05, 'sine', .3, sfx, 90); } },
    siege: t => { tone(hz(-5), t, .7, 'sawtooth', .16); tone(hz(2), t + .05, .7, 'sawtooth', .12); for (let i = 0; i < 6; i++) { noise(t + .2 + i * .22, .12, 900, .35, 'bandpass'); tone(300, t + .2 + i * .22, .16, 'triangle', .14, sfx, 620); } },
    engine: t => { for (let i = 0; i < 16; i++) noise(t + i * .06, .07, 130 + i * 8, .6); tone(55, t, 1, 'sawtooth', .16, sfx, 85); },
    cannon: t => { for (let i = 0; i < 5; i++) { noise(t + .1 + i * .17, .22, 260, .9); tone(120, t + .1 + i * .17, .2, 'sine', .5, sfx, 40); } },
    jet: t => { const s = ac.createBufferSource(), f = ac.createBiquadFilter(), v = ac.createGain(); s.buffer = noiseBuf; s.loop = true; f.type = 'bandpass'; f.Q.value = 1.2; f.frequency.setValueAtTime(500, t); f.frequency.linearRampToValueAtTime(2600, t + .75); f.frequency.linearRampToValueAtTime(350, t + 1.6); v.gain.setValueAtTime(.001, t); v.gain.linearRampToValueAtTime(.55, t + .75); v.gain.linearRampToValueAtTime(.001, t + 1.6); s.connect(f).connect(v).connect(sfx); s.start(t); s.stop(t + 1.7); },
    boom: t => { noise(t, .35, 240, .9); tone(95, t, .3, 'sine', .5, sfx, 32); },
    pop: t => { noise(t, .18, 1800, .3, 'bandpass'); tone(700, t, .12, 'sine', .12, sfx, 200); },
    ally: t => [5, 9, 12, 17].forEach((n, i) => tone(hz(n), t + i * .09, .4, 'triangle', .26)),
    big: t => { [0, 4, 7, 12, 7, 12, 16].forEach((n, i) => { tone(hz(n + 12), t + i * .13, .32, 'sawtooth', .09); tone(hz(n), t + i * .13, .34, 'triangle', .3); }); [12, 16, 19, 24].forEach(n => { tone(hz(n), t + .95, 1.5, 'triangle', .2); tone(hz(n), t + .95, 1.3, 'sawtooth', .035); }); for (let i = 0; i < 4; i++) noise(t + .95 + i * .02, .5, 200, .5); },
    hit: t => { noise(t, .16, 500, .22); },
    win: t => { [0, 4, 7, 12].forEach((n, i) => { tone(hz(n + 12), t + i * .1, .3, 'square', .1); tone(hz(n), t + i * .1, .3, 'triangle', .3); }); tone(hz(16), t + .42, .6, 'triangle', .3); tone(hz(19), t + .42, .6, 'triangle', .3); },
    lose: t => [7, 5, 3, -2].forEach((n, i) => tone(hz(n), t + i * .16, .3, 'triangle', .3)),
    turn: t => { tone(hz(7), t, .12); tone(hz(12), t + .1, .22); },
    grand: t => { [0, 0, 7, 7, 12, 12, 16, 19, 24].forEach((n, i) => { tone(hz(n), t + i * .15, .4, 'triangle', .3); tone(hz(n + 12), t + i * .15, .35, 'square', .07); }); [12, 16, 19, 24].forEach(n => tone(hz(n), t + 1.4, 1.8, 'triangle', .22)); }
  };
  addEventListener('pointerdown', init, true); addEventListener('keydown', init, true); addEventListener('pointerup', init, true);
  document.addEventListener('visibilitychange', () => { if (ac) (document.hidden ? ac.suspend() : ac.resume()).catch?.(() => {}); });
  TH.Audio = {
    set, play(n) { if (ac && set.sfx && ac.state === 'running') FX[n]?.(ac.currentTime + .01); },
    toggle(k) { set[k] = !set[k]; keep(); init(); if (ac) (k === 'sfx' ? sfx : mus).gain.setTargetAtTime(set[k] ? (k === 'sfx' ? .5 : .16) : 0, ac.currentTime, .05); }
  };
}
