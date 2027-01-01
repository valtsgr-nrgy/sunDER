// SCREENS: the questions, the main view and the settings list. The website and the iPhone app both use this file.
// Inside Scriptable, BOOT holds what was saved last time, and tell() passes news back to the phone.
const $ = id => document.getElementById(id), START = window.BOOT || {}, inApp = !!window.BOOT, CODE = 'https://github.com/valtsgr-nrgy/sunDER';
const S = Object.assign({ ready: false, pc: '', la: null, lo: null, kw: 6.6, tilt: 20, face: 180, two: 'no', face2: 90, part2: 50, home: .5, flat: false, who: '', ac: 'none', pool: 'no', poolAt: 9, water: 'no', waterAt: 10, has: '', size: 13.5, full: 20, first: 'battery', rate: 0, min: 2.3, km: 250, timer: null, moved: false, away: [], alerts: true, level: 2, hour: 19, nudge: false, car: '', learn: null, checks: [] }, START.S || (() => { try { return JSON.parse(localStorage.getItem('sunder')); } catch (e) { return null; } })() || {});
if (S.ready && !S.who) S.flat = true; // set up before we asked what runs at home, so keep their number
let W = START.W || null, day = -1, stale = !!W, turn = 0;
// Passing news to the phone: we "visit" a made-up web address with the message in it. phone/scriptable.js reads the address and blocks the visit, so the page stays put.
const mail = []; let sending = 0;
const post = () => { sending = 0; if (!mail.length) return; location.href = 'https://sunder.invalid/' + encodeURIComponent(JSON.stringify(mail.shift())); if (mail.length) sending = setTimeout(post, 400); }; // one at a time, or the second would cancel the first
const tell = m => { if (!inApp) { try { localStorage.setItem('sunder', JSON.stringify(S)); } catch (e) {} return; } const old = mail.findIndex(x => x.type === m.type); if (old >= 0) mail.splice(old, 1); mail.push(m); if (!sending) sending = setTimeout(post, 60); };
const { clock, n1 } = Week, big = i => clock(i).replace(/(am|pm)/, '<small>$1</small>'), hourName = h => clock(h * 2);

