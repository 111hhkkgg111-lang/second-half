// Original stadium and menu sounds. A single device survives menu ⇄ pitch changes,
// including iOS, which can require a touchend in order to start the audio clock.
const FLOOR = .00001;
const PREF_KEY = 'extra-time-match-prefs';
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const level = (value, fallback) => clamp(Number.isFinite(value) ? value : fallback, 0, 100) / 100;
let device = null;
let stadium = null;
let idle = 0;

function readSettings() {
  try { return JSON.parse(localStorage.getItem(PREF_KEY)) || {}; }
  catch { return {}; }
}

// Each layer has decorrelated stereo noise. The terrace bed has several
// overlapping vowel resonances, rain has short independent droplet transients.
function texture(ctx, kind) {
  const hz = Math.min(24000, ctx.sampleRate);
  const buffer = ctx.createBuffer(2, hz * (kind === 'stands' ? 7 : 3), hz);
  for (let ch = 0; ch < buffer.numberOfChannels; ch++) {
    const data = buffer.getChannelData(ch);
    let state = 23951 + 35761 * ch, low = 0, vowel = 0, bright = 0, drop = 0;
    for (let i = 0; i < data.length; i++) {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
      const n = state / 2147483648 - 1;
      low += (n - low) * .064;
      vowel += (n - vowel) * .23;
      bright += (n - bright) * .48;
      if (kind === 'stands') {
        const t = Math.PI * 2 * i / data.length;
        const breath = .70 + .15 * Math.cos(5 * t + ch * .71) + .1 * Math.cos(11 * t);
        data[i] = breath * (low * 1.4 + (vowel - low) * 1.27 + bright * .32 +
          low * Math.sin(1424 * t) * .36 + vowel * Math.sin(3408 * t) * .22);
      } else if (kind === 'rain') {
        drop = n > .996 ? .63 : drop * .992;
        data[i] = (n - bright) * (.13 + drop) + low * .26;
      } else {
        data[i] = n * .66 + bright * .34;
      }
    }
    const fade = Math.ceil(hz * .012);
    for (let i = 0; i < fade; i++) {
      data[i] *= i / fade;
      data[data.length - 1 - i] *= i / fade;
    }
  }
  return buffer;
}

function acquireDevice() {
  const Audio = globalThis.AudioContext || globalThis.webkitAudioContext;
  if (!Audio) return null;
  try {
    clearTimeout(idle);
    if (!device || device.ctx.state === 'closed') {
      const ctx = new Audio();
      const mixer = ctx.createDynamicsCompressor();
      mixer.threshold.value = -16;
      mixer.knee.value = 12;
      mixer.ratio.value = 5;
      mixer.attack.value = .004;
      mixer.connect(ctx.destination);
      const bus = () => {
        const node = ctx.createGain();
        node.connect(mixer);
        return node;
      };
      device = {ctx, mixer, fx:bus(), music:bus(), fans:bus(), loops:{}, voices:new Set()};
    }
    const ctx = device.ctx;
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
    return device;
  } catch { return null; }
}

function restDevice() {
  clearTimeout(idle);
  idle = setTimeout(() => {
    if (!stadium?.enabled) device?.ctx.suspend().catch(() => {});
  }, 4500);
}

function mix(bus, amount) {
  const now = device.ctx.currentTime;
  bus.gain.cancelScheduledValues(now);
  bus.gain.setTargetAtTime(amount, now, .012);
}

function configure(d,prefs) {
  mix(d.fx, level(prefs.fxVolume,90));
  mix(d.music, level(prefs.musicVolume,28));
  mix(d.fans, level(prefs.stadiumVolume,76));
}

function stopVoices() {
  if (!device) return;
  for (const voice of device.voices) voice.stop();
  device.voices.clear();
}

