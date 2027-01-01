# SunDER

**When to charge your EV on your own solar.** The name is sun plus DER, short for distributed energy resources: the panels, batteries and cars at people's homes.

Tells you which hours your solar panels will have enough spare sun to charge your electric car. You never connect the car, the inverter or an account.

![Three screens: what runs at home in the day, today's charging window, and the settings](docs/images/screens.png)

*The example home in Melbourne, with a real forecast from 1 January 2027.*

**Status:** the website works. The iPhone version runs on a real iPhone, with working notifications and widget, but it's only been tried on one. **The times haven't been compared with a real roof yet.** If you try either, please open an issue and say what happened.

| I want to… | Go to |
|---|---|
| Try it now | [Try it](#try-it) |
| Get notifications and a widget on my iPhone | [On an iPhone](#on-an-iphone) |
| Know if the times are any good | [How good is it?](#how-good-is-it) |
| Change it or build my own | [How it works](docs/HOW-IT-WORKS.md) |

## Why
Plenty of people with solar and an EV would like to charge on their own sun. Apps can control the charging for you, but you have to hand over access to your car. This one only gives you the hours, and you set the car yourself.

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
5. Add a Scriptable widget to your Home Screen. Small shows your next window on a bar of the day, with a line for now. Medium and large add the days after it. It turns yellow when it's time to plug in, and tapping it opens what to set your car to. Hold it, tap Edit Widget and pick "SunDER".

Keep the widget on your Home Screen. It lets iOS check for a new forecast in the background, which keeps the notifications up to date.

## Setting your car
Tap "Set my car" under the hours. Pick your car and it gives you the start time, stop time and speed to enter, with steps for Tesla, BYD, Geely, Zeekr, Jaecoo, MG, Kia and Hyundai.

The steps come from carmakers' manuals where we could find them, and from owners where we couldn't. Each one says which. **We haven't tried them in the cars**, and menus move with updates. If yours is wrong or missing, please open an issue or edit [`js/cars.js`](js/cars.js). `cars.html` shows every car's steps on one page.

On an iPhone there's also "Run my iPhone Shortcut". If your car or charger works with Apple's Shortcuts app, make a Shortcut called "SunDER" and we'll hand it the date, start, stop and speed as text. What it does with them is up to you. SunDER never connects to the car itself. **We haven't tried this with a real car.**

## Check it against your inverter
In the settings, "Inverter check" asks what your panels made on a few sunny days. After three days it can correct the guess for your roof, so the hours fit better. It only does that if the days agree with each other and the gap is big enough to matter. It works with a home battery too.

We tried it on a year of weather with made-up roofs, **not on a real one yet**. With a battery and panels that make 25% less than guessed, windows that held went from 27% to 74%.

## Use your own meter file
In the settings, "Your meter file" reads your smart meter data and swaps the guesses for what your roof really does. It works best with a file that includes solar exports. Then it can see shade, your inverter's limit and what the house uses at each time of day. It checks itself on days it hasn't used, and only switches over if it does better than your own answers.

It reads NEM12 files, which your electricity network can give you for free, and OVO downloads. If you have a home battery, the file has to be from before you got it.

It's been tested on made-up homes with known answers, **not on a real solar home yet**.

## How good is it?
We took forecasts made the day before and compared them with satellite readings of the sun that arrived. That covered about 340 days in each of five cities, from December 2025 to November 2026. This is the share of the car's charge that would have come from a 6.6 kW roof, on a power point:

| City | No home battery | Same hours every day | Battery fills first | Same hours every day |
|---|---|---|---|---|
| Melbourne | 96% | 79% | 92% | 58% |
| Sydney | 97% | 86% | 94% | 69% |
| Brisbane | 96% | 90% | 92% | 77% |
| Adelaide | 96% | 83% | 94% | 65% |
| Perth | 98% | 92% | 96% | 78% |

"Same hours every day" is the best fixed timer for that city, picked with hindsight.

**It helps most if you have a home battery.** Without one, a midday timer gets most of the way there.

The test uses a house that takes a steady 0.5 kW, so it doesn't cover the air con, pool and hot water questions.

It asks three weather services. When all three expect enough sun, SunDER says "Steady forecast", and about 9 windows in 10 held. When two do, it says "Forecast may change", and about 6 in 10 held. Otherwise it says "Forecast unclear". **That's how sure the weather is, not how sure we are about your home.** It counts on your answers being right.

So we ran it again with wrong answers. The person says their house uses 0.5 kW, but something else is true. This is how many windows held when all three forecasts agreed:

| What's really true | No home battery | Battery fills first |
|---|---|---|
| Your answers are right | 91% | 92% |
| The house uses 1 kW | 81% | 71% |
| The house uses 1.5 kW | 57% | 23% |
| The panels make 15% less | 82% | 75% |
| The panels make 15% less and the house uses 1 kW | 54% | 15% |

A window that doesn't hold still gives you some sun. With a battery and a house using 1.5 kW, about 61% of the charge across all the windows came from the roof.

That's why the main screen shows what the hours would be if your house used 0.5 kW more.

### What it doesn't know
- Shade, dirt or a panel that's stopped working
- What your house is really using. It works it out from who's home, air con, a pool pump and hot water, using typical sizes we estimated. **We haven't checked those against real homes yet.** You can enter your own number or add a meter file
- Your prices. Free midday power or cheap overnight hours might save you more

## Your data
Your answers stay in your browser or on your phone. Your roof's angle and rough location go to Open-Meteo to get the forecast. If you add a meter file, it's read on your device and not kept. Open-Meteo only sees which dates you want past sunshine for. If you use the inverter check, it also sees which days you picked, but not your numbers. Nothing else is sent.

## Credits and licences
- The code is [MIT](LICENSE), so you can use it for anything.
- Weather data by [Open-Meteo.com](https://open-meteo.com/), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Its free service is **for non-commercial use only**. If you sell your version or put ads in it, you'll need one of their paid plans.
- Postcodes from [GeoNames](https://www.geonames.org/), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). We rounded them and took the middle of each postcode.
