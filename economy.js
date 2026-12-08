const DAY = 86400000;
const CURRENCY = 'кр.';
const OPENING_GOAL = 'home';
const BONUS_NAMES = {
  debut: 'Дебют',
  goal: 'Гол',
  assist: 'Голевая передача',
  performance: 'Выполнение задания тренера',
};
const HOUSING = [
  { id: 'temporary', title: 'Временная квартира', description: 'Гибкий срок. Бытовая усталость после матча уменьшается на 1.', price: 85, weekly: 35, recovery: 1 },
  { id: 'lease', title: 'Долгосрочная аренда', description: 'Устойчивый режим. Бытовая усталость после матча уменьшается на 3.', price: 330, weekly: 60, recovery: 3 },
  { id: 'near-base', title: 'Жильё рядом с базой', description: 'Меньше времени в дороге. Бытовая усталость после матча уменьшается на 5.', price: 670, weekly: 95, recovery: 5 },
  { id: 'own-home', title: 'Собственное жильё', description: 'Свой дом без недельной аренды. Усталость после матча уменьшается на 5.', price: 14_500, weekly: 0, recovery: 5, permanent: true },
];
const LESSONS = [
  { id: 'cross', title: 'Подачи со специалистом', description: 'Доведи навес до партнёра в тренировке. Улучшает навес и точность передач.', skill: 'passing', stage: 'cross', price: 170 },
  { id: 'weak-foot', title: 'Слабая нога со специалистом', description: 'Выполни точную передачу в тренировке. Улучшает слабую ногу.', skill: 'weakFoot', stage: 'pass', price: 150 },
  { id: 'distribution', title: 'Разрезающие передачи', description: 'Найди партнёра передачей на ход. Улучшает пас под давлением.', skill: 'passing', stage: 'through', price: 155 },
  { id: 'finishing', title: 'Завершение атак', description: 'Забей ударом в дальний угол. Улучшает точность удара.', skill: 'shooting', stage: 'shot', price: 185 },
];
const BOOTS = [
  { id: 'white', title: 'Белые бутсы', description: 'Белый верх и тёмная подошва. Видны на поле.', price: 95 },
  { id: 'lime', title: 'Лаймовые бутсы', description: 'Яркий лаймовый верх. Видны на поле.', price: 125 },
  { id: 'red', title: 'Красные бутсы', description: 'Красный верх и светлая подошва. Видны на поле.', price: 125 },
];
const AGENTS = [
  { id: 'scout', title: 'Подбор клуба', description: 'Агент разберёт требования клубов к твоей позиции и поможет договориться об условиях ближайшего окна.', price: 160 },
];
const GOALS = [
  { id: 'home', title: 'Собственное жильё', description: 'Копить на дом в городе клуба.', target: 14_500 },
  { id: 'reserve', title: 'Финансовая подушка', description: 'Сохранить резерв на переезд или спад игрового времени.', target: 4_000 },
];

const CATALOG = { housing: HOUSING, lesson: LESSONS, boots: BOOTS, agent: AGENTS, goal: GOALS };
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const integer = (value, fallback = 0) => Number.isFinite(value) ? Math.round(value) : fallback;
const hasOwn = (object, key) => Object.hasOwn(object, key);
const utc = day => Date.parse(day + 'T00:00:00Z');
const iso = timestamp => new Date(timestamp).toISOString().slice(0, 10);
const validDate = day => typeof day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(day)
  && Number.isFinite(utc(day)) && iso(utc(day)) === day;

function dateFor(career, date) {
  if (validDate(date)) return date;
  if (validDate(career.currentDate)) return career.currentDate;
  return String(integer(career.season, 2026)).padStart(4, '0') + '-08-01';
}

export function financeWeek(date) {
  if (!validDate(date)) return null;
  const time = utc(date);
  return iso(time - ((new Date(time).getUTCDay() + 6) % 7) * DAY);
}

function roleFactor(role) {
  if (typeof role !== 'string') return 1;
  if (/основ/iu.test(role) && !/борьба/iu.test(role)) return 1.22;
  if (/резерв|запас/iu.test(role)) return .82;
  return 1;
}

