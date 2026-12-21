// Scenario tests. Only the user's score and rating are controlled to exercise
// promotion, relegation and playoff edges. Calendars, all other results, the
// market, payroll, medical model and world state use normal settlement.
import assert from 'node:assert/strict';
import {
  createCareer, getLeagueOutlook, getLeague, getNextFixture, startMatch, finishMatch,
  getCareerStats, getSeasonStats, getOffers, acceptOffer, needsNewContract, getDecision,
  startNextSeason, getTable, getClubs, getCareerClub, encodeCareer, decodeCareer,
  acknowledgeReport, getFixture, train,
} from '../career.js';
import { WORLD_CLUBS, LEAGUES } from '../world.js';
import { validWorld } from '../pyramid.js';
import { tickMatch } from '../match.js';

let maxSave = 0;
globalThis.localStorage = { setItem(_, value) {
  maxSave = Math.max(value.length, maxSave);
  assert(value.length < 5_000_000, 'localStorage budget exceeded');
}};
Date.now = () => 1800000000000;
const athlete = {name:'Андрей Холодов', countryId:'GER', clubId:'q19604', position:'cm', profile:'tech',
  path:'academy', birthDate:'2009-04-04', number:27, hair:3, skin:'#a97755', height:192, weight:81};
let career = createCareer(athlete);
const count = WORLD_CLUBS.flatMap(c => c.roster).length;
const uniqueIds = WORLD_CLUBS.flatMap(c => c.roster.map(p=>p.id.split('-').at(-1)));
assert.equal(new Set(uniqueIds).size,count);
assert.equal(getNextFixture(career).kind,'youth');
assert.equal(getDecision(career).role,'starter');

function complete(c, diff) {
  const match = startMatch(c);
  const ownHome = match.clubId === match.home.id;
  assert.equal(match.player.height, athlete.height);
  assert.equal(match.player.number, athlete.number);
  assert.equal(match.player.skin, athlete.skin);
  if (process.env.PLAY === '1') {
    // Additional stress run using physical gameplay in accelerated mode.
    match.mode = 'quick';
    for (let i=0; i<120 && match.phase!=='fulltime'; i++) tickMatch(match,.25);
    assert.equal(match.phase,'fulltime');
  } else {
    Object.assign(match,{
      phase:'fulltime', minute:90, minutesPlayed:Math.max(0,90-match.entryMinute), rating:diff>0?7.4:5.7,
      homeScore:Number(ownHome ? diff>0 : diff<0), awayScore:Number(ownHome ? diff<0 : diff>0),
    });
  }
  const report = finishMatch(c, match);
  assert(report);
  assert.equal(finishMatch(c, match), report);
  assert.equal(c.currentDate, report.date);
  assert(acknowledgeReport(c));
  return report;
}

function advance(c) {
  if(needsNewContract(c)) {
    const offer = getOffers(c).find(o => o.type === 'renewal');
    assert(offer && acceptOffer(c,offer.id));
  }
  assert(startNextSeason(c));
  assert(validWorld(c.world,c.season,c.seed));
  const restored = decodeCareer(encodeCareer(c));
  assert.equal(restored.finance.balance,c.finance.balance);
  assert.equal(restored.reports.length,c.reports.length);
  assert.deepEqual(restored.history.at(-1),JSON.parse(JSON.stringify(c.history.at(-1))));
  const initial = restored.reports[0];
  assert.equal(getFixture(restored,initial.fixtureId).result.homeScore,initial.homeScore);
  return restored;
}

const teamSizes = new Map(LEAGUES.map(l=>[l.id,getClubs(l.id).length]));
const stats = [];
let transactions=0;
for(let year=0; year<25; year++) {
  const upper = getLeague(career).level === 1;
  let previousDate = career.currentDate;
  let remaining = 74;
  while (getNextFixture(career)) {
    assert(--remaining > 0);
    const game = getNextFixture(career);
    assert(game.date >= previousDate);
    previousDate = game.date;
    train(career,'rest');
    const report = complete(career, game.kind === 'league' && upper ? -1 : 1);
    if(report.kind === 'youth'){
      assert.equal(getCareerStats(career).minutes,0);
      assert.equal(getSeasonStats(career).minutes,0);
      assert.equal(report.effects.bonus,0);
    }
    if (game.kind === 'continental' || game.kind === 'playoff' || game.kind === 'youth') {
      assert.equal(decodeCareer(encodeCareer(career)).reports.at(-1).fixtureId,report.fixtureId);
    }
  }
  const rank = getTable(career).findIndex(t => t.clubId===career.clubId)+1;
  const summary = {season:career.season, league:career.leagueId, rank, games:career.round,
    outlook:getLeagueOutlook(career), balance:career.finance.balance};
  career = advance(career);
  assert.equal(career.history.length,year+1);
  if (process.env.PLAY !== '1') assert.equal(getLeague(career).level,upper ? 2 : 1);
  const next = getCareerClub(career.clubId,career);
  assert.equal(next.leagueId,career.leagueId);
  assert.equal(career.schedule.length,(teamSizes.get(career.leagueId)-1)*2);
  assert.equal(career.competitions.continental.participants.length,12);
  for(const id of career.competitions.continental.participants) assert.equal(getLeague(getCareerClub(id,career).leagueId).level,1);
  const clubs = LEAGUES.flatMap(l => {
    const members=getClubs(l.id,career);
    assert.equal(members.length,teamSizes.get(l.id));
    return members;
  });
  const players = clubs.flatMap(t => t.roster);
  assert.equal(clubs.length,WORLD_CLUBS.length);
  assert.equal(new Set(players.map(p=>p.id)).size,count);
  assert.equal(players.length,count);
  assert(players.every(p => p.level>=35 && p.level<=95));
  assert(clubs.every(c=> c.strength>=39 && c.strength<=93 && c.roster.length>=11));
  assert.equal(new Set(career.finance.ledger.map(e=>e.id)).size,career.finance.ledger.length);
  assert.equal(career.finance.balance, career.finance.ledger.reduce((sum,e)=>sum+e.amount,0));
  const moves = Object.values(career.history.at(-1).moves);
  assert.equal(moves.length,5);
  for (const pair of moves) {
    assert.equal(new Set([...pair.up,...pair.down]).size,6);
    assert(pair.up.every(id=>getLeague(getCareerClub(id,career).leagueId).level===1));
    assert(pair.down.every(id=>getLeague(getCareerClub(id,career).leagueId).level===2));
  }
  transactions+=career.world.exchanges.length;
  summary.exchanges = career.world.exchanges.length;
  summary.generated = players.filter(p=>p.generated).length;
  summary.save = encodeCareer(career).length;
  stats.push(summary);
  console.log(JSON.stringify(summary));
}
console.log(JSON.stringify({reports:career.reports.length,season:career.season,transactions,maxSave}));
if (process.env.SAVE_PATH) {
  const {writeFileSync} = await import('node:fs');
  writeFileSync(process.env.SAVE_PATH,encodeCareer(career));
}