// One-shots are bounded independently of the continuous weather and stadium beds.
function hit(bus,from,to,seconds,volume,{delay=0, waveform='sine', attack=.008, offset=.1, width=0}={}) {
  const d = device;
  if (!d || d.voices.size >= 24) return;
  const ctx = d.ctx;
  const start = ctx.currentTime + delay;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(FLOOR, start);
  gain.gain.exponentialRampToValueAtTime(volume, start + attack);
  gain.gain.exponentialRampToValueAtTime(FLOOR, start + seconds);
  gain.connect(bus);
  let source, filter;
  if (width > 0) {
    source = ctx.createBufferSource();
    source.buffer = d.loops.noise ??= texture(ctx, 'noise');
    filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = from;
    filter.Q.value = width;
    source.connect(filter);
    filter.connect(gain);
    source.start(start, offset);
  } else {
    source = ctx.createOscillator();
    source.type = waveform;
    source.frequency.setValueAtTime(from, start);
    source.frequency.exponentialRampToValueAtTime(to, start + seconds);
    source.connect(gain);
    source.start(start);
  }
  d.voices.add(source);
  source.stop(start + seconds + .01);
  source.onended = () => {
    d.voices.delete(source);
    source.disconnect();
    filter?.disconnect();
    gain.disconnect();
  };
}

function loop(name, bus, gain) {
  const {ctx, loops} = device;
  const source = ctx.createBufferSource();
  const volume = ctx.createGain();
  volume.gain.value = gain;
  source.buffer = loops[name] ??= texture(ctx, name);
  source.loop = true;
  source.connect(volume);
  volume.connect(bus);
  source.start();
  source.onended = () => { source.disconnect(); volume.disconnect(); };
  return {source,volume};
}

export class MatchAudio {
  enabled = false;
  context = null;
  mixer = null;
  stands = null;
  rain = null;
  prefs = {};
  crowdScale = 1;
  last = {};

  setLevels(prefs,weather,venue) {
    this.prefs = prefs;
    this.weather = weather;
    // Attendance is the simulated crowd. Hiding the sprites in performance
    // settings doesn't silence people in the stands.
    if (venue) this.crowdScale = venue.capacity ?
      clamp(.34 + .41 * venue.attendance / venue.capacity + .54 * Math.sqrt(venue.attendance / 80000),.3,1.3) : 0;
    if (this.enabled && device) {
      configure(device,prefs);
      this.updateBeds();
    }
  }

  activate() {
    if (this.prefs.audio === false) return false;
    return this.enabled || this.toggle();
  }

  toggle() {
    if (this.enabled) {
      this.stop();
      device?.ctx.suspend().catch(() => {});
      return false;
    }
    const d = acquireDevice();
    if (!d) return false;
    stopVoices();
    stadium = this;
    this.enabled = true;
    this.context = d.ctx;
    this.mixer = d.mixer;
    this.last = {};
    configure(d,this.prefs);
    this.updateBeds();
    return true;
  }

  updateBeds() {
    if (this.weather === 'rain' && !this.rain) this.rain = loop('rain',device.fans,.135);
    if (this.weather !== 'rain' && this.rain) {
      this.rain.source.stop();
      this.rain = null;
    }
    if (this.stands || !this.crowdScale) return;
    this.stands = loop('stands',device.fans,0);
    this.stands.level = -1;
    this.stands.lastSwell = this.context.currentTime;
    this.crowd(.14);
  }

  crowd(energy) {
    const bed = this.stands;
    if (!bed || !this.enabled || this.context.state !== 'running') return;
    const n = Math.round(clamp(energy || 0, 0, 1) * 12) / 12;
    const now = this.context.currentTime;
    if (n !== bed.level) {
      bed.level = n;
      bed.volume.gain.setTargetAtTime((.057 + n*.185)*this.crowdScale,now,.28);
    }
    if (n >= .52 && now - bed.lastSwell > 4.7) {
      bed.lastSwell = now;
      this.swell(.15);
    }
  }

  swell(gain,delay=0) {
    if (!this.crowdScale) return;
    for (const [freq,q,length,offset] of [[455,1.5,1.74,0],[1040,.89,1.6,.15],[1890,.87,1.17,.23]]) {
      hit(device.fans,freq,0,length,gain*this.crowdScale,{delay:delay+offset,width:q,attack:.36,offset:.12+offset});
    }
  }

  applause(delay) {
    if (!this.crowdScale) return;
    for (const [i,t] of [.02,.061,.16,.28,.342,.465,.50,.66].entries()) {
      hit(device.fans,1120+i%3*827,0,.079,.12*this.crowdScale,{delay:t+delay,width:.75,attack:.002,offset:t});
    }
  }

