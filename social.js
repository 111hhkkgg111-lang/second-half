import { creditFinance, CARS } from './economy.js';

const PLAYER_ID = 'career-player';
const DAY = 86_400_000;
const LIMIT_POSTS = 72;
const LIMIT_MESSAGES = 28;
const TONE = Object.freeze({
  support: 'Поддержать команду',
  reflect: 'Признать свою ошибку',
  reply: 'Ответить на критику',
  celebrate: 'Разделить радость',
  calm: 'Спокойно рассказать о матче',
  focused: 'Сосредоточиться на своей роли',
  bold: 'Пообещать конкретный вклад',
  grateful: 'Поблагодарить клуб',
  ambitious: 'Рассказать о целях',
  modest:'Поделиться радостью',
  show:'Похвастаться',
  challenge:'Пообещать повторить',
  thankful:'Отметить партнёра',
});
const COMPETITION = {
  league: 'чемпионат', youth:'молодёжный турнир',
  cup: 'национальный кубок',
  continental: 'континентальный турнир',
  national: 'матч сборной',
};
const RIVALRIES = [
  ['arsenal', 'tottenham'], ['everton', 'liverpool'], ['manchester-city', 'manchester-united'],
  ['barcelona', 'real-madrid'], ['athletic-bilbao', 'real-sociedad'],
  ['juventus', 'inter'], ['lazio', 'roma'], ['milan', 'inter'], ['genoa', 'sampdoria'],
  ['bayern', 'dortmund'], ['marseille', 'paris-saint-germain'], ['lyon', 'saint-etienne'],
  ['spartak', 'cska'], ['dinamo-moskva', 'spartak'], ['dinamo-makhachkala', 'akhmat'],
];
const BRANDS = Object.freeze({
  local: {
    id: 'local', brand: 'Линия района', amount: 640, days: 28,
    obligation: 'Проведи тренировку или выйди на поле, затем опубликуй одну маркированную запись о подготовке.',
  },
  auto: {
    id:'auto',brand:'Городской круг',amount:1450,days:21,category:'Автомобили',
    obligation:'Сохрани машину до публикации и сыграй за команду. Один пост о поездке на матч.',
  },
  gear: {
    id:'gear',brand:'Точный шаг',amount:970,days:28,category:'Экипировка',
    obligation:'Надень купленные бутсы, сыграй матч в них и сделай публикацию с экипировкой.',
  },
  watch: {
    id:'watch',brand:'Хрона',amount:3300,days:35,category:'Часы',
    obligation:'Выход в стартовом составе и одна публикация о режиме в день матча.',
  },
  nutrition: {
    id:'nutrition',brand:'Зёрна',amount:2050,days:42,category:'Питание',
    obligation:'Сыграй матч с действующим планом питания от диетолога и расскажи о своём режиме.',
  },
  season: {
    id: 'season', brand: 'Северный темп', amount: 2600, days: 35,
    obligation: 'Сыграй официальный матч, затем опубликуй одну маркированную запись о своём режиме.',
  },
});
const DEFAULT_SOCIAL = () => ({
  version: 1, followers: 42, notifications: true, posts: [], inbox: [], sponsors: [],
  sequence: 0, lastRead: 0, processed: [], publishedKeys: [], promises: [],
  latestMatch: null, welcome: false,
});
const hydrated = new WeakSet();

function isoDay(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) || !Number.isFinite(Date.parse(value))) return '';
  return value;
}

function clubMatches(club, key) {
  const slug = String(club?.sourceName || club?.id || '').toLowerCase().normalize('NFD')
    .replace(/\p{Mark}/gu, '').replace(/[^a-z0-9]+/g, '-')
    .replace(/dynamo/g, 'dinamo').replace(/moscow/g, 'moskva');
  return ('-' + slug + '-').includes('-' + key + '-');
}

function sameRivalry(home, away) {
  if (!home || !away) return false;
  if (home.city && away.city && home.city.toLowerCase() === away.city.toLowerCase()) return true;
  return RIVALRIES.some(([a, b]) => (clubMatches(home, a) && clubMatches(away, b))
    || (clubMatches(home, b) && clubMatches(away, a)));
}

function nextLeagueFixture(career) {
  return career.schedule?.[career.round]?.find(fixture => fixture.homeId === career.clubId || fixture.awayId === career.clubId);
}

function careerDate(career) {
  return isoDay(career.currentDate) || isoDay(career.date) || isoDay(career.reports?.at(-1)?.date)
    || isoDay(career.social?.latestMatch?.date) || isoDay(nextLeagueFixture(career)?.date)
    || isoDay(career.schedule?.[0]?.[0]?.date) || `${career.season || 2026}-08-01`;
}

function addDays(date, days) {
  return new Date(Date.parse(date) + days * DAY).toISOString().slice(0, 10);
}

function nameOf(value, fallback = '') {
  return typeof value === 'string' ? value : value?.name || fallback;
}

function cleanCollection(value, filter) {
  return Array.isArray(value) ? value.filter(filter) : [];
}

function hasIdentity(item) {
  return Boolean(item && typeof item === 'object' && typeof item.id === 'string');
}

function recentReport(career) {
  return career.reports?.at(-1) || null;
}

function trimCount(value, fallback, min, max) {
  return Number.isFinite(value) ? Math.min(max, Math.max(min, Math.round(value))) : fallback;
}

export function initSocial(career) {
  let social = career.social;
  if (!social || typeof social !== 'object' || Array.isArray(social)) {
    social = DEFAULT_SOCIAL();
    career.social = social;
  }
  if (!hydrated.has(social)) {
    social.version = 1;
    social.followers = trimCount(social.followers, 42, 0, 10_000_000);
    social.notifications = social.notifications !== false;
    social.sequence = trimCount(social.sequence, 0, 0, 1_000_000);
    social.lastRead = trimCount(social.lastRead, 0, 0, social.sequence);
    const priorRead = social.read || {};
    social.read = Object.fromEntries(['feed','inbox','sponsors'].map(key=>[key,trimCount(priorRead[key],social.lastRead,0,social.sequence)]));
    social.following = [...new Set(cleanCollection(social.following, name=>typeof name==='string'))].slice(-50);
    social.history = cleanCollection(social.history, row=>row && isoDay(row.date) && Number.isFinite(row.total)).slice(-90);
    social.posts = cleanCollection(social.posts, item => hasIdentity(item) && typeof item.body === 'string' && isoDay(item.date)).slice(0, LIMIT_POSTS);
    for (const post of social.posts) {
      post.comments = cleanCollection(post.comments, c=>c && typeof c.body==='string');
      post.reactions = trimCount(post.reactions,0,0,1e8);
      post.views = trimCount(post.views,post.reactions*4+10,0,1e9);
    }
    social.inbox = cleanCollection(social.inbox, item => hasIdentity(item) && typeof item.body === 'string'
      && Array.isArray(item.options) && isoDay(item.date)).slice(0, LIMIT_MESSAGES);
    social.sponsors = cleanCollection(social.sponsors, item => hasIdentity(item) && Object.hasOwn(BRANDS, item.id)
      && isoDay(item.deadline) && ['offered', 'active', 'declined', 'expired', 'complete'].includes(item.status))
      .map(item => ({ ...item, ...BRANDS[item.id] }));
    social.processed = cleanCollection(social.processed, item => typeof item === 'string');
    social.publishedKeys = cleanCollection(social.publishedKeys, item => typeof item === 'string');
    social.promises = cleanCollection(social.promises, item => hasIdentity(item) && typeof item.opponent === 'string');
    if (!hasIdentity(social.latestMatch) || !isoDay(social.latestMatch.date)) social.latestMatch = null;
    hydrated.add(social);
  }
  if (!social.welcome && career.player) {
    social.welcome = true;
    addMessage(social, {
      id: 'agent-welcome', author: 'Агент', date: careerDate(career), kind: 'agent',
      body: 'В начале карьеры важнее игровое время. Оцени свою роль у тренера, а после первых туров сможем обсудить рынок.',
      options: [{ id:'plan', label:'Обсудить место в команде' }, { id:'market', label:'Смотреть предложения' }],
    });
  }
  return social;
}

