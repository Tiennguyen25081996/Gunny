export const TLMN_ROOMS = [
  { id: 'tl01', code: '#TL01', name: 'Bàn Tập Sự (Miễn Phí)', betGold: 0, minGold: 0, winPrize: 150, difficultyLabel: 'Tân Thủ' },
  { id: 'tl02', code: '#TL02', name: 'Bàn Gà Chiến', betGold: 200, minGold: 200, winPrize: 600, difficultyLabel: 'Phổ Thông' },
  { id: 'tl03', code: '#TL03', name: 'Bàn Đấu Sĩ', betGold: 500, minGold: 500, winPrize: 1500, difficultyLabel: 'Trung Cấp' },
  { id: 'tl04', code: '#TL04', name: 'Bàn Cao Thủ Gunny', betGold: 1500, minGold: 1500, winPrize: 4500, difficultyLabel: 'Cao Thủ' },
  { id: 'tl05', code: '#TL05', name: 'Bàn Đại Gia Hoàng Gia', betGold: 5000, minGold: 5000, winPrize: 15000, difficultyLabel: 'VIP' }
];

const SUITS = ['spades', 'hearts', 'diamonds', 'clubs'];
const RANKS = ['3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A', '2'];

export const RANK_VAL = {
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

export const SUIT_VAL = {
  spades: 1,
  clubs: 2,
  diamonds: 3,
  hearts: 4
};

export function createShuffledDeck(rngFn = Math.random) {
  const deck = [];
  for (const suit of SUITS) {
    for (const rank of RANKS) {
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

export function cardStrength(card) {
  return (RANK_VAL[card.rank] || 0) * 10 + (SUIT_VAL[card.suit] || 0);
}

export function sortTLMNHand(cards) {
  return [...cards].sort((a, b) => cardStrength(a) - cardStrength(b));
}

export function classifyTLMNCombo(rawCards) {
  if (!Array.isArray(rawCards) || rawCards.length === 0) {
    return { type: 'invalid', length: 0, highScore: 0, highRank: 0, cards: [], label: 'Chưa chọn bài' };
  }

  const cards = sortTLMNHand(rawCards);
  const n = cards.length;
  const ranks = cards.map((c) => RANK_VAL[c.rank] || 0);
  if (ranks.some((r) => r === 0)) {
    return { type: 'invalid', length: n, highScore: 0, highRank: 0, cards, label: 'Lá bài không hợp lệ' };
  }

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
      return {
        type: n === 6 ? 'three_pairs' : 'four_pairs',
        length: n,
        highScore,
        highRank,
        cards,
        label: n === 6 ? '3 Đôi Thông' : '4 Đôi Thông'
      };
    }
  }

  return { type: 'invalid', length: n, highScore: 0, highRank: 0, cards, label: 'Bộ bài không hợp lệ' };
}

export function canBeatTLMN(candidateCards, tableCombo) {
  const next = classifyTLMNCombo(candidateCards);
  if (next.type === 'invalid') return false;
  if (!tableCombo) return true;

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
