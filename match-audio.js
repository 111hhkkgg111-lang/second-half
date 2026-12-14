const AUDIBLE_FLOOR = .0002;

function terraceTexture(context) {
  const sampleRate = context.sampleRate;
  const duration = 6;
  const texture = context.createBuffer(2, sampleRate * duration, sampleRate);
  for (let channel = 0; channel < texture.numberOfChannels; channel++) {
    const data = texture.getChannelData(channel);
    let random = 9747 + channel * 181;
    let breath = 0;
    let murmur = 0;
    for (let i = 0; i < data.length; i++) {
      random = (Math.imul(random, 1664525) + 1013904223) >>> 0;
      const sample = random / 2147483648 - 1;
      breath += (sample - breath) * .057;
      murmur += (sample - murmur) * .16;
      const t = i / sampleRate;
      const wave = .72 + .12 * Math.cos(t * Math.PI) + .09 * Math.cos(t * Math.PI * 4 / 3 + channel * .8);
      const nearVoices = Math.sin(t * Math.PI * 460) * murmur * .13 +
        Math.sin(t * Math.PI * 638 + channel) * breath * .14;
      data[i] = wave * ((sample * .35 + murmur * .76 + breath * .47) + nearVoices);
    }
  }
  return texture;
}

export class MatchAudio {
  enabled = false;
  context = null;
  mixer = null;
  noiseBuffer = null;
  terraceBuffer = null;
  stands = null;

  toggle() {
    if (this.enabled) {
      this.enabled = false;
      this.stands?.source.stop();
      this.stands = null;
      this.context.suspend().catch(() => {});
      return false;
    }
    const Audio = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!Audio) return false;
    try {
      if (!this.context) this.open(new Audio());
      this.enabled = true;
      this.context.resume().then(() => {
        if (!this.enabled || this.context?.state !== 'running') return;
        this.startStands();
        this.play('call');
      }).catch(() => {});
    } catch (error) {
      this.dispose();
    }
    return this.enabled;
  }

  open(context) {
    this.context = context;
    this.mixer = context.createDynamicsCompressor();
    this.mixer.threshold.value = -17;
    this.mixer.ratio.value = 6;
    this.mixer.connect(context.destination);
    this.noiseBuffer = context.createBuffer(1, context.sampleRate * 2, context.sampleRate);
    const noise = this.noiseBuffer.getChannelData(0);
    let state = 19231;
    let smoothed = 0;
    for (let i = 0; i < noise.length; i++) {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
      const sample = state / 2147483648 - 1;
      smoothed = .62 * smoothed + .38 * sample;
      noise[i] = sample * .58 + smoothed * .42;
    }
  }

  startStands() {
    if (this.stands) return;
    const source = this.context.createBufferSource();
    const filter = this.context.createBiquadFilter();
    const volume = this.context.createGain();
    const start = this.context.currentTime;
    this.terraceBuffer ??= terraceTexture(this.context);
    source.buffer = this.terraceBuffer;
    source.loop = true;
    filter.type = 'bandpass';
    filter.frequency.value = 680;
    filter.Q.value = .48;
    volume.gain.setValueAtTime(AUDIBLE_FLOOR, start);
    volume.gain.exponentialRampToValueAtTime(.034, start + .55);
    source.connect(filter);
    filter.connect(volume);
    volume.connect(this.mixer);
    source.onended = () => { source.disconnect(); filter.disconnect(); volume.disconnect(); };
    source.start();
    this.stands = { source, filter, volume, level: 0, lastSwell: start };
  }

  crowd(energy) {
    const stands = this.stands;
    if (!stands || this.context.state !== 'running') return;
    const level = Math.round(Math.max(0, Math.min(1, energy || 0)) * 8) / 8;
    if (level === stands.level) return;
    stands.level = level;
    const now = this.context.currentTime;
    stands.volume.gain.setTargetAtTime(.018 + level * .103, now, .34);
    stands.filter.frequency.setTargetAtTime(640 + level * 330, now, .40);
    if (level >= .62 && now - stands.lastSwell > 4.2) {
      stands.lastSwell = now;
      this.noise(1050, .54, .82, .11, { attack: .29, offset: .19 });
      this.noise(610, .41, 1.18, .12, { delay: .16, attack: .32, offset: .43 });
    }
  }

  envelope(start, duration, volume, attack) {
    const gain = this.context.createGain();
    gain.gain.setValueAtTime(AUDIBLE_FLOOR, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + attack);
    gain.gain.exponentialRampToValueAtTime(AUDIBLE_FLOOR, start + duration);
    gain.connect(this.mixer);
    return gain;
  }

  tone(from, to, seconds, volume, { delay = 0, waveform = 'sine', attack = .008 } = {}) {
    const start = this.context.currentTime + delay;
    const source = this.context.createOscillator();
    const gain = this.envelope(start, seconds, volume, attack);
    source.type = waveform;
    source.frequency.setValueAtTime(from, start);
    source.frequency.exponentialRampToValueAtTime(to, start + seconds);
    source.connect(gain);
    source.start(start);
    source.stop(start + seconds + .01);
    source.onended = () => { source.disconnect(); gain.disconnect(); };
  }

  noise(frequency, width, seconds, volume, { delay = 0, attack = .014, offset = 0 } = {}) {
    const start = this.context.currentTime + delay;
    const source = this.context.createBufferSource();
    const filter = this.context.createBiquadFilter();
    const gain = this.envelope(start, seconds, volume, attack);
    source.buffer = this.noiseBuffer;
    filter.type = 'bandpass';
    filter.frequency.value = frequency;
    filter.Q.value = width;
    source.connect(filter);
    filter.connect(gain);
    source.start(start, offset);
    source.stop(start + seconds + .01);
    source.onended = () => { source.disconnect(); filter.disconnect(); gain.disconnect(); };
  }

  play(kind) {
    if (!this.enabled || this.context?.state !== 'running') return;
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
        this.noise(2150, .64, .19, .23, { attack: .006, offset: .23 });
        this.noise(515, .42, 1.86, .39, { attack: .18, offset: .01 });
        this.noise(1940, .72, 1.35, .29, { delay: .13, attack: .16, offset: .33 });
        this.tone(382, 301, .69, .063, { delay: .14, attack: .13, waveform: 'triangle' });
        this.tone(471, 365, .52, .056, { delay: .25, attack: .11, waveform: 'triangle' });
        this.noise(1380, .53, .125, .16, { attack: .008, delay: .11, offset: .23 });
        for (const delay of [.31, .43, .48, .63, .73]) {
          this.noise(2400, .58, .046, .075 + (delay % .08), { delay, offset: delay, attack: .003 });
        }
        break;
      case 'miss':
        this.noise(370, .58, .49, .14, { attack: .10, offset: .48 });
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

  dispose() {
    this.enabled = false;
    this.stands?.source.stop();
    this.stands = null;
    this.context?.close().catch(() => {});
    this.context = null;
    this.mixer = null;
    this.noiseBuffer = null;
    this.terraceBuffer = null;
  }
}