function nextSequence(social) {
  social.sequence += 1;
  return social.sequence;
}

function addPost(social, post) {
  if (social.posts.some(item => item.id === post.id)) return null;
  const entry = { liked: false, reactions: 0, comments: [], ...post, sequence: nextSequence(social) };
  entry.views = Math.max(entry.reactions*3,Math.round(social.followers*(entry.kind==='player'?.75:.45))) + entry.sequence%29;
  if (entry.followerDelta || !social.history.length) {
    social.history.push({date:entry.date,total:social.followers});
    social.history = social.history.slice(-90);
  }
  social.posts.unshift(entry);
  if (social.posts.length > LIMIT_POSTS) social.posts.length = LIMIT_POSTS;
  return entry;
}

function addMessage(social, message) {
  if (social.inbox.some(item => item.id === message.id)) return null;
  const entry = { resolved: false, outcome: '', ...message, sequence: nextSequence(social) };
  social.inbox.unshift(entry);
  if (social.inbox.length > LIMIT_MESSAGES) social.inbox.length = LIMIT_MESSAGES;
  return entry;
}

function countInfluence(social, amount) {
  const before = social.followers;
  social.followers = trimCount(before + amount, before, 0, 10_000_000);
  return social.followers - before;
}

function expireSponsors(social, date) {
  for (const offer of social.sponsors) {
    if (offer.deadline < date && ['active', 'offered'].includes(offer.status)) {
      if (offer.status==='active') addMessage(social,{
        id:'expired:'+offer.id,author:offer.brand,kind:'brand',date,body:'Срок кампании вышел. Публикация не появилась вовремя, оплата отменена.', options:[] });
      offer.status = 'expired';
    }
  }
}

function brandOffer(social, id, date) {
  if (social.sponsors.some(offer => offer.id === id)) return;
  const brand = BRANDS[id];
  social.sponsors.unshift({
    ...brand, date, deadline: addDays(date, brand.days), status: 'offered',
    ready: false, acceptedAt: null, completedAt: null, sequence: nextSequence(social),
  });
}

function updateSponsorTasks(social, date, kind, evidence, career) {
  expireSponsors(social, date);
  for (const offer of social.sponsors) {
    const eligible = (kind==='played' && (offer.id !== 'auto'||career.finance?.activeCar)
      && (offer.id!=='gear'||career.finance?.equippedBoots) && (offer.id!=='watch'||social.latestMatch?.started)
      && (offer.id!=='nutrition'||career.finance?.services?.diet>=date))
      || (kind==='training' && offer.id==='local');
    if (eligible && offer.status === 'active' && !offer.ready && date >= offer.acceptedAt) {
      offer.ready = true;
      offer.evidence = evidence;
      if (offer.id==='auto') offer.car = career.finance.activeCar;
      if (offer.id==='gear') offer.boots = career.finance.equippedBoots;
    }
  }
}

function once(social, id) {
  if (!id || social.processed.includes(id)) return false;
  social.processed.push(id);
  return true;
}

function matchContext(career, report, context) {
  const { fixture, home, away } = context;
  const ownId = context.ownClub?.id || report.clubId || career.clubId;
  const ownHome = (home?.id || report.homeId) === ownId;
  const own = context.ownClub || (ownHome ? home : away);
  const opponent = context.opponent || (ownHome ? away : home);
  const kind = context.kind || report.kind || fixture?.kind || 'league';
  const date = isoDay(report.date) || isoDay(fixture?.date) || careerDate(career);
  const goals = context.goals || fixture?.result?.goals || report.goalsLedger || report.goalEvents || [];
  const ownScore = ownHome ? report.homeScore : report.awayScore;
  const opponentScore = ownHome ? report.awayScore : report.homeScore;
  const winner = context.winnerId || fixture?.result?.winnerId || report.winnerId;
  const shootout = report.shootout || fixture?.result?.shootout;
  const penalties = shootout ? (ownHome ? [shootout.home, shootout.away] : [shootout.away, shootout.home]) : null;
  const status = winner ? (winner === ownId ? 'win' : 'loss')
    : ownScore > opponentScore ? 'win' : opponentScore > ownScore ? 'loss' : 'draw';
  const teamName = nameOf(own, kind === 'national' ? 'Сборная' : 'Клуб');
  const opponentName = nameOf(opponent, report.opponentName || 'Соперник');
  const competition = nameOf(context.competition || report.competitionName || fixture?.competitionName, COMPETITION[kind] || 'официальный матч');
  const participant = report.minutes > 0;
  const scoring = participant && Array.isArray(goals) ? goals.filter(goal => goal.scorerId === PLAYER_ID || goal.assistId === PLAYER_ID) : [];
  const derby = context.derby || (kind !== 'national' && sameRivalry(own, opponent));
  const substitution = participant && !report.started && (report.events || []).find(event =>
    event.type === 'substitution' && event.text?.includes(career.player.name) && event.text.includes('выходит'));
  const turnover = participant && (report.actions || []).find(action => action.type === 'loss');
  const defending = participant && (report.actions || []).find(action =>
    /перехват|отбор|накрыл|подстрахов|давлени/i.test(action.text || '') && action.type !== 'loss');
  const creating = participant && (report.actions || []).find(action =>
    action.stat === 'chances' || /вывел партнёра на удар|передачей в опасную зону/i.test(action.text || ''));
  const run = participant && (report.actions || []).find(action =>
    action.stat === 'runs' || /открылся|ушёл от опекуна/i.test(action.text || ''));
  const positionMistake = participant && (report.actions || []).find(action =>
    action.stat === 'positionErrors' || /ушёл за линию обороны слишком рано|оставил сопернику пространство/i.test(action.text || ''));
  return {
    id: report.fixtureId, date, kind, teamName, opponentName, ownId,
    opponentId: opponent?.id || (ownHome ? report.awayId : report.homeId),
    competition, status, ownScore, opponentScore, penalties, derby: Boolean(derby),
    participant, minutes: report.minutes || 0, started: Boolean(report.started && participant),
    rating: report.rating || 0, totalGoals: participant ? report.goals || 0 : 0,
    assists: participant ? report.assists || 0 : 0,
    contributions: scoring,
    contribution: scoring.find(goal => goal.assistId === PLAYER_ID) || scoring[0] || null,
    substitution: substitution?.minute ?? null, turnoverMinute: turnover?.minute ?? null,
    turnoverText: turnover?.text || '', defensiveMinute: defending?.minute ?? null,
    defensiveText: defending?.text || '', objective: Boolean(report.objective?.completed),
    createdMinute: creating?.minute ?? null, createdText: creating?.text || '', chances: report.stats?.chances || 0,
    runMinute: run?.minute ?? null, runText: run?.text || '',
    positionMistakeMinute: positionMistake?.minute ?? null, positionMistakeText: positionMistake?.text || '',
  };
}

