// CARS: how to set a charging time and speed on each make of car. Menus move with updates, so every entry says where it came from.
// from: 'maker' means the carmaker's own manual or page. 'owners' means owners or other sites, so it's less certain.
// amps: the settings the car offers, when we know them. words: true means the car uses words like Reduced instead of amps.
const CARS = [
  { id: 'tesla', name: 'Tesla', from: 'maker', source: 'Tesla\'s manual', url: 'https://www.tesla.com/ownersmanual/modely/en_nz/GUID-BEE08D47-0CE0-4BDD-83F2-9854FB3D578F.html',
    time: ['Park at home, then open Controls > Schedule. It\'s in the Tesla app too.', 'Pick this location, tap Charge, and set both a start and an end time.'],
    speed: ['Open Controls > Charging and use the minus and plus under "Charge current at this location". It remembers your home.'] },
  { id: 'byd', name: 'BYD', from: 'maker', source: 'BYD\'s Sealion 7 manual. The amp choices are from an Atto 3 owners\' shop', url: 'https://bydautomotive.com.au/brochures/BYD-SEALION-7-Owners-Handbook-2025.pdf', amps: [6, 8, 10, 16],
    time: ['On the car\'s screen, open Energy > Charging and Discharging > Smart charging.', 'Turn on scheduled charging, then set the start time, end time and repeat.'],
    speed: ['On the same Charging and Discharging page, change the AC charging current limit. MAX means no limit.'],
    note: 'BYD says its timer is made for BYD\'s own chargers, and to turn it off with others. If yours isn\'t BYD\'s, use the charger\'s timer or plug in when the window starts.' },
  { id: 'geely', name: 'Geely', from: 'owners', source: 'Geely\'s EX5 spec guide for the timer, and its Starray manual for the speed', url: 'https://resource.digitaldealer.com.au/pdf/170215834367b2cde233d6d543706180.pdf',
    time: ['Use the Geely app, or open Energy on the car\'s screen and find scheduled charging.', 'Set the start and end time.'],
    speed: ['Look for the AC charging current limit on the Energy screen. We found this in the manual for a different Geely, so yours may differ.'] },
  { id: 'zeekr', name: 'Zeekr', from: 'owners', source: 'an owner\'s notes on the 7X manual', url: 'https://github.com/disappointedHorsey/zeekr-7x-reference',
    time: ['Tap the battery symbol at the top of the car\'s screen, or open Settings > Energy management.', 'Open the charging schedule and set your times.'],
    speed: ['On the same page, change the AC current limit.'] },
  { id: 'jaecoo', name: 'Jaecoo', from: 'maker', source: 'the Omoda Jaecoo app page', url: 'https://play.google.com/store/apps/details?id=eu.jaecoo.app', noSpeed: true,
    time: ['Open the Omoda Jaecoo app and find scheduled charging.', 'Set your times.'],
    speed: ['We couldn\'t find a speed setting for this car. If your wall charger has an app, set the speed there.'] },
  { id: 'mg', name: 'MG', from: 'owners', source: 'MG4 owners on mgevs.com', url: 'https://www.mgevs.com/threads/charging-current.15749/', amps: [6, 8],
    time: ['Open the MG iSMART app, go to Charging Management and turn on scheduled charging.', 'Set the start and end time.'],
    speed: ['In the car, open the battery tile and change the charging current limit. Owners say the app can\'t do this.'],
    note: 'Owners list 6 and 8 amps, then 10 or 16 depending on the car. Some say the app\'s timer has reset itself, so check it.' },
  { id: 'kia', name: 'Kia', from: 'maker', source: 'Kia\'s EV6 manual', url: 'https://www.kia.com/content/dam/kwcms/au/en/files/owners-manuals/ev6/Kia-EV6-CV-EV-onwers-manual-MY23.pdf', words: true,
    time: ['On the car\'s screen, open EV > Charging and Climate and turn on scheduled charging.', 'Put these hours in as your off-peak times, then pick "Off-peak tariffs only" so it stops at the end.'],
    speed: ['Open EV > the settings icon > Charging current > AC charger. You get Maximum, Reduced or Minimum.'] },
  { id: 'hyundai', name: 'Hyundai', from: 'maker', source: 'Hyundai\'s IONIQ 5 manual', url: 'https://www.hyundai.com/content/dam/hyundai/au/en/owning/manuals/vehicle-manuals/ioniq-5/2023/IONIQ%205%202023%20Owner%20Manual.pdf', words: true,
    time: ['On the car\'s screen, open EV > Charging and Climate.', 'Put these hours in as your off-peak times, then pick "Charge only during Off-peak" so it stops at the end.'],
    speed: ['Open EV > EV Settings > Charging current and pick a level for the AC charger.'] },
  { id: 'other', name: 'Another car', from: null, time: ['Look for Charging or Energy on the car\'s screen or in its app, then scheduled charging.', 'Set the start and end time. If there\'s no timer, plug in when the window starts.'],
    speed: ['Look for charging current or AC limit. If the car doesn\'t have one, many wall chargers can do it in their own app.'] }
];
// What to set for one window. rate: the charger's kW. Three-phase chargers share the power across three wires, so each carries a third of the amps.
const CarSpeed = (car, win, rate) => {
  const per = rate >= 11 ? 690 : 230, full = Math.round(rate * 1000 / per), amps = Math.floor(win.low * 1000 / per + .05), kw = Week.n1(win.low);
  if (win.share >= .93 || amps >= full) return { say: 'Full speed', why: 'There\'s enough spare sun for it.' };
  if (car.noSpeed || car.words) return { say: `${kw} kW max`, why: car.words ? 'Pick the highest level that stays under this. You\'ll usually see the speed on the car\'s screen while it charges.' : 'Going faster will use some grid power.' };
  if (amps < 6) return { say: '6 amps', why: 'That\'s usually as slow as cars go, so a little will come from the grid.' };
  const fits = car.amps && car.amps.filter(a => a <= amps).pop();
  return { say: `${fits && amps < 16 ? fits : amps} amps`, why: fits && fits !== amps && amps < 16 ? `The spare sun would run ${amps} amps, and this is the nearest setting we know of below it.` : car.amps && amps > 16 ? 'If your car doesn\'t offer this, pick the nearest one below.' : 'Any faster and some will come from the grid.' };
};

// For people who've made their own Shortcut in Apple's Shortcuts app, called SunDER. It gets these details as text and does whatever they built.
const handOver = (p, say) => { const at = i => `${String(Math.floor(i / 2)).padStart(2, '0')}:${i % 2 ? '30' : '00'}`, amps = /^(\d+) amps$/.exec(say); return JSON.stringify({ date: new Date(p.date).toISOString().slice(0, 10), start: at(p.win.from), stop: at(p.win.to), speed: say, ...(amps ? { amps: +amps[1] } : {}) }); };
const shortcutLink = text => `shortcuts://run-shortcut?name=SunDER&input=text&text=${encodeURIComponent(text)}`;
