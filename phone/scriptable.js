// PHONE: the part that talks to the iPhone through Scriptable. It saves your answers, queues notifications and draws the widget.
const RUN = URLScheme.forRunningScript(), GUIDE = RUN + (RUN.includes('?') ? '&' : '?') + 'open=guide', // GUIDE opens straight on what to set the car to
  files = FileManager.local(), SAVED = files.joinPath(files.documentsDirectory(), 'sunder.json');
const readSaved = () => { try { return files.fileExists(SAVED) ? JSON.parse(files.readString(SAVED)) : {}; } catch (e) { return {}; } };
const save = x => files.writeString(SAVED, JSON.stringify(x));
let box = readSaved(); // { S: your answers, W: the last forecast, mem: what we've already told you }

async function ping({ id, at, title, body }) { const n = new Notification(); n.identifier = id; n.title = title; n.body = body; n.sound = 'default'; n.threadIdentifier = 'plug-in'; n.openURL = id === 'plug-test' ? RUN : GUIDE; n.setTriggerDate(new Date(at)); await n.schedule(); }
async function queue(looking) { // clear what we'd queued before and queue it again from the newest forecast
  const { out, mem } = Notify.decide(box.W, box.S, Date.now(), box.mem, looking), old = (await Notification.allPending()).map(n => n.identifier).filter(id => /^plug-(eve|morn|start)-/.test(id));
  if (old.length) await Notification.removePending(old); for (const n of out) await ping(n); box.mem = mem; save(box);
}
const roof = S => [S.la, S.lo, S.tilt, ...Live.sides(S)].join();
async function refresh() { // asks for a new forecast at most every half hour, or straight away if the roof has changed
  if (box.W && box.roof === roof(box.S) && Date.now() - (box.W.at || 0) < 18e5) return;
  const key = roof(box.S); try { const js = await Promise.all(Live.urls(box.S).map(u => { const r = new Request(u); r.timeoutInterval = 15; return r.loadJSON(); })), W = Live.read(Live.blend(js, box.S)); W.at = Date.now(); box.W = W; box.roof = key; save(box); } catch (e) { console.log('No new forecast: ' + e); if (box.roof !== key) { box.W = null; save(box); } } // never use the old roof's forecast for a new one
}

// ---------- The app ----------
async function hear(m) { // news from the screens
  if (m.type === 'test') return ping({ id: 'plug-test', at: Date.now() + 5e3, title: 'Plug in tomorrow, 9:30am to 5:30pm', body: 'This is a test. Real ones look like this.' });
  if (m.type === 'shortcut') return Safari.open(shortcutLink(String(m.text)));
  if (m.type !== 'save') return; const changed = JSON.stringify(m.S) !== JSON.stringify(box.S); box.S = m.S; save(box); if (!box.S.ready) return;
  await refresh(); if (!box.W) return; if (changed && box.mem) box.mem = Notify.changed(box.W, box.S, Date.now(), box.mem); await queue(true);
}
async function app() { // load, show, then only listen. Calling evaluateJavaScript while the screen opens can leave it black
  const view = new WebView(), DOOR = 'https://sunder.invalid/', boot = `window.BOOT=${JSON.stringify({ S: box.S, W: box.W, open: (args.queryParameters || {}).open }).replace(/</g, '\\u003c')};`; let work = Promise.resolve();
  view.shouldAllowRequest = r => { if (!r.url.startsWith(DOOR)) return true; try { const m = JSON.parse(decodeURIComponent(r.url.slice(DOOR.length))); work = work.then(() => hear(m)).catch(e => console.log('Something went wrong: ' + e)); } catch (e) { console.log('Could not read that: ' + e); } return false; };
  await view.loadHTML(PAGE.replace('/*BOOT*/', () => boot)); await view.present(true); await work;
}

