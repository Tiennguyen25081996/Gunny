import { PlayerStore } from './PlayerStore';
import { CardRank, CardSuit, PlayingCard, createShuffledDeck } from './CardGameSystem';

export interface TLMNRoomDef {
  id: string;
  code: string;
  name: string;
  betGold: number;
  minGold: number;
  winPrize: number;
  difficultyLabel: string;
  playerCount: number;
}

export const TLMN_ROOMS: TLMNRoomDef[] = [
  { id: 'tl01', code: '#TL01', name: 'Bàn Tập Sự (Miễn Phí)', betGold: 0, minGold: 0, winPrize: 150, difficultyLabel: 'Tân Thủ', playerCount: 3 },
  { id: 'tl02', code: '#TL02', name: 'Bàn Gà Chiến', betGold: 200, minGold: 200, winPrize: 600, difficultyLabel: 'Dễ', playerCount: 3 },
  { id: 'tl03', code: '#TL03', name: 'Bàn Đấu Sĩ', betGold: 500, minGold: 500, winPrize: 1500, difficultyLabel: 'Vừa', playerCount: 3 },
  { id: 'tl04', code: '#TL04', name: 'Bàn Cao Thủ Gunny', betGold: 1500, minGold: 1500, winPrize: 4500, difficultyLabel: 'Khó', playerCount: 3 },
  { id: 'tl05', code: '#TL05', name: 'Bàn Đại Gia Hoàng Gia', betGold: 5000, minGold: 5000, winPrize: 15000, difficultyLabel: 'VIP', playerCount: 3 }
];

const RANK_VAL: Record<CardRank, number> = {
  '3': 3,
  '4': 4,
  '5': 5,
  '6': 6,
  '7': 7,
  '8': 8,
  '9': 9,
  '10': 10,
  J: 11,
  Q: 12,
  K: 13,
  A: 14,
  '2': 15
};

const SUIT_VAL: Record<CardSuit, number> = {
  spades: 1,
  clubs: 2,
  diamonds: 3,
  hearts: 4
};

export function cardStrength(card: PlayingCard): number {
  return RANK_VAL[card.rank] * 10 + SUIT_VAL[card.suit];
}

export function sortTLMNHand(cards: PlayingCard[]): PlayingCard[] {
  return [...cards].sort((a, b) => cardStrength(a) - cardStrength(b));
}

export type TLMNComboType =
  | 'single'
  | 'pair'
  | 'triple'
  | 'straight'
  | 'three_pairs'
  | 'four_kind'
  | 'four_pairs'
  | 'invalid';

export interface TLMNCombo {
  type: TLMNComboType;
  length: number;
  highScore: number;
  highRank: number;
  cards: PlayingCard[];
  label: string;
}

export function classifyTLMNCombo(rawCards: PlayingCard[]): TLMNCombo {
  if (rawCards.length === 0) {
    return { type: 'invalid', length: 0, highScore: 0, highRank: 0, cards: [], label: 'Chưa chọn bài' };
  }

  const cards = sortTLMNHand(rawCards);
  const n = cards.length;
  const ranks = cards.map((c) => RANK_VAL[c.rank]);
  const highScore = cardStrength(cards[n - 1]);
  const highRank = ranks[n - 1];

  if (n === 1) {
    return { type: 'single', length: 1, highScore, highRank, cards, label: `Rác ${cards[0].rank}` };
  }

  if (n === 2 && ranks[0] === ranks[1]) {
    return { type: 'pair', length: 2, highScore, highRank, cards, label: `Đôi ${cards[0].rank}` };
  }

  if (n === 3 && ranks[0] === ranks[1] && ranks[1] === ranks[2]) {
    return { type: 'triple', length: 3, highScore, highRank, cards, label: `Sám ${cards[0].rank}` };
  }

  if (n === 4 && ranks[0] === ranks[1] && ranks[1] === ranks[2] && ranks[2] === ranks[3]) {
    return { type: 'four_kind', length: 4, highScore, highRank, cards, label: `Tứ Quý ${cards[0].rank}` };
  }

  // Sảnh >= 3 lá liên tiếp, không chứa 2 (rank 15)
  if (n >= 3 && !ranks.includes(15)) {
    let isStraight = true;
    for (let i = 1; i < n; i++) {
      if (ranks[i] !== ranks[i - 1] + 1) {
        isStraight = false;
        break;
      }
    }
    if (isStraight) {
      return { type: 'straight', length: n, highScore, highRank, cards, label: `Sảnh ${n} lá` };
    }
  }

  // 3 Đôi Thông (6 lá) hoặc 4 Đôi Thông (8 lá), không chứa 2 (rank 15)
  if ((n === 6 || n === 8) && !ranks.includes(15)) {
    let isConsecutivePairs = true;
    for (let i = 0; i < n; i += 2) {
      if (ranks[i] !== ranks[i + 1]) {
        isConsecutivePairs = false;
        break;
      }
      if (i >= 2 && ranks[i] !== ranks[i - 2] + 1) {
        isConsecutivePairs = false;
        break;
      }
    }
    if (isConsecutivePairs) {
      if (n === 6) {
        return { type: 'three_pairs', length: 6, highScore, highRank, cards, label: '3 Đôi Thông' };
      }
      return { type: 'four_pairs', length: 8, highScore, highRank, cards, label: '4 Đôi Thông' };
    }
  }

  return { type: 'invalid', length: n, highScore: 0, highRank: 0, cards, label: 'Bộ bài không hợp lệ' };
}

