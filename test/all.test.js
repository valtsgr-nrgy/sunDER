// Quick checks. Run from the project folder: node --test
const test = require('node:test'), ok = require('node:assert'), fs = require('fs'), vm = require('vm'), path = require('path');
process.chdir(path.join(__dirname, '..'));
const T = vm.createContext({ console, Intl }), read = f => fs.readFileSync(f, 'utf8');
vm.runInContext(['js/example.js', 'js/postcodes.js', 'js/plan.js', 'js/use.js', 'js/check.js', 'js/week.js', 'js/timer.js', 'js/live.js', 'js/learn.js', 'js/calendar.js', 'js/cars.js', 'phone/notify.js'].map(read).join('\n') + '\nthis.all = { EXAMPLE, POSTCODES, Plan, Week, Live, Calendar, Notify, CARS, CarSpeed, Learn, Use, Check, Timer, handOver, shortcutLink };', T);
const { EXAMPLE, POSTCODES, Plan, Week, Live, Calendar, Notify, CARS, CarSpeed, Learn, Use, Check, Timer, handOver, shortcutLink } = T.all;

const HOUR = 36e5, DAY = 24 * HOUR, MELB = 11 * HOUR, D0 = Date.UTC(2026, 11, 28);
const at = (day, hour) => D0 + day * DAY + hour * HOUR - MELB; // a time on the wall in Melbourne
const home = { kw: 6.6, home: .5, battery: 0, full: .2, first: 'car', rate: 2.3, min: 2.3 };
const S = { kw: 6.6, home: .5, has: 'no', size: 13.5, full: 20, first: 'battery', rate: 2.3, min: 2.3, km: 250, away: [], timer: { from: 23, to: 30, kw: 2.3 }, alerts: true, level: 3, hour: 19, nudge: false };
const sunny = EXAMPLE.m.map(l => l.slice(0, 24)), dull = sunny.map(l => l.map(v => v * .25));
const week = (from, days) => ({ off: 39600, days: days.map((k, i) => { // s: all three say sun, d: all say dull, 2: one disagrees
  const each = k === 's' ? sunny : k === 'd' ? dull : [sunny[0], sunny[1], dull[2]];
  return { date: D0 + (from + i) * DAY, each, sun: each[0].map((_, h) => (each[0][h] + each[1][h] + each[2][h]) / 3) };
}) });

test('no sun means no window', () => ok.equal(Plan.day(Array(24).fill(0), home).best, null));

test('every half hour in a window has enough spare sun', () => {
  const p = Plan.day(sunny[0], home); ok.ok(p.best);
  for (let i = p.best.from; i < p.best.to; i++) ok.ok(p.left[i] >= home.min - 1e-6);
});

test('a home battery that fills first makes the window start later', () => {
  const none = Plan.day(sunny[0], home).best, batt = Plan.day(sunny[0], { ...home, battery: 13.5, first: 'battery' }).best;
  ok.ok(batt.from > none.from); ok.ok(batt.sun < none.sun);
});

test('the panels never make more than their size', () => ok.ok(Math.max(...Plan.day(sunny[0], home).made) <= home.kw));

test('it says it is less sure when the forecasts disagree', () => {
  const [a, b] = Week.plans(week(0, ['s', '2']), S, at(0, 5)); ok.equal(a.agree, 3); ok.ok(b.agree < 3);
});

test('how sure it is only ever describes the weather', () => { for (const dull of [false, true]) for (const agree of [0, 1, 2, 3]) { ok.match(Week.sure({ of: 3, agree }), /forecast/i); ok.match(Week.why({ of: 3, agree, dull }), /only about the weather/); ok.ok(!/undefined/.test(Week.why({ of: 3, agree, dull }))); } ok.match(Week.why({ of: 3, agree: 3 }), /9 times in 10/); ok.equal(Week.sure({ of: 2, agree: 2 }), ''); });

