const DARK = '#112725';
const SOCK = '#e4f0e2';
const PI = Math.PI;
const BOOTS = {
  white: { upper: '#f9fff6', detail: '#9eb6b0', sole: '#142522' },
  lime: { upper: '#caff31', detail: '#f3ffa2', sole: '#213b20' },
  red: { upper: '#ff5e52', detail: '#ffc0aa', sole: '#fff3d4' },
};
const kitPalettes = new Map();
const clamp = (value, low, high) => Math.min(high, Math.max(low, value));

function kitPalette(kit, paleKit) {
  const key = `${kit}:${paleKit}`;
  if (kitPalettes.has(key)) return kitPalettes.get(key);
  const hex = typeof kit === 'string' && /^#[\da-f]{6}$/i.test(kit) ? kit : '#d8e6db';
  const channels = [1, 3, 5].map((offset) => Number.parseInt(hex.slice(offset, offset + 2), 16));
  const tint = (target, amount) => `rgb(${channels.map((channel, index) => Math.round(channel + (target[index] - channel) * amount)).join(',')})`;
  const light = paleKit ?? ((channels[0] * .2126 + channels[1] * .7152 + channels[2] * .0722) > 160);
  const palette = {
    fabric: hex,
    seam: light ? tint([6, 33, 28], .74) : tint([239, 251, 233], .52),
    panel: tint([14, 34, 30], .33),
    seamLight: tint([246, 255, 235], .32),
    shorts: light ? '#1b3437' : tint([11, 25, 30], .69),
    number: light ? '#142925' : '#f6f7e6',
    numberEdge: light ? '#ffffff97' : '#142926b0',
  };
  kitPalettes.set(key, palette);
  return palette;
}

function oval(ctx, x, y, rx, ry, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, PI * 2);
  ctx.fill();
}

function strokes(ctx, color, width, points) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(points[0], points[1]);
  for (let index = 2; index < points.length; index += 2) ctx.lineTo(points[index], points[index + 1]);
  ctx.stroke();
}

function stanceFor(speed, elapsed, number, sprinting, pose, poseTime, poseDuration) {
  const pace = clamp(speed / 8.5, 0, 1);
  const cadence = sprinting ? 8.6 : 5 + pace * 2.5;
  const cycle = Math.sin(elapsed / 1e3 * cadence + number * 1.7);
  const duration = pose?.duration || poseDuration || 1;
  const progress = 1 - (pose?.time ?? poseTime ?? 0) / duration;
  const recoil = Math.pow(1 - clamp(progress, 0, 1), .6);
  const kind = pose?.kind ?? pose;
  const stance = {
    stride: cycle * pace * (sprinting ? .57 : .42),
    leftFoot: 0, rightFoot: 0, reach: 0, armLift: 0, dive: 0,
    torso: cycle * pace * .045, bob: Math.abs(cycle) * pace * .05,
  };
  if (kind === 'kick') {
    const swing = Math.sin(clamp(progress,0,1)*Math.PI);
    Object.assign(stance,{stride:.06,leftFoot:-.15*recoil,rightFoot:swing*1.6-.25*recoil,reach:recoil*.38,torso:swing*.23});
  } else if (kind === 'plant') {
    Object.assign(stance,{stride:0,leftFoot:-.16,rightFoot:-.39,reach:.27,torso:-.20});
  } else if (kind === 'turn') {
    Object.assign(stance,{stride:.05,leftFoot:-.17*recoil,rightFoot:.25*recoil,reach:.34,torso:-.24*recoil,bob:.10});
  } else if (kind === 'trap') {
    Object.assign(stance, { stride: 0, leftFoot: recoil * .78, reach: recoil * .22, torso: -.08 });
  } else if (kind === 'tackle') {
    Object.assign(stance, { stride: 0, rightFoot: recoil * 1.5, leftFoot: recoil * .6, reach: recoil * .5, dive: recoil * .26, torso: -.18 });
  } else if (kind === 'save') {
    const side = pose?.side === -1 ? -1 : pose?.side === 1 ? 1 : number % 2 ? 1 : -1;
    Object.assign(stance, { stride: 0, dive: recoil * side * .9, leftFoot: recoil * .22, reach: .5 + recoil * .39, armLift: recoil * .92, torso: recoil * side * .17 });
  } else if (kind === 'celebrate') {
    Object.assign(stance, { stride: cycle * .23, reach: .4, armLift: .78 + cycle * .13, bob: .09 + Math.abs(cycle) * .17 });
  }
  return stance;
}

