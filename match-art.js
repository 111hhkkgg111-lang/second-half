// Orthographic character rig. Units are multiples of actor radius, origin between the boots.
// Painted components rotate with the camera-facing skeleton. The visual state never alters a save.
const INK = '#111c2a';
const PI = Math.PI;
const TAU = PI * 2;
const clamp = (n, a, b) => Math.min(b, Math.max(a, n));
const lerp = (a, b, t) => a + (b - a) * t;
const valid = value => /^#[0-9a-f]{6}$/i.test(value);
const colors = new Map();
const portraits = new Map();
const shirts = new Map();
const kits = new Map();
const BOOTS = { white:'#f6fff3', lime:'#c4ff24', red:'#ff382f' };
const skinTones = ['#faaf77','#f7bc90','#cf875c','#915536','#763e2a','#bc6c40'];
const hairTones = ['#402618','#291921','#462d21','#ad6527','#1b1921','#dbaf6d','#292030'];

function shade(color, light) {
  const key = color + light;
  const cached = colors.get(key);
  if (cached) return cached;
  const value = Number.parseInt(color.slice(1),16);
  const target = light > 0 ? [255,251,231] : [5,13,35];
  const result = 'rgb(' + target.map((to,i) => Math.round(lerp(value >> (16-i*8) & 255,to,Math.abs(light)))).join(',') + ')';
  if (colors.size > 768) colors.clear();
  colors.set(key,result);
  return result;
}

function kitPalette(kit, goalkeeper) {
  const color = goalkeeper ? '#ffae28' : valid(kit) ? kit : '#265bd4';
  if (kits.has(color)) return kits.get(color);
  const value = Number.parseInt(color.slice(1),16);
  const light = (value >> 16)*.21 + (value >> 8 & 255)*.72 + (value & 255)*.07 > 160;
  const kitStyle = {
    base:color, shade:shade(color,-.40), deep:shade(color,-.64),
    fill:shade(color,.10), glint:shade(color,.60), mid:shade(color,.31),
    trim:light ? '#1c3455' : '#f7fbff',
    shorts:light ? '#1c2a47' : shade(color,-.58),
    seam:light ? '#435678' : shade(color,-.28),
    socks:light ? '#f3f9ff' : shade(color,.13),
    pattern:value % 4, light,
  };
  if (kits.size > 36) kits.clear();
  kits.set(color,kitStyle);
  return kitStyle;
}

function oval(ctx, x, y, rx, ry, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.ellipse(x,y,rx,ry,0,0,TAU);
  ctx.fill();
}

function pointPath(ctx, points) {
  ctx.beginPath();
  ctx.moveTo(points[0], points[1]);
  for (let i=2; i<points.length; i+=2) ctx.lineTo(points[i],points[i+1]);
}
function strokes(ctx,color,width,points) {
  ctx.strokeStyle=color;
  ctx.lineWidth=width;
  pointPath(ctx,points);
  ctx.stroke();
}
function polygon(ctx,color,points) {
  pointPath(ctx,points);
  ctx.closePath();
  ctx.fillStyle=color;
  ctx.fill();
}

function surface(size, painter) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const pen = canvas.getContext('2d');
  pen.lineCap = pen.lineJoin = 'round';
  pen.translate(size/2,size/2);
  painter(pen);
  return canvas;
}

// Keep bitmap memory bounded even across long careers with many kit/face variations.
function remember(cache,key,sprite,limit) {
  if (cache.size >= limit) {
    const oldest = cache.keys().next().value;
    cache.get(oldest).width = 1;
    cache.delete(oldest);
  }
  cache.set(key,sprite);
  return sprite;
}

