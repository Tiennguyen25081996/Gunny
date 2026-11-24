/**
 * Hệ thống âm thanh Procedural Sound Synthesis sử dụng hoàn toàn Web Audio API.
 * Không phụ thuộc file âm thanh bên ngoài, không lo lỗi CORS/404.
 */
export class SoundManager {
  private ctx: AudioContext | null = null;
  private chargeOsc: OscillatorNode | null = null;
  private chargeGain: GainNode | null = null;
  private isMuted: boolean = false;

  private initContext(): void {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  /**
   * Âm thanh gồng lực (Spacebar): Tần số tăng dần từ 200Hz lên 750Hz.
   */
  public startCharge(): void {
    if (this.isMuted) return;
    this.initContext();
    if (!this.ctx) return;

    this.stopCharge();

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(220, this.ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(750, this.ctx.currentTime + 1.8);

    gain.gain.setValueAtTime(0.08, this.ctx.currentTime);

    osc.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start();
    this.chargeOsc = osc;
    this.chargeGain = gain;
  }

  public stopCharge(): void {
    if (this.chargeOsc) {
      try {
        this.chargeOsc.stop();
        this.chargeOsc.disconnect();
      } catch {}
      this.chargeOsc = null;
    }
    if (this.chargeGain) {
      try {
        this.chargeGain.disconnect();
      } catch {}
      this.chargeGain = null;
    }
  }

  /**
   * Âm thanh bắn (Shoot thump/pop).
   */
  public playShoot(): void {
    if (this.isMuted) return;
    this.initContext();
    if (!this.ctx) return;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(380, this.ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(80, this.ctx.currentTime + 0.14);

    gain.gain.setValueAtTime(0.25, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.14);

    osc.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start();
    osc.stop(this.ctx.currentTime + 0.14);
  }

  /**
   * Âm thanh vụ nổ (Explosion): Tiếng ồn trắng có bộ lọc thông thấp (low-pass) và tiếng bass trầm.
   */
  public playExplosion(radius: number): void {
    if (this.isMuted) return;
    this.initContext();
    if (!this.ctx) return;

    const duration = Math.min(0.7, 0.3 + radius * 0.005);
    const bufferSize = this.ctx.sampleRate * duration;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);

    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(450, this.ctx.currentTime);
    filter.frequency.exponentialRampToValueAtTime(60, this.ctx.currentTime + duration);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.35, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + duration);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);

    noise.start();
    noise.stop(this.ctx.currentTime + duration);
  }

  /**
   * Âm thanh đóng băng (Freeze crystal chime).
   */
  public playFreeze(): void {
    if (this.isMuted) return;
    this.initContext();
    if (!this.ctx) return;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(950, this.ctx.currentTime);
    osc.frequency.linearRampToValueAtTime(1400, this.ctx.currentTime + 0.25);

    gain.gain.setValueAtTime(0.2, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.3);

    osc.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start();
    osc.stop(this.ctx.currentTime + 0.3);
  }

