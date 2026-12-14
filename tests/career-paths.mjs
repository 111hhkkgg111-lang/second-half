import assert from 'node:assert/strict';
import {
  createCareer, getNextFixture, startMatch, finishMatch, getCareerClub, getDressingLineup,
  getDecision, getNextWeek, getCareerProspects, getMedicalStatus, chooseRecovery, startNextSeason,
  getOffers, acceptOffer, needsNewContract, requestLoan, getSeasonStats, getTable, encodeCareer,
  decodeCareer, acknowledgeReport, train,
} from '../career.js';
import { skipMatchInterval, tickMatch } from '../match.js';
import { getContractTerms } from '../economy.js';
globalThis.localStorage = { setItem() {} };
const baseTime = 1797092000000;
const create = (name,clubId,position='rw',when=0) => {
  Date.now = () => baseTime + when * 1007;
  return createCareer({ name, countryId: 'RUS', clubId, position, profile:'tech' });
};
const emptyStats = ['goals','assists','shots','passAttempts','passes','chances','runs','tackles','interceptions','losses','positionErrors'];
function complete(career, style='ordinary') {
  const fixture = getNextFixture(career);
  const match = startMatch(career);
  if (style === 'actual') {
    for (let iteration=0; iteration<6000 && match.phase!=='fulltime'; iteration++) {
      if (match.phase==='live') tickMatch(match, .06);
      else skipMatchInterval(match);
    }
    assert.equal(match.phase,'fulltime');
  } else {
    // Controlled cohorts inject match outcomes into the genuine career settlement path.
    // A normal UI playthrough is independently recorded against the same code.
    const strong = style === 'strong';
    const exhausted = style === 'exhausted';
    const struggling = style === 'weak';
    match.phase = 'fulltime';
    match.minute = 90;
    match.minutesPlayed = Math.max(0, 90 - match.entryMinute);
    match.rating = strong ? 7.7 : struggling ? 4.9 : 6.4;
    match.stats = Object.fromEntries(emptyStats.map(id => [id, 0]));
    if (match.minutesPlayed) {
      Object.assign(match.stats,strong ? { runs:3,chances:2,passes:5,shots:2,tackles:2,interceptions:1 }
        : exhausted ? { tackles:4,losses:4 } : struggling ? { losses:5,positionErrors:2 } : {});
    }
    match.homeScore = fixture.round % 5 === 1 ? 0 : 1;
    match.awayScore = fixture.round % 5 === 3 ? 2 : 1;
    match.goals = [];
  }
  const report = finishMatch(career, match);
  assert.ok(report);
  assert.equal(finishMatch(career, match), report);
  assert.equal(getNextWeek(career).fixture, getNextFixture(career));
  assert.equal(career.currentDate, fixture.date);
  acknowledgeReport(career);
  return report;
}
function playSeason(career, style, training) {
  for (let i=0; i<70 && getNextFixture(career); i++) {
    if (training) train(career,i%4===0 ? 'rest' : training);
    complete(career,style);
  }
  assert.equal(getNextFixture(career),null);
  assert.equal(career.round,career.schedule.length);
  assert.equal(getTable(career).find(club=>club.clubId===career.clubId)?.played,career.schedule.length);
}
function nextSeason(career) {
  if (needsNewContract(career)) {
    const renewal = getOffers(career).find(offer=>offer.type==='renewal');
    assert(renewal && acceptOffer(career,renewal.id));
  }
  assert(startNextSeason(career));
  return decodeCareer(encodeCareer(career));
}
function budget(career) {
  const ledger = career.finance.ledger;
  assert.equal(new Set(ledger.map(item=>item.id)).size,ledger.length);
  assert.equal(career.finance.balance,ledger.reduce((sum,item)=>sum+item.amount,0));
}
const results = {};

let injured;
for (let seed=0; seed<1000; seed++) {
  const career=create('Егор Савин','q2494171','rw',seed);
  career.fatigue = 66;
  career.player.skills.stamina = 82;
  complete(career,'exhausted');
  if (career.medical.injury?.kind==='ligament') {
    injured=career;
    break;
  }
}
assert.ok(injured,'seeded serious injury');
const normal=decodeCareer(encodeCareer(injured));
const rush=decodeCareer(encodeCareer(injured));
assert.equal(getMedicalStatus(normal).phase,'injured');
assert.equal(getDecision(normal).role,'unavailable');
assert.equal(getDressingLineup(normal).some(item=>item.id==='career-player'),false);
assert(!train(normal,'fitness'));
assert(chooseRecovery(normal,'careful'));
assert(chooseRecovery(rush,'rush'));
assert(!chooseRecovery(rush,'rush'));
assert(getMedicalStatus(rush).remainingDays < getMedicalStatus(normal).remainingDays);
const injuryDate=normal.currentDate;
let absent=0, comeback=null;
for(let i=0;i<24;i++) {
  const r=complete(normal,'actual');
  if(r.medical?.outcome==='missed') {
    assert.equal(r.minutes,0);
    absent++;
  }
  if(r.minutes&&r.date>injuryDate) {
    comeback=r;
    break;
  }
}
assert(comeback && comeback.minutes <= 22);
assert(normal.milestones.some(item=>item.type==='comeback'));
assert(absent>=4);
budget(normal);
const hydrated=decodeCareer(encodeCareer(normal));
assert.equal(hydrated.medical.history.length,normal.medical.history.length);
results.injury={start:injuryDate, unavailable:absent, normal:getMedicalStatus(normal).injury?.returnDate,
  fast:getMedicalStatus(rush).injury?.returnDate, returned:comeback.date, comebackMinutes:comeback.minutes,
  balance:normal.finance.balance, unscheduledSalary:normal.finance.ledger.filter(item=>item.type==='salary').length};

