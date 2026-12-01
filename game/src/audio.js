// Tiny procedural sound effects with WebAudio — no audio files, no network.
// Everything is guarded: in a headless browser or before the first gesture,
// sound simply stays silent instead of throwing.
export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  ensure() {
    if (this.ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      this.ctx = new AC();
      return true;
    } catch {
      return false;
    }
  }

  unlock() {
    if (this.ensure() && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  tone(freq, dur, type, vol, when = 0, slideTo = null) {
    if (this.muted || !this.ensure()) return;
    try {
      const t0 = this.ctx.currentTime + when;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(freq, t0);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.exponentialRampToValueAtTime(vol || 0.12, t0 + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(gain).connect(this.ctx.destination);
      osc.start(t0);
      osc.stop(t0 + dur + 0.05);
    } catch { /* sound is decoration; never break the game */ }
  }

  plant() { this.tone(320, 0.12, 'triangle', 0.10, 0, 520); }
  till() { this.tone(140, 0.10, 'square', 0.06, 0, 90); }
  water() {
    this.tone(900, 0.25, 'sine', 0.07, 0, 300);
    this.tone(1200, 0.18, 'sine', 0.05, 0.08, 500);
  }
  harvest() {
    this.tone(523, 0.10, 'triangle', 0.12);
    this.tone(659, 0.10, 'triangle', 0.12, 0.09);
    this.tone(784, 0.16, 'triangle', 0.12, 0.18);
  }
  coin() { this.tone(988, 0.09, 'sine', 0.10); this.tone(1319, 0.14, 'sine', 0.10, 0.07); }
  error() { this.tone(160, 0.16, 'sawtooth', 0.07, 0, 110); }
  weed() { this.tone(220, 0.08, 'square', 0.06, 0, 330); }
  day() { this.tone(392, 0.12, 'triangle', 0.09); this.tone(523, 0.18, 'triangle', 0.09, 0.11); }
  rain() { this.tone(700, 0.3, 'sine', 0.05, 0, 240); }
  win() {
    [523, 659, 784, 1047, 784, 1047].forEach((f, i) => this.tone(f, 0.18, 'triangle', 0.12, i * 0.13));
  }
  lose() { [392, 330, 262].forEach((f, i) => this.tone(f, 0.25, 'triangle', 0.10, i * 0.18)); }
}
