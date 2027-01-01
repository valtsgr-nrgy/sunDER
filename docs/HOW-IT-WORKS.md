# How it works

It's plain HTML, CSS and JavaScript. The website has no build step and nothing to install.

## The idea
Think of your roof as a tap.

1. **How much comes out?** We ask Open-Meteo how much sun will hit a roof at your angle, hour by hour. If your panels face two ways, we ask for each side and add them together. Your panel size turns that into power.
2. **The house drinks first.** We ask who's home and what runs in the day, and use the forecast temperature to guess when the air con is on. Then it's the home battery or the car, whichever you picked.
3. **What's left?** We go through the day in half hours and find the longest useful stretch with more left over than your limit. That's the window.
4. **How sure are we?** We ask three weather services. If the window works in all three forecasts, it says "Steady forecast". If it works in two, "Forecast may change". Otherwise, "Forecast unclear". Tap "How sure?" for what that means. It's only about the weather.
5. **What if the house uses more?** People guess this one, so we work the day out again with 0.5 kW more. If that takes an hour or more off the window, the screen shows the new hours. We skip it if you've added a meter file.

## Where things are
| File | What it does |
|---|---|
| `js/plan.js` | The maths. Turns a day of sunshine into a charging window |
| `js/use.js` | What the house uses in each half hour, from the answers about who's home, air con, pool and hot water |
| `js/check.js` | Corrects the guess about your panels from what your inverter app says they made |
| `js/week.js` | Seven days of plans, plus the words for times and days |
| `js/live.js` | Gets the forecast |
| `js/screens.js` | The questions, the main screen and the settings. The website and the iPhone share it |
| `js/learn.js` | Reads a meter file and works out what the roof really spares |
| `js/cars.js` | How to set the time and speed on each make of car, and what speed to suggest |
| `cars.html` | Every car's steps on one page, for checking them |
| `js/calendar.js` | The calendar file on the website |
| `js/postcodes.js` | Where each postcode is. Made by `build/make_postcodes.py` |
| `js/example.js` | A saved Melbourne forecast, for when the live one won't load |
| `phone/notify.js` | Decides which notifications to send, and when |
| `phone/scriptable.js` | Everything that talks to the iPhone: saving, notifications and widgets |
| `phone/SunDER.js` | The finished iPhone file. Made by `build/make_phone.js` |
| `build/backtest.js` | The year-long test behind the numbers in the README |

