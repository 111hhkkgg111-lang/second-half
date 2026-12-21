import assert from 'node:assert/strict';
import { ACTIVE_ID, createMatch, kickAction, tickMatch } from '../match.js';
import { WORLD_CLUBS } from '../world.js';

const home = WORLD_CLUBS.find(club => club.id === 'q2494171');
const away = WORLD_CLUBS.find(club => club.id === 'q795978');
assert(home && away, 'the fixed match pair should remain in the world data');
const sampleCount = Math.max(1, Number(process.env.MATCH_SAMPLES) || 10);
const levels = ['beginner', 'amateur', 'normal', 'world', 'legend'];
const all = [];
const batchStart = performance.now();

for (const difficulty of levels) {
  const levelStart = performance.now();
  const total = {
    matches: 0, goals: 0, shots: 0, shotsOnTarget: 0, passesAttempted: 0, passesCompleted: 0,
    tackles: 0, interceptions: 0, fouls: 0, yellowCards: 0, redCards: 0, corners: 0, saves: 0, blocks: 0,
    draws: 0, cleanSheets: 0, blowouts: 0, homeWins: 0, awayWins: 0, upsets: 0,
  };
  for (let sample = 0; sample < sampleCount; sample++) {
    const match = createMatch({
      home, away, clubId: home.id, round: sample + 1, season: 2026, seed: 900001 + sample * 97,
      selection: { role: 'starter', entryMinute: 0 }, mode: 'full', duration: 3, weather: 'clear',
      player: { name: 'Пробный вингер', position: 'rw', foot: 'right', fatigue: 0,
        skills: { pace: 72, control: 72, passing: 72, shooting: 72, stamina: 72, defense: 58 } },
    });
    match.difficulty = difficulty;
    for (let frame = 0; frame < 4000 && match.phase !== 'fulltime'; frame++) {
      tickMatch(match, .25);
      const restart = match.phase === 'live' && match.episode?.setPiece;
      if (restart?.takerId === ACTIVE_ID) {
        const user = match.players.find(player => player.id === ACTIVE_ID);
        const nearGoal = user && Math.hypot(105 - user.x, 34 - user.y) < 27;
        kickAction(match, restart.kind === 'penalty' || nearGoal ? 'shot' : 'pass',
          restart.kind === 'penalty' || nearGoal ? match.attackDir : 0, 0, .48);
      }
    }
    assert.equal(match.phase, 'fulltime', `${difficulty} sample ${sample} must finish`);
    const homeStats = match.teamStats.home;
    const awayStats = match.teamStats.away;
    assert.equal(homeStats.goals, match.homeScore, 'home goals in the ledger must equal the scoreboard');
    assert.equal(awayStats.goals, match.awayScore, 'away goals in the ledger must equal the scoreboard');
    for (const row of [homeStats, awayStats]) {
      assert(row.passesCompleted <= row.passesAttempted, 'completed passes cannot exceed attempts');
      assert(row.shotsOnTarget <= row.shots, 'shots on target cannot exceed shots');
    }
    assert(homeStats.saves <= awayStats.shotsOnTarget, 'home saves must come from away shots on target');
    assert(awayStats.saves <= homeStats.shotsOnTarget, 'away saves must come from home shots on target');
    const sums = {
      goals: match.homeScore + match.awayScore,
      shots: homeStats.shots + awayStats.shots,
      shotsOnTarget: homeStats.shotsOnTarget + awayStats.shotsOnTarget,
      passesAttempted: homeStats.passesAttempted + awayStats.passesAttempted,
      passesCompleted: homeStats.passesCompleted + awayStats.passesCompleted,
      tackles: homeStats.tackles + awayStats.tackles,
      interceptions: homeStats.interceptions + awayStats.interceptions,
      fouls: homeStats.fouls + awayStats.fouls,
      yellowCards: homeStats.yellowCards + awayStats.yellowCards,
      redCards: homeStats.redCards + awayStats.redCards,
      corners: homeStats.corners + awayStats.corners,
      saves: homeStats.saves + awayStats.saves,
      blocks: homeStats.blocks + awayStats.blocks,
    };
    for (const [key, value] of Object.entries(sums)) total[key] += value;
    total.matches++;
    total.draws += Number(match.homeScore === match.awayScore);
    total.cleanSheets += Number(match.homeScore === 0) + Number(match.awayScore === 0);
    total.blowouts += Number(Math.abs(match.homeScore - match.awayScore) >= 3);
    total.homeWins += Number(match.homeScore > match.awayScore);
    total.awayWins += Number(match.homeScore < match.awayScore);
    total.upsets += Number(home.strength < away.strength && match.homeScore > match.awayScore ||
      away.strength < home.strength && match.homeScore < match.awayScore);
  }
  for (const key of ['goals','shots','shotsOnTarget','passesAttempted','passesCompleted','tackles','interceptions',
    'fouls','yellowCards','redCards','corners','saves','blocks']) total[key + 'PerMatch'] = +(total[key] / total.matches).toFixed(2);
  total.passAccuracyPct = +(total.passesCompleted / Math.max(1, total.passesAttempted) * 100).toFixed(1);
  total.simulationMs = Math.round(performance.now() - levelStart);
  all.push({ difficulty, ...total });
}

assert(all.every(row => row.matches === sampleCount));
assert(all.every(row => row.shotsPerMatch > 0 && row.passesAttemptedPerMatch > 0),
  'the whole-match engine should record team actions, not only the career-player summary');
assert(all.some(row => row.fouls > 0), 'AI should commit occasional fouls in the full match');
console.log(JSON.stringify({ pair: `${home.name} — ${away.name}`, seedRange: [900001, 900001 + (sampleCount - 1) * 97], sampleCount,
  totalSimulationMs: Math.round(performance.now() - batchStart), levels: all }));
