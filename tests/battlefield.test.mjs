import { describe, expect, it } from 'vitest';
import { Battlefield } from '../server/battlefield.mjs';
import { FIELD, MONSTERS, RARITIES, rollRarity, stats } from '../shared/fieldRules.mjs';

function arena(random = () => 0.25) {
  const accounts = new Map();
  const messages = [];
  const manager = {
    sendTo(id, message) { messages.push({id,...structuredClone(message)}); },
    walletSnapshot(id) { return {gold:accounts.get(id).gold}; },
    authStore: {
      getAccountById: id => accounts.get(id),
      commitWallet(account,next) { Object.assign(account,next); return true; }
    }
  };
  const game = new Battlefield(manager,random);
  function join(id) {
    if (!accounts.has(id)) accounts.set(id,{gold:120,level:29});
    game.join({id});
    clearInterval(game.timer);
    return game.players.get(id);
  }
  const player = join('a');
  const act = (type, data) => game.handle('a',{type,...data});
  const cast = (skill, x=player.x+120, y=player.y) => act('field_skill',{skill,x,y});
  function advance(steps) { for (let i=0;i<steps;i++) game.tick(); }
  return {game, accounts, messages, manager, player, join, act, cast, advance};
}

describe('Battlefield', () => {
  it('rolls all four rarity intervals with the specified weights', () => {
    const counts = RARITIES.map(()=>0);
    for (let n=0;n<10000;n++) counts[rollRarity((n+0.5)/10000)]++;
    expect(counts).toEqual([6000,2500,1200,300]);
    expect([0,0.60,0.85,0.97].map(rollRarity)).toEqual([0,1,2,3]);
  });

  it('respects aim, cooldowns and knockback, then awards gold and equipment separately', () => {
    const {player:p, game, act, cast, accounts, advance, join} = arena();
    const friend = join('b');
    const [front,back] = game.mobs;
    game.mobs = [front,back];
    front.x = p.x+110; front.y = p.y;
    back.x = p.x-110; back.y = p.y;
    cast('slash');
    cast('slash');
    expect(front.hp).toBe(MONSTERS[0].hp-stats(p.progress).atk);
    expect(front.push.x).toBeGreaterThan(front.x);
    expect(back.hp).toBe(MONSTERS[0].hp);
    advance(10);
    cast('slash');
    expect(p.drops.map(d=>d.type)).toEqual(['gold','weapon']);
    expect(friend.drops).toEqual([]);
    expect(accounts.get('a').gold).toBe(120);
    advance(25);
    expect(accounts.get('a').gold).toBe(155);
    expect(p.progress.bag).toEqual([]);
    act('field_pick');
    advance(20);
    const weapon = p.progress.bag[0];
    const old = stats(p.progress);
    act('field_item',{action:'equip',id:weapon.id});
    expect(stats(p.progress).atk).toBe(old.atk+weapon.atk);
    expect(stats(p.progress).crit).toBe(old.crit+weapon.crit);
    game.leave('a');
    const again = join('a');
    expect(again.progress.weapon).toEqual(weapon);
    expect(again.progress.xp).toBe(30);
    expect(accounts.get('a').level).toBe(29);
    expect(accounts.get('b').gold).toBe(120);
  });

  it('persists shared hunt credit and warns before the boss strike, which can be dodged', () => {
    const {player:p,game,cast,advance,join,messages} = arena();
    const ally = join('b');
    game.mobs = game.mobs.slice(0,FIELD.bossAt);
    for (const mob of game.mobs) {
      mob.x = p.x+80; mob.y = p.y; mob.hp = 1;
      mob.contributors.set(ally.id,game.time);
      p.cd.slash = 0;
      cast('slash');
    }
    expect(p.progress.level).toBeGreaterThan(1);
    expect(ally.progress.kills).toBe(12);
    expect(game.hunt).toBe(12);
    advance(21);
    const boss = game.mobs.find(m=>m.kind===2);
    expect(boss.strike.remaining).toBeGreaterThan(0);
    expect(messages.some(m=>m.state?.mobs.some(v=>v.kind===2 && v.strike))).toBe(true);
    const hp = p.hp;
    cast('dash');
    advance(30);
    expect(p.hp).toBe(hp);
    expect(ally.hp).toBeLessThan(stats(ally.progress).hp);
    expect(game.mobs.filter(m=>m.kind===2)).toHaveLength(1);
    boss.hp = 1;
    cast('fire',boss.x,boss.y);
    advance(2);
    expect(p.progress.bosses).toBe(1);
    expect(game.hunt).toBe(0);
    expect(ally.progress.hunt).toBe(0);
  });

  it('uses one atomic save for sales and prevents duplicate payments on replay', () => {
    const {player:p, game, act, accounts, advance,manager} = arena(()=>0.99);
    game.drop(p,p,'armor',0);
    act('field_pick');
    advance(20);
    const armor = p.progress.bag[0];
    expect(armor.rarity).toBe(3);
    const sell = () => act('field_item',{action:'sell',id:armor.id});
    const commit = manager.authStore.commitWallet;
    manager.authStore.commitWallet = () => false;
    sell();
    expect(p.progress.bag).toHaveLength(1);
    manager.authStore.commitWallet = commit;
    sell(); sell();
    expect(accounts.get('a').gold).toBe(120+armor.price);
    expect(p.progress.bag).toHaveLength(0);
  });

  it('validates movement and healing and cleans up the simulation on last exit', () => {
    const {player:p,game,act,cast,advance} = arena();
    act('field_move',{x:NaN,y:1});
    expect(p.target).toBeUndefined();
    cast('heal');
    expect(p.progress.potions).toBe(3);
    p.hp = 1;
    cast('heal'); cast('heal');
    expect(p.progress.potions).toBe(2);
    expect(p.hp).toBe(1+Math.ceil(stats(p.progress).hp*0.55));
    cast('frost');
    expect(game.mobs[0].frozen).toBeGreaterThan(0);
    act('field_move',{x:0,y:0});
    advance(2);
    expect(p.x).toBeLessThan(FIELD.startX);
    game.leave('a');
    expect(game.timer).toBeUndefined();
    expect(game.players.size).toBe(0);
  });
});
