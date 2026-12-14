/*******************************************************************
 *  LOCKDOWN - IT Week Escape Hunt  (Google Apps Script web app)
 *  https://github.com/tariksulic-rps/it-week-escape-hunt
 *
 *  Pages (same web app link):
 *    .../exec                          -> the game (students scan the QR on the TV)
 *    .../exec?page=tv                  -> live leaderboard + start QR for the TV
 *    .../exec?page=print&key=ADMIN_KEY -> printable cards + organiser sheet
 *    .../exec?page=morse&k=...         -> Morse light page (the link comes by email)
 *
 *  Every team gets its OWN answers (made on Google's server when the team registers).
 *  Answers are never sent to the phone, so they cannot be found in the page or by sharing.
 *
 *  First time: choose "setup" in the menu above and click Run.
 *  Hunt day: run "installMailTrigger" in the morning, "removeMailTrigger" after the hunt.
 *******************************************************************/

// ======================= SETTINGS (change these) =======================
const CONFIG = {
  GAME_NAME: 'LOCKDOWN',
  EVENT: 'IT Week 2026',
  ADMIN_KEY: 'change-me-please',      // password for the print page. Change it!
  // Layer 1 (poster) password, stored only as a hash. To change it: run makeHash (see the bottom of this file).
  POSTER_HASH: '42995d05a766301c8590028352c6344a52683ba30f86fa2c12826ef99e14b724',   // = PIXEL
  HUNT_EMAIL: '',                 // empty = your own address with +hunt (you+hunt@...)
  HINT_PENALTY_MIN: 5,            // each hint adds 5 minutes to the team's time
  WRONG_LIMIT: 3,                 // after 3 wrong answers in a row ...
  LOCK_SECONDS: 30,               // ... the team waits 30 seconds
  TERMINAL_TRIES: 4,              // layer 7: guesses before the terminal locks
  APP_URL: '',                    // empty = automatic. Google Workspace (school) account? Paste the
                                  // .../a/macros/<your-domain>/s/.../exec link here (see docs/SETUP.md)
};

// QR cards (gates). code = secret inside the QR, place = where you put it (students never see "place").
const GATES = {
  2: { code: 'BK7Q', place: 'Library (with the CIPHER KEY card)', where: 'Thousands of pages, very little noise. The next access point is where the books live.' },
  3: { code: 'FD3M', place: 'Canteen (with the SERVER LOG poster)', where: 'Here bytes become bites. Find the access point where you eat.' },
  5: { code: 'EN8W', place: 'Main entrance', where: 'Every morning all users log in through this door. Find the access point at the main entrance.' },
  7: { code: 'LB2X', place: 'IT lab', where: 'Go to where the machines live. A terminal is waiting for you in the IT lab.' },
  9: { code: 'TQ6K', place: "IT teacher's office", where: "The final access point is guarded by a human. Go to the IT teacher's office." },
};

const TITLES = ['Boot password', 'Library cipher', 'Server log', 'Staircase bits', 'Python brain', 'Signal from the server',
  'Terminal hack', 'Infinite loop?', 'Final login'];
const DIFFS = ['EASY', 'EASY', 'EASY', 'MEDIUM', 'MEDIUM', 'MEDIUM', 'HARD', 'HARD', 'HARD'];
const SUCCESS = [
  'Layer 1 open. BYTE did not expect you to be that fast.',
  'Decoded! Write this password down. You will need it again.',
  'Found it in the log. Write it down!',
  'All those stairs paid off. Write the password down!',
  'Correct. You are faster than the Python interpreter!',
  'Signal decoded. Write it down!',
  'ACCESS GRANTED. You out-hacked the terminal. Write the password down!',
  'The loop ended. Only one password left...',
  'SYSTEM UNLOCKED. BYTE gives up and wants to be your friend.',
];
const N_LEVELS = 9;

// =====================================================================
//  Below this line you do not need to change anything.
// =====================================================================
const TEAM_HEAD = ['Code', 'Team', 'Members', 'Level', 'Unlocked', 'Started', 'Last solve', 'Finished',
  'Hints', 'Hint levels', 'Wrong', 'Lock until', 'Morse key', 'Hidden', 'Answers (organiser)', 'Data'];

function doGet(e) {
  const p = (e && e.parameter) || {};
  const page = String(p.page || 'app');
  rememberUrl_();
  let file = 'App';
  const data = { appUrl: appUrl_(), game: CONFIG.GAME_NAME, event: CONFIG.EVENT, total: N_LEVELS, penalty: CONFIG.HINT_PENALTY_MIN };
  if (page === 'tv') {
    file = 'Tv';
  } else if (page === 'print') {
    if (String(p.key || '') !== CONFIG.ADMIN_KEY) return simple_('Wrong or missing key.');
    file = 'Print';
    data.gates = Object.keys(GATES).map(n => ({ n: Number(n), title: TITLES[n - 1], code: GATES[n].code, place: GATES[n].place }));
    data.titles = TITLES; data.diffs = DIFFS;
    data.subst = DATA.SUBST; data.log = DATA.LOG; data.cards = DATA.CARDNUM;
    data.huntEmail = huntEmail_();
  } else if (page === 'morse') {
    const t = readTeams_().find(x => x.morseKey && x.morseKey === String(p.k || ''));
    if (!t) return simple_('This light link is not valid. Send the email again with your team code.');
    file = 'Morse';
    data.team = t.name;
    data.pattern = toMorse_(t.d.w[3]);
  } else {
    data.scan = up_(p.s);
    data.teamParam = up_(p.t);
  }
  const t = HtmlService.createTemplateFromFile(file);
  t.data = data;
  return t.evaluate()
    .setTitle(CONFIG.GAME_NAME + ' - ' + CONFIG.EVENT)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1, maximum-scale=1');
}

