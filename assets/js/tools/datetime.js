// =============================================================================
// iHaveTools — Date & Time tools: date-difference, date-add-calculator,
// time-zone-converter (uses the browser's built-in IANA tz database via Intl)
// =============================================================================
import { h, field, input, textarea, select, switchChip, segControl, btn, actionsRow, statusLine, statsGrid, resultPanel, toast, mountTool, copyButton } from '../ui.js';
import { DAY_MS, parseCalendarDate, localDateISO, calendarSpan, isoWeek, addMonthsUTC, dateISO } from '../calendar.js';
export { parseCalendarDate, localDateISO, isoWeek } from '../calendar.js';

// Business days use calendar dates in UTC, avoiding local DST shifts.
const WEEKENDS = { sat_sun: [0, 6], fri_sat: [5, 6], sun: [0], none: [] };
const HOLIDAY_TEXT_LIMIT = 12000;
function getExcluded(weekend) {
  const excluded = Array.isArray(weekend) ? weekend : Object.hasOwn(WEEKENDS, weekend) ? WEEKENDS[weekend] : null;
  if (!excluded || excluded.some(n => !Number.isInteger(n) || n < 0 || n > 6) || new Set(excluded).size !== excluded.length) throw new Error('Choose valid non-working weekdays.');
  return excluded;
}
function parseHolidays(holidays) {
  if (typeof holidays !== 'string' || holidays.length > HOLIDAY_TEXT_LIMIT) throw new Error('Holiday text must be at most 12,000 characters.');
  const parts = holidays.split(/[\s,;]+/).filter(Boolean);
  if (parts.length > 500) throw new Error('Enter no more than 500 holiday dates.');
  return new Set(parts.map(parseCalendarDate));
}
function businessRules(weekend, holidays) {
  const excluded = getExcluded(weekend), holidayDays = parseHolidays(holidays);
  return (day) => !excluded.includes(new Date(day).getUTCDay()) && !holidayDays.has(day);
}
export function countBusinessDays(start, end, weekend = 'sat_sun', holidays = '', includeEnd = true) {
  const first = parseCalendarDate(start), last = parseCalendarDate(end);
  if (last < first) throw new Error('End date must be on or after the start date.');
  const result = dateDiff(start, end, includeEnd, weekend, holidays);
  return { working: result.businessDays, nonWorking: result.weekendDays + result.holidayCount, calendarDays: result.totalDays };
}
export function addBusinessDays(start, amount, weekend = 'sat_sun', holidays = '') {
  let day = parseCalendarDate(start); const isWorking = businessRules(weekend, holidays);
  if (!Number.isInteger(amount) || Math.abs(amount) > 10000) throw new Error('Working days must be a whole number between -10000 and 10000.');
  if (amount !== 0 && Array.isArray(weekend) && weekend.length === 7) throw new Error('At least one weekday must be a working day for a nonzero offset.');
  let remaining = Math.abs(amount), direction = Math.sign(amount);
  const minDay = parseCalendarDate('1900-01-01'), maxDay = parseCalendarDate('2100-12-31');
  while (remaining) {
    day += direction * DAY_MS;
    if (day < minDay || day > maxDay) throw new Error('The result is outside the supported date range.');
    if (isWorking(day)) remaining--;
  }
  return new Date(day).toISOString().slice(0, 10);
}

/** Sequential working dates, excluding the start; fail rather than truncate at bounds. */
export function workingDateSchedule(start, count, direction, weekend = 'sat_sun', holidays = '') {
  if (!Number.isInteger(count) || count < 1 || count > 31) throw new Error('Schedule length must be a whole number from 1 to 31.');
  if (!['forward', 'backward'].includes(direction)) throw new Error('Choose a valid schedule direction.');
  let cursor = start;
  const dates = [];
  for (let i = 0; i < count; i++) {
    cursor = addBusinessDays(cursor, direction === 'forward' ? 1 : -1, weekend, holidays);
    dates.push(cursor);
  }
  return dates;
}

export function dateDiff(startStr, endStr, includeEnd = false, weekend = 'sat_sun', holidays = '') {
  const a=parseCalendarDate(startStr), b=parseCalendarDate(endStr), first=Math.min(a,b), last=Math.max(a,b);
  if (typeof includeEnd !== 'boolean') throw new Error('Choose whether to include the end day.');
  const holidayDays=parseHolidays(holidays), excluded=getExcluded(weekend);
  const span=calendarSpan(first,last), totalDays=(last-first)/DAY_MS+(includeEnd ? 1 : 0);
  const fullWeeks=Math.floor(totalDays/7); let nonWorkingWeekdays=fullWeeks*excluded.length;
  for(let i=0;i<totalDays%7;i++) if(excluded.includes(new Date(first+i*DAY_MS).getUTCDay())) nonWorkingWeekdays++;
  const endExclusive=first+totalDays*DAY_MS; let holidayCount=0;
  for(const day of holidayDays) if(day>=first && day<endExclusive && !excluded.includes(new Date(day).getUTCDay())) holidayCount++;
  const businessDays=totalDays-nonWorkingWeekdays-holidayCount;
  return {...span,totalDays,businessDays,weekendDays:nonWorkingWeekdays,holidayCount,weeks:fullWeeks,remainderDays:totalDays%7,hours:totalDays*24,minutes:totalDays*1440,reversed:a>b};
}
export function dateAddISO(startStr, amount, unit, direction) {
  const start=parseCalendarDate(startStr);
  if (!Number.isSafeInteger(amount) || amount <= 0 || amount > 100000) throw new Error('Enter a whole number between 1 and 100,000.');
  if (!['add','sub'].includes(direction)) throw new Error('Choose add or subtract.');
  const n=amount*(direction==='sub' ? -1 : 1);
  let result;
  if (unit==='days') result=start+n*DAY_MS;
  else if (unit==='weeks') result=start+n*7*DAY_MS;
  else if (unit==='months') result=addMonthsUTC(start,n);
  else if (unit==='years') result=addMonthsUTC(start,n*12);
  else throw new Error('Unknown unit.');
  if (!Number.isFinite(result) || result < parseCalendarDate('1900-01-01') || result > parseCalendarDate('2100-12-31')) throw new Error('The result is outside the supported date range (1900–2100).');
  return dateISO(result);
}
function localDateFromISO(iso) {
  const d = new Date(`${iso}T00:00:00`);
  if (!Number.isFinite(d.getTime()) || localDateISO(d) !== iso) return null;
  return d;
}
// Legacy API: returns a local Date only when the calendar date exists locally.
export function dateAdd(startStr, amount, unit, direction) {
  const date = localDateFromISO(dateAddISO(startStr, amount, unit, direction));
  if (!date) throw new Error('This local calendar date does not exist in your time zone.');
  return date;
}

