import { SCENES } from '../data/videoTimeline';

class EngineeringAudioEngine {
  private ctx: AudioContext | null = null;
  private lastSceneId: string | null = null;
  private lastAlarmBeepAt = 0;
  private soundEnabled = true;
  private narrationEnabled = false;
  private spokenScenes = new Set<string>();

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public setSoundEnabled(enabled: boolean) {
    this.soundEnabled = enabled;
  }

  public setNarrationEnabled(enabled: boolean) {
    this.narrationEnabled = enabled;
    if (!enabled && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    if (enabled) {
      this.spokenScenes.clear();
    }
  }

  public reset() {
    this.lastSceneId = null;
    this.lastAlarmBeepAt = 0;
    this.spokenScenes.clear();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }

  public stopSpeech() {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }

  public playTransitionCue(sceneId: string) {
    if (!this.soundEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    const baseFreq = sceneId === 'scene-4' ? 420 : sceneId === 'scene-5' ? 660 : 280;
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.45, now + 0.14);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.045, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.24);
  }

  public playWarningPing() {
    if (!this.soundEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(880, now);
    osc.frequency.setValueAtTime(1120, now + 0.09);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.055, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.24);
  }

  public playPiezoBuzzerPulse() {
    if (!this.soundEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    // Realistic 2.4kHz piezoelectric buzzer tone attenuated cleanly for comfort
    osc.type = 'square';
    osc.frequency.setValueAtTime(2400, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.025, now + 0.01);
    gain.gain.setValueAtTime(0.025, now + 0.11);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  public syncFrame(timeSec: number, isPlaying: boolean) {
    if (!isPlaying) return;

    const currentScene = SCENES.find((s) => timeSec >= s.startSec && timeSec < s.endSec) ?? SCENES[SCENES.length - 1];

    if (currentScene.id !== this.lastSceneId) {
      this.lastSceneId = currentScene.id;
      this.playTransitionCue(currentScene.id);

      if (this.narrationEnabled && !this.spokenScenes.has(currentScene.id)) {
        this.spokenScenes.add(currentScene.id);
        this.speak(currentScene.narration);
      }
    }

    // In Scene 4 at 34s, trigger warning ping once
    if (timeSec >= 34 && timeSec < 34.1 && this.lastAlarmBeepAt < 34) {
      this.lastAlarmBeepAt = 34;
      this.playWarningPing();
    }

    // In Scene 5 (42s - 50s), pulse piezo buzzer every 0.85s
    if (timeSec >= 42.2 && timeSec < 50.0) {
      if (timeSec - this.lastAlarmBeepAt >= 0.85 || this.lastAlarmBeepAt < 42) {
        this.lastAlarmBeepAt = timeSec;
        this.playPiezoBuzzerPulse();
      }
    }
  }

  private speak(text: string) {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = 1.03;
      utterance.pitch = 0.96;
      utterance.volume = 0.85;
      const voices = window.speechSynthesis.getVoices();
      const englishVoice =
        voices.find((v) => v.lang.startsWith('en') && v.name.toLowerCase().includes('natural')) ||
        voices.find((v) => v.lang.startsWith('en-US')) ||
        voices.find((v) => v.lang.startsWith('en'));
      if (englishVoice) utterance.voice = englishVoice;
      window.speechSynthesis.speak(utterance);
    } catch {
      // Ignore speech synthesis errors on restricted browsers
    }
  }
}

export const audioEngine = new EngineeringAudioEngine();