  /**
   * Âm thanh kích hoạt POW bốc lửa.
   */
  public playPOW(): void {
    if (this.isMuted) return;
    this.initContext();
    if (!this.ctx) return;

    const freqs = [261.63, 329.63, 392.0, 523.25]; // Hợp âm Đô trưởng C Major
    freqs.forEach((freq, idx) => {
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, this.ctx!.currentTime + idx * 0.05);

      gain.gain.setValueAtTime(0.08, this.ctx!.currentTime + idx * 0.05);
      gain.gain.exponentialRampToValueAtTime(0.001, this.ctx!.currentTime + 0.45);

      osc.connect(gain);
      gain.connect(this.ctx!.destination);

      osc.start(this.ctx!.currentTime + idx * 0.05);
      osc.stop(this.ctx!.currentTime + 0.45);
    });
  }

  /**
   * Tiếng bíp cảnh báo đếm ngược lượt (dưới 5 giây).
   */
  public playTimerBeep(): void {
    if (this.isMuted) return;
    this.initContext();
    if (!this.ctx) return;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, this.ctx.currentTime);

    gain.gain.setValueAtTime(0.12, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.1);

    osc.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start();
    osc.stop(this.ctx.currentTime + 0.1);
  }

  /**
   * Âm thanh hồi máu.
   */
  public playHeal(): void {
    if (this.isMuted) return;
    this.initContext();
    if (!this.ctx) return;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(440, this.ctx.currentTime);
    osc.frequency.linearRampToValueAtTime(880, this.ctx.currentTime + 0.3);

    gain.gain.setValueAtTime(0.18, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.35);

    osc.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start();
    osc.stop(this.ctx.currentTime + 0.35);
  }

  /**
   * Âm thanh máy bay giấy vút bay.
   */
  public playPaperPlane(): void {
    if (this.isMuted) return;
    this.initContext();
    if (!this.ctx) return;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(600, this.ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(300, this.ctx.currentTime + 0.4);

    gain.gain.setValueAtTime(0.15, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.4);

    osc.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start();
    osc.stop(this.ctx.currentTime + 0.4);
  }

  /**
   * Âm thanh búa đập lò rèn (Anvil strike) khi cường hóa.
   */
  public playHammerStrike(success: boolean): void {
    if (this.isMuted) return;
    this.initContext();
    if (!this.ctx) return;

    // Tiếng búa kim loại đập vào đe (Metallic clang)
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(540, this.ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(120, this.ctx.currentTime + 0.2);

    gain.gain.setValueAtTime(0.3, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.2);

    osc.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start();
    osc.stop(this.ctx.currentTime + 0.2);

    // Tiếng vang sau đó tùy theo thành công hay thất bại
    if (success) {
      const chords = [523.25, 659.25, 783.99]; // C - E - G (Keng leng keng)
      chords.forEach((f, idx) => {
        const chime = this.ctx!.createOscillator();
        const chimeGain = this.ctx!.createGain();
        const startT = this.ctx!.currentTime + 0.15 + idx * 0.08;

        chime.type = 'sine';
        chime.frequency.setValueAtTime(f, startT);
        chimeGain.gain.setValueAtTime(0.15, startT);
        chimeGain.gain.exponentialRampToValueAtTime(0.001, startT + 0.4);

        chime.connect(chimeGain);
        chimeGain.connect(this.ctx!.destination);

        chime.start(startT);
        chime.stop(startT + 0.4);
      });
    } else {
      const failOsc = this.ctx.createOscillator();
      const failGain = this.ctx.createGain();
      const startT = this.ctx.currentTime + 0.18;

      failOsc.type = 'sawtooth';
      failOsc.frequency.setValueAtTime(160, startT);
      failOsc.frequency.linearRampToValueAtTime(70, startT + 0.35);

      failGain.gain.setValueAtTime(0.18, startT);
      failGain.gain.exponentialRampToValueAtTime(0.01, startT + 0.35);

      failOsc.connect(failGain);
      failGain.connect(this.ctx.destination);

      failOsc.start(startT);
      failOsc.stop(startT + 0.35);
    }
  }

  /**
   * Âm thanh kích hoạt ngọc (Gem proc chime) trong trận chiến.
   */
  public playGemProc(): void {
    if (this.isMuted) return;
    this.initContext();
    if (!this.ctx) return;

    const freqs = [1760, 2637]; // A6 & E7
    freqs.forEach((freq, idx) => {
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      const startTime = this.ctx!.currentTime + idx * 0.04;

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, startTime);

      gain.gain.setValueAtTime(0.2, startTime);
      gain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.28);

      osc.connect(gain);
      gain.connect(this.ctx!.destination);

      osc.start(startTime);
      osc.stop(startTime + 0.28);
    });
  }

  public toggleMute(): boolean {
    this.isMuted = !this.isMuted;
    if (this.isMuted) this.stopCharge();
    return this.isMuted;
  }
}
