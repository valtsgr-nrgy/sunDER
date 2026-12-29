// BACKTEST: would yesterday's forecast have picked the right hours? To run it, open https://api.open-meteo.com/v1/forecast?latitude=-37.81&longitude=144.96 in a browser, paste js/plan.js and then this file into the console, and wait about a minute.
// Forecasts made the day before (3 weather models, averaged) against satellite readings of the sunshine that arrived.
const CITIES = { Melbourne: [-37.81, 144.96, 'Australia/Melbourne'], Sydney: [-33.87, 151.21, 'Australia/Sydney'], Brisbane: [-27.47, 153.03, 'Australia/Brisbane'], Adelaide: [-34.93, 138.6, 'Australia/Adelaide'], Perth: [-31.95, 115.86, 'Australia/Perth'] };
const FROM = '2025-12-01', TO = '2026-11-30', MODELS = ['ecmwf_ifs025', 'gfs_seamless', 'icon_seamless'];
const HOMES = { 'no battery, power point': { kw: 6.6, home: .5, battery: 0, full: .2, first: 'car', rate: 2.3, min: 2.3 }, 'battery first, power point': { kw: 6.6, home: .5, battery: 13.5, full: .2, first: 'battery', rate: 2.3, min: 2.3 }, 'no battery, 7 kW charger, 3 kW spare': { kw: 6.6, home: .5, battery: 0, full: .2, first: 'car', rate: 7, min: 3 }, '10 kW roof, battery first': { kw: 10, home: .5, battery: 13.5, full: .2, first: 'battery', rate: 2.3, min: 2.3 } };
function fill(a) { // satellite readings have odd missing hours. Draw a straight line across gaps of one or two, leave longer ones
  a = a.slice(); for (let i = 0; i < a.length; i++) if (a[i] == null) { let j = i; while (j < a.length && a[j] == null) j++; if (i > 0 && j < a.length && j - i <= 2) for (let k = i; k < j; k++) a[k] = a[i - 1] + (a[j] - a[i - 1]) * (k - i + 1) / (j - i + 1); i = j; } return a;
}
async function load(name) {
  const [la, lo, tz] = CITIES[name], q = `latitude=${la}&longitude=${lo}&tilt=20&azimuth=180&start_date=${FROM}&end_date=${TO}&timezone=${tz}`, get = u => fetch(u).then(r => r.json());
  const [f, s] = await Promise.all([get(`https://previous-runs-api.open-meteo.com/v1/forecast?${q}&hourly=global_tilted_irradiance_previous_day1&models=${MODELS}`), get(`https://satellite-api.open-meteo.com/v1/archive?${q}&hourly=global_tilted_irradiance&models=satellite_radiation_seamless`)]);
  const real = fill(Object.entries(s.hourly).find(([k]) => k !== 'time')[1]), m = MODELS.map(k => f.hourly['global_tilted_irradiance_previous_day1_' + k]), days = [];
  for (let d = 0; d < real.length / 24; d++) { const cut = a => a.slice(d * 24, d * 24 + 25), r = cut(real), ms = m.map(cut); if ([r, ...ms].some(x => x.slice(6, 20).some(v => v == null))) continue; days.push({ r, ms, avg: r.map((_, h) => ms.reduce((t, x) => t + (x[h] || 0), 0) / ms.length) }); }
  return days;
}
// What if the person's answers are wrong? We plan with what they said, then check against what's true
const SLIPS = { 'answers right': {}, 'house uses 1 kW': { home: 1 }, 'house uses 1.5 kW': { home: 1.5 }, 'panels make 15% less': { kw: 6.6 * .85 }, 'both, with a 1 kW house': { kw: 6.6 * .85, home: 1 } };
function judge(days, me, real = me) {
  let sun = 0, all = 0, kept = 0, planned = 0, half = 0; const agree = { 1: [0, 0], 2: [0, 0], 3: [0, 0] };
  for (const d of days) { const w = Plan.day(d.avg, me).best, left = Plan.day(d.r, real).left; if (!w) continue; const x = Plan.score(left, w.from, w.to, me.rate), ok = Plan.holds(left, w, me.min), n = Math.max(1, d.ms.filter(m => Plan.holds(Plan.day(m, me).left, w, me.min)).length); sun += x.sun; all += x.all; half += w.to - w.from; planned++; kept += ok; agree[n][0] += ok; agree[n][1]++; }
  const len = Math.max(2, Math.round(half / days.length)); let best = [0, 1, 0]; // the best same-every-day hours, about as long as our average window, picked with hindsight
  for (let a = 14; a + len <= 38; a++) { let s = 0, t = 0; for (const d of days) { const x = Plan.score(Plan.day(d.r, real).left, a, a + len, me.rate); s += x.sun; t += x.all; } if (s > best[0]) best = [s, t, a]; }
  const p = (a, b) => Math.round(a / b * 100) + '%';
  return { days: days.length, windows: planned, held: p(kept, planned), solarShare: p(sun, all), kWhADay: +(sun / days.length).toFixed(1), fixedFrom: best[2] / 2, fixedHours: len / 2, fixedShare: p(best[0], best[1]), fixedKWhADay: +(best[0] / days.length).toFixed(1), heldWhen3Agree: agree[3].join('/'), heldWhen2Agree: agree[2].join('/') };
}
(async () => { const every = []; for (const c in CITIES) { const d = await load(c); every.push(...d); console.log(c); console.table(Object.fromEntries(Object.entries(HOMES).map(([k, m]) => [k, judge(d, m)]))); }
  for (const h of Object.keys(HOMES).slice(0, 2)) { console.log('Wrong answers, all cities: ' + h); console.table(Object.fromEntries(Object.entries(SLIPS).map(([k, x]) => [k, judge(every, HOMES[h], { ...HOMES[h], ...x })]))); } })();
