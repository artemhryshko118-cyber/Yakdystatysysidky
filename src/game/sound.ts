// Background music + procedural Web Audio slapstick SFX + Grandma Natasha voice engine

const MUSIC_URL = '/assets/aistudio/the_great_pantry_heist__1__e6d61dac.mp3';
const MUSIC_NORMAL_VOL = 0.34;
const MUSIC_DUCK_VOL = 0.14;

export type GrandmaVoiceEvent =
  | 'alert'
  | 'confused'
  | 'bonk'
  | 'patrol'
  | 'victory'
  | 'slip'
  | 'sneeze'
  | 'stuck'
  | 'boom'
  | 'shock'
  | 'toot'
  | 'dye'
  | 'flood'
  | 'jump';

const GRANDMA_LINES: Record<GrandmaVoiceEvent, string[]> = {
  alert: [
    'Ах ти ж Артем! Ану йди сюди!',
    'Ой! Знову ти, бешкетнику!',
    'Я тобі зараз задам!',
  ],
  confused: [
    'Гм… де це він подівся?',
    'Хто тут тупав? Здалося, чи що…',
    'Ану виходь, я все бачила!',
  ],
  bonk: [
    'Ось тобі качалкою!',
    'Будеш знати, як бабцю діставати!',
    'Отримав? То-то!',
  ],
  patrol: [
    'Ох, гарний сьогодні серіал…',
    'Піду-но чайку гарячого попʼю.',
    'У хаті щось підозріло тихо…',
    'Ой, спина розболілася.',
  ],
  victory: [
    'Все! Артем, я дзвоню мамі!',
    'Ох і пустун! Я здаюся!',
  ],
  slip: [
    'Ой-ой-ой! Поїхала! Мамцю!',
    'Ой, слизько! Ноги вгору!',
  ],
  sneeze: [
    'Апчхі! Ой, пече, вогонь!',
    'Апчхі! Води, рятуйте!',
  ],
  stuck: [
    'Ой! Я приклеїлась! Відпустіть!',
    'Гей! Крісло мене тримає!',
  ],
  boom: [
    'Ба-бах! Ой, серце! Що це було?!',
    'Ой, мамцю! Мікрохвильовка збожеволіла!',
  ],
  shock: [
    'Бззз! Де мій серіал?!',
    'Ой, антена струмом бʼється!',
  ],
  toot: [
    'Ой, сором який! Це не я!',
    'Тьху ти! Хто подушку підклав?!',
  ],
  dye: [
    'Ой-ой! Я тепер синя!',
    'Караул! Я ж тепер як смурфик!',
  ],
  flood: [
    'Рятуйте! Потоп у ванній!',
    'Ой, сусідів затоплю!',
  ],
  jump: [
    'Ой, дзвонить! Налякав до гикавки!',
    'Хто поклав будильник у холодильник?!',
  ],
};

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

class SoundEngine {
  private ctx: AudioContext | null = null;
  private musicEl: HTMLAudioElement | null = null;
  private musicStarted = false;
  private musicMuted = false;
  private muted = false;
  private duckTimer: number | null = null;
  private lastVoiceTime = 0;

  private ensureMusic(): HTMLAudioElement | null {
    if (typeof window === 'undefined') return null;
    if (!this.musicEl) {
      const audio = new Audio(MUSIC_URL);
      audio.loop = true;
      audio.preload = 'auto';
      audio.volume = MUSIC_NORMAL_VOL;
      this.musicEl = audio;
    }
    return this.musicEl;
  }

  public unlock() {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    this.startMusic();
  }

  public startMusic() {
    const el = this.ensureMusic();
    if (!el) return;
    el.muted = this.muted || this.musicMuted;
    if (el.paused) {
      el.play()
        .then(() => {
          this.musicStarted = true;
        })
        .catch(() => {
          // Will retry on next user gesture
        });
    }
  }