function simple_(msg) {
  return HtmlService.createHtmlOutput('<body style="background:#0d1117;color:#e6edf3;font:18px monospace;padding:30px">' + msg + '</body>')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

// ----------------------- API used by the pages -----------------------
function apiRegister(name, members) {
  name = clean_(name, 24);
  members = (members || []).map(m => title_(clean_(m, 30))).filter(Boolean).slice(0, 3);
  if (name.length < 2) return { error: 'Please write a team name.' };
  if (members.length < 2) return { error: 'Write the name and surname of every member (2 or 3 people).' };
  if (members.some(m => m.split(' ').length < 2)) return { error: 'Write name AND surname for every member.' };
  return withLock_(() => {
    const teams = readTeams_();
    if (teams.some(t => t.name.toLowerCase() === name.toLowerCase())) return { error: 'This team name is taken. Choose another one.' };
    if (new Set(members.map(m => m.toLowerCase())).size < members.length) return { error: 'Every member must be a different person.' };
    for (const m of members) {
      const other = teams.find(t => t.members.toLowerCase().split(', ').indexOf(m.toLowerCase()) >= 0);
      if (other) return { error: m + ' is already in team "' + other.name + '". Use "Already a team?" below to continue.' };
    }
    let code;
    do { code = 'ABCDEFGHJKMNPQRSTUVWXYZ'[Math.floor(Math.random() * 23)] + randomCode_(4); } while (teams.some(t => t.code === code));
    const now = Date.now();
    const t = { code, name, members: members.join(', '), level: 0, unlocked: true, started: now, lastSolve: now,
      finished: 0, hints: 0, hintLevels: '', wrong: 0, lockUntil: 0, morseKey: '', hidden: false, d: newTeamData_() };
    sheet_('Teams').appendRow(teamRow_(t));
    log_(t, 'register', t.members);
    return { state: state_(t), msg: 'Welcome, ' + name + '!' };
  });
}

// Continue on another phone: team code, OR team name + one member's name.
function apiResume(codeOrName, member) {
  const teams = readTeams_();
  const c = up_(codeOrName);
  let t = teams.find(x => x.code === c);
  if (!t) {
    const n = clean_(codeOrName, 24).toLowerCase(), m = title_(clean_(member, 30)).toLowerCase();
    t = teams.find(x => x.name.toLowerCase() === n);
    if (t && (!m || t.members.toLowerCase().split(', ').indexOf(m) < 0))
      return { error: 'Found the team, but the member name does not match. Write the name and surname of one member.' };
  }
  return t ? { state: state_(t) } : { error: 'Team not found. Check the team name or code.' };
}

function apiState(code) {
  const t = findTeam_(code);
  return t ? { state: state_(t) } : { error: 'Team code not found.' };
}

function apiScan(code, gate) {
  gate = up_(gate);
  return withLock_(() => {
    const t = findTeam_(code);
    if (!t) return { error: 'Team code not found.' };
    const n = Number(Object.keys(GATES).find(k => GATES[k].code === gate) || 0);   // layer number 1..9
    const idx = n - 1;
    let msg;
    if (!n) msg = 'Unknown access code. Check it again.';
    else if (t.finished || idx < t.level || (idx === t.level && t.unlocked)) msg = 'You already used this access point.';
    else if (idx > t.level) msg = 'ACCESS DENIED. This access point belongs to a later layer. Solve your current layer first!';
    else {
      t.unlocked = true; writeTeam_(t); log_(t, 'scan', 'Layer ' + n);
      return { state: state_(t), msg: 'ACCESS GRANTED', good: true };
    }
    return { state: state_(t), msg };
  });
}

function apiAnswer(code, text) {
  return withLock_(() => {
    const t = findTeam_(code);
    if (!t) return { error: 'Team code not found.' };
    if (t.finished) return { state: state_(t) };
    const now = Date.now();
    if (t.lockUntil > now) return { state: state_(t), msg: 'Firewall locked. Wait ' + Math.ceil((t.lockUntil - now) / 1000) + ' s.' };
    if (!t.unlocked) return { state: state_(t), msg: 'Find the access point first.' };
    const given = norm_(text);
    if (!given) return { state: state_(t) };
    if (t.level === 6) return terminalGuess_(t, given, now);
    if (isCorrect_(t, t.level, given)) return solve_(t, now);
    t.wrong++;
    let msg = 'Wrong answer. Try again.';
    if (t.wrong >= CONFIG.WRONG_LIMIT) {
      t.wrong = 0; t.lockUntil = now + CONFIG.LOCK_SECONDS * 1000;
      msg = 'Wrong! Firewall locked for ' + CONFIG.LOCK_SECONDS + ' seconds.';
    }
    writeTeam_(t); log_(t, 'wrong', 'Layer ' + (t.level + 1) + ': ' + String(text).slice(0, 30));
    return { state: state_(t), msg };
  });
}

function apiHint(code) {
  return withLock_(() => {
    const t = findTeam_(code);
    if (!t) return { error: 'Team code not found.' };
    if (t.finished || !t.unlocked) return { state: state_(t) };
    const used = hintSet_(t);
    if (!used.includes(t.level)) {
      used.push(t.level); t.hintLevels = used.map(n => 'L' + (n + 1)).join(' '); t.hints = used.length;
      writeTeam_(t); log_(t, 'hint', 'Layer ' + (t.level + 1));
    }
    return { state: state_(t) };
  });
}

// Survey at the end: rating 1-10 + short comment, saved in the Survey tab.
function apiSurvey(code, rating, comment) {
  const t = findTeam_(code);
  if (!t || !t.finished) return { error: 'Finish the game first.' };
  rating = Math.round(Number(rating));
  if (!(rating >= 1 && rating <= 10)) return { error: 'Choose a number from 1 to 10.' };
  return withLock_(() => {
    const sh = surveySheet_();
    if (sh.getDataRange().getValues().some(r => String(r[1]) === t.code)) return { state: state_(t), msg: 'You already sent the survey. Thank you!' };
    sh.appendRow([new Date(), t.code, t.name, t.members, rating, clean_(comment, 300)]);
    return { state: state_(t), msg: 'Thank you!' };
  });
}
function surveySheet_() {
  let sh = ss_().getSheetByName('Survey');
  if (!sh) { sh = ss_().insertSheet('Survey'); sh.appendRow(['Time', 'Code', 'Team', 'Members', 'Rating (1-10)', 'Comment']); sh.setFrozenRows(1); }
  return sh;
}

function apiBoard() {
  const cache = CacheService.getScriptCache();
  const hit = cache.get('board');
  if (hit) return JSON.parse(hit);
  const tz = Session.getScriptTimeZone();
  const teams = readTeams_().filter(t => !t.hidden);
  const rows = teams.map(t => {
    const pen = t.hints * CONFIG.HINT_PENALTY_MIN * 60000;
    const score = (t.finished || t.lastSolve || t.started) + pen;
    return { name: t.name, members: t.members, done: t.level, finished: !!t.finished, hints: t.hints, score,
      time: t.finished ? Utilities.formatDate(new Date(score), tz, 'HH:mm') : '' };
  }).sort((a, b) => (b.finished - a.finished) || b.done - a.done || a.score - b.score);
  const hiddenNames = readTeams_().filter(t => t.hidden).map(t => t.name);
  const events = sheet_('Log').getDataRange().getValues().slice(1)
    .filter(r => (r[3] === 'solve' || r[3] === 'register') && hiddenNames.indexOf(String(r[2])) < 0).slice(-6).reverse()
    .map(r => ({ time: Utilities.formatDate(new Date(r[0]), tz, 'HH:mm'), team: String(r[2]), what: r[3] === 'solve' ? 'cracked ' + r[4] : 'joined the hunt' }));
  const out = { rows, total: N_LEVELS, events, finished: rows.filter(r => r.finished).map(r => r.name) };
  cache.put('board', JSON.stringify(out), 5);
  return out;
}

// ----------------------- per-team puzzles -----------------------
function newTeamData_() {
  const f = pick_(DATA.FINAL);
  const w = DATA.POOLS.map((pool, i) => pick_(pool.filter(x => x[0] === f[i] && x !== f)));
  // layer 3: coordinates of each letter in the SERVER LOG
  const c = w[1].split('').map(ch => {
    const spots = [];
    DATA.LOG.forEach((line, li) => line.split(' ').forEach((word, wi) => word.split('').forEach((x, ci) => { if (x === ch) spots.push([li + 1, wi + 1, ci + 1]); })));
    return pick_(spots);
  });
  const k = 2 + Math.floor(Math.random() * 4);                       // layer 5 multiplier 2..5
  const n = pick_([7, 9, 11, 12, 13, 14, 15, 17, 18, 19, 22, 28]);   // layer 8 start number
  return { f, w, c, k, n, term: newTerminal_(w[4]) };
}

function newTerminal_(secret) {
  const pool = DATA.POOLS[4].filter(x => x !== secret);
  const like = x => x.split('').filter((ch, i) => ch === secret[i]).length;
  const near = shuffle_(pool.filter(x => like(x) >= 1)).slice(0, 7);
  const far = shuffle_(pool.filter(x => near.indexOf(x) < 0)).slice(0, 11 - near.length);
  return { list: shuffle_(near.concat(far, [secret])), tries: CONFIG.TERMINAL_TRIES, log: [] };
}

function pythonAnswer_(t) {
  let total = 0;
  t.d.w[1].split('').forEach(ch => { total += 'AEIOU'.indexOf(ch) >= 0 ? 10 : 1; });
  return String(total * t.d.k);
}
function collatz_(n) { let s = 0; while (n !== 1) { n = n % 2 === 0 ? n / 2 : 3 * n + 1; s++; } return s; }

function expected_(t, lv) {
  const d = t.d;
  switch (lv) {
    case 1: return d.w[0];
    case 2: return d.w[1];
    case 3: return d.w[2];
    case 4: return pythonAnswer_(t);
    case 5: return d.w[3];
    case 6: return d.w[4];
    case 7: return String(collatz_(d.n));
    case 8: return d.f;
  }
  return '';
}
function isCorrect_(t, lv, given) {
  if (lv === 0) return hash_(given) === CONFIG.POSTER_HASH;
  return given === expected_(t, lv);
}

function solve_(t, now) {
  const lv = t.level;
  t.level++; t.lastSolve = now; t.wrong = 0; t.lockUntil = 0;
  if (t.level >= N_LEVELS) t.finished = now;
  else t.unlocked = !GATES[t.level + 1];
  writeTeam_(t); log_(t, 'solve', 'Layer ' + (lv + 1) + ' (' + TITLES[lv] + ')');
  return { state: state_(t), msg: SUCCESS[lv], good: true, finished: !!t.finished };
}

function terminalGuess_(t, given, now) {
  const term = t.d.term;
  if (given === t.d.w[4]) return solve_(t, now);
  if (term.list.indexOf(given) < 0) return { state: state_(t), msg: 'That word is not on the terminal. Tap one of the words.' };
  const like = given.split('').filter((ch, i) => ch === t.d.w[4][i]).length;
  term.tries--;
  term.log.push(given + '  likeness=' + like);
  let msg = given + ': likeness ' + like + '/5';
  if (term.tries <= 0) {
    t.d.term = newTerminal_(t.d.w[4]);
    t.lockUntil = now + CONFIG.LOCK_SECONDS * 1000;
    msg = 'TERMINAL LOCKED. New words in ' + CONFIG.LOCK_SECONDS + ' seconds...';
  }
  writeTeam_(t); log_(t, 'terminal', given + ' ' + like);
  return { state: state_(t), msg };
}

function puzzle_(t, lv) {
  const d = t.d;
  const pre = s => '<pre>' + s + '</pre>';
  switch (lv) {
    case 0: return { story: 'Every system has a weak spot. BYTE was careless and left part of the first password on the IT Week poster.',
      text: 'Find the <b>IT Week poster</b>. The password is hidden there in <b>ASCII</b> code. It has <b>5 letters</b>, but only 3 are on the poster. Work out the whole word!',
      hint: 'Change the ASCII numbers to letters (A = 65, B = 66, C = 67 ...). Then think: which 5-letter word is every screen made of?' };
    case 1: return { story: 'BYTE swapped every letter for a different one. The key is hidden in the library.',
      text: 'Your secret word:<div class="big">' + d.w[0].split('').map(ch => DATA.SUBST[ch.charCodeAt(0) - 65]).join(' ') + '</div>Find the <b>CIPHER KEY</b> card in the library and decode it.<div class="note">&#9998; Write every password on paper. You will need them at the end!</div>',
      hint: 'On the CIPHER KEY card, find each secret letter in the BOTTOM row. The normal letter is the one just ABOVE it.' };
    case 2: return { story: 'BYTE left a SERVER LOG poster in the canteen. Your password is hidden inside it.',
      text: 'Use the SERVER LOG. Every row below is one letter of your password.' +
        '<table class="coords"><tr><th>#</th><th>L</th><th>W</th><th>L</th></tr>' +
        d.c.map((x, i) => '<tr><td>' + (i + 1) + '</td><td>' + x[0] + '</td><td>' + x[1] + '</td><td>' + x[2] + '</td></tr>').join('') + '</table>',
      hint: 'Example: line 3, word 2, letter 4 = go to line 3, count 2 words from the left, then take the 4th letter of that word. Your word starts with ' + d.w[1][0] + '.' };
    case 3: return { story: 'BYTE ran around the school and dropped letter cards on the stairs. Every card has a number in binary.',
      text: 'Find the cards with these numbers and read their letters in this order:<div class="big">' + d.w[2].split('').map(ch => DATA.CARDNUM[ch]).join(' &middot; ') +
        '</div>The numbers here are normal (decimal). The cards show them in <b>binary</b>.',
      hint: 'Binary with 5 bits: 16 8 4 2 1. Example: 6 = 4 + 2 = 00110, 13 = 8 + 4 + 1 = 01101. The cards are on different staircases.' };
    case 4: return { story: 'BYTE hid the next code in a Python program. It needs a password you already cracked.',
      text: 'What does this program print?' + pre('word = "..."   # your LAYER 3 password goes here\ntotal = 0\nfor ch in word:\n    if ch in "AEIOU":\n        total += 10\n    else:\n        total += 1\nprint(total * ' + d.k + ')'),
      hint: 'Put your layer 3 (Server log) password in place of ... Every vowel A E I O U gives 10, every other letter 1. Then multiply by ' + d.k + '.' };
    case 5: return { story: 'BYTE does not talk to humans. But it answers emails... with light.',
      text: 'Send an email to<div class="big sel">' + huntEmail_() + '</div>Write your team code <b>' + t.code + '</b> in the subject. The server answers in 1-2 minutes with a link to a <b>light message</b>. Decode it!<br><small>No email? Check the Spam folder.</small>',
      hint: 'It is Morse code: short flash = dot, long flash = dash. Your word starts with ' + d.w[3][0] + ' ( ' + toMorse_(d.w[3][0]) + ' ). Use SLOW speed and write down every signal.' };
    case 6: return { story: 'You are in front of BYTE\'s terminal. One of these words is the password.',
      text: 'Tap a word to try it. The terminal tells you the <b>likeness</b>: how many letters are the same AND in the same place as the password. You have <b>' + d.term.tries + '</b> tries left.',
      terminal: { list: d.term.list, log: d.term.log, tries: d.term.tries },
      hint: 'If a word has likeness 0, no letter is in the right place, so remove all words that share a letter-position with it. The password starts with ' + d.w[4][0] + '.' };
    case 7: return { story: 'BYTE thinks this loop never ends. Prove it wrong.',
      text: 'What does this program print?' + pre('n = ' + d.n + '\nsteps = 0\nwhile n != 1:\n    if n % 2 == 0:\n        n = n // 2\n    else:\n        n = 3 * n + 1\n    steps += 1\nprint(steps)'),
      hint: 'Write n down every time: ' + collatzStart_(d.n) + ' ... Count the steps until n becomes 1. Split the work in the team!' };
    case 8: return { story: 'This is it. BYTE built the master password from the passwords you already cracked.',
      text: 'Take the <b>first letter</b> of your passwords from layers <b>2, 3, 4, 6 and 7</b>, in this order. That is the master password.',
      hint: 'Your passwords: ' + [d.w[0], d.w[1], d.w[2], d.w[3], d.w[4]].join(', ') };
  }
}
function collatzStart_(n) { const a = [n]; for (let i = 0; i < 3 && n !== 1; i++) { n = n % 2 === 0 ? n / 2 : 3 * n + 1; a.push(n); } return a.join(' &rarr; '); }

// ----------------------- state sent to the phone (no answers!) -----------------------
function state_(t) {
  const s = { code: t.code, name: t.name, members: t.members, total: N_LEVELS, done: t.level,
    finished: !!t.finished, hints: t.hints, penalty: CONFIG.HINT_PENALTY_MIN, solved: TITLES.slice(0, t.level) };
  if (t.finished) {
    s.finishedAt = Utilities.formatDate(new Date(t.finished), Session.getScriptTimeZone(), 'HH:mm');
    s.finalMsg = SUCCESS[N_LEVELS - 1];
    s.surveyDone = surveySheet_().getDataRange().getValues().some(r => String(r[1]) === t.code);
    return s;
  }
  const lv = t.level;
  const c = { n: lv + 1, title: TITLES[lv], diff: DIFFS[lv], unlocked: t.unlocked };
  if (!t.unlocked) {
    c.where = GATES[lv + 1].where;
  } else {
    const p = puzzle_(t, lv);
    c.story = p.story; c.puzzle = p.text; c.hasHint = true;
    if (p.terminal) c.terminal = p.terminal;
    if (hintSet_(t).includes(lv)) c.hint = p.hint;
    if (lv === 5) { c.email = true; c.replied = !!t.morseKey; }
  }
  const wait = t.lockUntil - Date.now();
  if (wait > 0) c.lockSeconds = Math.ceil(wait / 1000);
  s.current = c;
  return s;
}

// ----------------------- email + Morse light -----------------------
// Runs every minute (after installMailTrigger). Replies to team emails with the light link.
// Every message is answered once (remembered by its id), read or unread.
function checkMail() {
  const addr = huntEmail_();
  const me = Session.getEffectiveUser().getEmail().toLowerCase();
  const threads = GmailApp.search('to:' + addr + ' newer_than:2d', 0, 50);
  if (!threads.length) return;
  withLock_(() => {
    const props = PropertiesService.getScriptProperties();
    let done = []; try { done = JSON.parse(props.getProperty('MAIL_DONE') || '[]'); } catch (e) {}
    const teams = readTeams_();
    threads.forEach(th => th.getMessages().forEach(m => {
      const id = m.getId();
      if (done.indexOf(id) >= 0) return;
      done.push(id);
      if ((m.getTo() + ' ' + m.getCc()).toLowerCase().indexOf(addr.toLowerCase()) < 0) return;   // only mails sent to the hunt address
      m.markRead();
      const text = (m.getSubject() + ' ' + m.getPlainBody().slice(0, 2000)).toUpperCase();
      if (m.getFrom().toLowerCase().indexOf(me) >= 0 && text.indexOf('I AM BYTE') >= 0 || m.getFrom().toLowerCase().indexOf(me) >= 0 && text.indexOf('ACCESS DENIED. I COULD NOT FIND') >= 0) return;   // skip our own replies
      const t = teams.find(x => new RegExp('(^|[^A-Z0-9])' + x.code + '([^A-Z0-9]|$)').test(text));
      if (!t) {
        m.reply('ACCESS DENIED. I could not find a team code in your email. Write your team code (5 letters/numbers, shown at the top of the game) in the subject and send again.');
        return;
      }
      if (!t.morseKey) { t.morseKey = 'k' + Utilities.getUuid().replace(/-/g, '').slice(0, 12); writeTeam_(t); }
      const link = appUrl_() + '?page=morse&k=' + t.morseKey;
      m.reply('Hello team ' + t.name + '. I am BYTE. I do not use words. I use light.\nOpen this link, press PLAY and watch:\n' + link,
        { htmlBody: '<div style="font-family:monospace;background:#0d1117;color:#e6edf3;padding:20px">' +
          '<p>&gt; Hello team <b>' + esc_(t.name) + '</b>.</p><p>&gt; I am BYTE. I do not use words. I use <b>light</b>.</p>' +
          '<p><a href="' + link + '" style="display:inline-block;background:#3ddc84;color:#0d1117;padding:12px 18px;text-decoration:none;font-weight:bold">OPEN THE LIGHT MESSAGE</a></p>' +
          '<p style="color:#8b949e">' + CONFIG.GAME_NAME + ' &middot; ' + CONFIG.EVENT + '</p></div>' });
      log_(t, 'email', m.getFrom());
    }));
    props.setProperty('MAIL_DONE', JSON.stringify(done.slice(-300)));
  });
}

function toMorse_(word) {
  const M = { A: '.-', B: '-...', C: '-.-.', D: '-..', E: '.', F: '..-.', G: '--.', H: '....', I: '..', J: '.---', K: '-.-',
    L: '.-..', M: '--', N: '-.', O: '---', P: '.--.', Q: '--.-', R: '.-.', S: '...', T: '-', U: '..-', V: '...-', W: '.--',
    X: '-..-', Y: '-.--', Z: '--..' };
  return String(word).toUpperCase().split('').map(c => M[c] || '').filter(Boolean).join(' ');
}

// ----------------------- run these from the editor -----------------------
function setup() {
  const props = PropertiesService.getScriptProperties();
  let ss;
  const id = props.getProperty('SHEET_ID');
  if (id) ss = SpreadsheetApp.openById(id);
  else {
    ss = SpreadsheetApp.create('LOCKDOWN Escape Hunt - IT Week 2026');
    props.setProperty('SHEET_ID', ss.getId());
  }
  const teams = ss.getSheetByName('Teams') || ss.insertSheet('Teams');
  teams.getRange(1, 1, 1, TEAM_HEAD.length).setValues([TEAM_HEAD]).setFontWeight('bold');
  teams.setFrozenRows(1);
  const log = ss.getSheetByName('Log') || ss.insertSheet('Log');
  log.getRange(1, 1, 1, 5).setValues([['Time', 'Code', 'Team', 'Action', 'Detail']]).setFontWeight('bold');
  log.setFrozenRows(1);
  const s1 = ss.getSheetByName('Sheet1');
  if (s1 && ss.getSheets().length > 2) ss.deleteSheet(s1);
  Logger.log('Sheet: ' + ss.getUrl());
  Logger.log('Hunt email: ' + huntEmail_());
}

function installMailTrigger() {
  removeMailTrigger();
  ScriptApp.newTrigger('checkMail').timeBased().everyMinutes(1).create();
  Logger.log('Email robot is ON. It checks ' + huntEmail_() + ' every minute.');
}

function removeMailTrigger() {
  ScriptApp.getProjectTriggers().filter(tr => tr.getHandlerFunction() === 'checkMail').forEach(tr => ScriptApp.deleteTrigger(tr));
  Logger.log('Email robot is OFF.');
}

// Change the poster password: type it between the quotes, click Run, copy the hash from the log
// into CONFIG.POSTER_HASH, then delete the word here again.
function makeHash() {
  const WORD = '';
  if (!WORD) throw new Error('Type the poster password between the quotes first.');
  Logger.log('POSTER_HASH: ' + hash_(norm_(WORD)));
}

// Deletes all teams and the log. Only works from the editor.
function resetAllTeams() {
  const me = Session.getActiveUser().getEmail();
  if (!me || me !== Session.getEffectiveUser().getEmail()) throw new Error('Run this from the Apps Script editor.');
  ['Teams', 'Log'].forEach(n => { const sh = sheet_(n); if (sh.getLastRow() > 1) sh.deleteRows(2, sh.getLastRow() - 1); });
  CacheService.getScriptCache().remove('board');
  Logger.log('All teams deleted.');
}

// ----------------------- helpers -----------------------
let SS_CACHE = null;
function ss_() {
  if (SS_CACHE) return SS_CACHE;
  const id = PropertiesService.getScriptProperties().getProperty('SHEET_ID');
  if (!id) throw new Error('Run setup first.');
  SS_CACHE = SpreadsheetApp.openById(id);
  return SS_CACHE;
}
function sheet_(name) { return ss_().getSheetByName(name); }

function readTeams_() {
  const v = sheet_('Teams').getDataRange().getValues();
  const out = [];
  for (let r = 1; r < v.length; r++) {
    const x = v[r];
    if (!x[0]) continue;
    let d = null; try { d = JSON.parse(x[15]); } catch (e) {}
    if (!d) continue;
    out.push({ row: r + 1, code: String(x[0]), name: String(x[1]), members: String(x[2]), level: Number(x[3]) || 0,
      unlocked: bool_(x[4]), started: ms_(x[5]), lastSolve: ms_(x[6]), finished: ms_(x[7]), hints: Number(x[8]) || 0,
      hintLevels: String(x[9] || ''), wrong: Number(x[10]) || 0, lockUntil: ms_(x[11]), morseKey: String(x[12] || ''),
      hidden: bool_(x[13]), d });
  }
  return out;
}
function findTeam_(code) {
  code = up_(code);
  return code ? readTeams_().find(t => t.code === code) || null : null;
}
function teamRow_(t) {
  const dt = n => n ? new Date(n) : '';
  const ans = 'L2 ' + t.d.w[0] + ' | L3 ' + t.d.w[1] + ' | L4 ' + t.d.w[2] + ' | L5 ' + pythonAnswer_(t) + ' | L6 ' + t.d.w[3] +
    ' | L7 ' + t.d.w[4] + ' | L8 ' + collatz_(t.d.n) + ' | L9 ' + t.d.f;
  return [t.code, t.name, t.members, t.level, t.unlocked, dt(t.started), dt(t.lastSolve), dt(t.finished),
    t.hints, t.hintLevels, t.wrong, dt(t.lockUntil), t.morseKey, t.hidden, ans, JSON.stringify(t.d)];
}
function writeTeam_(t) {
  sheet_('Teams').getRange(t.row, 1, 1, TEAM_HEAD.length).setValues([teamRow_(t)]);
}
function hintSet_(t) { return (String(t.hintLevels || '').match(/\d+/g) || []).map(n => Number(n) - 1); }
function log_(t, action, detail) { sheet_('Log').appendRow([new Date(), t.code, t.name, action, detail || '']); }
function ms_(v) { if (!v) return 0; if (v instanceof Date) return v.getTime(); const n = new Date(v).getTime(); return isNaN(n) ? 0 : n; }
function bool_(v) { return v === true || String(v).toUpperCase() === 'TRUE'; }
function norm_(s) { return String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); }
function up_(s) { return String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); }
function clean_(s, max) { return String(s || '').replace(/[<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, max); }
function title_(s) { return s.split(' ').map(w => w ? w[0].toUpperCase() + w.slice(1).toLowerCase() : w).join(' '); }
function esc_(s) { return String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
function pick_(a) { return a[Math.floor(Math.random() * a.length)]; }
function shuffle_(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
function hash_(s) {
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, 'LOCKDOWN-salt-' + s, Utilities.Charset.UTF_8)
    .map(b => ((b + 256) % 256).toString(16).padStart(2, '0')).join('');
}
function randomCode_(n) {
  const A = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  let s = ''; for (let i = 0; i < n; i++) s += A[Math.floor(Math.random() * A.length)];
  return s;
}
function withLock_(fn) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try { const out = fn(); CacheService.getScriptCache().remove('board'); return out; }
  finally { lock.releaseLock(); }
}
function appUrl_() {
  return CONFIG.APP_URL || PropertiesService.getScriptProperties().getProperty('APP_URL') || ScriptApp.getService().getUrl();
}
// Saves the /exec link the first time the web app is opened (the email robot needs it).
function rememberUrl_() {
  try {
    const u = ScriptApp.getService().getUrl();
    const props = PropertiesService.getScriptProperties();
    if (u && /\/exec$/.test(u) && props.getProperty('APP_URL') !== u) props.setProperty('APP_URL', u);
  } catch (e) {}
}
function huntEmail_() {
  if (CONFIG.HUNT_EMAIL) return CONFIG.HUNT_EMAIL;
  return Session.getEffectiveUser().getEmail().replace('@', '+hunt@');
}


// Data generated for this hunt (word pools, cipher key, stair cards, server log). Do not change unless you reprint the cards.
const DATA = {"FINAL":["LOGIN","ADMIN","CACHE","MACRO","DEBUG","ROBOT","MOUSE","CLOUD","INPUT","LASER","MODEM","PRINT","ARRAY","CLASS","FRAME","QUERY","LOGIC","MEDIA","RADIO","TIMER","SCORE","SPACE"],"POOLS":[["ACCESS","ADMIN","AGENT","ALERT","ARCADE","ARRAY","ASCII","AUDIO","AVATAR","BACKUP","BASIC","BINARY","BLOCK","BOARD","BOOLEAN","BRIDGE","BROWSER","BUFFER","BUTTON","CABLE","CACHE","CAMERA","CHARGE","CHART","CHATBOT","CIRCUIT","CLASS","CLICK","CLIENT","CLOCK","CLONE","CLOUD","CODER","COLUMN","COMMAND","CRASH","CURSOR","DEBUG","DELETE","DESKTOP","DEVICE","DIGIT","DOMAIN","DRIVE","DRONE","EAGLE","EDITOR","EMAIL","EMOJI","ENTER","ERROR","EVENT","EXCEL","FIELD","FILTER","FOLDER","FORMAT","FRAME","GADGET","GALAXY","GAMER","GAMES","GHOST","GLITCH","GLOBAL","GOOGLE","GRAPH","GUEST","HACKER","HEADER","HELLO","HOTKEY","HYPER","IMAGE","INBOX","INDEX","INPUT","INSERT","KERNEL","KEYPAD","LABEL","LAPTOP","LASER","LAYER","LEVEL","LIGHT","LINUX","LOGIC","LOGIN","LOWER","MACRO","MATCH","MEDIA","MEMORY","METHOD","MODEL","MODEM","MODULE","MONITOR","MOUSE","NETWORK","NIGHT","NINJA","NODES","NOISE","NUMBER","OBJECT","OCEAN","OCTET","ONLINE","OPTIC","ORBIT","OUTPUT","PACKET","PANEL","PASTE","PATCH","PIXEL","PLAYER","PLUGIN","POWER","PRINT","PRINTER","PROMPT","PROXY","PYTHON","QUERY","QUEUE","RADIO","RANDOM","RANGE","RECORD","RETURN","ROBOT","ROUTE","ROUTER","SCORE","SCREEN","SCRIPT","SCROLL","SEARCH","SECRET","SENSOR","SERVER","SHELL","SIGNAL","SKILL","SLICE","SLIDE","SOCKET","SOUND","SPACE","SPEAKER","SPEED","SPLIT","SPRITE","STACK","STATUS","STEAM","STRING","SWITCH","SYMBOL","SYNTAX","SYSTEM","TABLE","TABLET","TIGER","TIMER","TOGGLE","TOKEN","TOPIC","TOUCH","TRAIN","TUPLE","UNICODE","UPDATE","UPLOAD","UPPER","VALUE","VIDEO","VIRUS","VOICE","WHILE","WIDGET","WINDOW","YIELD","YOUTUBE"],["ACCESS","ADMIN","AGENT","ALERT","ARCADE","ARRAY","ASCII","ATOM","AUDIO","AVATAR","BACKUP","BASIC","BINARY","BLOCK","BOARD","BOOT","BRIDGE","BUFFER","BUTTON","BYTE","CABLE","CACHE","CAMERA","CELL","CHARGE","CHART","CHIP","CLASS","CLICK","CLIENT","CLOCK","CLONE","CLOUD","CODE","CODER","COLUMN","COPY","CRASH","CURSOR","DATA","DEBUG","DELETE","DEVICE","DIGIT","DISK","DOMAIN","DRIVE","DRONE","EAGLE","EDITOR","EMAIL","EMOJI","ENTER","ERROR","EVENT","EXCEL","FIELD","FILE","FILTER","FOLDER","FONT","FORMAT","FRAME","GADGET","GALAXY","GAMER","GAMES","GHOST","GLITCH","GLOBAL","GOOGLE","GRAPH","GRID","GUEST","HACKER","HEADER","HELLO","HOST","HOTKEY","HTML","HYPER","ICON","IMAGE","INBOX","INDEX","INPUT","INSERT","ITEM","JAVA","KERNEL","KEYPAD","LABEL","LAPTOP","LASER","LAYER","LEGO","LEVEL","LIGHT","LINK","LINUX","LIST","LOGIC","LOGIN","LOOP","LOWER","MACRO","MATCH","MEDIA","MEMORY","MENU","METHOD","MODEL","MODEM","MODULE","MOUSE","NIGHT","NINJA","NODE","NODES","NOISE","NOTE","NULL","NUMBER","OBJECT","OCEAN","OCTET","ONLINE","OPEN","OPTIC","ORBIT","OUTPUT","PACKET","PANEL","PASTE","PATCH","PIXEL","PLAYER","PLUGIN","PORT","POWER","PRINT","PROMPT","PROXY","PYTHON","QUERY","QUEUE","QUIZ","RADIO","RANDOM","RANGE","RECORD","REDO","RETURN","ROBOT","ROUTE","ROUTER","SCORE","SCREEN","SCRIPT","SCROLL","SEARCH","SECRET","SENSOR","SERVER","SHELL","SIGNAL","SKILL","SLICE","SLIDE","SOCKET","SOUND","SPACE","SPEED","SPLIT","SPRITE","STACK","STATUS","STEAM","STRING","SWITCH","SYMBOL","SYNTAX","SYSTEM","TABLE","TABLET","TIGER","TIMER","TOGGLE","TOKEN","TOOL","TOPIC","TOUCH","TRAIN","TUPLE","UNDO","UNIT","UPDATE","UPLOAD","UPPER","USER","VALUE","VIDEO","VIRUS","VOICE","WHILE","WIDGET","WINDOW","WIRE","YIELD","ZOOM"],["ACCESS","ADMIN","AGENT","ALERT","ARCADE","ASCII","ATOM","AUDIO","BASIC","BOARD","BOOT","BRIDGE","BUTTON","CABLE","CACHE","CAMERA","CELL","CHARGE","CHART","CHIP","CLASS","CLIENT","CLONE","CLOUD","CODE","CODER","COLUMN","CRASH","CURSOR","DATA","DEBUG","DELETE","DIGIT","DOMAIN","DRONE","EAGLE","EDITOR","EMAIL","ENTER","ERROR","GADGET","GAMER","GAMES","GHOST","GLITCH","GLOBAL","GOOGLE","GRAPH","GRID","GUEST","HEADER","HELLO","HOST","HTML","ICON","IMAGE","INPUT","INSERT","ITEM","LABEL","LAPTOP","LASER","LEGO","LIGHT","LIST","LOGIC","LOGIN","LOOP","MACRO","MATCH","MEDIA","MENU","METHOD","MODEL","MODEM","MODULE","MOUSE","NIGHT","NODE","NODES","NOISE","NOTE","NULL","NUMBER","OCEAN","OCTET","ONLINE","OPEN","OPTIC","ORBIT","OUTPUT","PANEL","PASTE","PATCH","PLUGIN","PORT","PRINT","PROMPT","RADIO","RANDOM","RANGE","RECORD","REDO","RETURN","ROBOT","ROUTE","ROUTER","SCORE","SCREEN","SCRIPT","SCROLL","SEARCH","SECRET","SENSOR","SHELL","SIGNAL","SLICE","SLIDE","SOUND","SPACE","SPEED","SPLIT","SPRITE","STATUS","STEAM","STRING","TABLE","TABLET","TIGER","TIMER","TOGGLE","TOOL","TOPIC","TOUCH","TRAIN","TUPLE","UNDO","UNIT","UPDATE","UPLOAD","UPPER","USER"],["ACCESS","ADMIN","AGENT","ALERT","ARCADE","ARRAY","ASCII","ATOM","AUDIO","AVATAR","BACKUP","BASIC","BINARY","BLOCK","BOARD","BOOT","BRIDGE","BUFFER","BUTTON","BYTE","CABLE","CACHE","CAMERA","CELL","CHARGE","CHART","CHIP","CLASS","CLICK","CLIENT","CLOCK","CLONE","CLOUD","CODE","CODER","COLUMN","COPY","CRASH","CURSOR","DATA","DEBUG","DELETE","DEVICE","DIGIT","DISK","DOMAIN","DRIVE","DRONE","EAGLE","EDITOR","EMAIL","EMOJI","ENTER","ERROR","EVENT","EXCEL","FIELD","FILE","FILTER","FOLDER","FONT","FORMAT","FRAME","GADGET","GALAXY","GAMER","GAMES","GHOST","GLITCH","GLOBAL","GOOGLE","GRAPH","GRID","GUEST","HACKER","HEADER","HELLO","HOST","HOTKEY","HTML","HYPER","ICON","IMAGE","INBOX","INDEX","INPUT","INSERT","ITEM","JAVA","KERNEL","KEYPAD","LABEL","LAPTOP","LASER","LAYER","LEGO","LEVEL","LIGHT","LINK","LINUX","LIST","LOGIC","LOGIN","LOOP","LOWER","MACRO","MATCH","MEDIA","MEMORY","MENU","METHOD","MODEL","MODEM","MODULE","MOUSE","NIGHT","NINJA","NODE","NODES","NOISE","NOTE","NULL","NUMBER","OBJECT","OCEAN","OCTET","ONLINE","OPEN","OPTIC","ORBIT","OUTPUT","PACKET","PANEL","PASTE","PATCH","PIXEL","PLAYER","PLUGIN","PORT","POWER","PRINT","PROMPT","PROXY","PYTHON","QUERY","QUEUE","QUIZ","RADIO","RANDOM","RANGE","RECORD","REDO","RETURN","ROBOT","ROUTE","ROUTER","SCORE","SCREEN","SCRIPT","SCROLL","SEARCH","SECRET","SENSOR","SERVER","SHELL","SIGNAL","SKILL","SLICE","SLIDE","SOCKET","SOUND","SPACE","SPEED","SPLIT","SPRITE","STACK","STATUS","STEAM","STRING","SWITCH","SYMBOL","SYNTAX","SYSTEM","TABLE","TABLET","TIGER","TIMER","TOGGLE","TOKEN","TOOL","TOPIC","TOUCH","TRAIN","TUPLE","UNDO","UNIT","UPDATE","UPLOAD","UPPER","USER","VALUE","VIDEO","VIRUS","VOICE","WHILE","WIDGET","WINDOW","WIRE","YIELD","ZOOM"],["ADMIN","AGENT","ALERT","ARRAY","ASCII","AUDIO","BASIC","BLOCK","BOARD","CABLE","CACHE","CHART","CLASS","CLICK","CLOCK","CLONE","CLOUD","CODER","CRASH","DEBUG","DIGIT","DRIVE","DRONE","EAGLE","EMAIL","EMOJI","ENTER","ERROR","EVENT","EXCEL","FIELD","FRAME","GAMER","GAMES","GHOST","GRAPH","GUEST","HELLO","HYPER","IMAGE","INBOX","INDEX","INPUT","LABEL","LASER","LAYER","LEVEL","LIGHT","LINUX","LOGIC","LOGIN","LOWER","MACRO","MATCH","MEDIA","MODEL","MODEM","MOUSE","NIGHT","NINJA","NODES","NOISE","OCEAN","OCTET","OPTIC","ORBIT","PANEL","PASTE","PATCH","PIXEL","POWER","PRINT","PROXY","QUERY","QUEUE","RADIO","RANGE","ROBOT","ROUTE","SCORE","SHELL","SKILL","SLICE","SLIDE","SOUND","SPACE","SPEED","SPLIT","STACK","STEAM","TABLE","TIGER","TIMER","TOKEN","TOPIC","TOUCH","TRAIN","TUPLE","UPPER","VALUE","VIDEO","VIRUS","VOICE","WHILE","YIELD"]],"LOG":["SYSTEM BOOT STARTED BY AN UNKNOWN USER","CHECKING MEMORY AND DISK SPACE NOW","FIREWALL WARNING FROM THE SCHOOL ROUTER","BYTE QUIETLY JUMPED INTO THE MAIN SERVER","ALL PASSWORDS CHANGED WITHOUT ANY WARNING","PRINTER IN ROOM SIX IS EXTREMELY HUNGRY","VIRUS SCAN FOUND ZERO VIRUSES BUT ONE BUG","TEACHERS LOCKED OUT OF THEIR OWN EMAIL","COFFEE MACHINE CONNECTED TO THE WIFI","HACKERS WANTED FOR A VERY QUICK RESCUE","KEYBOARD JAMMED BY TOO MUCH PIZZA","BACKUP COPY WAITING IN A SECRET FOLDER","LOADING EXIT CODE BEFORE THE NEXT BREAK","END OF LOG GOOD LUCK HUMANS"],"SUBST":"QVOCFTHASLJIZYWXPBMKRUGEND","CARDNUM":{"A":6,"B":10,"C":1,"D":12,"E":3,"G":2,"H":4,"I":14,"L":8,"M":13,"N":15,"O":5,"P":11,"R":7,"S":17,"T":9,"U":16}};