export function calculateWage({ strength = 65, age = 18, role = '', status = 50 } = {}) {
  const ageFactor = clamp(.89 + (integer(age, 18) - 18) * .017, .85, 1.13);
  const careerStatus = clamp(1 + (integer(status, 50) - 50) * .004, .82, 1.2);
  return Math.max(240, Math.round(((integer(strength, 65) - 48) * 47 + 230) * roleFactor(role) * ageFactor * careerStatus / 5) * 5);
}

export function contractBonuses(wage, multiplier = 1) {
  const base = Math.max(0, integer(wage));
  const rate = clamp(Number(multiplier) || 1, .5, 2);
  return {
    debut: Math.max(0, Math.round(base * .22 * rate)),
    goal: Math.max(0, Math.round(base * .16 * rate)),
    assist: Math.max(0, Math.round(base * .14 * rate)),
    performance: Math.max(0, Math.round(base * .08 * rate)),
  };
}

function sanitizeBonuses(bonuses, wage) {
  const fallback = contractBonuses(wage);
  return Object.fromEntries(Object.keys(BONUS_NAMES).map(key => [
    key, clamp(integer(bonuses?.[key], fallback[key]), 0, 10000000),
  ]));
}

export function ensureContractTerms(contract, strength, player = {}) {
  if (!contract) return null;
  const wage = clamp(integer(contract.wage, calculateWage({ strength, age: player.age, role: contract.role, status: player.status })), 0, 10000000);
  return { ...contract, wage, bonuses: sanitizeBonuses(contract.bonuses, wage) };
}

export function buildContractTerms({ clubId, strength, season, seasons = 2, role = 'Игрок ротации', age, status, wage, bonuses, signedDate } = {}) {
  const length = clamp(integer(seasons, 2), 1, 5);
  return ensureContractTerms({
    clubId, signedSeason: season, endSeason: season + length - 1, seasons: length, role,
    wage: Number.isFinite(wage) ? wage : calculateWage({ strength, age, role, status }),
    ...(validDate(signedDate) ? { signedDate } : {}), bonuses,
  }, strength, { age, status });
}

export function getContractTerms(career) {
  const contract = ensureContractTerms(career.contract, undefined, career.player);
  if (!career.loan) return contract;
  return ensureContractTerms({
    ...contract, ...career.loan, clubId: career.clubId,
    bonuses: career.loan.bonuses,
  }, undefined, career.player);
}

function financeRow({ id, type, amount, date, description, source }) {
  if (typeof id !== 'string' || !id || id.length > 200 || typeof type !== 'string'
      || !Number.isSafeInteger(amount) || !amount || Math.abs(amount) > 1000000000
      || !validDate(date) || typeof description !== 'string' || !description) return null;
  return {
    id, type: type.slice(0, 40), amount, date,
    description: description.slice(0, 300),
    ...(typeof source === 'string' ? { source: source.slice(0, 120) } : {}),
  };
}

function newFinance(career) {
  const legacy = clamp(integer(career.earnings), 0, 1000000000);
  const previousReport = career.reports?.at(-1);
  const previousFixture = previousReport && (career.schedule || []).flat()
    .find(fixture => fixture.id === previousReport.fixtureId);
  const previousDate = previousReport?.date || previousFixture?.date || career.currentDate;
  const legacyWeek = legacy > 0 && previousReport ? financeWeek(previousDate) : null;
  const ledger = legacy ? [{
    id: 'legacy-opening', type: 'opening', amount: legacy,
    date: dateFor(career,previousDate), description: 'Заработок, перенесённый из предыдущей версии',
  }] : [];
  return {
    version: 1, balance: legacy, lifetimeIncome: legacy,
    ledger, lastPayrollWeek: legacyWeek, legacyWeek, housing: null, homes: [],
    inventory: [], equippedBoots: null, lesson: null, agency: null,
    goal: OPENING_GOAL, negotiations: [],
  };
}

export function ensureEconomy(career) {
  if (!career.finance || career.finance.version !== 1) career.finance = newFinance(career);
  return career.finance;
}

function sanitizeEntryList(list) {
  const rows = [];
  const seen = new Set();
  for (const candidate of Array.isArray(list) ? list : []) {
    const row = candidate && financeRow(candidate);
    if (!row || seen.has(row.id)) continue;
    rows.push(row);
    seen.add(row.id);
  }
  return rows;
}

