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
  const url = me => `https://api.open-meteo.com/v1/forecast?latitude=${me.la.toFixed(2)}&longitude=${me.lo.toFixed(2)}&hourly=global_tilted_irradiance,temperature_2m&tilt=${me.tilt}&azimuth=${me.face}&models=${MODELS}&forecast_days=7&timezone=auto`;
  const read = j => shape(j.hourly.time[0], j.utc_offset_seconds, MODELS.map(k => j.hourly['global_tilted_irradiance_' + k]), false, MODELS.map(k => j.hourly['temperature_2m_' + k]).filter(Boolean));
  async function get(me) {
    const stop = new AbortController(), t = setTimeout(() => stop.abort(), 12000);
    try { const r = await fetch(url(me), { signal: stop.signal }), j = await r.json(); if (!r.ok) throw Error(j.reason || r.status); return read(j); }
    finally { clearTimeout(t); }
  }
  return { get, url, read, example: () => shape(EXAMPLE.t0, EXAMPLE.off, EXAMPLE.m, true) };
})();
