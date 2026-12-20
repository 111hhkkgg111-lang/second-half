// The pitch is a cached texture in metres. Only upright objects, moving staff,
// the goal and precipitation need to be projected on each display frame.
import { W, H } from './match.js';

const margin = 18;
const TAU = Math.PI * 2;
const clamp = (x, min, max) => Math.max(min, Math.min(max, x));
const hash = (key) => {
  let n = 2166136261;
  for (const c of String(key)) n = Math.imul(n ^ c.charCodeAt(0), 16777619);
  return n >>> 0;
};
const random = (seed) => () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
function rect(c, fill, x, y, w, h) {
  c.fillStyle = fill;
  c.fillRect(x, y, w, h);
}
function oval(c, fill, x, y, w, h) {
  c.fillStyle = fill;
  c.beginPath();
  c.ellipse(x,y,w,h,0,0,TAU);
  c.fill();
}
function path(c, points) {
  c.beginPath();
  c.moveTo(points[0], points[1]);
  for (let i=2; i<points.length; i+=2) c.lineTo(points[i],points[i+1]);
}
function line(c, color, width, ...points) {
  c.strokeStyle = color;
  c.lineWidth = width;
  path(c, points);
  c.stroke();
}
function shape(c, fill, ...points) {
  c.fillStyle = fill;
  path(c, points);
  c.closePath();
  c.fill();
}
function wash(c, color, x, y, w, h) {
  c.save();
  c.translate(x, y);
  c.scale(w, h);
  const fill = c.createRadialGradient(0,0,0,0,0,1);
  fill.addColorStop(0, color);
  fill.addColorStop(1, color.slice(0,7) + '00');
  rect(c, fill, -1, -1, 2, 2);
  c.restore();
}

// Capacities and attendance are game estimates, never official figures.
// Seed from fixture identity rather than the mutable match RNG to survive resume.
const grounds = [
  ['Нижняя трибуна', 7400, 4, '#744641'],
  ['Городской стадион', 14900, 6, '#935043'],
  ['Клубный стадион', 26800, 7, '#324655'],
  ['Большая арена', 41500, 9, '#1a3744'],
  ['Арена чемпионов', 67300, 10, '#232a42'],
  ['Национальный стадион', 58300, 9, '#253b69'],
  ['Арена финала', 83600, 11, '#191637'],
  ['Тренировочная база', 0, 0, '#274d45'],
];
export function venueInfo(teams, match) {
  const home = teams.homeClub ?? match.home ?? {};
  const away = teams.awayClub ?? match.away ?? {};
  const hostSeed = hash(home.id);
  const seed = hash([match.fixtureId ?? match.round,match.season,home.id,away.id]);
  const power = home.strength ?? 64;
  const guest = away.strength ?? 64;
  const competition = match.competition?.kind;
  const final = match.competition?.stage === 'Финал';
  const type = match.practice ? 7 : final && competition === 'continental' ? 6 :
    competition === 'national' || final ? 5 : power >= 80 ? 4 : power >= 71 ? 3 :
    power >= 64 ? 2 : home.leagueId === 'eng-ch' || power < 56 ? 0 : 1;
  const [label, base, rows, aisle] = grounds[type];
  const capacity = base ? base + hostSeed % Math.round(base * .13) : 0;
  const weather = match.weather || 'clear';
  const derby = home.city && home.city === away.city;
  const form = (match.home?.strength ?? power) - power;
  const demand = .60 + (power-60)*.010 + (guest-60)*.006 + form*.028
    + (competition === 'continental' ? .13 : competition === 'cup' ? .05 : 0)
    + (final ? .35 : derby ? .22 : match.round > 26 ? .05 : 0)
    - (weather === 'rain' || weather === 'snow' ? .075 : 0) + (seed % 96)/1000;
  const attendance = Math.round(clamp(demand,.27,1)*capacity);
  const light = match.practice ? 'morning' : final ? 'night' :
    competition === 'continental' ? 'evening' : ['day','evening','day','morning','night','day'][seed%6];
  return { type, label, rows, aisle, attendance, capacity, weather, light, hostSeed, seed,
    occupancy: capacity ? attendance/capacity : 0,
    home: teams.homeShirt || '#1963ae', away: teams.awayShirt || '#f8d634',
    homeName: (home.short || 'ДОМ').slice(0,5), awayName: (away.short || 'ГОСТИ').slice(0,5) };
}