  public pauseMusic() {
    if (this.musicEl && !this.musicEl.paused) {
      this.musicEl.pause();
    }
  }

  public resumeMusic() {
    if (this.musicEl && this.musicStarted && !this.muted && !this.musicMuted) {
      this.musicEl.play().catch(() => {});
    }
  }

  public isMuted() {
    return this.muted;
  }

  public isMusicMuted() {
    return this.musicMuted;
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    if (this.musicEl) {
      this.musicEl.muted = this.muted || this.musicMuted;
    }
    if (this.muted && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    return this.muted;
  }

  public toggleMusic(): boolean {
    this.musicMuted = !this.musicMuted;
    if (this.musicEl) {
      this.musicEl.muted = this.muted || this.musicMuted;
      if (!this.musicMuted && !this.muted && this.musicEl.paused) {
        this.musicEl.play().catch(() => {});
      }
    }
    return this.musicMuted;
  }

  public stopAllVoice() {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
  }

  public dispose() {
    this.stopAllVoice();
    if (this.duckTimer !== null) {
      window.clearTimeout(this.duckTimer);
      this.duckTimer = null;
    }
    if (this.musicEl) {
      this.musicEl.pause();
      this.musicEl.src = '';
      this.musicEl = null;
    }
  }

  private duckMusic(durationMs: number) {
    if (!this.musicEl || this.muted || this.musicMuted) return;
    this.musicEl.volume = MUSIC_DUCK_VOL;
    if (this.duckTimer !== null) window.clearTimeout(this.duckTimer);
    this.duckTimer = window.setTimeout(() => {
      if (this.musicEl) this.musicEl.volume = MUSIC_NORMAL_VOL;
      this.duckTimer = null;
    }, durationMs);
  }

  private getCtx(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx) this.unlock();
    if (!this.ctx || this.ctx.state !== 'running') return null;
    return this.ctx;
  }

