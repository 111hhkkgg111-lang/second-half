import { ensureEconomy, getContractTerms, getLifeOptions, getPurchaseQuote, getSavings } from './economy.js';
import { getSocial, getSocialUnread, getPostReplyOptions } from './social.js';
import { getOffers, getCareerProspects, getLeaders, getTable } from './career.js';

// Formatting is a device preference. All balances and contracts use integer game euros.
const currencies = { EUR: ['€', 1], RUB: ['₽', 100], GBP: ['£', .85], USD: ['$', 1.1] };
let currency = 'EUR';
try {
  const saved = localStorage.getItem('second-half-currency');
  if (Object.hasOwn(currencies, saved)) currency = saved;
} catch {}
const fmt = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 });
const n = value => fmt.format(Number(value) || 0);
export const money = value => n((Number(value) || 0) * currencies[currency][1]) + ' ' + currencies[currency][0];
export const currencyLabel = () => currencies[currency][0];
import { CARS, belongings, chooseCar, sellProperty } from './economy.js';
import { unreadByApp, toggleFollowing, repost } from './social.js';
import { getNextFixture, getMedicalStatus } from './career.js';
import { productArt } from './phone-art.js';
import { athlete } from './athlete-editor.js';

const esc = (x='') => String(x).replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const btn = (label,code,primary=false) => `<button class="btn ${primary?'primary':'secondary'}" data-action="${esc(code)}">${label}</button>`;
const date = x=>Number.isFinite(Date.parse(x))?new Date(x).toLocaleDateString('ru-RU',{day:'numeric',month:'short',timeZone:'UTC'}):'—';
const yearDate = x=>Number.isFinite(Date.parse(x))?new Date(x).toLocaleDateString('ru-RU',{day:'numeric',weekday:'long',month:'long',timeZone:'UTC'}):'—';
const signed = x=>(x>0?'+':'')+n(x);
const safeColor = x=>/^#[0-9a-f]{6}$/i.test(x)?x:'#284cb7';
const paths = {
  feed:'M2 12H6L10 3L14 21L18 12H22',
  inbox:'M3 5Q3 3 6 3H18Q21 3 21 6V14Q21 17 18 17H10L4 21V17Q3 17 3 14ZM7 8H17M7 12H13',
  account:'M3 6H21V19H3ZM3 10H21M6 15H11',
  news:'M6 3H21V19Q21 21 18 21H5Q3 21 3 18V8H6ZM9 7H17M9 11H13V15H9ZM16 11H18M16 15H18',
  agent:'M3 7H21V20H3ZM9 7V4H15V7M3 11Q12 17 21 11M11 13V15H13V13',
  calendar:'M3 5H21V21H3ZM3 10H21M8 3V7M16 3V7M8 14H9M12 14H13M16 14H17M8 17H9M12 17H13',
  shop:'M4 8H20L21 21H3ZM8 10V7Q8 2 12 2T16 7V10',
  housing:'M2 11L12 3L22 11M5 10V21H10V15H14V21H19V10',
  garage:'M2 11L5 5Q12 3 19 5L22 11V18H2ZM3 18V20H6V18M18 18V20H21V18M2 11Q12 9 22 11M5 14H7M17 14H19',
  sponsors:'M3 4H21V15H13L8 20V15H3ZM7 8H17M7 11H12',
  player:'M4 20V13H7V20ZM11 20V9H14V20ZM18 20V4H21V20ZM3 9L11 3L14 5L16 3',
  settings:'M3 6H9M13 6H21M3 12H15M19 12H21M3 18H5M9 18H21 M13 6a2 2 0 1 1-4 0a2 2 0 1 1 4 0M19 12a2 2 0 1 1-4 0a2 2 0 1 1 4 0M9 18a2 2 0 1 1-4 0a2 2 0 1 1 4 0',
  phone:'M6 2H18V22H6ZM10 5H14M11 19H13',
  back:'M20 12H4M10 6L4 12L10 18',
  heart:'M12 21L4 13C-3 5 7 -1 12 6C17 -1 27 5 20 13Z',
  share:'M3 10L20 3L15 21L11 13L3 10ZM11 13L20 3',
};
function symbol(key) {
  return `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[key]}"/></svg>`;
}
const apps = [
  ['feed','Пульс','#ec4d85'],['inbox','Сообщения','#44cf91'],['account','Банк','#4785f7'],['news','Новости','#ea7044'],
  ['agent','Агент','#7468ee'],['calendar','Календарь','#4598ec'],['shop','Магазин','#e79534'],['housing','Жильё','#3cb9bc'],
  ['garage','Автосалон','#df564f'],['sponsors','Спонсоры','#ab67f6'],['player','Статистика','#4885dc'],['settings','Настройки','#79869f'],
];
const life = [['account','Банк'],['garage','Автосалон'],['housing','Недвижимость'],['shop','Магазин'],['agent','Агент']];
const pulse = [['feed','Лента'],['profile','Профиль'],['trends','В топе'],['inbox','Сообщения'],['sponsors','Спонсоры'],['news','Новости'],['settings','Настройки']];
const route = id=> (life.some(row=>row[0]===id)?'life-tab:':pulse.some(row=>row[0]===id)?'social-tab:':'nav:')+id;
const dot = count=>count?`<sup>${n(count)}</sup>`:'';
function tabs(items,key,unread={}) {
  return `<nav class="pk-tabs" aria-label="Приложения"><button class="pk-back" data-action="nav:phone">${symbol('back')}Телефон</button>${items.map(([id,text])=>`<button data-action="${route(id)}" aria-pressed="${id===key}">${text}${dot(unread[id])}</button>`).join('')}</nav>`;
}

