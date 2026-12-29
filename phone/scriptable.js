// PHONE: the part that talks to the iPhone through Scriptable. It saves your answers, queues notifications and draws the widget.
const RUN = URLScheme.forRunningScript(), files = FileManager.local(), SAVED = files.joinPath(files.documentsDirectory(), 'sunder.json');
const readSaved = () => { try { return files.fileExists(SAVED) ? JSON.parse(files.readString(SAVED)) : {}; } catch (e) { return {}; } };
const save = x => files.writeString(SAVED, JSON.stringify(x));
let box = readSaved(); // { S: your answers, W: the last forecast, mem: what we've already told you }

async function ping({ id, at, title, body }) { const n = new Notification(); n.identifier = id; n.title = title; n.body = body; n.sound = 'default'; n.threadIdentifier = 'plug-in'; n.openURL = RUN; n.setTriggerDate(new Date(at)); await n.schedule(); }
async function queue(looking) { // clear what we'd queued before and queue it again from the newest forecast
  const { out, mem } = Notify.decide(box.W, box.S, Date.now(), box.mem, looking), old = (await Notification.allPending()).map(n => n.identifier).filter(id => /^plug-(eve|morn|start)-/.test(id));
  if (old.length) await Notification.removePending(old); for (const n of out) await ping(n); box.mem = mem; save(box);
}
const roof = S => [S.la, S.lo, S.tilt, S.face].join();
async function refresh() { // asks for a new forecast at most every half hour, or straight away if the roof has changed
  if (box.W && box.roof === roof(box.S) && Date.now() - (box.W.at || 0) < 18e5) return;
  const key = roof(box.S); try { const r = new Request(Live.url(box.S)); r.timeoutInterval = 15; const W = Live.read(await r.loadJSON()); W.at = Date.now(); box.W = W; box.roof = key; save(box); } catch (e) { console.log('No new forecast: ' + e); if (box.roof !== key) { box.W = null; save(box); } } // never use the old roof's forecast for a new one
}

// ---------- The app ----------
async function hear(m) { // news from the screens
  if (m.type === 'test') return ping({ id: 'plug-test', at: Date.now() + 5e3, title: 'Plug in tomorrow, 9:30am to 5:30pm', body: 'This is a test. Real ones look like this.' });
  if (m.type !== 'save') return; const changed = JSON.stringify(m.S) !== JSON.stringify(box.S); box.S = m.S; save(box); if (!box.S.ready) return;
  await refresh(); if (!box.W) return; if (changed && box.mem) box.mem = Notify.changed(box.W, box.S, Date.now(), box.mem); await queue(true);
}
async function app() { // load, show, then only listen. Calling evaluateJavaScript while the screen opens can leave it black
  const view = new WebView(), DOOR = 'https://sunder.invalid/', boot = `window.BOOT=${JSON.stringify({ S: box.S, W: box.W }).replace(/</g, '\\u003c')};`; let work = Promise.resolve();
  view.shouldAllowRequest = r => { if (!r.url.startsWith(DOOR)) return true; try { const m = JSON.parse(decodeURIComponent(r.url.slice(DOOR.length))); work = work.then(() => hear(m)).catch(e => console.log('Something went wrong: ' + e)); } catch (e) { console.log('Could not read that: ' + e); } return false; };
  await view.loadHTML(PAGE.replace('/*BOOT*/', () => boot)); await view.present(true); await work;
}

