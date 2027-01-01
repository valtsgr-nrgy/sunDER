// LEARN: reads your smart meter file and works out what your roof really has to spare.
// Your meter only sees what crosses it: power you bought, minus solar you sold. On sunny days that number drops.
// How far it drops for each bit of sunshine tells us how your panels do at that time of day, shade and inverter limit included.
// What's left when there's no sun is what your house uses.
// The file is read here, on your phone or in your browser. It's never sent anywhere, and we don't keep it.
const Learn = (() => {
  const HALF = 18e5, HOUR = 36e5, DAY = 864e5, MOST = 120; // MOST: the latest 120 days are enough, and closer to how you live now
  const ZONES = { NSW: 'Australia/Sydney', ACT: 'Australia/Sydney', VIC: 'Australia/Melbourne', QLD: 'Australia/Brisbane', SA: 'Australia/Adelaide', WA: 'Australia/Perth', TAS: 'Australia/Hobart', NT: 'Australia/Darwin' };

  // ---------- Reading the file ----------
  function cells(line) { const out = []; let s = '', q = false; for (const c of line) { if (c === '"') q = !q; else if (c === ',' && !q) { out.push(s.trim()); s = ''; } else s += c; } out.push(s.trim()); return out; } // commas inside "quotes" don't count
  function toDate(s) { // 2026-12-25, 20261225 or 25/12/2026
    let m = /^(\d{4})-?(\d\d)-?(\d\d)/.exec(s); if (m) return Date.UTC(+m[1], m[2] - 1, +m[3]);
    m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(s); return m ? Date.UTC(+m[3], m[2] - 1, +m[1]) : NaN;
  }
  // Gives { bought, sold: Maps from the time on the file's own clock to kWh in that half hour, clock, sells }
  function read(text) {
    const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/).filter(l => l.trim()), got = /^"?[123]00"?,/.test(lines[0] || '') ? nem12(lines) : ovo(lines); if (!got.rows.length) throw Error('We found no power readings in that file.');
    const sells = got.rows.some(r => r[0][0] === 'B' && r[2] > 0), main = sells && got.rows.some(r => r[0] === 'E1'), bought = new Map(), sold = new Map(), count = new Map();
    for (const [reg, t, k] of got.rows) { if (main && reg[0] === 'E' && reg !== 'E1') continue; const b = Math.floor(t / HALF) * HALF, m = reg[0] === 'B' ? sold : bought; m.set(b, (m.get(b) || 0) + k); if (reg[0] === 'E') count.set(b, (count.get(b) || 0) + 1); } // hot water on its own meter never uses your solar, so leave it out
    const full = Math.max(...[...count.values()].slice(0, 500)); for (const [b, n] of count) if (n < full) bought.delete(b); // half hours with a piece missing
    return { bought, sold, clock: got.clock, sells };
  }
  function nem12(lines) { // the standard file your electricity network gives you
    const rows = []; let mins = 30, scale = 0, reg = '';
    for (const l of lines) { const c = cells(l);
      if (c[0] === '200') { reg = (c[4] || '').toUpperCase(); mins = +c[8]; scale = { KWH: 1, WH: .001, MWH: 1000 }[(c[7] || '').toUpperCase()] || 0; if (![5, 15, 30].includes(mins)) throw Error('That file uses a reading length we don\'t know.'); }
      if (c[0] !== '300' || !scale || !/^[EB]/.test(reg)) continue; const d = toDate(c[1]), n = 1440 / mins, v = c.slice(2, 2 + n).map(Number); if (isNaN(d) || v.length < n || v.some(isNaN)) continue; v.forEach((k, i) => rows.push([reg, d + i * mins * 6e4, k * scale])); }
    return { rows, clock: 'standard' };
  }
  function ovo(lines) { // OVO's download
    const head = cells(lines[0]).map(h => h.toLowerCase().replace(/[^a-z]/g, '')), [iD, iT, iK, iR] = ['readdate', 'readtime', 'readconsumption', 'register'].map(n => head.indexOf(n));
    if (iD < 0 || iT < 0 || iK < 0) throw Error('We don\'t know that layout yet. We can read NEM12 files and OVO downloads. Your electricity network can give you a NEM12 file for free.');
    const rows = []; for (const l of lines.slice(1)) { const c = cells(l), reg = ((iR < 0 ? '' : c[iR]) || 'E1').toUpperCase(), d = toDate(c[iD]), h = /(\d{1,2}):(\d\d)/.exec(c[iT]), k = parseFloat(c[iK]); if (!isNaN(d) && h && !isNaN(k) && /^[EB]/.test(reg)) rows.push([reg, d + (+h[1] * 60 + +h[2]) * 6e4, k]); }
    if (!rows.length) return { rows };
    const times = [...new Set(rows.map(r => r[1]))].sort((a, b) => a - b), gaps = {}; for (let i = 1; i < times.length; i++) { const g = times[i] - times[i - 1]; gaps[g] = (gaps[g] || 0) + 1; } const step = +Object.keys(gaps).sort((a, b) => gaps[b] - gaps[a])[0] || HALF; if (step > HALF) throw Error('That file has daily or hourly totals. We need readings every half hour or less.');
    if (times[0] % DAY === step) rows.forEach(r => { r[1] -= step; }); // stamped with when each reading ended
    const have = new Set(times.map(t => Math.floor(t / HOUR))); let clock = 'standard'; // on the October morning when clocks jump forward, a file on local time has no 2am
    for (let y = new Date(times[0]).getUTCFullYear(), i = 0; i < 6; i++) { const o = new Date(Date.UTC(y + i, 9, 1)), h = (o.getTime() + (7 - o.getUTCDay()) % 7 * DAY) / HOUR; if (have.has(h + 1) && have.has(h + 3) && !have.has(h + 2)) clock = 'local'; }
    return { rows, clock };
  }

  // ---------- Clocks ----------
  function offset(zone) { const f = new Intl.DateTimeFormat('en-AU', { timeZone: zone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' }), seen = {}; // how far ahead of UTC the clock on your wall is at a real moment
    return t => { const k = Math.floor(t / HOUR); if (k in seen) return seen[k]; const p = Object.fromEntries(f.formatToParts(k * HOUR).map(x => [x.type, +x.value])); return seen[k] = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) - k * HOUR; }; }
  function moments(file, state) { // every half hour as a real moment, with the net power through the meter in kW
    const off = offset(ZONES[state]), std = { WA: 8, NT: 9.5 }[state] || 10, out = []; for (const [t, k] of file.bought) { let at = t - std * HOUR; if (file.clock === 'local') { at = t - off(at); at = t - off(at); } const wall = at + off(at), s = file.sold.get(t) || 0; out.push({ at, day: Math.floor(wall / DAY), h: Math.floor((wall % DAY) / HALF), net: (k - s) * 2, sold: s * 2 }); }
    const last = out.reduce((a, r) => Math.max(a, r.day), 0); return out.filter(r => r.day > last - MOST).sort((a, b) => a.at - b.at);
  }

  // ---------- Working it out ----------
  const mean = l => l.reduce((a, x) => a + x, 0) / (l.length || 1), part = (l, q) => { const s = [...l].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor(q * s.length))] || 0; };
  const smooth = l => l.map((v, i) => (l[(i + 47) % 48] + 2 * v + l[(i + 1) % 48]) / 4), tidy = l => l.map(v => +v.toFixed(2));
  function line(rows) { // the straight line through sunshine against net power. Then again without the odd ones out, such as a day with the oven on
    let use = 0, gain = 0; for (let go = 0; go < 3; go++) { const g = mean(rows.map(r => r.g)), n = mean(rows.map(r => r.net)); let a = 0, b = 0; for (const r of rows) { a += (r.g - g) * (r.net - n); b += (r.g - g) ** 2; } gain = b > .001 * rows.length ? Math.max(0, -a / b) : 0; use = n + gain * g; if (go === 2) break; const miss = rows.map(r => Math.abs(r.net - use + gain * r.g)), odd = 4 * part(miss, .5) + .05, kept = rows.filter((_, i) => miss[i] <= odd); if (kept.length > rows.length * .6) rows = kept; }
    return [Math.max(0, use), gain];
  }
  function curve(rows) { // one line for each half hour of the day
    const full = .9 * part(rows.map(r => r.sold), .98); let m = null; for (let go = 0; go < 5; go++) { // an inverter at its limit hides extra sun, which bends the line. So find the limit, leave out the moments near it, and go again
      const by = Array.from({ length: 48 }, () => []); for (const r of rows) if (m ? (m.gain[r.h] * r.g < .88 * m.cap && r.sold + m.use[r.h] < .95 * m.cap) : r.sold < full) by[r.h].push(r); const l = by.map(x => x.length > 7 ? line(x) : null), or = (i, k) => l[i] ? l[i][k] : m ? m.raw[i][k] : 0, raw = l.map((_, i) => [or(i, 0), or(i, 1)]), use = smooth(raw.map(x => x[0])), gain = smooth(raw.map(x => x[1]));
      m = { raw, use, gain, cap: part(rows.filter(r => r.sold > 0).map(r => r.sold + use[r.h]), .98) * 1.02 }; } return m;
  }
  const spare = (m, r) => Math.max(0, Math.min(m.cap, m.gain[r.h] * r.g) - m.use[r.h]);
  // rows: from moments(), each with g, the sunshine on the roof in kW per square metre. S: the answers you gave
  function fit(rows, S, sells, loss) {
    const days = [...new Set(rows.map(r => r.day))].sort((a, b) => a - b); if (days.length < 21) throw Error('We need at least three weeks of readings. Try a longer file.');
    const span = { days: days.length, from: days[0] * DAY, to: days[days.length - 1] * DAY };
    if (!sells) { const by = Array.from({ length: 48 }, () => []); rows.forEach(r => by[r.h].push(r.net)); return { ...span, sells: false, use: tidy(smooth(by.map(l => { const top = part(l, .95); return mean(l.filter(v => v <= top)); }))) }; }
    const test = new Set(days.filter((_, i) => i % 5 === 2)), trial = curve(rows.filter(r => !test.has(r.day))), guess = { cap: 1e9, gain: Array(48).fill(S.kw * loss), use: S.use || Array(48).fill(S.home) }; // keep every fifth day back, so we can check ourselves on days we haven't seen
    const check = rows.filter(r => test.has(r.day) && r.g > .1), off = m => mean(check.map(r => Math.abs(spare(m, r) - r.sold))), m = curve(rows);
    return { ...span, sells: true, use: tidy(m.use), gain: tidy(m.gain), cap: +m.cap.toFixed(2), before: +off(guess).toFixed(2), after: +off(trial).toFixed(2) };
  }

  // ---------- Past sunshine ----------
  async function sunshine(S, from, to) { // both sides of the roof, added together
    const sides = Live.sides(S), maps = await Promise.all(sides.map(([face]) => oneSide({ ...S, face }, from, to))), out = new Map();
    for (const t of maps[0].keys()) if (maps.every(m => m.has(t))) out.set(t, maps.reduce((a, m, i) => a + sides[i][1] * m.get(t), 0)); return out;
  }
  async function oneSide(S, from, to) { // satellite readings of what arrived, with old forecasts filling any gaps
    const day = t => new Date(t).toISOString().slice(0, 10), q = `latitude=${S.la.toFixed(2)}&longitude=${S.lo.toFixed(2)}&tilt=${S.tilt}&azimuth=${S.face}&start_date=${day(from - DAY)}&end_date=${day(to + DAY)}&timeformat=unixtime&timezone=GMT&hourly=global_tilted_irradiance`, map = new Map();
    const add = async u => { const r = await fetch(u), j = await r.json(); if (!r.ok) throw Error(j.reason || r.status); const k = Object.keys(j.hourly).find(x => x !== 'time'); j.hourly.time.forEach((t, i) => { const v = j.hourly[k][i]; if (v != null) map.set(t * 1000, v / 1000); }); };
    await add(`https://historical-forecast-api.open-meteo.com/v1/forecast?${q}`); try { await add(`https://satellite-api.open-meteo.com/v1/archive?${q}&models=satellite_radiation_seamless`); } catch (e) {} return map;
  }
  function shine(rows, map) { return rows.map(r => { const H = Math.floor(r.at / HOUR) * HOUR, a = map.get(H + HOUR), b = map.get(r.at - H < HALF ? H : H + 2 * HOUR); return a == null || b == null ? null : { ...r, g: .75 * a + .25 * b }; }).filter(Boolean); } // each hourly figure is the average of the hour before it
  async function from(text, S, state, loss) {
    const file = read(text), rows = moments(file, state); if (!rows.length) throw Error('We found no power readings in that file.'); if (!file.sells) return fit(rows, S, false, loss);
    let map; try { map = await sunshine(S, rows[0].at, rows[rows.length - 1].at); } catch (e) { throw Error('We couldn\'t get past sunshine to compare it with. Check your connection and try again.'); }
    return fit(shine(rows, map), S, true, loss);
  }
  return { read, moments, fit, shine, from, ZONES };
})();