// ---------- The widget ----------
const c = (hex, a = 1) => new Color(hex, a), WHITE = c('#ffffff'), PALE = c('#ffffff', .82);
const put = (to, t, size, weight = 'bold', col = WHITE) => { const x = to.addText(t); x.font = Font[weight + 'SystemFont'](size); x.textColor = col; x.lineLimit = 1; x.minimumScaleFactor = .6; return x; };
function next() { const l = Week.plans(box.W, box.S, Date.now()), first = Math.max(0, l[0].now); let i = l.findIndex(p => p.win && !p.past && p.agree >= 2); if (i < 0) i = l.findIndex(p => p.win && !p.past); return { l, first, i, p: l[i] }; }
const short = w => `${Week.clock(w.from)} – ${Week.clock(w.to)}`, how = Week.sure;
const speed = p => { const v = CarSpeed(CARS.find(x => x.id === box.S.car) || CARS[CARS.length - 1], p.win, box.S.rate).say; return v === 'Full speed' ? `About ${Math.max(5, Math.round(p.win.km / 5) * 5)} km` : `Set to ${v}`; }; // what to set the car to. If it can go flat out, how far that gets you is more use
const mix = (a, b, t) => '#' + [1, 3, 5].map(k => Math.round(parseInt(a.slice(k, k + 2), 16) * (1 - t) + parseInt(b.slice(k, k + 2), 16) * t).toString(16).padStart(2, '0')).join('');
const paper = (W, H) => { const d = new DrawContext(); d.size = new Size(W, H); d.opaque = false; d.respectScreenScale = true; return d; };
function back(W, H, [a, b]) { const d = paper(W, H); for (let y = 0; y < H; y += 2) { d.setFillColor(c(mix(a, b, y / H))); d.fillRect(new Rect(0, y, W, 2)); } return d.getImage(); }
function bar(W, H, win, dark, now = null) { // the day from 5am to 7pm, so noon is in the middle, with the hours worth charging filled in and a line for now
  const tall = H + 6, d = paper(W, tall), X = i => Math.max(0, Math.min(1, (i - 10) / 28)) * W, pill = (x, y, w, h, col) => { const q = new Path(), r = Math.min(w, h) / 2; q.addRoundedRect(new Rect(x, y, w, h), r, r); d.addPath(q); d.setFillColor(col); d.fillPath(); };
  pill(0, 3, W, H, dark ? c('#0a1738', .16) : c('#ffffff', .22)); if (win) pill(X(win.from), 3, X(win.to) - X(win.from), H, c(dark ? '#0a1738' : '#ffc933'));
  if (now !== null && now > 10 && now < 38) { const x = Math.max(1.5, Math.min(W - 1.5, X(now))); pill(x - 2.5, 0, 5, tall, c(dark ? '#ffc040' : '#2f68e6')); pill(x - 1.25, 0, 2.5, tall, c(dark ? '#0a1738' : '#ffffff')); } return d.getImage();
}
const LOOK = { now: ['#ffd863', '#ffb52e'], next: ['#1746d8', '#4c86f5'], none: ['#44526f', '#6c7b9a'] }; // the colour alone tells you: yellow means plug in now
function widget(kind) {
  const w = new ListWidget(), lock = /^accessory/.test(kind); w.url = GUIDE; w.refreshAfterDate = new Date(Date.now() + 45 * 6e4);
  if (!box.S || !box.S.ready || !box.W) { const t = box.S && box.S.ready ? 'Checking the sun' : 'Tap to set up'; if (lock) { w.addText(t); return w; } w.backgroundColor = c('#1d56f0'); put(w, 'SunDER', 15); w.addSpacer(4); put(w, t, 13, 'regular', PALE); return w; }
  const n = next(), p = n.p; if (!p) w.url = RUN; const half = (Date.now() + box.W.off * 1000 - n.l[n.first].date) / 18e5, today = n.i === n.first, day = p && (today ? 'Today' : Week.weekday(p.date).slice(0, 3));
  if (kind === 'accessoryInline') { w.addText(p ? `Plug in ${today ? '' : day + ' '}${short(p.win)}` : 'No solar window'); return w; }
  if (kind === 'accessoryCircular') { w.addAccessoryWidgetBackground = true; for (const draw of [r => { const i = r.addImage(SFSymbol.named('sun.max.fill').image); i.imageSize = new Size(19, 19); i.tintColor = WHITE; }, r => put(r, p ? (today ? Week.clock(p.win.from) : day) : 'None', 12, 'semibold')]) { const r = w.addStack(); r.addSpacer(); draw(r); r.addSpacer(); } return w; }
  if (kind === 'accessoryRectangular') { put(w, p ? Week.name(p, n.i) : 'No solar window', 13, 'semibold'); if (p) { put(w, short(p.win), 17); put(w, speed(p), 13, 'regular', PALE); } return w; }
  // Home Screen: when to plug in, what to set, and the days after that
  const wide = kind !== 'small', big = kind === 'large' || kind === 'extraLarge', on = !!(p && p.on), ink = on ? c('#0a1738') : WHITE, soft = on ? c('#0a1738', .85) : PALE;
  if (p) { const turn = Week.real(box.W, p.date, on ? p.win.to : p.win.from) + 3e4; if (turn > Date.now()) w.refreshAfterDate = new Date(Math.min(turn, Date.now() + 45 * 6e4)); } // so it changes colour as close to the hour as iOS allows
  w.backgroundImage = back(wide ? 340 : 160, big ? 356 : 160, LOOK[on ? 'now' : p ? 'next' : 'none']); w.setPadding(big ? 15 : 12, 16, big ? 14 : 12, 16);
  const main = to => { put(to, on ? 'Plug in now' : p ? Week.name(p, n.i) : 'This week', 14, 'semibold', soft); to.addSpacer(1); if (p) { put(to, on ? 'until' : Week.clock(p.win.from), 25, 'bold', ink); put(to, (on ? '' : 'to ') + Week.clock(p.win.to), 25, 'bold', ink); } else put(to, 'No window', 22, 'bold', ink); if (big && p) { to.addSpacer(3); picture(to, 166, 9, p, n.i); } to.addSpacer(big ? 5 : null); if (p) { put(to, speed(p), 14, 'semibold', ink); if (how(p)) put(to, how(p), 13, 'regular', soft); } else put(to, 'Use cheap hours', 13, 'regular', soft); };
  const days = n.l.map((d, i) => ({ d, i })).filter(({ i }) => i >= n.first && i !== n.i && !n.l[i].past), says = d => d.win ? short(d.win) : d.away ? 'Car\'s out' : 'No window', title = (d, i) => i === n.first ? 'Today' : Week.weekday(d.date).slice(0, 3);
  const picture = (to, W, H, d, i) => { const m = to.addImage(bar(W, H, d.win, on, i === n.first ? half : null)); m.imageSize = new Size(W, H + 6); };
  if (!wide) { // small: one answer, and where it sits in the day. Tapping it opens what to set the car to
    put(w, on ? 'Plug in now' : p ? Week.name(p, n.i) : 'This week', 14, 'semibold', soft); if (!p) { put(w, 'No window', 22, 'bold', ink); w.addSpacer(); put(w, 'Use cheap hours', 13, 'regular', soft); return w; }
    put(w, on ? 'until' : Week.clock(p.win.from), 23, 'bold', ink); put(w, (on ? '' : 'to ') + Week.clock(p.win.to), 23, 'bold', ink); w.addSpacer(3); picture(w, 116, 9, p, n.i); w.addSpacer(); put(w, speed(p), 13, 'semibold', ink); if (how(p)) put(w, how(p), 12, 'regular', soft); return w;
  }
  if (big) { main(w); w.addSpacer(); for (const { d, i } of days.slice(0, 6)) { const r = w.addStack(); r.centerAlignContent(); const a = r.addStack(); a.size = new Size(48, 24); a.centerAlignContent(); put(a, title(d, i), 14, 'semibold', ink); a.addSpacer(); const m = r.addImage(bar(118, 9, d.win, on, i === n.first ? half : null)); m.imageSize = new Size(118, 15); r.addSpacer(8); put(r, says(d), 13, 'regular', ink); w.addSpacer(2); } return w; }
  // Medium: the next window and a button on the left, and the next four days lined up by the clock on the right
  const row = w.addStack(), left = row.addStack(); row.layoutHorizontally(); left.layoutVertically(); left.size = new Size(124, 0);
  put(left, on ? 'Plug in now' : p ? Week.name(p, n.i) : 'This week', 14, 'semibold', soft); if (p) { put(left, on ? 'until' : Week.clock(p.win.from), 23, 'bold', ink); put(left, (on ? '' : 'to ') + Week.clock(p.win.to), 23, 'bold', ink); put(left, speed(p), 13, 'semibold', ink); } else { put(left, 'No window', 22, 'bold', ink); put(left, 'Use cheap hours', 13, 'regular', soft); } left.addSpacer(7);
  if (p) { const go = left.addStack(); go.url = GUIDE; go.backgroundColor = c(on ? '#0a1738' : '#ffc933'); go.cornerRadius = 14; go.setPadding(5, 14, 5, 14); put(go, 'Set my car', 13, 'semibold', c(on ? '#ffffff' : '#0a1738')); }
  row.addSpacer(); const list = row.addStack(); list.layoutVertically();
  const axis = list.addStack(); axis.size = new Size(166, 13); axis.addSpacer(38); put(axis, '5am', 10, 'regular', soft); axis.addSpacer(); put(axis, 'noon', 10, 'regular', soft); axis.addSpacer(); put(axis, '7pm', 10, 'regular', soft); axis.addSpacer(52);
  const shown = n.l.map((d, i) => ({ d, i })).filter(({ d, i }) => i >= n.first && !(d.past && i === n.first)).slice(0, 4);
  for (const { d, i } of shown) { const r = list.addStack(); r.size = new Size(166, 22); r.centerAlignContent(); const a = r.addStack(); a.size = new Size(38, 20); a.centerAlignContent(); put(a, i === n.first ? 'Today' : Week.weekday(d.date).slice(0, 3), 12, 'semibold', ink); a.addSpacer(); picture(r, 76, 8, d, i); r.addSpacer(); put(r, d.win ? Week.clock(d.win.from) : d.away ? 'Out' : 'None', 12, 'regular', d.win ? ink : soft); }
  if (p && how(p)) { list.addSpacer(); const s = list.addStack(); s.size = new Size(166, 14); s.addSpacer(38); put(s, how(p), 11, 'regular', soft); s.addSpacer(); }
  return w;
}
if (config.runsInWidget) { if (box.S && box.S.ready) { await refresh(); if (box.W) await queue(false); } Script.setWidget(widget(config.widgetFamily)); }
else await app();
Script.complete();
