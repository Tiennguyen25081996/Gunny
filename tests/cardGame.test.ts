import { describe, it, expect, beforeEach } from 'vitest';
import { CardGameSession, evaluateHand, PlayingCard } from '../src/systems/CardGameSystem';
import {
  TLMN_ROOMS,
  TienLenSession,
  classifyTLMNCombo,
  canBeatTLMN,
  findBestTLMNPlay
} from '../src/systems/TienLenSystem';
import { RoomManager } from '../server/roomCore.mjs';
import { PlayerStore } from '../src/systems/PlayerStore';
import { LobbyUI } from '../src/ui/LobbyUI';
import { CardGameUI } from '../src/ui/CardGameUI';
import { RoomClient } from '../src/network/RoomClient';
import { SoundManager } from '../src/core/SoundManager';

const c = (rank: PlayingCard['rank'], suit: PlayingCard['suit'] = 'spades'): PlayingCard => ({ rank, suit });

describe('CardGameSystem & CardGameUI (Xì Dách kiếm Vàng)', () => {
  let store: PlayerStore;

  beforeEach(() => {
    store = PlayerStore.getInstance();
    store.profile = store.createStarterProfile();
  });

  it('evaluateHand nhận diện chính xác Xì Bàng, Xì Dách, Ngũ Linh, Át linh hoạt và Quắc', () => {
    expect(evaluateHand([c('A', 'spades'), c('A', 'hearts')]).category).toBe('xi_bang');
    expect(evaluateHand([c('A', 'spades'), c('K', 'diamonds')]).category).toBe('xi_dach');
    expect(evaluateHand([c('A'), c('9'), c('5')]).score).toBe(15); // A tự hạ từ 11 xuống 1
    expect(evaluateHand([c('2'), c('3'), c('4'), c('5'), c('6')]).category).toBe('ngu_linh');
    expect(evaluateHand([c('K'), c('Q'), c('5')]).category).toBe('bust');
  });

  it('CardGameSession cộng Vàng khi thắng, hoàn Vàng khi hòa, thưởng 2.5x khi Xì Dách và +150 Vàng ở bàn Miễn Phí', () => {
    const session = new CardGameSession(store);
    const startGold = store.profile.gold;

    // 1. Ván cược 1000 gặp Xì Dách ngay (pop từ cuối mảng: player=[A, K], dealer=[9, 8])
    const deckBlackjack: PlayingCard[] = [c('8'), c('9'), c('K'), c('A')];
    session.startRound(1000, deckBlackjack);
    expect(session.status).toBe('resolved');
    expect(session.outcome).toBe('blackjack');
    expect(store.profile.gold).toBe(startGold - 1000 + 2500);

    // 2. Ván cược 500: Player=[10, 8], Dealer=[10, 7] => Thắng +500
    const g2 = store.profile.gold;
    const deckWin: PlayingCard[] = [c('7'), c('10'), c('8'), c('10')];
    session.startRound(500, deckWin);
    expect(session.status).toBe('playing');
    session.stand();
    expect(session.outcome).toBe('win');
    expect(store.profile.gold).toBe(g2 + 500);

    // 3. Ván Miễn Phí (bet = 0) thắng nhận +150 Vàng
    const g3 = store.profile.gold;
    session.startRound(0, [c('7'), c('10'), c('9'), c('10')]);
    session.stand();
    expect(session.outcome).toBe('win');
    expect(store.profile.gold).toBe(g3 + 150);

    // 4. Hit rút bài và Double Down gấp đôi cược
    const g4 = store.profile.gold;
    // Pop từ cuối: p=[6,5], d=[7,10], next draw = 10 -> 21
    session.startRound(500, [c('10'), c('7'), c('10'), c('5'), c('6')]);
    expect(session.doubleDown()).toBe(true);
    expect(session.status).toBe('resolved');
    expect(session.outcome).toBe('win');
    expect(store.profile.gold).toBe(g4 + 1000);
  });

  it('LobbyUI đã gỡ nút Chơi Bài và CardGameUI xử lý click chọn cược / chia bài', () => {
    const lobby = new LobbyUI();
    expect(lobby.handleClick(720, 110, 1200)).toBe('treasure');

    const cardUI = new CardGameUI(new SoundManager());
    // px = (1200-900)/2 = 150, py = (700-540)/2 = 80, ctrlY = 80+78+342+14 = 514
    cardUI.handleClick(150 + 120, 525); // Chọn Miễn Phí
    expect(cardUI.session.selectedBet).toBe(0);
    cardUI.handleClick(150 + 550, 525); // Chia bài
    expect(cardUI.session.status === 'playing' || cardUI.session.status === 'resolved').toBe(true);
  });

  it('TienLenSystem phân loại bộ bài, chặt Heo, danh sách phòng & mức cược và trả thưởng chuẩn xác', () => {
    expect(TLMN_ROOMS.length).toBeGreaterThanOrEqual(5);
    expect(classifyTLMNCombo([c('3'), c('4'), c('5')]).type).toBe('straight');
    expect(classifyTLMNCombo([c('3'), c('3', 'hearts')]).type).toBe('pair');
    expect(classifyTLMNCombo([c('7'), c('7', 'clubs'), c('7', 'diamonds'), c('7', 'hearts')]).type).toBe('four_kind');
    expect(
      classifyTLMNCombo([c('3'), c('3', 'hearts'), c('4'), c('4', 'hearts'), c('5'), c('5', 'hearts')]).type
    ).toBe('three_pairs');

    // Tứ quý & 3 Đôi Thông chặt được 2♥ (Heo đỏ)
    const pigRed = classifyTLMNCombo([c('2', 'hearts')]);
    expect(canBeatTLMN([c('7'), c('7', 'clubs'), c('7', 'diamonds'), c('7', 'hearts')], pigRed)).toBe(true);
    expect(canBeatTLMN([c('3'), c('3', 'hearts'), c('4'), c('4', 'hearts'), c('5'), c('5', 'hearts')], pigRed)).toBe(true);
    expect(canBeatTLMN([c('A', 'hearts')], pigRed)).toBe(false);

    // Gợi ý tìm nước nhỏ nhất chặn được
    const best = findBestTLMNPlay([c('4'), c('9'), c('K')], classifyTLMNCombo([c('8')]));
    expect(best?.[0].rank).toBe('9');

    // Chơi 1 ván TLMN tại phòng cược 500 Vàng -> người chơi thắng Tới Nhất
    const store = PlayerStore.getInstance();
    store.profile = store.createStarterProfile();
    const gStart = store.profile.gold;

    const tl = new TienLenSession(store);
    expect(tl.enterRoom('tl03')).toBe(true); // 500 Vàng
    tl.startRound([
      [c('3', 'spades')], // Người chơi cầm 3♠ đi trước & chỉ còn 1 lá -> thắng ngay!
      [c('4'), c('5')],
      [c('6'), c('7')],
      [c('8'), c('9')]
    ]);
    expect(tl.currentTurn).toBe(0);
    tl.toggleCardSelection(0);
    expect(tl.playSelectedCards()).toBe(true);
    expect(tl.status).toBe('resolved');
    expect(tl.winnerSeat).toBe(0);
    // Đặt 500, thắng nhận +4*500 => lời +1,500 Vàng
    expect(store.profile.gold).toBe(gStart + 1500);

    // Kiểm tra UI chuyển Tab sang Tiến Lên & vào phòng thật từ danh sách phòng (không có AI sẵn)
    const rc = new RoomClient();
    rc.status = 'connected';
    rc.playerId = 'p_local';
    const sentMsgs: unknown[] = [];
    rc.send = (m) => {
      sentMsgs.push(m);
      return true;
    };
    const cardUI = new CardGameUI(new SoundManager(), rc);
    // px=150, py=80 => Tab 2 tại x=150+24+172=346, y=122
    cardUI.handleClick(380, 132);
    expect(cardUI.activeGame).toBe('tienlen');
    expect(rc.tlmnRooms.every((r) => r.playerCount === 0)).toBe(true);
    // Click VÀO BÀN phòng đầu tiên
    cardUI.handleClick(910, 270);
    expect(sentMsgs.some((m) => (m as { type: string; roomId?: string }).type === 'tlmn_join_room' && (m as { roomId?: string }).roomId === 'tl01')).toBe(true);
  });

  it('RoomManager TLMN không có AI sẵn, chỉ người chơi thực join vào, chia bài riêng và đánh đúng lượt', () => {
    const mgr = new RoomManager();
    const inboxA: Array<{ type: string; room?: { players: unknown[]; myHand: PlayingCard[]; currentTurnPlayerId: string | null; winnerId: string | null }; goldDelta?: number }> = [];
    const inboxB: typeof inboxA = [];

    const idA = mgr.registerClient((m) => inboxA.push(m as (typeof inboxA)[number]));
    const idB = mgr.registerClient((m) => inboxB.push(m as (typeof inboxB)[number]));
    mgr.handleMessage(idA, { type: 'hello', profile: { name: 'PlayerA', weaponId: 'bazooka' } });
    mgr.handleMessage(idB, { type: 'hello', profile: { name: 'PlayerB', weaponId: 'brick' } });

    // Ban đầu tất cả 5 phòng TLMN đều 0 người (không có AI sẵn)
    expect(mgr.listTLMNRooms().every((r) => r.playerCount === 0)).toBe(true);

    // A vào bàn 500 Vàng -> mới có 1 người nên không thể Chia Bài một mình
    expect(mgr.joinTLMNRoom(idA, 'tl03', 5000)).toBe(true);
    expect(mgr.listTLMNRooms().find((r) => r.id === 'tl03')?.playerCount).toBe(1);
    expect(mgr.startTLMNRound(idA)).toBe(false);

    // B join cùng bàn -> 2 người thực, B bấm Sẵn Sàng, A chia bài
    expect(mgr.joinTLMNRoom(idB, 'tl03', 5000)).toBe(true);
    expect(mgr.listTLMNRooms().find((r) => r.id === 'tl03')?.playerCount).toBe(2);
    mgr.toggleTLMNReady(idB);
    expect(mgr.startTLMNRound(idA)).toBe(true);

    const statesA = inboxA.filter((m) => m.type === 'tlmn_room_state');
    const statesB = inboxB.filter((m) => m.type === 'tlmn_room_state');
    const lastA = statesA[statesA.length - 1];
    const lastB = statesB[statesB.length - 1];
    expect(lastA.room?.players.length).toBe(2);
    expect(lastA.room?.myHand.length).toBe(13);
    expect(lastB.room?.myHand.length).toBe(13);
    expect(lastA.goldDelta).toBe(-500);
    expect(lastB.goldDelta).toBe(-500);

    // Người đang giữ lượt đánh 1 lá nhỏ nhất của mình, người kia phải chờ
    const turnId = lastA.room?.currentTurnPlayerId;
    expect(turnId === idA || turnId === idB).toBe(true);
    const otherId = turnId === idA ? idB : idA;
    const starterSnap = turnId === idA ? lastA.room! : lastB.room!;
    const otherSnap = turnId === idA ? lastB.room! : lastA.room!;

    // Người không tới lượt đánh bị từ chối
    expect(mgr.playTLMNCards(otherId, [otherSnap.myHand[0]])).toBe(false);
    // Người tới lượt đánh hợp lệ và chuyển lượt sang người kia
    expect(mgr.playTLMNCards(turnId!, [starterSnap.myHand[0]])).toBe(true);
    const afterStatesA = inboxA.filter((m) => m.type === 'tlmn_room_state');
    const afterPlayA = afterStatesA[afterStatesA.length - 1];
    expect(afterPlayA.room?.currentTurnPlayerId).toBe(otherId);

    // Nếu 1 người rời bàn giữa ván -> người thoát bị xử thua + trừ vàng, người ở lại thắng + cộng bàn & bàn reset về mặc định
    const inboxLeaver = otherId === idA ? inboxA : inboxB;
    mgr.leaveTLMNRoom(otherId);
    const leftMsg = inboxLeaver.find((m) => m.type === 'tlmn_left') as
      | { type: string; forfeitLose?: boolean; penaltyGold?: number }
      | undefined;
    expect(leftMsg?.forfeitLose).toBe(true);
    expect(leftMsg?.penaltyGold).toBe(250);

    const endStatesA = inboxA.filter((m) => m.type === 'tlmn_room_state');
    const winSnap = endStatesA[endStatesA.length - 1] as unknown as {
      room?: {
        winnerId: string | null;
        forfeitWin?: boolean;
        tableCombo: unknown;
        myHand: PlayingCard[];
        status: string;
      };
      goldDelta?: number;
    };
    if (otherId === idB) {
      expect(winSnap.room?.winnerId).toBe(idA);
      expect(winSnap.room?.forfeitWin).toBe(true);
      expect(winSnap.room?.tableCombo).toBeNull();
      expect(winSnap.room?.myHand.length).toBe(0);
      expect(winSnap.goldDelta).toBe(1000);

      // Reset bàn về mặc định
      expect(mgr.resetTLMNTable(idA)).toBe(true);
      const afterReset = inboxA.filter((m) => m.type === 'tlmn_room_state').pop() as unknown as {
        room?: { status: string; winnerId: string | null; tableCombo: unknown };
      };
      expect(afterReset.room?.status).toBe('waiting');
      expect(afterReset.room?.winnerId).toBeNull();
      expect(afterReset.room?.tableCombo).toBeNull();
    }
  });

  it('TLMN tự động kết thúc sang trạng thái resolved khi đánh hết bài và kích hoạt hiệu ứng thắng/thua trên CardGameUI', () => {
    const mgr = new RoomManager();
    const inboxA: Array<{ type: string; room?: import('../src/network/roomProtocol').TLMNRoomSnapshot; goldDelta?: number }> = [];
    const inboxB: typeof inboxA = [];

    const idA = mgr.registerClient((m) => inboxA.push(m as (typeof inboxA)[number]));
    const idB = mgr.registerClient((m) => inboxB.push(m as (typeof inboxB)[number]));
    mgr.handleMessage(idA, { type: 'hello', profile: { name: 'ThangTuyen', weaponId: 'bazooka' } });
    mgr.handleMessage(idB, { type: 'hello', profile: { name: 'DoiThu', weaponId: 'brick' } });

    mgr.joinTLMNRoom(idA, 'tl02', 5000); // 200 Vàng
    mgr.joinTLMNRoom(idB, 'tl02', 5000);
    mgr.toggleTLMNReady(idB);
    mgr.startTLMNRound(idA);

    // Gán bài test 1 lá cuối cùng cho người đang tới lượt để xác minh kết thúc ván tự động
    const tlRoom = mgr.tlmnRooms.get('tl02') as {
      players: Array<{ id: string; hand: PlayingCard[] }>;
      currentTurnPlayerId: string;
    };
    const winnerId = tlRoom.currentTurnPlayerId;
    const loserId = winnerId === idA ? idB : idA;
    const winnerPlayer = tlRoom.players.find((p) => p.id === winnerId)!;
    const loserPlayer = tlRoom.players.find((p) => p.id === loserId)!;
    winnerPlayer.hand = [c('A', 'spades')];
    loserPlayer.hand = [c('3', 'clubs'), c('4', 'diamonds')];

    // Gắn 2 CardGameUI cho 2 máy để kiểm tra hiệu ứng Thắng / Thua
    const rcWin = new RoomClient();
    rcWin.playerId = winnerId;
    const soundsWin = new SoundManager();
    let vicCalls = 0;
    soundsWin.playVictory = () => {
      vicCalls += 1;
    };
    const uiWin = new CardGameUI(soundsWin, rcWin);
    uiWin.activeGame = 'tienlen';

    const rcLose = new RoomClient();
    rcLose.playerId = loserId;
    const soundsLose = new SoundManager();
    let defCalls = 0;
    soundsLose.playDefeat = () => {
      defCalls += 1;
    };
    const uiLose = new CardGameUI(soundsLose, rcLose);
    uiLose.activeGame = 'tienlen';

    // Đánh lá bài cuối cùng
    expect(mgr.playTLMNCards(winnerId, [c('A', 'spades')])).toBe(true);

    const winStates = (winnerId === idA ? inboxA : inboxB).filter((m) => m.type === 'tlmn_room_state');
    const loseStates = (loserId === idA ? inboxA : inboxB).filter((m) => m.type === 'tlmn_room_state');
    const finalWinMsg = winStates[winStates.length - 1];
    const finalLoseMsg = loseStates[loseStates.length - 1];

    expect(finalWinMsg.room?.status).toBe('resolved');
    expect(finalWinMsg.room?.winnerId).toBe(winnerId);
    expect(finalWinMsg.room?.currentTurnPlayerId).toBeNull();
    expect(finalWinMsg.goldDelta).toBe(400);
    expect(finalWinMsg.room?.roundResults?.length).toBe(2);
    expect(finalWinMsg.room?.roundResults?.[0]).toMatchObject({ id: winnerId, rank: 1, isWinner: true, cardCount: 0 });
    expect(finalWinMsg.room?.roundResults?.[1]).toMatchObject({ id: loserId, rank: 2, isWinner: false, cardCount: 2 });

    // Đồng bộ về UI 2 máy -> tự bật bảng kết quả & phát đúng âm thanh Victory / Defeat
    uiWin.syncTLMNRoomState(finalWinMsg.room!);
    uiLose.syncTLMNRoomState(finalLoseMsg.room!);
    expect(uiWin.tlmnShowResultOverlay).toBe(true);
    expect(uiWin.tlmnEffectWon).toBe(true);
    expect(uiWin.tlmnStats.won).toBe(1);
    expect(vicCalls).toBe(1);

    expect(uiLose.tlmnShowResultOverlay).toBe(true);
    expect(uiLose.tlmnEffectWon).toBe(false);
    expect(uiLose.tlmnStats.won).toBe(0);
    expect(defCalls).toBe(1);

    // Kiểm tra người thoát bị trừ Vàng qua onTLMNForfeitLose
    const prevGold = store.profile.gold;
    rcLose.onTLMNForfeitLose?.(250, 'Thoát giữa ván');
    expect(uiLose.tlmnStats.played).toBe(2);
    expect(uiLose.localTLMNHint).toBe('Thoát giữa ván');
    expect(store.profile.gold).toBe(prevGold); // Gold deduction happens in RoomClient handleServerMessage on tlmn_left

    // Sau khi kết thúc, khách bấm Sẵn Sàng & chủ bàn bấm Chia Ván Mới được ngay
    mgr.toggleTLMNReady(idB);
    expect(mgr.startTLMNRound(idA)).toBe(true);
    const nextStates = inboxA.filter((m) => m.type === 'tlmn_room_state');
    expect(nextStates[nextStates.length - 1].room?.status).toBe('playing');
  });
});