function grass(c, v, rng) {
  const wet = v.weather === 'rain';
  const winter = v.weather === 'snow';
  const night = v.light === 'night';
  const evening = v.light === 'evening';
  const sky = wet ? ['#327457','#29825e','#1f7152'] : winter ? ['#5b9378','#5f9875','#479471'] :
    night ? ['#226c54','#278e5c','#1d7855'] : v.weather === 'cloudy' ? ['#347851','#398f5a','#298553'] :
    evening ? ['#558c43','#409654','#2a8b56'] : v.light === 'morning' ? ['#6c9d45','#58a759','#379955'] :
      ['#559c41','#48a14c','#2b9154'];
  const gradient = c.createLinearGradient(0,-2,7,H+2);
  sky.forEach((value,i)=>gradient.addColorStop(i/2,value));
  rect(c,gradient,-4,-4,W+8,H+8);

  // The host groundskeeper determines the mowing pattern.
  const pattern = v.type === 6 ? 2 : (v.hostSeed>>>5)%4;
  const stripe = (angle, step, alpha) => {
    c.save();
    c.translate(W/2,H/2);
    c.rotate(angle);
    c.globalAlpha = alpha;
    for(let i=-14;i<14;i++){
      const left = (i-.5)*step;
      rect(c, i%2 ? '#0e512d':'#ccff95',left,-75,step,150);
      rect(c,'#163f24',left,-75,.09,150);
      rect(c,'#295334',left + .11,-75,.04,150);
      rect(c,'#daf9bb',left + step-.11,-75,.09,150);
    }
    c.restore();
  };
  if (pattern === 2) {
    stripe(Math.PI/4,6.8,.062);
    stripe(-Math.PI/4,6.8,.064);
  } else {
    stripe(0,pattern === 1 ? 8.25 : 5.84,.092);
    stripe(Math.PI/2,pattern === 3 ? 6.8 : 5.66,pattern === 0 ? .022 : .048);
  }
  // Fine blades, scuff marks and wear patches in the goal mouths.
  const tile = document.createElement('canvas');
  tile.width = tile.height = 256;
  const g = tile.getContext('2d');
  for(let i=0;i<8700;i++) {
    g.fillStyle = i%2 ? '#c1f79813' : '#032d1419';
    g.fillRect(rng()*256,rng()*256,.7+rng()*1.5,1+rng()*2.2);
  }
  c.save();
  c.scale(.05,.05);
  rect(c,c.createPattern(tile,'repeat'),-80,-80,(W+8)*20,(H+8)*20);
  c.restore();
  for(let i=0;i<490;i++) {
    const x=rng()*W, y=rng()*H;
    const dark=i%3===0;
    for(let j=0;j<4;j++) {
      const px=x+rng()*.7,py=y+rng()*.3;
      line(c,dark?'#12382028':'#bded861b',.046, px,py,px+rng()*.2,py-.05);
    }
  }
  for(const x of [0,W]) {
    const d = x ? -1 : 1;
    wash(c,'#9b853655',x+d*1.1,H/2,3.8,5.1);
    for(let i=0;i<270;i++) {
      const px=x+d*(rng()*rng()*3.5),py=H/2+(rng()+rng()-1)*4.5;
      line(c,i%2 ? '#c499533d' : '#623a2a27',.07,px,py,px+rng()*.46-.23,py+.15);
    }
  }
  if(winter || wet) {
    for(let i=0;i<3400;i++) {
      const x=rng()*(W+7)-3.5, y=rng()*(H+7)-3.5;
      const outside = x<0 || y<0 || x>W || y>H;
      if(winter) oval(c,outside ? '#e5f7fb97' : '#dfe9ec3c',x,y,outside?.54:.14,.12);
      else if(i<1500) oval(c,'#defaff14',x,y,.13+rng()*.34,.032);
    }
  }
  if(night) {
    for(const x of [15,W-15]) for(const y of [10,H-10]) wash(c,'#b4ffdc28',x,y,34,32);
    wash(c,'#167dd32e',W/2,H/2,47,37);
  } else if (v.weather === 'clear') {
    wash(c, evening?'#ffe98933':'#fff79f1b',W*.69,H*.34,54,34);
    // Roof and lattice shadows cast into play. The shadows stay fixed in world coordinates.
    c.save();
    c.beginPath(); c.rect(-4,-4,W+8,H+8); c.clip();
    c.translate(0,H - (evening ? 13 : 7));
    c.transform(1,.081,-.45,1,0,0);
    const shade = evening ? '#10204646' : '#15284634';
    shape(c, shade,-5,0,78,0,112,-11,130,-11,130,38,-5,38);
    if(v.type>=1 && v.type<7) {
      line(c,'#0e334729',.31,-5,-1.7,78,-1.7,112,-12.7);
      for(let x=0;x<78;x+=3.8) {
        line(c,'#0e334727',.19,x,0,x+1.9,-1.7,x+3.8,0);
        line(c,'#0e334726',.13,x,-1.7,x,0);
      }
    }
    c.restore();
  }
}