// Rebuild derived balances from saved transactions to keep imported saves consistent.
export function hydrateEconomy(career) {
  const state = ensureEconomy(career);
  state.ledger = sanitizeEntryList(state.ledger);
  state.balance = state.ledger.reduce((sum, item) => sum + item.amount, 0);
  state.lifetimeIncome = state.ledger.reduce((sum, item) => sum + Math.max(0, item.amount), 0);
  const payWeeks = state.ledger.filter(item => item.type === 'salary').map(item => financeWeek(item.date));
  if (state.ledger.some(item => item.id === 'legacy-opening') && validDate(state.legacyWeek)) {
    payWeeks.push(financeWeek(state.legacyWeek));
  }
  state.lastPayrollWeek = payWeeks.sort().at(-1) || null;
  state.inventory = [...new Set((Array.isArray(state.inventory) ? state.inventory : []).filter(id => BOOTS.some(item => item.id === id)))];
  state.equippedBoots = state.inventory.includes(state.equippedBoots) ? state.equippedBoots : null;
  state.homes = [...new Set((Array.isArray(state.homes) ? state.homes : []).filter(city => typeof city === 'string' && city.length <= 100))];
  state.goal = GOALS.some(goal => goal.id === state.goal) ? state.goal : OPENING_GOAL;
  state.negotiations = (Array.isArray(state.negotiations) ? state.negotiations : []).filter(item =>
    item && typeof item.offerId === 'string' && validDate(item.date) && ['accepted','counter','withdrawn'].includes(item.status));
  if (state.housing && (!HOUSING.some(row => row.id === state.housing.id)
      || typeof state.housing.city !== 'string' || !validDate(state.housing.date))) state.housing = null;
  if (state.lesson && (!LESSONS.some(row => row.id === state.lesson.id)
      || typeof state.lesson.attempts !== 'number' || typeof state.lesson.paid !== 'number')) state.lesson = null;
  if (state.agency && (!validDate(state.agency.start) || !validDate(state.agency.expires))) state.agency = null;
  career.earnings = state.lifetimeIncome;
  if (career.player) career.player.bootStyle = state.equippedBoots;
  return state;
}

function addTransaction(career, entry, direction) {
  const state = ensureEconomy(career);
  const row = financeRow(entry);
  if (!row || Math.sign(row.amount) !== direction || state.ledger.some(item => item.id === row.id)
      || (direction < 0 && state.balance + row.amount < 0)) return null;
  state.ledger.push(row);
  state.balance += row.amount;
  if (row.amount > 0) state.lifetimeIncome += row.amount;
  career.earnings = state.lifetimeIncome;
  return row;
}

export function creditFinance(career, entry) {
  return addTransaction(career, entry, 1);
}

export function debitFinance(career, entry) {
  return addTransaction(career, entry, -1);
}

function cityFor(career, club) {
  return club?.city || club?.name || career.clubId;
}

function currentHousing(career, club, date) {
  const state = ensureEconomy(career);
  const city = cityFor(career, club);
  if (state.housing?.city === city && state.housing.date <= date) {
    return HOUSING.find(item => item.id === state.housing.id) || null;
  }
  return state.homes.includes(city) ? HOUSING.find(item => item.id === 'own-home') : null;
}

function postExpense(career, entry, operations) {
  const row = debitFinance(career, entry);
  if (row) operations.push(row);
  return row;
}