function portrait(skin,hair,cut,beard,heading) {
  const frame = Math.round(heading * 8 / PI) & 15;
  const key = skin + hair + ':' + cut + ':' + beard + ':' + frame;
  if (portraits.has(key)) return portraits.get(key);
  const forward = Math.sin(frame*PI/8);
  const side = Math.cos(frame*PI/8);
  const inkHair = shade(hair,-.47), glow = shade(hair,.33);
  const warm = shade(skin,-.28), lit = shade(skin,.35);
  const texture = surface(92, c => {
    c.scale(64,64);
    // Ear, jaw, temple and cheekbones. Face is turned toward play independently of the chest.
    const chin = side*.12;
    const cheek = side*.058;
    const face = c.createLinearGradient(-.36,-.30,.26,.31);
    face.addColorStop(0,lit);
    face.addColorStop(.64,skin);
    face.addColorStop(1,warm);
    c.beginPath();
    c.moveTo(-.39,-.07);
    c.bezierCurveTo(-.37,-.56,.36,-.57,.385,-.06);
    c.lineTo(.35+cheek,.18);
    c.lineTo(chin+.17,.395);
    c.quadraticCurveTo(chin,.48,chin-.17,.396);
    c.lineTo(cheek-.35,.20);
    c.closePath();
    c.strokeStyle=INK;
    c.lineWidth=.09;
    c.stroke();
    c.fillStyle=face;
    c.fill();
    if (forward>=-.46) {
      const fx=side*.28, fy=.045+forward*.064;
      if (beard>0) {
        polygon(c,beard===2 ? inkHair : shade(skin,-.48),[
          -.35+cheek,.055,-.26+cheek,.22,fx,.30,.27+cheek,.21,.35+cheek,.055,
          .335+cheek,.24,chin+.135,.436,chin-.158,.426,-.35+cheek,.244
        ]);
      }
      for (const sign of [-1,1]) {
        if (sign*side > .80 && forward<.72) continue;
        const x=fx+sign*.146*(.55+forward*.45), y=fy+.012*sign*side;
        strokes(c,inkHair,.040,[x-sign*.046,y-.032,x+sign*.07,y-.061]);
        oval(c,x,y+.033,.053,.046,'#fff5da');
        oval(c,x+side*.022,y+.032,.031,.047,INK);
      }
      const nx = side*.354, ny = fy+.095;
      polygon(c,warm,[nx-.028,ny-.06,nx-.048,ny+.015,nx+.05,ny+.015]);
      oval(c,nx,ny-.025,.037,.044,lit);
      strokes(c,'#472526',.032,[fx-.066,fy+.202,fx+.050,fy+.197]);
    }
    const bx=-side*.07, by=-.135-forward*.071;
    oval(c,bx,by,.383,.333,inkHair);
    if (forward<.01) oval(c,bx,by+.116,.375,.327,inkHair);
    if (forward<-.46) {
      oval(c,bx,by+.186,.359,.302,inkHair);
      polygon(c,inkHair,[bx-.3,by+.19,bx+.3,by+.19,bx+.20,by+.475,bx-.22,by+.475]);
    }
    // Establish a temple on the side profile so the actor's gaze is legible even at 20 px.
    if (Math.abs(side)>.35) oval(c,-side*.27,.088,.101,.117,warm);
    if (Math.abs(side)>.35) oval(c,-side*.263,.068,.084,.093,skin);
    const top = by-.17;
    if (cut===1) {
      // Tight curls with a temple fade.
      for (let i=0;i<8;i++) {
        const a=PI+i*PI/7, x=bx+.324*Math.cos(a), y=top+.196*Math.sin(a);
        oval(c,x,y,.125,.139,INK);
      }
      for (let i=0;i<8;i++) {
        const a=PI+i*PI/7, x=bx+.324*Math.cos(a), y=top+.196*Math.sin(a);
        oval(c,x,y,.102,.107,hair);
        oval(c,x-.021,y-.051,.050,.029,glow);
      }
      oval(c,bx,top+.018,.331,.164,hair);
    } else if (cut===2) {
      const quiff=[bx-.353,top+.14,bx-.382,top-.168,bx-.29,top-.10,
        bx-.26,top-.27,bx-.14,top-.198,bx+.29,top-.30,bx+.32,top-.19,
        bx+.412,top-.208,bx+.364,top+.036,bx+.05,top+.187];
      strokes(c,INK,.069,quiff);
      polygon(c,hair,quiff);
      polygon(c,glow,[bx-.345,top-.098,bx-.13,top-.117,bx+.247,top-.244,bx+.069,top-.046,bx-.09,top+.022]);
    } else {
      oval(c,bx-.018,by-.081,.347,.216,cut===3 ? shade(hair,.09) : hair);
      if (cut===4) {
        oval(c,-side*.342,by-.235,.215,.194,INK);
        oval(c,-side*.342,by-.235,.175,.157,hair);
        strokes(c,glow,.04,[-side*.34-.117,by-.271,-side*.34-.058,by-.345,-side*.34+.011,by-.356]);
      }
      strokes(c,glow,.046,[bx-.275,by-.17,bx-.163,by-.246,bx+.023,by-.278]);
      if (cut!==3) {
        polygon(c,hair,[bx-.32,top-.035,bx-.277,top-.206,bx+.025,top-.18,bx+.285,top-.113,bx+.21,top+.08,bx-.177,top+.035]);
        polygon(c,glow,[bx-.28,top-.062,bx-.225,top-.132,bx+.094,top-.127,bx-.067,top-.05]);
      }
    }
  });
  return remember(portraits,key,texture,280);
}