function resultLine(match) {
  const penalties = match.penalties ? ` (${match.penalties.join(':')} пен.)` : '';
  return `${match.teamName} ${match.ownScore}:${match.opponentScore} ${match.opponentName}${penalties}`;
}

function roleOfPost(kind) {
  return kind === 'national' ? 'Сборная' : 'Клуб';
}

function minuteLabel(minute) {
  return Number.isFinite(minute) ? `${Math.floor(minute)}′` : '';
}

function contributionPost(career, social, match) {
  const { contribution: event } = match;
  const goal = event.scorerId === PLAYER_ID;
  const scorer = event.scorerName || (goal ? career.player.name : 'Партнёр');
  const assist = event.assistName || (event.assistId === PLAYER_ID ? career.player.name : '');
  const contributions = Array.isArray(match.contributions) && match.contributions.length
    ? match.contributions : [event];
  const goalLine = contributions.map(item => {
    const scored = item.scorerId === PLAYER_ID;
    const name = item.scorerName || (scored ? career.player.name : 'Партнёр');
    const helper = item.assistName || (item.assistId === PLAYER_ID ? career.player.name : '');
    return scored
      ? `${minuteLabel(item.minute)} Гол забил ${career.player.name}.${helper ? ' Голевой пас отдал ' + helper + '.' : ''}`
      : `${minuteLabel(item.minute)} Голевой пас отдал ${career.player.name}. Автор гола — ${name}.`;
  }).join(' ');
  const entry = match.substitution === null || event.minute < match.substitution ? '' : ` Выход на замену на ${match.substitution}-й минуте.`;
  const audience = (goal ? 21 : 18) + Math.round(Math.max(0, match.rating - 6) * 12) + (match.derby ? 35 : 0)
    + (match.kind === 'cup' || match.kind === 'continental' ? 13 : 0);
  const delta = countInfluence(social, audience);
  return addPost(social, {
    id: 'match:' + match.id, kind: 'club', author: match.teamName, role: roleOfPost(match.kind), date: match.date,
    body: `${resultLine(match)} · ${match.competition}. ${goalLine}${entry}`,
    reactions: audience + Math.floor(social.followers * 0.17), followerDelta: delta,
    reason: goal ? 'Болельщики подписались после гола.' : 'Болельщики заметили голевую передачу.',
    comments: [{
      author: goal ? 'Болельщик' : scorer,
      body: goal ? 'Такой момент хочется пересмотреть.' : 'Ты оставил мне время для удара. Спасибо за передачу!',
    }, ...(goal ? [] : [
      {author:'С правой трибуны',body:`Пас на ${event.minute}-й был точным. ${match.status === 'win' ? 'Такую победу запомним.' : 'Ещё бы один такой момент.'}`},
      {author:'У бровки',body:match.turnoverMinute != null ? `Хороший ассист. А потерю на ${match.turnoverMinute}-й уже разобрали?` : 'Я бы хотел увидеть удар с этого фланга в следующий раз.'},
    ])],
    illustration: {
      kind: goal ? 'goal' : 'assist', minute: event.minute, team: match.teamName,
      opponent: match.opponentName, scorer, assist, score: `${match.ownScore}:${match.opponentScore}`,
    },
  });
}

