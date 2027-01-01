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
  if (m.type === 'test') return ping({ id: 'plug-test', at: Date.now() + 5e3, title: 'Leave the car unplugged tomorrow', body: 'This is only a test, so ignore it. Real ones look like this.' });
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
function next() { const l = Week.plans(box.W, box.S, Date.now()), { first, i } = Week.next(l); return { l, first, i, p: l[i] }; }
const short = w => `${Week.clock(w.from)} – ${Week.clock(w.to)}`, how = p => p.away ? '' : Week.sure(p);
const speed = p => { if (p.dull) return 'Not much sun'; const v = CarSpeed(CARS.find(x => x.id === box.S.car) || CARS[CARS.length - 1], Timer.win(box.S.timer, box.S.rate), box.S.rate).say; return v === 'Full speed' ? `About ${Math.round(p.win.km / 5) * 5} km` : `Set to ${v}`; }; // what to set the car to. If it can go flat out, how far that gets you is more use
const mix = (a, b, t) => '#' + [1, 3, 5].map(k => Math.round(parseInt(a.slice(k, k + 2), 16) * (1 - t) + parseInt(b.slice(k, k + 2), 16) * t).toString(16).padStart(2, '0')).join('');
const paper = (W, H) => { const d = new DrawContext(); d.size = new Size(W, H); d.opaque = false; d.respectScreenScale = true; return d; };
function back(W, H, [a, b]) { const d = paper(W, H); for (let y = 0; y < H; y += 2) { d.setFillColor(c(mix(a, b, y / H))); d.fillRect(new Rect(0, y, W, 2)); } return d.getImage(); }
function bar(W, H, win, dark, now = null) { // the day from 5am to 7pm, so noon is in the middle, with the hours worth charging filled in and a line for now
  const tall = H + 6, d = paper(W, tall), X = i => Math.max(0, Math.min(1, (i - 10) / 28)) * W, pill = (x, y, w, h, col) => { const q = new Path(), r = Math.min(w, h) / 2; q.addRoundedRect(new Rect(x, y, w, h), r, r); d.addPath(q); d.setFillColor(col); d.fillPath(); };
  pill(0, 3, W, H, dark ? c('#0a1738', .16) : c('#ffffff', .22)); if (win) pill(X(win.from), 3, X(win.to) - X(win.from), H, c(dark ? '#0a1738' : '#ffc933'));
  if (now !== null && now > 10 && now < 38) { const x = Math.max(1.5, Math.min(W - 1.5, X(now))); pill(x - 2.5, 0, 5, tall, c(dark ? '#ffc040' : '#2f68e6')); pill(x - 1.25, 0, 2.5, tall, c(dark ? '#0a1738' : '#ffffff')); } return d.getImage();
}
const level = (W, H, share, dark) => { const d = paper(W, H), pill = (w, col) => { const q = new Path(); q.addRoundedRect(new Rect(0, 0, w, H), H / 2, H / 2); d.addPath(q); d.setFillColor(col); d.fillPath(); }; pill(W, dark ? c('#0a1738', .16) : c('#ffffff', .22)); if (share > 0) pill(Math.max(H, W * Math.min(1, share)), c(dark ? '#0a1738' : '#ffc933')); return d.getImage(); }; // how sunny your hours are, next to the sunniest day shown
const LOOK = { now: ['#ffd863', '#ffb52e'], next: ['#1746d8', '#4c86f5'], none: ['#44526f', '#6c7b9a'] }; // the colour alone tells you: yellow means it's charging time, blue means later and grey means skip it
function widget(kind) {
  const w = new ListWidget(), lock = /^accessory/.test(kind); w.url = GUIDE; w.refreshAfterDate = new Date(Date.now() + 45 * 6e4);
  if (!box.S || !box.S.ready || !box.W || !box.S.timer) { const t = !box.S || !box.S.ready ? 'Tap to set up' : box.W ? 'Tap to find your timer' : 'Checking the sun'; if (lock) { w.addText(t); return w; } w.backgroundColor = c('#1d56f0'); put(w, 'SunDER', 15); w.addSpacer(4); put(w, t, 13, 'regular', PALE); return w; }
  const n = next(), p = n.p, go = p.win, no = p.skip ? 'Skip it' : 'Car\'s out', then = p.skip ? `${Week.weekday(n.l[p.better].date).slice(0, 3)} looks better` : 'Not home at midday'; if (!go) w.url = RUN; const half = (Date.now() + box.W.off * 1000 - n.l[n.first].date) / 18e5, today = n.i === n.first, day = (today ? 'Today' : Week.weekday(p.date).slice(0, 3));
  if (kind === 'accessoryInline') { w.addText(go ? `Plug in ${today ? '' : day + ' '}${short(go)}` : `${day}: ${no.toLowerCase()}`); return w; }
  if (kind === 'accessoryCircular') { w.addAccessoryWidgetBackground = true; for (const draw of [r => { const i = r.addImage(SFSymbol.named('sun.max.fill').image); i.imageSize = new Size(19, 19); i.tintColor = WHITE; }, r => put(r, go ? (today ? Week.clock(go.from) : day) : p.skip ? 'Skip' : 'Out', 12, 'semibold')]) { const r = w.addStack(); r.addSpacer(); draw(r); r.addSpacer(); } return w; }
  if (kind === 'accessoryRectangular') { put(w, Week.name(p, n.i), 13, 'semibold'); put(w, go ? short(go) : no, 17); put(w, go ? speed(p) : then, 13, 'regular', PALE); return w; }
  // Home Screen: your timer, whether to skip, and how sunny the next days are
  const wide = kind !== 'small', big = kind === 'large' || kind === 'extraLarge', on = !!p.on, ink = on ? c('#0a1738') : WHITE, soft = on ? c('#0a1738', .85) : PALE, size = big ? 25 : 23;
  if (go) { const turn = Week.real(box.W, p.date, on ? go.to : go.from) + 3e4; if (turn > Date.now()) w.refreshAfterDate = new Date(Math.min(turn, Date.now() + 45 * 6e4)); } // so it changes colour as close to the hour as iOS allows
  w.backgroundImage = back(wide ? 340 : 160, big ? 356 : 160, LOOK[on ? 'now' : go ? 'next' : 'none']); w.setPadding(big ? 15 : 12, 16, big ? 14 : 12, 16);
  const head = to => { put(to, on ? 'Plug in now' : Week.name(p, n.i), 14, 'semibold', soft); if (!go) return put(to, no, size, 'bold', ink); put(to, on ? 'until' : Week.clock(go.from), size, 'bold', ink); put(to, (on ? '' : 'to ') + Week.clock(go.to), size, 'bold', ink); };
  const foot = (to, sure) => { put(to, go ? speed(p) : then, 13, 'semibold', ink); if (sure && how(p)) put(to, how(p), 12, 'regular', soft); };
  const picture = (to, W) => { if (!go) return; to.addSpacer(3); const m = to.addImage(bar(W, 9, go, on, today ? half : null)); m.imageSize = new Size(W, 15); };
  if (!wide) { head(w); picture(w, 116); w.addSpacer(); foot(w, true); return w; } // small: one answer, and where it sits in the day
  const shown = n.l.map((d, i) => ({ d, i })).filter(({ d, i }) => i >= n.first && !(d.past && i === n.first)), most = Math.max(1, ...shown.map(({ d }) => d.win ? d.win.sun : 0));
  const row = (to, { d, i }, A, B, H, f) => { const r = to.addStack(); r.centerAlignContent(); const a = r.addStack(); a.size = new Size(A, H); a.centerAlignContent(); put(a, i === n.first ? 'Today' : Week.weekday(d.date).slice(0, 3), f, 'semibold', ink); a.addSpacer(); const m = r.addImage(level(B, 8, d.win ? d.win.sun / most : 0, on)); m.imageSize = new Size(B, 8); r.addSpacer(8); put(r, d.win ? `${Week.n1(d.win.sun)} kWh` : d.away ? 'Out' : 'Skip', f, 'regular', ink); r.addSpacer(); };
  if (big) { head(w); picture(w, 166); w.addSpacer(5); foot(w, true); w.addSpacer(); put(w, 'Spare sun in your hours', 12, 'regular', soft); w.addSpacer(3); for (const x of shown.slice(0, 6)) { row(w, x, 48, 150, 24, 14); w.addSpacer(2); } return w; }
  // Medium: the answer and a button on the left, and the next four days on the right
  const both = w.addStack(), left = both.addStack(); both.layoutHorizontally(); left.layoutVertically(); left.size = new Size(124, 0); head(left); foot(left); left.addSpacer(7);
  if (go) { const b = left.addStack(); b.url = GUIDE; b.backgroundColor = c(on ? '#0a1738' : '#ffc933'); b.cornerRadius = 14; b.setPadding(5, 14, 5, 14); put(b, 'Set my car', 13, 'semibold', c(on ? '#ffffff' : '#0a1738')); }
  both.addSpacer(); const list = both.addStack(); list.layoutVertically(); list.size = new Size(166, 0); put(list, 'Spare sun in your hours', 11, 'regular', soft); list.addSpacer(3);
  for (const x of shown.slice(0, 4)) row(list, x, 42, 66, 22, 12);
  if (how(p)) { list.addSpacer(4); put(list, how(p), 11, 'regular', soft); }
  return w;
}
if (config.runsInWidget) { if (box.S && box.S.ready) { await refresh(); if (box.W) await queue(false); } Script.setWidget(widget(config.widgetFamily)); }
else await app();
Script.complete();