function shirtTexture(style,heading,number) {
  const sector = Math.round(heading*8/PI)&15;
  const dx = Math.cos(sector*PI/8), dy = Math.sin(sector*PI/8);
  const back = dy < -.27;
  const key = style.base+':'+sector+':'+(back?number:0);
  if (shirts.has(key)) return shirts.get(key);
  const texture = surface(120,c=>{
    c.scale(75,75);
    c.translate(0,-.45);
    const w=.34+Math.abs(dy)*.149;
    c.beginPath();
    c.moveTo(-w,.047);
    c.quadraticCurveTo(-.34,-.03,-.05,-.067);
    c.quadraticCurveTo(.32,-.054,w,.038);
    c.lineTo(w-.091,.84);
    c.quadraticCurveTo(.08,.982,-w+.087,.86);
    c.closePath();
    c.lineWidth=.091;
    c.strokeStyle=INK;
    c.stroke();
    const g=c.createLinearGradient(-w,.09,w,.45);
    g.addColorStop(0,style.glint);
    g.addColorStop(.22,style.fill);
    g.addColorStop(.67,style.base);
    g.addColorStop(1,style.shade);
    c.fillStyle=g;
    c.fill();
    c.clip();
    // Panelling and folds wrapped to the current torso aspect.
    polygon(c,style.shade,[.86*w,.1,w+.04,.07,w,.91,w-.30,.89,w-.175,.72,w-.195,.40]);
    polygon(c,style.shade,[-w+.04,.87,-w+.105,.70,.14,.805,-.135,.811,.27,.87]);
    polygon(c,style.mid,[-w+.062,.63,-.17,.71,.097,.707,-.247,.775]);
    if (back) {
      const sx=-dx*.15;
      c.fillStyle=style.trim;
      c.textBaseline='middle';
      c.textAlign='center';
      c.font='900 .505px Arial, sans-serif';
      if (number) c.fillText(String(number),sx,.49,.59);
      strokes(c,style.trim,.04,[sx-.157,.168,sx+.157,.168]);
    } else if (dy>.10) {
      const mid = dx*.182;
      if (style.pattern===0 || style.pattern===2) {
        c.globalAlpha=.38;
        polygon(c,style.trim,[-w,.18,-w,.328,w,.62,w,.459]);
        c.globalAlpha=1;
      } else if (style.pattern===1) {
        c.globalAlpha=.26;
        polygon(c,style.trim,[mid-.09,.02,mid+.103,.04,mid+.08,.82,mid-.08,.79]);
        c.globalAlpha=1;
      }
      polygon(c,style.trim,[mid+.074,.174,mid+.222,.174,mid+.20,.278,mid+.159,.315,mid+.101,.263]);
      polygon(c,style.base,[mid+.10,.20,mid+.191,.20,mid+.145,.268]);
      strokes(c,style.trim,.028,[mid-.255,.259,mid-.173,.23,mid-.153,.206]);
      polygon(c,style.trim,[mid-.208,.465,mid-.078,.390,mid-.094,.481,mid+.122,.390,mid+.078,.488,mid+.236,.413,mid+.144,.552,mid-.154,.549]);
    }
    const v=dx*.18;
    strokes(c,style.trim,.084,[v-.205,-.038,v,.123,v+.196,-.042]);
    strokes(c,style.deep,.052,[v-.169,-.027,v,.069,v+.155,-.028]);
    strokes(c,style.trim,.045,[-w,.067,-.305,.026,-.175,.009]);
    strokes(c,style.trim,.043,[w,.066,.328,.017,.212,.002]);
  });
  return remember(shirts,key,texture,132);
}

