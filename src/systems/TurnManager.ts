import { Wind } from '../types/game';
import { Player } from '../entities/Player';
import { TURN_DURATION_SECONDS } from '../physics/constants';

export class TurnManager {
  public players: Player[];
  public currentPlayerIndex: number = 0;
  public turnTimer: number = TURN_DURATION_SECONDS;
  public wind: Wind = { speed: 0, direction: 1 };
  public turnCount: number = 1;

  constructor(players: Player[]) {
    this.players = players;
    this.randomizeWind();
  }

  public getCurrentPlayer(): Player {
    return this.players[this.currentPlayerIndex];
  }

  public randomizeWind(): void {
    // Tốc độ gió từ 0.2 đến 4.8
    const speed = Math.round((0.2 + Math.random() * 4.4) * 10) / 10;
    const direction = Math.random() > 0.5 ? 1 : -1;
    this.wind = { speed, direction };
  }

  public updateTimer(dt: number): boolean {
    this.turnTimer -= dt;
    if (this.turnTimer <= 0) {
      this.turnTimer = 0;
      return true; // Hết giờ, tự động bỏ lượt
    }
    return false;
  }

  /**
   * Chuyển lượt chơi dựa trên hệ thống điểm Delay (chuẩn cơ chế Gunny).
   * Người chơi có tổng điểm delay nhỏ nhất sẽ được đi tiếp.
   */
  public nextTurn(delayAdded: number): Player {
    const current = this.getCurrentPlayer();
    current.delay += delayAdded;

    // Tìm người chơi còn sống có delay thấp nhất
    const alivePlayers = this.players.filter((p) => p.isAlive);
    if (alivePlayers.length <= 1) {
      return current; // Trận đấu kết thúc
    }

    // Sắp xếp theo delay tăng dần
    alivePlayers.sort((a, b) => a.delay - b.delay);

    let nextPlayer = alivePlayers[0];
    // Nếu điểm delay bằng nhau thì đổi sang người khác
    if (nextPlayer.id === current.id && alivePlayers.length > 1 && alivePlayers[0].delay === alivePlayers[1].delay) {
      nextPlayer = alivePlayers[1];
    }

    this.currentPlayerIndex = this.players.findIndex((p) => p.id === nextPlayer.id);
    this.turnTimer = TURN_DURATION_SECONDS;
    this.turnCount++;
    this.randomizeWind();

    nextPlayer.resetTurn();
    return nextPlayer;
  }

  public checkWinner(): Player | null {
    const alive = this.players.filter((p) => p.isAlive);
    if (alive.length === 1) {
      return alive[0];
    }
    return null;
  }
}
