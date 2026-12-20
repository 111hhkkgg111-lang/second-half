// Season snapshots stay immutable. Every career has its own ladder and simulated
// roster changes. JSON stores only differences, never a copy of every squad.
import { LEAGUES, WORLD_CLUBS } from './world.js';

const clubs = new Map(WORLD_CLUBS.map(c => [c.id, c]));
const slots = new Map(WORLD_CLUBS.flatMap(c => c.roster.map(p => [p.id, p])));
const tiers = LEAGUES.filter(l => l.level === 2).map(lower =>
  [LEAGUES.find(l => l.level === 1 && l.countryId === lower.countryId).id, lower.id]);
const ladders = new Map(tiers.flatMap(pair => pair.map(id => [id, pair])));
const reserves = new Set(['q2311865', 'q1067750']);
const styles = ['Низкий блок', 'Вертикальный футбол', 'Длинные передачи', 'Агрессивная оборона',
  'Высокий прессинг', 'Владение мячом', 'Быстрые фланги', 'Быстрые контратаки'];
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const cache = new WeakMap();

function hash(text) {
  let value = 2166136261;
  for (const char of text) value = Math.imul(value ^ char.charCodeAt(0), 16777619);
  return value >>> 0;
}
function rng(text) {
  let state = hash(text);
  return () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296;
}

export const hasLadder = id => ladders.has(id);
export const isLower = id => ladders.get(id)?.[1] === id;
export const eligibleForPromotion = clubId => !reserves.has(clubId);
export function divisionOf(id, world) {
  return world?.teams?.[id]?.leagueId || clubs.get(id)?.leagueId;
}
export function nextDivision(id, world, outcome) {
  const leagueId = divisionOf(id, world);
  if (!outcome || !ladders.has(leagueId)) return leagueId;
  const [upper, lower] = ladders.get(leagueId);
  const event = outcome.moves[upper];
  return event.up.includes(id) ? upper : event.down.includes(id) ? lower : leagueId;
}

function develop(base, seed, season, strength) {
  const n = hash(seed + '/' + base.id);
  // A synthetic service horizon is used privately for missing dates.
  const exitYear = base.birthYear ? Math.max(2027, base.birthYear + 34 + n % 5) : 2027 + n % 18;
  if (season >= exitYear) {
    const year = exitYear + Math.floor((season - exitYear) / 18) * 18;
    const age = season - year;
    const growth = Math.min(9, age) * 1.15 - Math.max(0, age - 12) * 1.25;
    const level = clamp(Math.round(.6 * strength + .4 * base.level + growth - 14 + (n >>> 12) % 12), 36, 93);
    return { position: base.position, number: base.number, level, generated: true,
      name: 'Юниор ' + (n % 9000 + 1000), id: 'grad-' + year + '-' + base.id };
  }
  const age = base.birthYear ? season - base.birthYear : 36 - (exitYear - season);
  const changes = Math.min(season - 2026, Math.max(0, 25 - (age - season + 2026))) * (.25 + n % 8 * .16)
    - Math.min(season - 2026, Math.max(0, age - 30)) * 1.45;
  return { ...base, level: clamp(Math.round(base.level + changes), 35, 94) };
}

export function careerTeam(base, world) {
  const data = world?.teams?.[base?.id];
  if (!data) return base;
  if (!cache.has(world)) cache.set(world, new Map());
  const revised = cache.get(world);
  if (revised.has(base.id)) return revised.get(base.id);
  const roster = base.roster.map(slot => {
    const contracted = slots.get(world.swaps[slot.id] || slot.id);
    const player = develop(contracted, world.seed, world.season, data.strength);
    return { ...player, number: slot.number, slotId: slot.id };
  }).sort((a, b) => b.level - a.level);
  const club = { ...base, ...data, roster, rosterCoverage: 'Игровой мир · переходы и развитие смоделированы. Юниоры — игроки симуляции.' };
  revised.set(base.id, club);
  return club;
}

// Model all round-robin fixtures abroad without keeping a second, conflicting
// score for any match in the user's own league.
function tableFor(leagueId, career, ownTable) {
  if (career.leagueId === leagueId) return ownTable;
  const participants = WORLD_CLUBS.filter(t => divisionOf(t.id, career.world) === leagueId)
    .map(t => careerTeam(t, career.world));
  const random = rng(career.seed + '/' + career.season + '/' + leagueId);
  const score = x => {
    const stop = Math.exp(-clamp(x, .25, 3.3));
    let g = 0;
    for (let v = random(); g < 7 && v > stop; v *= random()) g++;
    return g;
  };
  const rows = new Map(participants.map(c => [c.id, {clubId:c.id, points:0, gf:0, gd:0}]));
  for (const home of participants) for (const away of participants) {
    if (home === away) continue;
    const gap = (home.strength - away.strength) / 18;
    const x = score(1.43 + gap), y = score(1.17 - gap);
    const a = rows.get(home.id), b = rows.get(away.id);
    a.points += x > y ? 3 : Number(x === y);
    b.points += x < y ? 3 : Number(x === y);
    a.gf += x; b.gf += y; a.gd += x - y; b.gd += y - x;
  }
  return [...rows.values()].sort((a,b) => b.points-a.points || b.gd-a.gd || b.gf-a.gf || a.clubId.localeCompare(b.clubId));
}

