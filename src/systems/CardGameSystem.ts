import { PlayerStore } from './PlayerStore';

export type CardSuit = 'spades' | 'hearts' | 'diamonds' | 'clubs';
export type CardRank = 'A' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | '10' | 'J' | 'Q' | 'K';

export interface PlayingCard {
  suit: CardSuit;
  rank: CardRank;
}

export type HandCategory = 'xi_bang' | 'xi_dach' | 'ngu_linh' | 'normal' | 'bust';

export interface HandEvaluation {
  score: number;
  category: HandCategory;
  label: string;
}

export function createShuffledDeck(rngFn: () => number = Math.random): PlayingCard[] {
  const suits: CardSuit[] = ['spades', 'hearts', 'diamonds', 'clubs'];
  const ranks: CardRank[] = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
  const deck: PlayingCard[] = [];

  for (const suit of suits) {
    for (const rank of ranks) {
      deck.push({ suit, rank });
    }
  }

  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rngFn() * (i + 1));
    const tmp = deck[i];
    deck[i] = deck[j];
    deck[j] = tmp;
  }

  return deck;
}

export function evaluateHand(cards: PlayingCard[]): HandEvaluation {
  if (cards.length === 2 && cards[0].rank === 'A' && cards[1].rank === 'A') {
    return { score: 21, category: 'xi_bang', label: 'XÌ BÀNG!' };
  }

  let total = 0;
  let aces = 0;
  for (const c of cards) {
    if (c.rank === 'A') {
      aces += 1;
      total += 11;
    } else if (c.rank === 'J' || c.rank === 'Q' || c.rank === 'K') {
      total += 10;
    } else {
      total += Number(c.rank);
    }
  }

  while (total > 21 && aces > 0) {
    total -= 10;
    aces -= 1;
  }

  if (cards.length === 2 && total === 21) {
    return { score: 21, category: 'xi_dach', label: 'XÌ DÁCH!' };
  }

  if (cards.length >= 5 && total <= 21) {
    return { score: total, category: 'ngu_linh', label: `NGŨ LINH (${total})` };
  }

  if (total > 21) {
    return { score: total, category: 'bust', label: `QUẮC (${total})` };
  }

  return { score: total, category: 'normal', label: `${total} điểm` };
}

export type RoundStatus = 'idle' | 'playing' | 'resolved';
export type RoundOutcome = 'win' | 'blackjack' | 'lose' | 'push' | null;

export class CardGameSession {
  private store: PlayerStore;
  private deck: PlayingCard[] = [];

  public selectedBet: number = 500;
  public activeBet: number = 0;
  public playerCards: PlayingCard[] = [];
  public dealerCards: PlayingCard[] = [];
  public status: RoundStatus = 'idle';
  public outcome: RoundOutcome = null;
  public lastPayout: number = 0;
  public message: string = 'Chọn mức cược rồi bấm CHIA BÀI để đấu Xì Dách cùng Vua Gà!';
  public stats = { played: 0, won: 0, netGold: 0 };

  constructor(store?: PlayerStore) {
    this.store = store ?? PlayerStore.getInstance();
  }

  public startRound(betGold: number = this.selectedBet, customDeck?: PlayingCard[]): boolean {
    if (this.status === 'playing') return false;
    if (betGold > 0 && this.store.profile.gold < betGold) {
      this.message = `Không đủ ${betGold.toLocaleString()} Vàng! Chọn mức cược nhỏ hơn hoặc chơi Miễn Phí.`;
      return false;
    }

    if (betGold > 0) {
      this.store.profile.gold -= betGold;
      this.store.save();
    }

    this.activeBet = betGold;
    this.deck = customDeck ? [...customDeck] : createShuffledDeck();
    this.playerCards = [this.drawCard(), this.drawCard()];
    this.dealerCards = [this.drawCard(), this.drawCard()];
    this.status = 'playing';
    this.outcome = null;
    this.lastPayout = 0;

    const pEval = evaluateHand(this.playerCards);
    const dEval = evaluateHand(this.dealerCards);

    if (pEval.category === 'xi_bang' || pEval.category === 'xi_dach' || dEval.category === 'xi_bang' || dEval.category === 'xi_dach') {
      this.resolveMatch(true);
      return true;
    }

    this.message = 'Chọn RÚT BÀI (nếu <21), DẰN BÀI hoặc GẤP ĐÔI x2!';
    return true;
  }

  private drawCard(): PlayingCard {
    if (this.deck.length === 0) {
      this.deck = createShuffledDeck();
    }
    return this.deck.pop()!;
  }

