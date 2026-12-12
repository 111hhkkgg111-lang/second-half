const INK = '#101b26';
const PI = Math.PI;
const BOOTS = {
  white: { upper: '#f9fff6', detail: '#9eb6b0', sole: '#142522' },
  lime: { upper: '#caff31', detail: '#f3ffa2', sole: '#213b20' },
  red: { upper: '#ff5e52', detail: '#ffc0aa', sole: '#fff3d4' },
};
const DEFAULT_BOOTS = { upper: '#303a44', detail: '#9fb3b9', sole: '#111820' };
const kitPalettes = new Map();
const headTextures = new Map();
const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
const paletteColors = (kit) => [1, 3, 5].map((offset) => Number.parseInt(kit.slice(offset, offset + 2), 16));

function kitPalette(kit, paleKit, goalkeeper) {
  const key = `${kit}:${paleKit}:${goalkeeper}`;
  if (kitPalettes.has(key)) return kitPalettes.get(key);
  const color = /^#[\da-f]{6}$/i.test(kit ?? '') ? kit : '#285da6';
  const luma = ([r, g, b]) => r * .2126 + g * .7152 + b * .0722;
  const light = goalkeeper ? true : paleKit ?? luma(paletteColors(color)) > 164;
  const channels = paletteColors(goalkeeper ? '#ffae4f' : color);
  const base = goalkeeper ? [224, 124, 41] : light ? [231, 236, 251] : [21, 47, 92];
  const tint = (target, amount) => `rgb(${channels.map((channel, index) => {
    const fabric = channel + (base[index] - channel) * (goalkeeper ? .1 : .24);
    return Math.round(fabric + (target[index] - fabric) * amount);
  }).join(',')})`;
  const palette = {
    fabric: tint(base, 0),
    panel: tint(light ? [68, 87, 117] : [10, 23, 49], light ? .36 : .55),
    seam: light ? tint([34, 50, 86], .76) : tint([228, 245, 255], .7),
    highlight: tint([255, 255, 246], .47),
    shorts: goalkeeper ? '#343248' : light ? '#2a3851' : tint([12, 24, 58], .64),
    socks: goalkeeper ? '#ffc06f' : light ? '#eaf2fa' : tint([120, 173, 235], .43),
    rim: light ? '#28374a' : tint([198, 226, 255], .47),
    number: light ? '#263650' : '#f7fbff',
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

function pointPath(ctx, points) {
  ctx.beginPath();
  ctx.moveTo(points[0], points[1]);
  for (let index = 2; index < points.length; index += 2) ctx.lineTo(points[index], points[index + 1]);
}

function strokes(ctx, color, width, points) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  pointPath(ctx, points);
  ctx.stroke();
}

function polygon(ctx, color, points) {
  pointPath(ctx, points);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}

function paintJersey(ctx, palette) {
  const width = .55;
  ctx.beginPath();
  ctx.moveTo(-width, .07);
  ctx.quadraticCurveTo(-width - .05, -.12, -.26, -.18);
  ctx.lineTo(.24, -.18);
  ctx.quadraticCurveTo(width, -.09, width, .07);
  ctx.lineTo(.38, .56);
  ctx.quadraticCurveTo(0, .66, -.38, .56);
  ctx.closePath();
  ctx.lineWidth = .16;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.fillStyle = palette.fabric;
  ctx.fill();
  ctx.strokeStyle = palette.rim;
  ctx.lineWidth = .068;
  ctx.stroke();
  polygon(ctx, palette.panel, [width, .07, .27, .012, .09, .59, .38, .56]);
  strokes(ctx, palette.highlight, .075, [-width + .05, .04, -.22, -.13, -.12, -.135]);
  strokes(ctx, palette.seam, .093, [-.35, .51, .34, .51]);
}

function spriteTexture(width, height, x, y, resolution, paint) {
  const sprite = document.createElement('canvas');
  sprite.width = width * resolution;
  sprite.height = height * resolution;
  const surface = sprite.getContext('2d');
  surface.scale(resolution, resolution);
  surface.translate(x, y);
  surface.lineCap = 'round';
  surface.lineJoin = 'round';
  paint(surface);
  return sprite;
}

function drawJersey(ctx, x, y, width, lean, palette) {
  palette.jersey ??= spriteTexture(1.6, 1.25, .8, .42, 80, (surface) => paintJersey(surface, palette));
  ctx.save();
  ctx.transform(width / .55, 0, lean * 1.4, 1, x, y);
  ctx.drawImage(palette.jersey, -.8, -.42, 1.6, 1.25);
  ctx.restore();
}

function drawHead(ctx, x, y, heading, skin) {
  const sector = ((Math.round(heading * 6 / PI) % 12) + 12) % 12;
  const key = `${skin}:${sector}`;
  let head = headTextures.get(key);
  if (!head) {
    const vx = Math.cos(sector * PI / 6);
    const vy = Math.sin(sector * PI / 6);
    head = spriteTexture(1, 1, .5, .5, 64, (surface) => {
      oval(surface, 0, 0, .337, .356, INK);
      oval(surface, 0, 0, .276, .295, skin);
      oval(surface, -vx * .064 - .035, -.076 - vy * .055, .252, .21, '#263139');
      oval(surface, -vx * .064 - .069, -.18 - vy * .055, .126, .07, '#45474f');
      oval(surface, vx * .24, .085 + vy * .104, .084, .081, skin);
    });
    headTextures.set(key, head);
  }
  ctx.drawImage(head, x - .5, y - .5, 1, 1);
}

function stanceFor(speed, elapsed, number, sprinting, pose, poseTime, poseDuration, carrying, goalkeeper) {
  const pace = clamp(speed / 8.5, 0, 1);
  const cadence = 7.1 + pace * 5 + (sprinting ? 2 : 0);
  const cycle = Math.sin(elapsed / 1e3 * cadence + number * 1.7);
  const duration = pose?.duration || poseDuration || 1;
  const progress = clamp(1 - (pose?.time ?? poseTime ?? 0) / duration, 0, 1);
  const recoil = Math.pow(1 - progress, .65);
  const cause = pose?.kind ?? pose;
  const stride = cycle * pace * (sprinting ? .75 : .49) * (carrying ? .86 : 1);
  const stance = {
    left: stride, right: -stride, spread: goalkeeper ? .45 : .31, arm: goalkeeper ? .35 : 0,
    sway: cycle * pace * .10, lean: pace * .22, dip: -Math.abs(cycle) * pace * .12, dive: 0,
  };
  if (cause === 'kick') {
    // At contact the kicking foot is already through the ball, then travels on with the hips.
    const fullSwing = pose?.action === 'shot' || pose?.action === 'cross';
    const sweep = fullSwing ? 1.18 : .86;
    Object.assign(stance, { left: -.2 * recoil, right: (sweep - progress * .38) * recoil,
      spread: .37, sway: (fullSwing ? .31 : .22) * recoil, lean: .42 * recoil, arm: .4 * recoil, dip: .05 });
  } else if (cause === 'plant') {
    Object.assign(stance, { left: .42, right: -.62, spread: .42, sway: -.24, lean: -.23, arm: .44, dip: .12 });
  } else if (cause === 'turn') {
    Object.assign(stance, { left: -.36 * recoil, right: .26 * recoil, spread: .42, sway: (pose?.side || 1) * .31 * recoil, lean: -.24 * recoil, arm: .5 * recoil, dip: .26 * recoil });
  } else if (cause === 'trap') {
    Object.assign(stance, { left: -.12, right: .62 * recoil, spread: .32, lean: -.13, arm: .21, dip: .13 });
  } else if (cause === 'poor-touch') {
    Object.assign(stance, { left: -.48 * recoil, right: .79 * recoil, sway: .23 * recoil, lean: .45 * recoil, arm: .64 * recoil, dip: .18 });
  } else if (cause === 'tackle') {
    Object.assign(stance, { left: -.47 * recoil, right: 1.16 * recoil, spread: .46, lean: .56 * recoil, arm: .53 * recoil, dip: .43 * recoil });
  } else if (cause === 'save' || cause === 'parry') {
    const side = pose?.side === -1 ? -1 : pose?.side === 1 ? 1 : number % 2 ? 1 : -1;
    Object.assign(stance, { left: -.53 * recoil, right: .63 * recoil, spread: .41, dive: side * recoil * .84, arm: 1.03 * recoil, dip: .39 * recoil });
  } else if (cause === 'celebrate') {
    Object.assign(stance, { left: cycle * .32, right: -cycle * .32, spread: .44, arm: 1.1 + cycle * .17, dip: -.19 - Math.abs(cycle) * .14 });
  }
  return stance;
}

export function drawPlayerSprite(ctx, {
  x, y, r, heading = 0, speed = 0, elapsed = 0, number = 0, kit, paleKit, skin = '#be8c67',
  goalkeeper = false, sprinting = false, pose = null, poseTime, poseDuration, bootStyle,
  foot: dominantFoot, carriesBall = false,
}) {
  const palette = kitPalette(kit, paleKit, goalkeeper);
  const boots = Object.hasOwn(BOOTS, bootStyle) ? BOOTS[bootStyle] : DEFAULT_BOOTS;
  const stance = stanceFor(speed, elapsed, number, sprinting, pose, poseTime, poseDuration, carriesBall, goalkeeper);
  const vx = Math.cos(heading);
  const vy = Math.sin(heading);
  const projectedY = .76;
  const along = (side, forward, z = 0) => [vx * forward - vy * side, (vy * forward + vx * side) * projectedY - z];
  const turnX = vx * stance.lean;
  const torsoX = turnX + stance.sway + stance.dive;
  const torsoY = -.94 + vy * stance.lean * .45 + stance.dip;
  const width = .43 + Math.abs(vy) * .17;
  const strideLeft = dominantFoot === 'left' ? stance.right : stance.left;
  const strideRight = dominantFoot === 'left' ? stance.left : stance.right;
  const feet = [-1, 1].map((side) => {
    const step = side === -1 ? strideLeft : strideRight;
    return {
      side,
      step,
      boot: along(side * stance.spread, step, Math.max(0, -stance.dip) * .32),
      toe: along(side * (stance.spread + .025), step + .28, Math.max(0, -stance.dip) * .32),
      knee: along(side * (stance.spread - .02), step * .50, .26 - stance.dip * .25),
    };
  }).sort((a, b) => a.boot[1] - b.boot[1]);

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(r, r);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  oval(ctx, .18 + stance.dive * .48, .18, .92 + Math.abs(stance.dive) * .42, .41, '#07162158');
  for (const { side, boot, toe, knee } of feet) {
    const hip = [torsoX + side * (.24 + Math.abs(vy) * .03), torsoY + .50];
    strokes(ctx, INK, .34, [...hip, ...knee, ...boot]);
    strokes(ctx, palette.shorts, .27, [...hip, ...knee]);
    strokes(ctx, palette.socks, .21, [...knee, ...boot]);
    strokes(ctx, INK, .31, [boot[0] - vx * .09, boot[1] - vy * .075, ...toe]);
    if (boots !== DEFAULT_BOOTS) strokes(ctx, boots.sole, .247, [...boot, toe[0], toe[1] + .07]);
    strokes(ctx, boots.upper, .20, [...boot, ...toe]);
    if (boots !== DEFAULT_BOOTS || r >= 16) strokes(ctx, boots.detail, .058, [toe[0] - vx * .085 - vy * .04, toe[1] - vy * .078 + vx * .044, ...toe]);
  }

  for (const side of [-1, 1]) {
    const swing = (side === -1 ? strideRight : strideLeft) * .60;
    const spread = stance.arm * (Math.abs(stance.dive) > .3 && Math.sign(stance.dive) !== side ? .26 : 1);
    const shoulderX = torsoX + side * (width - .06);
    const elbowX = torsoX + side * (width + .12 + spread * .28) + vx * swing;
    const elbowY = torsoY + .20 + vy * swing * projectedY - spread * .18;
    const handX = elbowX + side * (.045 + spread * .22) + vx * swing * .52;
    const handY = elbowY + .12 + vy * swing * .45 - spread * .46;
    strokes(ctx, INK, .30, [shoulderX, torsoY + .04, elbowX, elbowY, handX, handY]);
    strokes(ctx, palette.fabric, .23, [shoulderX, torsoY + .04, elbowX, elbowY]);
    if (r >= 16) strokes(ctx, palette.seam, .065, [elbowX, elbowY, elbowX - side * .11, elbowY - .045]);
    strokes(ctx, skin, .162, [elbowX + side * .05, elbowY + .07, handX, handY]);
    if (goalkeeper) oval(ctx, handX, handY, .135, .125, '#f7f5de');
  }

  drawJersey(ctx, torsoX, torsoY, width, -turnX * .32, palette);
  drawHead(ctx, torsoX + vx * .21, torsoY - .31 + vy * .105, heading, skin);
  if (number && r >= 7.75) {
    ctx.font = `800 ${Math.max(.49, 5 / r)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = palette.number;
    ctx.fillText(number, torsoX - .035, torsoY + .255);
  }
  ctx.restore();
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
  const lift = Math.max(0, z);
  const shade = Math.min(1, lift / 30);
  ctx.save();
  ctx.globalAlpha *= .75 - shade * .32;
  oval(ctx, x + r * (.22 + shade * .22), y + r * .42, r * (1.19 + shade * .31), r * (.60 + shade * .17), '#122020');
  ctx.restore();

  ctx.save();
  ctx.translate(x, y - lift);
  oval(ctx, 0, 0, r * 1.21, r * 1.21, '#121e29');
  oval(ctx, 0, 0, r, r, '#d6e0e6');
  oval(ctx, -r * .097, -r * .145, r * .85, r * .80, '#fffbed');
  ctx.rotate(spin);
  ctx.fillStyle = '#253448';
  ballPanel(ctx, 0, -.055 * r, .31 * r, -PI / 2);
  for (let index = 0; index < 3; index += 1) {
    const angle = PI / 2 + index * PI * 2 / 3;
    ballPanel(ctx, Math.cos(angle) * .70 * r, Math.sin(angle) * .70 * r, .22 * r, angle);
  }
  ctx.restore();
}

export function drawGoalArt(ctx, { x, y, depth, width, direction, impact }) {
  const back = x + direction * depth;
  const crossbar = x - direction * .22;
  const backTop = back + direction * .29;
  const farY = y + width;
  const rise = 1.8;
  const active = Boolean(impact && impact.time < 1.4);
  const bulge = (row) => {
    if (!active) return 0;
    const gap = Math.abs(row - impact.y);
    return Math.sin(15 * impact.time - gap * 1.25) * Math.exp(-impact.time * 4 - gap * .8) * .64;
  };
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  polygon(ctx, '#06191189', [
    x - direction * .22, y + .31, back + direction * .54, y + .43,
    back + direction * .79, farY + .71, x - direction * .23, farY + .55,
  ]);
  polygon(ctx, '#acd0c632', [crossbar, y - rise, backTop, y - rise * .57, backTop, farY - rise * .57, crossbar, farY - rise]);
  polygon(ctx, '#9bb8c149', [backTop, y - rise * .57, back, y, back, farY, backTop, farY - rise * .57]);
  polygon(ctx, '#c2d6ca44', [crossbar, farY - rise, backTop, farY - rise * .57, back, farY, x, farY]);

  ctx.strokeStyle = '#d8e6e999';
  ctx.lineWidth = .062;
  ctx.beginPath();
  for (let row = .38; row < width; row += .44) {
    const spread = bulge(y + row);
    ctx.moveTo(crossbar, y + row - rise);
    ctx.quadraticCurveTo(x + direction * depth * .60, y + row - rise * .74, backTop + direction * spread, y + row - rise * .57);
    ctx.lineTo(back + direction * spread, y + row);
  }
  for (let col = .36; col < depth; col += .43) {
    const at = x + direction * col;
    const offset = rise * (1 - .43 * col / depth);
    ctx.moveTo(at, y - offset);
    ctx.lineTo(at, farY - offset);
    ctx.lineTo(at, farY);
  }
  for (let row = .29; row < rise * .57; row += .29) {
    ctx.moveTo(back, y - row);
    ctx.quadraticCurveTo(back + direction * bulge((impact?.y ?? y + width / 2)) * .7, y + width / 2 - row, back, farY - row);
  }
  ctx.stroke();
  strokes(ctx, '#abc2ca', .128, [x, y, back, y, backTop, y - rise * .57, crossbar, y - rise]);
  strokes(ctx, '#c3d6d8', .128, [x, farY, back, farY, backTop, farY - rise * .57, crossbar, farY - rise]);
  strokes(ctx, '#374f58', .29, [x, y, crossbar, y - rise, crossbar, farY - rise, x, farY]);
  strokes(ctx, '#f4f8e9', .19, [x, y, crossbar, y - rise, crossbar, farY - rise, x, farY]);
  oval(ctx, x, y, .114, .14, '#fffcf0');
  oval(ctx, x, farY, .12, .14, '#fffcf0');
  ctx.restore();
}

export function drawSupporterEnd(ctx, { x, y, width, direction, energy = 0, elapsed = 0 }) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(direction, 1);
  const tint = ['#486680', '#b08a5e', '#92aeb3', '#d2d3bb', '#668ba9', '#547075'];
  const fans = tint.map(() => []);
  ctx.fillStyle = '#13232b';
  ctx.fillRect(.45, -1.2, 8.2, width + 2.4);
  for (let tier = 0; tier < 4; tier++) {
    const row = 1.05 + tier * 1.28;
    ctx.fillStyle = tier % 2 ? '#273e49' : '#324954';
    ctx.fillRect(row, -.54, 1.16, width + 1.08);
    ctx.fillStyle = '#667980';
    ctx.fillRect(row, -.54, .12, width + 1.08);
    for (let seat = 0; seat < Math.ceil(width / .93); seat++) {
      const cy = .33 + seat * .93 + (tier % 2) * .26;
      if (cy > width || seat % 11 === 4) continue;
      const raised = energy > .25 && (tier + seat * 3) % 4 !== 0 ? Math.sin(elapsed * .015 + seat * .73) * energy * .29 : 0;
      const group = (tier * 7 + seat * 13 + Math.floor(seat / 3)) % tint.length;
      fans[group].push([row + .52 - raised * .45, cy - raised, (seat + tier) % 3 === 0]);
    }
  }
  for (let group = 0; group < fans.length; group++) {
    ctx.fillStyle = tint[group];
    ctx.beginPath();
    for (const [px, py] of fans[group]) {
      ctx.moveTo(px + .29, py);
      ctx.ellipse(px, py, .29, .272, 0, 0, PI * 2);
    }
    ctx.fill();
    if (energy >= .5) {
      ctx.strokeStyle = tint[group];
      ctx.lineWidth = .11;
      ctx.beginPath();
      for (const [px, py, raised] of fans[group]) {
        if (!raised) continue;
        ctx.moveTo(px - .12, py - .16);
        ctx.lineTo(px - .33, py - .31);
      }
      ctx.stroke();
    }
  }
  ctx.strokeStyle = '#90a9ac';
  ctx.lineWidth = .16;
  ctx.strokeRect(.57, -.67, 5.57, width + 1.34);
  ctx.restore();
}