export function seasonOutcomes(career, ownTable) {
  const moves = {}, champions = {}, qualified = [], placings = {};
  for (const league of LEAGUES) {
    const ids = tableFor(league.id, career, ownTable).map(row => row.clubId);
    champions[league.id] = ids[0];
    placings[league.id] = ids;
    if (league.level === 1) qualified.push(...ids.slice(0,2));
  }
  for (const [upper,lower] of tiers) {
    const eligible = placings[lower].filter(eligibleForPromotion);
    const [a,b,c,d] = eligible.slice(2, 6);
    const coin = rng(career.seed + '/' + career.season + '/playoff/' + lower);
    const tie = (i,j) => coin() < clamp(.52 + (careerTeam(clubs.get(i), career.world).strength
      - careerTeam(clubs.get(j), career.world).strength)/45, .16, .84) ? i : j;
    const winner = career.leagueId === lower && career.competitions.playoff
      ? career.competitions.playoff.championId : tie(tie(a,d),tie(b,c));
    moves[upper] = { up: [...eligible.slice(0,2), winner], down: placings[upper].slice(-3), lower };
  }
  return { moves, champions, qualified, placings };
}

export function advanceWorld(career, outcome) {
  const random = rng(career.seed + '/' + career.season + '/world');
  const teams = {}, swaps = {...career.world?.swaps}, exchanges = [];
  const organizations = WORLD_CLUBS.map(t => careerTeam(t,career.world));
  for (const team of organizations) {
    const base = clubs.get(team.id), leagueId = nextDivision(team.id,career.world,outcome);
    const ranking = outcome.placings[team.leagueId];
    const standing = 1 - 2*ranking.indexOf(team.id)/(ranking.length-1);
    const promoted = team.leagueId !== leagueId && !isLower(leagueId);
    const relegated = team.leagueId !== leagueId && isLower(leagueId);
    const revision = standing * 1.05 + (random()-.5)*4.3 + Number(promoted)*3 - Number(relegated)*1.5
      + ((base.strength - team.strength)*.12);
    const change = standing < -.45 && random() < .58 || random() < .085;
    teams[team.id] = {
      leagueId, strength: clamp(Math.round(team.strength + revision), 39, 93),
      style: change ? styles[Math.floor(random()*styles.length)] : team.style,
    };
  }
  // One-for-one swaps preserve positional depth and the uniqueness of every
  // contract. A stronger league finish can fund a deal with a nearby club.
  for (const league of LEAGUES) {
    const members = organizations.filter(t => teams[t.id].leagueId === league.id);
    const shuffled = members.map(t => [random(), t]).sort((a,b) => a[0]-b[0]).map(e => e[1]);
    for (let i=0; i+1<shuffled.length; i+=2) {
      const first=shuffled[i], second=shuffled[i+1];
      const position = ['st','cb','rw','cm','gk'][Math.floor(random()*5)];
      const target = t => t.roster.find(p => p.position===position && !p.generated && (!p.birthYear || career.season-p.birthYear < 32));
      const a=target(first), b=target(second);
      if (!a || !b || Math.abs(a.level-b.level) > 10 || random() < .35) continue;
      const slotA=a.slotId || a.id, slotB=b.slotId || b.id;
      swaps[slotA] = b.id; swaps[slotB] = a.id;
      exchanges.push([first.id, a.id, second.id, b.id]);
    }
  }
  return {season:career.season+1, seed:career.seed, teams, swaps, exchanges};
}

export function validWorld(world, season, seed) {
  if (world == null) return true;
  if (world.season !== season || world.seed !== seed || !world.teams || !world.swaps
    || Object.keys(world.teams).length !== WORLD_CLUBS.length) return false;
  const numbers = {};
  for (const team of WORLD_CLUBS) {
    const entry = world.teams[team.id];
    if (!entry || !Number.isInteger(entry.strength) || entry.strength < 39 || entry.strength > 93
      || typeof entry.style !== 'string' || entry.style.length > 80
      || !(ladders.get(team.leagueId) || [team.leagueId]).includes(entry.leagueId)) return false;
    numbers[entry.leagueId] = (numbers[entry.leagueId] || 0) + 1;
  }
  if (LEAGUES.some(l => numbers[l.id] !== WORLD_CLUBS.filter(t => t.leagueId===l.id).length)) return false;
  const moved = new Set(Object.keys(world.swaps));
  return new Set(Object.values(world.swaps)).size === moved.size && [...moved].every(id => slots.has(id)
    && moved.has(world.swaps[id]) && slots.get(id).position===slots.get(world.swaps[id])?.position);
}
