/**
 * Game sound. Every sound is synthesised with the Web Audio API, so the game works with no audio files.
 * To use real recordings instead, put files in client/public/sounds/ and list them in
 * client/public/sounds/manifest.json, e.g. { "shot_smg": "smg.mp3", "kill": "splat.ogg" }.
 * Names you can override: shot_smg, shot_shuriken, shot_kunai, casing, hit, kill, brute_kill,
 * jam, hurt, growl, level_clear, ambience_tactical, ambience_horror.
 */
export class Sound {
  constructor({ enabled = true, sfx = 0.8, ambience = 0.5, environment = 'tactical' } = {}) {
    this.enabled = enabled;
    this.env = environment;
    this.vol = { sfx, ambience };
    this.ctx = null;
    this.files = {};
    this.ambience = null;
    this.timers = [];
  }

  /** Must be called from a key press or click (browsers block audio before that). */
  unlock() {
    if (!this.enabled) return null;
    // browsers only allow audio after the person has clicked or pressed a key on the page
    if (!this.ctx && navigator.userActivation && !navigator.userActivation.hasBeenActive) return null;
    if (!this.ctx) {
      try {
        this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      } catch {
        this.enabled = false;
        return null;
      }
      const c = this.ctx;
      this.master = c.createGain();
      this.master.connect(c.destination);
      // a gentle compressor glues the sounds together and stops clipping when many play at once
      const comp = c.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.ratio.value = 4;
      comp.connect(this.master);
      this.sfxBus = c.createGain();
      this.sfxBus.gain.value = this.vol.sfx;
      this.sfxBus.connect(comp);
      this.ambBus = c.createGain();
      this.ambBus.gain.value = this.vol.ambience * 0.6;
      this.ambBus.connect(this.master);
      this.noise = this._noiseBuffer();
      this.brown = this._brownBuffer();
      this._loadFiles();
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    return this.ctx;
  }

  setVolumes({ sfx, ambience }) {
    if (sfx != null) this.vol.sfx = sfx;
    if (ambience != null) this.vol.ambience = ambience;
    if (this.sfxBus) this.sfxBus.gain.value = this.vol.sfx;
    if (this.ambBus) this.ambBus.gain.value = this.vol.ambience * 0.6;
  }

  async _loadFiles() {
    try {
      const res = await fetch('/sounds/manifest.json');
      if (!res.ok || !(res.headers.get('content-type') || '').includes('json')) return;
      const list = await res.json();
      await Promise.all(
        Object.entries(list).map(async ([name, file]) => {
          try {
            const buf = await (await fetch(`/sounds/${file}`)).arrayBuffer();
            this.files[name] = await this.ctx.decodeAudioData(buf);
          } catch {
            /* keep the synthesised sound */
          }
        }),
      );
      if (this.ambience && this.files[`ambience_${this.env}`]) {
        this.stopAmbience();
        this.startAmbience();
      }
    } catch {
      /* no manifest: synthesised sounds only */
    }
  }

  _file(name, { rate = 1, gain = 1, loop = false, bus = this.sfxBus } = {}) {
    const buf = this.files[name];
    if (!buf) return null;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.loop = loop;
    src.playbackRate.value = rate;
    const g = this.ctx.createGain();
    g.gain.value = gain;
    src.connect(g).connect(bus);
    src.start();
    return { src, g };
  }

  _noiseBuffer() {
    const len = this.ctx.sampleRate * 2;
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return buf;
  }

  _brownBuffer() {
    const len = this.ctx.sampleRate * 4;
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02;
      d[i] = last * 3.5;
    }
    return buf;
  }

