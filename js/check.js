// CHECK: corrects the guess about your panels, using what your inverter app says they made.
// We compare each day with the weather services' after-the-fact record of its sunshine, averaged over the same three we plan with.
// Satellite readings would be better, but they can run weeks behind. On sunny days the record was usually within 8% of them, so we only take sunny days.
const Check = (() => {
  const NEED = 3, SUNNY = 4, LOW = .4, HIGH = 1.25; // days before we trust it, the kWh on each square metre that makes a day sunny enough, and the furthest we'll move the guess. 1.25 is panels with no losses at all
  const LESS = .95, MORE = 1.15; // smaller gaps than these are left alone. The record reads about 6% low on sunny days, so a little more than we guessed usually isn't your roof
  const middle = l => { const s = [...l].sort((a, b) => a - b), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; }, keep = x => Math.max(LOW, Math.min(HIGH, x));
  const miss = (l, f) => l.reduce((a, c, i) => a + Math.abs(f(c, i) * c.said - c.made), 0) / l.length;
  // checks: [{ date, made, said }]. made: kWh from the inverter app. said: what your answers give for that day's sunshine
  function fit(checks) {
    const l = checks || [], ratio = c => c.made / c.said; if (l.length < NEED) return { days: l.length, share: 1, ok: false };
    const before = miss(l, () => 1), after = miss(l, (_, i) => keep(middle(l.filter((_, k) => k !== i).map(ratio)))), mid = middle(l.map(ratio)), ok = after < before * .97 && (mid < LESS || mid > MORE); // guess each day from the others. Only use it if that beats your own answers
    return { days: l.length, share: ok ? keep(mid) : 1, ok, before, after, far: mid > HIGH || mid < LOW };
  }
  const share = S => fit(S.checks).share;
  const url = (S, face, day) => { const on = t => new Date(t).toISOString().slice(0, 10); return Live.url(S, face).replace('api.open-meteo.com', 'historical-forecast-api.open-meteo.com').replace('forecast_days=7', `start_date=${on(day)}&end_date=${on(day + 864e5)}`).replace(',temperature_2m', ''); };
  const said = (sun, full) => sun.slice(1, 25).reduce((a, v) => a + v, 0) / 1000 * full; // kWh your answers give for a day of sunshine. full: kW after losses
  async function add(S, day, made, loss) { // day: midnight on your wall. Gives one check, or throws a plain message
    if (!(made > 0)) throw Error('Enter the kWh your app shows for that day.'); if (made > S.kw * 10) throw Error('That\'s more than your panels could make in a day. Check it\'s one day, and in kWh.');
    let W; try { W = Live.read(Live.blend(await Promise.all(Live.sides(S).map(async ([face]) => { const r = await fetch(url(S, face, day)), j = await r.json(); if (!r.ok) throw Error(j.reason || r.status); return j; })), S)); } catch (e) { throw Error('We couldn\'t get that day\'s sunshine. Check your connection and try again.'); }
    const d = W.days[0]; if (!d || d.date !== day || d.each.length < 3) throw Error('We don\'t have all the sunshine for that day yet. Try an earlier one.'); const sun = said(d.sun, 1); if (sun < SUNNY) throw Error('That day was too cloudy to tell us much. Pick a sunnier one.');
    return { date: day, made, said: +(sun * S.kw * loss).toFixed(2) };
  }
  return { fit, share, said, url, add, NEED };
})();