export function canBeatTLMN(candidateCards: PlayingCard[], tableCombo: TLMNCombo | null): boolean {
  const next = classifyTLMNCombo(candidateCards);
  if (next.type === 'invalid') return false;
  if (!tableCombo) return true;

  // Chặt Heo / Chặt Hàng theo luật TLMN
  const tableIsSinglePig = tableCombo.type === 'single' && tableCombo.highRank === 15;
  const tableIsPairPig = tableCombo.type === 'pair' && tableCombo.highRank === 15;

  if (next.type === 'three_pairs') {
    if (tableIsSinglePig) return true;
    if (tableCombo.type === 'three_pairs') return next.highScore > tableCombo.highScore;
    return false;
  }

  if (next.type === 'four_kind') {
    if (tableIsSinglePig || tableIsPairPig || tableCombo.type === 'three_pairs') return true;
    if (tableCombo.type === 'four_kind') return next.highScore > tableCombo.highScore;
    return false;
  }

  if (next.type === 'four_pairs') {
    if (
      tableIsSinglePig ||
      tableIsPairPig ||
      tableCombo.type === 'three_pairs' ||
      tableCombo.type === 'four_kind'
    ) {
      return true;
    }
    if (tableCombo.type === 'four_pairs') return next.highScore > tableCombo.highScore;
    return false;
  }

  if (next.type !== tableCombo.type || next.length !== tableCombo.length) {
    return false;
  }

  return next.highScore > tableCombo.highScore;
}

/**
 * Tìm bộ bài hợp lệ nhỏ nhất trong hand chặn được tableCombo (dùng cho AI Bot & nút Gợi Ý).
 */
export function findBestTLMNPlay(hand: PlayingCard[], tableCombo: TLMNCombo | null): PlayingCard[] | null {
  const sorted = sortTLMNHand(hand);
  if (sorted.length === 0) return null;

  if (!tableCombo) {
    // Mở vòng mới: ưu tiên đánh sảnh >= 3 lá nếu có, không thì đôi nhỏ, không thì lá lẻ nhỏ nhất
    const straights = findAllStraights(sorted, 3);
    if (straights.length > 0) return straights[0];
    const pairs = findAllGroups(sorted, 2);
    if (pairs.length > 0 && RANK_VAL[pairs[0][0].rank] < 15) return pairs[0];
    return [sorted[0]];
  }

  if (tableCombo.type === 'single') {
    for (const c of sorted) {
      if (canBeatTLMN([c], tableCombo)) return [c];
    }
    if (tableCombo.highRank === 15) {
      const bomb = findLowestBomb(sorted, tableCombo);
      if (bomb) return bomb;
    }
    return null;
  }

  if (tableCombo.type === 'pair') {
    for (const p of findAllGroups(sorted, 2)) {
      if (canBeatTLMN(p, tableCombo)) return p;
    }
    if (tableCombo.highRank === 15) {
      const bomb = findLowestBomb(sorted, tableCombo);
      if (bomb) return bomb;
    }
    return null;
  }

  if (tableCombo.type === 'triple') {
    for (const t of findAllGroups(sorted, 3)) {
      if (canBeatTLMN(t, tableCombo)) return t;
    }
    return null;
  }

  if (tableCombo.type === 'straight') {
    for (const s of findAllStraights(sorted, tableCombo.length)) {
      if (canBeatTLMN(s, tableCombo)) return s;
    }
    return null;
  }

  return findLowestBomb(sorted, tableCombo);
}