function matchPost(career, social, match, firstAppearance) {
  if (match.contribution) {
    const { contribution } = match;
    const earlier = (career.reports || []).some(report => report.fixtureId !== match.id && report.assists > 0);
    if (!earlier && contribution.assistId === PLAYER_ID && contribution.scorerName) {
      addPost(social, {
        id:'teammate:' + match.id, kind:'teammate', role:'Партнёр по команде', author:contribution.scorerName, date:match.date,
        body:`Спасибо за передачу на ${contribution.minute}-й минуте, ${career.player.name}. Получилось завершить момент против «${match.opponentName}».`,
        reactions:20 + (match.derby ? 9 : 0),
      });
    } else if (match.rating >= 8.3 && (match.derby || match.kind === 'cup')) {
      addPost(social, {
        id:'supporter:' + match.id, kind:'fans', role:'Болельщики', author:'Домашний сектор', date:match.date,
        body:`Момент на ${contribution.minute}-й минуте против «${match.opponentName}» запомнится. Сегодня у ${career.player.name} оценка ${match.rating.toFixed(1).replace('.', ',')}.`,
        reactions:31,
      });
    }
    contributionPost(career, social, match);
    return;
  }
  if (firstAppearance && match.participant) {
    const delta = countInfluence(social, 14 + (match.started ? 9 : 0));
    const debut = match.started ? 'начал матч в стартовом составе' : match.substitution != null
      ? `вышел на замену на ${match.substitution}-й минуте` : `провёл на поле ${match.minutes} мин.`;
    addPost(social, {
      id: 'match:' + match.id, kind: 'club', author: match.teamName, role: roleOfPost(match.kind), date: match.date,
      body: `${career.player.name} дебютировал за команду и ${debut}. ${resultLine(match)} · ${match.competition}.${match.createdText ? ` На ${match.createdMinute}-й минуте создал момент. ${match.createdText}` : ''}`,
      reactions: 24 + Math.round(match.rating * 2), followerDelta: delta,
      reason: 'Первые минуты привлекли внимание клубных болельщиков.',
      comments: [{ author:'Болельщик', body: 'Добро пожаловать в команду!' }],
    });
    return;
  }
  if (match.createdText && (match.kind === 'cup' || match.derby || match.chances >= 2)) {
    const outcome = match.status === 'loss' ? 'Команде всё же не хватило голов.' : 'В следующем матче хотелось бы увидеть больше таких передач.';
    addPost(social, {
      id:'match:' + match.id, kind:'press', author:'Футбольный обозреватель', role:'Издание', date:match.date,
      body:`${resultLine(match)}. Разбор момента на ${match.createdMinute}-й минуте. ${career.player.name}: ${match.createdText}`,
      reactions:18 + (match.derby ? 13 : 0), comments:[
        {author:'Домашний сектор',body:'Хорошо увидел открывание партнёра.'},
        {author:'С другой трибуны',body:match.turnoverMinute != null ? `После потери на ${match.turnoverMinute}-й пришлось возвращаться назад.` : outcome},
      ],
    });
    return;
  }
  if (match.participant && match.rating >= 7.4 && match.defensiveText) {
    const delta = countInfluence(social, 12 + Math.round((match.rating - 7) * 16));
    addPost(social, {
      id:'match:' + match.id, kind:'press', author:'Футбольный обозреватель', role:'Издание', date:match.date,
      body: `${resultLine(match)}. ${career.player.name} изменил ход эпизода на ${match.defensiveMinute}-й минуте. ${match.defensiveText}`,
      reactions: 24, followerDelta:delta, reason:'Разбор оборонительного эпизода привлёк новых читателей.',
      illustration: {kind:'defense',minute:match.defensiveMinute,team:match.teamName,opponent:match.opponentName,score:`${match.ownScore}:${match.opponentScore}`},
    });
    return;
  }
  if (match.derby || ['cup','continental'].includes(match.kind) || (!match.participant && match.kind !== 'league')) {
    addPost(social, {
      id:'match:' + match.id, kind:'club', author:match.teamName, role:roleOfPost(match.kind), date:match.date,
      body: `${resultLine(match)} · ${match.derby ? 'дерби' : match.competition}.${!match.participant ? ' Ты остался в запасе.' : ''}`,
      reactions: 18 + (match.derby ? 22 : 0), comments: [],
    });
  }
}

function matchMessages(career, social, match) {
  if (match.contribution && !social.inbox.some(item => item.id === 'press-interview')) {
    addMessage(social, {
      id:'press-interview', subject:match, kind:'press', author:'Корреспондент «Футбольного двора»', date:match.date,
      body: `Есть минутка для интервью? Хочу спросить про эпизод на ${match.contribution.minute}-й минуте против «${match.opponentName}».`,
      options: [{ id:'talk', label:'Дать комментарий' }, { id:'pass', label:'Отказаться от интервью' }],
    });
  }
  if (match.participant && !social.inbox.some(msg=>msg.kind==='family') && once(social,'family-welcome')) {
    addMessage(social,{id:'home:'+match.id,kind:'family',author:'Семья',date:match.date,
      body:'Мы видели твою игру с «'+match.opponentName+'». Заедешь на ужин? Можно остаться дома и выспаться или поработать на базе.',
      options:[{id:'dinner',label:'Побыть с семьёй'},{id:'study',label:'Разобрать игру с тренером'}]});
  }
  if (match.kind!=='national' && match.participant && match.rating<5.9 && once(social,'coach:'+career.season+':'+career.clubId)) {
    addMessage(social,{id:'coach:'+match.id,kind:'coach',author:'Главный тренер',date:match.date,
      body:'Против «'+match.opponentName+'» было тяжело. Давай договоримся о следующей игре. Готов выполнить моё задание?',
      options:[{id:'task',label:'Обещаю выполнить'},{id:'reset',label:'Сначала верну форму'}]});
  }
  const appearances = (career.reports || []).filter(report => report.clubId === career.clubId).slice(-3);
  if (appearances.length >= 2 && appearances.filter(report => report.minutes < 25).length >= 2 && !career.loan) {
    addMessage(social, {
      id:`loan-advice:${career.season}:${career.clubId}`, kind:'loan', author:'Агент', date:match.date,
      body:'Минуты остаются ограниченными. Можем обсудить вариант аренды или дать себе ещё несколько туров в этом клубе.',
      options:[{id:'loan',label:'Попросить подобрать аренду'},{id:'stay',label:'Остаться и бороться за место'}],
    });
  }
  const recentCaptain = social.inbox.find(item => item.kind === 'captain');
  if (match.kind !== 'national' && match.participant && match.status === 'loss' && match.turnoverText
    && (!recentCaptain || addDays(recentCaptain.date, 14) <= match.date)) {
    addMessage(social, {
      id:`captain:${match.id}`, kind:'captain', author:'Капитан', date:match.date,
      body:`На ${match.turnoverMinute}-й минуте мы потеряли владение. Давай разберём, где был свободный партнёр.`,
      options:[{id:'review',label:'Разобрать эпизод с капитаном'},{id:'reset',label:'Переключиться на следующий матч'}],
    });
  }
}

function settleResponses(career,social,match) {
  for (const item of social.inbox.filter(msg=>msg.pending && msg.repliedAfter!==match.id)) {
    if (item.pending==='task' && (!match.participant || match.kind==='national')) continue;
    if (item.pending==='task' && item.clubId!==career.clubId) {
      item.pending=null;
      continue;
    }
    const p = item.pending;
    item.pending=null;
    const change = p==='dinner' ? 0 : p==='study' ? (match.participant ? 1:0) : match.objective ? 3 : -2;
    const trust = updateTrust(career,change);
    const reason = p==='dinner' ? 'Спасибо, что заехал. Надеемся, ужин помог восстановиться перед матчем.' :
      p==='study' ? 'Хорошо, что нашёл время на разбор игры.' : match.objective ? 'Ты сдержал слово и выполнил задание.' : 'Мы договаривались о задании. На этот раз оно не выполнено.';
    addMessage(social,{id:'reply:'+item.id,kind:p==='dinner'?'family':'coach',author:p==='dinner'?'Семья':'Главный тренер',date:match.date,
      body:reason+' Игра с «'+match.opponentName+'» завершилась '+match.ownScore+':'+match.opponentScore+'.'+(trust?' Доверие '+(trust>0?'+':'')+trust+'.':''),options:[]});
  }
}
function settlePromises(social, match, report) {
  for (const promise of social.promises) {
    if (promise.published) continue;
    if (!promise.result && promise.fixtureId === match.id) {
      const stats = report.stats || {};
      const metric = promise.metric === 'defensiveActions' ? (stats.tackles || 0) + (stats.interceptions || 0) : stats[promise.metric] || 0;
      promise.result = { played: match.participant, fulfilled: metric >= 1 && match.participant, match: resultLine(match) };
      promise.remaining = 2;
      continue;
    }
    if (!promise.result || match.kind === 'national') continue;
    promise.remaining -= 1;
    if (promise.remaining > 0) continue;
    const { played,fulfilled } = promise.result;
    const reaction = !played
      ? 'Он так и не вышел на поле. Оценивать обещание по игре невозможно.'
      : fulfilled ? 'Игрок выполнил обещанное. Нужное действие есть в протоколе.' : 'В протоколе такого действия не оказалось.';
    const delta = played && fulfilled ? countInfluence(social, 22) : 0;
    addPost(social, {
      id:'promise-result:' + promise.id, kind:'press', author:'Футбольный двор', role:'Издание', date:match.date,
      body:`Перед матчем с «${promise.opponent}» игрок обещал: «${promise.statement}» ${reaction} Итог той встречи — ${promise.result.match}.`,
      reactions:fulfilled ? 44 : 23, followerDelta:delta,
      reason:fulfilled ? 'Читатели сверили обещание с протоколом.' : '',
      comments:[{author:'Читатель',body:fulfilled ? 'Приятно увидеть, как слова становятся действиями.' : 'Один матч не определяет карьеру.'}],
    });
    promise.published = true;
  }
  social.promises = social.promises.filter(promise => !promise.published).slice(-6);
}