let dynamo=create('Антон Миронов','q2494171');
const progression=[];
for(let year=0;year<4&&dynamo.clubId!=='q8682';year++){
  playSeason(dynamo,'strong','tech');
  const science=getCareerProspects(dynamo);
  const options=getOffers(dynamo).filter(offer=>offer.type==='transfer');
  const desired=options.find(offer=>offer.clubId==='q8682') || options.sort((a,b)=>getCareerClub(b.clubId).strength-getCareerClub(a.clubId).strength)[0];
  progression.push([getCareerClub(dynamo.clubId).name,getSeasonStats(dynamo).minutes,science.marketLevel, desired && getCareerClub(desired.clubId).name]);
  if(desired) assert(acceptOffer(dynamo,desired.id));
  dynamo=nextSeason(dynamo);
}
assert.equal(dynamo.clubId,'q8682');
assert(dynamo.clubHistory.length>=3);
budget(dynamo);
results.dynamo={progression,joined:getCareerClub(dynamo.clubId).name,offersRole:dynamo.contract.role,age:dynamo.player.age};

let elite=create('Марк Лебедев','q9617');
const age=elite.player.age;
assert.match(elite.contract.role,/Молодёжный/);
const selection=getDecision(elite);
assert.equal(selection.role,'bench');
assert(selection.entryMinute>=78);
complete(elite,'actual');
playSeason(elite,'ordinary','rest');
assert(requestLoan(elite));
const loan=getOffers(elite).find(offer=>offer.type==='loan'&&offer.leagueId==='eng-ch');
assert(loan,'summer loan to a lower division');
assert(acceptOffer(elite,loan.id));
elite=nextSeason(elite);
assert.equal(elite.leagueId,'eng-ch');
assert.equal(elite.loan.originalClubId,'q9617');
playSeason(elite,'strong','rest');
const onLoan=getSeasonStats(elite).minutes;
elite=nextSeason(elite);
assert.equal(elite.clubId,'q9617');
assert.equal(elite.leagueId,'eng-pl');
assert.equal(elite.loan,null);
budget(elite);
results.youth={age,club:'Арсенал',firstEntry:selection.entryMinute,loan:getCareerClub(loan.clubId).name,minutes:onLoan,returned:getCareerClub(elite.clubId).name};

let second=create('Илья Демидов','q19604');
assert.equal(second.leagueId,'eng-ch');
assert.equal(second.schedule.length,46);
assert.equal(second.competitions.domestic.name,'Кубок Чемпионшипа');
playSeason(second,'strong','tech');
const secondStats=getSeasonStats(second);
const topStep=getOffers(second).find(offer=>offer.leagueId==='eng-pl');
assert(topStep);
assert(acceptOffer(second,topStep.id));
second=nextSeason(second);
assert.equal(second.leagueId,'eng-pl');
assert(!second.competitions.continental?.participants?.includes('q19604'));
results.second={division:'Чемпионшип',played:secondStats.appearances,minutes:secondStats.minutes,move:getCareerClub(second.clubId).name,wage:getContractTerms(second).wage};

let wage; let wageMove; let minutesMove;
for (let seed=0; seed<6; seed++) {
  wage=create('Роман Поляков','q2494171','rw',seed);
  playSeason(wage,'strong','tech');
  const options=getOffers(wage).filter(offer=>offer.type==='transfer');
  wageMove=options.slice().sort((a,b)=>b.wage-a.wage)[0];
  minutesMove=options.slice().sort((a,b)=>a.selectionGap-b.selectionGap)[0];
  if (wageMove && wageMove.wage>minutesMove.wage && wageMove.selectionGap>minutesMove.selectionGap) break;
}
assert.ok(wageMove,'salary option available');
assert(wageMove.wage>minutesMove.wage);
assert(wageMove.selectionGap>minutesMove.selectionGap);
assert(acceptOffer(wage,wageMove.id));
wage=nextSeason(wage);
const highPaidSelection=getDecision(wage);
playSeason(wage,'weak','rest');
assert(!getCareerProspects(wage).readyForStep);
assert(getOffers(wage).every(offer=>offer.type!=='transfer' || getCareerClub(offer.clubId).strength<=getCareerClub(wage.clubId).strength));
budget(wage);
results.money={highPay:[getCareerClub(wageMove.clubId).name,wageMove.wage,wageMove.role],
  alternative:[getCareerClub(minutesMove.clubId).name,minutesMove.wage,minutesMove.role],
  selection:highPaidSelection.role, seasonMinutes:getSeasonStats(wage).minutes,rating:getSeasonStats(wage).rating,form:wage.form,balance:wage.finance.balance};

console.log(JSON.stringify(results,null,2));
