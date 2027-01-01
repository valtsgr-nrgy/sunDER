// TIMER: finds the one charging timer that suits your home, and the days it's worth skipping.
// We take last year's sunshine on your roof and pretend to drive and charge through it with every possible timer. The one that runs most of your driving on solar wins.
// In our test this did as well as new hours every day, or better, and you only set it once. build/backtest.js has the test.
const Timer = (() => {
  const FULL = 48, LEAST = 18, START = 33; // kWh in the car. We picture a 60 kWh battery, charged to 80% and never let below 30%
  const EXTRA = 1.15;     // plan for a bit more driving than you said. Guessing low costs a lot more solar than guessing high
  const DULL = -1, BRIGHT = 1; // kWh: solar minus grid in your timer's hours. Skip a day below the first if one above the second is close behind
  const AHEAD = 2;        // how many days ahead we'll wait for that better day
  const FIRST = 12, LAST = 40, SHORT = 4; // timers run between 6am and 8pm, for two hours or more
  const AMPS = [6, 8, 10, 13, 16, 20, 24];
  const speeds = rate => rate < 3 ? [rate] : [...AMPS.map(a => a * (rate >= 11 ? .69 : .23)).filter(k => k < rate * .97), rate]; // the kW a charger can be turned down to
  function year(lefts, out, need, t) { // lefts: spare kW for each half hour of each day. out: true on days the car's away. Gives the kWh from solar and from the grid
    let car = START, sun = 0, grid = 0; const step = t.kw / 2;
    for (let d = 0; d < lefts.length; d++) {
      car -= need; const left = lefts[d];
      if (!out[d]) for (let i = t.from; i < t.to && car < FULL; i++) { const take = Math.min(step, FULL - car), s = Math.min(t.kw, left[i]) / 2 * (take / step); sun += s; grid += take - s; car += take; }
      if (car < LEAST) { grid += LEAST - car; car = LEAST; } // topped up overnight from the grid
    }
    return { sun, grid, share: sun + grid ? sun / (sun + grid) : 0 };
  }
  const day = d => new Date(d.date).getUTCDay(), spare = (d, S) => Plan.day(d.sun, Week.me(S, Use.day(S, day(d), d.temp))).left;
  const need = S => (S.km || 250) / 7 / Plan.KM;
  function pick(days, S) { // days: from live.js, the more the better
    const lefts = days.map(d => spare(d, S)), out = days.map(d => S.away.includes(day(d))), n = need(S) * EXTRA; let best = null, top = -1;
    for (const kw of speeds(S.rate)) for (let from = FIRST; from <= LAST - SHORT; from++) for (let to = from + SHORT; to <= LAST; to++) { const t = { from, to, kw }, { share } = year(lefts, out, n, t); if (share > top + 1e-9) { top = share; best = t; } }
    return { ...best, share: year(lefts, out, need(S), best).share, days: days.length };
  }
  const worth = (left, t) => { const w = Plan.score(left, t.from, t.to, t.kw); return 2 * w.sun - w.all; }; // solar minus grid
  // today and later: what each day is worth, from worth(). null for a day the car is out
  const skip = (today, later) => today !== null && today < DULL && later.slice(0, AHEAD).some(w => w !== null && w > BRIGHT);
  // ---------- Last year's sunshine ----------
  const DAY = 864e5, on = t => new Date(t).toISOString().slice(0, 10);
  const url = (S, face, now) => Live.url(S, face).replace('api.open-meteo.com', 'historical-forecast-api.open-meteo.com').replace('forecast_days=7', `start_date=${on(now - 368 * DAY)}&end_date=${on(now - 4 * DAY)}`);
  async function past(S, now = Date.now()) {
    const W = Live.read(Live.blend(await Promise.all(Live.sides(S).map(async ([face]) => { const r = await fetch(url(S, face, now)), j = await r.json(); if (!r.ok) throw Error(j.reason || r.status); return j; })), S)); if (W.days.length < 300) throw Error('Not enough of last year'); return W.days;
  }
  // The answers a timer depends on. If these change, it needs working out again
  const key = S => { const t = JSON.stringify(['la', 'lo', 'kw', 'tilt', 'face', 'two', 'face2', 'part2', 'home', 'flat', 'who', 'ac', 'pool', 'poolAt', 'water', 'waterAt', 'has', 'size', 'full', 'first', 'rate', 'away', 'km', 'learn'].map(k => S[k])) + Check.share(S); let h = 7; for (let i = 0; i < t.length; i++) h = h * 31 + t.charCodeAt(i) | 0; return String(h); };
  const same = (a, b) => !!a && !!b && a.from === b.from && a.to === b.to && a.kw === b.kw;
  const win = (t, rate) => ({ from: t.from, to: t.to, low: t.kw, share: t.kw / rate }); // for working out what speed to set
  return { win, DULL, BRIGHT, pick, year, worth, skip, speeds, past, url, key, same, need };
})();
