import { describe, it, expect } from 'vitest';
import { TurnManager } from '../src/systems/TurnManager';
import { Player } from '../src/entities/Player';

// Mock một Terrain đơn giản phục vụ test
class MockTerrain {
  getSurfaceY(_x: number, _startY: number = 0): number {
    return 400;
  }
}

describe('Hệ thống Quản lý Lượt & Delay (TurnManager)', () => {
  const createMockPlayers = (): Player[] => {
    const mockTerrain = new MockTerrain() as any;
    const p1 = new Player('p1', 'Player 1', 1, '#ef4444', 200, mockTerrain);
    const p2 = new Player('p2', 'Player 2', 2, '#3b82f6', 900, mockTerrain);
    return [p1, p2];
  };

  it('Khởi tạo lượt chơi và tạo gió ngẫu nhiên hợp lệ', () => {
    const players = createMockPlayers();
    const tm = new TurnManager(players);

    expect(tm.players.length).toBe(2);
    expect(tm.getCurrentPlayer().id).toBe('p1');
    expect(tm.wind.speed).toBeGreaterThanOrEqual(0.2);
    expect(tm.wind.speed).toBeLessThanOrEqual(5.0);
    expect([-1, 1]).toContain(tm.wind.direction);
  });

  it('Đếm ngược thời gian lượt trả về true khi hết giờ', () => {
    const players = createMockPlayers();
    const tm = new TurnManager(players);

    const notExpired = tm.updateTimer(5);
    expect(notExpired).toBe(false);
    expect(tm.turnTimer).toBe(10);

    const expired = tm.updateTimer(11);
    expect(expired).toBe(true);
    expect(tm.turnTimer).toBe(0);
  });

  it('Chuyển lượt cộng điểm delay và đổi sang người có delay thấp hơn', () => {
    const players = createMockPlayers();
    const tm = new TurnManager(players);

    expect(tm.getCurrentPlayer().id).toBe('p1');

    // p1 bắn tốn 600 delay -> chuyển sang p2 (p2 đang có 0 delay)
    const next1 = tm.nextTurn(600);
    expect(next1.id).toBe('p2');
    expect(players[0].delay).toBe(600);

    // p2 bắn tốn 500 delay -> tổng delay p2 là 500 < delay p1 (600) -> p2 vẫn có delay thấp hơn nên sẽ được đi tiếp lượt nữa! (Cơ chế đặc trưng Gunny)
    const next2 = tm.nextTurn(500);
    expect(next2.id).toBe('p2');
    expect(players[1].delay).toBe(500);

    // p2 bắn tiếp tốn 500 delay -> tổng delay p2 thành 1000 > delay p1 (600) -> lượt chuyển về cho p1
    const next3 = tm.nextTurn(500);
    expect(next3.id).toBe('p1');
  });

  it('Xác định người chiến thắng khi đối thủ bị hạ gục', () => {
    const players = createMockPlayers();
    const tm = new TurnManager(players);

    expect(tm.checkWinner()).toBeNull();

    // Giết p2
    players[1].takeDamage(1000);
    expect(players[1].isAlive).toBe(false);

    const winner = tm.checkWinner();
    expect(winner).not.toBeNull();
    expect(winner?.id).toBe('p1');
  });
});
