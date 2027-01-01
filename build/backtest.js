// BACKTEST: how much of a year's driving would have run on solar? Open build/backtest.html in a browser to run it.
// The timer is picked from the year before, so it never sees the year it's marked on. Skips use forecasts made the day before. Both are marked against satellite readings of the sunshine that arrived.
// Everything the car takes counts, including overnight top-ups from the grid when it gets low. An earlier version left those out, which made SunDER look better than it was.
const CITIES = { Melbourne: [-37.81, 144.96], Sydney: [-33.87, 151.21], Brisbane: [-27.47, 153.03], Adelaide: [-34.93, 138.6], Perth: [-31.95, 115.86] };
const FROM = '2025-12-01', TO = '2026-11-30', MODELS = ['ecmwf_ifs025', 'gfs_seamless', 'icon_seamless'], BEFORE = ['2024-12-01', '2025-11-30'];
const home = x => ({ kw: 6.6, home: .5, flat: true, has: 'no', size: 13.5, full: 20, first: 'battery', rate: 2.3, min: 2.3, km: 250, away: [], ...x });
const HOMES = { 'No battery': home({}), 'Battery fills first': home({ has: 'yes' }), 'No battery, 420 km a week': home({ km: 420 }), 'Battery, 420 km a week': home({ has: 'yes', km: 420 }), 'No battery, car out Mon Wed Fri': home({ away: [1, 3, 5] }), 'Battery, car out Mon Wed Fri': home({ has: 'yes', away: [1, 3, 5] }), 'No battery, 7 kW charger': home({ rate: 7.4, min: 3 }), 'Battery, 7 kW charger': home({ has: 'yes', rate: 7.4, min: 3 }), '10 kW roof, battery': home({ kw: 10, has: 'yes' }) };
const SLIPS = { 'Your answers are right': {}, 'The house uses 1 kW': { home: 1 }, 'The house uses 1.5 kW': { home: 1.5 }, 'The panels make 15% less': { kw: 6.6 * .85 }, 'The panels make 15% less and the house uses 1 kW': { kw: 6.6 * .85, home: 1 }, 'You drive 420 km, not 250': { km: 420 }, 'You drive 150 km, not 250': { km: 150 } };
function fill(a) { // satellite readings have odd missing hours. Draw a straight line across gaps of one or two, leave longer ones
  a = a.slice(); for (let i = 0; i < a.length; i++) if (a[i] == null) { let j = i; while (j < a.length && a[j] == null) j++; if (i > 0 && j < a.length && j - i <= 2) for (let k = i; k < j; k++) a[k] = a[i - 1] + (a[j] - a[i - 1]) * (k - i + 1) / (j - i + 1); i = j; } return a;
}
const mean = l => l[0].map((_, h) => l.reduce((t, x) => t + (x[h] || 0), 0) / l.length), blank = x => x.slice(6, 20).some(v => v == null), cut = (a, d) => a.slice(d * 24, d * 24 + 25);
async function load(name) {
  const [la, lo] = CITIES[name], q = (a, b) => `latitude=${la}&longitude=${lo}&tilt=20&azimuth=180&start_date=${a}&end_date=${b}&timezone=Australia/${name}`, get = u => fetch(u).then(r => r.json()).then(j => { if (j.error) throw Error(j.reason); return j; });
  const [f, s, old] = await Promise.all([get(`https://previous-runs-api.open-meteo.com/v1/forecast?${q(FROM, TO)}&hourly=${[1, 2, 3].map(n => 'global_tilted_irradiance_previous_day' + n)}&models=${MODELS}`), get(`https://satellite-api.open-meteo.com/v1/archive?${q(FROM, TO)}&hourly=global_tilted_irradiance&models=satellite_radiation_seamless`), get(`https://historical-forecast-api.open-meteo.com/v1/forecast?${q(...BEFORE)}&hourly=global_tilted_irradiance&models=${MODELS}`)]);
  const real = fill(Object.entries(s.hourly).find(([k]) => k !== 'time')[1]), t0 = Date.parse(FROM + 'T00:00Z'), days = [];
  for (let d = 0; d < real.length / 24; d++) { const r = cut(real, d), made = [0, 1, 2].map(k => MODELS.map(m => cut(f.hourly[`global_tilted_irradiance_previous_day${k + 1}_${m}`], d + k)).filter(x => x.length > 20 && !blank(x))); // tomorrow and the two days after, as forecast the evening before
    days.push(blank(r) || made[0].length < 3 ? null : { r, next: made.filter(x => x.length).map((each, k) => ({ date: t0 + (d + k) * 864e5, each, sun: mean(each) })) }); }
  return { days: days.filter(Boolean), past: Live.read(old).days };
}
const spare = (sun, S) => Plan.day(sun, Week.me(S, Array(48).fill(S.home))).left;
function drive(lefts, sets, need) { // like Timer.year, but the hours can change every day
  let car = 33, sun = 0, grid = 0; lefts.forEach((l, i) => { car -= need; const w = sets[i]; if (w) for (let k = w.from; k < w.to && car < 48; k++) { const q = Math.min(w.kw / 2, 48 - car), s = Math.min(w.kw, l[k]) / 2 * (q / (w.kw / 2)); sun += s; grid += q - s; car += q; } if (car < 18) { grid += 18 - car; car = 18; } }); return sun / (sun + grid);
}
function judge({ days, past }, S, really = {}) { // S: what the person told us. really: what's true instead
  const timer = Timer.pick(past, S), me = { ...S, timer }, true_ = { ...S, ...really }, lefts = days.map(d => spare(d.r, true_)), need = Timer.need(true_), sets = { noon: [], daily: [], timer: [], skip: [], all3: [] }, right = { sunny: { 1: [0, 0], 2: [0, 0], 3: [0, 0] }, dull: { 1: [0, 0], 2: [0, 0], 3: [0, 0] } }; let skips = 0, at = 0;
  days.forEach((d, i) => { const p = Week.plans({ off: 0, days: d.next }, me, d.next[0].date)[0], b = p.away ? null : Plan.day(d.next[0].sun, Week.me(S, Array(48).fill(S.home))).best, usual = p.away ? null : timer;
    sets.noon.push(p.away ? null : { from: 22, to: 30, kw: S.rate }); sets.daily.push(b && { from: b.from, to: b.to, kw: S.rate < 3 ? S.rate : Math.max(1.38, Math.min(S.rate, b.amps * .23)) }); sets.timer.push(usual); sets.skip.push(p.skip && p.agree >= 2 ? null : usual); sets.all3.push(p.skip && p.agree === 3 ? null : usual);
    if (p.away) return; at++; skips += !!(p.skip && p.agree >= 2); const x = right[p.dull ? 'dull' : 'sunny'][Math.max(1, p.agree)], got = Timer.worth(lefts[i], timer); x[1]++; x[0] += p.dull ? got < 0 : got >= 0; });
  return { timer, share: Object.fromEntries(Object.entries(sets).map(([k, v]) => [k, drive(lefts, v, need)])), skips: 7 * skips / at, right, days: days.length };
}
const pct = x => Math.round(x * 100) + '%', avg = l => l.reduce((a, b) => a + b, 0) / l.length, COLS = { noon: '11am to 3pm', daily: 'New hours every day', timer: 'SunDER timer', skip: 'Timer and skips', all3: 'Skips only if all three agree' };
async function main(say) {
  const data = {}; for (const c in CITIES) { say('Downloading ' + c); data[c] = await load(c); }
  const line = (name, l) => say(`| ${name} | ${Object.keys(COLS).map(k => pct(avg(l.map(x => x.share[k])))).join(' | ')} |`), total = { sunny: { 1: [0, 0], 2: [0, 0], 3: [0, 0] }, dull: { 1: [0, 0], 2: [0, 0], 3: [0, 0] } };
  say(`\nShare of driving on solar, all five cities\n| Home | ${Object.values(COLS).join(' | ')} |`); const kept = {};
  for (const h in HOMES) { const l = kept[h] = Object.values(data).map(d => judge(d, HOMES[h])); line(`${h} (${avg(l.map(x => x.skips)).toFixed(1)} skips a week)`, l); for (const x of l) for (const a in total) for (const n in total[a]) for (const k of [0, 1]) total[a][n][k] += x.right[a][n][k]; }
  for (const h of Object.keys(HOMES).slice(0, 2)) { say(`\n${h}, by city`); Object.keys(CITIES).forEach((c, i) => line(`${c}, ${Week.clock(kept[h][i].timer.from)} to ${Week.clock(kept[h][i].timer.to)}, ${kept[h][i].days} days, we said ${pct(kept[h][i].timer.share)}`, [kept[h][i]])); say(`\n${h}, with wrong answers`); for (const s in SLIPS) line(s, Object.values(data).map(d => judge(d, HOMES[h], SLIPS[s]))); }
  say('\nRight, by how many services agreed'); for (const a in total) for (const n in total[a]) say(`${a}, ${n} agree: ${total[a][n].join(' of ')}, ${pct(total[a][n][0] / total[a][n][1])}`); say('Done');
}
if (typeof document !== 'undefined') main(t => { document.getElementById('out').textContent += t + '\n'; }).catch(e => { document.getElementById('out').textContent += 'Something went wrong: ' + e.message; });