// Apply years and months separately (clamping at each step), then weeks/days.
export function dateAddDurationISO(startStr, duration, direction) {
  let day = parseCalendarDate(startStr);
  if (!['add', 'sub'].includes(direction)) throw new Error('Choose add or subtract.');
  const values = ['years', 'months', 'weeks', 'days'].map(key => duration[key]);
  if (values.some(n => !Number.isSafeInteger(n) || n < 0 || n > 100000)) throw new Error('Each duration must be a whole number from 0 to 100,000.');
  if (values.every(n => n === 0)) throw new Error('Enter at least one non-zero duration.');
  const sign = direction === 'sub' ? -1 : 1;
  const inRange = n => Number.isFinite(n) && n >= parseCalendarDate('1900-01-01') && n <= parseCalendarDate('2100-12-31');
  for (const months of [values[0] * 12, values[1]]) {
    if (months) day = addMonthsUTC(day, sign * months);
    if (!inRange(day)) throw new Error('The result is outside the supported date range (1900–2100).');
  }
  day += sign * (values[2] * 7 + values[3]) * DAY_MS;
  if (!inRange(day)) throw new Error('The result is outside the supported date range (1900–2100).');
  return dateISO(day);
}
export function dateAddDuration(startStr, duration, direction) {
  const date = localDateFromISO(dateAddDurationISO(startStr, duration, direction));
  if (!date) throw new Error('This local calendar date does not exist in your time zone.');
  return date;
}