export function settleFinanceTo(career, date, { club } = {}) {
  const state = ensureEconomy(career);
  const currentDate = dateFor(career, date);
  const targetWeek = financeWeek(currentDate);
  const terms = getContractTerms(career);
  const operations = [];
  if (state.lastPayrollWeek && state.lastPayrollWeek >= targetWeek) return operations;
  const first = state.lastPayrollWeek ? utc(state.lastPayrollWeek) + 7 * DAY : utc(targetWeek);
  for (let weekTime = first; weekTime <= utc(targetWeek); weekTime += 7 * DAY) {
    const week = iso(weekTime);
    const paymentDate = week === targetWeek ? currentDate : week;
    if (terms?.wage) {
      const wage = creditFinance(career, {
        id: 'salary:' + week, type: 'salary', amount: terms.wage, date: paymentDate,
        description: !career.loan ? 'Недельный оклад' : 'Недельный оклад в аренде',
        source: club?.name || career.clubId,
      });
      if (wage) operations.push(wage);
    }
    const housing = currentHousing(career, club, week);
    if (housing?.weekly && financeWeek(state.housing.date) < week) {
      const paid = postExpense(career, {
        id: 'housing:' + week, type: 'housing', amount: -housing.weekly, date: paymentDate,
        description: 'Недельный платёж · ' + housing.title, source: cityFor(career, club),
      }, operations);
      if (!paid) state.housing = null;
    }
  }
  state.lastPayrollWeek = targetWeek;
  return operations;
}

export function settleFinance(career, report, fixture, { club, competition } = {}) {
  const date = dateFor(career, report.date || fixture.date);
  const operations = settleFinanceTo(career,date,{club});
  const terms = getContractTerms(career);
  const kind = fixture.kind || report.kind || competition?.kind || 'league';
  const clubAppearance = !['u21','senior','national','national-u21','national-senior'].includes(kind);
  if (terms && report.minutes > 0 && clubAppearance) {
    const matchId = report.fixtureId || fixture.id;
    const previouslyPlayed = career.reports?.some(item => item.fixtureId !== matchId
      && item.clubId === report.clubId && item.minutes > 0
      && !['u21','senior','national','national-u21','national-senior'].includes(item.kind || item.competitionKind));
    const namedGoals = [
      ['debut', previouslyPlayed ? 0 : 1, 'Дебют за клуб'],
      ['goal', integer(report.goals), 'Бонус за гол'],
      ['assist', integer(report.assists), 'Бонус за голевую передачу'],
      ['performance', Number(Boolean(report.objective?.completed)), 'Выполнение задания тренера'],
    ];
    for (const [type, count, description] of namedGoals) {
      const row = creditFinance(career, {
        id: 'bonus:' + matchId + ':' + type, type: 'bonus', amount: terms.bonuses[type] * count, date,
        description: count > 1 ? description + ' × ' + count : description,
        source: report.competitionName || competition?.name || club?.name,
      });
      if (row) operations.push(row);
    }
  }
  const wage = operations.reduce((sum, item) => sum + (item.type === 'salary' ? item.amount : 0), 0);
  const bonus = operations.reduce((sum, item) => sum + (item.type === 'bonus' ? item.amount : 0), 0);
  return { wage, bonus, total: wage + bonus, operations };
}

function activeAgency(career, date = dateFor(career)) {
  return (ensureEconomy(career).agency?.expires || '') >= date;
}

export function getLifeOptions(career, club) {
  const state = ensureEconomy(career);
  const date = dateFor(career);
  const housing = currentHousing(career, club, date);
  return {
    housing: HOUSING.map(item => ({
      ...item, active: item.id === housing?.id,
      owned: item.permanent && state.homes.includes(cityFor(career, club)),
    })),
    lesson: LESSONS.map(item => ({ ...item, active: state.lesson?.id === item.id })),
    boots: BOOTS.map(item => ({ ...item, owned: state.inventory.includes(item.id), active: state.equippedBoots === item.id })),
    agent: AGENTS.map(item => ({ ...item, active: activeAgency(career,date), until: state.agency?.expires || null })),
    goal: GOALS.map(item => ({ ...item, active: state.goal === item.id })),
  };
}

export function getPurchaseQuote(career, type, id, club) {
  const state = ensureEconomy(career);
  const options = getLifeOptions(career, club);
  const option = hasOwn(options, type) ? options[type].find(item => item.id === id) : null;
  const price = option?.owned && type === 'housing' ? 0 : option?.price || 0;
  let reason = '';
  if (!option || type === 'goal') reason = 'Не удалось найти выбранную покупку.';
  else if (career.activeMatch) reason = 'К покупке можно вернуться после матча.';
  else if (option.active || (type === 'boots' && option.owned)) reason = 'Уже приобретено.';
  else if (type === 'lesson' && state.lesson) reason = 'Сначала закончи купленное занятие.';
  else if (state.balance < price) reason = 'Не хватает средств.';
  return { ok: !reason, reason, price, weekly: option?.weekly || 0, balance: state.balance, balanceAfter: state.balance - price, option };
}