function launcher({career:c,team,s,unread,bank,club}) {
  const fix=getNextFixture(c);
  const foe=fix && club(fix.homeId===(fix.controlledId||c.clubId)?fix.awayId:fix.homeId);
  const alerts = [
    ...s.inbox.map(m=>({...m,key:'inbox'})),
    ...s.sponsors.filter(o=>['offered','active'].includes(o.status)).map(o=>({...o,key:'sponsors',author:o.brand,body:money(o.amount)+' · '+o.obligation})),
    ...s.posts.map(p=>({...p,key:'feed'})),
  ].filter(a=>a.author!==c.player.name).sort((a,b)=>b.sequence-a.sequence).slice(0,3);
  const time = c.activeMatch?'18:45':s.latestMatch?.date===c.currentDate?'21:30':c.preparation?'15:00':'08:30';
  return `<section class="pk-launch" style="--identity:${safeColor(team.color)}">
    <article class="pk-device">
      <div class="pk-speaker"></div>
      <header><span>ВТ • ${c.season}</span><svg width="52" height="13" viewBox="0 0 52 13" fill="#fff"><path d="M1 11V9H4V11ZM6 11V6H9V11ZM11 11V3H14V11ZM16 11V1H19V11ZM29 3H43V10H29ZM49 5H51V8H49Z"/><rect x="27" y="1" width="21" height="11" rx="3" stroke="#fff" fill="none"/></svg></header>
      <time>${time}</time><p>${yearDate(c.currentDate)}</p>
      <div class="pk-apps">${apps.map(([id,label,color])=>`<button data-action="${route(id)}" style="--app:${color}"><i>${symbol(id)}${dot(unread[id])}</i><span>${label}</span></button>`).join('')}</div>
      <button class="pk-bank-shortcut" data-action="life-tab:account">${symbol('account')}<b>${money(bank.balance)}</b><span>Личный счёт</span></button>
      <div class="pk-grip"></div>
    </article>
    <aside><div class="pk-kicker">МОЙ ТЕЛЕФОН · ${c.season}</div>
      <h1>На связи</h1>
      <button class="pk-next" data-action="${fix?'nav:calendar':'nav:trophy'}">
      <span>${fix?'Следующий матч · '+date(fix.date):'Сезон завершён'}</span><b>${esc(foe?.name||team.name)}</b>
      <small>${esc(fix?.competitionName || 'Турнирная таблица')} ↗</small>${athlete(c.player,team,'bust')}</button>
      <div class="pk-section"><h2>Последние события</h2><button class="pk-mini" aria-label="Настройки телефона" data-action="social-tab:settings">${symbol('settings')}</button></div>
      ${!s.notifications?'<p>Уведомления отключены. Сообщения сохраняются в приложениях.</p>':alerts.map(a=>`<button class="pk-alert" data-action="${route(a.key)}"><i>${symbol(a.key)}</i><span><b>${esc(a.author)}</b><small>${esc(a.body)}</small></span><time>${date(a.date)}</time></button>`).join('')}
    </aside>
  </section>`;
}
function currenciesMenu() {
  return `<div class="pk-currencies" role="group" aria-label="Валюта"><small>Валюта</small>${Object.keys(currencies).map(k=>`<button data-action="currency:${k}" aria-pressed="${currency===k}">${currencies[k][0]}</button>`).join('')}</div>`;
}
function finances({career:c,team,bank:f,savings:g,choices,contractTerms}){
  const net=g.weeklyIncome-g.weeklyCosts;
  const terms=getContractTerms(c);
  const rows=[...f.ledger].reverse();
  const recent=rows.filter(row=>Date.parse(c.currentDate)-Date.parse(row.date)<28*86400000);
  const out=recent.reduce((a,r)=>a+Math.min(0,r.amount),0);
  const income=recent.reduce((a,r)=>a+Math.max(0,r.amount),0);
  return `<div class="pk-finance">
    <div><article class="pk-wallet">
      <div class="pk-section"><strong>СЧЁТ · ${currency}</strong>${symbol('account')}</div>
      <div class="pk-sum">${money(f.balance)}</div>
      <p>${esc(c.player.name)}</p>
      <div class="pk-flows"><span>За 28 дней</span><b>↗ ${money(income)}</b><b>↘ ${money(-out)}</b></div></article>
      <div class="pk-section"><h2>История операций</h2><small>${n(rows.length)}</small></div>
      <div class="pk-ledger">${rows.map(r=>`<div><time>${date(r.date)}<br>${r.date.slice(0,4)}</time><span>${esc(r.description)}<small>${esc(r.source)}</small></span><b class="${r.amount>0?'plus':'minus'}">${r.amount>0?'+':''}${money(r.amount)}</b></div>`).join('') || '<p>Первая выплата поступит после стартовой встречи.</p>'}</div>
    </div>
    <aside><section class="pk-block"><div class="pk-kicker">ПРОГНОЗ НА НЕДЕЛЮ</div><h2>${net>0?'+':''}${money(net)}</h2>
      ${[['Оклад',g.weeklyIncome],['Игровой налог · 10%',-g.tax],['Агент',-g.commission],['Аренда',-g.rent],['Содержание',-g.maintenance]].map(([label,v])=>`<div class="pk-pair"><span>${label}</span><b>${money(v)}</b></div>`).join('')}
      <details><summary>Условия контракта</summary>${contractTerms(terms)}</details></section>
      <section class="pk-block"><div class="pk-kicker">НАКОПЛЕНИЯ</div><h2>${esc(g.goal.title)}</h2>
        <progress value="${g.progress}" max="100"></progress><p>${g.remaining?'Осталось '+money(g.remaining)+(g.weeks?' · около '+g.weeks+' нед.':' · расходы выше оклада'):'Цель достигнута'}</p>
        <details><summary>Изменить цель</summary>${choices.goal.filter(x=>!x.active).map(x=>btn(x.title+' · '+money(x.target),'goal:'+x.id)).join('')}</details></section>
      ${f.unserved?'<p>Не хватило средств на содержание имущества. Комфорт от него временно не учитывается.</p>':''}
    </aside></div>`;
}
function offerCard(type,item,{career:c,team,savings:g}) {
  const q=getPurchaseQuote(c,type,item.id,team);
  const action='buy:'+type+':'+item.id;
  const label=type==='housing'?item.owned?'Переехать':item.permanent?'Купить':'Арендовать':type==='agent'?'Нанять':type==='lesson'?'Оплатить':'Купить';
  const equipped=type==='boots'?'Надеты':type==='agent'?'До '+date(item.until):type==='housing'?'Твой дом':type==='car'?'В пути':'Действует';
  const weeks=g.weeklyIncome?Math.max(.1,Math.round(q.price/g.weeklyIncome*10)/10):0;
  let call;
  if(item.active && type==='lesson')call= getMedicalStatus(c).phase==='injured'||c.activeMatch?'<small>После допуска к игре</small>':btn('Начать занятие','lesson',true);
  else if(item.active) call=`<b class="pk-owned">${equipped}</b>`;
  else if(item.owned && type==='boots') call=c.activeMatch?'<small>После матча</small>':btn('Надеть','equip:'+item.id,true);
  else if(q.ok)call=btn(label,action,true);
  else call=`<small>${q.balanceAfter<0&&!c.activeMatch?'Нужно ещё '+money(-q.balanceAfter):esc(q.reason)}</small>`;
  const detail=type==='housing'?(item.permanent?'В собственность':'Аренда')+' · '+esc(team.city||team.name):type==='car'?item.series:type==='agent'?('35 дней · комиссия '+item.commission+'%'):type==='service'?'Услуга':type==='boots'?'Бутсы':'Занятие на поле';
  return `<article class="pk-product">${productArt(type,item)}
    <div class="pk-product-body"><small>${detail}</small><h3>${esc(item.title)}</h3><p>${esc(item.description)}</p>
    ${['housing','car'].includes(type)?`<small>Комфорт · +${item.recovery} к восстановлению</small>`:''}
    <div class="pk-price"><b>${item.owned?'Куплено':money(q.price)}</b>${item.weekly?'<span>'+money(item.weekly)+'/нед.</span>':weeks&&!item.owned?'<span>≈ '+n(weeks)+' нед. оклада</span>':''}</div>
    ${q.ok?'<small>Остаток '+money(q.balanceAfter)+'</small>':''}
    ${call}</div></article>`;
}
function showroom(ctx) {
  const {career:c,team,choices,bank,lifeTab:key}=ctx;
  const owned=belongings(c).map((a,i)=>({...a,index:i})).filter(a=>a.type===(key==='garage'?'car':'housing'));
  const products=key==='garage'?[['car','Автосалон']]:key==='housing'?[['housing','Жильё в городе клуба']]:key==='shop'?[['boots','Экипировка'],['lesson','Индивидуальные занятия'],['service','Вне поля']]:[['agent','Личные агенты']];
  const prospect=key==='agent'?getCareerProspects(c):null;
  const research=prospect?`<div class="pk-scout"><div><div class="pk-kicker">ТВОИ ПЕРСПЕКТИВЫ</div><h2>${n(prospect.minutes)} мин. · ${prospect.minutes?n(Math.round(prospect.rating*100)/100):'пока без оценки'}</h2><p>${esc(prospect.summary)}</p></div>${btn('Предложения · '+getOffers(c).length,'nav:offers',true)}</div>`:'';
  const assets=['garage','housing'].includes(key)&&owned.length?`<h2>${key==='garage'?'Мой гараж':'Моя недвижимость'}</h2><div class="pk-assets">${owned.map(a=>`<article>
    ${productArt(a.type,a.item)}<div><small>${a.type==='car'?(a.id===bank.activeCar?'Езжу на этой машине':'В гараже'):esc(a.city)} · ${money(a.item.weekly)}/нед.</small><h3>${esc(a.item.title)}</h3>
    <div class="pk-actions">${c.activeMatch?'После матча':(a.type==='car'&&a.id!==bank.activeCar?btn('Выбрать','ride:'+a.id):'')+btn('Продать за '+money(a.value),'sell:'+a.index)}</div>
    </div></article>`).join('')}</div>`:'';
  const rent=key==='housing' && choices.housing.find(h=>h.active&&!h.permanent);
  return `${research}${assets}${rent?`<div class="pk-scout"><h3>${esc(rent.title)} · ${money(rent.weekly)}/нед.</h3>${!c.activeMatch?btn('Съехать','vacate'):''}</div>`:''}
    ${products.map(([type,title])=>`<div class="pk-section"><h2>${title}</h2>${type==='car'&&owned.length?btn('Рассказать в Пульсе','social-tab:feed'):''}</div><div class="pk-market">${choices[type].filter(i=>type!=='car'||!i.owned).map(i=>offerCard(type,i,ctx)).join('')||'<p>Все модели уже у тебя.</p>'}</div>`).join('')}`;
}
export function phonePage(options) {
  const {career:c,screen,lifeTab,socialTab,club}=options;
  const team=club(c.clubId);
  const ctx={...options,team,s:getSocial(c),unread:unreadByApp(c),bank:ensureEconomy(c),savings:getSavings(c,team),choices:getLifeOptions(c,team)};
  if(screen==='phone')return launcher(ctx);
  if(screen==='life')return `<section class="pk-body">${tabs(life,lifeTab)}
    <div class="pk-section"><h1>${lifeTab==='garage'?'Гараж':life.find(([key])=>key===lifeTab)?.[1]||'Моя жизнь'}</h1>
    ${lifeTab==='account'?currenciesMenu():btn('На счёте · '+money(ctx.bank.balance),'life-tab:account')}</div>
    ${lifeTab==='account'?finances(ctx):showroom(ctx)}</section>`;
  return `<section class="pk-body">${tabs(pulse,socialTab,ctx.unread)}${socialScreen(ctx)}</section>`;
}

