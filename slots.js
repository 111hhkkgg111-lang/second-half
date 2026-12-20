import {decodeCareer, saveCareer, getCareerClub} from './career.js';

// Leave the original autosave key untouched. Snapshots belong in IndexedDB
// so storing another long career cannot crowd out the next match checkpoint.
const activeKey = 'extra-time-career-v1';
async function archive(method,...args) {
  const db = await new Promise((ok,fail)=>{
    const req=indexedDB.open('second-half-snapshots',1);
    req.onupgradeneeded=()=>req.result.createObjectStore('copies',{keyPath:'id'});
    req.onerror=req.onblocked=()=>fail(req.error);
    req.onsuccess=()=>ok(req.result);
  });
  try {
    return await new Promise((ok,fail)=>{
      const tx=db.transaction('copies',method.startsWith('get')?'readonly':'readwrite');
      const req=tx.objectStore('copies')[method](...args);
      tx.oncomplete=()=>ok(req.result);
      tx.onabort=tx.onerror=()=>fail(tx.error);
    });
  } finally { db.close(); }
}

async function checksum(text) {
  const bytes=new TextEncoder().encode(text);
  if(crypto.subtle) {
    const hash=await crypto.subtle.digest('SHA-256',bytes);
    return Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('');
  }
  let sum = 2166136261;
  for(const byte of bytes)sum=Math.imul(sum^byte,16777619);
  return 'local-'+(sum>>>0);
}
async function storeSnapshot(raw,label) {
  const career=decodeCareer(raw);
  const digest=await checksum(raw);
  const id=label?'manual-'+Date.now()+'-'+digest.slice(0,8):'auto-'+career.seed;
  const time=Date.now();
  const match=career.activeMatch;
  const description=[getCareerClub(career.clubId)?.name,career.currentDate,
    match?Math.floor(match.minute)+'′  '+match.homeScore+':'+match.awayScore:
    career.reports.length+' матчей'].filter(Boolean).join(' · ');
  await archive('put',{id,digest,raw,name:career.player.name,label,description,time});
}
export async function backupCurrent(){
  try {
    const raw=localStorage.getItem(activeKey);
    if(raw)await storeSnapshot(raw,'');
    return true;
  }catch{
    alert('Не удалось создать резервную копию. Текущая карьера сохранена. Проверь свободное место и разрешение хранить данные.');
    return false;
  }
}
function node(tag,text,cls){
  const n=document.createElement(tag);
  n.textContent=text;
  if(cls)n.className=cls;
  return n;
}
export async function openSlots(current) {
  const popup=document.createElement('dialog');
  popup.className='career-vault';
  document.body.appendChild(popup);
  popup.addEventListener('close',()=>popup.remove(),{once:true});
  const header=node('header','');
  const message=node('p','Автосохранение работает в текущей карьере. Перед переключением игра оставит резервную копию в этом браузере.');
  message.setAttribute('role','status');
  const list=node('section','');
  const label=document.createElement('input');
  label.placeholder='Название копии';label.maxLength=42;label.setAttribute('aria-label','Название копии');
  let busy=false;
  function button(text,run,kind='secondary'){
    const b=node('button',text,'btn '+kind);
    b.type='button';
    b.onclick=async()=>{
      if(busy)return;
      busy=true;b.disabled=true;
      try{await run();}
      catch(e){message.textContent='Не удалось выполнить действие. Проверь память браузера и целостность сохранения. Активная карьера не заменена.';}
      finally{busy=false;b.disabled=false;}
    };
    return b;
  }
  header.append(node('h2','Мои карьеры'),button('Закрыть',()=>popup.close()));
  popup.append(header,message);
  if(current){
    const row=node('div','', 'archive-controls');
    row.append(label,button('Сохранить копию',async()=>{
      const raw=localStorage.getItem(activeKey);
      if(!raw||decodeCareer(raw).seed!==current.seed) throw new Error('Other tab is active');
      await storeSnapshot(raw,label.value.trim()||'Ручное сохранение');
      label.value='';message.textContent='Копия сохранена. Прогресс в ней не изменится после следующего матча.';
      await refresh();
    },'primary'));
    popup.append(row);
  }
  popup.append(list);
  popup.showModal();
  async function refresh(){
    const items=(await archive('getAll')).sort((a,b)=>b.time-a.time);
    list.replaceChildren();
    if(!items.length)list.append(node('p','Копий пока нет.'));
    for(const entry of items){
      const row=node('article','');
      const meta=node('div','');
      meta.append(node('small',(entry.label||'Резервная копия')+' · '+new Date(entry.time).toLocaleString('ru-RU')),
        node('h3',entry.name),node('p',entry.description));
      row.append(meta,button('Загрузить',async()=>{
        const saved=await archive('get',entry.id);
        if(!saved||saved.digest!==entry.digest||await checksum(saved.raw)!==entry.digest)throw new Error('Changed snapshot');
        const restored=decodeCareer(saved.raw);
        if(!confirm('Продолжить карьеру «'+entry.name+'»? Прогресс в активной карьере будет сохранён отдельно.'))return;
        if(!await backupCurrent())return;
        saveCareer(restored);
        location.reload();
      }),button('Удалить',async()=>{
        if(!confirm('Удалить только эту копию карьеры «'+entry.name+'»?'))return;
        await archive('delete',entry.id);await refresh();
      },'ghost'));
      list.append(row);
    }
  }
  try{await refresh();}catch{message.textContent='Хранилище копий недоступно. Для переноса карьеры используй экспорт в файл.';}
}