  /** Filtered noise burst with an envelope. */
  _noise({ t = 0, dur = 0.1, gain = 0.5, type = 'lowpass', freq = 1000, freqEnd, q = 0.7, attack = 0.002, rate = 1, bus } = {}) {
    const c = this.ctx;
    const at = c.currentTime + t;
    const src = c.createBufferSource();
    src.buffer = this.noise;
    src.playbackRate.value = rate;
    const f = c.createBiquadFilter();
    f.type = type;
    f.frequency.setValueAtTime(freq, at);
    if (freqEnd) f.frequency.exponentialRampToValueAtTime(freqEnd, at + dur);
    f.Q.value = q;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(gain, at + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    src.connect(f).connect(g).connect(bus || this.sfxBus);
    src.start(at, Math.random() * 1.5);
    src.stop(at + dur + 0.05);
  }

  /** Oscillator with pitch and volume envelopes. */
  _tone({ t = 0, dur = 0.1, gain = 0.3, type = 'sine', freq = 440, freqEnd, attack = 0.003, bus } = {}) {
    const c = this.ctx;
    const at = c.currentTime + t;
    const o = c.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, at);
    if (freqEnd) o.frequency.exponentialRampToValueAtTime(freqEnd, at + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(gain, at + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    o.connect(g).connect(bus || this.sfxBus);
    o.start(at);
    o.stop(at + dur + 0.05);
  }

  _ready() {
    return this.enabled && this.ctx && this.ctx.state === 'running';
  }

  // ---------- game sounds ----------
  shot(weapon) {
    if (!this._ready()) return;
    const r = 0.92 + Math.random() * 0.16; // small random pitch so rapid fire never sounds looped
    if (this._file(`shot_${weapon}`, { rate: r, gain: 0.9 })) return;
    if (weapon === 'shuriken') {
      this._noise({ dur: 0.14, gain: 0.35, type: 'bandpass', freq: 2600 * r, freqEnd: 700, q: 2.5, attack: 0.01 });
      this._tone({ dur: 0.05, gain: 0.05, type: 'triangle', freq: 3200 * r, freqEnd: 2400 });
      return;
    }
    if (weapon === 'kunai') {
      this._noise({ dur: 0.1, gain: 0.32, type: 'bandpass', freq: 1800 * r, freqEnd: 500, q: 3, attack: 0.006 });
      this._tone({ t: 0.01, dur: 0.06, gain: 0.04, type: 'triangle', freq: 4200 * r });
      return;
    }
    // SMG: sharp crack + mid body + low thump + short room tail
    this._noise({ dur: 0.045, gain: 0.9, type: 'highpass', freq: 1600 * r, attack: 0.0008 });
    this._noise({ dur: 0.13, gain: 0.7, type: 'lowpass', freq: 2400 * r, freqEnd: 260, attack: 0.001 });
    this._tone({ dur: 0.09, gain: 0.55, type: 'sine', freq: 150 * r, freqEnd: 48, attack: 0.001 });
    this._noise({ t: 0.03, dur: 0.22, gain: 0.08, type: 'bandpass', freq: 700, q: 0.8, attack: 0.02 });
  }

  casing() {
    if (!this._ready()) return;
    const t = 0.28 + Math.random() * 0.18;
    if (this._file('casing', { gain: 0.35, rate: 0.9 + Math.random() * 0.2 })) return;
    const f = 3600 + Math.random() * 900;
    this._tone({ t, dur: 0.06, gain: 0.035, type: 'sine', freq: f });
    this._tone({ t, dur: 0.05, gain: 0.025, type: 'sine', freq: f * 1.47 });
    this._tone({ t: t + 0.09, dur: 0.04, gain: 0.018, type: 'sine', freq: f * 1.05 });
  }

  hit() {
    if (!this._ready()) return;
    if (this._file('hit', { gain: 0.6, rate: 0.9 + Math.random() * 0.2 })) return;
    this._noise({ dur: 0.07, gain: 0.32, type: 'lowpass', freq: 700, freqEnd: 180, attack: 0.001 });
    this._tone({ dur: 0.06, gain: 0.18, type: 'sine', freq: 110, freqEnd: 60 });
  }

  kill() {
    if (!this._ready()) return;
    if (this._file('kill', { gain: 0.8 })) return;
    this._noise({ dur: 0.28, gain: 0.45, type: 'lowpass', freq: 900, freqEnd: 120, attack: 0.002 });
    this._tone({ dur: 0.22, gain: 0.35, type: 'sine', freq: 95, freqEnd: 40 });
    this.growl({ delay: 0.02, dur: 0.35, gain: 0.07, pitch: 0.8 });
  }

  bruteKill() {
    if (!this._ready()) return;
    if (this._file('brute_kill', { gain: 0.9 })) return;
    this._tone({ dur: 0.8, gain: 0.6, type: 'sine', freq: 70, freqEnd: 26, attack: 0.004 });
    this._noise({ dur: 0.7, gain: 0.5, type: 'lowpass', freq: 600, freqEnd: 60, attack: 0.004 });
    this._noise({ t: 0.05, dur: 1.1, gain: 0.12, type: 'bandpass', freq: 300, q: 0.6, attack: 0.05 });
    this.growl({ delay: 0, dur: 0.9, gain: 0.12, pitch: 0.6 });
  }

  /** Typo: the weapon jams with a dry click-clack. */
  jam() {
    if (!this._ready()) return;
    if (this._file('jam', { gain: 0.6 })) return;
    this._noise({ dur: 0.018, gain: 0.45, type: 'highpass', freq: 3000, attack: 0.0005 });
    this._noise({ t: 0.07, dur: 0.025, gain: 0.35, type: 'bandpass', freq: 1800, q: 3, attack: 0.0005 });
    this._tone({ t: 0.07, dur: 0.03, gain: 0.04, type: 'square', freq: 900 });
  }

  hurt() {
    if (!this._ready()) return;
    if (this._file('hurt', { gain: 0.9 })) return;
    this._tone({ dur: 0.45, gain: 0.3, type: 'sawtooth', freq: 120, freqEnd: 45, attack: 0.005 });
    this._noise({ dur: 0.35, gain: 0.4, type: 'lowpass', freq: 500, freqEnd: 90, attack: 0.002 });
  }

  /** Zombie growl: buzzy low voice through a moving vocal filter. */
  growl({ delay = 0, dur = 0.7, gain = 0.06, pitch = 1 } = {}) {
    if (!this._ready()) return;
    if (this._file('growl', { gain: gain * 6, rate: pitch })) return;
    const c = this.ctx;
    const at = c.currentTime + delay;
    const o = c.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(70 * pitch + Math.random() * 20, at);
    o.frequency.linearRampToValueAtTime(55 * pitch, at + dur);
    const lfo = c.createOscillator();
    lfo.frequency.value = 9 + Math.random() * 6;
    const lfoGain = c.createGain();
    lfoGain.gain.value = 12;
    lfo.connect(lfoGain).connect(o.frequency);
    const f = c.createBiquadFilter();
    f.type = 'bandpass';
    f.Q.value = 4;
    f.frequency.setValueAtTime(520, at);
    f.frequency.linearRampToValueAtTime(380, at + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(gain, at + 0.08);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    o.connect(f).connect(g).connect(this.sfxBus);
    o.start(at);
    lfo.start(at);
    o.stop(at + dur + 0.05);
    lfo.stop(at + dur + 0.05);
  }

  levelClear() {
    if (!this._ready()) return;
    if (this._file('level_clear', { gain: 0.8 })) return;
    [523, 659, 784, 1047].forEach((f, i) => this._tone({ t: i * 0.09, dur: 0.6, gain: 0.08, type: 'triangle', freq: f }));
  }

  gameOver() {
    if (!this._ready()) return;
    [220, 185, 147].forEach((f, i) => this._tone({ t: i * 0.22, dur: 0.6, gain: 0.1, type: 'sawtooth', freq: f, freqEnd: f * 0.97 }));
    this._noise({ dur: 1.2, gain: 0.15, type: 'lowpass', freq: 300, attack: 0.1 });
  }

  // ---------- ambience ----------
  startAmbience() {
    if (!this.enabled || !this.ctx || this.ambience) return;
    const c = this.ctx;
    const nodes = [];
    const file = this._file(`ambience_${this.env}`, { loop: true, gain: 0.8, bus: this.ambBus });
    if (file) {
      this.ambience = [file.src];
      return;
    }
    // wind / room tone from brown noise with a slow swell
    const src = c.createBufferSource();
    src.buffer = this.brown;
    src.loop = true;
    const f = c.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = this.env === 'horror' ? 260 : 420;
    const g = c.createGain();
    g.gain.value = 0.35;
    const lfo = c.createOscillator();
    lfo.frequency.value = 0.07;
    const lg = c.createGain();
    lg.gain.value = 0.15;
    lfo.connect(lg).connect(g.gain);
    src.connect(f).connect(g).connect(this.ambBus);
    src.start();
    lfo.start();
    nodes.push(src, lfo);

    if (this.env === 'horror') {
      // low dissonant drone
      for (const [freq, vol] of [[55, 0.05], [55.7, 0.05], [82.4, 0.025], [116.5, 0.012]]) {
        const o = c.createOscillator();
        o.type = 'sine';
        o.frequency.value = freq;
        const og = c.createGain();
        og.gain.value = vol;
        o.connect(og).connect(this.ambBus);
        o.start();
        nodes.push(o);
      }
    }
    this.ambience = nodes;
    this._scheduleEvent();
  }

  _scheduleEvent() {
    const wait = 9000 + Math.random() * 14000;
    this.timers.push(
      setTimeout(() => {
        if (!this.ambience || !this._ready()) return;
        if (this.env === 'horror') this.growl({ dur: 1.6, gain: 0.03, pitch: 0.7 });
        else this._siren();
        this._scheduleEvent();
      }, wait),
    );
  }

  _siren() {
    const c = this.ctx;
    const at = c.currentTime;
    const o = c.createOscillator();
    o.type = 'triangle';
    const f = c.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 900;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(0.025, at + 1.2);
    g.gain.exponentialRampToValueAtTime(0.0001, at + 5.5);
    for (let i = 0; i < 6; i++) {
      o.frequency.setValueAtTime(620, at + i * 0.9);
      o.frequency.linearRampToValueAtTime(880, at + i * 0.9 + 0.45);
      o.frequency.linearRampToValueAtTime(620, at + i * 0.9 + 0.9);
    }
    o.connect(f).connect(g).connect(this.ambBus);
    o.start(at);
    o.stop(at + 5.6);
  }

  stopAmbience() {
    (this.ambience || []).forEach((n) => {
      try {
        n.stop();
      } catch {
        /* already stopped */
      }
    });
    this.ambience = null;
  }

  close() {
    this.stopAmbience();
    this.timers.forEach(clearTimeout);
    this.enabled = false;
    this.ctx?.close().catch(() => {});
  }
}
