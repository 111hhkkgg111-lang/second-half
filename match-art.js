const INK = '#101b24';
const PI = Math.PI;
const BOOTS = {
  white: { upper: '#f9fff6', detail: '#9eb6b0', sole: '#142522' },
  lime: { upper: '#caff31', detail: '#f3ffa2', sole: '#213b20' },
  red: { upper: '#ff5e52', detail: '#ffc0aa', sole: '#fff3d4' },
};
const DEFAULT_BOOTS = { upper: '#303a44', detail: '#9fb3b9', sole: '#111820' };
const kitPalettes = new Map();
const headTextures = new Map();
let ballTexture;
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
    fabricShadow: tint([14, 26, 42], light ? .36 : .42),
    panel: tint(light ? [68, 87, 117] : [10, 23, 49], light ? .36 : .55),
    seam: light ? tint([34, 50, 86], .76) : tint([228, 245, 255], .7),
    highlight: tint([255, 255, 246], .47),
    shorts: goalkeeper ? '#343248' : light ? '#2a3851' : tint([12, 24, 58], .64),
    shortsFold: tint(light ? [105, 121, 138] : [54, 100, 147], .56),
    socks: goalkeeper ? '#ffc06f' : light ? '#eaf2fa' : tint([120, 173, 235], .43),
    rim: light ? '#28374a' : tint([198, 226, 255], .47),
    number: light ? '#263650' : '#f7fbff',
    light,
    jerseys: new Map(),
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