export function recordSocialMatch(career, report, context = {}) {
  const social = initSocial(career);
  if (!report?.fixtureId || !once(social, 'match:' + report.fixtureId)) return null;
  const match = matchContext(career, report, context);
  social.latestMatch = match;
  const firstAppearance = context.firstAppearance ?? (match.participant
    && !(career.reports || []).some(row => row.fixtureId !== report.fixtureId && row.minutes > 0));
  expireSponsors(social, match.date);
  if (match.participant) updateSponsorTasks(social, match.date, 'played', `Матч с «${match.opponentName}» · ${match.minutes} мин.`,career);
  settleResponses(career,social,match);
  matchPost(career, social, match, firstAppearance);
  if (match.participant && match.kind!=='youth') {
    if (career.finance?.activeCar && social.followers>=65) brandOffer(social,'auto',match.date);
    if (career.finance?.inventory?.length && social.followers>=80) brandOffer(social,'gear',match.date);
    if (social.followers>=290) brandOffer(social,'nutrition',match.date);
    if (social.followers>=900) brandOffer(social,'watch',match.date);
  }
  matchMessages(career, social, match);
  settlePromises(social, match, report);

  if (match.contribution || (match.participant && match.rating >= 7.3 && match.objective)) {
    brandOffer(social, 'local', match.date);
  }
  const played = (career.reports || []).filter(row => row.minutes > 0 && row.kind !== 'national');
  const latest = played.slice(-15);
  if (latest.length >= 15 && social.followers >= 550
    && latest.reduce((sum,row) => sum + row.rating, 0) / latest.length >= 7.1) {
    brandOffer(social, 'season', match.date);
  }
  return match;
}

export function recordSocialEvent(career, event) {
  const social = initSocial(career);
  if (!event?.id || !once(social, 'event:' + event.id)) return null;
  const date = isoDay(event.date) || careerDate(career);
  if (event.type === 'training') {
    if (!['rest','coach-talk'].includes(event.trainingId)) {
      updateSponsorTasks(social, date, 'training', event.text || 'Подготовка к туру',career);
      social.lastTraining = {date,id:event.id,text:event.text || 'Подготовка к туру'};
    }
    return null;
  }
  if (event.type === 'loan-request') {
    const pledge = social.rolePledge;
    if (pledge?.clubId === career.clubId && isoDay(pledge.date) && addDays(pledge.date,21) >= date) {
      return addMessage(social,{
        id:'loan-press:'+event.id,author:'Футбольный двор',kind:'press',date,
        body:'Ты писал, что будешь бороться за старт в этом клубе, а теперь попросил аренду. Что изменилось?',
        options:[{id:'minutes',label:'Нужны регулярные минуты'},{id:'pass',label:'Оставить без комментария'}],
      });
    }
    return null;
  }
  const teamName = nameOf(event.team, '');
  const newClub = nameOf(event.club, '');
  const previous = nameOf(event.previousClub, '');
  const playerName = career.player.name;
  let post;
  switch (event.type) {
    case 'academy':
      post = {author:newClub || 'Академия',kind:'club',role:'Молодёжная команда',
        body:'Добро пожаловать в молодёжную команду, '+playerName+'! Впереди борьба за место во взрослом составе.',reactions:7};
      break;
    case 'signing':
      post = { author:newClub || 'Клуб', kind:'club', role:'Клуб',
        body:`Первый профессиональный контракт подписан. Добро пожаловать, ${playerName}!`, reactions:19 };
      break;
    case 'transfer':
    case 'loan':
      social.lastTransfer={id:event.id,date,club:newClub,previous};
      post = { author:newClub || 'Футбольный двор', kind:'club', role:'Клуб',
        body:`${playerName} ${event.type === 'loan' ? 'присоединился на правах аренды' : 'перешёл в новую команду'}${previous ? ' из клуба «' + previous + '»' : ''}.${event.text ? ' ' + event.text : ''}`,
        reactions:48, followerDelta:countInfluence(social, event.type === 'loan' ? 26 : 38),
        reason:'Часть болельщиков новой команды подписалась после объявления.' };
      break;
    case 'callup':
      addMessage(social,{id:'national:'+event.id,date,author:teamName || 'Сборная',kind:'national',body:'Ты в заявке. Для уточнения даты открой календарь.',options:[]});
      post = { author:teamName || 'Сборная', kind:'club', role:'Сборная',
        body:event.text || `${playerName} получил вызов${teamName ? ' · ' + teamName : ''}.`,
        reactions:79, followerDelta:countInfluence(social, 65), reason:'Объявление сборной вышло за пределы клубной аудитории.' };
      break;
    case 'trophy':
      post = { author:newClub || teamName || 'Клуб', kind:'club', role:teamName ? 'Сборная' : 'Клуб',
        body:event.text || `${event.title || 'Команда выиграла трофей'}. ${playerName} завершил сезон.`,
        reactions:120, followerDelta:countInfluence(social, 92), reason:'Публикация о трофее привлекла новых болельщиков.' };
      break;
    default:
      return null;
  }
  return addPost(social, { id:'event:' + event.id,date,...post });
}

function preMatch(career, context = {}) {
  const fixture = context.fixture || (context.id ? context : nextLeagueFixture(career));
  const pending = fixture && !fixture.result && !career.activeMatch && !career.pendingReportId;
  if (!pending) return null;
  const { home, away } = context;
  const own = context.ownClub || (fixture.homeId === career.clubId ? home : away);
  const opponent = context.opponent || (fixture.homeId === career.clubId ? away : home);
  if (!opponent) return null;
  return { id: fixture.id, opponent:nameOf(opponent), derby: context.derby || ((fixture.kind || 'league') !== 'national' && sameRivalry(own, opponent)) };
}