function bodyMotion(kind,pose,pace,phase,time,goalkeeper,carrying) {
  const t=pose?.duration ? clamp(1-pose.time/pose.duration,0,1) : 0;
  const decay=(1-t)*(1-t);
  const mid=Math.sin(t*PI);
  const shift=Math.cos(phase);
  const planted=goalkeeper && !carrying;
  const stance={
    bob:.024*Math.sin(time)+Math.cos(2*phase)*.063*pace,
    crouch:planted ? .20 : .053*pace,
    lean:planted ? .11 : .024+pace*pace*.39,
    sway:shift*.078*pace, reach:planted ? .43 : .065, arc:0,
    rotation:0, lift:0, spread:planted ? .48 : .244-pace*.084,
    legX:0, legZ:0, swing:0, hold:0, bend:0,
  };
  if (kind==='plant') {
    Object.assign(stance,{legX:-.85,legZ:.65,hold:1,crouch:.188,reach:.68,lean:.16,sway:-.171});
  } else if (kind==='kick' || kind==='volley') {
    const power=pose?.action==='shot' || pose?.action==='cross' || kind==='volley';
    const swing=decay+mid*.81;
    const airborne=kind==='volley';
    Object.assign(stance,{legX:.57+mid*(power?.63:.36),legZ:airborne?1.31+mid*.26:mid*(power?.87:.42),
      hold:Math.min(1,swing*1.45),lean:(airborne?-.235:.21)*swing,
      sway:-.125*swing,reach:swing*(power?.71:.36),arc:swing*(power?.44:.25),lift:airborne?.166*mid:0});
  } else if (kind==='turn' || kind==='feint') {
    const turn=(pose.side||1)*(kind==='turn'?decay:Math.sin(t*TAU));
    Object.assign(stance,{spread:.436,crouch:.21,lean:.12,sway:turn*.365,reach:.59,legX:.345,hold:.52});
  } else if (kind==='stumble') {
    const brace=(pose.side||1)*mid;
    Object.assign(stance,{spread:.41,crouch:.38*mid,lean:-.22*mid,sway:brace*.19,reach:.34*mid,
      legX:-.31*mid,legZ:.14*mid,hold:.42*mid,rotation:brace*.09});
  } else if (kind==='trap' || kind==='poor-touch') {
    const poor=kind==='poor-touch';
    Object.assign(stance,{legX:poor?.796:.518,legZ:.11,hold:decay,lean:(poor?.50:-.083)*decay,
      sway:(poor?.22:.07)*decay,crouch:.137*decay,reach:decay*(poor?.632:.31)});
  } else if (kind==='tackle' || kind==='slide') {
    const sliding=kind==='slide', lunge=Math.min(1,1.56*(1-t));
    Object.assign(stance,{legX:1.04,legZ:.023,hold:lunge,spread:.335,reach:.49,arc:.16,
      lean:(sliding?-.402:.415)*lunge,crouch:(sliding?.83:.44)*lunge,bend:sliding?.955*lunge:0});
  } else if (kind==='fall') {
    Object.assign(stance,{rotation:(pose.side||1)*1.41*mid,crouch:.98*mid,reach:mid*.68});
  } else if (kind==='save' || kind==='parry') {
    const dive=(pose.side||1)*Math.pow(1-t,.52);
    Object.assign(stance,{rotation:dive*1.12,crouch:Math.abs(dive)*.65,arc:1.51*Math.abs(dive),reach:.2,lift:.185*decay});
  } else if (kind==='header') {
    Object.assign(stance,{arc:.59,reach:.58,lean:.45*decay-.14*mid,lift:.395*(decay+mid*.715),crouch:.18*mid});
  } else if (kind==='celebrate') {
    Object.assign(stance,{arc:1.83+Math.sin(time*1.2)*.13,reach:.325,spread:.36,lift:Math.abs(Math.sin(time*1.35))*.32});
  } else if (kind==='throw' || kind==='miss') {
    Object.assign(stance,{reach:.468,arc:1.42,lean:kind==='throw'?.32*decay:.123,fold:kind==='miss'?1:0});
  }
  return stance;
}

