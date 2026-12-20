// The stadium is a single cached texture. Invert the pinhole projection per
// horizontal band so the white lines and the players share world coordinates.
import { W,H,ACTIVE_ID } from './match.js';
const clamp = (x,lo,hi) => Math.min(hi,Math.max(lo,x));
const lenses = {
  dynamic:[.64,.285,37], broadcast:[.55,.36,52], close:[.62,.31,28],
  tactical:[.87,.08,83], classic:[.81,0,45],
};
export function depth(camera,y) {
  return 1 / Math.max(.45,1-(y-camera.y)*camera.scale*camera.tilt*camera.perspective/camera.height);
}
export function fieldToScreen(c,x,y) {
  const scale = c.scale*depth(c,y);
  return [c.width*.5+(x-c.x)*scale,c.height*.5+(y-c.y)*c.tilt*scale];
}
export function projectTurf(ctx,stadium,c) {
  const {width:w,height:h,perspective:k,tilt,scale:s,dpr}=c;
  const margin=18;
  const px=stadium.height/(H+margin*2);
  const height=Math.round(h*dpr);
  const step = k ? Math.ceil(height/(c.prefs.quality==='eco'?34:86)) : height;
  const worldY = y => c.y + y / ((1+k*y/h)*s*tilt);
  let y0=worldY(-h/2);
  for(let i=0;i<height;i+=step) {
    const bottom=Math.min(height,i+step);
    const y1=worldY(bottom/dpr-h/2);
    const layer=s*(1+k*((i+bottom)/(2*dpr*h)-.5));
    const x0=c.x-w/(2*layer);
    ctx.drawImage(stadium,(x0+margin)*px,(y0+margin)*px,w/layer*px,(y1-y0)*px,
      0,i/dpr,w,(bottom-i+.75)/dpr);
    y0=y1;
  }
  // Draw paint as projected vector paths, independent of the turf texture resolution.
  const path=(x,y,start=false)=>{
    const [sx,sy]=fieldToScreen(c,x,y);
    if(start)ctx.moveTo(sx,sy);else ctx.lineTo(sx,sy);
  };
  function arc(x,y,r,from,to,steps){
    for(let i=0;i<=steps;i++){
      const angle=from+(to-from)*i/steps;
      path(x+r*Math.cos(angle),y+r*Math.sin(angle),i===0);
    }
  }
  ctx.save();
  ctx.lineWidth=Math.max(1.1,s*.142);
  ctx.strokeStyle=stadium.venue.weather==='snow'?'#ffda73':'#f3ffe5da';
  ctx.lineCap=ctx.lineJoin='round';
  ctx.beginPath();
  path(0,0,true);path(W,0);path(W,H);path(0,H);ctx.closePath();
  path(W/2,0,true);path(W/2,H);
  arc(W/2,H/2,9.15,0,Math.PI*2,88);
  for(const [x,dir] of [[0,1],[W,-1]]){
    for(const [a,b] of [[16.5,20.15],[5.5,9.15]]){
      path(x,H/2-b,true);path(x+dir*a,H/2-b);path(x+dir*a,H/2+b);path(x,H/2+b);
    }
    const a=x?Math.PI:0;
    arc(x+dir*11,H/2,9.15,a-.926,a+.926,32);
    arc(x,0,1,a,a+dir*Math.PI/2,10);
    arc(x,H,1,a,a-dir*Math.PI/2,10);
  }
  ctx.stroke();
  ctx.fillStyle=ctx.strokeStyle;
  for(const x of [11,W/2,W-11]){
    ctx.beginPath();ctx.ellipse(...fieldToScreen(c,x,H/2),.225*s,.225*s*tilt,0,0,Math.PI*2);ctx.fill();
  }
  ctx.restore();
}
export function approachCamera(c,match,user,dt,frozen,target=null,prefs={}) {
  if(!c.width||!c.height||frozen) return;
  const [tilt,perspective,baseWidth]=lenses[prefs.camera]||lenses.dynamic;
  c.prefs=prefs;
  c.shadows=prefs.shadows;
  const w=c.width,h=c.height;
  const live=match.phase==='live' && user && match.ball;
  const k=live?perspective:Math.min(.13,perspective);
  const restScale=Math.min(w/(W+13),h/((H+16)*tilt));
  let scale=restScale,x=W*.5,y=H*.5;
  if(live){
    const ball=match.ball;
    const dir=match.attackDir || 1;
    const near=Math.min(ball.x,W-ball.x)<(match.episode?.setPiece?.takerId===ACTIVE_ID?33:24) && Math.abs(ball.y-H*.5)<27;
    const close=prefs.camera==='close';
    const tactical=prefs.camera==='tactical';
    const anchor=close?.28:match.autopilot?.68:.49;
    const look=ball.ownerId ? 0 : .27;
    const px=clamp(ball.x+ball.vx*look,0,W);
    const py=clamp(ball.y+ball.vy*look,0,H);
    const outlet = match.players.filter(p=>p.side===user.side&&p!==user&&p.role!=='gk')
      .map(p=>[Math.hypot(p.x-user.x,p.y-user.y)-dir*(p.x-user.x)*.29,p])
      .sort((a,b)=>a[0]-b[0])[0];
    const points=[user,ball,{x:px,y:py}];
    if(!close && outlet && outlet[0]<16)points.push(outlet[1]);
    if(target?.id && Math.hypot(target.x-user.x,target.y-user.y)<30)points.push(target);
    if(near){
      const gx=ball.x>W/2?W+3.3:-3.3;
      points.push({x:gx,y:H/2-5.8},{x:gx,y:H/2+5.1});
    }
    const l=Math.min(...points.map(p=>p.x)), r=Math.max(...points.map(p=>p.x));
    const t=Math.min(...points.map(p=>p.y)), b=Math.max(...points.map(p=>p.y));
    const top=Math.min(h*.28,131),bottom=Math.min(h*.32,(h>500?155:98)+prefs.buttonsY*.65);
    const span=(baseWidth-(near&&prefs.camera==='dynamic'?3:0))*100/prefs.zoom;
    const wish=Math.min(w/(w<h?span*.67:span),h/(span*.86*tilt));
    const vertical=Math.max(1,(b-t)*tilt);
    scale=Math.max(restScale,Math.min(wish,w*.75/Math.max(1,r-l),(h-top-bottom)/vertical*.98));
    const focusX=tactical?(ball.x+user.x+W/2)/3:
      user.x*(1-anchor)+px*anchor+dir*(near?2:close?3:4);
    x=clamp(focusX,r-w*.395/scale,l+w*.395/scale);
    const yMax=(h/2-bottom)/(1+k*(.5-bottom/h));
    const yMin=(h/2-top)/(1-k*(.5-top/h));
    const focusY=user.y*(1-anchor)+py*anchor+(bottom-top+45)/(2*scale*tilt);
    y=clamp(focusY,b-yMax/(scale*tilt),t+yMin/(scale*tilt));
    const xLimit=Math.max(0,(W+27-w/scale)/2);
    const yLimit=Math.max(0,(H+28-h/(tilt*scale))/2);
    x=clamp(x,W/2-xLimit,W/2+xLimit);
    y=clamp(y,H/2-yLimit,H/2+yLimit);
    // Keep the controlled player over the thumb clusters near both touchlines.
    const ux=Math.abs(user.x-x)*scale;
    if(ux>w*.5-Math.min(w*.37,265)){
      y=Math.max(y,user.y-(h*.5-Math.min(h*.42,228+prefs.buttonsY))/(scale*tilt));
    }
  }
  const rate=c.scale?1-Math.exp(-dt*(live?6.5:3.9)):1;
  const zoomRate=c.scale?1-Math.exp(-dt*(scale<c.scale?6.2:3.2)):1;
  c.tilt= (c.tilt??tilt)*(1-rate)+tilt*rate;
  c.perspective=(c.perspective??k)*(1-rate)+k*rate;
  c.x+=(x-c.x)*rate; c.y+=(y-c.y)*rate;
  c.scale+=(scale-c.scale)*zoomRate;
}
export function radar(ctx,c,state,teams) {
  if(!c.prefs.radar||state.practice||state.phase!=='live')return;
  const w=clamp(Math.min(c.width*.175,c.height*.25),86,179),h=w*H/W;
  const compact=c.width<610;
  const x=(c.width-w)/2,y=compact?99:c.height-h-19;
  ctx.save();
  ctx.translate(x,y);
  ctx.globalAlpha=c.prefs.radar/100;
  ctx.fillStyle='#041623ce';ctx.strokeStyle='#e7fcff99';ctx.lineWidth=1;
  ctx.beginPath();ctx.roundRect(-5,-5,w+10,h+10,9);ctx.fill();
  ctx.strokeRect(0,0,w,h);
  ctx.beginPath();ctx.moveTo(w/2,0);ctx.lineTo(w/2,h);ctx.stroke();
  ctx.beginPath();ctx.arc(w/2,h/2,w*.088,0,Math.PI*2);ctx.stroke();
  for(const x of [0,w*.84])ctx.strokeRect(x,h*.2,w*.16,h*.6);
  for(const p of [...state.players,state.ball]){
    const a=p.id===ACTIVE_ID,b=p===state.ball;
    const px=p.x*w/W,py=p.y*h/H;
    const r=(a?4.7:b?3.7:3)*Math.min(1,w/134);
    ctx.fillStyle=a?'#d7ff48':b?'#ffbf2f':p.side===state.ownSide?'#52cffc':'#fff';
    ctx.strokeStyle='#091924';ctx.lineWidth=1;
    ctx.beginPath();
    if(!a&&!b&&p.side!==state.ownSide)ctx.rect(px-r,py-r,r*2,r*2);
    else ctx.arc(px,py,r,0,Math.PI*2);
    ctx.fill();ctx.stroke();
  }
  ctx.restore();
}
