// WEEK: seven days of plans from one forecast, plus the words for times and days. The website, phone app and widget all use this.
const Week = (() => {
  // How often it was right in our year-long test, in 10 tries, by how many of the three forecasts agreed. Right means more solar than grid on a day we said to charge, and the opposite on a dull one.
  const HELD = { sunny: { 3: 9, 2: 7, 1: 5 }, dull: { 3: 9, 2: 7, 1: 6 } };
  const sure = p => p.of < 3 ? '' : p.agree === 3 ? 'Steady forecast' : p.agree === 2 ? 'Forecast may change' : 'Forecast unclear';
  const why = p => p.of < 3 ? '' : `${p.agree === 3 ? 'All three weather services expect' : p.agree === 2 ? 'Two of three weather services expect' : 'The weather services don\'t agree, but on average they expect'} ${p.dull ? 'more grid than solar' : 'more solar than grid'} in these hours. In our test, that was right about ${HELD[p.dull ? 'dull' : 'sunny'][Math.max(1, p.agree)]} times in 10. It's only about the weather, not your home.`; // only the weather was tested, not anyone's roof or house
  const me = (S, use) => ({ kw: S.kw * Check.share(S), home: S.home, use, battery: S.has === 'yes' ? S.size : 0, full: S.full / 100, first: S.first, rate: S.rate, min: S.min, ...(S.learn ? { use: S.learn.use, gain: S.learn.gain, cap: S.learn.cap } : {}) });
  function plans(W, S, now) { // W: the forecast from live.js. now: milliseconds. Each day is either a charging day (win) or one to skip
    const T = S.timer, t = now + W.off * 1000, today = Math.floor(t / 864e5) * 864e5, half = (t - today) / 18e5, at = W.saved ? -9 : W.days.findIndex(d => d.date === today);
    const l = W.days.map((d, i) => {
      const day = new Date(d.date).getUTCDay(), M = me(S, Use.day(S, day, d.temp)), p = Plan.day(d.sun, M), away = S.away.includes(day), base = { made: p.made, left: p.left, total: p.total, date: d.date, now: at, away, of: d.each.length };
      if (!T || away) return { ...base, win: null, worth: null, agree: 0, past: i < at || (i === at && !!T && half >= T.to - 1) };
      const worth = Timer.worth(p.left, T), dull = worth < Timer.DULL;
      return { ...base, win: Plan.score(p.left, T.from, T.to, T.kw), worth, dull, agree: d.each.filter(e => Timer.worth(Plan.day(e, M).left, T) < Timer.DULL === dull).length, past: i < at || (i === at && half >= T.to - 1), on: i === at && half >= T.from && half < T.to - 1 };
    });
    return l.map((p, i) => { const later = l.slice(i + 1).map(x => x.worth), skip = Timer.skip(p.worth, later); return skip ? { ...p, skip, on: false, lost: p.win, win: null, better: i + 1 + later.findIndex(w => w !== null && w > Timer.BRIGHT) } : p; });
  }
  const next = l => { const first = Math.max(0, l[0].now), i = l.findIndex(p => !p.past && !p.away); return { first, i: i < 0 ? first : i }; }; // the day to show first
  const clock = i => { const h = Math.floor(i / 2) % 24, m = i % 2 ? ':30' : ''; return `${h % 12 || 12}${m}${h < 12 ? 'am' : 'pm'}`; };
  const weekday = d => ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][new Date(d).getUTCDay()];
  const name = (p, i) => p.now === i ? 'Today' : p.now >= 0 && p.now + 1 === i ? 'Tomorrow' : weekday(p.date);
  const n1 = x => x < 9.95 ? x.toFixed(1).replace('.0', '') : String(Math.round(x));
  const real = (W, date, half) => date + half * 18e5 - W.off * 1000; // a time on the wall at your roof, as a real moment
  return { me, plans, next, sure, why, clock, weekday, name, n1, real, HELD };
})();