test('the hours never move, and a dull day is only skipped if a sunny one is close', () => {
  const l = Week.plans(week(0, ['s', 'd', 's', 's', 'd', 'd', 'd']), S, at(0, 5)); ok.equal(l.map(p => p.skip ? 'skip' : p.dull ? 'dull' : 'go').join(), 'go,skip,go,go,dull,dull,dull'); ok.equal(l[1].better, 2); ok.equal(l[1].win, null);
  for (const p of l) if (p.win) ok.equal(p.win.from + '-' + p.win.to, '23-30'); // two dull days can wait for a sunny third, but no longer
  ok.equal(Week.plans(week(0, ['d', 'd', 's']), S, at(0, 5)).map(p => !!p.skip).join(), 'true,true,false'); ok.equal(Week.plans(week(0, ['d', 'd', 'd', 's']), S, at(0, 5))[0].skip, undefined);
  ok.equal(Week.plans(week(0, ['d', 's']), { ...S, away: [2] }, at(0, 5))[0].skip, undefined); // the sunny day is no use if the car's out
});

test('the day on show is today until the timer ends, then tomorrow', () => { const W = week(0, ['s', 's', 's']), show = h => Week.next(Week.plans(W, S, at(0, h))).i; ok.equal(show(5), 0); ok.equal(show(13), 0); ok.equal(show(16), 1); ok.equal(Week.next(Week.plans(W, { ...S, away: [1] }, at(0, 5))).i, 1); });

const made = (...r) => r.map((x, i) => ({ date: D0 - i * DAY, said: 30 + i, made: (30 + i) * x }));
const year = week(0, Array.from({ length: 120 }, (_, i) => 'sssd2'[i * 7 % 5])).days;
test('it finds a timer inside the sunny hours, later with a battery and longer for more driving', () => {
  const a = Timer.pick(year, S), b = Timer.pick(year, { ...S, has: 'yes' }), c = Timer.pick(year, { ...S, km: 500 }); ok.ok(a.from >= 14 && a.to <= 38); ok.ok(b.from > a.from); ok.ok(c.to - c.from > a.to - a.from); ok.ok(b.share < a.share); ok.ok(a.share <= 1);
});

test('nothing beats the timer it picks', () => { const t = Timer.pick(year, S), l = year.map(d => Plan.day(d.sun, Week.me(S, Use.day(S, 1))).left), run = x => Timer.year(l, l.map(() => false), Timer.need(S) * 1.15, x).share; for (let from = 12; from < 34; from += 2) for (let to = from + 4; to <= 40; to += 2) ok.ok(run({ from, to, kw: 2.3 }) <= run(t) + 1e-9); });

test('a fast charger is slowed down to suit the sun, and never past what it can do', () => { const t = Timer.pick(year, { ...S, rate: 7.4 }); ok.ok(t.kw < 5); ok.ok(Timer.speeds(7.4).every(k => k >= 1.38 && k <= 7.4)); ok.equal(Timer.speeds(2.3).join(), '2.3'); });

test('the year adds up: every kWh driven comes from solar or the grid', () => { const l = Array.from({ length: 200 }, () => Array(48).fill(1)), y = Timer.year(l, l.map(() => false), 6, { from: 20, to: 30, kw: 2 }); ok.ok(Math.abs(y.sun + y.grid - 1200) <= 30); const none = Timer.year(l, l.map(() => true), 6, { from: 20, to: 30, kw: 2 }); ok.equal(none.sun, 0); });

test('the timer is only worked out again when an answer it uses changes', () => { const k = Timer.key(S); for (const x of [{ level: 2 }, { hour: 18 }, { car: 'kia' }, { nudge: true }]) ok.equal(Timer.key({ ...S, ...x }), k); for (const x of [{ kw: 7 }, { km: 300 }, { has: 'yes' }, { away: [1] }, { checks: made(.7, .7, .7) }]) ok.ok(Timer.key({ ...S, ...x }) !== k); });