function findAllGroups(sorted: PlayingCard[], size: 2 | 3 | 4): PlayingCard[][] {
  const byRank = new Map<CardRank, PlayingCard[]>();
  for (const c of sorted) {
    const arr = byRank.get(c.rank) ?? [];
    arr.push(c);
    byRank.set(c.rank, arr);
  }
  const out: PlayingCard[][] = [];
  for (const group of byRank.values()) {
    if (group.length >= size) {
      out.push(group.slice(0, size));
    }
  }
  return out;
}

function findAllStraights(sorted: PlayingCard[], length: number): PlayingCard[][] {
  const uniqueByRank = new Map<number, PlayingCard>();
  for (const c of sorted) {
    const r = RANK_VAL[c.rank];
    if (r === 15) continue;
    uniqueByRank.set(r, c); // Lấy lá cao nhất cùng rank để tối ưu vượt đối thủ
  }
  const ranks = Array.from(uniqueByRank.keys()).sort((a, b) => a - b);
  const out: PlayingCard[][] = [];
  for (let i = 0; i <= ranks.length - length; i++) {
    let ok = true;
    const seq: PlayingCard[] = [uniqueByRank.get(ranks[i])!];
    for (let k = 1; k < length; k++) {
      if (ranks[i + k] !== ranks[i] + k) {
        ok = false;
        break;
      }
      seq.push(uniqueByRank.get(ranks[i + k])!);
    }
    if (ok) out.push(seq);
  }
  return out;
}

function findLowestBomb(sorted: PlayingCard[], tableCombo: TLMNCombo): PlayingCard[] | null {
  for (const four of findAllGroups(sorted, 4)) {
    if (canBeatTLMN(four, tableCombo)) return four;
  }
  return null;
}

export interface TLMNSeat {
  id: number;
  name: string;
  isHuman: boolean;
  hand: PlayingCard[];
  passed: boolean;
  lastActionText: string;
}

export class TienLenSession {
  private store: PlayerStore;
  public currentRoom: TLMNRoomDef | null = null;
  public seats: TLMNSeat[] = [];
  public status: 'idle' | 'playing' | 'resolved' = 'idle';
  public currentTurn: number = 0;
  public lastPlaySeat: number | null = null;
  public tableCombo: TLMNCombo | null = null;
  public selectedIndices: Set<number> = new Set();
  public winnerSeat: number | null = null;
  public message: string = 'Chọn một phòng Tiến Lên Miền Nam bên dưới để vào bàn!';
  public bonusFromChop: number = 0;
  private botThinkTimer: number = 0;

  constructor(store?: PlayerStore) {
    this.store = store ?? PlayerStore.getInstance();
  }

  public enterRoom(roomId: string): boolean {
    const room = TLMN_ROOMS.find((r) => r.id === roomId);
    if (!room) return false;
    if (room.minGold > 0 && this.store.profile.gold < room.minGold) {
      this.message = `Cần ít nhất ${room.minGold.toLocaleString()} Vàng để vào ${room.name}!`;
      return false;
    }
    this.currentRoom = room;
    this.status = 'idle';
    // Chỉ tạo ghế cho người chơi hiện tại — KHÔNG điền sẵn AI Bot!
    this.seats = [
      { id: 0, name: this.store.profile.name, isHuman: true, hand: [], passed: false, lastActionText: 'Chờ người chơi khác' }
    ];
    this.tableCombo = null;
    this.selectedIndices.clear();
    this.winnerSeat = null;
    this.message = `Đã vào ${room.name} (Cược ${room.betGold.toLocaleString()} Vàng). Đang chờ người chơi khác join!`;
    return true;
  }

  public leaveRoom(): void {
    this.currentRoom = null;
    this.status = 'idle';
    this.seats = [];
    this.tableCombo = null;
    this.selectedIndices.clear();
  }

