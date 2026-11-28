import type { CardRank, CardSuit, PlayingCard } from '../src/systems/CardGameSystem';
import type { TLMNCombo, TLMNRoomDef } from '../src/systems/TienLenSystem';

export const TLMN_ROOMS: TLMNRoomDef[];
export const RANK_VAL: Record<CardRank, number>;
export const SUIT_VAL: Record<CardSuit, number>;
export function createShuffledDeck(rngFn?: () => number): PlayingCard[];
export function cardStrength(card: PlayingCard): number;
export function sortTLMNHand(cards: PlayingCard[]): PlayingCard[];
export function classifyTLMNCombo(rawCards: PlayingCard[]): TLMNCombo;
export function canBeatTLMN(candidateCards: PlayingCard[], tableCombo: TLMNCombo | null): boolean;
