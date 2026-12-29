// CALENDAR: turns the charging times into a plain calendar file with reminders, for the website.
// The times have no time zone on them, so they land on your own clock.
const Calendar = (() => {
  const stamp = (day, half) => new Date(day + half * 18e5).toISOString().slice(0, 16).replace(/[-:]/g, '') + '00';
  function text(plans, example, now = Date.now()) {
    const made = new Date(now).toISOString().slice(0, 19).replace(/[-:]/g, '') + 'Z';
    const events = plans.map(p => ['BEGIN:VEVENT', `UID:${new Date(p.date).toISOString().slice(0, 10)}@sunder`, `DTSTAMP:${made}`, `SEQUENCE:${Math.floor(now / 6e4)}`,
      `DTSTART:${stamp(p.date, p.win.from)}`, `DTEND:${stamp(p.date, p.win.to)}`, 'SUMMARY:Plug the car in',
      `DESCRIPTION:About ${Week.n1(p.win.sun)} kWh of spare solar.${example ? ' Example only\\, not your roof.' : ' Forecasts change\\, so check again the night before.'}`,
      'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Plug the car in', 'TRIGGER:-PT15M', 'END:VALARM', 'END:VEVENT'].join('\r\n'));
    return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//SunDER//EN', ...events, 'END:VCALENDAR', ''].join('\r\n');
  }
  function save(plans, example) {
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text(plans, example)], { type: 'text/calendar' }));
    a.download = 'sunder-times.ics'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }
  return { text, save };
})();