function choice(id, label, description, tones, key) {
  return { id, label, description, tones:tones.map(tone => ({ id:tone,label:TONE[tone] })), key };
}

export function getComposer(career, context) {
  const social = initSocial(career);
  const latest = social.latestMatch;
  const upcoming = preMatch(career, context);
  const choices = [
    choice('signing','Начало карьеры','Первый пост о контракте и целях.',['grateful','ambitious'],'signing'),
  ];
  if (latest) {
    const tones = latest.status === 'loss' ? ['support','calm'] : latest.status === 'win' ? ['celebrate','calm'] : ['calm','support'];
    if (latest.participant && latest.positionMistakeText && !latest.turnoverText) tones.push('reflect');
    if (latest.participant && latest.turnoverText) tones.push('reflect','reply');
    choices.unshift(choice('match', 'После матча', resultLine(latest), tones, 'after:' + latest.id));
  }
  if (upcoming) {
    choices.unshift(choice('upcoming', upcoming.derby ? 'Перед дерби' : 'Перед матчем',
      'Следующая игра против «' + upcoming.opponent + '».',
      upcoming.derby ? ['focused','ambitious','bold'] : ['focused','ambitious'], 'before:' + upcoming.id));
  }
  const car = career.finance?.lastPurchase;
  const model = car && CARS.find(item=>item.id===car.id);
  if (model) choices.push(choice('car','Новый автомобиль',model.title+' · активная публикация о недавней покупке.',['modest','show'],'car:'+car.id+':'+car.date));
  if (social.lastTraining) choices.push(choice('training','С тренировочной базы',social.lastTraining.text,['modest','ambitious'],'training:'+social.lastTraining.id));
  if (social.lastTransfer) choices.push(choice('move','Новый клуб','Первые слова после перехода в «'+social.lastTransfer.club+'».',['grateful','ambitious'],'move:'+social.lastTransfer.id));
  const interview = social.inbox.find(message => message.kind === 'press' && message.choiceId === 'talk');
  if (interview && interview.subject?.participant) {
    choices.unshift(choice('interview','Интервью', 'Ответ «Футбольному двору» о сыгранном эпизоде.',
      interview.subject.turnoverText ? ['calm','reflect','reply'] : ['calm','support','celebrate'], 'interview:' + interview.id));
  }
  return choices.filter(item => !social.publishedKeys.includes(item.key));
}

function promiseForPosition(position) {
  if (position === 'rw') return { metric:'chances', statement:'Постараюсь создать хотя бы один момент на фланге.' };
  if (position === 'st') return { metric:'shots', statement:'Постараюсь найти пространство и пробить по воротам.' };
  if (position === 'cb') return { metric:'defensiveActions', statement:'Постараюсь остановить атаку отбором или перехватом.' };
  return { metric:'passes', statement:'Постараюсь продвинуть атаку точной передачей.' };
}

function updateTrust(career, delta) {
  if (!Number.isFinite(career.coachTrust) || !delta) return 0;
  const before = career.coachTrust;
  career.coachTrust = Math.max(0, Math.min(100, before + delta));
  return career.coachTrust - before;
}