function paintJersey(ctx, palette, angle) {
  const width = .59;
  const side = Math.sin(angle);
  const back = Math.cos(angle) < -.32;
  const chest = side * .17;
  const shoulder = side * .10;
  ctx.beginPath();
  ctx.moveTo(-width, .045 + shoulder);
  ctx.quadraticCurveTo(-width - .05, -.09 + shoulder, -.28, -.17 + shoulder);
  ctx.quadraticCurveTo(0, -.26, .27, -.17 - shoulder);
  ctx.quadraticCurveTo(width, -.10 - shoulder, width, .055 - shoulder);
  ctx.lineTo(.39, .54);
  ctx.quadraticCurveTo(0, .76, -.39, .54);
  ctx.closePath();
  ctx.lineWidth = .15;
  ctx.strokeStyle = INK;
  ctx.stroke();
  const finish = ctx.createLinearGradient(-.51, -.18, .34, .57);
  finish.addColorStop(0, palette.highlight);
  finish.addColorStop(.24, palette.fabric);
  finish.addColorStop(.74, palette.fabric);
  finish.addColorStop(1, palette.fabricShadow);
  ctx.fillStyle = finish;
  ctx.fill();
  polygon(ctx, palette.panel, [width - .02, .10 - shoulder, .33, .036, .17, .59, .37, .55]);
  if (palette.light) {
    polygon(ctx, palette.seam, [-.47, .12 + shoulder, -.40, .258 + shoulder, .30, .10 - shoulder, .44, -.006 - shoulder]);
  } else {
    polygon(ctx, palette.highlight, [-.51, .004 + shoulder, -.35, -.118 + shoulder, -.30, -.078 + shoulder, -.43, .06 + shoulder]);
    strokes(ctx, palette.rim, .048, [-width + .05, .11 + shoulder, -.32, -.083 + shoulder, -.23, -.113 + shoulder]);
    strokes(ctx, palette.rim, .044, [width - .035, .12 - shoulder, .43, .013 - shoulder, .33, -.063 - shoulder]);
    strokes(ctx, palette.highlight, .085, [-.36, .45, -.25, .48, -.10, .45]);
  }
  if (!back) {
    strokes(ctx, INK, .086, [chest - .11, -.116, chest + .005, -.042, chest + .10, -.116]);
    oval(ctx, chest - .20, .09, .052, .061, palette.highlight);
  } else {
    strokes(ctx, palette.seam, .040, [chest - .125, -.118, chest, -.096, chest + .125, -.118]);
  }
  strokes(ctx, palette.fabricShadow, .074, [-.34, .511, 0, .557, .34, .509]);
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

function jerseyFacing(heading) {
  return ((Math.round((heading - PI / 2) * 2 / PI) % 4) + 4) % 4;
}

function drawJersey(ctx, x, y, width, lean, heading, palette) {
  const facing = jerseyFacing(heading);
  let jersey = palette.jerseys.get(facing);
  if (!jersey) {
    jersey = spriteTexture(1.6, 1.3, .8, .43, 80, (surface) => paintJersey(surface, palette, facing * PI / 2));
    palette.jerseys.set(facing, jersey);
  }
  ctx.save();
  ctx.transform(width / .59, 0, lean * 1.4, 1, x, y);
  ctx.drawImage(jersey, -.8, -.43, 1.6, 1.3);
  ctx.restore();
}

function drawHead(ctx, x, y, heading, skin, number) {
  const sector = ((Math.round(heading * 6 / PI) % 12) + 12) % 12;
  const hairstyle = number % 4;
  const key = `${skin}:${sector}:${hairstyle}`;
  let head = headTextures.get(key);
  if (!head) {
    const vx = Math.cos(sector * PI / 6);
    const vy = Math.sin(sector * PI / 6);
    const hair = ['#25313a', '#3c2b25', '#201d22', '#5a3b29'][hairstyle];
    head = spriteTexture(1, 1, .5, .5, 64, (surface) => {
      oval(surface, 0, .017, .351, .356, INK);
      oval(surface, vx * .047, .035 + vy * .035, .282, .294, skin);
      oval(surface, -vx * .063 - .021, -.097 - vy * .084, .252, hairstyle === 1 ? .161 : .216, hair);
      oval(surface, -vx * .074 - .052, -.188 - vy * .079, .123, .069, '#f4e3bf28');
      if (vy > -.42) {
        const faceX = vx * .134;
        const faceY = .131 + vy * .097;
        strokes(surface, '#34221ecd', .027, [faceX - .092, faceY - .03, faceX - .053, faceY - .036]);
        strokes(surface, '#34221ecd', .027, [faceX + .046, faceY - .05, faceX + .089, faceY - .05]);
        strokes(surface, '#fbe9c446', .038, [faceX, faceY - .013, faceX + .02, faceY + .057]);
      }
      oval(surface, vx * .257, .06 + vy * .099, .072, .077, skin);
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
  const stride = cycle * pace * (sprinting ? .87 : .54) * (carrying ? .85 : 1);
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
  foot: dominantFoot, carriesBall = false, controlled = false,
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
  const torsoY = -1.02 + vy * stance.lean * .45 + stance.dip;
  const width = .47 + Math.abs(vy) * .18;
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

  oval(ctx, .29 + stance.dive * .48, .20, 1.03 + Math.abs(stance.dive) * .42, .39, '#07162158');
  if (controlled) oval(ctx, .10, .12, .48, .21, '#14292083');
  let backLeg = true;
  for (const { side, boot, toe, knee } of feet) {
    const hip = [torsoX + side * (.23 + Math.abs(vy) * .04), torsoY + .49 + side * vx * .06];
    if (backLeg) ctx.globalAlpha *= .88;
    strokes(ctx, INK, .34, [...hip, ...knee, ...boot]);
    strokes(ctx, palette.shorts, .27, [...hip, ...knee]);
    if (!backLeg && r >= 15) strokes(ctx, palette.shortsFold, .073, [
      hip[0] - .07, hip[1] + .02, (hip[0] + knee[0]) * .5 - .045, (hip[1] + knee[1]) * .5 + .02,
    ]);
    strokes(ctx, palette.socks, .21, [...knee, ...boot]);
    strokes(ctx, INK, .31, [boot[0] - vx * .09, boot[1] - vy * .075, ...toe]);
    if (boots !== DEFAULT_BOOTS) strokes(ctx, boots.sole, .247, [...boot, toe[0], toe[1] + .07]);
    strokes(ctx, boots.upper, .20, [...boot, ...toe]);
    if (boots !== DEFAULT_BOOTS || r >= 16) strokes(ctx, boots.detail, .058, [toe[0] - vx * .085 - vy * .04, toe[1] - vy * .078 + vx * .044, ...toe]);
    if (backLeg) ctx.globalAlpha /= .88;
    backLeg = false;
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

  oval(ctx, torsoX + vx * .13, torsoY - .109, .20, .17, skin);
  drawJersey(ctx, torsoX, torsoY, width, -turnX * .32, heading, palette);
  drawHead(ctx, torsoX + vx * .23, torsoY - .30 + vy * .137, heading, skin, number);
  if (number && r >= 7.75) {
    ctx.font = `800 ${Math.max(.48, 5 / r)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = palette.number;
    ctx.fillText(number, torsoX + vx * .11, torsoY + .295);
  }
  ctx.restore();
}

export function drawBallSprite(ctx, { x, y, r, z = 0, spin = 0 }) {
  const lift = Math.max(0, z);
  const shade = Math.min(1, lift / 30);
  ctx.save();
  ctx.globalAlpha *= .78 - shade * .36;
  oval(ctx, x + r * (.27 + shade * .39), y + r * .44, r * (1.18 + shade * .37), r * (.60 + shade * .19), '#112220');
  ctx.restore();

  ballTexture ??= spriteTexture(2.5, 2.5, 1.25, 1.25, 36, surface => {
    oval(surface, 0, 0, 1.13, 1.13, '#122a2c');
    const color = surface.createRadialGradient(-.36, -.44, .07, .06, .09, 1.05);
    color.addColorStop(0, '#fffdf1');
    color.addColorStop(.63, '#edf6e9');
    color.addColorStop(1, '#93b3b0');
    oval(surface, 0, 0, 1, 1, color);
    for (let index = 0; index < 3; index++) {
      surface.save();
      surface.rotate(index * PI * 2 / 3);
      polygon(surface, '#25404e', [-.14, -.41, .15, -.46, .52, -.80, .36, -.91, -.26, -.78]);
      strokes(surface, '#368d87', .11, [.12, -.48, .24, -.67, .39, -.75]);
      surface.restore();
    }
    polygon(surface, '#2b505a', [-.13, .06, .04, -.11, .13, .13, -.025, .24]);
  });
  ctx.save();
  ctx.translate(x, y - lift);
  ctx.rotate(spin);
  ctx.drawImage(ballTexture, -r * 1.25, -r * 1.25, r * 2.5, r * 2.5);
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
  polygon(ctx, '#a3c9cc43', [crossbar, y - rise, backTop, y - rise * .57, backTop, farY - rise * .57, crossbar, farY - rise]);
  polygon(ctx, '#536d9160', [backTop, y - rise * .57, back, y, back, farY, backTop, farY - rise * .57]);
  polygon(ctx, '#c2d6ca68', [crossbar, farY - rise, backTop, farY - rise * .57, back, farY, x, farY]);

  ctx.strokeStyle = '#e0eddf9c';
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
  strokes(ctx, '#f8faf2', .172, [x, y, crossbar, y - rise, crossbar, farY - rise, x, farY]);
  strokes(ctx, '#fdffe4', .074, [crossbar + .02, y - rise - .021, crossbar + .02, farY - rise - .021]);
  oval(ctx, x, y, .114, .14, '#fffcf0');
  oval(ctx, x, farY, .12, .14, '#fffcf0');
  ctx.restore();
}

function seatTier(ctx, depth, width, color, energy = 0, elapsed = 0) {
  const tint = [color, '#d8d1b3', '#6b969d', '#a8bdc4', '#956b45', '#dfe9df', '#466579', '#557c9c'];
  const fans = tint.map(() => []);
  ctx.fillStyle = '#182834';
  ctx.fillRect(.45, -.50, depth, width + 1);
  const tiers = depth < 6 ? 3 : 5;
  for (let tier = 0; tier < tiers; tier++) {
    const row = .68 + tier * (depth - 1.08) / tiers;
    ctx.fillStyle = tier % 2 ? '#263c4b' : '#3a5061';
    ctx.fillRect(row, -.22, .97, width + .44);
    ctx.fillStyle = '#647783';
    ctx.fillRect(row, -.22, .1, width + .44);
    for (let seat = 0; seat < Math.ceil(width / .70); seat++) {
      const cy = .21 + seat * .70 + (tier % 2) * .21;
      if (cy > width || seat % 14 === 12) continue;
      const packing = (tier * 37 + seat * 83 + tier * seat * 13) % 109;
      const raised = energy > .25 && packing < 90 ? Math.sin(elapsed * .015 + seat * .73) * energy * .33 : 0;
      const group = packing < 31 ? 0 : (packing % (tint.length - 1)) + 1;
      fans[group].push([row + .44 - raised * .45, cy - raised, packing < 66]);
    }
  }
  for (let group = 0; group < fans.length; group++) {
    ctx.fillStyle = tint[group];
    ctx.beginPath();
    for (const [px, py] of fans[group]) {
      ctx.moveTo(px + .27, py);
      ctx.ellipse(px, py, .27, .218, 0, 0, PI * 2);
    }
    ctx.fill();
    if (energy >= .5) {
      ctx.strokeStyle = tint[group];
      ctx.lineWidth = .11;
      ctx.beginPath();
      for (const [px, py, raised] of fans[group]) {
        if (!raised) continue;
        ctx.moveTo(px - .12, py - .14);
        ctx.lineTo(px - .33, py - .27);
        ctx.moveTo(px - .12, py + .14);
        ctx.lineTo(px - .31, py + .23);
      }
      ctx.stroke();
    }
  }
  ctx.strokeStyle = '#77909b';
  ctx.lineWidth = .12;
  ctx.strokeRect(.56, -.38, depth - .3, width + .76);
}

export function drawSupporterEnd(ctx, { x, y, width, direction, energy = 0, elapsed = 0, color = '#557aa7', venue = 'arena' }) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(direction, 1);
  seatTier(ctx, venue === 'local' ? 5.15 : 7.65, width, color, energy, elapsed);
  for (let i = 0; i < 3; i++) {
    const cy = width * (.16 + i * .34);
    const sway = energy * Math.sin(elapsed * .008 + i) * .59;
    polygon(ctx, '#102f42', [0, cy - 1.8, .91, cy - 1.7 + sway, 1.37, cy + 1.68 + sway, 0, cy + 1.82]);
    polygon(ctx, color, [.12, cy - 1.64, .83, cy - 1.51 + sway, 1.15, cy + 1.49 + sway, .12, cy + 1.65]);
    strokes(ctx, '#f3edc8', .125, [.5, cy - 1.49, .88, cy + 1.53 + sway]);
  }
  ctx.restore();
}

function frame(ctx, width, height, margin, side, color) {
  ctx.fillStyle = color;
  ctx.fillRect(-margin, -margin, width + margin * 2, side);
  ctx.fillRect(-margin, height + margin - side, width + margin * 2, side);
  ctx.fillRect(-margin, -margin + side, side, height + 2 * (margin - side));
  ctx.fillRect(width + margin - side, -margin + side, side, height + 2 * (margin - side));
}

function technicalArea(ctx, x, y, width, kit) {
  ctx.fillStyle = '#151f28';
  ctx.fillRect(x + .24, y + .34, width, 2.33);
  ctx.fillStyle = '#3a5466';
  ctx.fillRect(x, y, width, 1.86);
  polygon(ctx, '#6d8392', [x, y, x + width, y, x + width - .82, y + .65, x + .64, y + .65]);
  ctx.fillStyle = kit;
  ctx.fillRect(x + .45, y + .83, width - .9, .4);
  for (let t = 0; t < 9; t++) {
    const px = x + .62 + t * (width - 1.25) / 9;
    oval(ctx, px, y + 1.53, .24, .26, ['#31475d','#c8b49b','#58717c','#617394'][t % 4]);
  }
  ctx.fillStyle = '#adc7c1';
  ctx.fillRect(x, y + 1.83, width, .095);
}

// Cached in the stadium layer together with the grass. Each face is drawn in pitch units.
export function drawStadiumPerimeter(ctx, { width, height, homeKit = '#315f91', awayKit = '#e5e0d2', venue = 'arena' }) {
  ctx.save();
  const local = venue === 'local';
  const terraceDepth = local ? 5.15 : 7.65;
  frame(ctx, width, height, 18, 15.6, '#294237');
  frame(ctx, width, height, 18, 14.6, '#263a48');
  frame(ctx, width, height, 18, 13.41, local ? '#584c42' : '#314556');
  frame(ctx, width, height, 18, 10.45, local ? '#29333a' : '#172834');
  ctx.strokeStyle = '#a1aaa17c';
  ctx.lineWidth = .12;
  ctx.strokeRect(-4.65, -4.65, width + 9.3, height + 9.3);
  ctx.strokeStyle = '#131e2b';
  ctx.lineWidth = .25;
  ctx.strokeRect(-7.12, -7.12, width + 14.24, height + 14.24);

  for (const [x, direction, color] of [[0, -1, homeKit], [width, 1, awayKit]]) {
    drawSupporterEnd(ctx, { x: x + direction * 8.5, y: height / 2 - 15, width: 30, direction, color, venue });
    for (const y of [2.4, height - 15.4]) {
      ctx.save();
      ctx.translate(x + direction * 8.5, y);
      ctx.scale(direction, 1);
      seatTier(ctx, terraceDepth, 12.35, color);
      ctx.restore();
    }
  }
  for (const [y, direction, color] of [[-8.1, -1, homeKit], [height + 8.1, 1, awayKit]]) {
    ctx.save();
    ctx.transform(0, direction, 1, 0, 0, y);
    for (let start = 2; start < width - 7; start += local ? 15.6 : 12.3) {
      ctx.save();
      ctx.translate(0, start);
      seatTier(ctx, local ? 5.4 : 8.2, Math.min(10.75, width - start - 1.7), color);
      ctx.restore();
    }
    ctx.restore();
  }
  for (const y of [-7.3, height + 6.61]) {
    ctx.fillStyle = '#10242f';
    ctx.fillRect(-2.2, y, width + 4.4, .64);
    ctx.fillStyle = '#93b4b1';
    ctx.fillRect(-2.2, y, width + 4.4, .08);
    for (let x = 1.3; x < width; x += 2.9) {
      ctx.fillStyle = '#bdcdbc';
      ctx.fillRect(x, y - .12, .07, .87);
    }
  }

  const midfield = width / 2;
  for (let start = -2; start < width; start += 9) {
    if (Math.abs(start + 4.5 - midfield) < 14) continue;
    ctx.fillStyle = '#132f3f';
    ctx.fillRect(start, -3.46, 8.84, .83);
    ctx.fillRect(start, height + 2.63, 8.84, .83);
    ctx.fillStyle = '#87bbce';
    ctx.fillRect(start + .35, -3.41, 5.0, .08);
    ctx.fillStyle = '#d4c38f';
    ctx.fillRect(start + 1.4, height + 3.28, 4.6, .08);
    ctx.textAlign = 'center';
    ctx.font = '800 .39px system-ui, sans-serif';
    ctx.fillStyle = '#e0eee6';
    ctx.fillText('ВТОРОЙ ТАЙМ', start + 4.42, -2.91);
    ctx.fillText('ВТОРОЙ ТАЙМ', start + 4.42, height + 3.18);
  }
  technicalArea(ctx, midfield - 16.4, -5.31, 12.0, homeKit);
  technicalArea(ctx, midfield + 4.4, -5.31, 12.0, awayKit);
  ctx.fillStyle = '#101e2b';
  ctx.fillRect(midfield - 2.2, -8.07, 4.4, 4.42);
  ctx.strokeStyle = '#7a9194';
  ctx.lineWidth = .12;
  ctx.strokeRect(midfield - 2.2, -8.07, 4.4, 4.42);
  ctx.fillStyle = '#d6d7ab';
  ctx.fillRect(midfield - .09, -6.03, .18, 1.8);
  ctx.restore();
}