test('last year is asked for with a rough location and a whole year', () => { const u = Timer.url({ la: -37.76629, lo: 144.96011, tilt: 20 }, 180, D0); ok.match(u, /^https:\/\/historical-forecast-api\.open-meteo\.com/); ok.match(u, /latitude=-37\.77&longitude=144\.96&/); ok.match(u, /start_date=2025-12-25&end_date=2026-12-24/); });

const lived = { ...S, flat: false, who: 'home', ac: 'none', pool: 'no', poolAt: 9, water: 'no', waterAt: 10 }, sum = l => l.reduce((a, x) => a + x, 0) / 2, warm = t => Array(24).fill(t);
test('one number for the house still works, for people who set up before the new questions', () => {
  ok.ok(Use.day(S, 1).every(v => v === S.home)); ok.ok(Use.day({ ...lived, flat: true, home: 1.2 }, 1).every(v => v === 1.2));
  const a = Plan.day(sunny[0], home), b = Plan.day(sunny[0], { ...home, use: Array(48).fill(home.home) }); ok.equal(JSON.stringify(a), JSON.stringify(b));
});

test('the house uses more on hot and cold days, but only with someone home', () => {
  const S1 = { ...lived, ac: 'room' }, mild = sum(Use.day(S1, 1, warm(20))); ok.ok(sum(Use.day(S1, 1, warm(33))) > mild + 5); ok.ok(sum(Use.day(S1, 1, warm(8))) > mild + 5);
  ok.equal(sum(Use.day({ ...S1, who: 'out' }, 6, warm(33))), sum(Use.day({ ...S1, who: 'out' }, 6, warm(20))));
  const w = { ...S1, who: 'weekends' }; ok.ok(sum(Use.day(w, 6, warm(33))) > sum(Use.day(w, 1, warm(33)))); ok.equal(sum(Use.day(S1, 1)), mild); // no temperature, no air con
});

test('the pool pump and hot water run at the hours given', () => {
  const p = Use.day({ ...lived, pool: 'yes', poolAt: 12, water: 'tank', waterAt: 9 }, 1); ok.equal(p[17], .5); ok.ok(p[18] > 4); ok.equal(p[23], .5); ok.ok(p[24] > 1.4); ok.equal(p[36], .5);
});

test('a hot day leaves the car less sun than a mild one', () => {
  const run = t => { const W = week(0, ['s']); W.days[0].temp = warm(t); return Week.plans(W, { ...lived, ac: 'house' }, at(0, 5))[0]; }, mild = run(20), hot = run(35); ok.ok(sum(hot.left) < sum(mild.left) - 5);
});

const split = { la: -37.8, lo: 145, tilt: 20, face: -90, two: 'yes', face2: 90, part2: 25 };
test('a roof facing two ways asks for both sides and adds them by share', () => {
  const u = Live.urls(split); ok.equal(u.length, 2); ok.match(u[0], /azimuth=-90&/); ok.match(u[1], /azimuth=90&/); ok.equal(Live.urls({ ...split, two: 'no' }).length, 1); ok.equal(Live.urls({ ...split, face2: -90 }).length, 1); ok.equal(Live.urls({ ...split, two: undefined }).length, 1); // answers saved before we asked
  const side = (g, t) => ({ utc_offset_seconds: 0, hourly: { time: ['2026-12-28T00:00'], global_tilted_irradiance_x: [g, null, 0], temperature_2m_x: [t, t, t] } }), b = Live.blend([side(800, 20), side(400, 20)], split).hourly;
  ok.equal(b.global_tilted_irradiance_x[0], 700); ok.equal(b.global_tilted_irradiance_x[1], null); ok.equal(b.temperature_2m_x[0], 20);
  const other = side(1, 1); other.hourly.time = ['2026-12-29T00:00']; ok.throws(() => Live.blend([side(1, 1), other], split), /different days/);
});

