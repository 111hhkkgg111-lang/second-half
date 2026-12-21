import assert from 'node:assert/strict';
import { createQuickMatch, kickAction, ACTIVE_ID } from '../match.js';
import { AI_ARCHETYPE_COUNT, difficultyProfile, footballerProfile } from '../footballer-ai.js';

assert.equal(AI_ARCHETYPE_COUNT, 27, 'the field should have a broad set of position-aware archetypes');
for (const position of ['gk', 'st', 'rw', 'cm', 'cb']) {
  const first = footballerProfile({ id: `test-${position}`, name: 'Проверка', level: 68 }, position, position);
  const second = footballerProfile({ id: `test-${position}`, name: 'Проверка', level: 68 }, position, position);
  assert.deepEqual(first, second, `${position} identity should survive reloads and match regeneration`);
  assert.ok(first.archetype && first.archetypeName);
  assert.ok(Object.values(first.traits).every(value => value >= 20 && value <= 96));
}
const wingerTypes = new Set(Array.from({ length: 240 }, (_, index) =>
  footballerProfile({ id: `wing-${index}`, level: 60 }, 'rw', 'wing').archetype));
assert.equal(wingerTypes.size, 6, 'every winger profile should be reachable in the player pool');

const levels = ['beginner', 'amateur', 'normal', 'world', 'legend'].map(difficultyProfile);
assert.deepEqual(levels.map(item => item.label), ['Новичок', 'Любитель', 'Профессионал', 'Мировой класс', 'Легенда']);
assert.ok(levels.every((item, index) => index === 0 || item.reaction < levels[index - 1].reaction));
assert.equal(difficultyProfile('learn').label, 'Новичок', 'old saved settings remain readable');
assert.equal(difficultyProfile('press').label, 'Легенда', 'old saved settings remain readable');
const sample = createQuickMatch(
  { id: 'home', name: 'Темп', strength: 64, color: '#b55' },
  { id: 'away', name: 'Рубеж', strength: 68, color: '#58a' },
);
assert.ok(sample.players.every(player => player.archetype && player.traits?.intelligence != null),
  'a generated match should give every visible footballer an individual profile');
assert.equal(sample.teamStats.away.goals, 1, 'the quick match score must be reflected in team totals');
assert.equal(sample.teamStats.home.goals, 0);
const restored = JSON.parse(JSON.stringify(sample));
assert.deepEqual(restored.players.map(({ id, archetype, traits }) => [id, archetype, traits]),
  sample.players.map(({ id, archetype, traits }) => [id, archetype, traits]),
  'individual traits should survive active match serialization');

function prepareShot(difficulty) {
  const match = createQuickMatch(
    { id: 'home', name: 'Темп', strength: 64, color: '#b55' },
    { id: 'away', name: 'Рубеж', strength: 68, color: '#58a' },
  );
  const user = match.players.find(player => player.id === ACTIVE_ID);
  match.difficulty = difficulty;
  match.ball.ownerId = ACTIVE_ID;
  match.ball.x = user.x + 0.5;
  match.ball.y = user.y;
  return match;
}
const easyShot = prepareShot('beginner');
const hardShot = prepareShot('legend');
assert.equal(kickAction(easyShot, 'shot', 1, -.2, .58), true);
assert.equal(kickAction(hardShot, 'shot', 1, -.2, .58), true);
assert.equal(easyShot.teamStats[easyShot.ownSide].shots, 1, 'team shot count includes the user action');
assert.equal(hardShot.teamStats[hardShot.ownSide].shots, 1);
assert.deepEqual(
  [easyShot.ball.vx, easyShot.ball.vy, easyShot.ball.vz],
  [hardShot.ball.vx, hardShot.ball.vy, hardShot.ball.vz],
  'difficulty changes opponent choices, not the user ball physics',
);
console.log(`Профили футболистов: ${AI_ARCHETYPE_COUNT} архетипов, пять уровней сложности, параметры стабильны.`);