// The supporting boot moves opposite to the athlete by exactly the travel for that
// stride. On recovery it comes forward in an arc, passing underneath the hip.
function gait(phase,pace,speed,scale) {
  const u=(phase/TAU)%1;
  const ground=.50-.139*pace;
  const stride=Math.min(2.36,.6+speed*.22)*scale;
  const strength=clamp(speed/.82,0,1);
  const t=Math.max(0,(u-ground)/(1-ground));
  const arc=Math.sin(PI*t);
  const step=u<=ground ? (ground-u*2) : ground*(2*t*t*(3-2*t)-1);
  return [step*stride*strength,arc*(.10+pace*.57)*(1.33-t*.77)*strength];
}

function identity(id) {
  let hash=33;
  for (let n=0;n<id.length;n++) hash=(Math.imul(hash,31)+id.charCodeAt(n))>>>0;
  return hash;
}

function leg(ctx,style,skin,boot,limb,near,shape,detail) {
  const {hip,knee,heel,toe} = limb;
  const hemX=lerp(hip[0],knee[0],.66);
  const hemY=lerp(hip[1],knee[1],.66);
  const topX=lerp(knee[0],heel[0],.19);
  const topY=lerp(knee[1],heel[1],.19);
  const thigh=.292*shape;
  strokes(ctx,INK,thigh+.067,[...hip,...knee]);
  strokes(ctx,INK,.213*shape+.068,[...knee,...heel]);
  strokes(ctx,near?skin:shade(skin,-.28),.233*shape,[hemX,hemY,...knee,topX,topY]);
  strokes(ctx,near?style.shorts:style.deep,thigh,[...hip,hemX,hemY]);
  if (detail) strokes(ctx,style.seam,.088,[hip[0]-.063,hip[1],hemX-.054,hemY]);
  strokes(ctx,near?style.socks:style.shade,.208*shape,[topX,topY,...heel]);
  if (detail) {
    const nx=knee[0]-heel[0], ny=knee[1]-heel[1];
    const scale=.093/Math.max(.09,Math.hypot(nx,ny));
    strokes(ctx,style.trim,.058,[topX+ny*scale,topY-nx*scale,topX-ny*scale,topY+nx*scale]);
    if (near) strokes(ctx,style.glint,.042,[topX-.057,topY+.056,lerp(topX,heel[0],.76)-.059,lerp(topY,heel[1],.76)]);
  }
  // Sole, toe, instep, laces. Boot direction is projected independently from the knee.
  const path = [...heel,...toe];
  strokes(ctx,INK,.265,path);
  strokes(ctx,boot,.194,path);
  if (detail) {
    strokes(ctx,'#ffffff82',.047,[heel[0]-.023,heel[1]-.042,lerp(heel[0],toe[0],.77),lerp(heel[1],toe[1],.77)-.038]);
    strokes(ctx,'#12162e9c',.037,[heel[0],heel[1]+.077,toe[0],toe[1]+.074]);
  }
}