export function drawPlayerSprite(ctx, {
  x, y, r, heading = 0, speed = 0, elapsed = 0, number = 0, kit, paleKit, skin = '#be8c67',
  goalkeeper = false, sprinting = false, pose = null, poseTime, poseDuration, bootStyle, foot:dominantFoot,
}) {
  const palette = kitPalette(kit, paleKit);
  const boots = Object.hasOwn(BOOTS, bootStyle) ? BOOTS[bootStyle] : null;
  const { stride, leftFoot, rightFoot, reach, armLift, dive, torso, bob } = stanceFor(speed, elapsed, number, sprinting, pose, poseTime, poseDuration);
  const upright = heading + PI / 2;
  const foot = (side, extended) => {
    const sweep = stride * side;
    const kneeX = side * (.36 + extended * .08);
    const kneeY = .57 + sweep * .54 - extended * .55;
    const bootX = side * (.39 + Math.abs(sweep) * .15 + extended * .2);
    const bootY = .95 + sweep - extended;
    const leg = [side * .26, .24, kneeX, kneeY, bootX, bootY];
    strokes(ctx, DARK, .36, leg);
    strokes(ctx, palette.shorts, .27, leg.slice(0, 4));
    strokes(ctx, SOCK, .205, [kneeX, kneeY, bootX, bootY - .05]);
    const boot = [bootX + side * .09, bootY + .045, bootX - side * .024, bootY - .15];
    if (boots) {
      strokes(ctx, DARK, .4, boot);
      strokes(ctx, boots.sole, .32, boot);
      strokes(ctx, boots.upper, .23, [bootX + side * .074, bootY + .018, bootX - side * .024, bootY - .15]);
    } else strokes(ctx, '#142522', .25, boot);
    strokes(ctx, boots?.detail ?? palette.seamLight, .058, [bootX, bootY - .04, bootX - side * .035, bootY - .135]);
  };
  const arm = (side) => {
    const swing = stride * side;
    const elbowX = side * (.65 + reach * .28 + armLift * .32);
    const elbowY = -.2 - swing * .57 - armLift * .24;
    const handX = side * (.70 + reach * .43 + armLift * .39);
    const handY = -.025 - swing * 1.05 - armLift * 1.02;
    strokes(ctx, DARK, .34, [side * .42, -.22, elbowX, elbowY, handX, handY]);
    strokes(ctx, palette.panel, .255, [side * .42, -.22, elbowX, elbowY]);
    strokes(ctx, palette.seamLight, .09, [side * .54, -.21, elbowX, elbowY]);
    strokes(ctx, skin, .20, [elbowX, elbowY, handX, handY]);
    if (goalkeeper) oval(ctx, handX, handY, .156, .177, '#f3ead2');
  };

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(r, r);
  oval(ctx, .29, .41, 1.16 + Math.abs(dive) * .33, .71, '#07231ba3');
  oval(ctx, .12, .29, .81, .48, '#061e16a8');
  ctx.rotate(upright);
  ctx.translate(dive * .34, -bob);
  ctx.rotate(torso + dive * .67);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const leftKick = dominantFoot === 'left' && ['kick','plant'].includes(pose?.kind);
  foot(-1,leftKick ? rightFoot : leftFoot);
  foot(1,leftKick ? leftFoot : rightFoot);
  arm(stride > 0 ? 1 : -1);
  arm(stride > 0 ? -1 : 1);

  ctx.fillStyle = palette.fabric;
  ctx.strokeStyle = DARK;
  ctx.lineWidth = .135;
  ctx.beginPath();
  ctx.moveTo(-.64, -.32);
  ctx.quadraticCurveTo(-.46, -.58, -.20, -.57);
  ctx.quadraticCurveTo(0, -.49, .20, -.57);
  ctx.quadraticCurveTo(.47, -.58, .64, -.29);
  ctx.quadraticCurveTo(.51, .03, .44, .36);
  ctx.quadraticCurveTo(.02, .54, -.45, .35);
  ctx.quadraticCurveTo(-.51, .02, -.64, -.32);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = palette.panel;
  ctx.beginPath();
  ctx.moveTo(.60, -.33);
  ctx.lineTo(.45, .35);
  ctx.quadraticCurveTo(.16, .43, .08, .39);
  ctx.lineTo(.34, -.40);
  ctx.closePath();
  ctx.fill();
  strokes(ctx, palette.seamLight, .076, [-.56, -.30, -.31, -.46, -.18, -.47]);
  strokes(ctx, palette.seam, .053, [.43, -.40, .52, -.29, .47, -.11]);
  oval(ctx, 0, -.64, .35, .37, '#122421');
  oval(ctx, -.018, -.67, .273, .295, skin);
  oval(ctx, -.085, -.77, .233, .181, '#1a2622');
  oval(ctx, -.11, -.80, .142, .099, '#34423a');
  strokes(ctx, '#e4bc9285', .052, [.145, -.64, .186, -.73]);
  ctx.restore();

  if (number && r >= 6.15) {
    const numberX = x + (Math.cos(upright) * dive * .34 + Math.sin(upright) * bob) * r;
    const numberY = y + (Math.sin(upright) * dive * .34 - Math.cos(upright) * bob + .09) * r;
    ctx.save();
    ctx.font = `850 ${Math.max(6, r * .78)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.strokeStyle = palette.numberEdge;
    ctx.lineWidth = Math.max(.7, r * .08);
    ctx.fillStyle = palette.number;
    ctx.strokeText(number, numberX, numberY);
    ctx.fillText(number, numberX, numberY);
    ctx.restore();
  }
}

function ballPanel(ctx, x, y, radius, rotation) {
  ctx.beginPath();
  for (let index = 0; index < 5; index += 1) {
    const angle = rotation + index * PI * .4;
    const px = x + Math.cos(angle) * radius;
    const py = y + Math.sin(angle) * radius;
    if (index === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
}

export function drawBallSprite(ctx, { x, y, r, z = 0, spin = 0 }) {
  const groundHeight = Math.max(0, z);
  const shadowGrow = Math.min(1.7, groundHeight / 20);
  ctx.save();
  ctx.globalAlpha *= .76 - shadowGrow * .14;
  oval(ctx, x + r * (.30 + shadowGrow * .22), y + r * .37, r * (1.16 + shadowGrow * .23), r * (.65 + shadowGrow * .16), '#10241e');
  ctx.restore();

  ctx.save();
  ctx.translate(x, y - groundHeight);
  oval(ctx, 0, 0, r * 1.19, r * 1.19, '#122823');
  const shell = ctx.createRadialGradient(-r * .34, -r * .37, r * .05, r * .21, r * .22, r * 1.14);
  shell.addColorStop(0, '#fffdf1');
  shell.addColorStop(.52, '#fffef3');
  shell.addColorStop(1, '#bbccba');
  ctx.fillStyle = shell;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, PI * 2);
  ctx.fill();
  ctx.clip();
  ctx.rotate(spin);
  ctx.fillStyle = '#293631';
  ballPanel(ctx, 0, -.06 * r, .33 * r, -PI / 2);
  for (let index = 0; index < 3; index += 1) {
    const angle = PI / 2 + index * PI * 2 / 3;
    ballPanel(ctx, Math.cos(angle) * .95 * r, Math.sin(angle) * .95 * r, .37 * r, angle);
  }
  ctx.restore();
}

export function drawGoalArt(ctx, { x, y, depth, width, direction, impact }) {
  const back = x + direction * depth;
  const farY = y + width;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.fillStyle = '#06191173';
  ctx.beginPath();
  ctx.moveTo(x - direction * .22, y + .30);
  ctx.lineTo(back + direction * .55, y + .53);
  ctx.lineTo(back + direction * .78, farY + .60);
  ctx.lineTo(x - direction * .22, farY + .55);
  ctx.closePath();
  ctx.fill();
  const grid = ctx.createLinearGradient(x, y, back, y);
  grid.addColorStop(0, '#abc9b137');
  grid.addColorStop(1, '#89aa946e');
  ctx.fillStyle = grid;
  ctx.fillRect(Math.min(x, back), y, depth, width);
  ctx.strokeStyle = '#d7e8d891';
  ctx.lineWidth = .058;
  ctx.beginPath();
  for (let row = .61; row < width; row += .61) {
    ctx.moveTo(x, y + row);
    const wave = impact ? Math.sin(impact.time * 29 - Math.abs(y+row-impact.y)) * Math.exp(-impact.time*5) * .37 : 0;
    ctx.quadraticCurveTo(x + direction*depth*.63,y+row+wave,back+direction*wave,y+row);
  }
  for (let column = .53; column < depth; column += .53) {
    const at = x + direction * column;
    ctx.moveTo(at, y);
    ctx.lineTo(at, farY);
  }
  ctx.stroke();
  strokes(ctx, '#aecbb8', .128, [x, y, back, y, back, farY, x, farY]);
  strokes(ctx, '#edf6e3', .21, [x + direction * .37, y, x, y, x, farY, x + direction * .37, farY]);
  oval(ctx, x, y, .125, .139, '#ffffff');
  oval(ctx, x, farY, .125, .139, '#ffffff');
  ctx.restore();
}