  public startRound(customHands?: PlayingCard[][]): boolean {
    if (!this.currentRoom) return false;
    if (this.currentRoom.betGold > 0 && this.store.profile.gold < this.currentRoom.betGold) {
      this.message = `Không đủ ${this.currentRoom.betGold.toLocaleString()} Vàng để chia ván mới!`;
      return false;
    }

    if (this.currentRoom.betGold > 0) {
      this.store.profile.gold -= this.currentRoom.betGold;
      this.store.save();
    }

    const deck = createShuffledDeck();
    const hands: PlayingCard[][] = customHands
      ? customHands.map((h) => sortTLMNHand(h))
      : [
          sortTLMNHand(deck.slice(0, 13)),
          sortTLMNHand(deck.slice(13, 26)),
          sortTLMNHand(deck.slice(26, 39)),
          sortTLMNHand(deck.slice(39, 52))
        ];

    this.seats = [
      { id: 0, name: this.store.profile.name, isHuman: true, hand: hands[0], passed: false, lastActionText: '' },
      { id: 1, name: 'Gà Tây (Bot)', isHuman: false, hand: hands[1], passed: false, lastActionText: '' },
      { id: 2, name: 'Vua Gà (Bot)', isHuman: false, hand: hands[2], passed: false, lastActionText: '' },
      { id: 3, name: 'Phượng Hoàng (Bot)', isHuman: false, hand: hands[3], passed: false, lastActionText: '' }
    ];

    // Tìm người cầm 3 Bích đi đầu (hoặc seat 0 nếu test customHands)
    let firstTurn = 0;
    for (let i = 0; i < 4; i++) {
      if (this.seats[i].hand.some((c) => c.rank === '3' && c.suit === 'spades')) {
        firstTurn = i;
        break;
      }
    }

    this.currentTurn = firstTurn;
    this.lastPlaySeat = null;
    this.tableCombo = null;
    this.selectedIndices.clear();
    this.winnerSeat = null;
    this.bonusFromChop = 0;
    this.botThinkTimer = 0.45;
    this.status = 'playing';
    this.message = firstTurn === 0 ? 'Bạn giữ 3♠ đi trước! Chọn bài và bấm ĐÁNH BÀI.' : `${this.seats[firstTurn].name} giữ 3♠ đi trước...`;
    return true;
  }

  public toggleCardSelection(idx: number): void {
    if (this.status !== 'playing' || this.currentTurn !== 0) return;
    if (idx < 0 || idx >= this.seats[0].hand.length) return;
    if (this.selectedIndices.has(idx)) {
      this.selectedIndices.delete(idx);
    } else {
      this.selectedIndices.add(idx);
    }
  }

  public applyHint(): boolean {
    if (this.status !== 'playing' || this.currentTurn !== 0) return false;
    const hand = this.seats[0].hand;
    const best = findBestTLMNPlay(hand, this.tableCombo);
    this.selectedIndices.clear();
    if (!best) {
      this.message = 'Không có bộ nào chặn được bài trên bàn, hãy bấm BỎ LƯỢT!';
      return false;
    }
    for (const target of best) {
      const idx = hand.findIndex((c, i) => !this.selectedIndices.has(i) && c.rank === target.rank && c.suit === target.suit);
      if (idx !== -1) this.selectedIndices.add(idx);
    }
    const combo = classifyTLMNCombo(best);
    this.message = `Gợi ý: ${combo.label}. Bấm ĐÁNH BÀI để ra quân!`;
    return true;
  }

  public playSelectedCards(): boolean {
    if (this.status !== 'playing' || this.currentTurn !== 0) return false;
    const hand = this.seats[0].hand;
    const chosen = Array.from(this.selectedIndices)
      .sort((a, b) => a - b)
      .map((i) => hand[i])
      .filter(Boolean);

    if (!canBeatTLMN(chosen, this.tableCombo)) {
      this.message = 'Bộ bài vừa chọn không hợp lệ hoặc không lớn hơn bài trên bàn!';
      return false;
    }

    return this.commitPlay(0, chosen);
  }

  public passHumanTurn(): boolean {
    if (this.status !== 'playing' || this.currentTurn !== 0) return false;
    if (!this.tableCombo) {
      this.message = 'Bạn đang mở vòng mới, không thể Bỏ Lượt!';
      return false;
    }
    return this.commitPass(0);
  }