function arm(ctx,style,skin,hand,sleeve,arm,near,detail) {
  const {shoulder,elbow,fist,band}=arm;
  const cuffX=lerp(shoulder[0],elbow[0],.58);
  const cuffY=lerp(shoulder[1],elbow[1],.58);
  const surface=near?skin:shade(skin,-.26);
  strokes(ctx,INK,.273,[...shoulder,...elbow,...fist]);
  strokes(ctx,sleeve?style.shade:surface,.193,[cuffX,cuffY,...elbow,...fist]);
  strokes(ctx,INK,.352,[...shoulder,cuffX,cuffY]);
  strokes(ctx,near?style.fill:style.shade,.276,[...shoulder,cuffX,cuffY]);
  if (detail) {
    const dx=cuffX-shoulder[0], dy=cuffY-shoulder[1];
    const sc=.123/Math.max(.08,Math.hypot(dx,dy));
    strokes(ctx,band?'#f7d61d':style.trim,band?.12:.049,[cuffX-dy*sc,cuffY+dx*sc,cuffX+dy*sc,cuffY-dx*sc]);
    strokes(ctx,style.glint,.055,[shoulder[0]-.069,shoulder[1]-.06,shoulder[0]+dx*.5-.069,shoulder[1]+dy*.5-.053]);
    if (!sleeve && near) strokes(ctx,shade(skin,.41),.055,[elbow[0]-.037,elbow[1]-.056,fist[0]-.047,fist[1]-.037]);
  }
  if (hand==='tape') strokes(ctx,'#faf9ef',.199,[lerp(elbow[0],fist[0],.59),lerp(elbow[1],fist[1],.59),...fist]);
  const glove=hand==='keeper';
  oval(ctx,...fist,glove?.174:.124,glove?.183:.132,INK);
  oval(ctx,...fist,glove?.136:.093,glove?.146:.101,glove?'#fff9e3':hand==='gloves'?'#24314d':surface);
  if (glove) strokes(ctx,style.deep,.052,[fist[0]-.093,fist[1],fist[0]+.097,fist[1]+.034]);
}

