// BGM（作曲：Claude）。曲を「土台・ギター・メロディ・もりあげ」に分けて同時に鳴らし、走りに合わせて足し引きする
// ファイルの前後1秒は余分。まん中だけをくり返すので切れ目が出ない。読みこめなくてもゲームはそのまま動く
window.BGM = (() => {
  const LEN = { hiroba: 64 * 6 * 60 / 414, race: 48 * 4 * 60 / 168 }, PARTS = ['base', 'gtr', 'lead', 'hot'], PAD = 1, VOL = 0.62;
  let ac, vol, lp, src = null, hotG, hotT = 0, now = {}, last = 0;
  async function start(ctx, out, song) {
    try {
      ac = ctx; vol = ac.createGain(); vol.gain.value = 0; lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 18000; lp.Q.value = 0.5; lp.connect(vol).connect(out);
      const bufs = await Promise.all(PARTS.map(async p => { const r = await fetch(`audio/${song}-${p}.mp3`); if (!r.ok) throw r.status; return new Promise((ok, ng) => r.arrayBuffer().then(b => ac.decodeAudioData(b, ok, ng), ng)); }));
      const t = ac.currentTime + 0.1;
      src = bufs.map((b, i) => { const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = b; s.loop = true; s.loopStart = PAD; s.loopEnd = PAD + LEN[song]; s.connect(g).connect(lp); if (PARTS[i] === 'hot') { g.gain.value = 0; hotG = g.gain; } s.start(t, PAD); return s; });
    } catch (e) { src = null; }
  }
  const to = (k, param, v, sec) => { if (now[k] === v) return; now[k] = v; for (const p of [].concat(param)) { p.cancelScheduledValues(ac.currentTime); p.setTargetAtTime(v, ac.currentTime, sec); } };
  // quiet: 設定や結果の画面  air: 空中  hot: ブースト中など  hurry: のこり時間が少ない
  function update({ quiet, air, hot, hurry }) {
    if (!src) return; const t = performance.now(); if (t - last < 50) return; last = t;
    if (hot) hotT = t + 3000;
    to('vol', vol.gain, quiet ? VOL * 0.4 : VOL, 0.25);
    to('lp', lp.frequency, quiet ? 900 : air ? 1100 : 18000, air || quiet ? 0.12 : 0.05);
    to('hot', hotG, !quiet && (hurry || t < hotT) ? 1 : 0, 0.15);
    to('rate', src.map(s => s.playbackRate), hurry && !quiet ? 1.1 : 1, 0.2);
  }
  return { start, update, get state() { return src && { ...now }; } };
})();