// ---------- Questions ----------
const FACES = [[180, 'North', 'N'], [-135, 'North-east', 'NE'], [-90, 'East', 'E'], [-45, 'South-east', 'SE'], [0, 'South', 'S'], [45, 'South-west', 'SW'], [90, 'West', 'W'], [135, 'North-west', 'NW']];
const PLUGS = [[2.3, 'Power point', 'About 2.3 kW'], [7.4, 'Wall charger', '7 kW'], [11, 'Three-phase wall charger', '11 kW']], WK = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], WEEK = [1, 2, 3, 4, 5, 6, 0];
const UNIT = { kw: ' kW', tilt: '°', part2: '%', size: ' kWh', full: '%', home: ' kW', km: ' km' }, midday = l => (l[23] + l[24] + l[25] + l[26]) / 4, said = id => /^(hour|poolAt|waterAt)$/.test(id) ? hourName(S[id]) : S[id] + UNIT[id];
const fill = (id, label, a, b, st) => `<div class="fill" style="--v:${(S[id] - a) / (b - a)}"><input type="range" id="${id}" min="${a}" max="${b}" step="${st}" value="${S[id]}" aria-label="${label}" aria-valuetext="${said(id)}"><span aria-hidden="true">${label}</span><output id="${id}O">${said(id)}</output><i></i></div>`;
const opts = (id, l, two) => `<div class="opts ${two === 3 ? 'three' : two ? 'two' : ''}">${l.map(([v, t, s]) => `<label><input type="radio" name="${id}" value="${v}" ${String(S[id]) === String(v) ? 'checked' : ''}><span>${t}${s ? `<small>${s}</small>` : ''}</span></label>`).join('')}</div>`;
const faceName = v => FACES.find(f => f[0] === v)[1], twoWays = () => S.two === 'yes' && S.face2 !== S.face;
const Q = [
  { id: 'where', group: 'Your roof', cap: 'A clear day on a typical roof', q: 'Where\'s your roof?', why: 'Your postcode gets you a sun forecast. It\'s the only thing we send, along with your roof\'s angle.', html: () => `<input type="text" id="pc" inputmode="numeric" maxlength="4" autocomplete="postal-code" aria-label="Postcode" placeholder="Postcode" value="${S.pc}"><p id="pcN" role="status">${place()}</p>${inApp || single ? '' : '<button type="button" class="plain" id="look">Just looking? Use an example home</button>'}`, ok: () => S.la !== null && !!POSTCODES[S.pc], rows: () => [['Postcode', POSTCODES[S.pc] ? `${POSTCODES[S.pc].name} ${S.pc}` : '']] },
  { id: 'kw', group: 'Your roof', cap: 'A clear day with your panels', q: 'How big is your solar system?', why: 'It\'s in your inverter app or on the quote. Around 6.6 kW is common.', html: () => fill('kw', 'Panels', 1, 20, .1), rows: () => [['Panels', S.kw + ' kW']] },
  { id: 'roof', group: 'Your roof', cap: 'Direction moves your sun earlier or later', q: 'Which way do your panels face?', why: 'If they face three ways or more, pick the two biggest groups.', html: () => `${opts('two', [['no', 'One way'], ['yes', 'Two ways']], true)}<div id="roseBox">${rose('face')}</div><div id="side2" class="more" ${S.two === 'yes' ? '' : 'hidden'}><p class="sub">Which way does the other side face?</p><div id="roseBox2">${rose('face2')}</div>${fill('part2', 'Panels on this side', 10, 90, 5)}</div>${fill('tilt', 'Roof slope, usually about 20°', 0, 60, 1)}`, rows: () => [['Panels face', `${faceName(S.face)}${twoWays() ? ` and ${faceName(S.face2).toLowerCase()}` : ''}, ${S.tilt}°`]] },
  { id: 'home', group: 'Your home', cap: 'The house takes its share first', q: 'What runs at home in the day?', why: 'A rough idea is fine. The house uses your solar before the car does.', html: () => `<div id="parts" class="box in" ${S.flat ? 'hidden' : ''}>
    <p class="sub">Who's home in the daytime?</p>${opts('who', [['out', 'Nobody'], ['weekends', 'Weekends'], ['home', 'Most days']], 3)}
    <p class="sub">Do you have air con?</p>${opts('ac', [['none', 'No'], ['room', 'One room'], ['house', 'Whole home']], 3)}<p class="why">We count it when someone's home and it's ${Use.HOT}° or more outside, or ${Use.COLD}° or less.</p>
    <p class="sub">Does a pool pump run in the day?</p>${opts('pool', [['no', 'No'], ['yes', 'Yes']], 2)}<div id="poolBox" ${S.pool === 'yes' ? '' : 'hidden'}>${fill('poolAt', 'Starts at', 6, 16, 1)}</div>
    <p class="sub">Does electric hot water heat up in the day?</p>${opts('water', [['no', 'No'], ['pump', 'Heat pump'], ['tank', 'Tank']], 3)}<p class="why">Say no if it's gas, or only heats overnight.</p><div id="waterBox" ${S.water === 'no' ? 'hidden' : ''}>${fill('waterAt', 'Starts at', 6, 16, 1)}</div></div>
    <div id="one" ${S.flat ? '' : 'hidden'}>${fill('home', 'House uses', .1, 4, .1)}<p class="why">What it uses around midday. A fridge and standby is about 0.3 kW.</p></div>
    <label class="tog"><input type="checkbox" name="flat" ${S.flat ? 'checked' : ''}><span>I know the number<small>Enter it in kW instead</small></span><i></i></label>`, ok: () => S.flat || !!S.who, rows: () => [['House uses', S.flat ? S.home + ' kW' : `About ${n1(midday(Use.usual(S)))} kW${S.ac !== 'none' && S.who !== 'out' ? ' plus air con' : ''}`]] },
  { id: 'has', group: 'Your home', cap: 'A battery takes sun the car could use', q: 'Do you have a home battery?', why: '', html: () => opts('has', [['no', 'No'], ['yes', 'Yes']], true) + `<div id="batt" class="more" ${S.has === 'yes' ? '' : 'hidden'}>${fill('size', 'Size you can use', 3, 50, .5)}${fill('full', 'Usually this full in the morning', 0, 100, 5)}<p class="sub">What gets the sun first?</p>${opts('first', [['battery', 'Battery'], ['car', 'Car']], true)}</div>`, ok: () => !!S.has, rows: () => [['Home battery', S.has === 'yes' ? `${S.size} kWh, ${S.first === 'car' ? 'after the car' : 'fills first'}` : 'None']] },
  { id: 'rate', group: 'Your car', cap: 'What\'s left over is for the car', q: 'How do you charge the car?', why: '', html: () => opts('rate', PLUGS) + `<div id="kmBox" class="more" ${S.rate ? '' : 'hidden'}><p class="sub">How far do you drive in a week?</p>${fill('km', 'About', 50, 800, 10)}<p class="why">If you\'re not sure, guess high. More driving needs longer hours.</p></div>`, ok: () => !!S.rate, rows: () => [['Charger', (PLUGS.find(p => p[0] === S.rate) || ['', ''])[1]], ['You drive', `${S.km} km a week`]] },
  { id: 'days', group: 'Your car', cap: 'We\'ll plan around the days it\'s out', q: 'When\'s the car home around midday?', why: '', html: () => `<div class="wk">${WEEK.map(d => `<label><input type="checkbox" name="in" value="${d}" aria-label="${WK[d]}" ${S.away.includes(d) ? '' : 'checked'}><span>${WK[d]}</span></label>`).join('')}</div>`, ok: () => S.away.length < 7, rows: () => [['Car\'s home', S.away.length ? WEEK.filter(d => !S.away.includes(d)).map(d => WK[d]).join(', ') : 'Every day']] },
  { id: 'alerts', group: 'Notifications', cap: 'What you\'ll get', q: 'When should we tell you?', why: 'Your car\'s timer does the work. We only tell you when a day\'s worth skipping, the evening before or at 7am.', html: () => fill('hour', 'Tell me at', 16, 22, 1) + `<p class="sub">How sure should we be?</p>` + opts('level', [[2, 'When two of three services agree', 'Catches more dull days'], [3, 'Only when all three agree', 'Fewer messages, right about 9 times in 10'], [0, 'Don\'t notify me']]) + `<label class="tog" id="nud" ${S.alerts ? '' : 'hidden'}><input type="checkbox" name="nudge" ${S.nudge ? 'checked' : ''}><span>Remind me to plug in<small>15 minutes before your hours start</small></span><i></i></label>`, rows: () => [['Tell me', S.alerts ? `${hourName(S.hour)}, ${S.level === 3 ? 'if all three agree' : 'if two agree'}` : 'Off']] }
];
if (!inApp) Q.pop(); // a web page can't send notifications later, so the website offers a calendar file instead
const STEPS = Q.length; // set-up stops here. The next one is only in the settings, for people who want better numbers
Q.push({ id: 'meter', group: 'Your home', cap: 'A clear day on your roof', q: 'Use your real power use', why: 'Add your smart meter file and we\'ll work out what your roof really has to spare, shade and all. The file\'s read on this device and never sent.', html: () => `<div id="mBox">${meter()}</div>`, rows: () => [['Your meter file', S.learn ? `${date(S.learn.from)} to ${date(S.learn.to)}` : 'Add']] });
Q.push({ id: 'check', group: 'Your roof', cap: 'A clear day on your roof', q: 'Check it against your inverter', why: 'Tell us what your panels made on a few sunny days, and we\'ll correct the guess for your roof.', html: () => `<div id="cBox">${checking()}</div>`, rows: () => [['Inverter check', S.checks.length < Check.NEED ? S.checks.length ? `${S.checks.length} of ${Check.NEED} days` : 'Add' : `${S.checks.length} days`]] });
const date = t => { const d = new Date(t); return `${d.getUTCDate()} ${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][d.getUTCMonth()]}`; };
let heard = '', bad = false, early = false; // what we last said about a file, whether it's a problem, and whether it's from before the home battery
let cDay = 0, cSaid = '', cBad = false, busy = false; // the day picked, what we last said, whether it's a problem, and whether we're fetching
function checking() {
  const off = W ? W.off : -new Date().getTimezoneOffset() * 60, today = Math.floor((Date.now() + off * 1000) / 864e5) * 864e5, days = [7, 6, 5, 4, 3, 2, 1].map(n => today - n * 864e5), f = Check.fit(S.checks); if (!days.includes(cDay)) cDay = days[6];
  if (S.learn && S.learn.gain) return '<p>Your meter file already tells us what your panels make, so you don\'t need this.</p>';
  const so = f.days < Check.NEED ? f.days ? `${Check.NEED - f.days} more sunny ${Check.NEED - f.days === 1 ? 'day' : 'days'} to go. Nothing changes until then.` : '' : f.ok ? `Your panels make about <strong>${Math.round(Math.abs(1 - f.share) * 100)}% ${f.share < 1 ? 'less' : 'more'}</strong> than we guessed, so your times now allow for it.${f.far ? ' That\'s a big gap, so check your panel size too.' : ''}` : 'We\'ve left your times alone. Either our guess already fits, or these days don\'t agree with each other.';
  return `<p class="sub">Which day?</p><div class="wk">${days.map(d => `<label><input type="radio" name="cDay" value="${d}" aria-label="${Week.weekday(d)} ${date(d)}" ${d === cDay ? 'checked' : ''}><span>${d === days[6] ? 'Yest.' : WK[new Date(d).getUTCDay()]}</span></label>`).join('')}</div>
    <input type="text" id="made" inputmode="decimal" autocomplete="off" aria-label="kWh your panels made" placeholder="kWh made"><p class="why">Use the total your panels made that day, not what you sold.</p>${cSaid ? `<p role="status" class="${cBad ? 'err' : 'why'}">${cSaid}</p>` : ''}<button type="button" class="soft" id="cAdd">Add this day</button>
    ${S.checks.length ? `<dl class="found">${S.checks.map((c, i) => `<div><dt>${WK[new Date(c.date).getUTCDay()]} ${date(c.date)}<small>We'd have said ${n1(c.said)}</small></dt><dd>${n1(c.made)} kWh <button type="button" class="x" data-x="${i}" aria-label="Remove ${date(c.date)}">×</button></dd></div>`).join('')}</dl>` : ''}${so ? `<p>${so}</p>` : ''}`;
}
async function addCheck() {
  if (busy) return; const made = parseFloat($('made').value.replace(',', '.')), typed = $('made').value, day1 = cDay; busy = true; $('cAdd').textContent = 'Checking that day\'s sun';
  try { const c = await Check.add(S, day1, made, Plan.LOSS); S.checks = [...S.checks.filter(x => x.date !== c.date), c].sort((a, b) => a.date - b.date).slice(-10); cBad = false; cSaid = `Added ${Week.weekday(c.date)}.`; } catch (e) { cBad = true; cSaid = e.message; }
  busy = false; if (Q[at].id !== 'check' || $('ask').hidden) return; $('cBox').innerHTML = checking(); if (cBad) $('made').value = typed; preview();
}
const pickFile = t => `<label class="file"><input type="file" id="mFile"><span>${t}</span></label>`;
function meter() {
  const L = S.learn, note = heard ? `<p role="status" class="${bad ? 'err' : 'heads'}">${heard}</p>` : ''; if (S.has === 'yes' && !L && !early) return `<p>A home battery hides what your house uses, so the file only works if it's <strong>all from before you got the battery</strong>.</p><button type="button" class="soft" id="mEarly">It's all from before</button>`;
  if (L) return `${note}<dl class="found">${L.sells ? `<div><dt>Most your panels put out</dt><dd>${n1(L.cap)} kW</dd></div>` : ''}<div><dt>House uses around midday</dt><dd>${n1(midday(L.use))} kW</dd></div></dl><p class="why">From ${L.days} days, ${date(L.from)} to ${date(L.to)}. ${L.sells ? 'If you charged the car at home back then, that counts as house use.' : ''}</p>${pickFile('Use a different file')}<button type="button" class="soft" id="mClear">Go back to my own answers</button>`;
  return `${note}${pickFile('Choose the file')}<p class="why">Look for "usage data" in your power company's app or website. Your electricity network can also give you one for free. Ask for a NEM12 file with your solar exports in it. OVO downloads work too.</p>`;
}
async function readFile(f) {
  heard = 'Reading your file'; bad = false; $('mBox').innerHTML = `<p role="status">Reading it and checking it against past sunshine. This can take a minute.</p>`; await new Promise(r => setTimeout(r, 60));
  try { const L = await Learn.from(await f.text(), { ...S, kw: S.kw * Check.share(S), use: Use.usual(S) }, POSTCODES[S.pc].state, Plan.LOSS);
    if (!L.sells) { S.learn = { ...L, gain: null, cap: null }; heard = 'There are no solar exports in this file, so we\'ve only used it for what your house uses. If you already had panels then, your house uses more than this shows.'; }
    else if (L.after < L.before * .97) { S.learn = L; heard = `Done. On days we held back to check, we were about ${n1(L.after)} kW out, down from ${n1(L.before)} kW with your own answers.`; }
    else { S.learn = null; heard = `Your own answers already fit this file. They're about ${n1(L.before)} kW out on average, and the file didn't do better, so we've left things as they are.`; }
  } catch (e) { bad = true; heard = e.message || 'We couldn\'t read that file.'; }
  if (Q[at].id === 'meter') { $('mBox').innerHTML = meter(); preview(); }
}
const HOME = { sample: true, ready: true, pc: '3056', la: -37.77, lo: 144.96, kw: 6.6, tilt: 20, face: 180, two: 'no', home: .5, flat: false, who: 'home', ac: 'room', pool: 'no', water: 'no', has: 'yes', size: 13.5, full: 20, first: 'battery', rate: 2.3, min: 2.3, km: 250, away: [] }; // made-up home, real forecast
const place = () => { const p = POSTCODES[S.pc]; return p ? `<strong>${p.name}, ${p.state}</strong>` : S.pc.length === 4 ? '<span class="err">We don\'t have that one. Try a postcode next door.</span>' : ''; };
function rose(side) { return `<svg class="rose" viewBox="-126 -126 252 252" role="radiogroup" aria-label="${side === 'face' ? 'Direction panels face' : 'Direction the other side faces'}">${FACES.map(([v, t, s], i) => { const a = i * Math.PI / 4, on = S[side] === v, x = 98 * Math.sin(a), y = -98 * Math.cos(a); return `<g tabindex="0" role="radio" aria-checked="${on}" aria-label="${t}" data-face="${v}" data-side="${side}"><circle cx="${x}" cy="${y}" r="27" fill="${on ? '#1d56f0' : '#f3f6fc'}"/><text x="${x}" y="${y}" fill="${on ? '#fff' : '#0a1738'}">${s}</text></g>`; }).join('')}<g transform="rotate(${FACES.findIndex(f => f[0] === S[side]) * 45})" pointer-events="none"><rect x="-38" y="-38" width="76" height="76" rx="12" fill="#dde4f1"/><path d="M-38 0V-26a12 12 0 0 1 12-12H26a12 12 0 0 1 12 12V0Z" fill="#0a1738"/><rect x="-26" y="-29" width="52" height="21" rx="4" fill="#ffc933"/><path d="M-9-29v21M9-29v21M-26-18.500H26" stroke="#0a1738" stroke-width="2"/></g></svg>`; }