function writingFor(career, item, toneId, context) {
  const social=career.social;
  const match = item.id==='interview' ? social.inbox.find(msg => msg.id===item.key.slice(10))?.subject : social.latestMatch;
  if (item.id==='car') {
    const model = CARS.find(row=> row.id===career.finance.lastPurchase.id);
    const show = toneId==='show';
    const recentLoss=match?.status==='loss' && addDays(match.date,7)>=careerDate(career);
    const backlash=show&&recentLoss;
    return {body:(show?'Пусть все видят мою новую машину. ':'Первая поездка на базу за рулём ')+model.title+(show?'!':'. Спасибо семье за поддержку!'),
      car:model.id, gain:backlash ? -12 : (show?9:5)+Math.round(Math.sqrt(model.price/250)), trust:backlash ? -2:0,
      reactions:show?44:23,comments:[{author:'Домашний сектор',body:backlash?'После проигрыша «'+match.opponentName+'» хочется увидеть работу на поле.':'Будь аккуратнее на дорогах!'}],
      reason:backlash?'Хвастовство после поражения разозлило болельщиков и тренера.':'Фото новой машины заметили читатели.'};
  }
  if (item.id==='training') return {body:'Сегодня на базе — '+social.lastTraining.text.toLowerCase()+'. '+(toneId==='modest'?'Шаг за шагом.':'Буду готов к следующему туру!'),
    gain:toneId==='modest'?2:4,reactions:15,reason:'Болельщики следят за подготовкой к туру.',training:true};
  if (item.id==='move') return {body:'Мой новый клуб — «'+social.lastTransfer.club+'». '+(toneId==='grateful'?'Спасибо всем, кто был рядом в «'+social.lastTransfer.previous+'».':'Готов бороться за место в старте!'),
    gain:toneId==='grateful'?10:14,reactions:34,reason:'Тебя читают болельщики новой команды.'};
  if (item.id === 'signing') {
    return toneId === 'grateful'
      ? {body:'Первый контракт. Спасибо всем, кто был рядом. Теперь моя работа начинается на тренировочной базе.',
        gain:8, reactions:17, comments:[{author:'Болельщик',body:'Удачи в новом сезоне.'}],reason:'Первые читатели пришли на знакомство с игроком.'}
      : {body:'Хочу заслужить регулярные минуты и помочь команде. Начинаю с первого тура.',
        gain:11,reactions:20,comments:[{author:'Болельщик',body:'Ждём дебюта.'}],reason:'Цель на сезон оказалась интересна клубной аудитории.'};
  }
  if (item.id === 'upcoming') {
    const upcoming = preMatch(career, context);
    if (toneId === 'ambitious') {
      career.social.rolePledge = {clubId:career.clubId,date:careerDate(career)};
      return {body:`Впереди «${upcoming.opponent}». Буду бороться за место в старте здесь, в моём клубе.`,
        gain:8,reactions:22,comments:[{author:'Домашний сектор',body:'Докажи это на поле.'}],
        reason:'Клубные болельщики заметили твою цель.'};
    }
    if (toneId === 'bold') {
      const plan = promiseForPosition(career.player.position);
      career.social.promises.push({
        id:upcoming.id, fixtureId:upcoming.id, opponent:upcoming.opponent,
        metric:plan.metric, statement:plan.statement,
      });
      return {body:`Впереди дерби с «${upcoming.opponent}». ${plan.statement}`,gain:13,reactions:31,
        comments:[{author:'Футбольный двор',body:'Проверим, как обещание отразится в протоколе.'}],
        reason:'Дерби привлекло местную прессу.'};
    }
    return {body:`Готовлюсь к игре против «${upcoming.opponent}». Хочу быть полезным, если тренер даст минуты.`,
      gain:upcoming.derby ? 9 : 2,reactions:upcoming.derby ? 20 : 6,
      comments:upcoming.derby ? [{author:'Болельщик',body:'Поддержим на стадионе.'}] : [],reason:'Клубные болельщики увидели запись о предстоящей игре.'};
  }
  const headline = resultLine(match) + '. ';
  const interest = 3 + (match.derby ? 10 : 0) + (item.id === 'interview' ? 8 : 0);
  const event = match.contribution;
  if (toneId === 'reflect') {
    const text = match.turnoverText
      ? `На ${match.turnoverMinute}-й минуте я потерял мяч. Хочу пересмотреть эпизод и раньше увидеть свободного партнёра.`
      : `Вернусь к эпизоду на ${match.positionMistakeMinute}-й минуте. ${match.positionMistakeText} Хочу лучше выбрать позицию в такой ситуации.`;
    return {body:headline+text,
      gain:interest + (match.status === 'loss' ? 9 : 5), reactions:20 + interest, trust:match.status === 'loss' ? 1 : 0,
      comments:[{author:'Корреспондент «Футбольного двора»',body:'Даже после тяжёлого матча можно назвать конкретный эпизод. Это полезно.'}],
      reason:'Разбор собственной потери вызвал предметный разговор о матче.'};
  }
  if (toneId === 'reply') {
    const argued = match.status === 'loss';
    return {body:`${headline}Читаю критику за эпизод на ${match.turnoverMinute}-й минуте. В тот момент рассчитывал на продолжение атаки. Обсудим это внутри команды.`,
      gain:interest + (argued ? 16 : 6),reactions:25+interest,trust:argued ? -1 : 0,
      comments:[{author:'Капитан',body:argued ? 'После поражения лучше сначала разобрать эпизод в раздевалке.' : 'На тренировке найдём другой вариант.'},
        {author:'Болельщик',body:'Хочется увидеть весь эпизод.'}],
      reason:argued ? 'Спор привлёк читателей. Капитан отметил, что обсуждение началось публично.' : 'Ответ привлёк обсуждение одного эпизода.'};
  }
  if (toneId === 'support') {
    return {body:`${headline}${match.participant ? 'Мы играли вместе и отвечаем за результат вместе.' : 'Сегодня переживал за партнёров со скамейки.'} Продолжим работать всей командой.`,
      gain:interest+(match.status === 'loss' ? 11 : 4),reactions:13+interest,
      comments:[{author:'Капитан',body:match.status === 'loss' ? 'Ценю, что после поражения поддержал команду.' : 'Спасибо. Работаем дальше.'}],
      reason:'Капитан отозвался о поддержке команды.'};
  }
  const contribution = event?.assistId === PLAYER_ID
    ? `На ${event.minute}-й минуте удалось вывести ${event.scorerName} на удар.`
    : event?.scorerId === PLAYER_ID ? `Запомню свой гол на ${event.minute}-й минуте.`
    : match.createdText ? `Запомню момент на ${match.createdMinute}-й минуте. ${match.createdText}`
    : match.defensiveText ? `Мой момент на ${match.defensiveMinute}-й минуте. ${match.defensiveText}`
    : match.runText ? `Запомню рывок на ${match.runMinute}-й минуте. ${match.runText}`
    : match.participant ? `Провёл на поле ${match.minutes} мин. и продолжаю работать над своей ролью.` : 'Сегодня я остался в запасе.';
  const episode = event?.minute ?? match.createdMinute ?? match.defensiveMinute ?? match.runMinute;
  const extension = toneId === 'celebrate' ? ' Спасибо за поддержку на трибунах!' : '';
  return {body:headline+contribution+extension,gain:interest+(event ? 18 : (match.participant ? 5 : 1)),
    reactions:8+interest+(event ? 29 : 0),comments:[{author:event?.assistId === PLAYER_ID ? event.scorerName : 'Болельщик',
      body:event?.assistId === PLAYER_ID ? 'Хорошо, что нашёл меня в том эпизоде.'
        : episode != null ? `Помню эпизод на ${episode}-й. Ждём тебя в следующей игре.` : 'Увидимся в следующем туре.'}],
    reason:episode != null ? 'Подписчики увидели конкретный момент из матча.' : 'Запись прочитали клубные болельщики.'};
}

export function publishPost(career, occasionId, toneId, context) {
  const social = initSocial(career);
  const choice = getComposer(career, context).find(item => item.id === occasionId && item.tones.some(tone => tone.id === toneId));
  if (!choice) return { ok:false,message:'Этот повод больше недоступен.' };
  const draft = writingFor(career, choice, toneId, context);
  const delta = countInfluence(social, draft.gain);
  const trust = social.latestMatch?.kind === 'national' ? 0 : updateTrust(career, draft.trust);
  const post = addPost(social, {
    id:'player:' + choice.key,kind:'player',author:career.player.name,role:'Моя запись',date:careerDate(career),
    body:draft.body,reactions:draft.reactions,comments:draft.comments||[],car:draft.car,training:draft.training,followerDelta:delta,trustDelta:trust,reason:draft.reason,
  });
  social.publishedKeys.push(choice.key);
  return { ok:true,post,message:'Запись опубликована. ' + draft.reason };
}

export function getSocial(career) {
  const social = initSocial(career);
  expireSponsors(social, careerDate(career));
  return social;
}

export function unreadByApp(career) {
  const social = initSocial(career);
  const unread = (key,list) => social.notifications ? list.filter(item=>item.sequence>social.read[key]).length : 0;
  return {feed:unread('feed',social.posts), inbox:unread('inbox',social.inbox), sponsors:unread('sponsors',social.sponsors)};
}
export function getSocialUnread(career) {
  return Object.values(unreadByApp(career)).reduce((sum,value)=>sum+value,0);
}

export function markSocialRead(career,tab) {
  const social=initSocial(career);
  const pages = tab ? [tab] : ['feed','inbox','sponsors'];
  let changed=false;
  for (const page of pages) if (Object.hasOwn(social.read,page)&&social.read[page]!==social.sequence) {
    social.read[page]=social.sequence;
    changed=true;
  }
  social.lastRead=Math.min(...Object.values(social.read));
  return changed;
}

export function toggleFollowing(career,index) {
  const state=initSocial(career);
  const name=state.posts[index]?.author;
  if (!name || name===career.player.name) return false;
  if (state.following.includes(name)) state.following=state.following.filter(person=>person!==name);
  else state.following=[...state.following,name].slice(-50);
  return true;
}

