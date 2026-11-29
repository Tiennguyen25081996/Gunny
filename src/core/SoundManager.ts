/**
 * SoundManager.ts - Hệ thống âm thanh Procedural Sound Synthesis chuẩn Flash Gunny (DDTank 2009-2012)
 * Sử dụng hoàn toàn Web Audio API đa kênh (SFX + BGM Synthesizer).
 * 100% tự sinh âm thanh, không phụ thuộc file ngoài, không lo lỗi CORS/404 hay autoplay block.
 */

export type WeaponSoundId = 'bazooka' | 'brick' | 'thunder' | 'fridge' | 'boomerang' | string;

export class SoundManager {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private bgmGain: GainNode | null = null;

  // Gồng lực (Charging loop)
  private chargeOsc1: OscillatorNode | null = null;
  private chargeOsc2: OscillatorNode | null = null;
  private chargeGain: GainNode | null = null;
  private lastChargeDiv: number = -1;

  // Throttling cho bước chân & chỉnh góc
  private lastFootstepTime: number = 0;
  private lastAngleTickTime: number = 0;

  // Trạng thái BGM
  private currentBgm: 'none' | 'lobby' | 'battle' = 'none';
  private bgmTimer: number | null = null;
  private bgmStep: number = 0;
  private nextNoteTime: number = 0;
  private isBgPaused: boolean = false;

  public isMuted: boolean = false;
  public masterVolume: number = 1.0;
  public bgmVolume: number = 0.32;
  public sfxVolume: number = 0.75;

  constructor() {
    // Tự động unlock AudioContext khi người dùng tương tác lần đầu
    if (typeof window !== 'undefined') {
      const unlock = () => {
        this.initContext();
        window.removeEventListener('pointerdown', unlock);
        window.removeEventListener('keydown', unlock);
        window.removeEventListener('touchstart', unlock);
      };
      window.addEventListener('pointerdown', unlock, { passive: true });
      window.addEventListener('keydown', unlock, { passive: true });
      window.addEventListener('touchstart', unlock, { passive: true });
    }
  }

  public initContext(): void {
    if (typeof window === 'undefined') return;

    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;

      this.ctx = new AudioCtx();

      // Master Gain
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.setValueAtTime(this.isMuted ? 0 : this.masterVolume, this.ctx.currentTime);
      this.masterGain.connect(this.ctx.destination);

      // SFX Gain
      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.setValueAtTime(this.sfxVolume, this.ctx.currentTime);
      this.sfxGain.connect(this.masterGain);

      // BGM Gain
      this.bgmGain = this.ctx.createGain();
      this.bgmGain.gain.setValueAtTime(this.bgmVolume, this.ctx.currentTime);
      this.bgmGain.connect(this.masterGain);
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  // ==========================================
  // 1. GỒNG LỰC (SPACEBAR CHARGING LOOP)
  // ==========================================

  /**
   * Bắt đầu gồng lực khi nhấn giữ Space:
   * Âm thanh năng lượng hum mượt mà với dải tần số tăng đồng bộ theo lực bắn.
   */
  public startCharge(): void {
    if (this.isMuted) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;

    this.stopCharge();
    this.lastChargeDiv = 0;

    const t = this.ctx.currentTime;
    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc1.type = 'triangle';
    osc1.frequency.setValueAtTime(220, t);

    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(440, t);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(800, t);

    gain.gain.setValueAtTime(0.01, t);
    gain.gain.linearRampToValueAtTime(0.18, t + 0.08);

    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);

    osc1.start(t);
    osc2.start(t);

    this.chargeOsc1 = osc1;
    this.chargeOsc2 = osc2;
    this.chargeGain = gain;
  }