  public hit(): boolean {
    if (this.status !== 'playing') return false;
    this.playerCards.push(this.drawCard());
    const pEval = evaluateHand(this.playerCards);

    if (pEval.category === 'bust' || pEval.category === 'ngu_linh') {
      this.resolveMatch(false);
    }
    return true;
  }

  public doubleDown(): boolean {
    if (this.status !== 'playing' || this.playerCards.length !== 2) return false;
    if (this.activeBet <= 0) {
      this.message = 'Chế độ Miễn Phí không dùng được Gấp Đôi!';
      return false;
    }
    if (this.store.profile.gold < this.activeBet) {
      this.message = `Cần thêm ${this.activeBet.toLocaleString()} Vàng để Gấp Đôi!`;
      return false;
    }

    this.store.profile.gold -= this.activeBet;
    this.activeBet *= 2;
    this.store.save();

    this.playerCards.push(this.drawCard());
    this.resolveMatch(false);
    return true;
  }

  public stand(): boolean {
    if (this.status !== 'playing') return false;
    this.resolveMatch(false);
    return true;
  }

  private resolveMatch(naturalCheckOnly: boolean): void {
    const pEval = evaluateHand(this.playerCards);

    // Nhà cái rút bài nếu người chơi chưa quắc và không phải kiểm tra Xì Dách ngay đầu ván
    if (!naturalCheckOnly && pEval.category !== 'bust') {
      while (true) {
        const dCur = evaluateHand(this.dealerCards);
        if (dCur.category === 'bust' || dCur.category === 'ngu_linh' || dCur.score >= 17) break;
        this.dealerCards.push(this.drawCard());
      }
    }

    const dEval = evaluateHand(this.dealerCards);
    const rankWeight = (cat: HandCategory): number => {
      if (cat === 'xi_bang') return 4;
      if (cat === 'xi_dach') return 3;
      if (cat === 'ngu_linh') return 2;
      if (cat === 'normal') return 1;
      return 0;
    };

    const pRank = rankWeight(pEval.category);
    const dRank = rankWeight(dEval.category);

    let outcome: RoundOutcome = 'lose';
    if (pEval.category === 'bust') {
      outcome = 'lose';
    } else if (dEval.category === 'bust') {
      outcome = pRank >= 2 ? 'blackjack' : 'win';
    } else if (pRank > dRank) {
      outcome = pRank >= 2 ? 'blackjack' : 'win';
    } else if (pRank < dRank) {
      outcome = 'lose';
    } else if (pEval.score > dEval.score) {
      outcome = pRank >= 2 ? 'blackjack' : 'win';
    } else if (pEval.score === dEval.score) {
      outcome = 'push';
    }

    let payout = 0;
    if (this.activeBet === 0) {
      // Bàn Miễn Phí: thắng thưởng +150 Vàng để hồi vốn!
      if (outcome === 'win' || outcome === 'blackjack') {
        payout = 150;
        this.store.profile.gold += payout;
        this.message = `THẮNG BÀN MIỄN PHÍ! Bạn nhận +150 Vàng!`;
      } else if (outcome === 'push') {
        this.message = 'HÒA! Chia lại ván mới.';
      } else {
        this.message = `Thua Vua Gà (${dEval.label}). Không mất Vàng, thử lại nhé!`;
      }
    } else {
      if (outcome === 'blackjack') {
        payout = Math.round(this.activeBet * 2.5);
        this.store.profile.gold += payout;
        this.message = `${pEval.label} Thắng lớn x1.5! Thu về ${payout.toLocaleString()} Vàng!`;
      } else if (outcome === 'win') {
        payout = this.activeBet * 2;
        this.store.profile.gold += payout;
        this.message = `THẮNG (${pEval.label} vs ${dEval.label})! Nhận +${this.activeBet.toLocaleString()} Vàng!`;
      } else if (outcome === 'push') {
        payout = this.activeBet;
        this.store.profile.gold += payout;
        this.message = `HÒA (${pEval.score} điểm)! Hoàn lại ${payout.toLocaleString()} Vàng.`;
      } else {
        payout = 0;
        this.message = `THUA (${pEval.label} vs ${dEval.label})! Mất ${this.activeBet.toLocaleString()} Vàng.`;
      }
    }

    this.store.save();
    this.store.addExp(outcome === 'win' || outcome === 'blackjack' ? 15 : 5);
    this.status = 'resolved';
    this.outcome = outcome;
    this.lastPayout = payout;
    this.stats.played += 1;
    if (outcome === 'win' || outcome === 'blackjack') this.stats.won += 1;
    this.stats.netGold += payout - this.activeBet;
  }
}