function fan(c,x,y,kit,rng,back) {
  const tone = ['#d19673','#ffc49b','#775042','#ad7350'][Math.floor(rng()*4)];
  const hair = ['#1b2431','#2c1f23','#c7844b',kit][Math.floor(rng()*4)];
  const size = .82 + rng()*.22;
  const t = y - size;
  const shirt = rng() < .56 ? kit : ['#f3eddf','#18324b','#112234','#586479','#a2aeb3'][Math.floor(rng()*5)];
  oval(c,'#0d1624',x,t+.60,.40,.65);
  oval(c,shirt,x,t+.59,.35,.55);
  rect(c,'#1017225b',x-.34,t+.64,.69,.36);
  if(rng()<.45) rect(c,'#fceddcb5',x-.32,t+.37,.64,.105);
  oval(c,'#201e29',x,t-.03,.27,.39);
  oval(c,tone,x,t-.02,.222,.33);
  oval(c,hair,x,t-(back?.03:.16),.243,back?.34:.22);
  if(rng()<.12) {
    line(c,shirt,.125,x-.27,t+.33,x-.42,t-.36,x-.29,t-.62);
    line(c,shirt,.125,x+.27,t+.33,x+.42,t-.36,x+.29,t-.62);
    rect(c,kit,x-.59,t-.80,1.18,.21);
    rect(c,'#fff8df',x-.56,t-.64,1.12,.06);
  }
}

function board(c,x,y,length,home,away,detail) {
  const texts = ['ВТОРОЙ ТАЙМ','II / 90','ИГРАЙ ДО КОНЦА',home+'  ★  '+away];
  const colors = [['#19344d','#eaff64'],['#dcf964','#132947'],['#1648bf','#fff'],['#102338','#f8f2f1']];
  for(let i=0;i<Math.floor(length/7);i++) {
    const w=length/Math.floor(length/7),left=x+w*i;
    const [bg,ink] = colors[i%colors.length];
    rect(c,'#0e1828',left,y,w,1.38);
    rect(c,bg,left+.05,y+.08,w-.10,1.18);
    rect(c,'#ffffff3b',left+.05,y+.08,w-.10,.075);
    if(detail) {
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.font='900 .68px system-ui, sans-serif';
      c.fillStyle=ink;
      c.fillText(texts[i%texts.length],left+w/2,y+.70,w-.68);
      for(let j=0;j<5;j++) rect(c,'#03142522',left,y+.24+j*.213,w,.04);
    }
  }
}

