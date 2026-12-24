// Zero-dependency Web Audio API gentle music-box / synth-pad BGM
export class AmbientBGM {
  constructor() {
    this.ctx = null;
    this.playing = false;
    this.nightMode = false;
    this.timer = null;
    this.step = 0;
    this.masterGain = null;
  }

  init() {
    if (this.ctx) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    this.ctx = new AudioCtx();
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = 0.14;
    this.masterGain.connect(this.ctx.destination);
  }

  toggle() {
    if (this.playing) {
      this.stop();
      return false;
    }
    this.start();
    return true;
  }

  setNightMode(isNight) {
    this.nightMode = Boolean(isNight);
  }

  start() {
    this.init();
    if (this.ctx.state === 'suspended') this.ctx.resume();
    if (this.playing) return;
    this.playing = true;
    this.scheduleNext();
  }

  stop() {
    this.playing = false;
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
  }

  playTone(freq, duration = 0.9, type = 'sine', vol = 0.25) {
    if (!this.ctx || !this.playing) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(vol, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + duration + 0.05);
  }

  scheduleNext() {
    if (!this.playing) return;
    // Cheerful pastel pentatonic (day) vs dreamy celesta minor-9 (night)
    const dayMelody = [523.25, 659.25, 783.99, 1046.5, 880.0, 783.99, 659.25, 587.33];
    const nightMelody = [440.0, 523.25, 659.25, 783.99, 987.77, 783.99, 659.25, 493.88];
    const bassDay = [261.63, 220.0, 174.61, 196.0];
    const bassNight = [164.81, 146.83, 130.81, 146.83];

    const notes = this.nightMode ? nightMelody : dayMelody;
    const bass = this.nightMode ? bassNight : bassDay;
    const n = notes[this.step % notes.length];

    this.playTone(n, this.nightMode ? 1.5 : 0.95, 'sine', 0.22);
    if (this.step % 2 === 0) {
      this.playTone(n * 2, 0.45, 'triangle', 0.06);
    }
    if (this.step % 4 === 0) {
      const b = bass[Math.floor(this.step / 4) % bass.length];
      this.playTone(b, 2.2, 'sine', 0.16);
    }

    this.step++;
    this.timer = setTimeout(() => this.scheduleNext(), this.nightMode ? 680 : 480);
  }
}