export function drawPlayerSprite(ctx,{
  x,y,r,heading=0,speed=0,elapsed=0,number=0,kit,skin,goalkeeper=false,pose,
  bootStyle,foot,controlled=false,carriesBall=false,side,athlete,profile,ball,shadows=true,
  scale=r,tilt=.68,sprinting=false,
}) {
  const style=kitPalette(kit,goalkeeper);
  const seed=identity(String(athlete?.id || side+':'+number));
  const body=profile || {};
  const legacy=controlled && body.appearance!=null;
  const tone=valid(body.skin)?body.skin:legacy?skinTones[[1,2,4][body.appearance]]||skinTones[1]:
    athlete?skinTones[seed%6]:valid(skin)?skin:skinTones[seed%6];
  const cut=Number(body.hair ?? (legacy?[0,2,1][body.appearance]:null) ?? ((seed>>>8)%5));
  const hair=valid(body.hairColor)?body.hairColor:hairTones[(seed>>>5)%7];
  const beard=Number(body.beard??(seed%8<3?1+seed%2:0));
  const boot=BOOTS[bootStyle] || (valid(body.bootColor)?body.bootColor:controlled?'#ff8b38':
    ['#f4fcf6','#263348','#acd9ef','#ff7b55','#2c3141','#fee271'][(seed>>>6)%6]);
  const height=clamp(Number(body.height || 173+seed%21)/182,.90,1.10);
  const shape=clamp((body.build==='strong'?1.105:body.build==='slim'?.914:1)+
    ((body.weight || 68+(seed>>>3)%20)-76)*.004,.86,1.18);
  const detail=r>=12;
  const direction=foot==='left'?-1:1;
  const kind=pose?.kind || pose;
  const pace=clamp(speed/8+(sprinting?.075:0),0,1);
  const time=.004*elapsed+(seed%19);
  const phase=Number.isFinite(athlete?.stride)?athlete.stride:time*(1.9+1.6*pace);
  const stance=bodyMotion(kind,pose,pace,phase,time,goalkeeper,carriesBall);
  const stepX=speed>.25 && athlete?athlete.vx/speed:Math.cos(heading);
  const stepY=speed>.25 && athlete?athlete.vy/speed:Math.sin(heading);
  const dx=Math.cos(heading), dy=Math.sin(heading);
  const look=ball && athlete && !carriesBall ? Math.atan2(ball.y-athlete.y,ball.x-athlete.x):heading;
  const gazeDelta=Math.atan2(Math.sin(look-heading),Math.cos(look-heading));
  const gaze=heading+clamp(gazeDelta,-.78,.78)*(1-.47*pace);
  const bend=stance.crouch+stance.bob;
  const ground=clamp(scale/r,.56,1.48);
  const waist=-1.24*height+bend;
  const torsoTop=waist-.875*height+dy*stance.lean*.32;
  const sway=stance.sway;
  const shoulderX=dx*stance.lean+sway;
  const chestHeading=heading+Math.cos(phase)*pace*.16;
  const facingX=Math.cos(chestHeading);
  const facingY=Math.sin(chestHeading);
  const offset=pace*.06;
  const joint=(sign)=>{
    const active=direction===sign;
    const [stride,lift]=gait(phase+(sign>0 ? PI : 0),pace,speed,ground);
    const pin=active?stance.hold:0;
    const step=lerp(stride,stance.legX,pin);
    const rise=lerp(lift,stance.legZ,pin);
    const side=sign*(stance.spread+.05*(1-pace));
    const hx=-dy*sign*.177*shape+sway*.22;
    const hy=waist+dx*sign*.056;
    const slide=stance.bend*(active?1:.73);
    let ankleX=lerp(stepX,dx,pin)*step-dy*side+dx*slide*.36;
    let ankleY=(lerp(stepY,dy,pin)*step+dx*side)*tilt-rise-.105;
    if (carriesBall && athlete && ball && active && !goalkeeper && pin<.7) {
      // Meet the touch on the forward step. The free foot stays on its own cycle.
      const reach=clamp((step+.14)*1.12+.72*(1-clamp(speed/2,0,1)),0,1);
      const bx=(ball.x-athlete.x)*ground, by=(ball.y-athlete.y)*ground*tilt;
      ankleX=lerp(ankleX,clamp(bx-dx*.43-dy*.079,-.85,.85),reach);
      ankleY=lerp(ankleY,clamp(by-dy*.29-.075,-.69,.55),reach);
    }
    const flex=.073+pace*.167+rise*.348+stance.crouch*.33;
    const knee=[(ankleX+hx)*.50+dx*flex-dy*sign*.046,
      (ankleY+hy)*.50+dy*flex*.5-Math.max(0,step)*.146-rise*.129];
    const toe=[ankleX+dx*.234-dy*sign*.053,ankleY+dy*.108+dx*sign*.028+.026+lift*.16*(step<0?1:0)];
    // Shoulder counter-rotation and bent elbows. Raise hands on throws, headers and dives.
    const away=-facingY*sign;
    const onScreen=away/(Math.abs(away)||1);
    const raised=stance.arc;
    const spread=.422*shape;
    const shoulder=[shoulderX+away*spread,torsoTop+.109+facingX*sign*.108];
    const armStep=-step*.58;
    const back=armStep-.13*pace;
    const elbow=[shoulder[0]+away*(.096+stance.reach*.48)+dx*back,
      shoulder[1]+.402+dy*back*.43-raised*.42-stance.reach*.261];
    const fist=[elbow[0]+away*(.09+stance.reach*.446-raised*.102)+dx*(armStep*.40+.31*pace+.064),
      elbow[1]+.367-.322*pace-Math.max(0,armStep)*.51+dy*armStep*.29-raised*.493-stance.reach*.177];
    if (stance.fold) {
      fist[0]=shoulderX+onScreen*.38;
      fist[1]=torsoTop-.59;
    }
    return {hip:[hx,hy],knee,heel:[ankleX,ankleY],toe,shoulder,elbow,fist,band:sign===-1 && !!body.captain};
  };
  const a=joint(-1), b=joint(1);
  const far=dx>=0?a:b;
  const near=dx>=0?b:a;
  const hand=goalkeeper?'keeper':body.accessory;
  const sleeve=goalkeeper || body.accessory==='sleeve';
  ctx.save();
  ctx.translate(x,y);
  ctx.scale(r,r);
  ctx.lineCap=ctx.lineJoin='round';
  if (shadows!==false && shadows!=='off') {
    // Contact shadows at the boots and a wider soft cast in the direction of the stands.
    ctx.save();
    ctx.transform(1,.27,-.32,1,.43,.115);
    oval(ctx,.135,.014,1.10,.357,'#07233630');
    oval(ctx,.122,.014,.963,.305,'#07193336');
    ctx.restore();
    for (const leg of [a,b]) oval(ctx,leg.heel[0]+.087,Math.max(-.206,leg.heel[1]+.142),.309,.119,'#06172e4f');
  }
  ctx.translate(0,-stance.lift);
  if (stance.rotation) {
    ctx.translate(0,waist);
    ctx.rotate(stance.rotation);
    ctx.translate(0,-waist);
  }
  leg(ctx,style,tone,boot,far,false,shape,detail);
  leg(ctx,style,tone,boot,near,true,shape,detail);
  arm(ctx,style,tone,hand,sleeve,far,false,detail);
  if (Math.abs(dx)<.39) arm(ctx,style,tone,hand,sleeve,near,true,detail);
  const waistWidth=shape*(.327+Math.abs(dy)*.103);
  oval(ctx,sway*.22,waist+.025,waistWidth,.221,INK);
  oval(ctx,sway*.22,waist+.038,waistWidth-.044,.174,style.shorts);
  ctx.save();
  ctx.transform(shape,0,(sway*.22-shoulderX)*1.08,(waist-torsoTop)/.87,shoulderX,torsoTop);
  ctx.drawImage(shirtTexture(style,chestHeading,number),-.8,-.35,1.6,1.6);
  ctx.restore();
  if (Math.abs(dx)>=.39) arm(ctx,style,tone,hand,sleeve,near,true,detail);
  const neck=shoulderX+dx*(.077+offset);
  const headY=torsoTop-.416+dy*.077;
  strokes(ctx,INK,.331,[shoulderX,torsoTop-.019,neck,headY+.185]);
  strokes(ctx,shade(tone,-.28),.255,[shoulderX,torsoTop-.019,neck,headY+.185]);
  ctx.drawImage(portrait(tone,hair,cut,beard,gaze),neck+dx*.036-.719,headY-.719,1.438,1.438);
  ctx.restore();
}