// ---------- The sunny-day picture above each question ----------
const clearDay = () => { const l = Live.sides(S).map(([face, part]) => clearSide(face).map(v => v * part)); return l[0].map((_, h) => l.reduce((a, x) => a + x[h], 0)); };
function clearSide(facing) { // sunshine on this roof on a cloudless day like today, from the angle of the sun. Only for the picture, never for the times we give you
  const r = Math.PI / 180, la = (S.la === null ? -33 : S.la) * r, n = Math.floor((Date.now() - Date.UTC(new Date().getUTCFullYear(), 0, 1)) / 864e5) + 1, dec = -23.45 * r * Math.cos(2 * Math.PI * (n + 10) / 365), tilt = S.tilt * r, to = (facing + 180) * r, out = []; // to: compass direction the panels face
  for (let h = 0; h <= 24; h++) { const w = (h - .5 - 12.6) * 15 * r, up = Math.sin(la) * Math.sin(dec) + Math.cos(la) * Math.cos(dec) * Math.cos(w); if (up <= .02) { out.push(0); continue; }
    const east = -Math.cos(dec) * Math.sin(w), north = Math.sin(dec) * Math.cos(la) - Math.cos(dec) * Math.sin(la) * Math.cos(w), beam = 1353 * .7 ** ((1 / (up + .05)) ** .678), face = up * Math.cos(tilt) + Math.sin(tilt) * (north * Math.cos(to) + east * Math.sin(to)); out.push(Math.min(1100, beam * Math.max(0, face) + (.1 * beam + 20) * (1 + Math.cos(tilt)) / 2)); }
  return out;
}
const PARTS = { meter: 1, check: 0, where: 0, kw: 0, roof: 0, home: 1, has: 2, rate: 3 };
function preview() { const q = Q[at], box = $('pre'); $('cap').textContent = q.cap;
  if (q.id === 'days') { box.innerHTML = `<div class="wkp">${WEEK.map(d => `<span><span class="col"><i style="height:${S.away.includes(d) ? 0 : [82, 70, 88, 64, 78, 92, 74][d]}%"></i></span>${WK[d]}</span>`).join('')}</div>`; return; }
  if (q.id === 'alerts') { box.innerHTML = S.alerts ? `<div class="note"><svg viewBox="0 0 38 38"><rect width="38" height="38" rx="10" fill="#1d56f0"/><path d="M4 28C12 28 13 11 19 11s7 17 15 17Z" fill="#ffc933"/></svg><span><b>Leave the car unplugged tomorrow</b>There won\'t be much sun in your timer\'s hours. Sunday looks better.</span></div>` : '<div class="note"><span><b>No notifications</b>Days to skip will still show here and on the widget.</span></div>'; return; }
  const k = PARTS[q.id], hot = q.id === 'home' && !S.flat && S.ac !== 'none' && ['home', 'weekends'].includes(S.who); if (hot) $('cap').textContent = 'A hot day, with the air con on from 11am';
  const me = Week.me({ ...S, learn: q.id === 'meter' ? S.learn : null, rate: S.rate || 2.3, has: k >= 2 ? S.has : 'no', min: 99 }, k >= 1 ? hot ? Use.day(S, 6, Array.from({ length: 24 }, (_, h) => h >= 11 && h < 19 ? 32 : 22)) : Use.usual(S) : Array(48).fill(0)), p = Plan.day(clearDay(), me); box.innerHTML = '<svg></svg>';
  hill(box.firstChild, p, { top: Math.max(6, S.kw * .92), line: k === 3 ? S.rate : 0, lit: { from: 0, to: 48 }, foot: 34, ghost: k > 0 });
}

