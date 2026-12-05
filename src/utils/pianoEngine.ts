// Original Web Audio API ambient soft grand-piano engine for CETHAR P+A.
// Never autoplays without explicit user interaction.

const CHORD_PROGRESSION: number[][] = [
  // Cmaj9
  [261.63, 329.63, 392.0, 493.88, 587.33],
  // Am9
  [220.0, 261.63, 329.63, 392.0, 493.88],
  // Fmaj7
  [174.61, 220.0, 261.63, 329.63, 440.0],
  // G6
  [196.0, 246.94, 293.66, 329.63, 440.0],
];

const ARPEGGIO_PATTERN = [0, 2, 4, 3, 1, 3, 4, 2];

class SoftPianoEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private delayNode: DelayNode | null = null;
  private timerId: number | null = null;
  private isPlaying = false;
  private volume = 0.45;
  private stepIndex = 0;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.setValueAtTime(this.volume * 0.35, this.ctx.currentTime);

      // Gentle studio delay/reverb tail
      this.delayNode = this.ctx.createDelay(1.0);
      this.delayNode.delayTime.setValueAtTime(0.32, this.ctx.currentTime);

      const feedback = this.ctx.createGain();
      feedback.gain.setValueAtTime(0.28, this.ctx.currentTime);

      const wetFilter = this.ctx.createBiquadFilter();
      wetFilter.type = 'lowpass';
      wetFilter.frequency.setValueAtTime(1600, this.ctx.currentTime);

      this.delayNode.connect(wetFilter);
      wetFilter.connect(feedback);
      feedback.connect(this.delayNode);
      wetFilter.connect(this.masterGain);

      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private triggerPianoNote(freq: number, duration = 2.6, velocity = 0.22): void {
    const ctx = this.ctx;
    if (!ctx || !this.masterGain) return;

    const now = ctx.currentTime;
    const noteGain = ctx.createGain();
    const toneFilter = ctx.createBiquadFilter();
    toneFilter.type = 'lowpass';
    toneFilter.frequency.setValueAtTime(2400, now);
    toneFilter.frequency.exponentialRampToValueAtTime(620, now + duration);

    // Warm fundamental + soft 2nd harmonic for felt-piano timbre
    const osc1 = ctx.createOscillator();
    osc1.type = 'triangle';
    osc1.frequency.setValueAtTime(freq, now);

    const osc2 = ctx.createOscillator();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(freq * 2, now);

    const osc2Gain = ctx.createGain();
    osc2Gain.gain.setValueAtTime(0.22, now);

    // Soft piano hammer envelope
    noteGain.gain.setValueAtTime(0.0001, now);
    noteGain.gain.linearRampToValueAtTime(velocity, now + 0.025);
    noteGain.gain.exponentialRampToValueAtTime(velocity * 0.42, now + 0.45);
    noteGain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc1.connect(toneFilter);
    osc2.connect(osc2Gain);
    osc2Gain.connect(toneFilter);
    toneFilter.connect(noteGain);

    noteGain.connect(this.masterGain);
    if (this.delayNode) {
      noteGain.connect(this.delayNode);
    }

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + duration + 0.05);
    osc2.stop(now + duration + 0.05);
  }

  public start(): boolean {
    const ctx = this.ensureContext();
    if (!ctx) return false;
    if (this.isPlaying) return true;

    this.isPlaying = true;
    const playStep = () => {
      if (!this.isPlaying) return;
      const chordIdx = Math.floor(this.stepIndex / 8) % CHORD_PROGRESSION.length;
      const chord = CHORD_PROGRESSION[chordIdx];
      const patternStep = this.stepIndex % ARPEGGIO_PATTERN.length;

      // Play warm root bass at the start of every chord measure
      if (patternStep === 0) {
        this.triggerPianoNote(chord[0] * 0.5, 3.6, 0.22);
      }

      const noteFreq = chord[ARPEGGIO_PATTERN[patternStep]];
      this.triggerPianoNote(noteFreq, 2.4, 0.16);
      this.stepIndex += 1;
    };

    playStep();
    this.timerId = window.setInterval(playStep, 680);
    return true;
  }

  public stop(): void {
    this.isPlaying = false;
    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
  }

  public toggle(): boolean {
    if (this.isPlaying) {
      this.stop();
      return false;
    }
    return this.start();
  }

  public setVolume(nextVol: number): void {
    this.volume = Math.max(0, Math.min(1, nextVol));
    if (this.ctx && this.masterGain) {
      this.masterGain.gain.setTargetAtTime(this.volume * 0.35, this.ctx.currentTime, 0.04);
    }
  }

  public playBoxChime(boxNumber: number): void {
    if (!this.isPlaying) return;
    const scale = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25];
    const freq = scale[(boxNumber - 1) % scale.length];
    this.triggerPianoNote(freq, 1.3, 0.14);
  }

  public getState(): { isPlaying: boolean; volume: number } {
    return { isPlaying: this.isPlaying, volume: this.volume };
  }
}

export const pianoEngine = new SoftPianoEngine();
