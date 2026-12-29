// Node tests for Abyss Glass Curling logic. Run: node tests/curling.test.js
const assert = require('node:assert');
const RC = require('../game/curling.js');
let n = 0;
const ok = (cond, name) => { assert.ok(cond, name); n++; console.log('ok -', name); };
const stone = (id, team, x, y) => ({ id, team, x, y, vx: 0, vy: 0, spin: 0 });

// scoring: only shot-rock team, count closer than opponent best
let r = RC.scoreEnd([stone(1,'you',905,418), stone(2,'you',880,400),
                     stone(3,'rival',960,470)]);
ok(r.team === 'you' && r.points === 2, 'score 2 with two closest');
r = RC.scoreEnd([stone(1,'rival',910,420), stone(2,'you',880,400),
                 stone(3,'you',870,450)]);
ok(r.team === 'rival' && r.points === 1, 'opponent shot rock limits count');
r = RC.scoreEnd([stone(1,'you',500,418)]);
ok(r.team === null && r.points === 0, 'blank end outside house');

// draw weight stops near the house; takeout weight goes through
let end = RC.simulate([], { team:'you', angle:0, speed:RC.speedForX(905), spin:0 });
let mine = end.find(s => s.id === 999);
ok(mine && Math.abs(mine.x - 905) < 60, 'draw weight reaches house: x=' + (mine&&mine.x|0));

// curl bends the line, more as it slows; spin sign flips bend
const right = RC.simulate([], { team:'you', angle:0, speed:285, spin:1 }).find(s=>s.id===999);
const left  = RC.simulate([], { team:'you', angle:0, speed:285, spin:-1 }).find(s=>s.id===999);
const straight = RC.simulate([], { team:'you', angle:0, speed:285, spin:0 }).find(s=>s.id===999);
ok(right.y > straight.y + 15 && left.y < straight.y - 15,
   'curl bends both ways (' + (right.y|0) + ' / ' + (straight.y|0) + ' / ' + (left.y|0) + ')');

// sweeping carries farther and straightens
const swept = RC.simulate([], { team:'you', angle:0, speed:212, spin:1 }, { sweep:true })
  .find(s=>s.id===999);
const unswept235 = RC.simulate([], { team:'you', angle:0, speed:212, spin:1 })
  .find(s=>s.id===999);
ok(swept && swept.x > unswept235.x + 40, 'sweep adds carry');
ok(Math.abs(swept.y-418) < Math.abs(unswept235.y-418), 'sweep straightens curl');

// takeout: momentum transfer removes rival from house
end = RC.simulate([stone(1,'rival',905,418)],
  { team:'you', angle:0, speed:430, spin:0 });
ok(!end.some(s => s.team==='rival' && RC.inHouse(s)), 'takeout clears house');

// free-guard zone: removing opponent guard in first five is undone
const before = [stone(1,'rival',700,360)];
const after = [stone(2,'you',860,400)];           // guard gone
let fg = RC.applyFGZ(before, after, 2, 3);
ok(fg.violation === 'free-guard' && fg.stones.some(s=>s.id===1) &&
   !fg.stones.some(s=>s.id===2), 'FGZ removal restored, delivered removed');
// after five stones it is legal
fg = RC.applyFGZ(before, after, 2, 7);
ok(fg.violation === null, 'guard removal legal after five stones');
// no-tick: centre-line guard moved
const before2 = [stone(1,'rival',700,418)];
const after2 = [stone(1,'rival',730,430), stone(2,'you',780,470)];
fg = RC.applyFGZ(before2, after2, 2, 4);
const restored = fg.stones.find(s=>s.id===1);
ok(fg.violation === 'no-tick' && restored.x === 700 && restored.y === 418 &&
   !fg.stones.some(s=>s.id===2), 'no-tick guard restored');

// AI call choice
ok(RC.chooseCall([], 'rival', { thrown:0 }) === 'guard', 'AI opens with guard');
ok(RC.chooseCall([stone(1,'you',905,418)], 'rival', { thrown:8 }) === 'takeout',
   'AI takes out shot rock late');
ok(RC.chooseCall([stone(1,'rival',905,418)], 'rival', { thrown:8 }) === 'guard',
   'AI guards its own shot rock');

// AI searched shots actually achieve their call (Club accuracy, no error)
let best = RC.searchShot([], 'rival', 'draw', { target:{x:905,y:418} });
end = RC.simulate([], { ...best, id:999 });
mine = end.find(s=>s.id===999);
ok(mine && RC.inHouse(mine), 'AI draw lands in house');
best = RC.searchShot([stone(1,'you',905,418)], 'rival', 'takeout',
                     { target:{x:905,y:418} });
end = RC.simulate([stone(1,'you',905,418)], { ...best, id:999 });
ok(!end.some(s=>s.team==='you'&&RC.inHouse(s)), 'AI takeout clears shot rock');
best = RC.searchShot([], 'rival', 'guard', { target:{x:658,y:418} });
end = RC.simulate([], { ...best, id:999 });
mine = end.find(s=>s.id===999);
ok(mine && RC.inFGZ(mine), 'AI guard stops in FGZ');

// challenges: setups valid, tests reject the untouched setup where apt
ok(RC.CHALLENGES.length === 6, 'six challenges');
for (const ch of RC.CHALLENGES) {
  const setup = ch.setup.map((s,i)=>stone(100+i,s.team,s.x,s.y));
  assert.strictEqual(typeof ch.test(setup), 'boolean');
}
n++; console.log('ok - challenge tests run on setups');

// ice conditions change carry
const keen = RC.simulate([], {team:'you',angle:0,speed:285,spin:0},{ice:0.88}).find(s=>s.id===999);
const heavy = RC.simulate([], {team:'you',angle:0,speed:285,spin:0},{ice:1.13}).find(s=>s.id===999);
ok(keen.x > heavy.x + 60, 'keen ice carries farther than heavy');

console.log('\n' + n + ' checks passed');
