// Fixed fixtures for repeatability. Browser observations are tracked separately in QUALITY.md.
import assert from 'node:assert/strict';
import {createMatch, createPractice, choosePracticeStep, kickAction, drivePlayer, tickMatch, ACTIVE_ID, setAutopilot} from '../match.js';
import {createCareer, startMatch, finishMatch, getDecision, getDressingLineup, getNextFixture, getTacticalObjective, acknowledgeReport, decodeCareer, encodeCareer, train, CLUBS_BY_ID} from '../career.js';
import {awayKit} from '../pitch-view.js';
import {WORLD_CLUBS} from '../world.js';
globalThis.localStorage={setItem(){}};
const home=CLUBS_BY_ID.q7156,away=CLUBS_BY_ID.q8682;
const starter={role:'starter',entryMinute:0};
const player={name:'Марк Ривера',position:'st',number:17,foot:'right',fatigue:0,
  skills:{pace:76,control:75,passing:73,shooting:76,weakFoot:63,stamina:76,defense:61}};
const match=(mode='auto',seed=801)=>createMatch({home,away,clubId:home.id,mode,duration:3,seed,
  weather:'clear',round:8,season:2026,selection:starter,player});
const play=(m,dt=.02,seconds=270)=>{
  for(let i=0;i<Math.round(seconds/dt)&&m.phase!=='fulltime';i++)tickMatch(m,dt);
  return m;
};
const luma=hex=>{const n=parseInt(hex.slice(1),16);return .2126*(n>>16)+.7152*((n>>8)&255)+.0722*(n&255)};
for(const a of WORLD_CLUBS)for(const b of WORLD_CLUBS) if(a!==b) {
  assert(Math.abs(luma(a.color)-luma(awayKit(a.color,b)))>=82, a.name+' vs '+b.name);
}
console.log('kit contrast',WORLD_CLUBS.length*(WORLD_CLUBS.length-1));
for(const id of ['mayak','temp','sever','rubezh','bastion','iskra']){
  const m=createMatch({home:CLUBS_BY_ID[id],away,clubId:away.id,player,selection:starter});
  const squad=m.players.filter(p=>p.side==='home');
  assert.equal(new Set(squad.map(p=>p.id)).size,11);
  assert(squad.every(p=>p.name.includes(' ')));
}
const views=[30,60].map(hz=>play(match(),1/hz));
for(const m of [...views,play(match('quick'),.1,10)]) {
  assert.equal(m.phase,'fulltime');assert.equal(m.minutesPlayed,90);
  assert.deepEqual(m.goals,views[0].goals);
  assert.deepEqual(m.stats,views[0].stats);
  assert.deepEqual(m.teamStats,views[0].teamStats);
  assert.deepEqual(m.players,views[0].players);
}
console.log('30/60Hz and accelerated identical',views[0].homeScore,views[0].awayScore,views[0].stats);
const takeover=play(match(),.02,1);
assert(setAutopilot(takeover,false));assert(drivePlayer(takeover,1,1,true));
assert(setAutopilot(takeover,true));assert.equal(takeover.players.find(p=>p.id===ACTIVE_ID).drive,null);
const practice=createPractice({player});
for(const [id,power,modifier] of [[8,1],[8,.58],[9,.5,'curl']]){
  assert(choosePracticeStep(practice,id));
  play(practice,.02,.8);
  assert(kickAction(practice,'shot',0,-.87,power,modifier));
  play(practice,.02,1.8);
  console.log(practice.practice.label,power,practice.practice.feedback);
  assert.equal(practice.practice.stageComplete,power!==1);
}
assert(choosePracticeStep(practice,11));
drivePlayer(practice,1,0,true);play(practice,.02,4.2);assert(practice.practice.stageComplete);

const newCareer=()=>createCareer({name:'Денис Кривцов',countryId:'ENG',clubId:'q19604',position:'st',profile:'tech'});
function settle(c,redCards,yellowCards){
  const m=startMatch(c);
  Object.assign(m,{phase:'fulltime',minute:90,minutesPlayed:m.selection.suspended?0:80,rating:6.4});
  Object.assign(m.stats,{redCards,yellowCards});
  const r=finishMatch(c,m);
  assert.equal(finishMatch(c,m),r);
  assert(acknowledgeReport(c));
  return r;
}
for(const direct of [false,true]){
  let c=newCareer();
  if(!direct)for(let i=0;i<3;i++)assert.equal(settle(c,0,1).discipline.ban,false);
  const r=settle(c,Number(direct),Number(!direct));assert.equal(r.discipline.ban,true);
  c=decodeCareer(encodeCareer(c));
  assert.equal(getDecision(c).role,'unavailable');
  assert.equal(getTacticalObjective(c),null);
  assert(!getDressingLineup(c).some(p=>p.id===ACTIVE_ID));
  assert(train(c,'coach-talk'));
  assert(getDecision(c).suspended);
  const missed=startMatch(c);
  missed.mode='quick';play(missed,.1,10);
  assert.equal(missed.phase,'fulltime');assert.equal(missed.minutesPlayed,0);
  assert(finishMatch(c,missed).discipline.served);
  assert(acknowledgeReport(c));assert(!getDecision(c).suspended);
  console.log(r.discipline.cause, 'one game served', getNextFixture(c).date);
}