test('it reads the temperature with the forecast, and copes without it', () => {
  const n = 48, time = ['2026-12-28T00:00'], g = Array(n).fill(100), hourly = { time }; for (const [i, m] of ['ecmwf_ifs025', 'gfs_seamless', 'icon_seamless'].entries()) { hourly['global_tilted_irradiance_' + m] = g; hourly['temperature_2m_' + m] = i ? Array(n).fill(20 + i * 5) : Array(n).fill(null); }
  ok.equal(Live.read({ hourly, utc_offset_seconds: 39600 }).days[0].temp[12], 27.5); ok.ok(Week.plans(Live.example(), { ...lived, ac: 'house' }, at(0, 5)).length);
});

test('three inverter days that agree correct the panels, and fewer change nothing', () => {
  ok.equal(Check.share({}), 1); ok.equal(Check.share({ checks: made(.7, .7) }), 1); ok.ok(Math.abs(Check.share({ checks: made(.7, .72, .68) }) - .7) < .001);
  const a = Week.plans(week(0, ['s']), S, at(0, 5))[0], b = Week.plans(week(0, ['s']), { ...S, checks: made(.7, .7, .7) }, at(0, 5))[0]; ok.ok(Math.abs(b.total / a.total - .7) < .001); ok.ok(b.worth <= a.worth);
});

test('inverter days that disagree, or already fit, leave the times alone', () => { ok.equal(Check.share({ checks: made(.5, 1, 1.4) }), 1); ok.equal(Check.share({ checks: made(1.01, .99, 1) }), 1); ok.equal(Check.share({ checks: made(1.08, 1.09, 1.1) }), 1); ok.equal(Check.share({ checks: made(2, 2, 2) }), 1.25); ok.ok(Check.fit(made(2, 2, 2)).far); });

test('it adds up the right 24 hours for a day, and asks the record for just that day', () => {
  ok.ok(Math.abs(Check.said([9000, ...Array(24).fill(250), 9000], 5) - 30) < 1e-9);
  const u = Check.url({ la: -37.76629, lo: 144.96011, tilt: 20 }, 90, D0); ok.match(u, /^https:\/\/historical-forecast-api\.open-meteo\.com/); ok.match(u, /latitude=-37\.77&longitude=144\.96&/); ok.match(u, /azimuth=90&/); ok.match(u, /start_date=2026-12-28&end_date=2026-12-29/); ok.ok(!/forecast_days|temperature/.test(u));
});

test('days the car is out have no hours', () => ok.equal(Week.plans(week(0, ['s']), { ...S, away: [1] }, at(0, 5))[0].win, null));

test('it tells you the evening before a day to skip, and says nothing on sunny ones', () => {
  const { out } = Notify.decide(week(0, ['s', 'd', 's']), S, at(0, 12), {}, true); ok.equal(out.length, 1); ok.equal(out[0].at, at(0, 19)); ok.match(out[0].title, /unplugged tomorrow/); ok.match(out[0].body, /Wednesday looks better/); ok.match(out[0].body, /plug in anyway/);
  ok.equal(Notify.decide(week(0, ['s', 's', 's']), S, at(0, 12)).out.length, 0); ok.equal(Notify.decide(week(0, ['s', 'd', 'd', 'd']), S, at(0, 12)).out.length, 0);
});

test('it stays quiet with notifications off, or before there is a timer', () => { const W = week(0, ['s', 'd', 's']); ok.equal(Notify.decide(W, { ...S, alerts: false }, at(0, 12)).out.length, 0); ok.equal(Notify.decide(W, { ...S, timer: null }, at(0, 12)).out.length, 0); });

test('it asks for as many agreeing forecasts as the person chose', () => { const W = week(0, ['s', 'd', 's']); W.days[1].each = [sunny[0], dull[1], dull[2]]; ok.equal(Notify.decide(W, S, at(0, 12)).out.length, 0); ok.equal(Notify.decide(W, { ...S, level: 2 }, at(0, 12)).out.length, 1); });