export function phoneAction({career:c,action,navigate,render,saveCareer,confirmAction}) {
  const [type,id]=action.split(':');
  const save=(page,message)=> { saveCareer(c); navigate(page,message); };
  if(type==='currency' && Object.hasOwn(currencies,id)){
    currency=id;
    try{localStorage.setItem('second-half-currency',currency);}catch{}
    render();
  } else if(type==='sell') {
    const a=belongings(c)[Number(id)];
    if(!a||c.activeMatch)return true;
    confirmAction('Продать имущество?',esc(a.item.title)+' · '+money(a.value)+'. На счёте будет '+money(c.finance.balance+a.value)+'.','Продать',()=>{
      if(sellProperty(c,Number(id)))save('life','Продажа проведена. Еженедельные расходы снижены.');
    });
  } else if(type==='vacate') {
    if(!c.activeMatch && c.finance.housing)confirmAction('Съехать?','Следующая неделя пройдёт без платы за аренду. Взнос за заселение не возвращается.','Съехать',()=>{
      c.finance.housing=null;
      save('life','Аренда завершена.');
    });
  } else if(type==='ride') {
    if(chooseCar(c,id))save('life','Машина выбрана для поездок на базу.');
  } else if(type==='share') {
    if(repost(c,Number(id)))save('social','Публикация добавлена в твой профиль.');
  } else if(type==='follow'){
    if(toggleFollowing(c,Number(id))){saveCareer(c); render();}
  } else return false;
  return true;
}
function streak(history) {
  const values=history.slice(-32).map(r=>r.total);
  if(values.length<2)return '';
  const low=Math.min(...values),range=Math.max(1,Math.max(...values)-low);
  const pts=values.map((v,i)=>[i/(values.length-1)*280,51-46*(v-low)/range]);
  return `<svg role="img" aria-label="Изменение числа подписчиков" viewBox="0 0 280 60"><path fill="#84c9ff1e" d="M0 60 L${pts.join(' ')}L280 60Z"/><path fill="none" stroke="#99d2ff" stroke-width="2.5" d="M${pts.join(' ')}"/></svg><div class="pk-pair"><span>${date(history.slice(-32)[0].date)}</span><b>${signed(values.at(-1)-values[0])}</b><span>${date(history.at(-1).date)}</span></div>`;
}
const initials = name => esc(String(name||'?').split(' ').slice(0,2).map(w=>w.charAt(0)).join('').toUpperCase());
function postView(ctx,post) {
  const {s,career:c,team,pitchIllustration}=ctx;
  const mine=post.author===c.player.name;
  const choices=getPostReplyOptions(post);
  const i=s.posts.indexOf(post),key=esc(post.id);
  const car=CARS.find(a=>a.id===post.car);
  const followed=s.following.includes(post.author);
  const profile=s.posts.filter(p=>p.author===post.author);
  return `<article class="pk-post">
    <div class="pk-author"><i>${mine?athlete(c.player,team,'head'):initials(post.author)}</i>
      <details><summary>${esc(post.author)}<small>${esc(post.role)} · ${date(post.date)}</small></summary>
        <p>Публикаций в ленте · ${profile.length}. Реакций · ${n(profile.reduce((a,p)=>a+p.reactions,0))}.</p>
        ${profile.filter(p=>p!==post).slice(0,3).map(p=>'<p>'+date(p.date)+' · '+esc(p.body)+'</p>').join('')}</details>
      ${!mine?`<button class="pk-small" data-action="follow:${i}" aria-pressed="${followed}">${followed?'Отписаться':'+ Читать'}</button>`:''}</div>
    <p>${esc(post.body)}</p>
    ${car?productArt('car',car):post.training?`<div class="pk-training">${athlete(c.player,team,'bust')}<b>На базе</b></div>`:pitchIllustration(post.illustration)}
    ${post.reason?`<div class="pk-reason">${esc(post.reason)} ${post.followerDelta?' Подписчики '+signed(post.followerDelta)+'.':''}${post.trustDelta?' Доверие '+signed(post.trustDelta)+'.':''}</div>`:''}
    <div class="pk-engagement"><button data-action="react:${key}" aria-label="Нравится" aria-pressed="${!!post.liked}">${symbol('heart')}${n(post.reactions)}</button>
    ${!mine&&!post.shared?`<button data-action="share:${i}">${symbol('share')}Поделиться</button>`:''}<small>${n(post.views)} просм.</small></div>
    ${post.comments?.length?`<div class="pk-comments">${post.comments.map(x=>'<p><b>'+esc(x.author)+'</b> '+esc(x.body)+'</p>').join('')}</div>`:''}
    ${choices.length?`<details class="pk-comment"><summary>Ответить</summary><div class="pk-actions">${choices.map(ch=>btn(esc(ch.label),'comment:'+post.id+':'+ch.id)).join('')}</div></details>`:''}
    </article>`;
}
function profile({s,career:c,team,socialTab}) {
  const authored=s.posts.filter(p=>p.author===c.player.name);
  return `<article class="pk-profile" style="--identity:${safeColor(team.color)}">
    <div class="pk-player">${athlete(c.player,team,'head')}<div><h2>${esc(c.player.name)}${s.followers>=1200?' ✓':''}</h2><small>${esc(team.name)}</small></div></div>
    <div class="pk-metrics"><span><b>${n(s.followers)}</b>Читают</span><span><b>${s.following.length}</b>Читаю</span><span><b>${n(authored.reduce((a,p)=>a+p.reactions,0))}</b>Реакции</span></div>
    ${socialTab==='profile'?streak(s.history)+(s.following.length?'<p>Подписки · '+s.following.map(esc).join(', ')+'</p>':''):btn('Мой профиль','social-tab:profile')}</article>`;
}
function stories(ctx) {
  const recent = ctx.s.posts.filter(post=>post.date===ctx.career.currentDate);
  const unique = [...new Set(recent.map(p=>p.author))].slice(0,6);
  if (!unique.length) return '';
  return `<div class="pk-stories">${unique.map(name=>`<details name="stories"><summary><i>${initials(name)}</i><small>${esc(name)}</small></summary><div><b>${esc(name)} · сегодня</b>${recent.filter(post=>post.author===name).map(post=>'<p>'+esc(post.body)+'</p>').join('')}</div></details>`).join('')}</div>`;
}
function inbox({s}){
  return `<div class="pk-messages">${s.inbox.map(m=>{
    const reply=m.options.find(o=>o.id===m.choiceId);
    return `<article><div class="pk-dialog"><i>${initials(m.author)}</i><div><b>${esc(m.author)} · ${date(m.date)}</b>
      <p>${esc(m.body)}</p></div></div>${m.resolved?
    `<div class="pk-self">${esc(reply?.label||'Ответ отправлен')}</div><small>${esc(m.outcome)}</small>`:
    `<div class="pk-actions">${m.options.map(o=>btn(esc(o.label),'reply:'+m.id+':'+o.id)).join('')}</div>`}</article>`;
  }).join('')||'<p>Сообщений пока нет.</p>'}</div>`;
}
function sponsors({s,career:c}) {
  const active=s.sponsors.find(b=>b.status==='active');
  return `<p>Одна эксклюзивная кампания за раз. Оплата после обязательной публикации. При пропуске срока договор сгорает.</p>
  <div class="pk-market">${s.sponsors.map(o=>`<article class="pk-brand">
    <small>${esc(o.category || 'Партнёр клуба')} · до ${date(o.deadline)}</small><h2>${esc(o.brand)}</h2><strong>${money(o.amount)}</strong><p>${esc(o.obligation)}</p>
    ${o.status==='offered'?`<div class="pk-actions">${!active?btn('Принять','sponsor:'+o.id+':yes',true):'<small>Уже есть партнёр</small>'}${btn('Отказаться','sponsor:'+o.id+':no')}</div>`:
      o.status==='active'?o.ready?`<small>${esc(o.evidence)}</small>${btn('Разместить рекламный пост','sponsor-post:'+o.id,true)}`:'<small>Задание принято · ждём выполнения</small>':
      '<b>'+({expired:'Срок истёк',declined:'Отклонено',complete:'Оплачено'})[o.status]+'</b>'}
    </article>`).join('')}</div>
    <div class="pk-block"><h2>Как получить предложение</h2><p>Первый гол или ассист привлекут местный бренд. Сыграй с машиной в гараже и собери 65 подписчиков, чтобы заинтересовать автосалон. Для бренда экипировки нужны купленные бутсы и 80 подписчиков.</p>
    <div class="pk-actions">${btn('Аудитория · '+n(s.followers),'social-tab:profile')}${btn('Экипировка','life-tab:shop')}${btn('Автомобили','life-tab:garage')}</div></div>`;
}
function news({s,team,career:c,club}) {
  const table=getTable(c);
  const leaders=getLeaders(c);
  const offers=getOffers(c);
  const played=table[0]?.played>0;
  const fixture=getNextFixture(c);
  const current=s.latestMatch;
  const match=fixture ? [club(fixture.homeId),club(fixture.awayId)]:null;
  const headline=played?esc(club(table[0].clubId).name)+' лидирует в лиге':'Всё готово к старту сезона';
  const recent=c.schedule.flat().filter(f=>f.result).sort((a,b)=>b.date.localeCompare(a.date)).slice(0,5);
  return `<article class="pk-paper"><header><b>ГОЛЕВОЙ</b><time>${date(c.currentDate)} · ${c.season}</time></header>
   <div class="pk-kicker">ИГРОВАЯ СИМУЛЯЦИЯ</div><h2>${headline}</h2>
   <section><div>
    ${current?`<div class="pk-cover"><strong>${esc(current.teamName)} ${n(current.ownScore)} : ${n(current.opponentScore)} ${esc(current.opponentName)}</strong><p>${esc(current.competition)} · ${date(current.date)}</p></div>`:''}
    ${match?`<h3>Скоро на поле</h3><p>${esc(match[0].name)} — ${esc(match[1].name)} · ${date(fixture.date)}</p>
     <p>${esc(match[0].style)} против стиля «${esc(match[1].style)}». ${Math.abs(match[0].strength-match[1].strength)<6?'Команды близки по силе.':'Фаворит по силе состава — '+esc(match[0].strength>match[1].strength?match[0].name:match[1].name)+'.'}</p>`:''}
    ${offers.length?`<h3>Рынок</h3><p>${offers.slice(0,3).map(o=>esc(club(o.clubId).name)+' · '+esc(o.role)).join('<br>')}</p>${btn('Открыть предложения','nav:offers')}`:''}
    ${s.posts.filter(p=>p.kind==='press').slice(0,2).map(p=>'<h3>'+esc(p.author)+'</h3><p>'+esc(p.body)+'</p>').join('')}
   </div><aside>
    ${played?`<h3>Первая тройка</h3>${table.slice(0,3).map((t,i)=>`<div class="pk-pair">${i+1} · ${esc(club(t.clubId).name)}<b>${t.points}</b></div>`).join('')}`:'<h3>Клуб на старте</h3><p>'+esc(team.name)+'</p>'}
    ${leaders.scorers[0]?'<h3>Бомбардир тура</h3><p>'+esc(leaders.scorers[0].name)+' · '+n(leaders.scorers[0].total)+' в лиге</p>':''}
    ${recent.length?'<h3>Результаты</h3>'+recent.map(g=>'<div class="pk-pair">'+esc(club(g.homeId).short)+' · '+esc(club(g.awayId).short)+'<b>'+g.result.homeScore+':'+g.result.awayScore+'</b></div>').join(''):''}
    ${btn('К чемпионату','nav:trophy')}</aside></section></article>`;
}
function socialScreen(ctx) {
  const {s,career:c,socialTab:key,composerPanel}=ctx;
  const feed=key==='feed', mine=key==='profile',trending=key==='trends';
  if(feed||mine||trending) {
    const posts=trending?[...s.posts].sort((a,b)=>b.reactions-a.reactions).slice(0,10):mine?s.posts.filter(p=>p.author===c.player.name):s.posts;
    return `<div class="pk-section"><h1 class="pk-pulse">${symbol('feed')}Пульс</h1><small>${trending?'По числу реакций':mine?'Мои публикации':'Игровая лента'}</small></div>
    <div class="pk-social"><div>${feed?stories(ctx):''}${posts.map(p=>postView(ctx,p)).join('')||'<p>Твои публикации появятся здесь.</p>'}</div>
    <aside>${profile(ctx)}${composerPanel()}</aside></div>`;
  }
  if(key==='news')return news(ctx);
  return `<h1>${pulse.find(a=>a[0]===key)?.[1]||'Пульс'}</h1>`+(key==='inbox'?inbox(ctx):key==='sponsors'?sponsors(ctx):
    `<div class="pk-block"><h2>Уведомления</h2><p>Значки на телефоне и сообщения на главном экране. История сохраняется независимо от настроек.</p>${btn(s.notifications?'Выключить уведомления':'Включить уведомления','social-notify')}</div>
    <div class="pk-block">${currenciesMenu()}<p>Игра ведёт счёт в евро. Отображение можно переключать в любой момент. Игровые курсы постоянны, 1 € = 100 ₽ = 0,85 £ = 1,10 $.</p></div>
    <div class="pk-block"><h2>Личные данные</h2><p>Телефон работает внутри игры. Записи доступны только в этой карьере.</p>${btn('Сохранения','saves')}</div>`);
}
