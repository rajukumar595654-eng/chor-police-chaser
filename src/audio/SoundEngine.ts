import { CollectibleKind } from '../types/game';

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private soundEnabled = true;
  private musicEnabled = true;
  private musicPlaying = false;
  private musicTimerId: number | null = null;
  private musicStep = 0;
  private musicTempoBpm = 138;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.85;
      this.masterGain.connect(this.ctx.destination);

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = this.musicEnabled ? 0.32 : 0;
      this.musicGain.connect(this.masterGain);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = this.soundEnabled ? 0.85 : 0;
      this.sfxGain.connect(this.masterGain);

      // Prebuild 1.5s white noise buffer for whoosh, slide, slap, splash, applause
      const sampleRate = this.ctx.sampleRate;
      const length = Math.floor(sampleRate * 1.5);
      const buffer = this.ctx.createBuffer(1, length, sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buffer;
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public unlock() {
    this.ensureContext();
  }

  public setSettings(sound: boolean, music: boolean) {
    this.soundEnabled = sound;
    this.musicEnabled = music;
    if (this.ctx && this.sfxGain && this.musicGain) {
      const t = this.ctx.currentTime;
      this.sfxGain.gain.setTargetAtTime(sound ? 0.85 : 0, t, 0.03);
      this.musicGain.gain.setTargetAtTime(music ? 0.32 : 0, t, 0.05);
    }
  }

  public setChaseCloseness(distanceMeters: number) {
    // Faster music when Chor is closer!
    // 60m -> 138 BPM, 15m -> 182 BPM
    const clamped = Math.max(8, Math.min(70, distanceMeters));
    const ratio = 1 - (clamped - 8) / (70 - 8);
    this.musicTempoBpm = 138 + ratio * 46;
  }

  public startMusic() {
    this.ensureContext();
    if (this.musicPlaying) return;
    this.musicPlaying = true;
    this.musicStep = 0;
    this.scheduleNextBeat();
  }

  public stopMusic() {
    this.musicPlaying = false;
    if (this.musicTimerId !== null) {
      window.clearTimeout(this.musicTimerId);
      this.musicTimerId = null;
    }
  }

  private scheduleNextBeat() {
    if (!this.musicPlaying) return;
    const stepDurationMs = (60 / this.musicTempoBpm / 2) * 1000; // Eighth notes
    this.playMusicStep(this.musicStep);
    this.musicStep = (this.musicStep + 1) % 16;
    this.musicTimerId = window.setTimeout(() => this.scheduleNextBeat(), stepDurationMs);
  }

  private playMusicStep(step: number) {
    if (!this.musicEnabled || !this.ctx || !this.musicGain) return;
    const t = this.ctx.currentTime;

    // Energetic Dhol-style kick & bass groove (Indian scale Raga Bhairav / energetic minor pentatonic)
    const bassNotes = [110, 0, 110, 130.81, 146.83, 0, 130.81, 110, 98, 0, 98, 110, 130.81, 146.83, 164.81, 146.83];
    const leadNotes = [440, 523.25, 587.33, 440, 659.25, 587.33, 523.25, 440, 392, 440, 523.25, 587.33, 659.25, 783.99, 659.25, 587.33];

    // Dhol / kick on 0, 3, 6, 8, 11, 14
    if (step === 0 || step === 3 || step === 6 || step === 8 || step === 11 || step === 14) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(step % 8 === 0 ? 135 : 105, t);
      osc.frequency.exponentialRampToValueAtTime(42, t + 0.11);
      gain.gain.setValueAtTime(0.45, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
      osc.connect(gain);
      gain.connect(this.musicGain);
      osc.start(t);
      osc.stop(t + 0.13);
    }

    // Crisp tabla / rim tap on offbeats
    if (step % 2 === 1 && this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = step % 4 === 3 ? 2800 : 1900;
      filter.Q.value = 3;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(step % 4 === 3 ? 0.18 : 0.09, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.055);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.musicGain);
      src.start(t);
      src.stop(t + 0.06);
    }

    // Bass pulse
    const bassFreq = bassNotes[step];
    if (bassFreq > 0) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(bassFreq, t);
      gain.gain.setValueAtTime(0.22, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
      osc.connect(gain);
      gain.connect(this.musicGain);
      osc.start(t);
      osc.stop(t + 0.15);
    }

    // Catchy plucked chase lead
    if (step % 2 === 0 || step === 7 || step === 15) {
      const leadFreq = leadNotes[step];
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(leadFreq, t);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(2200, t);
      filter.frequency.exponentialRampToValueAtTime(700, t + 0.12);
      gain.gain.setValueAtTime(0.09, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.musicGain);
      osc.start(t);
      osc.stop(t + 0.14);
    }
  }

  public playFootstep(surface: 'road' | 'wood' | 'dirt' | 'stone' = 'road') {
    if (!this.soundEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const t = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    const baseFreq = surface === 'wood' ? 165 : surface === 'stone' ? 210 : surface === 'dirt' ? 120 : 180;
    osc.frequency.setValueAtTime(baseFreq + Math.random() * 25, t);
    osc.frequency.exponentialRampToValueAtTime(55, t + 0.045);

    gain.gain.setValueAtTime(0.14, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.05);

    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.055);
  }

  public playJump() {
    if (!this.soundEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const t = ctx.currentTime;

    // Whoosh noise + upward pitch sweep
    if (this.noiseBuffer) {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(350, t);
      filter.frequency.exponentialRampToValueAtTime(1900, t + 0.22);
      filter.Q.value = 1.6;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.01, t);
      gain.gain.linearRampToValueAtTime(0.32, t + 0.06);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.sfxGain);
      src.start(t);
      src.stop(t + 0.28);
    }

    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(220, t);
    osc.frequency.exponentialRampToValueAtTime(520, t + 0.18);
    g.gain.setValueAtTime(0.16, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.19);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.2);
  }

  public playSlide() {
    if (!this.soundEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || !this.noiseBuffer) return;
    const t = ctx.currentTime;

    // Crisp "Ssss" friction sweep
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(2400, t);
    filter.frequency.exponentialRampToValueAtTime(1100, t + 0.36);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.01, t);
    gain.gain.linearRampToValueAtTime(0.28, t + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.38);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    src.start(t);
    src.stop(t + 0.4);
  }

  public playCollect(kind: CollectibleKind) {
    if (!this.soundEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const t = ctx.currentTime;

    if (kind === 'coin') {
      // Classic bright "Ting!"
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1180, t);
      osc.frequency.setValueAtTime(1580, t + 0.055);
      gain.gain.setValueAtTime(0.24, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.23);
    } else {
      // Sparkle arpeggio for Heera, Gift, Star, Mango
      const notes =
        kind === 'diamond'
          ? [1046, 1318, 1568, 2093]
          : kind === 'gift'
            ? [784, 988, 1175, 1568]
            : [880, 1108, 1318];
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        const st = t + idx * 0.045;
        osc.frequency.setValueAtTime(freq, st);
        gain.gain.setValueAtTime(0.22, st);
        gain.gain.exponentialRampToValueAtTime(0.001, st + 0.22);
        osc.connect(gain);
        gain.connect(this.sfxGain!);
        osc.start(st);
        osc.stop(st + 0.24);
      });
    }
  }

  public playKick() {
    if (!this.soundEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const t = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(220, t);
    osc.frequency.exponentialRampToValueAtTime(55, t + 0.14);
    gain.gain.setValueAtTime(0.5, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.17);
  }

  public playSlap() {
    if (!this.soundEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || !this.noiseBuffer) return;
    const t = ctx.currentTime;

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1800;
    filter.Q.value = 1.2;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.6, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    src.start(t);
    src.stop(t + 0.1);
  }

  public playChorHit() {
    if (!this.soundEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const t = ctx.currentTime;

    // 1. Sharp "THAK!" impact
    const thakOsc = ctx.createOscillator();
    const thakGain = ctx.createGain();
    thakOsc.type = 'square';
    thakOsc.frequency.setValueAtTime(320, t);
    thakOsc.frequency.exponentialRampToValueAtTime(58, t + 0.12);
    thakGain.gain.setValueAtTime(0.42, t);
    thakGain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    thakOsc.connect(thakGain);
    thakGain.connect(this.sfxGain);
    thakOsc.start(t);
    thakOsc.stop(t + 0.15);

    if (this.noiseBuffer) {
      const snap = ctx.createBufferSource();
      snap.buffer = this.noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1400;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.5, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
      snap.connect(bp);
      bp.connect(g);
      g.connect(this.sfxGain);
      snap.start(t);
      snap.stop(t + 0.1);
    }

    // 2. Vocal "Oh!" formant synthesis slightly after THAK
    const vt = t + 0.05;
    const voice = ctx.createOscillator();
    const f1 = ctx.createBiquadFilter();
    const f2 = ctx.createBiquadFilter();
    const vGain = ctx.createGain();
    voice.type = 'sawtooth';
    voice.frequency.setValueAtTime(240, vt);
    voice.frequency.exponentialRampToValueAtTime(145, vt + 0.28);

    // "Oh" vowel formants (~500Hz and ~900Hz)
    f1.type = 'bandpass';
    f1.frequency.setValueAtTime(520, vt);
    f1.Q.value = 4;

    f2.type = 'bandpass';
    f2.frequency.setValueAtTime(920, vt);
    f2.Q.value = 5;

    vGain.gain.setValueAtTime(0.01, vt);
    vGain.gain.linearRampToValueAtTime(0.55, vt + 0.04);
    vGain.gain.exponentialRampToValueAtTime(0.001, vt + 0.34);

    voice.connect(f1);
    voice.connect(f2);
    f1.connect(vGain);
    f2.connect(vGain);
    vGain.connect(this.sfxGain);
    voice.start(vt);
    voice.stop(vt + 0.36);
  }

  public playBoyFall() {
    if (!this.soundEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const t = ctx.currentTime;

    // 1. "Aaaah!" descending vocal formant
    const voice = ctx.createOscillator();
    const f1 = ctx.createBiquadFilter();
    const vGain = ctx.createGain();
    voice.type = 'sawtooth';
    voice.frequency.setValueAtTime(340, t);
    voice.frequency.exponentialRampToValueAtTime(135, t + 0.42);
    f1.type = 'bandpass';
    f1.frequency.setValueAtTime(750, t);
    f1.frequency.linearRampToValueAtTime(550, t + 0.4);
    f1.Q.value = 3.5;

    vGain.gain.setValueAtTime(0.01, t);
    vGain.gain.linearRampToValueAtTime(0.45, t + 0.04);
    vGain.gain.exponentialRampToValueAtTime(0.001, t + 0.44);

    voice.connect(f1);
    f1.connect(vGain);
    vGain.connect(this.sfxGain);
    voice.start(t);
    voice.stop(t + 0.45);

    // 2. Heavy "DHADAM!" ground slam
    const dt = t + 0.14;
    const thud = ctx.createOscillator();
    const tGain = ctx.createGain();
    thud.type = 'sine';
    thud.frequency.setValueAtTime(130, dt);
    thud.frequency.exponentialRampToValueAtTime(34, dt + 0.25);
    tGain.gain.setValueAtTime(0.65, dt);
    tGain.gain.exponentialRampToValueAtTime(0.001, dt + 0.28);
    thud.connect(tGain);
    tGain.connect(this.sfxGain);
    thud.start(dt);
    thud.stop(dt + 0.3);

    if (this.noiseBuffer) {
      const crunch = ctx.createBufferSource();
      crunch.buffer = this.noiseBuffer;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 950;
      const cGain = ctx.createGain();
      cGain.gain.setValueAtTime(0.42, dt);
      cGain.gain.exponentialRampToValueAtTime(0.001, dt + 0.2);
      crunch.connect(lp);
      lp.connect(cGain);
      cGain.connect(this.sfxGain);
      crunch.start(dt);
      crunch.stop(dt + 0.22);
    }
  }

  public playWaterSplash() {
    if (!this.soundEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || !this.noiseBuffer) return;
    const t = ctx.currentTime;

    // "CHHAPAK!" splash burst + bubble drop
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1600, t);
    bp.frequency.exponentialRampToValueAtTime(520, t + 0.45);
    bp.Q.value = 0.85;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.68, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.52);

    src.connect(bp);
    bp.connect(gain);
    gain.connect(this.sfxGain);
    src.start(t);
    src.stop(t + 0.55);

    // Bubble plop
    const osc = ctx.createOscillator();
    const oGain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(280, t + 0.08);
    osc.frequency.exponentialRampToValueAtTime(640, t + 0.2);
    oGain.gain.setValueAtTime(0.22, t + 0.08);
    oGain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
    osc.connect(oGain);
    oGain.connect(this.sfxGain);
    osc.start(t + 0.08);
    osc.stop(t + 0.24);
  }

  public playWinCatch() {
    if (!this.soundEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const t = ctx.currentTime;

    // 1. Police Siren wail (wee-ooo wee-ooo)
    const siren = ctx.createOscillator();
    const sGain = ctx.createGain();
    siren.type = 'triangle';
    siren.frequency.setValueAtTime(620, t);
    siren.frequency.linearRampToValueAtTime(980, t + 0.35);
    siren.frequency.linearRampToValueAtTime(620, t + 0.7);
    siren.frequency.linearRampToValueAtTime(980, t + 1.05);
    siren.frequency.linearRampToValueAtTime(620, t + 1.4);

    sGain.gain.setValueAtTime(0.24, t);
    sGain.gain.setValueAtTime(0.24, t + 1.2);
    sGain.gain.exponentialRampToValueAtTime(0.001, t + 1.5);
    siren.connect(sGain);
    sGain.connect(this.sfxGain);
    siren.start(t);
    siren.stop(t + 1.55);

    // 2. Clapping applause burst
    if (this.noiseBuffer) {
      for (let i = 0; i < 12; i++) {
        const ct = t + 0.25 + i * 0.11 + Math.random() * 0.04;
        const clap = ctx.createBufferSource();
        clap.buffer = this.noiseBuffer;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = 1400 + Math.random() * 700;
        bp.Q.value = 1.4;
        const cGain = ctx.createGain();
        cGain.gain.setValueAtTime(0.25, ct);
        cGain.gain.exponentialRampToValueAtTime(0.001, ct + 0.085);
        clap.connect(bp);
        bp.connect(cGain);
        cGain.connect(this.sfxGain);
        clap.start(ct);
        clap.stop(ct + 0.095);
      }
    }
  }

  public playLose() {
    if (!this.soundEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const t = ctx.currentTime;

    const notes = [349.23, 329.63, 311.13, 277.18];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      const st = t + i * 0.22;
      osc.frequency.setValueAtTime(freq, st);
      if (i === 3) {
        osc.frequency.linearRampToValueAtTime(220, st + 0.45);
      }
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 1100;
      gain.gain.setValueAtTime(0.18, st);
      gain.gain.exponentialRampToValueAtTime(0.001, st + (i === 3 ? 0.5 : 0.2));
      osc.connect(lp);
      lp.connect(gain);
      gain.connect(this.sfxGain!);
      osc.start(st);
      osc.stop(st + (i === 3 ? 0.52 : 0.22));
    });
  }
}
