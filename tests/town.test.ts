import { describe, expect, it, vi } from 'vitest';
import { AuthStore } from '../server/authCore.mjs';
import { RoomManager } from '../server/roomCore.mjs';
import { FLOWERS, TOWN_ZONES, TOWN_QUESTS } from '../shared/townRules.mjs';
import { RoomClient } from '../src/network/RoomClient';
import type { ServerToClientMessage } from '../src/network/roomProtocol';
import { TownUI } from '../src/ui/TownUI';

function connect(manager: RoomManager, account?: Record<string, unknown>) {
  const inbox: ServerToClientMessage[] = [];
  const id = manager.registerClient(msg => inbox.push(msg as ServerToClientMessage), { account });
  const send = (type: string, data = {}) => manager.handleMessage(id, { type, ...data });
  const last = <T extends ServerToClientMessage['type']>(type: T) =>
    inbox.filter(msg => msg.type === type).at(-1) as Extract<ServerToClientMessage, { type: T }> | undefined;
  return { id, send, inbox, last };
}

function townAccount() {
  const authStore = new AuthStore({ storagePath: null, requireCaptcha: false });
  const result = authStore.register({
    username: 'TownTest1', displayName: 'Mây', password: 'Player2026Gold',
    preferredTeam: 1, starterWeaponId: 'bazooka'
  });
  if (!result.user) throw new Error(result.message);
  const account = authStore.getAccountById(result.user.accountId)!;
  const manager = new RoomManager({ authStore });
  return { manager, account, start: result.user.gold, ...connect(manager, account) };
}

describe('Bản đồ và các khu chung', () => {
  it('opens each destination and keeps farm private', () => {
    const client = new RoomClient();
    vi.spyOn(client, 'connect').mockImplementation(() => {});
    const ui = new TownUI(client);
    expect(ui.handleClick(240, 150)).toBe('farm');
    expect(client.townZone).toBeNull();
    expect(ui.handleClick(1089, 41)).toBe('inventory');
    for (const [x, y, zone, panel] of [[940, 140, 'park', null], [240, 604, 'casino', 'card_game'],
      [946, 604, 'mall', null]] as const) {
      ui.handleClick(x, y);
      expect(client.townZone).toBe(zone);
      ui.handleClick(182, zone === 'mall' ? 525 : 340);
      expect(ui.inDialog).toBe(true);
      ui.back();
      expect(ui.inDialog).toBe(false);
      expect(ui.handleClick(1075, 655)).toBe(panel);
      ui.back();
      expect(client.townZone).toBeNull();
    }
    expect(ui.back()).toBe('lobby');
  });

  it.each(TOWN_ZONES)('scopes movement, outfits and speech to %s', zone => {
    const manager = new RoomManager();
    const a = connect(manager), b = connect(manager), outside = connect(manager);
    outside.send('town_join', { zone: 'farm' });
    expect(outside.last('town_roster')).toBeUndefined();
    outside.send('town_join', { zone: zone === 'park' ? 'mall' : 'park' });
    a.send('town_join', { zone });
    b.send('town_join', { zone });
    const initial = a.last('town_roster')!.players;
    expect(initial).toHaveLength(2);
    expect(initial[0].x).not.toBe(initial[1].x);
    a.send('town_move', { x: NaN, y: 480 });
    expect(b.last('town_position')).toBeUndefined();
    a.send('town_move', { id: b.id, x: 1205, y: -4, facing: -1 });
    expect(b.last('town_position')).toMatchObject({ id: a.id, x: 1114, y: 370, facing: -1 });
    expect(outside.last('town_position')).toBeUndefined();
    a.send('update_profile', { profile: { name: 'Sky', clothStyle: 'mage', hasWeapon: false, wingStyle: 'invalid' } });
    const avatar = b.last('town_roster')!.players.find(p => p.id === a.id)!;
    expect(avatar.clothStyle).toBe('mage');
    expect(avatar.weaponId).toBeUndefined();
    expect(avatar.wingStyle).toBeUndefined();
    expect(avatar).not.toHaveProperty('location');
    for (const text of ['  ', 'a'.repeat(121), ' Xin\nchào! ', 'spam']) a.send('town_say', { text, name: 'fake' });
    expect(b.last('town_say')).toMatchObject({ name: 'Sky', text: 'Xin chào!', zone });
    expect(b.inbox.filter(m => m.type === 'town_say')).toHaveLength(1);
    expect(outside.last('town_say')).toBeUndefined();
    a.send('town_jump', { id: b.id });
    a.send('town_jump');
    expect(b.inbox.filter(m => m.type === 'town_jump')).toEqual([{ type: 'town_jump', id: a.id, zone }]);
    expect(outside.last('town_jump')).toBeUndefined();
    manager.unregisterClient(a.id);
    expect(b.last('town_roster')!.players.map(p => p.id)).toEqual([b.id]);
    b.send('town_leave');
    b.send('town_move', { x: 300, y: 400 });
    expect(b.last('town_position')!.id).toBe(a.id);
  });

  it('persists unique flower pickups, pays once and resets at midnight in Vietnam', () => {
    const now = vi.spyOn(Date, 'now').mockReturnValue(Date.UTC(2026, 11, 1, 16, 59));
    try {
      const { manager, account, start, id, send, last } = townAccount();
      send('town_join', { zone: 'park' });
      send('town_accept');
      send('town_move', FLOWERS[0]);
      send('town_move', { x: FLOWERS[0].x + 1, y: FLOWERS[0].y });
      send('town_claim', { gold: 9000, steps: [0, 1, 2] });
      expect(account.gold).toBe(start);
      expect(last('town_quest')?.quest.steps).toEqual([0]);
      manager.unregisterClient(id);
      const again = connect(manager, account);
      again.send('town_join', { zone: 'park' });
      expect(again.last('town_quest')?.quest.steps).toEqual([0]);
      for (const point of FLOWERS.slice(1)) again.send('town_move', point);
      again.send('town_claim');
      again.send('town_claim');
      expect(account.gold).toBe(start + TOWN_QUESTS.park.gold);
      expect(again.last('town_quest')?.quest.claimed).toBe(true);
      now.mockReturnValue(Date.UTC(2026, 11, 1, 17));
      again.send('town_accept');
      expect(again.last('town_quest')?.quest).toEqual({ accepted: true, claimed: false, steps: [] });
    } finally {
      now.mockRestore();
    }
  });

  it('requires a real chat or changed outfit after acceptance in the correct zone', () => {
    const { send, last, account, start } = townAccount();
    send('town_join', { zone: 'casino' });
    send('town_accept');
    send('town_say', { text: '   ' });
    expect(last('town_quest')?.quest.steps).toEqual([]);
    send('town_say', { text: 'Chào các bạn!' });
    send('town_claim');
    expect(account.gold).toBe(start + TOWN_QUESTS.casino.gold);
    const profile = { clothStyle: 'dragon' };
    send('hello', { profile });
    send('town_join', { zone: 'mall' });
    send('town_accept');
    send('update_profile', { profile });
    expect(last('town_quest')?.quest.steps).toEqual([]);
    send('update_profile', { profile: { clothStyle: 'mage' } });
    send('town_claim');
    expect(account.gold).toBe(start + TOWN_QUESTS.casino.gold + TOWN_QUESTS.mall.gold);
  });
});
