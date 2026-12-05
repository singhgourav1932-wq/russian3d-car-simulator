// Fully synthesized WebAudio sound engine — no assets needed.

export class SoundEngine {
  private ac: AudioContext | null = null;
  private master: GainNode | null = null;
  private engOsc1: OscillatorNode | null = null;
  private engOsc2: OscillatorNode | null = null;
  private engFilter: BiquadFilterNode | null = null;
  private engGain: GainNode | null = null;
  private windGain: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private muted = false;

  unlock() {
    if (this.ac) {
      if (this.ac.state === "suspended") void this.ac.resume();
      return;
    }
    const AC = window.AudioContext;
    if (!AC) return;
    this.ac = new AC();
    this.master = this.ac.createGain();
    this.master.gain.value = this.muted ? 0 : 0.85;
    this.master.connect(this.ac.destination);

    const len = this.ac.sampleRate;
    this.noise = this.ac.createBuffer(1, len, this.ac.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;

    // wind / road rumble loop
    const wind = this.ac.createBufferSource();
    wind.buffer = this.noise;
    wind.loop = true;
    const wf = this.ac.createBiquadFilter();
    wf.type = "lowpass";
    wf.frequency.value = 420;
    this.windGain = this.ac.createGain();
    this.windGain.gain.value = 0;
    wind.connect(wf);
    wf.connect(this.windGain);
    this.windGain.connect(this.master);
    wind.start();

    // engine loop
    this.engOsc1 = this.ac.createOscillator();
    this.engOsc1.type = "sawtooth";
    this.engOsc1.frequency.value = 52;
    this.engOsc2 = this.ac.createOscillator();
    this.engOsc2.type = "square";
    this.engOsc2.frequency.value = 26;
    this.engFilter = this.ac.createBiquadFilter();
    this.engFilter.type = "lowpass";
    this.engFilter.frequency.value = 260;
    this.engGain = this.ac.createGain();
    this.engGain.gain.value = 0;
    this.engOsc1.connect(this.engFilter);
    this.engOsc2.connect(this.engFilter);
    this.engFilter.connect(this.engGain);
    this.engGain.connect(this.master);
    this.engOsc1.start();
    this.engOsc2.start();
  }

  applyMuted(m: boolean) {
    this.muted = m;
    if (this.master && this.ac) {
      this.master.gain.setTargetAtTime(m ? 0 : 0.85, this.ac.currentTime, 0.02);
    }
  }

  toggleMute(): boolean {
    this.applyMuted(!this.muted);
    return this.muted;
  }

  setEngine(level: number) {
    if (!this.ac || !this.engGain || !this.engOsc1 || !this.engOsc2 || !this.engFilter || !this.windGain) return;
    const t = this.ac.currentTime;
    const l = Math.max(0, Math.min(1, level));
    this.engOsc1.frequency.setTargetAtTime(52 + l * 150, t, 0.06);
    this.engOsc2.frequency.setTargetAtTime(26 + l * 74, t, 0.06);
    this.engFilter.frequency.setTargetAtTime(240 + l * 1400, t, 0.08);
    this.engGain.gain.setTargetAtTime(0.028 + l * 0.05, t, 0.1);
    this.windGain.gain.setTargetAtTime(l * l * 0.13, t, 0.15);
  }

  engineOff() {
    if (!this.ac) return;
    const t = this.ac.currentTime;
    this.engGain?.gain.setTargetAtTime(0, t, 0.12);
    this.windGain?.gain.setTargetAtTime(0, t, 0.12);
  }

  private tone(freq: number, dur: number, type: OscillatorType, gain: number, delay = 0, slideTo?: number) {
    if (!this.ac || !this.master) return;
    const t = this.ac.currentTime + delay;
    const o = this.ac.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    const g = this.ac.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    g.connect(this.master);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  private noiseBurst(dur: number, gain: number, freq: number, delay = 0) {
    if (!this.ac || !this.master || !this.noise) return;
    const t = this.ac.currentTime + delay;
    const s = this.ac.createBufferSource();
    s.buffer = this.noise;
    s.playbackRate.value = 0.7 + Math.random() * 0.6;
    const f = this.ac.createBiquadFilter();
    f.type = "lowpass";
    f.frequency.value = freq;
    const g = this.ac.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f);
    f.connect(g);
    g.connect(this.master);
    s.start(t);
    s.stop(t + dur + 0.05);
  }

  click() {
    this.tone(660, 0.07, "square", 0.05);
  }
  coin(combo: number) {
    const b = 520 + Math.min(combo, 16) * 24;
    this.tone(b, 0.09, "sine", 0.11);
    this.tone(b * 1.5, 0.14, "sine", 0.09, 0.06);
  }
  samovar() {
    [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.16, "triangle", 0.11, i * 0.07));
  }
  repair() {
    this.tone(392, 0.12, "sine", 0.11);
    this.tone(523, 0.2, "sine", 0.11, 0.1);
  }
  milestone() {
    this.tone(784, 0.12, "sine", 0.07);
    this.tone(988, 0.18, "sine", 0.07, 0.09);
  }
  count(final: boolean) {
    this.tone(final ? 880 : 440, final ? 0.42 : 0.15, "square", 0.09);
  }
  nearMiss() {
    this.noiseBurst(0.28, 0.15, 900);
  }
  horn() {
    this.tone(370, 0.18, "square", 0.08);
    this.tone(466, 0.24, "square", 0.08, 0.03);
  }
  crash() {
    this.noiseBurst(0.5, 0.38, 700);
    this.tone(120, 0.4, "sine", 0.24, 0, 40);
  }
  scrape() {
    this.noiseBurst(0.1, 0.05, 1800);
  }
  gameover() {
    [392, 330, 262, 196].forEach((f, i) => this.tone(f, 0.32, "triangle", 0.13, i * 0.16));
  }

  dispose() {
    this.engineOff();
    if (this.ac) void this.ac.close();
    this.ac = null;
  }
}
