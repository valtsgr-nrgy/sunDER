// WEEK: seven days of plans from one forecast, plus the words for times and days. The website, phone app and widget all use this.
const Week = (() => {
  // How often a window held in our year-long test when the answers about the home were right, by how many of the three forecasts agreed. It barely changes from the same morning to three days ahead.
  const HELD = { 3: 9, 2: 6, 1: 4, 0: 4 };
  const MORE = .5; // kW. People guess what their house uses, so we also try half a kilowatt more
  const sure = p => p.of < 3 ? '' : p.agree === 3 ? 'Steady forecast' : p.agree === 2 ? 'Forecast may change' : 'Forecast unclear';
  const why = p => p.of < 3 ? '' : `${p.agree === 3 ? 'All three weather services expect enough sun for these hours' : p.agree === 2 ? 'Two of three weather services expect enough sun for these hours' : 'The three weather services don\'t agree about these hours'}. In our test, that worked out about ${HELD[p.agree]} times in 10. It's only about the weather, not your home.`; // only the weather was tested, not anyone's roof or house
  const me = (S, use) => ({ kw: S.kw * Check.share(S), home: S.home, use, battery: S.has === 'yes' ? S.size : 0, full: S.full / 100, first: S.first, rate: S.rate, min: S.min, ...(S.learn ? { use: S.learn.use, gain: S.learn.gain, cap: S.learn.cap } : {}) });
  function plans(W, S, now) { // W: the forecast from live.js. now: milliseconds
    const t = now + W.off * 1000, today = Math.floor(t / 864e5) * 864e5, half = (t - today) / 18e5, at = W.saved ? -9 : W.days.findIndex(d => d.date === today);
    return W.days.map((d, i) => {
      const M = me(S, Use.day(S, new Date(d.date).getUTCDay(), d.temp)), p = Plan.day(d.sun, M), away = S.away.includes(new Date(d.date).getUTCDay()), agree = p.best ? d.each.filter(e => Plan.holds(Plan.day(e, M).left, p.best, S.min)).length : 0;
      const swap = S.has === 'yes' && S.first === 'battery' ? Plan.day(d.sun, { ...M, first: 'car' }) : null;
      const thirsty = p.best && !away && !S.learn ? Plan.day(d.sun, { ...M, use: M.use.map(v => v + MORE) }).best : null, lost = p.best ? p.best.to - p.best.from - (thirsty ? thirsty.to - thirsty.from : 0) : 0;
      return { ...p, more: p.best && !away && !S.learn && lost >= 2 ? { win: thirsty } : null, date: d.date, now: at, away, win: away ? null : p.best, agree, of: d.each.length, held: d.each.length === 3 ? HELD[agree] : null,
        swap: swap && swap.best && swap.battery >= .97 && swap.best.sun > (p.best ? p.best.sun : 0) + 1.5 ? swap.best : null,
        past: i < at || (i === at && !!p.best && half >= p.best.to - 1), on: i === at && !!p.best && half >= p.best.from && half < p.best.to - 1 };
    });
  }
  const clock = i => { const h = Math.floor(i / 2) % 24, m = i % 2 ? ':30' : ''; return `${h % 12 || 12}${m}${h < 12 ? 'am' : 'pm'}`; };
  const weekday = d => ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][new Date(d).getUTCDay()];
  const name = (p, i) => p.now === i ? 'Today' : p.now >= 0 && p.now + 1 === i ? 'Tomorrow' : weekday(p.date);
  const n1 = x => x < 9.95 ? x.toFixed(1).replace('.0', '') : String(Math.round(x));
  const real = (W, date, half) => date + half * 18e5 - W.off * 1000; // a time on the wall at your roof, as a real moment
  return { me, plans, sure, why, MORE, clock, weekday, name, n1, real, HELD };
})();