let at = 0, single = false, before = '';
function ask(i, one) { at = i; if (Q[i].id === 'meter') heard = '', early = false; cSaid = ''; single = one; const q = Q[i]; $('list').hidden = true; $('ask').hidden = false;
  $('steps').innerHTML = one ? '' : Q.slice(0, STEPS).map((_, k) => `<i class="${k <= i ? 'on' : ''}"></i>`).join('');
  $('q').innerHTML = `${!inApp && !one && i === 0 ? '<p class="hello"><b>SunDER</b> finds the best time to charge your EV on your own solar.</p>' : ''}<h2 tabindex="-1">${q.q}</h2>${q.why ? `<p class="why">${q.why}</p>` : ''}<div class="box">${q.html()}</div>`; $('q').scrollTop = 0; preview();
  $('back').hidden = !one && i === 0; $('next').textContent = one ? 'Save' : i === STEPS - 1 ? 'Find my timer' : 'Next'; check(); $('q').querySelector('h2').focus({ preventScroll: true }); }
const check = () => { $('next').disabled = !!Q[at].ok && !Q[at].ok(); };
const show = t => { const w = t.closest('.fill'); w.style.setProperty('--v', (t.value - t.min) / (t.max - t.min)); $(t.id + 'O').textContent = said(t.id); t.setAttribute('aria-valuetext', said(t.id)); };
$('q').addEventListener('click', e => { if (e.target.id !== 'look') return; Object.assign(S, HOME); $('ask').hidden = true; save(true); home(); });
$('q').addEventListener('change', e => { if (e.target.id === 'mFile' && e.target.files[0]) readFile(e.target.files[0]); });
$('q').addEventListener('click', e => { if (e.target.id === 'mEarly') early = true; else if (e.target.id === 'mClear') { S.learn = null; heard = ''; } else return; $('mBox').innerHTML = meter(); preview(); });
$('q').addEventListener('click', e => { if (e.target.id === 'cAdd') addCheck(); else if (e.target.dataset.x) { S.checks = S.checks.filter((_, i) => i !== +e.target.dataset.x); cSaid = ''; $('cBox').innerHTML = checking(); preview(); } });
$('q').addEventListener('submit', e => { e.preventDefault(); if (!$('next').disabled) $('next').click(); });
$('q').addEventListener('input', e => { const t = e.target;
  if (t.id === 'pc') { S.pc = t.value.replace(/\D/g, ''); t.value = S.pc; const p = POSTCODES[S.pc]; if (p) { S.la = p.la; S.lo = p.lo; } $('pcN').innerHTML = place(); }
  else if (t.type === 'range') { S[t.id] = +t.value; show(t); }
  else if (t.name === 'cDay') cDay = +t.value;
  else if (t.name === 'in') S.away = [...document.querySelectorAll('[name=in]')].filter(c => !c.checked).map(c => +c.value);
  else if (t.name === 'nudge') S.nudge = t.checked;
  else if (t.name === 'flat') { S.flat = t.checked; $('parts').hidden = S.flat; $('one').hidden = !S.flat; }
  else if (t.name === 'rate') { S.rate = +t.value; S.min = S.rate < 3 ? 2.3 : 3; $('kmBox').hidden = false; }
  else if (t.name === 'level') { S.alerts = t.value !== '0'; if (S.alerts) S.level = +t.value; $('nud').hidden = !S.alerts; }
  else if (t.name) { S[t.name] = t.value; if (t.name === 'two') { $('side2').hidden = S.two !== 'yes'; if (S.face2 === S.face) { S.face2 = S.face === 90 ? -90 : 90; $('roseBox2').innerHTML = rose('face2'); } } if (t.name === 'has') $('batt').hidden = S.has !== 'yes'; if (t.name === 'pool') $('poolBox').hidden = S.pool !== 'yes'; if (t.name === 'water') $('waterBox').hidden = S.water === 'no'; }
  check(); preview(); });
{ // big sliders: drag anywhere on them, or tap a spot. A vertical swipe still scrolls the page
  let on = null, x0 = 0, moved = false; const set = (w, x) => { const i = w.querySelector('input'), b = w.getBoundingClientRect(), v = +i.min + Math.max(0, Math.min(1, (x - b.left - 18) / (b.width - 36))) * (i.max - i.min); i.value = v; i.dispatchEvent(new Event('input', { bubbles: true })); };
  $('q').addEventListener('pointerdown', e => { on = e.target.closest('.fill'); x0 = e.clientX; moved = false; if (on) try { on.setPointerCapture(e.pointerId); } catch (x) {} });
  $('q').addEventListener('pointermove', e => { if (!on) return; if (!moved && Math.abs(e.clientX - x0) < 5) return; moved = true; set(on, e.clientX); });
  $('q').addEventListener('pointerup', e => { if (on && !moved) set(on, e.clientX); on = null; }); $('q').addEventListener('pointercancel', () => { on = null; });
}
const turnTo = g => { if (!g) return; const side = g.dataset.side, box = $(side === 'face' ? 'roseBox' : 'roseBox2'); S[side] = +g.dataset.face; box.innerHTML = rose(side); box.querySelector(`[data-face="${S[side]}"]`).focus({ focusVisible: false }); preview(); };
$('q').addEventListener('click', e => turnTo(e.target.closest('[data-face]')));
$('q').addEventListener('keydown', e => { const g = e.target.closest && e.target.closest('[data-face]'); if (g && (e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); turnTo(g); } });
$('back').onclick = () => { if (single) { Object.assign(S, JSON.parse(before)); list(); } else ask(at - 1, false); };
$('next').onclick = () => { if (Q[at].id === 'check' && $('made') && $('made').value.trim()) return addCheck(); S.sample = false; if (single) { const roof = ['where', 'roof'].includes(Q[at].id), was = JSON.parse(before); if (S.learn && ['pc', 'kw', 'tilt', 'face', 'two', 'face2', 'part2', 'has'].some(k => was[k] !== S[k])) S.learn = null; // what we learned belonged to the old set-up
    if (['pc', 'kw', 'tilt', 'face', 'two', 'face2', 'part2'].some(k => was[k] !== S[k])) S.checks = [];
    save(roof); list(); } else if (at < STEPS - 1) ask(at + 1, false); else { S.ready = true; $('ask').hidden = true; save(true); home(); } };
