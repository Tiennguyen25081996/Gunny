import { Character } from '../entities/Character';
import { WindState } from '../types/game';
import { TURN_TIME_LIMIT } from '../physics/constants';
import { SoundManager } from '../core/SoundManager';
import { ITEMS_DATA } from '../data/items';
import { WEAPONS_DATA } from '../data/weapons';
import { TurnComboState } from './ItemSystem';

/**
 * Quản lý hàng đợi Delay Queue và xoay vòng lượt chơi theo chuẩn Gunny:
 * Người có Delay tích lũy nhỏ nhất sẽ được đi tiếp.
 */
export class TurnManager {
  public characters: Character[];
  public activeCharIndex: number = 0;
  public turnTimer: number = TURN_TIME_LIMIT;
  public wind: WindState = { speed: 0, direction: 1 };
  public turnCount: number = 1;
  public turnBannerTimer: number = 2.0;
  private lastBeepSecond: number = -1;

  constructor(characters: Character[]) {
    this.characters = characters;
    this.randomizeWind();
  }

  public getActiveCharacter(): Character {
    return this.characters[this.activeCharIndex];
  }

  public randomizeWind(): void {
    // Tốc độ gió từ 0.0 đến 5.0
    const speed = Math.round(Math.random() * 50) / 10;
    const direction = Math.random() > 0.5 ? 1 : -1;
    this.wind = { speed, direction };
  }

  public updateTimer(dt: number, sounds: SoundManager): boolean {
    this.turnTimer -= dt;
    if (this.turnBannerTimer > 0) {
      this.turnBannerTimer -= dt;
    }
    const curSec = Math.ceil(this.turnTimer);

    // Tiếng bíp đếm ngược khi thời gian <= 5s
    if (curSec <= 5 && curSec > 0 && curSec !== this.lastBeepSecond) {
      this.lastBeepSecond = curSec;
      sounds.playTimerBeep();
    }

    if (this.turnTimer <= 0) {
      this.turnTimer = 0;
      return true; // Hết giờ
    }
    return false;
  }

  /**
   * Tính toán Delay tích lũy sau lượt bắn và tìm người có Delay thấp nhất để trao lượt.
   */
  public nextTurn(combo: TurnComboState, isPass: boolean = false): Character {
    const current = this.getActiveCharacter();

    if (isPass) {
      current.delay += 100; // Bấm Pass chỉ cộng 100 Delay
    } else {
      // Delay = max(40, BaseDelay - AGI * 0.15) + Sum(ItemDelay) theo Mục 3.3
      const weaponDef = WEAPONS_DATA[current.weaponId];
      let itemDelaySum = 0;
      for (const itemId of combo.usedItems) {
        itemDelaySum += ITEMS_DATA[itemId].delayCost;
      }
      const agiBonus = current.stats ? Math.floor(current.stats.agi * 0.15) : 0;
      const effectiveBaseDelay = Math.max(40, weaponDef.baseDelay - agiBonus);
      current.delay += effectiveBaseDelay + itemDelaySum;
    }

    // Giảm thời gian hiệu lực các Buff của nhân vật hiện tại
    for (let i = current.buffs.length - 1; i >= 0; i--) {
      current.buffs[i].durationTurns--;
      if (current.buffs[i].durationTurns <= 0) {
        current.buffs.splice(i, 1);
      }
    }

    // Chọn người chơi còn sống có Delay thấp nhất
    let aliveChars = this.characters.filter((c) => c.isAlive);
    if (aliveChars.length <= 1) {
      return current;
    }

    aliveChars.sort((a, b) => a.delay - b.delay);
    let nextChar = aliveChars[0];

    // Tie-breaker: Nếu bằng delay thì đổi sang nhân vật tiếp theo
    if (nextChar.id === current.id && aliveChars.length > 1 && aliveChars[0].delay === aliveChars[1].delay) {
      nextChar = aliveChars[1];
    }

    this.activeCharIndex = this.characters.findIndex((c) => c.id === nextChar.id);
    this.turnTimer = TURN_TIME_LIMIT;
    this.lastBeepSecond = -1;
    this.turnCount++;
    this.turnBannerTimer = 2.0;
    this.randomizeWind();

    // Xử lý hiệu ứng Đóng Băng: Nếu đang bị đóng băng thì bỏ qua lượt, cộng 100 delay
    if (nextChar.isFrozen()) {
      return this.nextTurn({ ...combo, usedItems: [] }, true);
    }

    nextChar.resetTurn();
    return nextChar;
  }

  public getTurnOrder(): Character[] {
    const alive = this.characters.filter((c) => c.isAlive);
    return [...alive].sort((a, b) => a.delay - b.delay);
  }

  public applySyncedTurn(nextActorId: string, wind: WindState): Character | null {
    const idx = this.characters.findIndex((c) => c.id === nextActorId);
    if (idx < 0) return null;

    this.activeCharIndex = idx;
    this.wind = wind;
    this.turnTimer = TURN_TIME_LIMIT;
    this.lastBeepSecond = -1;
    this.turnCount++;
    this.turnBannerTimer = 2.0;

    const nextChar = this.characters[idx];
    for (let i = nextChar.buffs.length - 1; i >= 0; i--) {
      nextChar.buffs[i].durationTurns--;
      if (nextChar.buffs[i].durationTurns <= 0) {
        nextChar.buffs.splice(i, 1);
      }
    }
    nextChar.resetTurn();
    return nextChar;
  }

  public checkWinner(): Character | null {
    const alive = this.characters.filter((c) => c.isAlive);
    const aliveTeams = new Set(alive.map((c) => c.team));

    if (aliveTeams.size === 1) {
      return alive[0];
    }
    return null;
  }
}
