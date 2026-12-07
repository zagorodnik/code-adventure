// Verifies every level is solvable by a reference solution on every map.
import fs from 'node:fs';
import { World } from '../client/src/game/sim';
import { Engine } from '../client/src/game/engine';
import { translate } from '../client/src/game/py2js';
const sol: Record<string, string> = {
  '5.1': 'move();move();turnLeft();move();',
  '5.2': 'move();collect();move();turnRight();move();collect();move();',
  '6.1': 'for(var i=0;i<3;i++){move();turnLeft();move();turnRight();}',
  '6.2': 'for(var i=0;i<4;i++){for(var j=0;j<3;j++){move();} collect(); turnRight();}',
  '7.1': 'for(var i=0;i<20;i++){ if(wallAhead()){turnLeft();} else {move();} }',
  '7.2': 'while(!atGoal()){ if(wallAhead()){ if(wallLeft()){turnRight();} else {turnLeft();} } else {move();} }',
  '8.1': 'while(crystalsCollected()<7){ move(); if(crystalHere()){collect();} }',
  '8.2': 'function st(){move();turnRight();move();turnLeft();} for(var i=0;i<3;i++){st();}',
  '9.1': 'function go(n){for(var i=0;i<n;i++){move();}} go(2);turnLeft();go(3);turnLeft();go(4);',
  '9.2': 'function go(n){for(var k=0;k<n;k++){move();}} for(var i=1;i<=4;i++){go(i);turnRight();go(i);turnRight();}',
};
sol['10.1'] = 'while (!wallAhead()) { move(); if (crystalHere()) { collect(); } }';
sol['12.1'] = translate(`for row in range(5):
    for i in range(4):
        if crystal_here():
            collect()
        move()
    if crystal_here():
        collect()
    if row % 2 == 0:
        turn_right()
        move()
        turn_right()
    else:
        turn_left()
        move()
        turn_left()`);
sol['11.1'] = translate(`while not at_goal():
    if not wall_right():
        turn_right()
        move()
    elif not wall_ahead():
        move()
    else:
        turn_left()`);
console.log(sol['11.1']);
const extra = translate(`def go(n):
    for i in range(n):
        move()
x = 2
x += 1
go(x)  # comment`);
console.log(extra);
for (const bad of ['while True\n    move()', 'if wall_ahead():\nmove()', 'move', 'mvoe(']) {
  try { translate(bad); console.log('NO ERROR for', JSON.stringify(bad)); } catch (e: any) { console.log('err line', e.line, e.message); }
}
sol['5.3'] = 'move();collect();move();turnRight();move();move();collect();turnLeft();move();move();';
sol['6.3'] = 'for(var i=0;i<4;i++){move();collect();turnRight();move();turnLeft();}';
sol['7.3'] = 'for(var i=0;i<8;i++){move(); if(crystalHere()){collect();}}';
sol['8.3'] = 'function row(){for(var i=0;i<4;i++){move(); if(crystalHere()){collect();}}} row();turnRight();move();turnRight();row();turnLeft();move();turnLeft();row();';
sol['9.3'] = 'function step(h){move();turnLeft();for(var k=0;k<h;k++){move();}turnRight();} for(var i=1;i<=3;i++){step(i);}';
sol['10.2'] = 'while(!atGoal()){ if(wallAhead()){turnLeft();move();turnRight();} else {move();} }';
sol['10.3'] = 'while(!atGoal()){ if(crystalHere()){collect();} if(wallAhead()){ if(wallLeft()){turnRight();} else {turnLeft();} } else {move();} }';
sol['11.2'] = translate(`def step(h):
    move()
    turn_left()
    for i in range(h):
        move()
    turn_right()
for h in range(1, 5):
    step(h)`);
sol['11.3'] = translate(`while not at_goal():
    if crystal_here():
        collect()
    if not wall_right():
        turn_right()
        move()
    elif not wall_ahead():
        move()
    else:
        turn_left()`);
sol['12.2'] = translate(`n = 0
while not wall_ahead():
    move()
    n += 1
turn_right()
move()
turn_right()
for i in range(n):
    move()`);
sol['12.3'] = translate(`def steps_to_wall():
    n = 0
    while not wall_ahead():
        move()
        n += 1
    return n
n = steps_to_wall()
turn_left()
turn_left()
for i in range(n // 2):
    move()`);
const naive = translate(`while not wall_ahead():
    move()
turn_right()
move()
turn_right()
while not wall_ahead():
    move()`);
const lv122 = JSON.parse(fs.readFileSync('levels/12.2.json', 'utf8'));
console.log('12.2 naive (should fail):', new Engine(naive, new World(lv122.maps[0], lv122.goal)).runToEnd());
let ok = true;
for (const f of fs.readdirSync('levels').sort()) {
  const lv = JSON.parse(fs.readFileSync('levels/' + f, 'utf8'));
  lv.maps.forEach((m: any, i: number) => {
    const r = new Engine(sol[lv.id], new World(m, lv.goal)).runToEnd();
    console.log(lv.id, 'map', i + 1, r.success ? 'OK' : 'FAIL ' + r.error); if (!r.success) ok = false;
  });
}
// negative checks
const lv71 = JSON.parse(fs.readFileSync('levels/7.1.json', 'utf8'));
const hard = 'move();move();turnLeft();move();move();turnLeft();move();move();';
console.log('7.1 hardcoded on map2:', new Engine(hard, new World(lv71.maps[1], lv71.goal)).runToEnd());
console.log('infinite:', new Engine('while(true){turnLeft();}', new World(lv71.maps[0], lv71.goal)).runToEnd());
console.log('crash:', new Engine('turnLeft();move();', new World(lv71.maps[0], lv71.goal)).runToEnd());
process.exit(ok ? 0 : 1);