let panels, gloss;

function football() {
  // A five-point cut on a white sphere. Highlights stay aligned to the lights as the panels roll.
  panels=surface(96,c=>{
    c.scale(40,40);
    oval(c,0,0,1.105,1.105,'#102236');
    oval(c,0,0,1,1,'#fbfff7');
    c.clip();
    for (let n=0;n<5;n++) {
      c.rotate(TAU/5);
      strokes(c,'#8199ac',.043,[0,-.322,0,-.674]);
      polygon(c,INK,[-.259,-1.03,-.198,-.73,.014,-.591,.254,-.728,.242,-1.028]);
      polygon(c,'#18aada',[-.237,-.91,-.153,-.736,.014,-.625,.078,-.686,-.102,-.83]);
      strokes(c,'#859ca5',.026,[.253,-.739,.602,-.725]);
    }
    polygon(c,'#152438',[0,-.366,.344,-.113,.216,.297,-.21,.298,-.347,-.116]);
    polygon(c,'#245274',[0,-.303,.193,-.17,-.248,-.057]);
  });
  gloss=surface(96,c=>{
    c.scale(40,40);
    const shine=c.createRadialGradient(-.36,-.45,.055,.049,.043,1.029);
    shine.addColorStop(0,'#ffffff8f');
    shine.addColorStop(.38,'#ffffff00');
    shine.addColorStop(.67,'#8dc6ef08');
    shine.addColorStop(1,'#00235e8c');
    oval(c,0,0,1.02,1.02,shine);
    oval(c,-.402,-.513,.117,.077,'#ffffff94');
  });
}

export function drawBallSprite(ctx,{x,y,r,z=0,spin=0,vx=0,vy=0,speed,age}) {
  if (!panels) football();
  const lift=Math.max(0,z);
  const high=Math.min(1,lift/(r*4));
  const speedAbs=speed??Math.hypot(vx,vy);
  const turn=Number.isFinite(age) ? age*Math.min(20,speedAbs*2.7)*(vx<0?-1:1) : spin;
  ctx.save();
  ctx.globalAlpha*=1-high*.56;
  oval(ctx,x+r*(.29+high*.77),y+r*.505,r*(1.23+high*.22),r*(.616+high*.27),'#0c1a28a1');
  if (high<.34) oval(ctx,x+r*.13,y+r*.48,r*.91,r*.471,'#061429b8');
  ctx.restore();
  const d=r*(1.2+high*.085);
  ctx.save();
  ctx.translate(x,y-lift);
  ctx.rotate(turn);
  ctx.drawImage(panels,-d,-d,d*2,d*2);
  ctx.rotate(-turn);
  ctx.drawImage(gloss,-d,-d,d*2,d*2);
  ctx.restore();
}
