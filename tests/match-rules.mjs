import assert from 'node:assert/strict';
import {createQuickMatch, drivePlayer, kickAction, requestPass, tickMatch, tacklePlayer, skipMatchInterval,
  ACTIVE_ID, H, W} from '../match.js';
import {WORLD_CLUBS} from '../world.js';

const [home, away] = ['q2494171', 'q795978'].map(id => WORLD_CLUBS.find(club => club.id === id));
const user = m => m.players.find(p => p.id === ACTIVE_ID);
const owner = m => m.players.find(p => p.id === m.ball.ownerId);
const bySlot = (m, slot, side) => m.players.find(p => p.slot === slot && p.side === side);
const advance = (m, s, hooks = {}) => { for (let t = 0; t < s - .001; t += .02) tickMatch(m, .02, hooks); };
const base = () => {
  const m = createQuickMatch(home, away);
  Object.assign(m.episode, {wingChannel:false, controlled:true, elapsed:6, aiDecision:90});
  for (const [i, p] of m.players.entries()) Object.assign(p, {x:45+i*.44, y:6+i*.18, anchorX:45+i*.44, anchorY:6+i*.18});
  return m;
};
const set = (p, x, y, vx = 0, heading = 0) => Object.assign(p, {x, y, anchorX:x, anchorY:y, vx, vy:0, heading});
const flight = (m, p, x, y, vx, vy, kind = 'pass', offside = [], z = 0) => {
  Object.assign(m.ball, {x,y,vx,vy,z,vz:0,ownerId:null, kind,age:.31,lastTouchId:p.id,ignoreId:p.id,ignoreTime:.20,
    flight:{from:p.id,side:p.side,kind,targetId:offside[0] ?? null,originX:p.x,originY:p.y,offside}});
};
function resume(m, kind) {
  assert.equal(m.episode.restart?.kind, kind);
  const state = JSON.parse(JSON.stringify(m));
  advance(m, .98);
  advance(state, .98);
  assert.equal(JSON.stringify(m), JSON.stringify(state), 'saved during whistle');
  assert.equal(m.episode.setPiece?.kind, kind);
  advance(m, 1.3);
  assert.equal(m.episode.setPiece, null, 'the restart must be executed');
  assert.ok(m.ball.flight || owner(m), 'play continued');
}

for (const from of ['home','away']) {
  const m = base();
  const p = bySlot(m,'mid',from);
  flight(m,p,77,67.95,0,20);
  tickMatch(m,.02);
  const side = from === 'home' ? 'away' : 'home';
  assert.equal(m.episode.restart.side, side);
  assert.equal(m.events.at(-1).type,'throw');
  resume(m,'throw');
  assert.equal(m.phase,'live');
  console.log('throw-in',from,'→',side,'resumed');
}
{
  const m = base();
  flight(m,user(m),104.95,21,30,0,'shot');
  tickMatch(m,.02);
  assert.equal(m.events.at(-2).type,'miss');
  assert.equal(m.episode.restart.side,'away');
  resume(m,'goal-kick');
  console.log('miss → goalkeeper restarts live play');
}
{
  const m = base();
  const defender = bySlot(m,'back','away');
  flight(m,defender,104.95,21,22,0);
  tickMatch(m,.02);
  assert.equal(m.events.at(-1).type,'corner');
  resume(m,'corner');
  console.log('last defender touch → corner cross');
}
{
  const m = base();
  set(user(m),83,46);
  flight(m,bySlot(m,'mid','home'),81.8,46,22,0,'pass',[ACTIVE_ID]);
  tickMatch(m,.02);
  assert.equal(m.events.at(-1).type,'offside');
  assert.equal(m.stats.positionErrors,1);
  resume(m,'offside');
  console.log('caught offside → opponent indirect free kick');
}
{
  const m = base();
  set(bySlot(m,'gk','away'),104.5,35);
  flight(m,user(m),104.9,35,45,0,'shot');
  const cues = [];
  tickMatch(m,.02,{cue:c=>cues.push(c)});
  assert.equal(m.homeScore,0);
  assert.ok(cues.includes('parry') || cues.includes('save'));
  console.log('keeper intersects the ball before the line on same step');
}
{
  const m = base();
  flight(m,user(m),.05,H/2,-25,0);
  tickMatch(m,.02);
  assert.equal(m.awayScore,2);
  assert.equal(m.goals.at(-1).scorerId,null);
  assert.match(m.goals.at(-1).scorerName,/Волков \(автогол\)/);
  assert.equal(m.stats.goals,0);
  console.log('own goal belongs to opponent score and no attacker stat');
}
function foul(x, previous = false) {
  const m = base();
  const victim = bySlot(m,'mid','away');
  set(victim,x,34,-6,Math.PI);
  set(user(m),x+2.35,34,-4,Math.PI);
  Object.assign(m.ball,{ownerId:victim.id,x:x-.53,y:34,age:.9,lastTouchId:victim.id});
  if (previous) Object.assign(m.stats,{fouls:1,yellowCards:1});
  assert(tacklePlayer(m));
  advance(m,.42);
  assert.equal(m.stats.fouls,previous ? 2 : 1);
  return m;
}
{
  const m = foul(30);
  assert.equal(m.stats.yellowCards,1);
  assert.equal(m.stats.tackles,0);
  resume(m,'free-kick');
  console.log('rear lunge while ball unreachable → yellow, live free kick');
}
{
  const m = foul(12);
  resume(m,'penalty');
  console.log('same foul inside own box → opponent penalty');
}
{
  const m = foul(27,true);
  assert.equal(m.stats.redCards,1);
  assert.equal(m.onPitch,false);
  assert.equal(m.players.filter(p=>p.side===m.ownSide).length,10);
  const endMinute = m.minutesPlayed;
  assert(endMinute>0);
  advance(m,2);
  skipMatchInterval(m);
  assert.equal(m.phase,'fulltime');
  assert.equal(m.minutesPlayed,endMinute);
  assert(!user(m));
  console.log('second yellow → remains dismissed, previous minutes preserved');
}
