// Reproduce three career checks from the browser recordings. Freeze only the
// career creation time. The match engine computes all results and events.
import assert from 'node:assert/strict';
import {
  createCareer, getDecision, getNextFixture, getCareerStats, getSeasonStats, getNationalStats,
  getTable, getLeaders, startMatch, finishMatch, acknowledgeReport, encodeCareer, decodeCareer, train,
} from '../career.js';
import {ACTIVE_ID, tickMatch} from '../match.js';

globalThis.localStorage={setItem(){}};
function career(countryId,clubId,offset=0) {
  Date.now=()=>1800000000000+offset;
  return createCareer({name:'Денис Кривцов',countryId,clubId,position:'rw',profile:'tech'});
}
function play(c) {
  const match=startMatch(c);
  match.mode='quick';
  match.duration=3;
  for(let i=0;i<100 && match.phase!=='fulltime';i++) tickMatch(match,.2);
  assert.equal(match.phase,'fulltime');
  const r=finishMatch(c,match);
  const once=JSON.stringify([c.finance.ledger,c.social.posts,c.reports]);
  assert.equal(finishMatch(c,match),r);
  assert.equal(JSON.stringify([c.finance.ledger,c.social.posts,c.reports]),once);
  return r;
}
{
  // This fixed seed keeps the regression's 2:2 linked-data outcome stable
  // after the position-aware teammate decision profiles were introduced.
  const c=career('ENG','q19604',24);
  const report=play(c);
  assert.deepEqual([report.homeScore,report.awayScore,report.assists],[2,2,1]);
  assert.equal(report.teamStats.home.goals,report.homeScore);
  assert.equal(report.teamStats.away.goals,report.awayScore);
  const loaded=decodeCareer(encodeCareer(c));
  for (const id of [report.homeId,report.awayId]) {
    const row=getTable(loaded).find(r=>r.clubId===id);
    assert.deepEqual([row.points,row.gf,row.ga],[1,2,2]);
  }
  assert.equal(getCareerStats(loaded).assists,1);
  assert.equal(getSeasonStats(loaded).assists,1);
  assert.deepEqual(loaded.reports.at(-1).teamStats,report.teamStats);
  assert.equal(getLeaders(loaded).assists.find(r=>r.id===ACTIVE_ID).total,1);
  assert.match(report.coachMessage,/80.*Colby Bishop/);
  const bonus=loaded.finance.ledger.filter(r=>r.id.endsWith(':assist'));
  assert.deepEqual(bonus.map(r=>r.amount),[34]);
  assert(loaded.social.posts.some(p=>p.body.includes('80') && p.body.includes('Colby Bishop')));
  console.log('2:2, one assist, credit, coach, feed and standings verified after reload');
}
for (const [level,offset] of [['u21',0],['senior',1]]) {
  let c=career('RUS','q2494171',offset);
  let called=false;
  for (let i=0;i<26 && getNextFixture(c);i++) {
    const f=getNextFixture(c);
    if(f.kind==='national' && f.level===level) {
      c=decodeCareer(encodeCareer(c));
      assert.equal(getDecision(c).role,'starter');
      const clubStats=getCareerStats(c);
      train(c,'rest');
      const r=play(c);
      assert.equal(r.minutes,90);
      assert.equal(r.scope,'national');
      assert(acknowledgeReport(c));
      c=decodeCareer(encodeCareer(c));
      assert.equal(getNationalStats(c)[level].minutes,90);
      assert.equal(getNationalStats(c)[level].assists,r.assists);
      assert.deepEqual(getCareerStats(c),clubStats);
      assert.equal(c.clubId,'q2494171');
      assert.notEqual(getNextFixture(c).kind,'national');
      console.log(level, f.id, r.homeScore, r.awayScore, r.assists, 'assist(s), back at club');
      called=true;
      break;
    }
    train(c,'rest');
    play(c);
    assert(acknowledgeReport(c));
  }
  assert(called);
}