  tone(from,to,seconds,volume,opts) {
    hit(device.fx,from,to,seconds,volume,opts);
  }

  noise(frequency,width,seconds,volume,options) {
    hit(device.fx,frequency,0,seconds,volume,{...options,width});
  }

  play(kind) {
    if (!this.enabled || this.context?.state !== 'running') return;
    const t = this.context.currentTime;
    if (t - (this.last[kind] ?? -1) < (kind==='receive' ? .13 : .055)) return;
    this.last[kind] = t;
    switch (kind) {
      case 'kick':
      case 'pass':
        this.tone(139, 73, .087, .19, { waveform: 'triangle' });
        this.noise(1240, .68, .063, .13, { attack: .005 });
        break;
      case 'through':
        this.tone(158, 66, .103, .23, { waveform: 'triangle' });
        this.noise(1080, .74, .084, .18, { attack: .004 });
        break;
      case 'cross':
        this.tone(138, 85, .10, .20, { waveform: 'triangle' });
        this.noise(1550, .72, .12, .17, { attack: .007 });
        break;
      case 'shot':
        this.tone(176, 44, .153, .32, { waveform: 'triangle' });
        this.noise(920, .50, .12, .29, { attack: .004 });
        break;
      case 'receive':
        this.tone(112, 63, .064, .14);
        this.noise(610, .65, .054, .095, { attack: .006 });
        break;
      case 'bad-touch':
        this.tone(150, 88, .072, .16, { waveform: 'triangle' });
        this.noise(720, .78, .092, .15, { attack: .005, offset: .31 });
        this.tone(78, 55, .082, .10, { delay: .087 });
        break;
      case 'bounce':
        this.tone(95, 55, .058, .095);
        this.noise(460, .58, .048, .052, { attack: .006 });
        break;
      case 'tackle':
        this.noise(930, .51, .20, .22, { attack: .028, offset: .37 });
        this.tone(115, 47, .12, .17, { waveform: 'triangle' });
        break;
      case 'shoulder':
        this.noise(690, .42, .12, .19, { attack: .015, offset: .43 });
        this.tone(96, 63, .09, .12, { waveform: 'triangle' });
        break;
      case 'save':
        this.tone(92, 48, .125, .27, { waveform: 'triangle' });
        this.noise(620, .47, .14, .24, { attack: .005, offset: .21 });
        this.noise(410, .4, .58, .16, { attack: .12, delay: .04 });
        break;
      case 'parry':
        this.tone(186,65,.14,.26,{waveform:'triangle'});
        this.noise(1090,.76,.14,.26,{attack:.007,offset:.21});
        this.tone(92,44,.08,.14,{delay:.11});
        this.noise(1950,.75,.61,.087,{delay:.09,attack:.20});
        break;
      case 'post':
        this.tone(1360,1180,.27,.12,{waveform:'sine'});
        this.tone(2260,1830,.18,.079,{waveform:'triangle'});
        this.noise(615,.58,.23,.13,{delay:.11,attack:.07});
        break;
      case 'goal':
        // Net snap, ripple, then the end stand joining the first shout.
        this.noise(4580,.71,.097,.285,{attack:.003,offset:.07});
        this.noise(1980,.64,.19,.24,{delay:.035,attack:.005,offset:.23});
        this.tone(185,86,.23,.145,{delay:.028,waveform:'triangle'});
        this.noise(1280,.63,.24,.14,{delay:.096,attack:.013,offset:.41});
        this.swell(.54,.048);
        this.swell(.26,.64);
        this.applause(.39);
        break;
      case 'miss':
        this.swell(.18);
        if (this.crowdScale) {
          hit(device.fans,1910,1610,.63,.037,{delay:.19,attack:.08});
          hit(device.fans,1630,1940,.51,.025,{delay:.29,attack:.05});
        }
        break;
      case 'lunge':
      case 'press':
        this.noise(1780,.62,.16,.068,{attack:.046,offset:.51});
        break;
      case 'red':
      case 'yellow':
      case 'foul':
      case 'penalty':
        this.tone(2300,2100,.32,.107,{attack:.019});
        this.noise(2500,2,.29,.098,{attack:.01,offset:.53});
        this.swell(.17,.18);
        break;
      case 'goal-kick':
      case 'throw':
        this.tone(2104,2260,.095,.075,{attack:.011});
        break;
      case 'whistle':
        this.tone(2120, 2370, .17, .125, { attack: .021 });
        this.tone(2410, 2210, .23, .102, { delay: .17, attack: .029 });
        this.noise(2880, 1.8, .25, .079, { attack: .04 });
        break;
      case 'offside':
      case 'corner':
      case 'out':
        this.tone(2210, 2095, .15, .079, { attack: .018 });
        this.noise(2850, 1.8, .16, .051, { attack: .028 });
        break;
      case 'call':
        this.tone(311, 399, .084, .092);
        this.tone(440, 363, .075, .052, { delay: .052 });
        break;
      case 'practice':
        this.tone(435, 495, .11, .073);
        this.tone(575, 592, .16, .075, { delay: .08 });
        break;
    }
  }