export function purchaseLife(career, type, id, club) {
  const quote = getPurchaseQuote(career, type, id, club);
  if (!quote.ok) return null;
  const state = ensureEconomy(career);
  const date = dateFor(career);
  const city = cityFor(career, club);
  const operation = quote.price > 0 ? debitFinance(career, {
    id: 'purchase:' + date + ':' + state.ledger.length + ':' + type + ':' + id,
    type: 'purchase', amount: -quote.price, date, description: quote.option.title,
    source: type === 'housing' ? city : undefined,
  }) : null;
  if (quote.price && !operation) return null;
  if (type === 'housing') {
    state.housing = { id, city, date };
    if (quote.option.permanent && !state.homes.includes(city)) state.homes.push(city);
  }
  if (type === 'lesson') state.lesson = {
    id, stage: quote.option.stage, skill: quote.option.skill, attempts: 0, paid: quote.price, date,
  };
  if (type === 'boots') state.inventory.push(id);
  if (type === 'agent') state.agency = { id, start: date, expires: iso(utc(date) + 35 * DAY) };
  return { ...quote, operation };
}

export function equipBoots(career, id) {
  const state = ensureEconomy(career);
  if (career.activeMatch || (id && !state.inventory.includes(id))) return false;
  state.equippedBoots = id || null;
  if (career.player) career.player.bootStyle = state.equippedBoots;
  return true;
}

export function recoveryBonus(career, club) {
  return currentHousing(career, club, dateFor(career))?.recovery || 0;
}

export function finishLesson(career, performance = {}) {
  const state = ensureEconomy(career);
  if (career.activeMatch || !state.lesson) return null;
  const lesson = state.lesson;
  const option = LESSONS.find(item => item.id === lesson.id);
  if (!option) return null;
  const attempts = clamp(integer(performance.attempts, 1), 1, 30);
  const before = clamp(Number(career.fatigue) || 0, 0, 100);
  if (!performance.passed) {
    lesson.attempts += attempts;
    career.fatigue = Math.min(100, before + 2);
    return { passed: false, amount: 0, skill: option.skill, fatigue: career.fatigue - before, remaining: true };
  }
  const efficiency = clamp(1.7 - (lesson.attempts + attempts - 1) * .17 - before * .008, .35, 1.7);
  const current = Number(career.player.skills[option.skill]) || 0;
  const next = Math.min(100, Math.round((current + efficiency) * 10) / 10);
  career.player.skills[option.skill] = next;
  career.fatigue = Math.min(100, before + 7 + Math.min(5, attempts - 1));
  state.lesson = null;
  return { passed: true, amount: Math.round((next - current) * 10) / 10, skill: option.skill, fatigue: career.fatigue - before, remaining: false };
}

export function setSavingsGoal(career, id) {
  if (!GOALS.some(goal => goal.id === id)) return false;
  ensureEconomy(career).goal = id;
  return true;
}

export function getSavings(career, club) {
  const state = ensureEconomy(career);
  const goal = GOALS.find(item => item.id === state.goal) || GOALS[0];
  const weeklyCosts = currentHousing(career, club, dateFor(career))?.weekly || 0;
  const weeklyIncome = getContractTerms(career)?.wage || 0;
  const remaining = Math.max(0, goal.target - state.balance);
  const weeklyNet = weeklyIncome - weeklyCosts;
  return {
    goal, target: goal.target, balance: state.balance, remaining,
    progress: clamp(state.balance / goal.target * 100, 0, 100), weeklyIncome, weeklyCosts,
    weeks: remaining && weeklyNet > 0 ? Math.ceil(remaining / weeklyNet) : null,
    currency: CURRENCY,
  };
}

export function hasActiveAgent(career) {
  return activeAgency(career);
}

function activeNegotiation(career, offerId) {
  const date = dateFor(career);
  return ensureEconomy(career).negotiations.find(row => row.offerId === offerId && row.expires >= date) || null;
}

export function getNegotiation(career, offerId) {
  return activeNegotiation(career, offerId);
}