## Change something
You need [Node](https://nodejs.org) 18 or later for the checks and the iPhone file.

```bash
node build/make_phone.js   # after any change, to remake the iPhone file
node --test                # runs the checks
```

If you change the maths in `plan.js`, run `build/backtest.js` again. The steps are at the top of that file. Then update the numbers in the README, on the page and in `HELD` in `week.js`.

## Guesses you might want to change
The first three are at the top of `js/plan.js`. `MORE` is in `js/week.js`. The rest are at the top of `js/use.js`, and they're our estimates.

- `LOSS`: panels lose about a fifth of their rated power to heat, dirt and wiring. If your panels do better, raise it.
- `KM`: 6 km from each kWh. Check your own car.
- `VOLTS`: 230.
- `MORE`: the extra 0.5 kW we try for the house.
- `QUIET` and `BUSY`: 0.3 kW with nobody home, 0.5 kW with someone in.
- `AC`: 0.8 kW for one room, 2 kW for the whole home. It's on at 27° or more (`HOT`) and 13° or less (`COLD`), if someone's home.
- `POOL`: 1 kW for 6 hours.
- `WATER`: a heat pump uses 1 kW for 4 hours. A tank uses 3.6 kW for 2 hours.

## Use it in another country
The maths and the forecast work anywhere. Four things are Australian:

1. **Postcodes.** `build/make_postcodes.py` reads a GeoNames file. Swap `AU` for your country, then change the state edges and city names. The postcode box and its check expect four digits.
2. **Which way roofs face.** It starts on north, and the picture above the questions assumes that too. North of the equator, start on south (`face: 0` in `js/screens.js`).
3. **Chargers.** Edit `PLUGS` in `js/screens.js`.
4. **The test.** The 9 in 10 figure comes from five Australian cities. Run the backtest for yours before you trust it.

## Panels facing two ways
`js/live.js` asks for a forecast for each side, then adds them by how many panels are on each. Everything after that sees one roof.

We checked it on a year in Melbourne, with a 6.6 kW roof split evenly between east and west. This is how many windows held:

| What it's told | No home battery | Battery fills first |
|---|---|---|
| East only | 78% | 67% |
| Both sides | 84% | 77% |

With 70% facing north and 30% west, it mattered less. Windows that held went from 77% to 81%, and from 80% to 82% with a battery.

## When the iPhone version tells you
- **The evening before**, at 7pm unless you change it, if all three forecasts agree.
- **At 7am**, if they didn't agree the night before but do now. Those windows held 77% of the time.
- **A warning**, if a promised window falls apart by the morning. It only catches about 1 in 5 of the ones that go wrong.

| How far ahead | All 3 agree | 2 agree |
|---|---|---|
| Same day | 93% | 65% |
| Day before | 91% | 63% |
| 2 days before | 90% | 66% |
| 3 days before | 89% | 63% |

These are the windows that held, across four types of home, if the answers about the home are right. The README shows what happens when they aren't. Looking earlier barely matters. Agreement does. You'd hear about 78% to 86% of the days that had a window, depending on the home.

## What it learns from a meter file
Your meter only sees what crosses it: power you bought, minus solar you sold. When the sun comes out, that number drops.

For each half hour of the day, `js/learn.js` draws the best line through sunshine against that number, using up to 120 days:

- **How steep the line is** tells us how much your panels make at that time of day. Shade makes it flatter.
- **Where it starts, with no sun,** is what your house uses.
- **Where it stops dropping** is your inverter's limit, or a limit on what you can export.

It keeps every fifth day back and checks itself on those. A home battery breaks this, because it soaks up the sun before the meter sees it.

If your network limits exports, some spare sun never reaches the meter, so this reads low.

## What it learns from the inverter check
For each day you enter, `js/check.js` works out what your answers would give for that day's sunshine, then compares it with your number.

- The sunshine comes from the same three weather services, looked up afterwards. Satellite readings would be better, but they can run weeks behind.
- On sunny days those lookups were usually within 8% of the satellite, over a year in five cities. They read about 6% low, so a little extra is ignored.
- It takes the middle of at least three days, and checks itself by guessing each day from the others.

| Made-up roof, three days entered | No home battery | Battery fills first |
|---|---|---|
| Panels as guessed | 83% to 82% | 83% to 82% |
| Panels make 15% less | 73% to 78% | 64% to 73% |
| Panels make 25% less | 58% to 79% | 27% to 74% |

Those are the windows that held, before and after. It only knows daily totals, so it can't see shade at one time of day. If your inverter holds the panels back because the battery is full, it will read low.

## Add or fix a car
Each car is one entry in `js/cars.js`, with plain sentences for the steps. Add `source` and `url` so people can check it. Set `from` to `maker` if it's from the carmaker's manual, or `owners` if it isn't. If you know which amps the car offers, list them in `amps`.

It never suggests more amps than the spare sun can run, because the extra would come from the grid.

## Known gaps
- The house sizes in `js/use.js` are estimates. Nobody has compared them with real homes.
- It takes two roof directions at most, and uses the same slope for both.
- Nobody has checked the car steps in a real car. Geely, Zeekr and MG are the least certain, and we couldn't find a speed setting for Jaecoo.
- It's only been tried on one iPhone, and hasn't been compared with a real inverter.
- Without a meter file, it doesn't know your inverter's limit, so it reads high if your panels are much bigger than your inverter.
- The inverter check has only been tried on made-up roofs.
- The newest widget layout has been drawn in a browser stand-in, not on an iPhone. The same goes for opening the car settings from a tap, and running a Shortcut.
- The meter file reader prefers satellite readings and uses old forecasts for any gap. Recent weeks can be all forecasts.
- The meter file reader hasn't been tried on a real solar home.
- iOS decides how often a widget can look for a new forecast, so a notification may be a few hours behind.
- Some remote postcodes cover huge areas, and a few islands are placed on the mainland. The Torres Strait (4875) is the worst.
- There's no Android version. The website works on Android, with calendar reminders.
- It hasn't been tested with a screen reader.