function bench(c,x,kit,rng) {
  rect(c,'#0b1821ba',x+.31,-6.03,12.4,3.6);
  rect(c,'#151927',x,-6.2,12.4,3.3);
  rect(c,kit,x+.19,-4.75,12,1.45);
  line(c,'#849dad',.11,x,-2.91,x,-6.2,x+12.4,-6.2,x+12.4,-2.91);
  for(let i=0;i<9;i++) {
    const px=x+1+i*1.28;
    rect(c,'#192634',px-.45,-4.39,.9,1.43);
    oval(c,'#202938',px,-3.48,.46,.39);
    fan(c,px,-3.22,i%3 ? '#f88a4d':kit,rng,false);
    rect(c,'#171c27',px-.33,-3.31,.24,.43);
    rect(c,'#171c27',px+.10,-3.31,.24,.43);
  }
  shape(c,'#7c9aad',x,-6.3,x+12.4,-6.3,x+12.7,-5.2,x-.32,-5.2);
  rect(c,'#3a526a',x-.32,-5.21,13,.44);
  rect(c,kit,x-.32,-5.21,13,.14);
  c.setLineDash([.48,.27]);
  c.strokeStyle='#e2f5e193'; c.lineWidth=.10;
  c.strokeRect(x-.65,-3.27,13.7,2.38);
  c.setLineDash([]);
}

function surround(c,v,rng,detail) {
  const amateur=v.type===7;
  const mixed=v.type===6;
  const lower=v.type<2;
  const depth=lower ? 4.65 : 3.55;
  const end=lower ? 6.14 : 4.92;
  const colors = (x,y) => mixed ? (x>W/2 ? v.away : v.home) : (x>W*.81 && y>H*.40 ? v.away : v.home);
  v.flags=[];
  v.cheers=[];
  const stand=(x,y,n,angle) => {
    const side=Math.abs(angle)===Math.PI/2;
    const near=angle===Math.PI;
    const spacing=detail ? .89 : 1.09;
    const section = side ? 12 : 16;
    for(let block=0;block*section<n;block++){
      const i=block*section;
      if(i>=n-2) break;
      const len=Math.min(n-i,section);
      const startX=x+(side?0:i), startY=y+(side?i:0);
      const turn=near?-1:1;
      const tint=colors(startX,startY);
      const back=v.rows*(side ? 1.03 : 1.22)+(lower?0:1.04);
      c.save();
      c.translate(startX,startY+(angle<0 ? len:0));
      if(side) c.rotate(angle);
      c.scale(1,turn);
      rect(c,'#0b1927',0,-back-.42,len,back+.47);
      if(!amateur) {
        rect(c,tint,.54,-back+.09,len-1.08,back-.28);
        rect(c,'#121927b7',.54,-back+.09,len-1.08,back-.28);
        rect(c,'#546772',0,-back,.76,back);
        for(let j=0;j<back;j+=.55) rect(c,'#a5bac344',0,-j,.76,.10);
        if(!lower) rect(c,'#121e2e',.86,-back*.64,len-.86,1.04);
      }
      rect(c,'#2d3f51',0,0,len,.56);
      line(c,'#abbdce',.09,0,0,len,0);
      rect(c,tint,.42,.14,len-.8,.29);
      c.restore();
      if(amateur) continue;
      const rowStep=side ? 1.03 : 1.22;
      const total=side ? Math.floor(len/1.25) : Math.floor(len/spacing);
      for(let j=0;j<(side ? total : v.rows);j++) {
        for(let k=0;k<(side ? v.rows : total);k++){
          const row = side ? k:j;
          const i = side ? j:k;
          if(i===0 || i===total-1) continue;
          const d = .66+(side?row:v.rows-1-row)*rowStep+(!lower && (side ? row:v.rows-1-row)>v.rows*.54 ? 1.05:0);
          const px = startX+(side ? Math.sign(angle)*d: .52+i*spacing+(row%2)*.14);
          const py = startY+(side ? (i+.70)*1.25: -turn*d);
          const kit=colors(px,py);
          if(rng()<v.occupancy) {
            fan(c,px,py,kit,rng,near);
            if(rng()<.049) v.cheers.push([px,py,kit]);
          } else {
            rect(c,'#0c1826',px-.35,py-.75,.7,.95);
            rect(c,kit,px-.31,py-.65,.62,.68);
            rect(c,'#0820378e',px-.31,py-.65,.62,.68);
            rect(c,'#ffffff44',px-.31,py-.65,.62,.07);
          }
        }
      }
      const flagX=startX+(side ? Math.sign(angle)*2:len/2);
      const flagY=startY+(side ? len/2:-turn*.76);
      if(block%2 || !lower) v.flags.push([flagX,flagY,tint,block]);
    }
  };
  for (const [y,flip] of [[-8.8,0],[H+depth+2.25,Math.PI]]) stand(-6,y,W+12,flip);
  for(const [x,d] of [[-end-1.25,-1],[W+end+1.25,1]]) {
    if(d===1) stand(x,-4,H+8,Math.PI/2);
    else stand(x,-4,H+8,-Math.PI/2);
  }
  for(const y of [-depth,H+depth-1.26]){
    const center=y<0;
    if(center) {
      board(c,-3,y,36,v.homeName,v.awayName,detail);
      board(c,W-33,y,36,v.homeName,v.awayName,detail);
    } else board(c,-3,y,W+6,v.homeName,v.awayName,detail);
  }
  for(const [x,d] of [[-end,-1],[W+end,1]]) {
    c.save();
    c.translate(x,d===1?-2:H+2);
    c.rotate(Math.PI/2*d);
    board(c,0,0,H+4,v.homeName,v.awayName,detail);
    c.restore();
  }
  bench(c,W/2-17.5,v.home,rng); bench(c,W/2+5.1,v.away,rng);
  // Recessed tunnel, rubber mat and floodlit handrails.
  const mid=W/2;
  rect(c,'#111a26',mid-2.75,-9,5.5,5.6);
  shape(c,'#293c4c',mid-2.42,-7.2,mid+2.42,-7.2,mid+2.96,-3.4,mid-2.96,-3.4);
  for(const d of [-1,1]) {
    line(c,'#587a88',.24,mid+2.62*d,-3.55,mid+2.62*d,-8.7,mid,-8.7);
    line(c,'#c7dee5',.13,mid+2.61*d,-7.9,mid+2.61*d,-3.54);
    for(let k=0;k<4;k++) oval(c,'#e1faff',mid+d*2.35,-8.42+k*.85,.10,.10);
  }
  rect(c,v.type===6?'#c19833':v.home,mid-1.34,-6.94,2.68,6.78);
}

