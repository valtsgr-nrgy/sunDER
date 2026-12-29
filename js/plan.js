// PLAN: turns a sunshine forecast into "plug the car in from 10:30 to 2:30".
// Think of your roof as a tap. The house drinks first, then the home battery or the car.
// We go through the day in half hours, see how much is left over, and look for the longest stretch with enough.
const Plan = (() => {
  const LOSS = .8;      // panels rarely give their full rating. Heat, dirt and wiring take about a fifth (our estimate)
  const VOLTS = 230;    // so 10 amps is about 2.3 kW on ordinary single-phase power
  const KM = 6;         // rough distance from 1 kWh, for a typical EV
  function halves(sun) { // 24 hourly readings (each is the average of the hour before) into 48 smoother half hours
    const at = h => sun[Math.max(0, Math.min(sun.length - 1, h))] || 0, out = [];
    for (let h = 0; h < 24; h++) out.push(.75 * at(h + 1) + .25 * at(h), .75 * at(h + 1) + .25 * at(h + 2));
    return out;
  }
  // If you've added a meter file, me.use, me.gain and me.cap replace the guesses with what learn.js found, for each half hour of the day.
  // me: { kw, home (kW the house uses in the day), battery (kWh, 0 for none), full (share already in it), first: 'car' or 'battery', rate (kW), min (kW spare) }
  function day(sun, me) {
    const made = halves(sun).map((g, i) => me.gain ? Math.min(me.cap, me.gain[i] * g / 1000) : me.kw * g / 1000 * LOSS), spare = made.map((m, i) => Math.max(0, m - (me.use ? me.use[i] : me.home))), power = Math.min(5, me.battery / 2);
    const fill = (i, left, b) => { const put = Math.min(left, power, (me.battery - b) / .95 * 2); return [left - put, b + put * .95 / 2]; };
    let b = me.battery * me.full; const left = spare.map((s, i) => { if (!me.battery || me.first === 'car') return s; const [l, n] = fill(i, s, b); b = n; return l; });
    let best = null, from = -1;
    for (let i = 0; i <= 48; i++) { const ok = i < 48 && left[i] >= me.min - 1e-9; if (ok && from < 0) from = i; if (!ok && from >= 0) { const w = score(left, from, i, me.rate); if (i - from >= 2 && (!best || w.sun > best.sun)) best = w; from = -1; } }
    if (me.battery && me.first === 'car') { b = me.battery * me.full; spare.forEach((s, i) => { const car = best && i >= best.from && i < best.to ? Math.min(me.rate, s) : 0; b = fill(i, s - car, b)[1]; }); }
    return { made, left, best, battery: me.battery ? b / me.battery : null, total: made.reduce((a, x) => a + x / 2, 0) };
  }
  function score(left, from, to, rate) { // what charging in this stretch would do
    let sun = 0, low = Infinity; for (let i = from; i < to; i++) { sun += Math.min(rate, left[i]) / 2; low = Math.min(low, left[i]); }
    const all = rate * (to - from) / 2; return { from, to, sun, all, share: sun / all, low, amps: Math.max(0, Math.floor(low * 1000 / VOLTS)), km: sun * KM };
  }
  const holds = (left, w, min) => { let n = 0; for (let i = w.from; i < w.to; i++) if (left[i] >= min * .9) n++; return n / (w.to - w.from) >= .75; }; // true if the window mostly keeps its promise
  return { day, score, holds, halves, LOSS, VOLTS, KM };
})();
