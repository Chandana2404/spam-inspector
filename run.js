/* Run with: node tests/run.js */
var E = require('../engine.js');
var C = require('./cases.js');
var ok = 0, total = 0, misses = [];
function check(list, wantSpam) {
  list.forEach(function (t) {
    var r = E.analyze(t);
    var isSpam = r.verdict !== 'ok';           // "suspicious" counts as flagged
    var strict = r.verdict === 'spam';
    total++;
    var good = wantSpam ? isSpam : !isSpam;
    if (good) ok++; else misses.push({ want: wantSpam ? 'spam' : 'not spam', got: r.verdict, score: r.score, text: t.slice(0, 70).replace(/\n/g, ' ') });
    if (process.env.VERBOSE) console.log((wantSpam ? 'SPAM ' : 'HAM  ') + String(r.score).padStart(3) + ' ' + r.verdict.padEnd(10) + t.slice(0, 60).replace(/\n/g, ' '));
  });
}
check(C.spam, true);
check(C.ham, false);
console.log('Correct: ' + ok + ' of ' + total + ' (' + Math.round(100 * ok / total) + '%)');
misses.forEach(function (m) { console.log('MISS want ' + m.want + ', got ' + m.got + ' (' + m.score + '): ' + m.text); });
process.exit(misses.length ? 1 : 0);
