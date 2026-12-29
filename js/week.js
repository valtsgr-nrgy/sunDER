// WEEK: seven days of plans from one forecast, plus the words for times and days. The website, phone app and widget all use this.
const Week = (() => {
  // How often a window held in our year-long test, by how many of the three forecasts agreed. It barely changes from the same morning to three days ahead.
  const HELD = { 3: 9, 2: 6, 1: 4, 0: 4 };
  const me = S => ({ kw: S.kw, home: S.home, battery: S.has === 'yes' ? S.size : 0, full: S.full / 100, first: S.first, rate: S.rate, min: S.min, ...(S.learn ? { use: S.learn.use, gain: S.learn.gain, cap: S.learn.cap } : {}) });
  function plans(W, S, now) { // W: the forecast from live.js. now: milliseconds
    const M = me(S), t = now + W.off * 1000, today = Math.floor(t / 864e5) * 864e5, half = (t - today) / 18e5, at = W.saved ? -9 : W.days.findIndex(d => d.date === today);
    return W.days.map((d, i) => {
      const p = Plan.day(d.sun, M), away = S.away.includes(new Date(d.date).getUTCDay()), agree = p.best ? d.each.filter(e => Plan.holds(Plan.day(e, M).left, p.best, S.min)).length : 0;
      const swap = S.has === 'yes' && S.first === 'battery' ? Plan.day(d.sun, { ...M, first: 'car' }) : null;
      return { ...p, date: d.date, now: at, away, win: away ? null : p.best, agree, of: d.each.length, held: d.each.length === 3 ? HELD[agree] : null,
        swap: swap && swap.best && swap.battery >= .97 && swap.best.sun > (p.best ? p.best.sun : 0) + 1.5 ? swap.best : null,
        past: i < at || (i === at && !!p.best && half >= p.best.to - 1), on: i === at && !!p.best && half >= p.best.from && half < p.best.to - 1 };
    });
  }
  const clock = i => { const h = Math.floor(i / 2) % 24, m = i % 2 ? ':30' : ''; return `${h % 12 || 12}${m}${h < 12 ? 'am' : 'pm'}`; };
  const weekday = d => ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][new Date(d).getUTCDay()];
  const name = (p, i) => p.now === i ? 'Today' : p.now >= 0 && p.now + 1 === i ? 'Tomorrow' : weekday(p.date);
  const n1 = x => x < 9.95 ? x.toFixed(1).replace('.0', '') : String(Math.round(x));
  const real = (W, date, half) => date + half * 18e5 - W.off * 1000; // a time on the wall at your roof, as a real moment
  return { me, plans, clock, weekday, name, n1, real, HELD };
})();