test('it takes back a skip if the day turns sunny, once', () => {
  const a = Notify.decide(week(0, ['s', 'd', 's']), S, at(0, 12)), W = week(1, ['s', 's', 's']), b = Notify.decide(W, S, at(1, 8), a.mem); ok.equal(b.out.length, 1); ok.match(b.out[0].title, /after all/); ok.equal(Notify.decide(W, S, at(1, 9), b.mem).out.length, 0); ok.equal(Notify.decide(W, S, at(1, 8), a.mem, true).out.length, 0);
});

test('start reminders only come on days worth plugging in', () => { const { out } = Notify.decide(week(0, ['s', 'd', 's']), { ...S, nudge: true }, at(0, 5)), l = out.filter(n => /start/.test(n.id)); ok.equal(l.length, 2); ok.equal(l[0].at, at(0, 11.25)); });

test('a year of random checks: never at night, and never twice for one day', () => {
  let seed = 5, mem = {}, queue = [], sent = 0; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, seen = new Set();
  const sky = Array.from({ length: 400 }, () => rnd() < .6 ? 's' : rnd() < .5 ? '2' : 'd');
  for (let t = at(0, 0); t < at(370, 0); t += (.3 + rnd() * 9) * HOUR) {
    for (const n of queue.filter(n => n.at <= t)) { const h = new Date(n.at + MELB).getUTCHours(); ok.ok(h >= 6 && h <= 21, 'sent at night'); ok.ok(!seen.has(n.id), 'sent twice'); seen.add(n.id); sent++; }
    const d = Math.floor((t + MELB - D0) / DAY), r = Notify.decide(week(d, sky.slice(d, d + 7).map(s => rnd() < .1 ? 'd' : s)), S, t, mem); queue = r.out; mem = r.mem;
  }
  ok.ok(sent > 20);
});

test('the calendar file is valid and one event per window', () => {
  const l = Week.plans(week(0, ['s', 'd', 's']), S, at(0, 5)).filter(p => p.win), t = Calendar.text(l, false, at(0, 5));
  ok.equal(t.match(/BEGIN:VEVENT/g).length, l.length); ok.match(t, /DTSTART:20261228T\d{6}\r\n/); ok.match(t, /change\\, so/);
});

test('only a rough location leaves the phone', () => ok.match(Live.url({ la: -37.76629, lo: 144.96011, tilt: 20, face: 180 }), /latitude=-37\.77&longitude=144\.96&/));

test('it never suggests more amps than the spare sun can run', () => {
  for (const car of CARS) for (const rate of [2.3, 7.4, 11]) for (let low = 1.4; low < 12; low += .1) {
    const share = Math.min(1, low / rate), { say } = CarSpeed(car, { low, share }, rate), amps = +(/^(\d+) amps$/.exec(say) || [])[1];
    if (amps > 6) ok.ok(amps * (rate >= 11 ? .69 : .23) <= low + .05, `${car.name} ${rate} ${low.toFixed(1)} ${say}`);
  }
});

test('a person\'s own Shortcut gets the day, the times and the speed', () => {
  const t = handOver({ date: D0, win: { from: 19, to: 34 } }, '10 amps'), u = shortcutLink(t); ok.equal(t, '{"date":"2026-12-28","start":"09:30","stop":"17:00","speed":"10 amps","amps":10}');
  ok.match(u, /^shortcuts:\/\/run-shortcut\?name=SunDER&input=text&text=%7B/); ok.equal(decodeURIComponent(u.split('text=')[2] || u.split('&text=')[1]), t); ok.ok(!/"amps"/.test(handOver({ date: D0, win: { from: 19, to: 34 } }, 'Full speed')));
});

test('every car has steps, and says where they came from', () => { for (const c of CARS) { ok.ok(c.time.length && c.speed.length); if (c.id !== 'other') ok.ok(c.source && /^https:/.test(c.url)); } });

