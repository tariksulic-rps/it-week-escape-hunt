const { G, SS, ctx } = require('./mock'); const assert = require('assert');
G.setup();
const T = () => G.readTeams_();
let r = G.apiRegister('Byte Busters', ['amar hodzic', 'Lejla Begic', 'Emir Kovac']); assert(!r.error, r.error);
const code = r.state.code; console.log('code', code);
assert(G.apiRegister('Other', ['Amar Hodzic', 'X Y']).error.includes('already in team'));
assert(G.apiRegister('Other', ['Amar', 'X Y']).error.includes('surname'));
assert(G.apiRegister('Solo', ['Ana Bec', 'ana bec']).error.includes('different person'));
assert(G.apiResume('byte busters', 'lejla begic').state); assert(G.apiResume('byte busters', 'nobody x').error); assert(G.apiResume(code.toLowerCase()).state);
const ex = n => G.expected_(G.findTeam_(code), n);
const st = () => G.apiState(code).state;
// state must not leak answers
const leak = JSON.stringify(st()); const team = G.findTeam_(code);
console.log('answers', SS.getSheetByName('Teams').data[1][14]);
r = G.apiAnswer(code, 'pixel'); assert(r.good, JSON.stringify(r));
assert.equal(r.state.current.unlocked, false);
r = G.apiScan(code, 'FD3M'); assert(r.msg.includes('DENIED'));
r = G.apiScan(code, 'BK7Q'); assert(r.good);
console.log('L2:', r.state.current.puzzle.slice(0, 120));
const subst = G.DATA.SUBST; const enc = team.d.w[0].split('').map(c => subst[c.charCodeAt(0) - 65]).join(' ');
assert(r.state.current.puzzle.includes(enc));
assert(!JSON.stringify(r.state).includes('"' + team.d.w[0] + '"'));
r = G.apiAnswer(code, ex(1)); assert(r.good);
r = G.apiScan(code, 'FD3M'); assert(r.good);
// verify coordinates decode to answer
const dec = team.d.c.map(([l, w, c]) => G.DATA.LOG[l - 1].split(' ')[w - 1][c - 1]).join(''); assert.equal(dec, team.d.w[1]);
r = G.apiAnswer(code, ex(2)); assert(r.good);
const nums = team.d.w[2].split('').map(c => G.DATA.CARDNUM[c]); console.log('stairs', team.d.w[2], nums);
r = G.apiAnswer(code, ex(3)); assert(r.good);
r = G.apiScan(code, 'EN8W'); assert(r.good); console.log(r.state.current.puzzle);
r = G.apiHint(code); assert(r.state.current.hint);
r = G.apiAnswer(code, ex(4)); assert(r.good, ex(4));
// email
let mid=0; const mk = (from, subj) => ({ id: 'm'+(mid++), getId() { return this.id; }, getTo: () => 'Teacher <teacher+hunt@example.com>', getCc: () => '', u: true, isUnread() { return this.u; }, markRead() { this.u = false; }, getFrom: () => from, getSubject: () => subj, getPlainBody: () => '', replies: [], reply(t) { this.replies.push(t); } });
const m1 = mk('kid@gmail.com', 'hi ' + code); m1.u = false; ctx.GmailApp.inbox = [{ getMessages: () => [m1] }]; G.checkMail(); G.checkMail(); assert.equal(m1.replies.length, 1, 'once');
const key = m1.replies[0].match(/k=(\w+)/)[1]; const pg = G.doGet({ parameter: { page: 'morse', k: key } }); assert.equal(pg.file, 'Morse');
assert(st().current.replied);
r = G.apiAnswer(code, ex(5)); assert(r.good);
r = G.apiScan(code, 'LB2X'); assert(r.good); console.log('terminal', JSON.stringify(r.state.current.terminal));
const secret = ex(6); const wrongs = r.state.current.terminal.list.filter(w => w !== secret);
for (let i = 0; i < 4; i++) { r = G.apiAnswer(code, wrongs[i]); console.log(r.msg); }
assert(r.msg.includes('LOCKED'));
SS.getSheetByName('Teams').data[1][11] = '';
r = G.apiAnswer(code, secret); assert(r.good);
r = G.apiAnswer(code, ex(7)); assert(r.good, ex(7));
r = G.apiScan(code, 'TQ6K'); assert(r.good);
assert.equal(team.d.f, team.d.w.map(w => w[0]).join(''));
r = G.apiAnswer(code, team.d.f); assert(r.good && r.finished);
r = G.apiSurvey(code, 9, 'super fun'); assert(r.state.surveyDone, JSON.stringify(r)); assert(G.apiSurvey(code, 3, 'x').msg.includes('already'));
console.log('survey', JSON.stringify(SS.getSheetByName('Survey').data));
console.log('board', JSON.stringify(G.apiBoard()).slice(0, 300));
// 5000 random teams: every puzzle must be solvable
for (let i = 0; i < 5000; i++) {
  const d = G.newTeamData_(), D = G.DATA;
  assert(d.w.every(Boolean) && d.w.map(w => w[0]).join('') === d.f, 'words');
  assert.equal(d.c.map(([l, w, c]) => D.LOG[l - 1].split(' ')[w - 1][c - 1]).join(''), d.w[1]);
  assert(d.w[2].split('').every(c => D.CARDNUM[c]), 'stair cards');
  assert(d.term.list.length === 12 && d.term.list.includes(d.w[4]), 'terminal');
}
console.log('ALL OK');