  /**
   * Cập nhật tần số âm thanh gồng lực theo % lực bắn thực tế (0 - 100).
   * Kèm tiếng tick nhịp nhàng khi vượt qua các mốc 10 vạch lực Gunny.
   */
  public updateCharge(power: number): void {
    if (this.isMuted || !this.ctx || !this.chargeOsc1 || !this.chargeOsc2) return;

    const clamped = Math.max(0, Math.min(100, power));
    const targetFreq1 = 220 + (clamped / 100) * 440; // 220Hz -> 660Hz
    const targetFreq2 = targetFreq1 * 2; // Họa âm bậc 2

    const t = this.ctx.currentTime;
    this.chargeOsc1.frequency.setTargetAtTime(targetFreq1, t, 0.02);
    this.chargeOsc2.frequency.setTargetAtTime(targetFreq2, t, 0.02);

    // Kiểm tra vạch lực 10 chia
    const div = Math.floor(clamped / 10);
    if (div !== this.lastChargeDiv && div > 0) {
      this.lastChargeDiv = div;
      if (div === 5) {
        // Mốc 50% lực: tiếng chuông điểm nhấn
        this.playBeepTone(523.25, 0.08, 0.2, 'sine');
      } else if (div === 10) {
        // Mốc 100% lực: tiếng chuông đỉnh
        this.playBeepTone(880, 0.1, 0.22, 'sine');
      } else {
        // Vạch thông thường: tick nhẹ
        this.playBeepTone(400 + div * 25, 0.03, 0.12, 'triangle');
      }
    }
  }

  /**
   * Dừng gồng lực khi nhả Space: Tắt êm và phát tiếng "Phụt!" phóng đạn.
   */
  public stopCharge(): void {
    if (this.chargeGain && this.ctx) {
      const t = this.ctx.currentTime;
      try {
        this.chargeGain.gain.setValueAtTime(this.chargeGain.gain.value, t);
        this.chargeGain.gain.exponentialRampToValueAtTime(0.001, t + 0.04);
        setTimeout(() => {
          this.chargeOsc1?.stop();
          this.chargeOsc1?.disconnect();
          this.chargeOsc2?.stop();
          this.chargeOsc2?.disconnect();
          this.chargeGain?.disconnect();
          this.chargeOsc1 = null;
          this.chargeOsc2 = null;
          this.chargeGain = null;
        }, 50);
      } catch {
        this.chargeOsc1 = null;
        this.chargeOsc2 = null;
        this.chargeGain = null;
      }
    }
  }

  // ==========================================
  // 2. ÂM THANH BẮN CỦA TỪNG VŨ KHÍ (SHOOT SFX)
  // ==========================================

  /**
   * Âm thanh khai hỏa đặc trưng cho từng loại vũ khí Gunny và POW:
   * - Bazooka: Tiếng đại bác nổ trầm vang có khói thuốc súng.
   * - Lu Gạch: Tiếng bắn bẩy gỗ "Vút... Bộp!".
   * - Sấm Sét: Tiếng tia điện cao thế nứt toác và sấm rền.
   * - Tủ Thuốc: Tiếng chốt cơ khí "Cạch!" và hơi nén "Xì...".
   * - Boomerang: Tiếng lưỡi phi tiêu xoay rít trong gió.
   * - POW: Tiếng đại pháo siêu thanh nổ rung màn hình.
   */
  public playShoot(weaponId?: WeaponSoundId, isPOW: boolean = false): void {
    if (this.isMuted) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;

    const t = this.ctx.currentTime;

    // A. Nếu là đạn POW: tiếng nổ siêu thanh cực đại
    if (isPOW) {
      this.playPowLaunch();
      return;
    }

    const wId = weaponId || 'bazooka';

    if (wId === 'bazooka') {
      // 1. Tiếng đanh thuốc súng ban đầu (Crack)
      this.playNoiseBurst(0.06, 1200, 0.35, 'bandpass');

      // 2. Thân đại bác trầm vang (Cannon Boom)
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(180, t);
      osc.frequency.exponentialRampToValueAtTime(42, t + 0.32);

      gain.gain.setValueAtTime(0.4, t);
      gain.gain.exponentialRampToValueAtTime(0.01, t + 0.32);

      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.32);
    } else if (wId === 'brick') {
      // Lu gạch: Tiếng bắn bẩy gỗ bung mạnh + tiếng xé gió nặng
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(320, t);
      osc.frequency.exponentialRampToValueAtTime(90, t + 0.22);

      gain.gain.setValueAtTime(0.35, t);
      gain.gain.exponentialRampToValueAtTime(0.01, t + 0.22);

      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.22);