function list() { before = JSON.stringify(S); $('ask').hidden = true; $('list').hidden = false; $('testNote').textContent = ''; const groups = [...new Set(Q.map(q => q.group))];
  $('rows').innerHTML = groups.map(g => `<h3>${g}</h3><ol>${Q.map((q, i) => q.group !== g ? '' : q.rows().map(([n, v]) => `<li><button type="button" data-q="${i}"><span>${n}</span><b>${v}</b></button></li>`).join('')).join('')}${g === 'Notifications' && inApp ? '<li><button type="button" class="act" id="test">Send me a test</button></li>' : ''}</ol>`).join('') + (inApp ? '<h3>About</h3><ol><li><button type="button" disabled><span>Weather</span><b>Open-Meteo.com</b></button></li></ol>' : `<h3>More</h3><ol><li><button type="button" class="act" id="again">Clear my answers and start again</button></li><li><a href="${CODE}">How it works, and how to get it on your phone</a></li><li><a href="https://open-meteo.com/">Weather data by Open-Meteo.com</a></li></ol>`);
  if (!inApp) $('listWhy').textContent = S.sample ? 'This is an example home. Change anything here and the times follow.' : 'Change anything here and your times follow. Your answers stay in this browser.'; }
$('rows').onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.id === 'again') { try { localStorage.removeItem('sunder'); } catch (x) {} location.reload(); } else if (b.id === 'test') { tell({ type: 'test' }); $('testNote').textContent = 'Sent. It should arrive in about 5 seconds.'; } else ask(+b.dataset.q, true); };
if (!inApp) { $('code').href = CODE; let gone; $('cal').onclick = () => { const l = W ? Week.plans(W, S, Date.now()).filter(p => p.win && !p.past) : [], n = $('note'); if (l.length) Calendar.save(l, W.saved);
  n.textContent = l.length ? `Downloaded ${l.length} ${l.length === 1 ? 'time' : 'times'}. Open the file to add ${l.length === 1 ? 'it' : 'them'}, with a reminder 15 minutes before. Later days can change, so do this again in a day or two.` : 'There are no charging times to add yet.'; n.hidden = false; clearTimeout(gone); gone = setTimeout(() => { n.hidden = true; }, 9000); }; }
