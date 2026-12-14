const fs = require('fs'), vm = require('vm'), crypto = require('crypto');
const DIR = require('path').join(__dirname, '../../apps-script/');
function coerce(v) { // imitate Sheets: numeric-looking strings become numbers
  if (typeof v === 'string' && /^-?\d+(\.\d+)?(e\d+)?$/i.test(v.trim())) return Number(v); return v; }
function makeSheet(name) {
  const sh = { name, data: [],
    getRange(r, c) { return { setValues(v) { for (let i = 0; i < v.length; i++) { while (sh.data.length < r + i) sh.data.push([]); for (let j = 0; j < v[i].length; j++) sh.data[r - 1 + i][c - 1 + j] = coerce(v[i][j]); } return this; }, setFontWeight() { return this; } }; },
    getDataRange() { const w = Math.max(1, ...sh.data.map(r => r.length)); return { getValues: () => sh.data.map(r => { const o = r.slice(); while (o.length < w) o.push(''); return o.map(x => x === undefined ? '' : x); }) }; },
    appendRow(v) { sh.data.push(v.map(coerce)); }, setFrozenRows() {}, getLastRow: () => sh.data.length, deleteRows(s, n) { sh.data.splice(s - 1, n); } };
  return sh;
}
const sheets = [makeSheet('Sheet1')];
const SS = { getSheetByName: n => sheets.find(s => s.name === n) || null, insertSheet: n => { const s = makeSheet(n); sheets.push(s); return s; },
  getSheets: () => sheets, deleteSheet: s => sheets.splice(sheets.indexOf(s), 1), getUrl: () => 'https://sheet', getId: () => 'SSID' };
const props = {}, cache = {};
const ctx = { console, Date, Math, JSON, RegExp, String, Number, Object, Array, isNaN, Promise,
  SpreadsheetApp: { create: () => SS, openById: () => SS },
  PropertiesService: { getScriptProperties: () => ({ getProperty: k => props[k] || null, setProperty: (k, v) => { props[k] = v; } }) },
  CacheService: { getScriptCache: () => ({ get: k => cache[k] || null, put: (k, v) => { cache[k] = v; }, remove: k => { delete cache[k]; } }) },
  LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
  Utilities: { formatDate: d => String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'), getUuid: () => crypto.randomUUID(),
    DigestAlgorithm: { SHA_256: 1 }, Charset: { UTF_8: 1 },
    computeDigest: (a, s) => Array.from(crypto.createHash('sha256').update(s).digest()).map(b => b > 127 ? b - 256 : b) },
  Session: { getScriptTimeZone: () => 'Europe/Sarajevo', getEffectiveUser: () => ({ getEmail: () => 'teacher@example.com' }), getActiveUser: () => ({ getEmail: () => 'teacher@example.com' }) },
  ScriptApp: { getService: () => ({ getUrl: () => 'https://script.google.com/macros/s/TEST/exec' }) },
  Logger: { log: m => console.log('[log]', m) },
  GmailApp: { inbox: [], search(q) { ctx.lastQuery = q; return this.inbox; } },
  HtmlService: {
    createTemplateFromFile(f) { const src = fs.readFileSync(DIR + f + '.html', 'utf8'); const t = { evaluate() {
      const out = src.replace(/<\?(!?)=([\s\S]*?)\?>/g, (m, raw, ex) => { const v = new Function('data', 'return (' + ex + ')')(t.data); return raw ? v : String(v).replace(/[&<>"]/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;' }[c])); });
      const o = { content: out, file: f, setTitle() { return o; }, addMetaTag() { return o; }, getContent: () => out }; return o; } }; return t; },
    createHtmlOutput: h => { const o = { content: h, file: 'simple', addMetaTag() { return o; }, getContent: () => h }; return o; } } };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(DIR + 'Code.gs', 'utf8') + '\n;this.__x={CONFIG,DATA,doGet,apiRegister,apiResume,apiState,apiScan,apiAnswer,apiHint,apiBoard,checkMail,setup,readTeams_,expected_,findTeam_,newTeamData_,collatz_,apiSurvey};', ctx);
module.exports = { G: ctx.__x, SS, ctx };