      this.playNoiseBurst(0.18, 550, 0.25, 'lowpass');
    } else if (wId === 'thunder') {
      // Sấm sét: Tia điện hồ quang nứt toác + sấm rền
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(1200, t);
      osc.frequency.exponentialRampToValueAtTime(150, t + 0.28);

      gain.gain.setValueAtTime(0.28, t);
      gain.gain.exponentialRampToValueAtTime(0.01, t + 0.28);

      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.28);

      this.playNoiseBurst(0.22, 2200, 0.22, 'highpass');
    } else if (wId === 'fridge') {
      // Tủ thuốc/Tủ lạnh: Chốt kim loại cạch + xì hơi nén
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(650, t);
      osc.frequency.exponentialRampToValueAtTime(180, t + 0.15);

      gain.gain.setValueAtTime(0.3, t);
      gain.gain.exponentialRampToValueAtTime(0.01, t + 0.15);

      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.15);

      this.playNoiseBurst(0.2, 1400, 0.2, 'bandpass');
    } else if (wId === 'boomerang') {
      // Boomerang: Phi tiêu rít xoay tít trong không khí (Doppler sweep)
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(450, t);
      osc.frequency.linearRampToValueAtTime(800, t + 0.1);
      osc.frequency.linearRampToValueAtTime(350, t + 0.25);

      gain.gain.setValueAtTime(0.25, t);
      gain.gain.exponentialRampToValueAtTime(0.01, t + 0.25);

      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.25);
    } else {
      // Mặc định
      this.playNoiseBurst(0.08, 900, 0.3, 'lowpass');
    }
  }

  private playPowLaunch(): void {
    if (!this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;

    // Sóng năng lượng rít cao
    const screamer = this.ctx.createOscillator();
    const sGain = this.ctx.createGain();
    screamer.type = 'sawtooth';
    screamer.frequency.setValueAtTime(900, t);
    screamer.frequency.exponentialRampToValueAtTime(160, t + 0.45);
    sGain.gain.setValueAtTime(0.4, t);
    sGain.gain.exponentialRampToValueAtTime(0.01, t + 0.45);
    screamer.connect(sGain);
    sGain.connect(this.sfxGain);
    screamer.start(t);
    screamer.stop(t + 0.45);

    // Tiếng đùng chấn động
    const sub = this.ctx.createOscillator();
    const subGain = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(220, t);
    sub.frequency.exponentialRampToValueAtTime(35, t + 0.55);
    subGain.gain.setValueAtTime(0.5, t);
    subGain.gain.exponentialRampToValueAtTime(0.01, t + 0.55);
    sub.connect(subGain);
    subGain.connect(this.sfxGain);
    sub.start(t);
    sub.stop(t + 0.55);

    this.playNoiseBurst(0.35, 1600, 0.4, 'lowpass');
  }

  // ==========================================
  // 3. ÂM THANH VỤ NỔ (EXPLOSIONS & IMPACTS)
  // ==========================================

  /**
   * Âm thanh vụ nổ chân thực:
   * - Nổ thường: Tiếng đùng sắc nét + bass lan tỏa theo bán kính hố nổ.
   * - Nổ POW: Đại địa chấn 2 tầng nổ vang dội.
   */
  public playExplosion(radius: number, isPOW: boolean = false): void {
    if (this.isMuted) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;

    const t = this.ctx.currentTime;
    const duration = isPOW ? 0.85 : Math.min(0.65, 0.3 + radius * 0.005);

    // 1. Tiếng va chạm nổ ban đầu (Transient Crack)
    this.playNoiseBurst(0.08, isPOW ? 3000 : 1800, isPOW ? 0.5 : 0.35, 'bandpass');

    // 2. Thân vụ nổ (Explosion Body Rumble)
    const bufferSize = Math.floor(this.ctx.sampleRate * duration);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(isPOW ? 650 : 480, t);
    filter.frequency.exponentialRampToValueAtTime(45, t + duration);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(isPOW ? 0.55 : 0.4, t);
    gain.gain.exponentialRampToValueAtTime(0.01, t + duration);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);

    noise.start(t);
    noise.stop(t + duration);

    // 3. Tiếng Sub-Bass chấn động mặt đất
    const sub = this.ctx.createOscillator();
    const subGain = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(isPOW ? 140 : 110, t);
    sub.frequency.exponentialRampToValueAtTime(isPOW ? 28 : 35, t + duration);

    subGain.gain.setValueAtTime(isPOW ? 0.45 : 0.3, t);
    subGain.gain.exponentialRampToValueAtTime(0.01, t + duration);

    sub.connect(subGain);
    subGain.connect(this.sfxGain);
    sub.start(t);
    sub.stop(t + duration);
  }

  // ==========================================
  // 4. CÁC HIỆU ỨNG CHIẾN THUẬT & TRẬN ĐẤU
  // ==========================================

  /**
   * Kích hoạt Tuyệt Kỹ Nộ POW! (Phím B).
   */
  public playPOW(): void {
    if (this.isMuted) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;

    // Hợp âm anh hùng Đô trưởng C Major rực lửa: C4, E4, G4, C5
    const freqs = [261.63, 329.63, 392.0, 523.25];
    freqs.forEach((freq, idx) => {
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      const startT = this.ctx!.currentTime + idx * 0.04;

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, startT);

      gain.gain.setValueAtTime(0.12, startT);
      gain.gain.exponentialRampToValueAtTime(0.001, startT + 0.42);

      osc.connect(gain);
      gain.connect(this.sfxGain!);

      osc.start(startT);
      osc.stop(startT + 0.42);
    });

    this.playNoiseBurst(0.3, 1200, 0.25, 'bandpass');
  }

  /**
   * Tiếng báo hiệu Nộ khí đầy 100%.
   */
  public playPOWReady(): void {
    if (this.isMuted) return;
    this.playChimePair(783.99, 1046.5, 0.15); // G5 -> C6
  }

  /**
   * Sử dụng đạo cụ chiến đấu (+1, +2, 3 tia, +50%, bay, băng, ẩn, máu).
   */
  public playItemUse(itemId?: string): void {
    if (this.isMuted) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;

    if (itemId === 'heal') {
      this.playHeal();
      return;
    }
    if (itemId === 'freeze') {
      this.playFreeze();
      return;
    }
    if (itemId === 'airplane') {
      this.playPaperPlane();
      return;
    }

    // Âm thanh kích hoạt cơ khí kỹ thuật số Gunny: Keng!
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'square';
    osc.frequency.setValueAtTime(880, t);
    osc.frequency.setValueAtTime(1320, t + 0.04);

    gain.gain.setValueAtTime(0.15, t);
    gain.gain.exponentialRampToValueAtTime(0.01, t + 0.14);

    osc.connect(gain);
    gain.connect(this.sfxGain);

    osc.start(t);
    osc.stop(t + 0.14);
  }

  /**
   * Chuyển lượt: Chuông DING DING báo hiệu lượt người chơi.
   */
  public playTurnStart(isHuman: boolean): void {
    if (this.isMuted) return;
    if (isHuman) {
      // 2 nốt chuông C6 -> E6 kinh điển báo tới lượt bạn
      this.playChimePair(1046.5, 1318.51, 0.22);
    } else {
      // Tiếng gõ nhẹ tới lượt đối thủ
      this.playBeepTone(480, 0.06, 0.12, 'triangle');
    }
  }

  /**
   * Đếm ngược lượt (<= 5s): Bíp cảnh báo dồn dập.
   */
  public playTimerBeep(secondsLeft?: number): void {
    if (this.isMuted) return;
    const freq = secondsLeft !== undefined && secondsLeft <= 2 ? 1174.66 : 880;
    this.playBeepTone(freq, 0.08, 0.18, 'sine');
  }

  /**
   * Bước chân di chuyển (Footstep): Giới hạn nhịp mỗi 180ms.
   */
  public playFootstep(): void {
    if (this.isMuted) return;
    const now = performance.now();
    if (now - this.lastFootstepTime < 180) return;
    this.lastFootstepTime = now;

    this.initContext();
    if (!this.ctx || !this.sfxGain) return;

    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(140 + Math.random() * 20, t);
    osc.frequency.exponentialRampToValueAtTime(75, t + 0.06);

    gain.gain.setValueAtTime(0.12, t);
    gain.gain.exponentialRampToValueAtTime(0.01, t + 0.06);

    osc.connect(gain);
    gain.connect(this.sfxGain);

    osc.start(t);
    osc.stop(t + 0.06);
  }

  /**
   * Tinh chỉnh góc bắn (Angle adjustment click): Giới hạn nhịp mỗi 90ms.
   */
  public playAngleTick(): void {
    if (this.isMuted) return;
    const now = performance.now();
    if (now - this.lastAngleTickTime < 90) return;
    this.lastAngleTickTime = now;

    this.playBeepTone(1450, 0.02, 0.09, 'triangle');
  }

  /**
   * Nhân vật bị trúng đạn (Hurt grunt / scream).
   */
  public playHurt(isFatal: boolean = false): void {
    if (this.isMuted) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;

    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(isFatal ? 320 : 260, t);
    osc.frequency.exponentialRampToValueAtTime(isFatal ? 60 : 120, t + (isFatal ? 0.35 : 0.18));

    gain.gain.setValueAtTime(0.28, t);
    gain.gain.exponentialRampToValueAtTime(0.01, t + (isFatal ? 0.35 : 0.18));

    osc.connect(gain);
    gain.connect(this.sfxGain);

    osc.start(t);
    osc.stop(t + (isFatal ? 0.35 : 0.18));

    if (isFatal) {
      // Hồn ma bay lên: Tiếng leng keng thiên thần
      this.playChimePair(1318.51, 1760.0, 0.3);
    }
  }

  /**
   * Bắn trúng Chí Mạng (CRITICAL HIT!).
   */
  public playCrit(): void {
    if (this.isMuted) return;
    this.playChimePair(1567.98, 2349.32, 0.28); // G6 -> D7
  }

  /**
   * Băng đóng băng đối thủ.
   */
  public playFreeze(): void {
    if (this.isMuted) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;

    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(950, t);
    osc.frequency.linearRampToValueAtTime(1480, t + 0.25);

    gain.gain.setValueAtTime(0.22, t);
    gain.gain.exponentialRampToValueAtTime(0.01, t + 0.3);

    osc.connect(gain);
    gain.connect(this.sfxGain);

    osc.start(t);
    osc.stop(t + 0.3);
  }

  /**
   * Hồi máu (HP Recovery Sparkle).
   */
  public playHeal(): void {
    if (this.isMuted) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;

    const notes = [440, 554.37, 659.25, 880]; // A4, C#5, E5, A5
    notes.forEach((freq, idx) => {
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      const startT = this.ctx!.currentTime + idx * 0.06;

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, startT);

      gain.gain.setValueAtTime(0.18, startT);
      gain.gain.exponentialRampToValueAtTime(0.001, startT + 0.3);

      osc.connect(gain);
      gain.connect(this.sfxGain!);

      osc.start(startT);
      osc.stop(startT + 0.3);
    });
  }

  /**
   * Máy bay giấy vút bay.
   */
  public playPaperPlane(): void {
    if (this.isMuted) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;

    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(580, t);
    osc.frequency.exponentialRampToValueAtTime(280, t + 0.38);

    gain.gain.setValueAtTime(0.18, t);
    gain.gain.exponentialRampToValueAtTime(0.01, t + 0.38);

    osc.connect(gain);
    gain.connect(this.sfxGain);

    osc.start(t);
    osc.stop(t + 0.38);
  }

  /**
   * Búa đập lò rèn (Anvil Clang & Chime).
   */
  public playHammerStrike(success: boolean): void {
    if (this.isMuted) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;

    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(560, t);
    osc.frequency.exponentialRampToValueAtTime(140, t + 0.22);

    gain.gain.setValueAtTime(0.35, t);
    gain.gain.exponentialRampToValueAtTime(0.01, t + 0.22);

    osc.connect(gain);
    gain.connect(this.sfxGain);

    osc.start(t);
    osc.stop(t + 0.22);

    this.playNoiseBurst(0.12, 2800, 0.25, 'highpass');

    if (success) {
      const chords = [523.25, 659.25, 783.99, 1046.5]; // C - E - G - C
      chords.forEach((f, idx) => {
        const chime = this.ctx!.createOscillator();
        const chimeGain = this.ctx!.createGain();
        const startT = this.ctx!.currentTime + 0.16 + idx * 0.07;

        chime.type = 'sine';
        chime.frequency.setValueAtTime(f, startT);
        chimeGain.gain.setValueAtTime(0.18, startT);
        chimeGain.gain.exponentialRampToValueAtTime(0.001, startT + 0.4);

        chime.connect(chimeGain);
        chimeGain.connect(this.sfxGain!);

        chime.start(startT);
        chime.stop(startT + 0.4);
      });
    } else {
      const failOsc = this.ctx.createOscillator();
      const failGain = this.ctx.createGain();
      const startT = t + 0.18;

      failOsc.type = 'sawtooth';
      failOsc.frequency.setValueAtTime(160, startT);
      failOsc.frequency.linearRampToValueAtTime(70, startT + 0.35);

      failGain.gain.setValueAtTime(0.2, startT);
      failGain.gain.exponentialRampToValueAtTime(0.01, startT + 0.35);

      failOsc.connect(failGain);
      failGain.connect(this.sfxGain);

      failOsc.start(startT);
      failOsc.stop(startT + 0.35);
    }
  }

  /**
   * Kích hoạt Châu Báu (Gem Proc Chime).
   */
  public playGemProc(): void {
    if (this.isMuted) return;
    this.playChimePair(1760, 2637, 0.25);
  }

  /**
   * Lật bài may mắn sau trận (Card Flip).
   */
  public playCardFlip(): void {
    if (this.isMuted) return;
    this.playNoiseBurst(0.08, 900, 0.25, 'bandpass');
    this.playChimePair(1046.5, 1567.98, 0.2);
  }

  /**
   * Click nút giao diện UI.
   */
  public playClick(): void {
    if (this.isMuted) return;
    this.playBeepTone(920, 0.03, 0.14, 'sine');
  }

  /**
   * Khúc nhạc chiến thắng (Victory Fanfare).
   */
  public playVictory(): void {
    if (this.isMuted) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;

    // Khúc kèn đồng khải hoàn Gunny: G4 -> C5 -> E5 -> G5 -> C6
    const notes = [
      { f: 392.0, d: 0.12 },
      { f: 523.25, d: 0.12 },
      { f: 659.25, d: 0.12 },
      { f: 783.99, d: 0.25 },
      { f: 1046.5, d: 0.6 }
    ];

    let tAccum = 0;
    notes.forEach((n) => {
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      const startT = this.ctx!.currentTime + tAccum;

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(n.f, startT);

      gain.gain.setValueAtTime(0.25, startT);
      gain.gain.exponentialRampToValueAtTime(0.001, startT + n.d);

      osc.connect(gain);
      gain.connect(this.sfxGain!);

      osc.start(startT);
      osc.stop(startT + n.d);

      tAccum += n.d * 0.85;
    });
  }

  /**
   * Khúc nhạc thất bại (Defeat Trombone Slide).
   */
  public playDefeat(): void {
    if (this.isMuted) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;

    // 4 nốt tuột dốc u sầu hài hước: F4 -> E4 -> Eb4 -> D4 (kéo dài)
    const notes = [
      { f: 349.23, d: 0.2 },
      { f: 329.63, d: 0.2 },
      { f: 311.13, d: 0.2 },
      { f: 293.66, d: 0.65 }
    ];

    let tAccum = 0;
    notes.forEach((n, idx) => {
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      const startT = this.ctx!.currentTime + tAccum;

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(n.f, startT);
      if (idx === notes.length - 1) {
        osc.frequency.linearRampToValueAtTime(n.f * 0.8, startT + n.d);
      }

      gain.gain.setValueAtTime(0.2, startT);
      gain.gain.exponentialRampToValueAtTime(0.001, startT + n.d);

      osc.connect(gain);
      gain.connect(this.sfxGain!);

      osc.start(startT);
      osc.stop(startT + n.d);

      tAccum += n.d;
    });
  }

  // ==========================================
  // 5. BGM ENGINE (NHẠC NỀN TỔNG HỢP PROCEDURAL)
  // ==========================================

  /**
   * Bật nhạc nền Sảnh chờ (Lobby BGM) - Vui nhộn, rộn ràng, cổ điển Gunny.
   */
  public startLobbyMusic(): void {
    if (this.currentBgm === 'lobby') return;
    this.stopMusic();
    this.currentBgm = 'lobby';
    this.bgmStep = 0;
    this.initContext();
    this.scheduleBgmLoop();
  }

  /**
   * Bật nhạc nền Trận chiến (Battle BGM) - Kịch tính, thôi thúc, dồn dập.
   */
  public startBattleMusic(): void {
    if (this.currentBgm === 'battle') return;
    this.stopMusic();
    this.currentBgm = 'battle';
    this.bgmStep = 0;
    this.initContext();
    this.scheduleBgmLoop();
  }

  /**
   * Dừng nhạc nền.
   */
  private clearBgmTimer(): void {
    if (this.bgmTimer !== null) {
      window.clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  }

  public setBackgroundPaused(paused: boolean): void {
    this.isBgPaused = paused;
    if (paused) {
      this.stopCharge();
      this.clearBgmTimer();
      if (this.ctx && this.ctx.state === 'running') {
        this.ctx.suspend().catch(() => {});
      }
      return;
    }
    if (this.ctx && this.ctx.state === 'suspended' && !this.isMuted) {
      this.ctx.resume().catch(() => {});
    }
    if (!this.isMuted && this.currentBgm !== 'none') {
      this.scheduleBgmLoop();
    }
  }

  public stopMusic(): void {
    this.clearBgmTimer();
    this.currentBgm = 'none';
  }

  private scheduleBgmLoop(): void {
    this.clearBgmTimer();
    if (!this.ctx || this.currentBgm === 'none' || this.isMuted || this.isBgPaused) return;
    const tempo = this.currentBgm === 'lobby' ? 120 : 136;
    const intervalMs = (60 / tempo / 2) * 1000; // Nốt móc đơn (Eighth note)

    this.nextNoteTime = this.ctx.currentTime + 0.05;

    this.bgmTimer = window.setInterval(() => {
      if (!this.ctx || this.isMuted || this.isBgPaused || this.currentBgm === 'none') return;

      const now = this.ctx.currentTime;
      if (now - this.nextNoteTime > 0.4) {
        this.nextNoteTime = now + 0.05;
      }
      while (this.nextNoteTime < now + 0.2) {
        if (this.currentBgm === 'lobby') {
          this.playLobbyBgmStep(this.bgmStep, this.nextNoteTime);
        } else if (this.currentBgm === 'battle') {
          this.playBattleBgmStep(this.bgmStep, this.nextNoteTime);
        }
        this.bgmStep = (this.bgmStep + 1) % 32;
        this.nextNoteTime += 60 / tempo / 2;
      }
    }, intervalMs / 2);
  }

  /**
   * Giai điệu nhạc Sảnh Gunny (16 phách lặp 32 nhịp):
   * Bass nảy vui nhộn + Melody Marimba ấm áp tươi sáng.
   */
  private playLobbyBgmStep(step: number, time: number): void {
    if (!this.ctx || !this.bgmGain) return;

    // 1. Bassline vui nhộn (C3 -> G2 -> A2 -> F2)
    const bassNotes = [
      130.81, 0, 130.81, 0, 98.0, 0, 98.0, 0,
      110.0, 0, 110.0, 0, 87.31, 0, 98.0, 0,
      130.81, 0, 130.81, 0, 98.0, 0, 98.0, 0,
      110.0, 0, 110.0, 0, 87.31, 0, 98.0, 0
    ];
    const bassFreq = bassNotes[step];
    if (bassFreq > 0) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(bassFreq, time);
      gain.gain.setValueAtTime(0.18, time);
      gain.gain.exponentialRampToValueAtTime(0.001, time + 0.16);
      osc.connect(gain);
      gain.connect(this.bgmGain);
      osc.start(time);
      osc.stop(time + 0.16);
    }

    // 2. Melody Marimba ấm áp Gunny (E4 - G4 - A4 - C5...)
    const melodyNotes = [
      329.63, 0, 392.0, 0, 440.0, 0, 523.25, 0,
      493.88, 0, 392.0, 0, 329.63, 0, 0, 0,
      329.63, 0, 392.0, 0, 523.25, 0, 587.33, 0,
      523.25, 0, 440.0, 0, 392.0, 0, 0, 0
    ];
    const melFreq = melodyNotes[step];
    if (melFreq > 0) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(melFreq, time);
      gain.gain.setValueAtTime(0.15, time);
      gain.gain.exponentialRampToValueAtTime(0.001, time + 0.18);
      osc.connect(gain);
      gain.connect(this.bgmGain);
      osc.start(time);
      osc.stop(time + 0.18);
    }
  }

  /**
   * Giai điệu nhạc Trận Đấu (D Minor / A Minor):
   * Bass điện dồn dập + tiếng trống nhịp điệu + hợp âm chiến đấu.
   */
  private playBattleBgmStep(step: number, time: number): void {
    if (!this.ctx || !this.bgmGain) return;

    // 1. Bassline dồn dập điện tử (D2 -> F2 -> G2 -> A2)
    const battleBass = [
      73.42, 73.42, 0, 73.42, 87.31, 87.31, 0, 87.31,
      98.0, 98.0, 0, 98.0, 110.0, 110.0, 0, 110.0,
      73.42, 73.42, 0, 73.42, 87.31, 87.31, 0, 87.31,
      98.0, 98.0, 0, 98.0, 110.0, 98.0, 87.31, 65.41
    ];
    const bFreq = battleBass[step];
    if (bFreq > 0) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(bFreq, time);

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(400, time);

      gain.gain.setValueAtTime(0.16, time);
      gain.gain.exponentialRampToValueAtTime(0.001, time + 0.12);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.bgmGain);
      osc.start(time);
      osc.stop(time + 0.12);
    }

    // 2. Trống nhịp Snare / Hihat
    if (step % 4 === 2) {
      // Snare hit
      this.playNoiseBurst(0.06, 1800, 0.14, 'bandpass', this.bgmGain);
    } else if (step % 2 === 0) {
      // Hi-hat tick
      this.playNoiseBurst(0.02, 5000, 0.08, 'highpass', this.bgmGain);
    }

    // 3. Kèn đồng chiến đấu Staccato
    const brassNotes = [
      0, 0, 293.66, 0, 0, 0, 349.23, 0,
      0, 0, 392.0, 0, 0, 0, 440.0, 0,
      0, 0, 293.66, 0, 0, 0, 349.23, 0,
      0, 0, 440.0, 0, 0, 0, 587.33, 0
    ];
    const brassFreq = brassNotes[step];
    if (brassFreq > 0) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(brassFreq, time);
      gain.gain.setValueAtTime(0.14, time);
      gain.gain.exponentialRampToValueAtTime(0.001, time + 0.15);
      osc.connect(gain);
      gain.connect(this.bgmGain);
      osc.start(time);
      osc.stop(time + 0.15);
    }
  }

  // ==========================================
  // 6. TIỆN ÍCH TỔNG HỢP ÂM THANH NGUYÊN BẢN
  // ==========================================

  private playBeepTone(freq: number, duration: number, volume: number, type: OscillatorType): void {
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);

    gain.gain.setValueAtTime(volume, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + duration);

    osc.connect(gain);
    gain.connect(this.sfxGain);

    osc.start(t);
    osc.stop(t + duration);
  }

  private playChimePair(f1: number, f2: number, duration: number): void {
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;

    [f1, f2].forEach((freq, idx) => {
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      const startT = t + idx * 0.05;

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, startT);

      gain.gain.setValueAtTime(0.2, startT);
      gain.gain.exponentialRampToValueAtTime(0.001, startT + duration);

      osc.connect(gain);
      gain.connect(this.sfxGain!);

      osc.start(startT);
      osc.stop(startT + duration);
    });
  }

  private playNoiseBurst(
    duration: number,
    filterFreq: number,
    volume: number,
    filterType: BiquadFilterType,
    dest?: GainNode
  ): void {
    this.initContext();
    if (!this.ctx) return;
    const targetDest = dest || this.sfxGain;
    if (!targetDest) return;

    const t = this.ctx.currentTime;
    const bufferSize = Math.max(1, Math.floor(this.ctx.sampleRate * duration));
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(filterFreq, t);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + duration);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(targetDest);

    noise.start(t);
    noise.stop(t + duration);
  }

  public setMasterVolume(vol: number): void {
    this.masterVolume = Math.max(0, Math.min(1, vol));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setValueAtTime(this.isMuted ? 0 : this.masterVolume, this.ctx.currentTime);
    }
  }

  public setBgmVolume(vol: number): void {
    this.bgmVolume = Math.max(0, Math.min(1, vol));
    if (this.bgmGain && this.ctx) {
      this.bgmGain.gain.setValueAtTime(this.bgmVolume, this.ctx.currentTime);
    }
  }

  public setSfxVolume(vol: number): void {
    this.sfxVolume = Math.max(0, Math.min(1, vol));
    if (this.sfxGain && this.ctx) {
      this.sfxGain.gain.setValueAtTime(this.sfxVolume, this.ctx.currentTime);
    }
  }

  public playTerrainImpact(surface: 'dirt' | 'stone' | 'ice'): void {
    if (this.isMuted) return;
    if (surface === 'ice') {
      this.playBeepTone(1240, 0.08, 0.14, 'triangle');
      this.playNoiseBurst(0.08, 2800, 0.14, 'highpass');
    } else if (surface === 'stone') {
      this.playBeepTone(190, 0.1, 0.18, 'square');
      this.playNoiseBurst(0.09, 1400, 0.18, 'bandpass');
    } else {
      this.playNoiseBurst(0.11, 520, 0.2, 'lowpass');
    }
  }

  public toggleMute(): boolean {
    this.isMuted = !this.isMuted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setValueAtTime(this.isMuted ? 0 : this.masterVolume, this.ctx.currentTime);
    }
    if (this.isMuted) {
      this.stopCharge();
      this.clearBgmTimer();
    } else if (!this.isBgPaused && this.currentBgm !== 'none') {
      this.scheduleBgmLoop();
    }
    return this.isMuted;
  }
}