$('change').onclick = list; $('done').onclick = () => { $('list').hidden = true; day = -1; home(); };

// ---------- The curve ----------
// Pale: what the panels make. White: what's left for the car. Yellow: your timer's hours. Dashes: what the car takes.
function hill(svg, p, { top, line = 0, lit = null, foot = 26, ghost = true, now = null, ticks = false }) {
  const w = svg.clientWidth || 390, h = svg.clientHeight || 190, A = 11, B = 41, base = h - foot, X = i => (i - A) / (B - A) * w, Y = v => base - Math.min(1, v / top) * (base - 16);
  const pts = v => { const o = []; for (let i = A - 1; i <= B; i++) o.push([X(i + .5), Y(v[i] || 0)]); return o; };
  const curve = v => { const q = pts(v); let d = `M${q[0][0].toFixed(1)} ${base}L${q[0].map(n => n.toFixed(1)).join(' ')}`; for (let i = 0; i < q.length - 1; i++) { const a = q[Math.max(0, i - 1)], b = q[i], c = q[i + 1], e = q[Math.min(q.length - 1, i + 2)], lim = y => Math.min(base, y); d += `C${(b[0] + (c[0] - a[0]) / 6).toFixed(1)} ${lim(b[1] + (c[1] - a[1]) / 6).toFixed(1)} ${(c[0] - (e[0] - b[0]) / 6).toFixed(1)} ${lim(c[1] - (e[1] - b[1]) / 6).toFixed(1)} ${c[0].toFixed(1)} ${c[1].toFixed(1)}`; } return d + `L${q[q.length - 1][0].toFixed(1)} ${base}Z`; };
  const show = `${p.date} ${lit && lit.from} ${lit && lit.to}`, again = svg.dataset.show === show; svg.dataset.show = show; // only fade in when the day or hours change, not on every redraw
  const id = svg.id || 'pv', x0 = lit ? X(Math.max(A, lit.from)) : 0, x1 = lit ? X(Math.min(B, lit.to)) : 0;
  svg.setAttribute('viewBox', `0 0 ${w} ${h}`); svg.setAttribute('preserveAspectRatio', 'none');
  svg.innerHTML = `<defs><linearGradient id="${id}g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe07a"/><stop offset=".55" stop-color="#ffc933"/><stop offset="1" stop-color="#ff9d2e"/></linearGradient>${lit ? `<clipPath id="${id}c"><rect x="${x0}" y="0" width="${Math.max(0, x1 - x0)}" height="${h}"/></clipPath>` : ''}</defs>
    ${ghost ? `<path d="${curve(p.made)}" fill="#fff" fill-opacity=".16"/>` : ''}<path d="${curve(p.left)}" fill="#fff" fill-opacity=".3"/>${lit ? `<g clip-path="url(#${id}c)"><path class="lit${again ? ' still' : ''}" d="${curve(p.left)}" fill="url(#${id}g)"/></g>` : ''}
    ${line && line < top ? `<path d="M0 ${Y(line)}H${w}" stroke="#fff" stroke-opacity=".85" stroke-width="1.500" stroke-dasharray="2 6" stroke-linecap="round"/><text x="${w - 22}" y="${Y(line) - 8}" text-anchor="end" fill="#fff" font-size="14" font-weight="600">${n1(line)} kW</text>` : ''}
    <rect x="0" y="${base}" width="${w}" height="${foot + 1}" fill="${ticks ? '#0a1738' : 'none'}"/>${ticks ? [[12, '6am'], [24, 'Noon'], [36, '6pm']].map(([i, t]) => `<text x="${X(i) + (i === 12 ? 6 : 0)}" y="${base + 19}" text-anchor="middle" fill="#b9c4e2" font-size="14" font-weight="500">${t}</text>`).join('') : ''}
    ${now !== null && now > A && now < B ? `<path d="M${X(now)} 10V${base}" stroke="#fff" stroke-width="2"/><circle cx="${X(now)}" cy="10" r="5" fill="#fff"/>` : ''}`;
}