  stop() {
    this.enabled = false;
    this.stands?.source.stop();
    this.stands = null;
    this.rain?.source.stop();
    this.rain = null;
    if (stadium === this) {
      stadium = null;
      stopVoices();
    }
  }

  dispose() {
    this.stop();
    this.context = null;
    this.mixer = null;
    restDevice();
  }
}

let lastCareer;
let lastMusic = -Infinity;

function menuSound(kind) {
  if (stadium || typeof document === 'undefined' || document.hidden) return;
  const prefs = readSettings();
  if (prefs.audio === false) return;
  const d = acquireDevice();
  if (!d) return;
  configure(d,prefs);
  restDevice();
  if (kind === 'trophy') {
    for (const [i,pitch] of [392,494,587,784,988].entries()) {
      hit(d.fx,pitch,pitch,.78,.109,{delay:i*.092,attack:.022,waveform:'triangle'});
    }
  } else if (kind === 'notification') {
    hit(d.fx,659,659,.28,.085,{delay:.075,attack:.012});
    hit(d.fx,988,988,.35,.064,{delay:.185,attack:.01});
  } else if (kind === 'theme' && performance.now()-lastMusic>10000) {
    lastMusic = performance.now();
    // Two-bar intro on warm plucks and softly bent bass.
    const beat = .38;
    for (const [i,pitch] of [110,82.4,87.3,98].entries()) {
      hit(d.music,pitch*1.04,pitch,.96,.20,{delay:i*beat*2,waveform:'triangle',attack:.026});
    }
    for (const [time,pitch] of [[0,330],[.5,440],[1.5,494],[2.25,392],[3,330],[4,440],[4.5,523],[5.5,659],[6,588],[7,392]]) {
      hit(d.music,pitch,pitch,.72,.126,{delay:time*beat,attack:.013});
    }
  } else {
    hit(d.fx,495,350,.068,.056);
  }
}

export function notifyCareerAudio(unread,trophies,seed) {
  if (lastCareer && lastCareer.seed === seed) {
    if (trophies > lastCareer.trophies) menuSound('trophy');
    else if (unread > lastCareer.unread) menuSound('notification');
  }
  lastCareer = {unread,trophies,seed};
}

if (typeof document !== 'undefined') {
  document.addEventListener('click', event => {
    const button = event.target.closest?.('[data-action]');
    if (!button || button.disabled || button.closest('.match-view')) return;
    const action = button.dataset.action;
    if (['quick','play','practice'].includes(action)) return;
    menuSound(['new','continue','nav:landing'].includes(action) ? 'theme' : 'click');
  },true);
  // Safari can interrupt an AudioContext when the device locks. Retry from
  // a trusted gesture rather than replaying old effects on a running timer.
  const resume = () => {
    if (stadium?.enabled && device?.ctx.state !== 'running') acquireDevice();
  };
  document.addEventListener('touchend',resume,{capture:true,passive:true});
  document.addEventListener('pointerup',resume,true);
  document.addEventListener('keydown',resume,true);
  document.addEventListener('visibilitychange',() => {
    if (document.hidden) device?.ctx.suspend().catch(() => {});
    else resume();
  });
}