export function stadiumSurface(teams, match, prefs={}) {
  const stadium = document.createElement('canvas');
  const v = stadium.venue = venueInfo(teams,match);
  const quality = prefs.quality;
  const detail = quality!=='eco';
  const scale = quality==='high' ? 22 : detail ? 17 : 12;
  stadium.width=(W+2*margin)*scale;
  stadium.height=(H+2*margin)*scale;
  const c=stadium.getContext('2d',{alpha:false});
  if(!c) return stadium;
  rect(c,'#101c2a',0,0,stadium.width,stadium.height);
  c.setTransform(scale,0,0,scale,margin*scale,margin*scale);
  rect(c,v.aisle,-margin,-margin,W+margin*2,H+margin*2);
  if(prefs.crowd==='off') v.occupancy=0;
  grass(c,v,random(v.hostSeed));
  surround(c,v,random(v.seed),detail && prefs.crowd!=='low');
  return stadium;
}

// Project each support independently. The ripple follows the actual impact point.
export function drawGoalArt(c, project, x, dir, impact, shadows=true) {
  const near=H/2+3.66, far=H/2-3.66;
  const s=Math.abs(project(x+1,H/2)[0]-project(x,H/2)[0]);
  const t=impact?.time ?? 2;
  const point=(y,u,h) => {
    const k=project(x,y);
    const scale=project(x+1,y)[0]-k[0];
    const distance=Math.abs(y-(impact?.y??0));
    const wave= t<1.6 ? Math.sin(t*17-distance*1.65)*Math.exp(-t*3-distance*.64)*.89 : 0;
    return [k[0]+dir*scale*(u*(2.64-.30*h+wave)-h*.27),k[1]-scale*h*(1.93-u*.34)];
  };
  const tl=point(far,0,1),tr=point(far,1,1);
  const bl=point(near,0,1),br=point(near,1,1);
  const ft=point(far,0,0),fb=point(near,0,0),bt=point(far,1,0),bb=point(near,1,0);
  c.save();
  c.lineCap='round'; c.lineJoin='round';
  if(shadows) {
    c.save(); c.translate(s*.24,s*.27);
    shape(c,'#10213370',...ft,...bt,...bb,...fb);
    c.restore();
  }
  shape(c,'#43668192',...tr,...bt,...bb,...br);
  shape(c,'#8dbcdf69',...bl,...br,...bb,...fb);
  shape(c,'#a8cee04d',...tl,...tr,...br,...bl);
  c.strokeStyle='#edf8ff8a';
  c.lineWidth=Math.max(.56,s*.042);
  c.beginPath();
  for(let n=0;n<19;n++) {
    const y=far+(near-far)*n/18;
    c.moveTo(...point(y,0,1));
    c.lineTo(...point(y,1,1));
    c.lineTo(...point(y,1,0));
  }
  for(let n=1;n<7;n++) {
    const u=n/7;
    c.moveTo(...point(far,u,1));
    for(let i=1;i<=18;i++) c.lineTo(...point(far+(near-far)*i/18,u,1));
    c.lineTo(...point(near,u,0));
    c.moveTo(...point(far,1,u));
    for(let i=1;i<=18;i++) c.lineTo(...point(far+(near-far)*i/18,1,u));
    c.lineTo(...point(near,0,u));
  }
  c.stroke();
  line(c,'#b0d7dc',s*.095,...ft,...bt,...tr,...tl);
  line(c,'#c7e7ea',s*.11,...fb,...bb,...br,...bl);
  for(const [color,size] of [['#052531b5',.29],['#c4dbe3',.212],['#fbfff4',.134]])
    line(c,color,s*size,...ft,...tl,...bl,...fb);
  c.restore();
}