export function repost(career,index) {
  const state=initSocial(career);
  const original=state.posts[index];
  if (!original || original.shared || original.author===career.player.name) return false;
  const post=addPost(state,{id:'share:'+original.id,date:careerDate(career),kind:'player',author:career.player.name,
    body:'Поделился записью · '+original.author+' — '+original.body,reactions:Math.round(original.reactions*.12),
    reason:'Запись появилась в твоём профиле.'});
  original.shared=Boolean(post);
  return Boolean(post);
}

export function toggleSocialNotifications(career) {
  const social = initSocial(career);
  social.notifications = !social.notifications;
  return social.notifications;
}

export function reactToPost(career, postId) {
  const post = initSocial(career).posts.find(item => item.id === postId);
  if (!post) return false;
  post.liked = !post.liked;
  post.reactions = Math.max(0, (Number(post.reactions) || 0) + (post.liked ? 1 : -1));
  return true;
}

export function getPostReplyOptions(post) {
  if (!post || ['player','sponsor'].includes(post.kind) || post.comments?.some(comment => comment.player)) return [];
  return [
    { id:'thanks', label:'Поблагодарить' },
    { id:'behind', label:'Коротко ответить' },
  ];
}

export function commentOnPost(career, postId, choiceId) {
  const post = initSocial(career).posts.find(entry => entry.id === postId);
  if (!getPostReplyOptions(post).some(option => option.id === choiceId)) {
    return { ok:false,message:'Этот ответ уже недоступен.' };
  }
  const body = choiceId === 'thanks' ? 'Спасибо, что следите за командой.'
    : post.illustration?.kind === 'assist' ? 'Партнёр хорошо открылся, и передача прошла.'
    : post.illustration?.kind === 'goal' ? 'В этом эпизоде получилось пробить без лишнего касания.'
    : 'Впереди ещё много работы с командой.';
  if (!Array.isArray(post.comments)) post.comments = [];
  post.comments.push({ author:career.player.name, player:true, body });
  return { ok:true,message:'Комментарий добавлен.' };
}

export function replyToMessage(career, id, choiceId) {
  const message = initSocial(career).inbox.find(item => item.id === id);
  if (!message || message.resolved || !message.options.some(option => option.id === choiceId)) {
    return { ok:false,message:'Переписка уже завершена.' };
  }
  const outcomes = {
    plan:['Требования тренера и конкуренция видны в плане на матч.','coach-plan'],
    market:['Сравни роль и условия в предложениях.','view-offers'],
    talk:['Интервью открыто среди поводов для своей публикации.','compose-interview'],
    pass:['Журналист отметил отказ от интервью.'],
    minutes:['Журналист записал ответ: аренда нужна, чтобы регулярно играть и расти.'],
    loan:['Агент проверит возможность аренды и доступные окна.','request-loan'],
    stay:['Агент принял твоё решение остаться.'],
    review:['Разбор эпизода помог показать тренерскому штабу, что ты готов учиться.'],
    dinner:['Семейный ужин вошёл в планы. Усталость снизилась на 4.'],
    study:['Вечером разберёшь эпизоды на базе. Усталость +2.'],
    task:['Тренер ждёт выполнения задания при ближайшем выходе.'],
    reset:['Ответ принят. Следующая игра даст возможность вернуться к работе.'],
  };
  if (['task','dinner','study'].includes(choiceId)) {
    if (career.activeMatch) return {ok:false,message:'Вернись к переписке после матча.'};
    message.pending=choiceId;
    message.repliedAfter=career.social.latestMatch?.id;
    message.clubId=career.clubId;
    if (choiceId!=='task') career.fatigue=Math.max(0,Math.min(100,career.fatigue+(choiceId==='dinner'?-4:2)));
  }
  const response = Object.hasOwn(outcomes, choiceId) ? outcomes[choiceId] : null;
  if (!response) return { ok:false,message:'Такой ответ недоступен.' };
  const trust = choiceId === 'review' && message.kind === 'captain' ? updateTrust(career, 1) : 0;
  const [outcome,action] = response;
  message.resolved = true;
  message.choiceId = choiceId;
  message.outcome = outcome;
  return { ok:true,message:outcome,action,trust };
}

export function decideSponsor(career, sponsorId, accept) {
  const social = getSocial(career);
  const sponsor = social.sponsors.find(entry => entry.id === sponsorId);
  if (!sponsor || sponsor.status !== 'offered') return { ok:false,message:'Это предложение больше недоступно.' };
  if (accept && social.sponsors.some(item => item.status==='active')) return {ok:false,message:'Сначала заверши действующий эксклюзивный контракт.'};
  sponsor.status = accept ? 'active' : 'declined';
  sponsor.acceptedAt = accept ? careerDate(career) : null;
  return { ok:true,message:accept ? 'Задача открыта. Оплата поступит после публикации.' : 'Предложение отклонено.' };
}

export function publishSponsorPost(career, sponsorId) {
  const social = getSocial(career);
  const sponsor = social.sponsors.find(entry => entry.id === sponsorId);
  if (!sponsor || sponsor.status !== 'active') return { ok:false,message:'У этой кампании нет открытой задачи.' };
  if (!sponsor.ready) return { ok:false,message:'Сначала выполни подготовку или выйди на поле по условиям кампании.' };
  const date = careerDate(career);
  if (sponsor.id==='auto' && !career.finance?.garage?.some(row=>row.id===sponsor.car)) return {ok:false,message:'Для публикации нужна машина из контракта.'};
  if (sponsor.id==='gear' && career.finance?.equippedBoots!==sponsor.boots) return {ok:false,message:'Снова надень бутсы, в которых сыграл.'};
  const payment = creditFinance(career, {
    id:'social:sponsor:' + sponsor.id,type:'sponsor',amount:sponsor.amount,date,
    description:'Спонсорская публикация · ' + sponsor.brand,source:sponsor.id,
  });
  if (!payment) return { ok:false,message:'Платёж за эту кампанию уже проведён.' };
  const post = addPost(social, {
    id:'sponsor:' + sponsor.id,kind:'sponsor',author:career.player.name,role:'Реклама',date,
    car:sponsor.car,body:`Реклама · «${sponsor.brand}». Закрыл ещё один этап подготовки. ${sponsor.evidence || 'Продолжаю работу по плану.'}`,
    reactions:15 + Math.floor(social.followers * 0.08),comments:[{author:'Болельщик',body:'Удачи в следующем матче.'}],
    reason:'Партнёр проверил выполненное задание и перечислил оплату.',
  });
  sponsor.status = 'complete';
  sponsor.completedAt = date;
  return { ok:true,post,payment,message:'Рекламная запись опубликована. Платёж внесён в журнал операций.' };
}

export const ensureSocial = initSocial;
