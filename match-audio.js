const AUDIBLE_FLOOR = .0002;

export class MatchAudio {
  enabled = false;
  context = null;
  mixer = null;
  noiseBuffer = null;
  stands = null;

  toggle() {
    if (this.enabled) {
      this.enabled = false;
      this.stands?.stop();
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
    source.buffer = this.noiseBuffer;
    source.loop = true;
    filter.type = 'bandpass';
    filter.frequency.value = 490;
    filter.Q.value = .43;
    volume.gain.setValueAtTime(AUDIBLE_FLOOR, start);
    volume.gain.exponentialRampToValueAtTime(.034, start + .4);
    source.connect(filter);
    filter.connect(volume);
    volume.connect(this.mixer);
    source.onended = () => { source.disconnect(); filter.disconnect(); volume.disconnect(); };
    source.start();
    this.stands = source;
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
      case 'through':
        this.tone(140, 62, .105, .21, { waveform: 'triangle' });
        this.noise(1240, .68, .067, .15, { attack: .005 });
        break;
      case 'shot':
      case 'cross':
        this.tone(166, 48, .135, .30, { waveform: 'triangle' });
        this.noise(800, .52, .11, .26, { attack: .007 });
        break;
      case 'receive':
        this.tone(112, 63, .064, .14);
        this.noise(610, .65, .054, .095, { attack: .006 });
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
        break;
      case 'post':
        this.tone(1360,1180,.27,.12,{waveform:'sine'});
        this.tone(2260,1830,.18,.079,{waveform:'triangle'});
        this.noise(615,.58,.23,.13,{delay:.11,attack:.07});
        break;
      case 'goal':
        this.noise(515, .42, 1.7, .39, { attack: .22, offset: .01 });
        this.noise(1940, .72, 1.35, .29, { delay: .16, attack: .16, offset: .33 });
        this.tone(382, 301, .69, .063, { delay: .14, attack: .13, waveform: 'triangle' });
        this.tone(471, 365, .52, .056, { delay: .25, attack: .11, waveform: 'triangle' });
        this.noise(1380, .53, .125, .21, { attack: .008, offset: .23 });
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
    this.stands?.stop();
    this.stands = null;
    this.context?.close().catch(() => {});
    this.context = null;
    this.mixer = null;
    this.noiseBuffer = null;
  }
}
