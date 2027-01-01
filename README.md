# SunDER

**The one charging timer that suits your solar, and the days to skip.** The name is sun plus DER, short for distributed energy resources: the panels, batteries and cars at people's homes.

Finds the best timer to set in your electric car so it runs on your own solar, and tells you which dull days to leave it unplugged. You never connect the car, the inverter or an account.

![Three screens: what runs at home in the day, your charging timer, and the settings](docs/images/screens.png)

*The example home in Melbourne, with a real forecast from 1 January 2027.*

**Status:** the website works. The iPhone version runs on a real iPhone, with working notifications and widget, but it's only been tried on one. **The times haven't been compared with a real roof yet.** If you try either, please open an issue and say what happened.

| I want to… | Go to |
|---|---|
| Try it now | [Try it](#try-it) |
| Get notifications and a widget on my iPhone | [On an iPhone](#on-an-iphone) |
| Know if the times are any good | [How good is it?](#how-good-is-it) |
| Change it or build my own | [How it works](docs/HOW-IT-WORKS.md) |

## Why
Plenty of people with solar and an EV would like to charge on their own sun. Apps can control the charging for you, but you have to hand over access to your car. This one only gives you the hours. You set them in the car once.

## Try it
Open **https://valtsgr-nrgy.github.io/sunDER/**. If you don't have solar, tap "Use an example home".

Or download this project and double-click `index.html`. There's nothing to install.

The postcode list is Australian. To use it elsewhere, see [Use it in another country](docs/HOW-IT-WORKS.md#use-it-in-another-country).

## On an iPhone
It runs inside [Scriptable](https://scriptable.app), a free app, so you don't need Xcode or an Apple developer account.

1. Install Scriptable from the App Store.
2. Copy [`phone/SunDER.js`](phone/SunDER.js) into the Scriptable folder in iCloud Drive. Or paste its contents into a new script and call it "SunDER".
3. Open it in Scriptable, answer the questions and allow notifications.
4. Tap the button at the top right, then "Send me a test".
5. Add a Scriptable widget to your Home Screen. Small shows your timer on a bar of the day, with a line for now. Medium and large add how sunny the next days look. It's yellow during your hours and grey on a day to skip, and tapping it opens what to set your car to. Hold it, tap Edit Widget and pick "SunDER".

Keep the widget on your Home Screen. It lets iOS check for a new forecast in the background, which keeps the notifications up to date. You'll only hear from it when a day's worth skipping, unless you ask for a reminder to plug in.

## Setting your car
Tap "Set my car" under the curve. You only do this once, unless your answers change. Pick your car and it gives you the start time, stop time and speed to enter, with steps for Tesla, BYD, Geely, Zeekr, Jaecoo, MG, Kia and Hyundai.

The steps come from carmakers' manuals where we could find them, and from owners where we couldn't. Each one says which. **We haven't tried them in the cars**, and menus move with updates. If yours is wrong or missing, please open an issue or edit [`js/cars.js`](js/cars.js). `cars.html` shows every car's steps on one page.

On an iPhone there's also "Run my iPhone Shortcut". If your car or charger works with Apple's Shortcuts app, make a Shortcut called "SunDER" and we'll hand it the date, start, stop and speed as text. What it does with them is up to you. SunDER never connects to the car itself. **We haven't tried this with a real car.**

## Check it against your inverter
In the settings, "Inverter check" asks what your panels made on a few sunny days. After three days it can correct the guess for your roof, so the hours fit better. It only does that if the days agree with each other and the gap is big enough to matter. It works with a home battery too.

We tried it on a year of weather with made-up roofs, **not on a real one yet**. It more than doubled how often the hours were right for a home with a battery and panels that make 25% less than guessed. That was with SunDER's earlier daily hours, and we haven't rerun it for the timer.

## Use your own meter file
In the settings, "Your meter file" reads your smart meter data and swaps the guesses for what your roof really does. It works best with a file that includes solar exports. Then it can see shade, your inverter's limit and what the house uses at each time of day. It checks itself on days it hasn't used, and only switches over if it does better than your own answers.

It reads NEM12 files, which your electricity network can give you for free, and OVO downloads. If you have a home battery, the file has to be from before you got it.

It's been tested on made-up homes with known answers, **not on a real solar home yet**.

## How good is it?
We ran a year of driving through five cities, from December 2025 to November 2026, and counted how much of it would have run on solar. **Every kWh the car takes counts, including overnight top-ups from the grid when it runs low.**

SunDER picked each timer from the year before, so it never saw the year it was marked on. The days to skip came from forecasts made the evening before. We checked both against satellite readings of the sun that arrived.

This is for a 6.6 kW roof, a power point and 250 km a week, with the car home every day:

| City | No battery: 11am to 3pm | No battery: SunDER | Battery first: 11am to 3pm | Battery first: SunDER |
|---|---|---|---|---|
| Melbourne | 79% | 84% | 25% | 63% |
| Sydney | 87% | 89% | 37% | 76% |
| Brisbane | 91% | 93% | 67% | 82% |
| Adelaide | 84% | 88% | 42% | 69% |
| Perth | 94% | 95% | 58% | 83% |

**It helps most if your home battery fills first**, because the spare sun comes later than you'd think. Without a battery, a plain midday timer on a power point is nearly as good.

Other homes, averaged over the five cities:

| Home | 11am to 3pm | New hours every day | SunDER's timer | With skipped days |
|---|---|---|---|---|
| No battery | 87% | 88% | 87% | 90% |
| Battery first | 46% | 67% | 69% | 74% |
| No battery, 420 km a week | 79% | 81% | 86% | 89% |
| Battery first, 420 km a week | 50% | 51% | 63% | 66% |
| No battery, car out three days a week | 76% | 82% | 86% | 88% |
| Battery first, car out three days a week | 48% | 50% | 61% | 65% |
| No battery, 7 kW charger | 42% | 79% | 93% | 94% |
| Battery first, 7 kW charger | 16% | 62% | 69% | 75% |
| 10 kW roof, battery first | 72% | 87% | 85% | 89% |

The 7 kW charger looks bad at 11am to 3pm because it's running flat out. Most of SunDER's gain there comes from slowing it down. You'd skip less than one day a week.

**We got this wrong before.** Until January 2027, SunDER gave you new hours every day, and this page said 96% of the charge in Melbourne came from solar. That only counted the hours it chose. It left out the grid power the car needed on other nights. Counted properly it was 79%, and one good timer does as well for less effort. So we changed what SunDER does.

It asks three weather services. When all three agree, it says "Steady forecast", and it was right about 9 times in 10. When two do, it says "Forecast may change", and it was right about 7 in 10. Otherwise it says "Forecast unclear", which is close to a coin toss. **That's how sure the weather is, not how sure we are about your home.** It counts on your answers being right.

So we ran it again with wrong answers. The person says their house uses 0.5 kW and they drive 250 km a week, but something else is true:

| What's really true | No battery | Battery first |
|---|---|---|
| Your answers are right | 90% | 74% |
| The house uses 1 kW | 84% | 61% |
| The house uses 1.5 kW | 76% | 45% |
| The panels make 15% less | 86% | 64% |
| The panels make 15% less and the house uses 1 kW | 78% | 45% |
| You drive 420 km | 72% | 51% |
| You drive 150 km | 90% | 76% |

If you drive more than you said, skipping days can cost you solar. So guess high.

The yearly figure in the app comes from last year's weather and can be a few points out. In Melbourne it said 89% without a battery, and the real answer was 84%.

The test uses a house that takes a steady 0.5 kW, so it doesn't cover the air con, pool and hot water questions. It assumes a 60 kWh car battery charged to 80%, and topped up overnight if it drops to 30%. You can run it yourself by opening `build/backtest.html`.

### What it doesn't know
- Shade, dirt or a panel that's stopped working
- What your house is really using. It works it out from who's home, air con, a pool pump and hot water, using typical sizes we estimated. **We haven't checked those against real homes yet.** You can enter your own number or add a meter file
- Your prices. Free midday power or cheap overnight hours might save you more

## Your data
Your answers stay in your browser or on your phone. Your roof's angle and rough location go to Open-Meteo to get the forecast and last year's sunshine. If you add a meter file, it's read on your device and not kept. Open-Meteo only sees which dates you want past sunshine for. If you use the inverter check, it also sees which days you picked, but not your numbers. Nothing else is sent.

## Credits and licences
- The code is [MIT](LICENSE), so you can use it for anything.
- Weather data by [Open-Meteo.com](https://open-meteo.com/), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Its free service is **for non-commercial use only**. If you sell your version or put ads in it, you'll need one of their paid plans.
- Postcodes from [GeoNames](https://www.geonames.org/), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). We rounded them and took the middle of each postcode.
