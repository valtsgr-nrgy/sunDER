// Joins the website and the iPhone parts into the one file Scriptable needs.
// Run from the project folder: node build/make_phone.js
const fs = require('fs'), read = f => fs.readFileSync(f, 'utf8'), OUT = 'phone/SunDER.js';
const SKIP = ['js/example.js', 'js/calendar.js']; // only the website uses these

const page = read('index.html')
  .replace(/<!--web-->[\s\S]*?<!--\/web-->/g, '')
  .replace(/<link rel="icon"[^>]*>\n/, '')
  .replace('<link rel="stylesheet" href="app.css">', () => '<style>\n' + read('app.css') + '</style>')
  .replace(/<script src="([^"]+)"><\/script>\n/g, (_, f) => SKIP.includes(f) ? '' : '<script>' + read(f) + '</script>\n');

const top = `// Variables used by Scriptable.
// These must be at the very top of the file. Do not edit.
// icon-color: green; icon-glyph: car;

// SUNDER. Made by build/make_phone.js, so change the files in js and phone instead of this one.
`;
const text = s => JSON.stringify(s).replace(/[\u2028\u2029]/g, '');
const all = top + ['js/plan.js', 'js/use.js', 'js/check.js', 'js/week.js', 'js/timer.js', 'js/live.js', 'js/cars.js', 'phone/notify.js'].map(read).join('\n') + `\nconst PAGE = [ // the screens, one line at a time. One giant line can freeze Scriptable's editor\n${page.split('\n').map(text).join(',\n')}\n].join('\\n');\n` + read('phone/scriptable.js');

module.exports = { all, OUT };
if (require.main === module) { fs.writeFileSync(OUT, all); console.log(`Wrote ${OUT}, ${Math.round(all.length / 1024)} KB`); }