  /**
   * Plays iconic cartoon Grandma Natasha gibberish syllables (works 100% offline)
   * layered with Ukrainian speechSynthesis when available!
   */
  public speakGrandma(event: GrandmaVoiceEvent): string {
    const line = pick(GRANDMA_LINES[event]);
    if (this.muted) return line;

    const nowMs = performance.now();
    // Prevent patrol mutters from spamming over urgent lines
    if (event === 'patrol' && nowMs - this.lastVoiceTime < 6500) return line;
    this.lastVoiceTime = nowMs;

    this.duckMusic(event === 'patrol' ? 2100 : 2800);

    // 1. Expressive cartoon grandma voice formant syllables (always audible!)
    this.playGrandmaGibberish(event);

    // 2. Real Ukrainian voice line via SpeechSynthesis (graceful if no UK voice installed)
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(line);
        utter.lang = 'uk-UA';
        const voices = window.speechSynthesis.getVoices();
        const ukVoice =
          voices.find((v) => v.lang.toLowerCase().startsWith('uk')) ||
          voices.find((v) => /female|lesya|polina|natalia|olena|maria/i.test(v.name) && v.lang.toLowerCase().startsWith('uk'));
        if (ukVoice) {
          utter.voice = ukVoice;
          utter.pitch = event === 'alert' || event === 'bonk' ? 1.18 : event === 'patrol' ? 0.96 : 1.28;
          utter.rate = event === 'alert' || event === 'sneeze' || event === 'shock' ? 1.18 : 1.04;
          utter.volume = event === 'patrol' ? 0.65 : 0.92;
          window.speechSynthesis.speak(utter);
        }
      } catch {
        // Fallback gibberish already played!
      }
    }

    return line;
  }

  private playGrandmaGibberish(event: GrandmaVoiceEvent) {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Distinct melodic syllable contours per emotion (classic Neighbours from Hell feel!)
    const pattern: Array<[number, number, number]> =
      event === 'alert'
        ? [
            [330, 520, 0.11],
            [440, 310, 0.09],
            [380, 610, 0.14],
          ]
        : event === 'bonk'
        ? [
            [460, 220, 0.12],
            [350, 260, 0.11],
          ]
        : event === 'confused'
        ? [
            [290, 380, 0.12],
            [350, 440, 0.14],
          ]
        : event === 'patrol'
        ? [
            [240, 215, 0.11],
            [210, 245, 0.1],
            [230, 195, 0.12],
          ]
        : event === 'victory'
        ? [
            [520, 360, 0.14],
            [480, 290, 0.16],
            [390, 210, 0.22],
          ]
        : [
            // Prank startled shriek / grumble
            [540, 740, 0.12],
            [640, 390, 0.12],
            [420, 690, 0.16],
          ];

    let cursor = now;
    const vol = event === 'patrol' ? 0.055 : 0.11;

    for (const [fStart, fEnd, dur] of pattern) {
      const osc = ctx.createOscillator();
      const vib = ctx.createOscillator();
      const vibGain = ctx.createGain();
      const formant = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(fStart, cursor);
      osc.frequency.exponentialRampToValueAtTime(Math.max(80, fEnd), cursor + dur);

      // Elderly comedic vibrato wobble
      vib.frequency.value = event === 'patrol' ? 7 : 13;
      vibGain.gain.value = 14;
      vib.connect(vibGain);
      vibGain.connect(osc.frequency);

      // Warm nasal vocal formant filter
      formant.type = 'bandpass';
      formant.frequency.setValueAtTime(event === 'patrol' ? 720 : 1080, cursor);
      formant.Q.value = 2.8;

      gain.gain.setValueAtTime(0.001, cursor);
      gain.gain.linearRampToValueAtTime(vol, cursor + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, cursor + dur);

      osc.connect(formant);
      formant.connect(gain);
      gain.connect(ctx.destination);

      osc.start(cursor);
      vib.start(cursor);
      osc.stop(cursor + dur + 0.02);
      vib.stop(cursor + dur + 0.02);

      cursor += dur + 0.045;
    }
  }

  public playStep(soft = false) {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(soft ? 130 + Math.random() * 25 : 95 + Math.random() * 35, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.055);
    gain.gain.setValueAtTime(soft ? 0.032 : 0.055, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.065);
  }

  public playPickup() {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    [440, 587, 784].forEach((f, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now + i * 0.045);
      gain.gain.setValueAtTime(0.001, now + i * 0.045);
      gain.gain.linearRampToValueAtTime(0.11, now + i * 0.045 + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.045 + 0.14);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.045);
      osc.stop(now + i * 0.045 + 0.16);
    });
  }

  public playSetTrap() {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    [310, 465, 390].forEach((f, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(f, now + i * 0.05);
      gain.gain.setValueAtTime(0.06, now + i * 0.05);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.05 + 0.08);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.05);
      osc.stop(now + i * 0.05 + 0.09);
    });
  }

  public playHide() {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(92, now + 0.18);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 480;
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.21);
  }

  public playAlert() {
    const ctx = this.getCtx();
    if (ctx) {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(340, now);
      osc.frequency.exponentialRampToValueAtTime(790, now + 0.11);
      osc.frequency.exponentialRampToValueAtTime(520, now + 0.22);
      gain.gain.setValueAtTime(0.11, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.26);
    }
    this.speakGrandma('alert');
  }

  public playBonk() {
    const ctx = this.getCtx();
    if (ctx) {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(280, now);
      osc.frequency.exponentialRampToValueAtTime(55, now + 0.22);
      gain.gain.setValueAtTime(0.28, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.27);
    }
    window.setTimeout(() => this.speakGrandma('bonk'), 180);
  }

  public playPrank(key: string, reactionType?: GrandmaVoiceEvent) {
    const ctx = this.getCtx();
    if (ctx) {
      const now = ctx.currentTime;

      if (key === 'slip') {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(420, now);
        osc.frequency.exponentialRampToValueAtTime(1480, now + 0.24);
        osc.frequency.exponentialRampToValueAtTime(240, now + 0.56);
        gain.gain.setValueAtTime(0.14, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.58);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.6);
      } else if (key === 'sneeze' || key === 'boom') {
        const bufferSize = ctx.sampleRate * 0.45;
        const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
          data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.14));
        }
        const noise = ctx.createBufferSource();
        noise.buffer = buffer;
        const filter = ctx.createBiquadFilter();
        filter.type = key === 'sneeze' ? 'bandpass' : 'lowpass';
        filter.frequency.setValueAtTime(key === 'sneeze' ? 1400 : 380, now);
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.28, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
        noise.connect(filter);
        filter.connect(gain);
        gain.connect(ctx.destination);
        noise.start(now);
      } else if (key === 'toot') {
        const osc = ctx.createOscillator();
        const lfo = ctx.createOscillator();
        const lfoGain = ctx.createGain();
        const gain = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(110, now);
        osc.frequency.linearRampToValueAtTime(72, now + 0.52);
        lfo.frequency.value = 34;
        lfoGain.gain.value = 26;
        lfo.connect(lfoGain);
        lfoGain.connect(osc.frequency);
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 460;
        gain.gain.setValueAtTime(0.18, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.56);
        osc.connect(filter);
        filter.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        lfo.start(now);
        osc.stop(now + 0.58);
        lfo.stop(now + 0.58);
      } else if (key === 'zap') {
        for (let i = 0; i < 4; i++) {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sawtooth';
          osc.frequency.setValueAtTime(180 + (i % 2) * 90, now + i * 0.08);
          gain.gain.setValueAtTime(0.12, now + i * 0.08);
          gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.08 + 0.075);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now + i * 0.08);
          osc.stop(now + i * 0.08 + 0.08);
        }
      } else if (key === 'glue') {
        [190, 260, 175, 340].forEach((f, i) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(f, now + i * 0.09);
          osc.frequency.exponentialRampToValueAtTime(f * 2.1, now + i * 0.09 + 0.07);
          gain.gain.setValueAtTime(0.13, now + i * 0.09);
          gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.09 + 0.085);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now + i * 0.09);
          osc.stop(now + i * 0.09 + 0.09);
        });
      } else if (key === 'bubbles') {
        for (let i = 0; i < 6; i++) {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          const base = 320 + Math.random() * 440;
          osc.frequency.setValueAtTime(base, now + i * 0.065);
          osc.frequency.exponentialRampToValueAtTime(base * 1.9, now + i * 0.065 + 0.06);
          gain.gain.setValueAtTime(0.11, now + i * 0.065);
          gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.065 + 0.075);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now + i * 0.065);
          osc.stop(now + i * 0.065 + 0.08);
        }
      } else {
        for (let i = 0; i < 6; i++) {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'square';
          osc.frequency.setValueAtTime(i % 2 === 0 ? 1150 : 880, now + i * 0.075);
          gain.gain.setValueAtTime(0.09, now + i * 0.075);
          gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.075 + 0.065);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now + i * 0.075);
          osc.stop(now + i * 0.075 + 0.07);
        }
      }
    }

    // Grandma Natasha shouts her hilarious voice line right as the prank hits!
    window.setTimeout(() => {
      this.speakGrandma(reactionType ?? 'slip');
    }, 260);
  }

  public playVictory() {
    const ctx = this.getCtx();
    if (ctx) {
      const now = ctx.currentTime;
      [523.25, 659.25, 783.99, 1046.5].forEach((n, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(n, now + i * 0.11);
        gain.gain.setValueAtTime(0.15, now + i * 0.11);
        gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.11 + 0.38);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + i * 0.11);
        osc.stop(now + i * 0.11 + 0.4);
      });
    }
    window.setTimeout(() => this.speakGrandma('victory'), 450);
  }
}

export const sound = new SoundEngine();
