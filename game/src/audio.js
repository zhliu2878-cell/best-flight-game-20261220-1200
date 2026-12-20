// Every sound is synthesised: engine, wind, stall horn and the little
// chime when a camp waves its thanks. Nothing loads from the network.

export class SoundBank {
  constructor() {
    this.context = null;
    this.muted = false;
  }

  wake() {
    if (this.context) {
      this.context.resume();
      return;
    }
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return;
    const ctx = new AudioCtor();
    this.context = ctx;
    this.master = ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(ctx.destination);

    this.engineOsc = ctx.createOscillator();
    this.engineOsc.type = "sawtooth";
    this.engineFilter = ctx.createBiquadFilter();
    this.engineFilter.type = "lowpass";
    this.engineFilter.frequency.value = 420;
    this.engineGain = ctx.createGain();
    this.engineGain.gain.value = 0;
    this.engineOsc.connect(this.engineFilter).connect(this.engineGain).connect(this.master);
    this.engineOsc.start();

    const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    this.windSource = ctx.createBufferSource();
    this.windSource.buffer = noise;
    this.windSource.loop = true;
    this.windFilter = ctx.createBiquadFilter();
    this.windFilter.type = "bandpass";
    this.windFilter.frequency.value = 700;
    this.windGain = ctx.createGain();
    this.windGain.gain.value = 0;
    this.windSource.connect(this.windFilter).connect(this.windGain).connect(this.master);
    this.windSource.start();
  }

  update(plane, flying) {
    if (!this.context) return;
    const t = this.context.currentTime;
    const engineLevel = flying && !this.muted ? 0.028 + plane.throttle * 0.075 : 0;
    const windLevel = flying && !this.muted ? Math.min(0.11, plane.speed / 900) : 0;
    this.engineOsc.frequency.setTargetAtTime(52 + plane.throttle * 88, t, 0.08);
    this.engineFilter.frequency.setTargetAtTime(320 + plane.throttle * 760, t, 0.1);
    this.engineGain.gain.setTargetAtTime(engineLevel, t, 0.12);
    this.windFilter.frequency.setTargetAtTime(420 + plane.speed * 9, t, 0.15);
    this.windGain.gain.setTargetAtTime(windLevel, t, 0.15);
  }

  tone(frequency, seconds, type = "sine", level = 0.16, when = 0) {
    if (!this.context || this.muted) return;
    const ctx = this.context;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const start = ctx.currentTime + when;
    osc.type = type;
    osc.frequency.value = frequency;
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(level, start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
    osc.connect(gain).connect(this.master);
    osc.start(start);
    osc.stop(start + seconds + 0.05);
  }

  chime() {
    this.tone(880, 0.35, "sine", 0.14);
    this.tone(1318, 0.5, "sine", 0.12, 0.12);
  }

  thud() {
    this.tone(72, 0.5, "triangle", 0.3);
    this.tone(48, 0.7, "sine", 0.26, 0.03);
  }

  stallHorn() {
    this.tone(392, 0.22, "square", 0.045);
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }
}