function flag(c,x,y,size,color,phase,small=false) {
  c.save();
  c.translate(x,y);
  c.scale(size,size);
  const sway=Math.cos(phase)*.31;
  line(c,'#101b276e',.12,0,0,.01,-2.36);
  line(c,'#f3f5ef',.064,0,0,.01,-2.38);
  const w=small ? 1:1.75,h=small?.62:1.06;
  shape(c,color,0,-2.37,w*.45,-2.37+sway,w,-2.43-sway*.5,
    w,-2.43+h-sway*.5,w*.45,-2.37+h+sway,0,-2.37+h);
  shape(c,'#14223d42',0,-2.37,w*.45,-2.37+sway,w*.45,-2.37+h+sway,0,-2.37+h);
  line(c,small?'#fe7330':'#fffcdd',h*.23,0,-2.37+h*.45,w*.45,-2.37+h*.45+sway,w,-2.43+h*.45-sway*.5);
  c.restore();
}

function crew(c,x,y,scale,job,motion,flagUp=false) {
  const media=job==='media', lino=job==='line', bib=job==='bib', steward=job==='steward';
  c.save();
  c.translate(x,y);
  c.scale(scale,scale);
  c.lineCap='round'; c.lineJoin='round';
  const skin='#cb895d';
  const step=Math.sin(motion)*.34, sway=Math.abs(step)*.28;
  const top=steward?'#ff9b27':media?'#5c759b':bib?'#fc5c3c':'#f8e422';
  oval(c,'#11233656',.05,.05,.79,.27);
  c.translate(0,-sway);
  for(const d of [-1,1]) {
    const stride=d*(.17+step);
    line(c,'#162238',.225,d*.18,-1,stride,-.51,stride+.10,-.1,stride+.25,-.1);
    line(c,media?'#314257':skin,.14,d*.18,-1,stride,-.6);
    const shoulder=d*.4;
    line(c,'#112136',.195,shoulder,-1.62,shoulder*1.4,-1.25,shoulder*1.32-step,-.98);
    line(c,skin,.145,shoulder,-1.62,shoulder*1.4,-1.25,shoulder*1.32-step,-.98);
  }
  rect(c,'#192439',-.39,-1.2,.78,.34);
  shape(c,'#101a23',-.52,-1.45,-.58,-1.83,-.21,-2.04,.21,-2.04,.58,-1.83,.52,-1.45,.40,-1.48,.39,-1.10,-.39,-1.10,-.40,-1.48);
  shape(c,top,-.45,-1.51,-.49,-1.79,-.21,-1.96,.21,-1.96,.49,-1.79,.45,-1.51,.34,-1.55,.32,-1.18,-.32,-1.18,-.34,-1.55);
  rect(c,'#fffdb9b3',-.38,-1.84,.77,.1);
  rect(c,'#161f3836',-.32,-1.32,.64,.15);
  rect(c,'#162135',.07,-1.66,.19,.16);
  oval(c,'#111821',0,-2.20,.33,.41);
  oval(c,skin,.025,-2.18,.266,.32);
  oval(c,'#201e2d',-.014,-2.37,.32,.217);
  rect(c,'#271d24',.17,-2.22,.063,.071);
  if(media) {
    rect(c,'#101624',-.66,-2.17,.77,.50);
    rect(c,'#e3eaec',-.91,-2.01,.54,.27);
    rect(c,'#151d2b',-.94,-2.06,.17,.37);
  }
  if(steward) rect(c,'#fff5b4',-.37,-1.47,.74,.15);
  if(lino) {
    c.translate(.526-step,-.98);
    if(flagUp) c.rotate(Math.PI);
    line(c,'#fafbf5',.061,0,0,.16,.9);
    rect(c,'#fb651b',.07,.26,.61,.62);
    rect(c,'#ffee29',.07,.26,.30,.31);
    rect(c,'#ffee29',.37,.57,.31,.31);
  }
  c.restore();
}