  public tick(dt: number): boolean {
    if (this.status !== 'playing') return false;
    const cur = this.seats[this.currentTurn];
    if (!cur || cur.isHuman) return false;

    this.botThinkTimer -= dt;
    if (this.botThinkTimer <= 0) {
      this.botThinkTimer = 0.55;
      const play = findBestTLMNPlay(cur.hand, this.tableCombo);
      if (play) {
        this.commitPlay(this.currentTurn, play);
      } else {
        this.commitPass(this.currentTurn);
      }
      return true;
    }
    return false;
  }

  /**
   * Chạy toàn bộ lượt Bot ngay lập tức (tiện cho test deterministic).
   */
  public flushBotTurnsForTest(maxSteps: number = 60): void {
    let steps = 0;
    while (this.status === 'playing' && this.currentTurn !== 0 && steps < maxSteps) {
      this.botThinkTimer = 0;
      this.tick(0.1);
      steps += 1;
    }
  }

  private commitPlay(seatIdx: number, cards: PlayingCard[]): boolean {
    const seat = this.seats[seatIdx];
    const nextCombo = classifyTLMNCombo(cards);

    // Thưởng chặt Heo / chặt Hàng nếu là người chơi chặt thành công
    if (
      seatIdx === 0 &&
      this.tableCombo &&
      this.currentRoom &&
      this.currentRoom.betGold > 0 &&
      (nextCombo.type === 'four_kind' || nextCombo.type === 'three_pairs' || nextCombo.type === 'four_pairs') &&
      this.tableCombo.highRank === 15
    ) {
      const chopGold = Math.round(this.currentRoom.betGold * 0.5);
      this.bonusFromChop += chopGold;
      this.store.profile.gold += chopGold;
      this.store.save();
    }

    // Xóa các lá đã đánh khỏi tay
    for (const c of cards) {
      const idx = seat.hand.findIndex((h) => h.rank === c.rank && h.suit === c.suit);
      if (idx !== -1) seat.hand.splice(idx, 1);
    }

    if (seatIdx === 0) {
      this.selectedIndices.clear();
    }

    this.tableCombo = nextCombo;
    this.lastPlaySeat = seatIdx;
    seat.lastActionText = nextCombo.label;

    if (seat.hand.length === 0) {
      this.finishRound(seatIdx);
      return true;
    }

    this.advanceTurn();
    return true;
  }

  private commitPass(seatIdx: number): boolean {
    const seat = this.seats[seatIdx];
    seat.passed = true;
    seat.lastActionText = 'Bỏ lượt';
    this.advanceTurn();
    return true;
  }

  private advanceTurn(): void {
    for (let step = 1; step <= 4; step++) {
      const candidate = (this.currentTurn + step) % 4;
      if (candidate === this.lastPlaySeat) {
        // Quay lại đúng người đánh cuối -> bắt đầu vòng mới!
        this.currentTurn = candidate;
        this.tableCombo = null;
        for (const s of this.seats) {
          s.passed = false;
        }
        this.botThinkTimer = 0.5;
        this.message = candidate === 0 ? 'Mọi người đã bỏ lượt! Bạn được mở vòng mới.' : `${this.seats[candidate].name} thắng vòng và đánh tiếp...`;
        return;
      }
      if (!this.seats[candidate].passed) {
        this.currentTurn = candidate;
        this.botThinkTimer = 0.5;
        this.message = candidate === 0 ? 'Tới lượt bạn! Chọn bài để chặn hoặc Bỏ Lượt.' : `Tới lượt ${this.seats[candidate].name}...`;
        return;
      }
    }
  }

  private finishRound(winnerIdx: number): void {
    this.status = 'resolved';
    this.winnerSeat = winnerIdx;
    const room = this.currentRoom;
    if (!room) return;

    if (winnerIdx === 0) {
      const prize = room.betGold === 0 ? room.winPrize : room.betGold * 4;
      this.store.profile.gold += prize;
      this.store.save();
      const netGain = room.betGold === 0 ? room.winPrize : room.betGold * 3 + this.bonusFromChop;
      this.message = `TỚI NHẤT! Bạn thắng ${this.seats[0].name} nhận +${netGain.toLocaleString()} Vàng!`;
    } else {
      const lostText = room.betGold === 0 ? 'Không mất Vàng (bàn Miễn Phí).' : `Thua ${room.betGold.toLocaleString()} Vàng.`;
      this.message = `${this.seats[winnerIdx].name} đã Tới Nhất! ${lostText}`;
    }
  }
}