// ---------- The widget ----------
const c = (hex, a = 1) => new Color(hex, a), WHITE = c('#ffffff'), PALE = c('#ffffff', .82);
const put = (to, t, size, weight = 'bold', col = WHITE) => { const x = to.addText(t); x.font = Font[weight + 'SystemFont'](size); x.textColor = col; x.lineLimit = 1; x.minimumScaleFactor = .6; return x; };
function next() { const l = Week.plans(box.W, box.S, Date.now()), first = Math.max(0, l[0].now); let i = l.findIndex(p => p.win && !p.past && p.agree >= 2); if (i < 0) i = l.findIndex(p => p.win && !p.past); return { l, first, i, p: l[i] }; }
const short = w => `${Week.clock(w.from)} – ${Week.clock(w.to)}`, how = p => p.of < 3 ? '' : p.agree === 3 ? '9 in 10 sure' : p.agree === 2 ? '6 in 10 sure' : 'Not sure yet';
const speed = p => { const v = CarSpeed(CARS.find(x => x.id === box.S.car) || CARS[CARS.length - 1], p.win, box.S.rate).say; return v === 'Full speed' ? `About ${Math.max(5, Math.round(p.win.km / 5) * 5)} km` : `Set to ${v}`; }; // what to set the car to. If it can go flat out, how far that gets you is more use
const mix = (a, b, t) => '#' + [1, 3, 5].map(k => Math.round(parseInt(a.slice(k, k + 2), 16) * (1 - t) + parseInt(b.slice(k, k + 2), 16) * t).toString(16).padStart(2, '0')).join('');
const paper = (W, H) => { const d = new DrawContext(); d.size = new Size(W, H); d.opaque = false; d.respectScreenScale = true; return d; };
function back(W, H, [a, b]) { const d = paper(W, H); for (let y = 0; y < H; y += 2) { d.setFillColor(c(mix(a, b, y / H))); d.fillRect(new Rect(0, y, W, 2)); } return d.getImage(); }
function bar(W, H, win, dark) { // 6am to 8pm, with the hours worth charging filled in. Large widget only
  const d = paper(W, H), X = i => Math.max(0, Math.min(1, (i - 12) / 28)) * W, pill = (x, w, col) => { const q = new Path(); q.addRoundedRect(new Rect(x, 0, w, H), H / 2, H / 2); d.addPath(q); d.setFillColor(col); d.fillPath(); };
  pill(0, W, dark ? c('#0a1738', .14) : c('#ffffff', .2)); if (win) pill(X(win.from), X(win.to) - X(win.from), c(dark ? '#0a1738' : '#ffc933')); return d.getImage();
}
const LOOK = { now: ['#ffd863', '#ffb52e'], next: ['#1746d8', '#4c86f5'], none: ['#44526f', '#6c7b9a'] }; // the colour alone tells you: yellow means plug in now
function widget(kind) {
  const w = new ListWidget(), lock = /^accessory/.test(kind); w.url = RUN; w.refreshAfterDate = new Date(Date.now() + 45 * 6e4);
  if (!box.S || !box.S.ready || !box.W) { const t = box.S && box.S.ready ? 'Checking the sun' : 'Tap to set up'; if (lock) { w.addText(t); return w; } w.backgroundColor = c('#1d56f0'); put(w, 'SunDER', 15); w.addSpacer(4); put(w, t, 13, 'regular', PALE); return w; }
  const n = next(), p = n.p, today = n.i === n.first, day = p && (today ? 'Today' : Week.weekday(p.date).slice(0, 3));
  if (kind === 'accessoryInline') { w.addText(p ? `Plug in ${today ? '' : day + ' '}${short(p.win)}` : 'No solar window'); return w; }
  if (kind === 'accessoryCircular') { w.addAccessoryWidgetBackground = true; for (const draw of [r => { const i = r.addImage(SFSymbol.named('sun.max.fill').image); i.imageSize = new Size(19, 19); i.tintColor = WHITE; }, r => put(r, p ? (today ? Week.clock(p.win.from) : day) : 'None', 12, 'semibold')]) { const r = w.addStack(); r.addSpacer(); draw(r); r.addSpacer(); } return w; }
  if (kind === 'accessoryRectangular') { put(w, p ? Week.name(p, n.i) : 'No solar window', 13, 'semibold'); if (p) { put(w, short(p.win), 17); put(w, speed(p), 13, 'regular', PALE); } return w; }
  // Home Screen: when to plug in, what to set, and the days after that
  const wide = kind !== 'small', big = kind === 'large' || kind === 'extraLarge', on = !!(p && p.on), ink = on ? c('#0a1738') : WHITE, soft = on ? c('#0a1738', .85) : PALE;
  if (p) { const turn = Week.real(box.W, p.date, on ? p.win.to : p.win.from) + 3e4; if (turn > Date.now()) w.refreshAfterDate = new Date(Math.min(turn, Date.now() + 45 * 6e4)); } // so it changes colour as close to the hour as iOS allows
  w.backgroundImage = back(wide ? 340 : 160, big ? 356 : 160, LOOK[on ? 'now' : p ? 'next' : 'none']); w.setPadding(15, 16, 14, 16);
  const main = to => { put(to, on ? 'Plug in now' : p ? Week.name(p, n.i) : 'This week', 14, 'semibold', soft); to.addSpacer(1); if (p) { put(to, on ? 'until' : Week.clock(p.win.from), 25, 'bold', ink); put(to, (on ? '' : 'to ') + Week.clock(p.win.to), 25, 'bold', ink); } else put(to, 'No window', 22, 'bold', ink); to.addSpacer(big ? 5 : null); if (p) { put(to, speed(p), 14, 'semibold', ink); if (how(p)) put(to, how(p), 13, 'regular', soft); } else put(to, 'Use cheap hours', 13, 'regular', soft); };
  const days = n.l.map((d, i) => ({ d, i })).filter(({ i }) => i >= n.first && i !== n.i && !n.l[i].past), says = d => d.win ? short(d.win) : d.away ? 'Car\'s out' : 'No window', title = (d, i) => i === n.first ? 'Today' : Week.weekday(d.date).slice(0, 3);
  if (!wide) { main(w); return w; }
  if (big) { main(w); w.addSpacer(); for (const { d, i } of days.slice(0, 6)) { const r = w.addStack(); r.centerAlignContent(); const a = r.addStack(); a.size = new Size(48, 24); a.centerAlignContent(); put(a, title(d, i), 14, 'semibold', ink); a.addSpacer(); const m = r.addImage(bar(118, 9, d.win, on)); m.imageSize = new Size(118, 9); r.addSpacer(); put(r, says(d), 13, 'regular', ink); w.addSpacer(3); } return w; }
  const row = w.addStack(), left = row.addStack(); row.layoutHorizontally(); left.layoutVertically(); main(left); row.addSpacer(); const list = row.addStack(); list.layoutVertically();
  for (const { d, i } of days.slice(0, 5)) { const r = list.addStack(); r.size = new Size(158, 24); r.centerAlignContent(); put(r, title(d, i), 13, 'semibold', ink); r.addSpacer(); put(r, says(d), 13, 'regular', d.win ? ink : soft); }
  return w;
}
if (config.runsInWidget) { if (box.S && box.S.ready) { await refresh(); if (box.W) await queue(false); } Script.setWidget(widget(config.widgetFamily)); }
else await app();
Script.complete();
