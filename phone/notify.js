// NOTIFY: decides which notifications to queue. It never sends anything itself, so it can be tested on a laptop.
// 1. The evening before, if enough forecasts agree.   2. If not, a second look the next morning.   3. A warning if a promised window falls apart.
const Notify = (() => {
  const MORNING = 14; // 7am, counted in half hours
  const span = w => `${Week.clock(w.from)} to ${Week.clock(w.to)}`;
  const about = p => `About ${Week.n1(p.win.sun)} kWh of spare sun. ${p.agree === 3 ? 'All three forecasts agree.' : `${p.agree} of 3 forecasts agree, so have a look outside first.`}`;
  // mem: what we've queued and told before. looking: true when the person has the app open, so we don't ping them about what's on screen
  function decide(W, S, now, mem = {}, looking = false) {
    const m = { told: { ...mem.told }, warned: { ...mem.warned }, queued: [] }, out = [], l = Week.plans(W, S, now); if (W.saved || !S.alerts) return { out, mem: m };
    for (const q of mem.queued || []) if (q.at <= now) m.told[q.date] = q.win; // its time has passed, so it was delivered
    for (const k of Object.keys(m.told)) if (+k < now - 3 * 864e5) { delete m.told[k]; delete m.warned[k]; }
    l.forEach((p, i) => {
      const ahead = i - p.now; if (p.now < 0 || ahead < 0 || ahead > 3) return; // we only tested up to three days ahead
      const told = m.told[p.date], start = p.win && Week.real(W, p.date, p.win.from), add = (kind, at, title, body, win) => { out.push({ id: `plug-${kind}-${p.date}`, at, title, body }); if (win) m.queued.push({ date: p.date, at, win }); };
      if (told) { // already promised. Has it fallen apart since?
        const six = Week.real(W, p.date, 12), begins = Week.real(W, p.date, told.from);
        if (ahead === 0 && now >= six && now < begins && !looking && !m.warned[p.date] && !Plan.holds(p.left, told, S.min) && p.agree < 2) { m.warned[p.date] = 1; add('warn', now + 5e3, 'Today\'s window is looking shaky', p.win && !p.away ? `The forecast changed overnight. ${span(p.win)} looks better now.` : 'The forecast changed overnight. Check the sky before you plug in.'); }
        if (S.nudge && !m.warned[p.date] && begins - 9e5 > now) add('start', begins - 9e5, 'Time to plug in', `The sun should cover the car until ${Week.clock(told.to)}.`);
        return;
      }
      if (!p.win || p.past || p.agree < S.level) return;
      const evening = Week.real(W, p.date - 864e5, S.hour * 2), morning = Math.min(Week.real(W, p.date, MORNING), start - 36e5), keep = { from: p.win.from, to: p.win.to };
      if (evening > now) add('eve', evening, `Plug in tomorrow, ${span(p.win)}`, about(p), keep);
      else if (morning > now) add('morn', morning, `Plug in today, ${span(p.win)}`, about(p), keep);
      else if (ahead === 0 && !looking && now >= Week.real(W, p.date, 12) && Week.real(W, p.date, p.win.to) - now > 36e5) add('now', now + 5e3, p.on ? `Good time to plug in, until ${Week.clock(p.win.to)}` : `Plug in today, ${span(p.win)}`, about(p), keep);
      else { if (ahead === 0 && looking) m.told[p.date] = keep; else return; } // they've just seen it on screen
      if (S.nudge && start - 9e5 > now) add('start', start - 9e5, 'Time to plug in', `The sun should cover the car until ${Week.clock(p.win.to)}.`);
    });
    return { out, mem: m };
  }
  function changed(W, S, now, mem = {}) { // the person changed their set-up: keep days we've already told them about, but with the new hours
    const told = {}; Week.plans(W, S, now).forEach(p => { if ((mem.told || {})[p.date] && p.win) told[p.date] = { from: p.win.from, to: p.win.to }; }); return { told, warned: {}, queued: mem.queued || [] };
  }
  return { decide, changed };
})();