export function openNegotiation(career, offer, request = {}, club = {}) {
  if (!offer || typeof offer.id !== 'string' || career.activeMatch) return null;
  const previous = activeNegotiation(career, offer.id);
  if (previous) return previous;
  const state = ensureEconomy(career);
  const date = dateFor(career);
  const baseWage = clamp(integer(offer.wage, 350), 0, 10000000);
  const baseLength = clamp(integer(offer.seasons, 2), 1, 5);
  const wantedWage = clamp(integer(Number(request.wage), baseWage), Math.round(baseWage * .6), Math.max(50, Math.round(baseWage * 1.65)));
  const wantedSeasons = offer.type === 'loan' ? 1 : clamp(integer(Number(request.seasons), baseLength), 1, 4);
  const bonusRate = clamp(Number(request.bonusRate) || 1, .6, 1.65);
  const represented = activeAgency(career,date);
  const recent = (career.reports || []).filter(report => report.minutes > 0).slice(-4);
  const recentRating = recent.length ? recent.reduce((sum, item) => sum + (Number(item.rating) || 6), 0) / recent.length : 6;
  const competition = (Number(club.strength) || 63) - (Number(offer.competitor?.level) || (Number(club.strength) || 63));
  const tolerance = .13 + (represented ? .12 : 0) + clamp((recentRating - 6) * .065, -.08, .1)
    + clamp((Number(career.form) - 62 || 0) * .004, -.1, .1)
    + clamp(competition * .007, -.05, .06);
  const salaryIncrease = baseWage > 0 ? (wantedWage - baseWage) / baseWage : wantedWage / 400;
  const demand = salaryIncrease + Math.max(0, bonusRate - 1) * .19 + Math.abs(wantedSeasons - baseLength) * .065;
  const status = demand <= tolerance ? 'accepted' : demand <= tolerance + .23 ? 'counter' : 'withdrawn';
  const dateOfExpiry = validDate(offer.expiresDate) ? offer.expiresDate : iso(utc(date) + 35 * DAY);
  const wage = status === 'counter'
    ? Math.max(baseWage, Math.round(baseWage * (1 + clamp(tolerance * .58, .02, .16)) / 5) * 5)
    : wantedWage;
  const seasons = status === 'counter' ? baseLength : wantedSeasons;
  const bonuses = contractBonuses(wage,status === 'counter' ? Math.min(1.09, bonusRate) : bonusRate);
  const contractBase = offer.type === 'renewal'
    ? offer.endSeason - baseLength + 1
    : offer.joinsSeason || career.season;
  const negotiatedTerms = status === 'withdrawn' ? null : {
    wage, seasons, endSeason: contractBase + seasons - 1, bonuses,
  };
  const notes = {
    accepted: 'Клуб принял условия. Игровая роль и требования на позицию сохраняются.',
    counter: 'Клуб вернулся с встречным пакетом. Проверь оклад, срок и бонусы перед подписью.',
    withdrawn: 'Запрос вышел за пределы бюджета этой роли. Клуб завершил переговоры в этом окне.',
  };
  const row = {
    offerId: offer.id, clubId: offer.clubId, date, expires: dateOfExpiry, status, represented,
    requested: { wage: wantedWage, seasons: wantedSeasons, bonusRate },
    terms: negotiatedTerms, reason: notes[status] + (represented
      ? ' Агент сверил условия с конкуренцией на позиции и расширил допустимый бюджет.' : ''),
  };
  state.negotiations = [...state.negotiations.filter(item => item.offerId !== offer.id), row];
  return row;
}

export function negotiatedOffer(career, offer) {
  if (!offer) return null;
  const negotiation = activeNegotiation(career, offer.id);
  if (negotiation?.status === 'withdrawn') return null;
  return {
    ...offer,
    bonuses: sanitizeBonuses(offer.bonuses, offer.wage),
    ...(negotiation?.terms || {}),
  };
}

export function closeNegotiation(career, offerId) {
  const state = ensureEconomy(career);
  const remaining = state.negotiations.filter(row => row.offerId !== offerId);
  if (remaining.length === state.negotiations.length) return false;
  state.negotiations = remaining;
  return true;
}