test('postcodes sit inside Australia', () => {
  ok.ok(Object.keys(POSTCODES).length > 3000); ok.equal(POSTCODES['3056'].name, 'Brunswick');
  for (const p of Object.values(POSTCODES)) ok.ok(p.la < -9 && p.la > -44 && p.lo > 112 && p.lo < 154);
});

test('the iPhone file is up to date', () => { const { all, OUT } = require('../build/make_phone.js'); ok.ok(read(OUT) === all, 'Run: node build/make_phone.js'); });

test('it never runs code inside the screens while they open, which left them black on an iPhone', () => ok.ok(!/view\.evaluateJavaScript/.test(read('phone/scriptable.js'))));

// A made-up home with a known answer: a 10 kW roof that loses a fifth, a 5 kW inverter, and a house using 0.6 kW all day
function pretend(sells, days = 60) {
  const t0 = Date.UTC(2026, 6, 1), at = (d, h) => t0 + d * DAY + h * 18e5 - 10 * HOUR, sun = new Map(); let seed = 9; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, sky = Array.from({ length: days + 2 }, () => .2 + .8 * rnd());
  for (let h = -24; h < days * 24 + 24; h++) sun.set(t0 + h * HOUR - 10 * HOUR, Math.max(0, Math.sin(((h + 24) % 24 - 6.5) / 12 * Math.PI)) * ((h + 24) % 24 > 18 ? 0 : 1) * sky[Math.floor((h + 24) / 24)]);
  const rows = { E1: [], B1: [] }; for (let d = 0; d < days; d++) { const net = Array.from({ length: 48 }, (_, h) => { const g = Learn.shine([{ at: at(d, h) }], sun)[0].g; return (.6 - Math.min(5, 8 * g)) / 2; }), day = new Date(t0 + d * DAY).toISOString().slice(0, 10).replace(/-/g, ''); rows.E1.push(`300,${day},${net.map(v => Math.max(0, v).toFixed(3)).join()},A`); rows.B1.push(`300,${day},${net.map(v => Math.max(0, -v).toFixed(3)).join()},A`); }
  return { sun, text: ['100,NEM12,1,a,b', ...Object.keys(rows).filter(r => sells || r === 'E1').flatMap(r => [`200,N,E1B1,${r},${r},,S,KWH,30,`, ...rows[r]]), '900'].join('\n') };
}
test('it finds the inverter limit, the panels and the house from a meter file', () => {
  const { sun, text } = pretend(true), f = Learn.read(text), r = Learn.fit(Learn.shine(Learn.moments(f, 'QLD'), sun), { kw: 10, home: .5 }, f.sells, Plan.LOSS);
  ok.ok(Math.abs(r.cap - 5) < .3, 'limit ' + r.cap); ok.ok(Math.abs(r.gain[24] - 8) < .6, 'panels ' + r.gain[24]); ok.ok(Math.abs(r.use[24] - .6) < .15, 'house ' + r.use[24]); ok.ok(r.after < r.before);
  const p = Plan.day(Array(24).fill(1000), { ...home, ...r }); ok.ok(Math.max(...p.made) <= r.cap);
});

test('a file with no solar exports only changes what the house uses', () => { const f = Learn.read(pretend(false).text), r = Learn.fit(Learn.moments(f, 'QLD'), {}, f.sells, Plan.LOSS); ok.equal(r.sells, false); ok.equal(r.gain, undefined); });

test('files it can\'t use get a plain message', () => { ok.throws(() => Learn.read('a,b,c\n1,2,3'), /don't know that layout/); const f = Learn.read(pretend(true, 10).text); ok.throws(() => Learn.fit(Learn.shine(Learn.moments(f, 'QLD'), pretend(true, 10).sun), { kw: 6, home: 1 }, true, .8), /three weeks/); });
test('the website asks for the newest version of every file', () => { const { stamp, PAGES } = require('../build/make_phone.js'); for (const f of PAGES) ok.ok(read(f) === stamp(read(f)), 'Run: node build/make_phone.js'); });