// ---------- The main screen ----------
async function save(roof) { if (roof || !W) return fetchIt(); tell({ type: 'save', S }); draw(); await findTimer(); tell({ type: 'save', S }); draw(); }
async function fetchIt() { const t = ++turn; if (!$('home').hidden) draw();
  try { const w = await Live.get(S); if (t !== turn) return; W = w; W.at = Date.now(); stale = false; } catch (e) { if (t !== turn) return; if (!W && !inApp) W = Live.example(); stale = true; }
  tell({ type: 'save', S }); day = -1; draw(); await findTimer(); if (t !== turn) return;
  tell({ type: 'save', S }); draw(); if (!$('guide').hidden) { if (found()) guide(true); else $('guide').hidden = true; } }
let past = null; // last year's sunshine for this roof, kept while the page is open
const found = () => !!S.timer && (S.timer.rough || S.timer.key === Timer.key(S));
async function findTimer() { // only when an answer it depends on has changed
  const key = Timer.key(S); if (!W || (S.timer && S.timer.key === key)) return; const roof = Live.urls(S).join(), was = S.timer; let t;
  try { if (!past || past.roof !== roof) past = { roof, days: await Timer.past(S) }; if (Timer.key(S) !== key) return findTimer(); await new Promise(r => setTimeout(r, 30)); t = { ...Timer.pick(past.days, S), key }; } // the pause lets the screen draw first
  catch (e) { if (Timer.key(S) !== key) return findTimer(); t = { ...Timer.pick(W.days, S), key: '', rough: true }; } // no history, so use this week and try again next time
  S.moved = !S.sample && !!was && !was.sample && (S.moved || !Timer.same(was, t)); S.timer = { ...t, sample: !!S.sample };
}
function home() { $('home').hidden = false; draw(); }
let whyDay = -1; // the day whose "how sure" explanation is open
function draw() {
  if (!S.ready) return; const late = $('late'); late.hidden = !W || !(stale || W.saved); if (W) late.textContent = W.saved ? 'Example only. The live forecast didn\'t load, so this is a roof in Melbourne on 28 December 2026.' : 'We couldn\'t get a new forecast. This is the last one we had.';
  $('spot').textContent = W && W.saved ? 'Melbourne example' : S.sample ? 'Example home, Brunswick' : POSTCODES[S.pc] ? POSTCODES[S.pc].name : '';
  if (!W || !found()) { $('nm').textContent = ''; $('big').className = 'txt'; $('big').textContent = W ? 'Finding your timer' : stale ? 'No forecast' : 'Checking the sun'; $('when').textContent = W ? 'We\'re trying every timer on last year\'s sun.' : stale ? 'We can\'t reach the forecast. Check your connection.' : ''; $('hill').innerHTML = $('facts').innerHTML = $('tip').innerHTML = $('more').innerHTML = $('days').innerHTML = ''; $('how').hidden = $('nx').hidden = $('chk').hidden = $('why').hidden = $('sure').hidden = true; return; }
  const now = Date.now(), T = S.timer, l = Week.plans(W, S, now), { first, i: start1 } = Week.next(l); if (day < first) day = start1; let next = -1;
  const p = l[day], w = p.win, hour = new Date(now + W.off * 1000).getUTCHours(), top = Math.max(T.kw * 1.25, ...l.map(x => Math.max(...x.made))) * 1.03, half = (now + W.off * 1000 - p.date) / 18e5, km = x => Math.round(x.km / 5) * 5, name = i => Week.weekday(l[i].date);
  $('home').dataset.sky = !w ? 'grey' : !W.saved && (hour < 6 || hour >= 20) ? 'night' : 'day'; $('nm').textContent = Week.name(p, day); $('big').className = w ? '' : 'txt'; $('facts').innerHTML = $('more').innerHTML = $('tip').textContent = '';
  const speed = CarSpeed(CARS.find(c => c.id === S.car) || CARS[CARS.length - 1], Timer.win(T, S.rate), S.rate).say;
  if (w) { const from = Week.real(W, p.date, w.from) - now, end = Week.real(W, p.date, w.to) - now, dur = ms => { const h = ms / 36e5; return h < 1 ? `${Math.max(1, Math.round(h * 60))} minutes` : h < 1.75 ? 'about an hour' : `${Math.round(h)} hours`; };
    $('big').innerHTML = `${big(w.from)}<i>to</i>${big(w.to)}`; $('when').textContent = !W.saved && end < 0 ? 'Finished for today' : p.dull ? 'Not much sun, but no better day soon' : !W.saved && from <= 0 ? `On now, ${dur(end)} left` : 'Your timer, same every day';
    $('facts').innerHTML = [[`${n1(w.sun)} kWh`, 'of spare sun'], [`${km(w)} km`, 'of driving'], [`${Math.round(Math.min(1, w.share) * 100)}%`, 'from solar']].map(([v, t]) => `<div><dt>${t}</dt><dd>${v}</dd></div>`).join('');
  } else if (p.skip) { next = p.better; $('big').textContent = 'Skip it'; $('when').textContent = `Leave the car unplugged. ${name(next)} looks better.`; $('tip').textContent = 'If you need the range, plug in anyway.'; }
  else { next = l.findIndex((x, i) => i > day && x.win); $('big').textContent = 'Car\'s out'; $('when').textContent = 'You said it\'s not home around midday.'; }
  if (next > 0) $('nx').textContent = `${p.skip ? 'See' : 'Next is'} ${name(next)}`;
  if (w) { $('tip').textContent = S.moved ? 'Your timer changed. Set your car again.' : T.rough ? 'This is a rough timer from this week\'s forecast. We\'ll check it against last year\'s sun next time.' : ''; if (!T.rough) $('more').innerHTML = `<div><dt>Your driving on solar over a year</dt><dd>About ${Math.round(T.share * 20) * 5}%</dd></div>`; }
  $('nx').hidden = next < 0; $('why').hidden = p.away || p.of !== 3; if ($('why').hidden || whyDay !== day) whyDay = -1;
  $('home').classList.toggle('told', whyDay === day); $('why').innerHTML = whyDay === day ? 'Got it' : `${Week.sure(p)}<i aria-hidden="true">?</i>`; $('why').setAttribute('aria-expanded', String(whyDay === day)); $('sure').hidden = whyDay !== day; $('sure').textContent = whyDay === day ? Week.why(p) : '';
  const most = Math.max(1, ...l.map(x => x.win ? x.win.sun : 0));
  $('days').innerHTML = l.map((x, i) => i < first ? '' : `<li><button type="button" data-d="${i}" aria-pressed="${i === day}" aria-label="${Week.name(x, i)}, ${x.win ? `${n1(x.win.sun)} kWh of spare sun` : x.away ? 'car is out' : 'skip'}"><span class="col"><i style="height:${x.win ? Math.max(6, x.win.sun / most * 100) : 0}%"></i></span>${Week.weekday(x.date).slice(0, 3)}<em>${x.win ? `${n1(x.win.sun)} kWh` : x.away ? 'Out' : 'Skip'}</em></button></li>`).join('');
  $('how').hidden = !w; $('how').textContent = S.car && S.car !== 'other' ? `Set my ${CARS.find(c => c.id === S.car).name}` : 'Set my car'; if (speed !== 'Full speed') $('how').textContent += / max$/.test(speed) ? `, ${speed}` : ` to ${speed}`; $('chk').hidden = !w || S.sample || W.saved || S.checks.length >= Check.NEED || !!(S.learn && S.learn.gain);
  hill($('hill'), p, { top, line: T.kw, lit: w, now: W.saved ? null : half, ticks: true }); $('hill').setAttribute('aria-label', w ? `Spare sun through the day. Your timer runs from ${clock(w.from)} to ${clock(w.to)}.` : `Spare sun through the day. It peaks at ${n1(Math.max(...p.left))} kW.`); // last, once the text has settled and we know how much room is left
}
const openGuide = () => { if (!found()) return; if (S.moved) { S.moved = false; tell({ type: 'save', S }); draw(); } $('guide').hidden = false; guide(); $('guide').querySelector('h2').focus({ preventScroll: true }); };
$('how').onclick = openGuide;
$('chk').onclick = () => { before = JSON.stringify(S); ask(Q.findIndex(q => q.id === 'check'), true); };
$('run').onclick = () => { const win = Timer.win(S.timer, S.rate), text = handOver({ date: Week.plans(W, S, Date.now())[day].date, win }, CarSpeed(CARS.find(c => c.id === S.car) || CARS[CARS.length - 1], win, S.rate).say); if (inApp) tell({ type: 'shortcut', text }); else location.href = shortcutLink(text); };
$('gDone').onclick = () => { $('guide').hidden = true; $('how').focus({ preventScroll: true }); };
$('makes').addEventListener('change', e => { S.car = e.target.value; tell({ type: 'save', S }); guide(true); draw(); });
function guide(keep) { // how to set this car's timer
  const win = Timer.win(S.timer, S.rate), car = CARS.find(c => c.id === S.car), li = l => `<ol>${l.map(t => `<li>${t.replace(/ > /g, ' <span aria-label="then">›</span> ')}</li>`).join('')}</ol>`;
  if (!keep) $('makes').innerHTML = CARS.map(c => `<label><input type="radio" name="car" value="${c.id}" ${c.id === S.car ? 'checked' : ''}><span>${c.name}</span></label>`).join('');
  const v = CarSpeed(car || CARS[CARS.length - 1], win, S.rate); $('gRun').hidden = W.saved || !(inApp || /iPhone|iPad/.test(navigator.userAgent));
  $('gDay').textContent = `${S.sample || W.saved ? 'This is for the example home. ' : ''}Set it once and leave it on. On days we say to skip, just don\'t plug in.`; $('gSet').innerHTML = [['Start', clock(win.from)], ['Stop', clock(win.to)], ['Speed', v.say]].map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('');
  $('gSteps').innerHTML = `<p class="why">${v.why}</p>` + (!car ? '' : `<h3>Set the time</h3>${li(car.time)}<h3>Set the speed</h3>${li(car.speed)}${car.note ? `<p class="heads">${car.note}</p>` : ''}
    <p class="why">Use the car's timer or the charger's timer, not both. If they disagree, the car may not charge.</p>
    ${car.source ? `<p class="why src">${car.from === 'maker' ? 'From' : 'Less certain. From'} ${inApp ? car.source : `<a href="${car.url}">${car.source}</a>`}. Menus change with updates, and we haven't tried this in the car.</p>` : ''}`);
}
$('why').onclick = () => { whyDay = whyDay === day ? -1 : day; draw(); };
$('nx').onclick = () => { const l = Week.plans(W, S, Date.now()), i = l.findIndex((x, i) => i > day && x.win); if (i < 0) return; day = i; draw(); $('days').querySelector(`[data-d="${day}"]`).focus({ preventScroll: true }); };
$('days').onclick = e => { const b = e.target.closest('button'); if (!b) return; day = +b.dataset.d; draw(); $('days').querySelector(`[data-d="${day}"]`).focus({ preventScroll: true }); };
const room = () => { const bars = getComputedStyle($('foot0')), left = $('app').clientHeight - parseFloat(bars.paddingTop) - parseFloat(bars.paddingBottom); document.documentElement.classList.toggle('tight', left < 740); }; room(); // foot0 is an invisible ruler that measures the phone's bars
addEventListener('resize', () => { room(); draw(); if (!$('ask').hidden) preview(); }); setInterval(() => { if (!$('home').hidden && $('list').hidden && $('ask').hidden) draw(); }, 6e4);
if (S.ready) { home(); if (START.open === 'guide' && W && found()) openGuide(); fetchIt(); } // a widget or notification can open straight on the car's settings
else ask(0, false);
