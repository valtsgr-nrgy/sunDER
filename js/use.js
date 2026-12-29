// USE: turns a few easy answers about your home into the power it uses, for each half hour of a day.
// The sizes below are our estimates of typical gear, not measurements. A meter file replaces all of this with the real thing.
const Use = (() => {
  const QUIET = .3, BUSY = .5;                    // kW: a fridge and standby, then the same with someone home
  const AC = { none: 0, room: .8, house: 2 };     // kW: one split system, or the whole house
  const HOT = 27, COLD = 13;                      // degrees outside. We expect the air con on at or above the first, and heating at or below the second
  const POOL = { kw: 1, hours: 6 };
  const WATER = { no: { kw: 0, hours: 0 }, pump: { kw: 1, hours: 4 }, tank: { kw: 3.6, hours: 2 } }; // a heat pump, or an ordinary electric tank
  const flat = S => !!S.flat || !S.who;           // one number all day. Also for anyone who set up before we asked these questions
  const inside = (S, weekday) => S.who === 'home' || (S.who === 'weekends' && (weekday === 0 || weekday === 6));
  // weekday: 0 is Sunday. temp: the forecast for each hour outside, or nothing if we don't have it, and then we leave the air con out
  function day(S, weekday, temp) {
    if (flat(S)) return Array(48).fill(S.home);
    const home = inside(S, weekday), water = WATER[S.water] || WATER.no, on = (i, from, hours) => i >= from * 2 && i < (from + hours) * 2;
    return Array.from({ length: 48 }, (_, i) => {
      const t = temp ? temp[Math.floor(i / 2)] : null, air = home && t != null && (t >= HOT || t <= COLD) ? AC[S.ac] || 0 : 0;
      return (home ? BUSY : QUIET) + air + (S.pool === 'yes' && on(i, S.poolAt, POOL.hours) ? POOL.kw : 0) + (on(i, S.waterAt, water.hours) ? water.kw : 0);
    });
  }
  const usual = S => { const week = day(S, 3), end = day(S, 6); return week.map((v, i) => (v * 5 + end[i] * 2) / 7); }; // an average day, without the air con
  return { day, usual, flat, HOT, COLD };
})();
