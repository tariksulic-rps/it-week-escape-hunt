#!/usr/bin/env node
/*
 * Fair-play report for the LOCKDOWN escape hunt.
 *
 * 1. In the Google Sheet open the "Log" tab > File > Download > Comma-separated values (.csv).
 * 2. Edit tools/timetable.json (your break times).
 * 3. node tools/analyze-log.js Log.csv [tools/timetable.json]
 *
 * It prints for every team:
 *   - active playing time (gaps longer than 10 minutes count as a pause) + 5 min per hint
 *   - layers solved suspiciously fast (see FAST below)
 *   - terminal (layer 7) solved on the first tap
 *   - how many game actions happened during lessons (not breaks)
 * It only finds things worth asking about. Talk to the team before you decide anything.
 */
const fs = require('fs');
const path = require('path');

const FAST = { 2: 90, 3: 90, 4: 240, 5: 45, 6: 120, 8: 60, 9: 30 };   // seconds; faster than this = suspicious
const GATES = [2, 3, 5, 7, 9];                                           // layers that start with a QR scan
const GAP_MIN = 10, PAUSE_COUNT_MIN = 5, HINT_MIN = 5;

const [csvFile, ttFile = path.join(__dirname, 'timetable.json')] = process.argv.slice(2);
if (!csvFile) { console.log('Usage: node tools/analyze-log.js Log.csv [timetable.json]'); process.exit(1); }
const timetable = JSON.parse(fs.readFileSync(ttFile, 'utf8'));          // { "breaks": [["09:15","09:20"], ...], "day": ["08:30","15:00"] }

function parseCsv(t) {
  const rows = []; let r = [], f = '', q = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (q) { if (c === '"' && t[i + 1] === '"') { f += '"'; i++; } else if (c === '"') q = false; else f += c; }
    else if (c === '"') q = true; else if (c === ',') { r.push(f); f = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && t[i + 1] === '\n') i++; r.push(f); rows.push(r); r = []; f = ''; }
    else f += c;
  }
  if (f || r.length) { r.push(f); rows.push(r); }
  return rows.filter(x => x.length >= 4);
}
// Sheets exports dates like "12/10/2026 8:24:21" (US) or "10.12.2026 08:24:21" (EU) or ISO.
function toMs(s) {
  let m = s.match(/(\d+)[./-](\d+)[./-](\d+)[ T](\d+):(\d+)(?::(\d+))?/);
  if (!m) return NaN;
  let [, a, b, c, h, mi, se] = m.map(Number);
  if (a > 1000) return new Date(a, b - 1, c, h, mi, se || 0).getTime();   // ISO y-m-d
  const us = s.includes('/');                                             // US m/d/y, EU d.m.y
  return new Date(c, (us ? a : b) - 1, us ? b : a, h, mi, se || 0).getTime();
}
const hhmm = ms => { const d = new Date(ms); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
const inBreak = ms => {
  const t = hhmm(ms);
  if (t < timetable.day[0] || t >= timetable.day[1]) return true;        // before/after school counts as free time
  return timetable.breaks.some(([a, b]) => t >= a && t < b);
};

const rows = parseCsv(fs.readFileSync(csvFile, 'utf8')).slice(1);
const T = {};
for (const [time, code, name, act, det = ''] of rows) {
  const t = toMs(time); if (isNaN(t)) continue;
  const x = T[code] = T[code] || { name, avail: null, wrong: {}, hints: 0, term: 0, email: null, fast: [], solved: 0, fin: null, times: [], inLesson: 0, actions: 0 };
  if (act !== 'email') { x.times.push(t); x.actions++; if (!inBreak(t)) x.inLesson++; }
  if (act === 'register' || act === 'scan') x.avail = t;
  else if (act === 'hint') x.hints++;
  else if (act === 'terminal') x.term++;
  else if (act === 'email') { if (!x.email) x.email = t; }
  else if (act === 'wrong') { const L = +(det.match(/Layer (\d+)/) || [])[1]; x.wrong[L] = (x.wrong[L] || 0) + 1; }
  else if (act === 'solve') {
    const L = +(det.match(/Layer (\d+)/) || [])[1];
    const from = L === 6 && x.email ? x.email : x.avail;
    const sec = Math.round((t - from) / 1000);
    if (FAST[L] && sec < FAST[L]) x.fast.push(`L${L} in ${sec}s`);
    if (L === 7 && x.term === 0) x.fast.push('L7 terminal first tap');
    if ((x.wrong[L] || 0) >= 6) x.fast.push(`L${L}: ${x.wrong[L]} wrong (guessing?)`);
    x.solved = L; if (L === 9) x.fin = t;
    if (!GATES.includes(L + 1)) x.avail = t;
  }
}

const out = Object.entries(T).map(([code, x]) => {
  const tt = x.times.sort((a, b) => a - b), end = x.fin || tt[tt.length - 1];
  let active = 0;
  for (let i = 1; i < tt.length && tt[i] <= end; i++) { const g = tt[i] - tt[i - 1]; active += g <= GAP_MIN * 60000 ? g : PAUSE_COUNT_MIN * 60000; }
  const act = Math.round(active / 60000);
  return { code, name: x.name, layers: x.solved, fin: x.fin ? hhmm(x.fin) : '', active: act, hints: x.hints,
    score: act + x.hints * HINT_MIN, lessons: `${x.inLesson}/${x.actions}`, flags: x.fast.join('; ') };
}).sort((a, b) => (b.layers - a.layers) || (a.score - b.score));

console.log('| # | Team | Code | Layers | Finished | Active min | Hints | Score | Actions in lessons | Worth asking about |');
console.log('|---|---|---|---|---|---|---|---|---|---|');
out.forEach((o, i) => console.log(`| ${i + 1} | ${o.name} | ${o.code} | ${o.layers}/9 | ${o.fin} | ${o.active} | ${o.hints} | ${o.score} | ${o.lessons} | ${o.flags || '-'} |`));
console.log(`\nScore = active playing time (gaps over ${GAP_MIN} min count as ${PAUSE_COUNT_MIN} min) + ${HINT_MIN} min per hint. Lower is better.`);