export function drawVenueLife(c,stadium,state,elapsed,project,camera,prefs={}) {
  const v=stadium.venue;
  if(!v || !v.flags) return;
  const eco=prefs.quality==='eco';
  const high=prefs.crowd!=='low' && !eco;
  const visible=(x,y,s)=> x>=-3*s && x<=camera.width+3*s && y>=-s && y<=camera.height+3*s;
  const actor=(x,y,job,scale=.7,phase=0,up=false) => {
    const [px,py]=project(x,y);
    if(visible(px,py,camera.scale)) crew(c,px,py,(project(x+1,y)[0]-px)*scale,job,phase,up);
  };
  const b=state.ball;
  const goal=b?.net;
  const tension=goal?1:b?.kind==='shot'?.56:.13;
  const t=elapsed*.001;
  c.save();
  if(prefs.crowd!=='off' && v.occupancy>0) {
    for(const [x,y,tint,i] of v.flags) {
      const [px,py]=project(x,y);
      if(visible(px,py,camera.scale)) flag(c,px,py,(project(x+1,y)[0]-px)*1.23,tint,i+t*(3+tension*3));
    }
    if(high) for(const [x,y,tint] of v.cheers) {
      const [px,py]=project(x,y);
      if(!visible(px,py,camera.scale)) continue;
      const s=project(x+1,y)[0]-px;
      const jump=Math.sin(t*8+y+x)*tension;
      const cy=py-s*(.89+jump*.4);
      line(c,'#101626',s*.25,px-.47*s,cy,px+.47*s,cy);
      line(c,tint,s*.157,px-.47*s,cy,px+.47*s,cy);
      line(c,'#fff5ce',s*.06,px-.47*s,cy-.025*s,px+.47*s,cy-.025*s);
    }
  }
  for(const x of [0,W]) for(const y of [0,H]) {
    const [px,py]=project(x,y);
    if(visible(px,py,camera.scale)) flag(c,px,py,(project(x+1,y)[0]-px)*.82,'#fcee4e',t*4,true);
  }
  for(const d of [-1,1]) {
    const x=d>0?W:0;
    const [px,py]=project(x,H/2);
    if(px>=-10*camera.scale && px<camera.width+10*camera.scale && py>=-9*camera.scale && py<camera.height+9*camera.scale)
      drawGoalArt(c,project,x,d,goal?.from===x ? goal:null,prefs.shadows!==false);
    if(!state.practice) {
      for(const offset of [7,21,-7,-21]) actor(x+d*2.82,H/2+offset,'media',.62);
      for(const offset of [-13,-26,13,26]) actor(x+d*2.31,H/2+offset,'steward',.68);
      for(const xx of [8,33,W-33,W-8]) actor(xx,d<0?-1.1:H+1.6,'steward',.65);
      const warmup=W/2+d*(25+Math.sin(t*.58)*6);
      for(let k=0;k<3;k++) actor(warmup+k*1.36,-4.58,'bib',.69,t*8+k*.9);
    }
  }
  if(b && !state.practice) {
    const offside=state.episode?.outcome==='offside' || state.episode?.restart?.kind==='offside';
    const old=stadium.official ?? {x:W/2,y:H/2,time:elapsed};
    const dt=clamp((elapsed-old.time)/1000,0,.08);
    const gx=clamp(W/2+(b.x-W/2)*.74,16,W-16);
    const gy=clamp(H/2+(b.y-H/2)*.58+7*Math.cos(gx/21),11,H-11);
    const dist=Math.hypot(gx-old.x,gy-old.y);
    const follow=dist ? Math.min(1,dt*6.92/dist) : 0;
    old.x+=(gx-old.x)*follow; old.y+=(gy-old.y)*follow; old.time=elapsed;
    stadium.official=old;
    const near=Math.hypot(old.x-b.x,old.y-b.y)<3 ||
      state.players?.some(p=>Math.abs(p.x-old.x)<1.9 && Math.abs(p.y-old.y)<3.1);
    if(near) c.globalAlpha=.26;
    actor(old.x,old.y,'ref',.86,dist>1?t*11:0);
    c.globalAlpha=1;
    for(const d of [-1,1]) {
      const anchor=d<0?W*.25:W*.75;
      const x=clamp(b.x*.8+anchor*.2,d<0 ? 1:W/2,d<0 ? W/2:W-1);
      actor(x,d<0?-1.11:H+1.29,'line',.78,Math.abs(b.vx??0)>1 ? t*8:0,offside);
    }
  }
  c.restore();
}

export function drawWeather(c,stadium,elapsed,camera,prefs={}) {
  const weather=stadium.venue?.weather;
  if(weather!=='snow' && weather!=='rain') return;
  const snow=weather==='snow';
  const {width:w,height:h}=camera;
  const count=Math.floor(clamp(w*h/4800,60,280)*(prefs.quality==='eco'?.45:1));
  c.save();
  const t=elapsed*.001;
  c.lineWidth=1.13;
  c.strokeStyle='#d5efff65';
  c.fillStyle='#fffdedce';
  c.beginPath();
  for(let i=0;i<count;i++) {
    const drift = snow ? (Math.sin(t*1.5+i)*9+t*42) : t*117;
    const x=((i*385.73+drift+33)%(w+38))-19;
    const y=((i*153.16+t*(snow?112:785)*(1+(i%7)*.047))%(h+30))-15;
    if(snow) {
      const r=.78+(i%4)*.35;
      c.moveTo(x+r,y);
      c.arc(x,y,r,0,TAU);
    } else {
      c.moveTo(x,y);
      c.lineTo(x+2.25,y+11+i%6);
    }
  }
  if(snow) c.fill(); else c.stroke();
  c.restore();
}
