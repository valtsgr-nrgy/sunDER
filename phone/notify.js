// NOTIFY: decides which notifications to queue. It never sends anything itself, so it can be tested on a laptop.
// Your car's own timer does the charging, so we only speak up when a day is worth skipping.
// 1. The evening before, if enough forecasts agree.   2. If not, a second look the next morning.   3. A correction if a day we said to skip turns sunny.
const Notify = (() => {
  const MORNING = 14; // 7am, counted in half hours
  function decide(W, S, now, mem = {}, looking = false) { // mem: what we've queued and told before. looking: true when the person has the app open, so we don't ping them about what's on screen
    const m = { told: { ...mem.told }, warned: { ...mem.warned }, queued: [] }, out = []; if (W.saved || !S.alerts || !S.timer) return { out, mem: m }; const l = Week.plans(W, S, now), T = S.timer;
    for (const q of mem.queued || []) if (q.at <= now) m.told[q.date] = 'skip'; // its time has passed, so it was delivered
    for (const k of Object.keys(m.told)) if (+k < now - 3 * 864e5) { delete m.told[k]; delete m.warned[k]; }
    l.forEach((p, i) => {
      const ahead = i - p.now; if (p.now < 0 || ahead < 0 || ahead > 3 || p.away || p.past) return;
      const start = Week.real(W, p.date, T.from), six = Week.real(W, p.date, 12), told = m.told[p.date] === 'skip', add = (kind, at, title, body) => { out.push({ id: `plug-${kind}-${p.date}`, at, title, body }); if (title.startsWith('Leave')) m.queued.push({ date: p.date, at }); };
      if (told && ahead === 0 && !looking && !m.warned[p.date] && now >= six && now < start && p.win && !p.dull && p.agree >= 2) { m.warned[p.date] = 1; add('warn', now + 5e3, 'Plug in today after all', `The forecast got sunnier overnight. Your timer starts at ${Week.clock(T.from)}.`); return; }
      if (told) return;
      if (p.win) { if (S.nudge && !p.dull && start - 9e5 > now) add('start', start - 9e5, 'Time to plug in', `Your solar hours run from ${Week.clock(T.from)} to ${Week.clock(T.to)}.`); return; }
      if (!p.skip || p.agree < S.level) return;
      const evening = Week.real(W, p.date - 864e5, S.hour * 2), morning = Math.min(Week.real(W, p.date, MORNING), start - 36e5), body = `There won't be much sun in your timer's hours. ${Week.weekday(l[p.better].date)} looks better. If you need the range, plug in anyway.`;
      if (evening > now) add('eve', evening, 'Leave the car unplugged tomorrow', body);
      else if (morning > now) add('morn', morning, 'Leave the car unplugged today', body);
      else if (ahead === 0 && looking) m.told[p.date] = 'skip'; // they've just seen it on screen
      else if (ahead === 0 && now >= six && now < start) add('now', now + 5e3, 'Leave the car unplugged today', body);
    });
    return { out, mem: m };
  }
  function changed(W, S, now, mem = {}) { // the person changed their set-up: remember days we've told them to skip, if that still stands
    const told = {}; Week.plans(W, S, now).forEach(p => { if ((mem.told || {})[p.date] === 'skip' && p.skip) told[p.date] = 'skip'; }); return { told, warned: {}, queued: mem.queued || [] };
  }
  return { decide, changed };
})();
