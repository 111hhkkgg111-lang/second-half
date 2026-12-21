const ARCHETYPES = {
  gk: [
    ['sweeper-keeper', 'Вратарь-либеро'], ['shot-stopper', 'Вратарь-рефлекс'],
    ['distributor', 'Вратарь-распасовщик'],
  ],
  st: [
    ['classic-nine', 'Классическая девятка'], ['false-nine', 'Ложная девятка'],
    ['speed-forward', 'Быстрый нападающий'], ['box-poacher', 'Форвард штрафной'],
    ['target-forward', 'Таранный форвард'], ['pressing-forward', 'Прессингующий форвард'],
  ],
  rw: [
    ['classic-winger', 'Классический вингер'], ['inverted-winger', 'Инвертированный вингер'],
    ['wide-creator', 'Вингер-созидатель'], ['inside-forward', 'Инсайд'],
    ['touchline-sprinter', 'Фланговый спринтер'], ['pressing-winger', 'Рабочий вингер'],
  ],
  cm: [
    ['deep-playmaker', 'Глубинный плеймейкер'], ['box-to-box', 'От штрафной до штрафной'],
    ['destroyer', 'Разрушитель'], ['attacking-playmaker', 'Атакующий плеймейкер'],
    ['anchor', 'Опорный якорь'], ['tempo-setter', 'Диспетчер темпа'],
  ],
  cb: [
    ['ball-playing-defender', 'Розыгрыш из обороны'], ['stopper', 'Стоппер'],
    ['aerial-defender', 'Верховой защитник'], ['cover-defender', 'Страхующий защитник'],
    ['attacking-fullback', 'Подключающийся защитник'], ['defensive-fullback', 'Сдерживающий защитник'],
  ],
};

const BIASES = {
  'sweeper-keeper': { intelligence: 10, reading: 15, initiative: 9, passing: 11, discipline: -4 },
  'shot-stopper': { reading: 13, discipline: 7, aggression: 4, initiative: -7 },
  distributor: { intelligence: 8, reading: 8, teamwork: 10, passing: 18, risk: 5 },
  'classic-nine': { initiative: 10, aggression: 5, finishing: 14, teamwork: -3 },
  'false-nine': { intelligence: 12, reading: 12, teamwork: 10, throughBall: 15, finishing: -4 },
  'speed-forward': { initiative: 15, reading: 9, risk: 7, dribble: 10, throughBall: 8 },
  'box-poacher': { reading: 15, finishing: 18, initiative: 9, teamwork: -7 },
  'target-forward': { strength: 18, aerial: 17, teamwork: 7, pace: -6 },
  'pressing-forward': { aggression: 14, initiative: 10, teamwork: 6, discipline: 5 },
  'classic-winger': { width: 18, overlap: 10, crossing: 14, dribble: 8 },
  'inverted-winger': { width: -8, finishing: 9, longShot: 10, dribble: 12 },
  'wide-creator': { teamwork: 14, passing: 11, crossing: 16, throughBall: 12, ego: -5 },
  'inside-forward': { width: -10, initiative: 12, finishing: 11, dribble: 10, ego: 5 },
  'touchline-sprinter': { width: 16, pace: 16, initiative: 11, crossing: 7 },
  'pressing-winger': { aggression: 10, discipline: 10, teamwork: 9, width: 8 },
  'deep-playmaker': { intelligence: 14, reading: 13, passing: 18, throughBall: 15, risk: 5 },
  'box-to-box': { stamina: 15, initiative: 10, aggression: 7, teamwork: 8 },
  destroyer: { aggression: 16, reading: 10, discipline: 4, passing: -8 },
  'attacking-playmaker': { intelligence: 12, initiative: 14, throughBall: 16, risk: 10, ego: 4 },
  anchor: { discipline: 16, reading: 14, teamwork: 10, risk: -10, throughBall: -5 },
  'tempo-setter': { intelligence: 13, decisionSpeed: 10, passing: 13, teamwork: 13, risk: -4 },
  'ball-playing-defender': { intelligence: 12, reading: 10, passing: 16, throughBall: 9, discipline: 5 },
  stopper: { aggression: 13, strength: 14, aerial: 8, discipline: -3 },
  'aerial-defender': { strength: 15, aerial: 20, reading: 9, passing: -4 },
  'cover-defender': { reading: 15, discipline: 12, decisionSpeed: 5, aggression: -4 },
  'attacking-fullback': { overlap: 18, initiative: 12, crossing: 9, teamwork: 7 },
  'defensive-fullback': { discipline: 15, reading: 9, aggression: 5, overlap: -10 },
};

const TRAITS = [
  'intelligence', 'decisionSpeed', 'risk', 'ego', 'teamwork', 'aggression', 'initiative',
  'discipline', 'reading', 'longShot', 'dribble', 'throughBall', 'overlap', 'crossing',
  'finishing', 'strength', 'aerial', 'pace', 'stamina', 'width',
];
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

function hash(value) {
  let result = 2166136261;
  for (const character of String(value)) {
    result ^= character.codePointAt(0);
    result = Math.imul(result, 16777619);
  }
  return result >>> 0;
}

export const AI_ARCHETYPE_COUNT = Object.values(ARCHETYPES).reduce((sum, list) => sum + list.length, 0);

// Stable across saves and match reloads: personality is derived from player identity,
// not from the current random stream or difficulty setting.
export function footballerProfile(person = {}, position = person.position, slot = person.slot) {
  const key = ['gk', 'st', 'rw', 'cm', 'cb'].includes(position) ? position : 'cm';
  const identity = person.id ?? person.name ?? `${key}:${slot ?? 'field'}`;
  const seed = hash(`${identity}|${key}|${slot ?? ''}`);
  const options = ARCHETYPES[key];
  const [archetypeId, archetypeName] = options[seed % options.length];
  const bias = BIASES[archetypeId] ?? {};
  const level = Number(person.level) || 60;
  const aptitude = clamp((level - 60) * 0.14, -5, 6);
  const traits = Object.fromEntries(TRAITS.map((trait, index) => {
    const roll = (Math.imul(seed ^ (index * 0x9e3779b9), 2246822519) >>> 0) % 25;
    return [trait, clamp(Math.round(43 + roll + aptitude + (bias[trait] ?? 0)), 20, 96)];
  }));
  return { archetype: archetypeId, archetypeName, traits };
}

export function footballerTrait(player, trait, fallback = 50) {
  const value = Number(player?.traits?.[trait]);
  return Number.isFinite(value) ? clamp(value, 0, 100) : fallback;
}

export function difficultyProfile(difficulty = 'normal') {
  const aliases = { learn: 'beginner', press: 'legend' };
  const mode = aliases[difficulty] ?? difficulty;
  return {
    beginner: { reaction: 1.55, decisionQuality: 0.62, label: 'Новичок' },
    amateur: { reaction: 1.27, decisionQuality: 0.82, label: 'Любитель' },
    normal: { reaction: 1, decisionQuality: 1, label: 'Профессионал' },
    world: { reaction: 0.88, decisionQuality: 1.14, label: 'Мировой класс' },
    legend: { reaction: 0.78, decisionQuality: 1.27, label: 'Легенда' },
  }[mode] ?? { reaction: 1, decisionQuality: 1, label: 'Профессионал' };
}
