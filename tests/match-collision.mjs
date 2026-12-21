import assert from 'node:assert/strict';
import { createQuickMatch, ACTIVE_ID, resolveBodyContacts } from '../match.js';

function collision(seed) {
  const match = createQuickMatch(
    { id: 'home', name: 'Темп', strength: 64, color: '#b55' },
    { id: 'away', name: 'Рубеж', strength: 68, color: '#58a' },
  );
  const user = match.players.find(player => player.id === ACTIVE_ID);
  const rival = match.players.find(player => player.side !== user.side && player.role === 'def');
  for (const [index, player] of match.players.entries()) {
    player.x = 4 + (index % 6) * 16;
    player.y = 4 + Math.floor(index / 6) * 18;
    player.vx = 0;
    player.vy = 0;
    player.contactCooldown = 0;
    player.pose = null;
  }
  user.x = 50;
  user.y = 34;
  rival.x = 50.94;
  rival.y = 34;
  user.vx = 7;
  user.vy = .15;
  rival.vx = -4;
  rival.vy = 0;
  match.seed = seed >>> 0;
  match.ball.ownerId = user.id;
  match.ball.x = 50.52;
  match.ball.y = 34;
  match.ball.vx = 0;
  match.ball.vy = 0;
  match.ball.vz = 0;
  return { match, user, rival };
}

const first = collision(7);
const before = Math.hypot(first.user.vx, first.user.vy);
resolveBodyContacts(first.match, 1 / 50);
const remaining = Math.hypot(first.user.vx, first.user.vy);
assert.ok(Math.hypot(first.rival.x - first.user.x, first.rival.y - first.user.y) >= 1.02,
  'opponents must be separated after shoulder contact');
assert.ok(remaining < before, 'a shoulder contact should remove some forward momentum');
assert.equal(first.user.pose?.kind, 'stumble', 'contact should create a visible brace or stumble pose');
assert.ok(first.user.stagger > 0 && first.rival.stagger > 0, 'both players should need a moment to regain balance');

let looseBall = false;
for (let seed = 1; seed <= 220 && !looseBall; seed++) {
  const state = collision(seed * 7919);
  resolveBodyContacts(state.match, 1 / 50);
  looseBall = state.match.ball.kind === 'shoulder' && state.match.ball.ownerId === null;
}
assert.equal(looseBall, true, 'a hard shoulder challenge can dislodge the ball into a visible loose-ball phase');
console.log('Плечевая борьба раздвигает игроков, сбивает инерцию и иногда выбивает мяч на подбор.');
