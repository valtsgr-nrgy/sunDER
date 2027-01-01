// LIVE: fetches the week's sunshine for your roof from three weather models. Free, no key, and only your rough location is sent.
const Live = (() => {
  const MODELS = ['ecmwf_ifs025', 'gfs_seamless', 'icon_seamless']; // European, American and German weather services
  const shape = (t0, off, lists, saved, warm) => { // one entry per day: each model's 25 hourly readings, plus the average of the three
    const n = Math.floor(lists[0].length / 24), first = Date.parse(t0.slice(0, 10) + 'T00:00Z'), days = [];
    for (let d = 0; d < n; d++) {
      const each = lists.map(l => l.slice(d * 24, d * 24 + 25)).filter(l => l.slice(6, 20).every(v => v != null)); if (!each.length) break;
      const temp = warm && Array.from({ length: 24 }, (_, h) => { const v = warm.map(l => l[d * 24 + h]).filter(x => x != null); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; }); // how warm it is outside, for the air con
      days.push({ date: first + d * 864e5, temp, each, sun: each[0].map((_, h) => { const v = each.map(l => l[h]).filter(x => x != null); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0; }) });
    }
    return { days, off, saved };
  };
  // Which ways the panels face, and the share of them on each side
  const sides = S => S.two === 'yes' && S.face2 !== S.face ? [[S.face, 1 - S.part2 / 100], [S.face2, S.part2 / 100]] : [[S.face, 1]];
  const url = (me, face = me.face) => `https://api.open-meteo.com/v1/forecast?latitude=${me.la.toFixed(2)}&longitude=${me.lo.toFixed(2)}&hourly=global_tilted_irradiance,temperature_2m&tilt=${me.tilt}&azimuth=${face}&models=${MODELS}&forecast_days=7&timezone=auto`;
  const urls = S => sides(S).map(([face]) => url(S, face)); // one request for each side of the roof
  function blend(js, S) { // adds the two sides together, hour by hour, so everything after this sees one roof
    if (js.length === 1) return js[0]; const part = sides(S).map(s => s[1]), hourly = { ...js[0].hourly }; if (js.some(j => j.hourly.time[0] !== js[0].hourly.time[0])) throw Error('The two sides cover different days');
    for (const k of Object.keys(hourly)) if (k.startsWith('global_tilted')) hourly[k] = hourly[k].map((_, h) => js.some(j => j.hourly[k][h] == null) ? null : js.reduce((a, j, i) => a + part[i] * j.hourly[k][h], 0));
    return { ...js[0], hourly };
  }
  const read = j => shape(j.hourly.time[0], j.utc_offset_seconds, MODELS.map(k => j.hourly['global_tilted_irradiance_' + k]), false, MODELS.map(k => j.hourly['temperature_2m_' + k]).filter(Boolean));
  async function get(me) {
    const stop = new AbortController(), t = setTimeout(() => stop.abort(), 12000);
    try { return read(blend(await Promise.all(urls(me).map(async u => { const r = await fetch(u, { signal: stop.signal }), j = await r.json(); if (!r.ok) throw Error(j.reason || r.status); return j; })), me)); }
    finally { clearTimeout(t); }
  }
  return { get, url, urls, sides, blend, read, example: () => shape(EXAMPLE.t0, EXAMPLE.off, EXAMPLE.m, true) };
})();