export function zoneOffset(timeZone, date) {
  const dtf = new Intl.DateTimeFormat('en-US', { timeZone, hour12: false, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' });
  const parts = Object.fromEntries(dtf.formatToParts(date).filter((p) => p.type !== 'literal').map((p) => [p.type, p.value]));
  const asUTC = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour === '24' ? 0 : parts.hour, parts.minute, parts.second);
  return (asUTC - Math.floor(date.getTime() / 1000) * 1000) / 6e4; // minutes
}

export function convertTimeZone({ dateStr, timeStr, fromTz, toTz }) {
  if (!dateStr || !timeStr) throw new Error('Pick both a date and a time.');
  const day = parseCalendarDate(dateStr), match = /^(\d{2}):(\d{2})$/.exec(timeStr);
  if (!match || +match[1] > 23 || +match[2] > 59) throw new Error('Enter a valid time.');
  const naive = day + (+match[1] * 60 + +match[2]) * 60000;
  // Candidate offsets around the wall time are checked by round-trip; do not
  // silently guess when DST creates a missing or repeated local time.
  const offsets = new Set();
  for (let hour=-48;hour<=48;hour+=3) offsets.add(zoneOffset(fromTz,new Date(naive+hour*3600000)));
  const candidates = [...offsets].map(o => naive-o*60000).filter(t => Math.abs(t+zoneOffset(fromTz,new Date(t))*60000-naive)<1);
  if (!candidates.length) throw new Error('That local time does not exist in the selected source time zone (clock transition).');
  if (candidates.length>1) throw new Error('That local time occurs twice in the selected source time zone (clock transition); choose an unambiguous time.');
  const ts = candidates[0];
  const d = new Date(ts);
  // Historic IANA offsets may include seconds; never silently truncate them.
  const secondsNeeded = d.getUTCSeconds() !== 0 || [fromTz, toTz].some(tz => !Number.isInteger(zoneOffset(tz, d)));
  const fmt = (tz) => new Intl.DateTimeFormat('en-US', { timeZone: tz, dateStyle: 'full', timeStyle: secondsNeeded ? 'medium' : 'short' }).format(d);
  const off = (tz) => {
    const mins = zoneOffset(tz, d);
    const sign = mins < 0 ? '-' : '+';
    const seconds = Math.round(Math.abs(mins)*60), hh=Math.floor(seconds/3600), mm=Math.floor(seconds%3600/60), ss=seconds%60;
    return `UTC${sign}${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}${ss ? `:${String(ss).padStart(2,'0')}` : ''}`;
  };
  return { from: { text: fmt(fromTz), offset: off(fromTz) }, to: { text: fmt(toTz), offset: off(toTz) }, utc: `${d.toISOString().slice(0, d.getUTCSeconds() ? 19 : 16)} UTC` };
}

// Produce wall-clock fields in the selected source zone, not the browser zone.
export function wallTimeAt(timeZone, instant = new Date()) {
  const formatter = new Intl.DateTimeFormat('en-US', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  const parts = Object.fromEntries(formatter.formatToParts(instant).filter(p => p.type !== 'literal').map(p => [p.type, p.value]));
  return { date: `${parts.year}-${parts.month}-${parts.day}`, time: `${parts.hour}:${parts.minute}` };
}

export const TIME_ZONES = (() => {
  const list = [
    'UTC', 'Pacific/Honolulu', 'America/Anchorage', 'America/Los_Angeles', 'America/Denver', 'America/Chicago',
    'America/New_York', 'America/Toronto', 'America/Mexico_City', 'America/Bogota', 'America/Sao_Paulo', 'America/Argentina/Buenos_Aires',
    'Europe/London', 'Europe/Dublin', 'Europe/Lisbon', 'Europe/Madrid', 'Europe/Paris', 'Europe/Amsterdam', 'Europe/Berlin',
    'Europe/Zurich', 'Europe/Rome', 'Europe/Stockholm', 'Europe/Warsaw', 'Europe/Athens', 'Europe/Helsinki', 'Europe/Istanbul',
    'Europe/Moscow', 'Africa/Casablanca', 'Africa/Lagos', 'Africa/Cairo', 'Africa/Johannesburg', 'Africa/Nairobi',
    'Asia/Dubai', 'Asia/Tehran', 'Asia/Karachi', 'Asia/Kolkata', 'Asia/Kathmandu', 'Asia/Dhaka', 'Asia/Bangkok', 'Asia/Jakarta',
    'Asia/Singapore', 'Asia/Hong_Kong', 'Asia/Shanghai', 'Asia/Taipei', 'Asia/Manila', 'Asia/Seoul', 'Asia/Tokyo', 'Australia/Perth',
    'Australia/Adelaide', 'Australia/Brisbane', 'Australia/Sydney', 'Pacific/Auckland', 'Pacific/Fiji',
  ];
  try {
    if (typeof Intl.supportedValuesOf === 'function') list.push(...Intl.supportedValuesOf('timeZone'));
  } catch { /* retain common-zone fallback */ }
  try {
    const local = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (local) list.push(local);
  } catch { /* retain common-zone fallback */ }
  return [...new Set(list)].sort();
})();

const defs = {
  'iso-week-calculator'(root) {
    const date = input({ type:'date', value: localDateISO(new Date()) }), grid=statsGrid(), status=statusLine('');
    const run=()=>{try{const r=isoWeek(date.value);grid.set([{label:'ISO week',value:`${r.year}-W${String(r.week).padStart(2,'0')}`,kind:'good'},{label:'ISO weekday (Monday = 1)',value:String(r.weekday)},{label:'Week starts Monday',value:r.monday},{label:'Week ends Sunday',value:r.sunday}]);status.set('ISO weeks run Monday to Sunday. Week 1 contains January 4; the week-year can differ from the calendar year.', 'info');}catch(e){grid.replaceChildren();status.set(e.message,'error');}};
    root.addEventListener('input', () => { grid.replaceChildren(); status.set('Input changed. Calculate again.', 'info'); });
    root.append(field({label:'Date',control:date,hint:'Supported dates: 1900–2100.'}),actionsRow(btn({label:'Calculate ISO week',icon:'calendar',onClick:run})),grid,status);
  },
  'business-day-calculator'(root) {
    const today = new Date(), nextWeek = new Date(today); nextWeek.setDate(today.getDate() + 7);
    const start = input({ type: 'date', value: localDateISO(today) }), end = input({ type: 'date', value: localDateISO(nextWeek) });
    const amount = input({ type: 'number', step: '1', value: '5' });
    const weekend = select({ options: [{ v: 'sat_sun', t: 'Saturday and Sunday' }, { v: 'fri_sat', t: 'Friday and Saturday' }, { v: 'sun', t: 'Sunday only' }, { v: 'none', t: 'No weekend' }, {v:'custom',t:'Custom non-working weekdays'}], value: 'sat_sun' });
    const holidays = textarea({ rows: 3, placeholder: 'YYYY-MM-DD, one date per line (optional)' });
    const includeEnd = switchChip({label:'Include end date in range count',checked:true});
    const days = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'].map((day,i)=>switchChip({label:day,checked:i===0||i===6}));
    const customWrap = h('fieldset',{style:'margin:0 0 12px;padding:12px;border:1px solid var(--border);border-radius:8px'},h('legend',{text:'Custom non-working weekdays'}),h('div',{class:'switch-row'},days));
    customWrap.hidden=true;
    const getWeekend=()=>weekend.value==='custom'?days.flatMap((el,i)=>el.querySelector('input').checked?[i]:[]):weekend.value;
    weekend.addEventListener('change',()=>{customWrap.hidden=weekend.value!=='custom';});
    const grid = statsGrid(), status = statusLine('Enter holidays manually; no holidays are automatically applied.');
    let resultISO = '';
    const copy = copyButton(() => resultISO, {label:'Copy deadline ISO date', small:false});
    const reuse = btn({label:'Use deadline as start date', variant:'secondary', onClick:()=>{ if (!resultISO) return; start.value = resultISO; invalidate(); }});
    const clearResult = () => { resultISO = ''; copy.disabled = true; reuse.disabled = true; };
    clearResult();
    const runCount = () => { clearResult(); try { const r = countBusinessDays(start.value, end.value, getWeekend(), holidays.value, includeEnd.querySelector('input').checked); grid.set([{ label: 'Working days', value: String(r.working), kind: 'good' }, { label: 'Non-working days', value: String(r.nonWorking) }, { label: 'Calendar days', value: String(r.calendarDays) }]); status.set(`Start date is included; end date is ${includeEnd.querySelector('input').checked?'included':'excluded'}. Non-working-day holidays are not subtracted twice. No holiday calendar is loaded automatically.`, 'success'); } catch (e) { grid.replaceChildren(); status.set(e.message, 'error'); } };
    const runAdd = () => { clearResult(); try { if (!amount.value.trim()) throw new Error('Enter a whole number of working days.'); const result = addBusinessDays(start.value, Number(amount.value), getWeekend(), holidays.value); resultISO = result; copy.disabled = false; reuse.disabled = false; grid.set([{ label: 'Resulting date', value: result, kind: 'good' }, { label: 'Offset (working days)', value: amount.value }]); status.set('The start date is excluded for nonzero offsets; negative values subtract. Zero returns the start date. Verify the holiday list for your region.', 'success'); } catch (e) { grid.replaceChildren(); status.set(e.message, 'error'); } };
    const scheduleCount = input({type:'number',min:1,max:31,step:1,value:'10'});
    const scheduleDirection = select({options:[{v:'forward',t:'Next working dates'},{v:'backward',t:'Previous working dates'}],value:'forward'});
    const scheduleStatus = statusLine('');
    const scheduleOut = resultPanel({label:'Working date schedule',download:true,downloadName:'working-dates.txt',placeholder:'Generate a schedule to see dates.'});
    const runSchedule = () => {
      try {
        if (!scheduleCount.value.trim()) throw new Error('Schedule length must be a whole number from 1 to 31.');
        const dates = workingDateSchedule(start.value, Number(scheduleCount.value), scheduleDirection.value, getWeekend(), holidays.value);
        scheduleOut.set([`${scheduleDirection.value === 'forward' ? 'Next' : 'Previous'} working dates from ${start.value} (start excluded).`, `Non-working weekdays: ${getExcluded(getWeekend()).map(n=>['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'][n]).join(', ') || 'none'}.`, `Manual holiday dates supplied: ${parseHolidays(holidays.value).size}; holiday list not included. No holidays loaded automatically.`, ...dates.map((date, index) => `${index + 1}. ${date} (${['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'][new Date(parseCalendarDate(date)).getUTCDay()]})`)].join('\n'));
        scheduleStatus.set(`Generated ${dates.length} working dates. Verify your holiday calendar and deadline rules.`, 'success');
      } catch (e) {scheduleOut.placeholder(); scheduleStatus.set(e.message,'error');}
    };
    const invalidate = () => { clearResult(); grid.replaceChildren(); status.set('Input changed. Calculate again.', 'info'); scheduleOut.placeholder(); scheduleStatus.set('Input changed. Generate again.', 'info'); };
    root.addEventListener('input', invalidate); root.addEventListener('change', invalidate);
    root.append(h('div', { class: 'field-row' }, field({ label: 'Start date', control: start }), field({ label: 'End date (for counting)', control: end }), field({ label: 'Weekend', control: weekend }), field({ label: 'Working days to add (negative to subtract)', control: amount })), customWrap, h('div',{class:'switch-row'},includeEnd), field({ label: 'Holidays (YYYY-MM-DD)', control: holidays, hint: 'Optional: up to 500 dates and 12,000 characters, separated by commas or new lines. No automatic holidays.' }), actionsRow(btn({ label: 'Count working days', icon: 'calendar', onClick: runCount }), btn({ label: 'Add / subtract working days', icon: 'calendar-plus', onClick: runAdd })), actionsRow(copy, reuse), grid, status,
      h('h2',{text:'Working date schedule'}),
      h('p',{class:'hint',text:'Uses the start date, non-working weekdays and manual holidays above. The start is excluded; dates are listed in the selected direction.'}),
      h('div',{class:'field-row'},field({label:'Number of working dates',control:scheduleCount}),field({label:'Schedule direction',control:scheduleDirection})),
      actionsRow(btn({label:'Generate working dates',onClick:runSchedule})),scheduleStatus,scheduleOut.panel);
  },

  'date-difference'(root) {
    const today = new Date(), tomorrow = new Date(today); tomorrow.setDate(today.getDate() + 1);
    const start = input({ type: 'date', value: localDateISO(today) });
    const end = input({ type: 'date', value: localDateISO(tomorrow) });
    const includeEnd = switchChip({ label: 'Include the end day in the count' });
    const weekend = select({options:[{v:'sat_sun',t:'Saturday and Sunday'}, {v:'fri_sat',t:'Friday and Saturday'}, {v:'sun',t:'Sunday only'}, {v:'none',t:'No weekend'}, {v:'custom',t:'Custom non-working weekdays'}],value:'sat_sun'});
    const days = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'].map((day,i)=>switchChip({label:day,checked:i===0||i===6}));
    const customWrap = h('fieldset',{style:'margin:0 0 12px;padding:12px;border:1px solid var(--border);border-radius:8px'},h('legend',{text:'Custom non-working weekdays'}),h('div',{class:'switch-row'},days));
    customWrap.hidden=true;
    weekend.addEventListener('change',()=>{customWrap.hidden=weekend.value!=='custom';});
    const getWeekend=()=>weekend.value==='custom'?days.flatMap((el,i)=>el.querySelector('input').checked?[i]:[]):weekend.value;
    const holidays = textarea({rows:3, placeholder:'YYYY-MM-DD, one date per line (optional)'});
    const grid = statsGrid();
    const status = statusLine('');
    const report = resultPanel({label:'Date difference report',download:true,downloadName:'date-difference.txt',placeholder:'Calculate a difference to create a report.'});
    const run = () => {
      try {
        const r = dateDiff(start.value, end.value, includeEnd.querySelector('input').checked, getWeekend(), holidays.value);
        grid.set([
          { label: r.reversed ? 'Days (end before start)' : 'Total days', value: r.totalDays.toLocaleString(), kind: 'good' },
          { label: 'Calendar', value: `${r.years}y ${r.months}m ${r.days}d` },
          { label: 'Weeks', value: `${r.weeks.toLocaleString()}w ${r.remainderDays}d` },
          { label: 'Business days', value: r.businessDays.toLocaleString() },
          { label: 'Non-working weekdays', value: r.weekendDays.toLocaleString() },
          { label: 'Holidays excluded', value: r.holidayCount.toLocaleString() },
          { label: 'Hours', value: r.hours.toLocaleString() },
        ]);
        report.set([
          `Entered dates: ${start.value} to ${end.value}${r.reversed ? ' (reversed; earlier date counted first)' : ''}`,
          `End date ${includeEnd.querySelector('input').checked ? 'included' : 'excluded'} in totals.`,
          `Total days: ${r.totalDays}; weeks and days: ${r.weeks}w ${r.remainderDays}d.`,
          `Calendar breakdown (end excluded): ${r.years}y ${r.months}m ${r.days}d.`,
          `Working days: ${r.businessDays}; non-working weekdays: ${r.weekendDays}; holidays excluded: ${r.holidayCount}.`,
          `Non-working weekdays: ${getExcluded(getWeekend()).map(n=>['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'][n]).join(', ') || 'none'}.`,
          `Hours: ${r.hours} (24 hours per calendar day; not elapsed time).`,
          'Holidays are manually entered; none are loaded automatically. Holidays on non-working weekdays are not counted twice.'
        ].join('\n'));
        status.set(`${r.reversed ? 'Dates were reversed; the earlier date is counted first. ' : ''}The calendar breakdown excludes the end date; the include-end switch affects day, week, weekday and hour totals only. Hours use 24 per calendar day, not DST-adjusted elapsed time. Holidays on non-working weekdays are not counted twice; no holidays are loaded automatically.`, 'info');
      } catch (e) { grid.replaceChildren(); report.placeholder(); status.set(e.message, 'error'); }
    };
    const invalidate = () => { grid.replaceChildren(); report.placeholder(); status.set('Input changed. Calculate again.', 'info'); };
    root.addEventListener('input', invalidate); root.addEventListener('change', invalidate);
    root.append(h('div', { class: 'field-row', style: 'align-items:end' },
        field({ label: 'Start date', control: start }),
        field({ label: 'End date', control: end })),
      actionsRow(btn({label:'Start: today',variant:'secondary',onClick:()=>{start.value=localDateISO(new Date()); invalidate();}}),btn({label:'End: today',variant:'secondary',onClick:()=>{end.value=localDateISO(new Date()); invalidate();}}),btn({label:'Swap dates',variant:'secondary',onClick:()=>{[start.value,end.value]=[end.value,start.value]; invalidate();}})),
      h('div', { class: 'switch-row', style: 'margin-bottom:6px' }, includeEnd),
      h('div', {class:'field-row'}, field({label:'Non-working weekdays',control:weekend})), customWrap,
      field({label:'Holidays (YYYY-MM-DD)',control:holidays,hint:'Optional; up to 500 dates and 12,000 characters, separated by commas or new lines. No holidays are loaded automatically.'}),
      actionsRow(btn({ label: 'Calculate difference', icon: 'calendar', onClick: run })), grid, status, report.panel,
      h('p', { class: 'hint', text: 'Business days exclude the selected non-working weekdays and manually entered holidays. Check holidays for your region.' }));
  },

  'date-add-calculator'(root) {
    const start = input({ type: 'date', value: localDateISO(new Date()) });
    const amount = input({ type: 'number', step: '1', value: '30' });
    const unit = select({ options: [{ v: 'days', t: 'Days' }, { v: 'weeks', t: 'Weeks' }, { v: 'months', t: 'Months' }, { v: 'years', t: 'Years' }], value: 'days' });
    const dir = select({ options: [{ v: 'add', t: 'Add (after)' }, { v: 'sub', t: 'Subtract (before)' }], value: 'add' });
    const grid = statsGrid();
    const status = statusLine('');
    let resultISO = '';
    const copy = copyButton(() => resultISO, {label:'Copy ISO date', small:false});
    const reuse = btn({label:'Use result as start date', variant:'secondary', onClick:()=>{ if (!resultISO) return; start.value = resultISO; invalidate(); }});
    copy.disabled = true; reuse.disabled = true;
    const durationInputs = Object.fromEntries(['years', 'months', 'weeks', 'days'].map(key => [key, input({ type: 'number', min: 0, max: 100000, step: 1, value: '0' })]));
    const run = (combined = false) => {
      try {
        const iso = combined
          ? dateAddDurationISO(start.value, Object.fromEntries(Object.entries(durationInputs).map(([key, el]) => [key, el.value === '' ? NaN : Number(el.value)])), dir.value)
          : dateAddISO(start.value, amount.value === '' ? NaN : Number(amount.value), unit.value, dir.value);
        const utc = new Date(parseCalendarDate(iso)), local = localDateFromISO(iso);
        resultISO = iso; copy.disabled = false; reuse.disabled = false;
        grid.set([
          { label: 'Resulting date', value: utc.toLocaleDateString(undefined, { dateStyle: 'full', timeZone: 'UTC' }), kind: 'good' },
          { label: 'ISO', value: iso },
          { label: 'Weekday', value: utc.toLocaleDateString(undefined, { weekday: 'long', timeZone: 'UTC' }) },
          { label: 'Unix (s)', value: local ? String(Math.floor(local.getTime() / 1000)) : 'Unavailable (local date skipped)' },
        ]);
        status.set(`${combined ? 'Applied years, months, weeks and days in that order. ' : ''}Month-end dates are clamped (Jan 31 + 1 month = Feb 28/29). Unix seconds use the browser’s local start of day, not UTC midnight; a skipped local date has no Unix value.`, 'success');
      } catch (e) { resultISO = ''; copy.disabled = true; reuse.disabled = true; grid.replaceChildren(); status.set(e.message, 'error'); }
    };
    const invalidate = () => { resultISO = ''; copy.disabled = true; reuse.disabled = true; grid.replaceChildren(); status.set('Input changed. Calculate again.', 'info'); };
    root.addEventListener('input', invalidate); root.addEventListener('change', invalidate);
    root.append(field({ label: 'Start date', control: start }),
      actionsRow(btn({label:'Start: today',variant:'secondary',onClick:()=>{start.value=localDateISO(new Date()); invalidate();}})),
      h('div', { class: 'field-row', style: 'align-items:end' },
        field({ label: 'Amount', control: amount }),
        field({ label: 'Unit', control: unit }),
        field({ label: 'Direction', control: dir })),
      actionsRow(btn({ label: 'Calculate', icon: 'calendar-plus', onClick: () => run(false) })),
      h('details', { class: 'date-combined' }, h('summary', { text: 'Add or subtract a combined duration' }),
        h('p', { class: 'hint', text: 'Uses the start date and direction above. Years, then months are applied and clamped separately, then weeks and days.' }),
        h('div', { class: 'field-row' }, ...Object.entries(durationInputs).map(([key, control]) => field({ label: key[0].toUpperCase() + key.slice(1), control }))),
        actionsRow(btn({ label: 'Calculate combined duration', variant: 'secondary', onClick: () => run(true) }))), grid, actionsRow(copy, reuse), status);
  },

  'time-zone-converter'(root) {
    const now = new Date();
    const dateIn = input({ type: 'date', value: localDateISO(now) });
    const timeIn = input({ type: 'time', value: `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}` });
    const fromTz = select({ options: TIME_ZONES.map((tz) => ({ v: tz, t: tz })), value: Intl.DateTimeFormat().resolvedOptions().timeZone });
    const toTz = select({ options: TIME_ZONES.map((tz) => ({ v: tz, t: tz })), value: 'UTC' });
    const fromManual = input({ type:'text', maxlength:100, placeholder:'e.g. America/Phoenix' });
    const toManual = input({ type:'text', maxlength:100, placeholder:'e.g. Pacific/Chatham' });
    const zone = (manual, fallback, label) => {
      const value = manual.value.trim() || fallback.value;
      try { new Intl.DateTimeFormat('en-US', {timeZone:value}); }
      catch { throw new Error(`${label} time zone is not recognized by this browser.`); }
      return value;
    };
    const grid = statsGrid();
    const status = statusLine('Your browser’s timezone database is used. Missing or repeated clock-transition times must be changed to an unambiguous time.');
    const run = () => {
      try {
        const source = zone(fromManual, fromTz, 'Source'), target = zone(toManual, toTz, 'Target');
        const r = convertTimeZone({ dateStr: dateIn.value, timeStr: timeIn.value, fromTz: source, toTz: target });
        grid.set([
          { label: `Source (${source.split('/').pop().replace(/_/g, ' ')})`, value: r.from.text, kind: '' },
          { label: `Target (${target.split('/').pop().replace(/_/g, ' ')})`, value: r.to.text, kind: 'good' },
          { label: 'Source offset', value: r.from.offset },
          { label: 'Target offset', value: r.to.offset },
          { label: 'As UTC', value: r.utc },
        ]);
        status.set('Converted ✓', 'success');
      } catch (e) { grid.replaceChildren(); status.set(e.message, 'error'); }
    };
    const invalidate = () => { grid.replaceChildren(); status.set('Input changed. Convert again.', 'info'); };
    root.addEventListener('input', invalidate); root.addEventListener('change', invalidate);
    root.append(h('div', { class: 'field-row', style: 'align-items:end' },
        field({ label: 'Date', control: dateIn }),
        field({ label: 'Time', control: timeIn }),
        field({ label: 'From zone', control: fromTz }),
        field({ label: 'To zone', control: toTz })),
      h('div', {class:'field-row'},
        field({label:'Source zone override (optional)', control:fromManual, hint:'A browser-supported IANA identifier overrides the From zone list.'}),
        field({label:'Target zone override (optional)', control:toManual, hint:'A browser-supported IANA identifier overrides the To zone list.'})),
      actionsRow(btn({ label: 'Convert', icon: 'globe', onClick: run }),
        btn({ label: 'Now', variant: 'secondary', onClick: () => {
          try {
            const nowInSource = wallTimeAt(zone(fromManual, fromTz, 'Source'));
            dateIn.value = nowInSource.date;
            timeIn.value = nowInSource.time;
            run();
          } catch (e) { grid.replaceChildren(); status.set(e.message, 'error'); }
        } })),
      grid, status, h('p', { class: 'hint', text: 'Now uses the source override if present, otherwise the selected source zone, and rounds down to the minute. Zone availability and rules depend on your browser.' }));
    run();
  },

  'pomodoro-timer'(root) {
    const STORAGE_KEY = 'iht-pomodoro-sessions';
    const baseTitle = document.title;
    let phase = 'focus';
    let completedFocus = 0;
    let running = false;
    let remainingSec = 25 * 60;
    let totalSec = 25 * 60;
    let endEpoch = 0;
    let tickId = null;

    const readLog = () => {
      try {
        const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
        return Array.isArray(raw) ? raw.filter(s => s && typeof s.date === 'string' && typeof s.time === 'string' && typeof s.task === 'string' && Number.isFinite(s.minutes) && s.minutes > 0 && s.minutes <= 120).slice(0, 20) : [];
      } catch { return []; }
    };
    const writeLog = (entries) => {
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify(entries.slice(0, 20))); } catch { /* private mode */ }
    };
    let sessions = readLog();

    const focusMins = input({ type: 'number', min: '1', max: '120', step: '1', value: '25', 'aria-label': 'Focus minutes' });
    const shortMins = input({ type: 'number', min: '1', max: '60', step: '1', value: '5', 'aria-label': 'Short break minutes' });
    const longMins = input({ type: 'number', min: '1', max: '90', step: '1', value: '15', 'aria-label': 'Long break minutes' });
    const taskInput = input({ type: 'text', placeholder: 'What are you focusing on right now? (optional)', 'aria-label': 'Current focus task' });
    const chimeSwitch = switchChip({ label: 'Play gentle chime when timer finishes', checked: true });

    const durationFor = (p) => {
      const el = p === 'focus' ? focusMins : p === 'short' ? shortMins : longMins;
      const minutes = Number(el.value);
      if (!el.value || !Number.isInteger(minutes) || minutes < 1 || minutes > Number(el.max)) return null;
      return minutes * 60;
    };

    const phaseCtrl = segControl({
      ariaLabel: 'Timer mode',
      options: [
        { v: 'focus', t: 'Focus' },
        { v: 'short', t: 'Short break' },
        { v: 'long', t: 'Long break' },
      ],
      value: 'focus',
      onChange: (val) => switchPhase(val),
    });

    const phaseLabel = h('span', { class: 'pomo-phase-label', text: 'Focus session' });
    const clockEl = h('div', { class: 'pomo-clock', role: 'timer', 'aria-live': 'off', text: '25:00' });
    const barFill = h('div', { class: 'pomo-bar-fill' });
    const barWrap = h('div', { class: 'pomo-bar' }, barFill);
    const grid = statsGrid();
    const logList = h('ul', { class: 'pomo-log' });
    const status = statusLine('Press Start (or Spacebar) to begin a distraction-free focus block. Timer stays accurate even if you switch tabs.');

    const playChime = () => {
      if (!chimeSwitch.querySelector('input').checked) return;
      try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        const ctx = new AudioCtx();
        const now = ctx.currentTime;
        [523.25, 659.25].forEach((freq, idx) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.value = freq;
          gain.gain.setValueAtTime(0.001, now + idx * 0.22);
          gain.gain.exponentialRampToValueAtTime(0.14, now + idx * 0.22 + 0.03);
          gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.22 + 0.55);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now + idx * 0.22);
          osc.stop(now + idx * 0.22 + 0.6);
        });
      } catch { /* audio blocked */ }
    };

    const renderStatsAndLog = () => {
      const todayKey = localDateISO(new Date());
      const todaySessions = sessions.filter((s) => s.date === todayKey);
      const todayMins = todaySessions.reduce((sum, s) => sum + (Number(s.minutes) || 0), 0);
      grid.set([
        { label: 'Focus blocks today', value: String(todaySessions.length), kind: todaySessions.length > 0 ? 'good' : '' },
        { label: 'Focused minutes today', value: `${todayMins} min` },
        { label: 'Current cycle', value: `${(completedFocus % 4) + 1} / 4` },
      ]);
      if (!sessions.length) {
        logList.replaceChildren(h('li', { class: 'pomo-log-empty', text: 'Completed focus sessions appear here (saved only in your browser).' }));
      } else {
        logList.replaceChildren(...sessions.slice(0, 8).map((s) =>
          h('li', { class: 'pomo-log-item' },
            h('span', { class: 'pomo-log-task', text: s.task || 'Focus session' }),
            h('span', { class: 'pomo-log-meta', text: `${s.minutes}m · ${s.time}` }))));
      }
    };

    const syncDisplay = () => {
      const text = formatClock(remainingSec);
      clockEl.textContent = text;
      const pct = totalSec > 0 ? Math.min(100, Math.max(0, ((totalSec - remainingSec) / totalSec) * 100)) : 0;
      barFill.style.width = `${pct.toFixed(1)}%`;
      const name = phase === 'focus' ? 'Focus' : phase === 'short' ? 'Short break' : 'Long break';
      phaseLabel.textContent = `${name} session`;
      document.title = running ? `${text} — ${name} | iHaveTools` : baseTitle;
    };

    const stopTick = () => {
      if (tickId) { clearInterval(tickId); tickId = null; }
      running = false;
      startBtn.textContent = 'Start';
      document.title = baseTitle;
    };

    const finishPhase = () => {
      stopTick();
      playChime();
      if (phase === 'focus') {
        completedFocus++;
        const mins = Math.round(totalSec / 60);
        const now = new Date();
        sessions = [{
          date: localDateISO(now),
          time: now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          minutes: mins,
          task: taskInput.value.trim() || 'Deep focus session',
        }, ...sessions].slice(0, 20);
        writeLog(sessions);
        renderStatsAndLog();
      }
      const next = nextPomodoroPhase(phase, completedFocus, 4);
      if (!switchPhase(next, false)) return;
      status.set(
        next === 'focus' ? 'Break finished — ready for your next focus block!' : `Focus block complete ✓ Time for a ${next === 'long' ? 'long' : 'short'} break.`,
        'success'
      );
    };

    const switchPhase = (nextPhase, announce = true) => {
      stopTick();
      phase = nextPhase;
      phaseCtrl.setValue?.(nextPhase);
      totalSec = durationFor(nextPhase) ?? 0;
      remainingSec = totalSec;
      syncDisplay();
      if (!totalSec) { status.set('Enter a whole duration within the displayed limits before starting.', 'error'); return false; }
      if (announce) status.set(`Switched to ${nextPhase === 'focus' ? 'Focus' : nextPhase === 'short' ? 'Short break' : 'Long break'} (${Math.round(totalSec / 60)} min).`, 'info');
      return true;
    };

    const toggleRun = () => {
      if (running) {
        remainingSec = Math.max(0, Math.ceil((endEpoch - Date.now()) / 1000));
        stopTick();
        syncDisplay();
        status.set('Timer paused.', 'info');
        return;
      }
      const selectedDuration = durationFor(phase);
      if (selectedDuration == null) { status.set('Enter a whole duration within the displayed limits before starting.', 'error'); return; }
      if (remainingSec <= 0 || totalSec !== selectedDuration) {
        totalSec = selectedDuration;
        remainingSec = totalSec;
      }
      running = true;
      endEpoch = Date.now() + remainingSec * 1000;
      startBtn.textContent = 'Pause';
      syncDisplay();
      status.set(phase === 'focus' ? 'Focus timer running… stay in the zone.' : 'Break timer running… step away and recharge.', 'info');
      tickId = setInterval(() => {
        const left = Math.max(0, Math.ceil((endEpoch - Date.now()) / 1000));
        remainingSec = left;
        syncDisplay();
        if (left <= 0) finishPhase();
      }, 250);
    };

    const resetTimer = () => {
      stopTick();
      totalSec = durationFor(phase) ?? 0;
      remainingSec = totalSec;
      syncDisplay();
      status.set(totalSec ? 'Timer reset.' : 'Enter a whole duration within the displayed limits before starting.', totalSec ? 'info' : 'error');
    };

    const startBtn = btn({ label: 'Start', icon: 'play', onClick: toggleRun });
    const resetBtn = btn({ label: 'Reset', variant: 'secondary', icon: 'refresh', onClick: resetTimer });
    const skipBtn = btn({
      label: 'Next phase',
      variant: 'ghost',
      icon: 'arrow-right',
      onClick: () => switchPhase(nextPomodoroPhase(phase, phase === 'focus' ? completedFocus + 1 : completedFocus, 4)),
    });
    const clearLogBtn = btn({
      label: 'Clear history',
      variant: 'ghost',
      small: true,
      onClick: () => { sessions = []; writeLog([]); renderStatsAndLog(); status.set('Session history cleared.', 'info'); },
    });

    [focusMins, shortMins, longMins].forEach((el) => el.addEventListener('change', () => {
      if (!running) resetTimer();
    }));

    const onKey = (e) => {
      if (document.activeElement?.closest('input,textarea,select,button,a[href],[contenteditable],[role=button]')) return;
      if (e.code === 'Space') { e.preventDefault(); toggleRun(); }
      else if (e.key.toLowerCase() === 'r' && !e.ctrlKey && !e.metaKey) { e.preventDefault(); resetTimer(); }
    };
    document.addEventListener('keydown', onKey);
    window.addEventListener('pagehide', () => { stopTick(); document.removeEventListener('keydown', onKey); }, { once: true });

    const stage = h('div', { class: 'pomo-stage' },
      phaseCtrl,
      phaseLabel,
      clockEl,
      barWrap,
      actionsRow(startBtn, resetBtn, skipBtn));

    root.append(
      stage,
      h('div', { style: 'margin-top:16px' }, field({ label: 'Current task (optional)', control: taskInput })),
      h('div', { class: 'field-row' },
        field({ label: 'Focus (min)', control: focusMins }),
        field({ label: 'Short break (min)', control: shortMins }),
        field({ label: 'Long break (min)', control: longMins })),
      h('div', { class: 'switch-row', style: 'margin-bottom:14px' }, chimeSwitch),
      grid,
      h('div', { class: 'pomo-log-head' },
        h('span', { class: 'field-legend', text: 'Recent focus log (local browser only)' }),
        clearLogBtn),
      logList,
      status
    );
    syncDisplay();
    renderStatsAndLog();
  },
};

export function formatClock(totalSeconds) {
  const s = Math.max(0, Math.floor(Number(totalSeconds) || 0));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  const mm = String(mins).padStart(2, '0');
  const ss = String(secs).padStart(2, '0');
  return hrs > 0 ? `${hrs}:${mm}:${ss}` : `${mm}:${ss}`;
}

export function nextPomodoroPhase(currentPhase, completedFocusCount = 0, longBreakInterval = 4) {
  if (currentPhase !== 'focus') return 'focus';
  const interval = Math.max(1, Number(longBreakInterval) || 4);
  return completedFocusCount > 0 && completedFocusCount % interval === 0 ? 'long' : 'short';
}

export function mount(id) { mountTool(id, defs); }
export const __test = { dateDiff, dateAdd, convertTimeZone, zoneOffset, TIME_ZONES, wallTimeAt, countBusinessDays, addBusinessDays, parseCalendarDate, localDateISO, formatClock, nextPomodoroPhase };
