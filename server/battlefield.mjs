import { FIELD, WARDEN_SETS, SKILLS, MONSTERS, RARITIES, stats, requiredXp, rollRarity } from '../shared/fieldRules.mjs';

const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
const point = (x, y) => ({ x: clamp(x, 140, FIELD.width - 140), y: clamp(y, 140, FIELD.height - 140) });
const position = p => ({ x: Math.round(p.x), y: Math.round(p.y), yaw: p.yaw });
const bearing = (a, b) => Math.atan2(b.x - a.x, b.y - a.y);
const ahead = (p, angle, length) => point(p.x + Math.sin(angle) * length, p.y + Math.cos(angle) * length);
const initial = () => ({ character: 'male', level: 1, xp: 0, kills: 0, hunt: 0, bosses: 0, armor: null, weapon: null, potions: 3, bag: [] });

function move(p, target, length, turn = true) {
  const gap = distance(p, target);
  if (gap < 0.01) return;
  if (turn) p.yaw = bearing(p, target);
  const t = Math.min(1, length / gap);
  p.x += (target.x - p.x) * t;
  p.y += (target.y - p.y) * t;
}

function spawn(id, kind, x, y) {
  return { id, kind, x, y, home: { x, y }, hp: MONSTERS[kind].hp, yaw: Math.PI,
    cooldown: 0.65, frozen: 0, reset: 0, contributors: new Map() };
}

function populate() {
  const mobs = [spawn(0, 0, 1975, 1070), spawn(1, 0, 1610, 1145),
    spawn(2, 1, 2140, 895), spawn(3, 0, 1675, 815)];
  for (let y = 300; y < 1900; y += 330) {
    for (let x = 255; x < 3400; x += 375) {
      if (Math.hypot(x - FIELD.startX, y - FIELD.startY) < 440) continue;
      const kind = (mobs.length + Math.floor(x / 800)) % 3 ? 0 : 1;
      mobs.push(spawn(mobs.length, kind, x + Math.sin(y + x) * 67, y + Math.cos(x) * 48));
    }
  }
  return mobs;
}

function gear(type, rarity, level, id, style) {
  const rank = (rarity + 1) * 2 + Math.ceil(level / 3);
  const sword = type === 'weapon';
  const names = sword ? ['Kiếm lữ hành', 'Kiếm thủy triều', 'Kiếm nguyệt bạc', 'Kiếm thái dương']
    : ['Giáp tân binh', 'Giáp sương lam', 'Giáp tinh vân', 'Giáp long hỏa'];
  const name = style === 'warden' ? WARDEN_SETS[rarity][type] : names[rarity];
  return { type, name, style, rarity, id, price: 15 * rank,
    atk: sword ? rank * 2 : 0, crit: sword ? 2 + rank : 0, hp: sword ? 0 : rank * 8, def: sword ? 0 : rank };
}

export class Battlefield {
  constructor(manager, random = Math.random) {
    this.manager = manager;
    this.random = random;
    this.players = new Map();
    this.mobs = populate();
    this.dropId = 0;
    this.time = 0;
    this.hunt = 0;
  }

  join(client) {
    const saved = this.manager.authStore?.getAccountById(client.id)?.battlefield;
    const progress = Array.isArray(saved?.bag) ? saved : initial();
    const slot = this.players.size;
    const p = { id: client.id, x: FIELD.startX + [0, -115, 115][slot % 3],
      y: FIELD.startY + Math.floor(slot / 3) * 95 % 270, yaw: Math.PI * 0.25, progress,
      hp: stats(progress).hp, revive: 0, drops: [], cd: { slash: 0, fire: 0, frost: 0, dash: 0, heal: 0 } };
    client.town = { zone: 'field', ...position(p), facing: 1 };
    this.players.set(client.id, p);
    this.hunt = Math.max(this.hunt, progress.hunt);
    this.sendProgress(p);
    if (!this.timer) {
      this.timer = setInterval(() => this.tick(), 50);
      this.timer.unref?.();
    }
  }

  leave(id) {
    this.players.delete(id);
    for (const mob of this.mobs) mob.contributors.delete(id);
    if (!this.players.size) {
      clearInterval(this.timer);
      this.timer = undefined;
      this.mobs = populate();
      this.hunt = 0;
    }
  }

  sendProgress(p, message = '') {
    this.manager.sendTo(p.id, { type: 'field_progress', progress: p.progress, message,
      ...this.manager.walletSnapshot(p.id) });
  }

  save(p, progress, gold, message) {
    const store = this.manager.authStore;
    const acc = store?.getAccountById(p.id);
    if (store && (!acc || !store.commitWallet(acc, { ...acc, battlefield: progress, gold: acc.gold + gold }))) {
      this.sendProgress(p, 'Không thể lưu tiến độ. Vui lòng thử lại.');
      return false;
    }
    p.progress = progress;
    this.sendProgress(p, message);
    return true;
  }

  effect(kind, source, target, value = 0, crit = false) {
    const fx = { kind, id: source.id, target: target.id, fromX: source.x, fromY: source.y,
      x: target.x, y: target.y, value, crit, boss: source.kind === 2 || target.kind === 2 };
    for (const p of this.players.values()) {
      if (distance(p, target) < 1280) this.manager.sendTo(p.id, { type: 'field_fx', fx });
    }
  }

  handle(id, msg) {
    const p = this.players.get(id);
    if (!p) return;
    // Keep the bag usable during the respawn countdown, but block combat.
    if (!p.hp && msg.type !== 'field_item' && msg.type !== 'field_character') return;
    const valid = Number.isFinite(msg.x) && Number.isFinite(msg.y);
    switch (msg.type) {
      case 'field_move':
        if (valid) {
          p.target = point(msg.x, msg.y);
          p.pick = undefined;
        }
        return;
      case 'field_stop':
        p.target = p.pick = undefined;
        return;
      case 'field_character':
        this.dress(p, msg.character, msg.weaponId, msg.armorId);
        return;
      case 'field_item':
        this.inventory(p, msg);
        return;
      case 'field_pick': {
        const drop = p.drops.filter(d => d.type !== 'gold' && (msg.id === undefined || msg.id === d.id))
          .sort((a, b) => distance(a, p) - distance(b, p))[0];
        if (drop && distance(drop, p) < 750) {
          p.pick = drop.id;
          p.target = point(drop.x, drop.y);
        }
        return;
      }
      case 'field_skill':
        if (valid) this.cast(p, msg.skill, point(msg.x, msg.y));
    }
  }

  inventory(p, msg) {
    const bag = [...p.progress.bag];
    const index = bag.findIndex(g => g.id === msg.id);
    if (index < 0) return this.sendProgress(p, 'Món đồ này không còn trong túi.');
    const [item] = bag.splice(index, 1);
    if (msg.action === 'sell') {
      this.save(p, { ...p.progress, bag }, item.price, 'Đã bán • +' + item.price + ' vàng');
    } else if (msg.action === 'equip') {
      this.dress(p, p.progress.character ?? 'male',
        item.type === 'weapon' ? item.id : undefined,
        item.type === 'armor' ? item.id : undefined, 'Đã mặc ' + item.name);
    }
  }

  dress(p, character, weaponId, armorId, message = 'Đã lưu thay đổi') {
    if (character !== 'male' && character !== 'female') return;
    if (weaponId === undefined && armorId === undefined && (p.progress.character ?? 'male') === character) {
      return this.sendProgress(p, 'Nhân vật đã được lưu.');
    }
    // Validate both slots against the owner's bag before a single wallet commit.
    const next = { ...p.progress, character, bag: [...p.progress.bag] };
    for (const [slot, id] of [['weapon', weaponId], ['armor', armorId]]) {
      if (id === undefined) continue;
      const index = next.bag.findIndex(item => item.type === slot && item.id === id);
      if (index < 0) return this.sendProgress(p, 'Trang bị không còn trong túi. Hãy chọn lại.');
      const [item] = next.bag.splice(index, 1);
      if (next[slot]) next.bag.push(next[slot]);
      next[slot] = item;
    }
    const delta = stats(next).hp - stats(p.progress).hp;
    if (this.save(p, next, 0, message) && p.hp > 0) p.hp = Math.max(1, p.hp + delta);
  }

  cast(p, skill, aim) {
    if (typeof skill !== 'string' || !Object.hasOwn(SKILLS, skill) || p.cd[skill] > 0 || p.dash) return;
    const spec = SKILLS[skill];
    const attr = stats(p.progress);
    const angle = bearing(p, aim);
    if (skill === 'heal') {
      const amount = Math.min(attr.hp - p.hp, Math.ceil(attr.hp * 0.55));
      if (!amount || !p.progress.potions) return;
      if (!this.save(p, { ...p.progress, potions: p.progress.potions - 1 }, 0, 'Đã dùng bình máu')) return;
      p.hp += amount;
      this.effect('heal', p, p, amount);
    } else if (skill === 'dash') {
      p.yaw = angle;
      p.dash = ahead(p, angle, spec.range);
      p.target = p.pick = undefined;
      this.effect('dash', p, p.dash);
    } else {
      p.yaw = angle;
      p.swingUntil = this.time + 0.25;
      const end = ahead(p, angle, skill === 'fire' ? Math.min(spec.range, distance(p, aim)) : spec.range);
      this.effect(skill, p, end);
      for (const mob of this.mobs) {
        if (!mob.hp || distance(p, mob) > spec.range + (mob.kind === 2 ? 42 : 18)) continue;
        const a = bearing(p, mob);
        if (skill === 'slash' && Math.cos(angle - a) < 0.13) continue;
        if (skill === 'fire' && distance(end, mob) > 126) continue;
        const crit = this.random() * 100 < attr.crit;
        const damage = Math.round(attr.atk * spec.power * (crit ? 1.85 : 1));
        mob.contributors.set(p.id, this.time);
        mob.hp = Math.max(0, mob.hp - damage);
        this.effect('damage', p, mob, damage, crit);
        if (!mob.hp) this.defeat(mob);
        else {
          if (skill === 'frost') mob.frozen = mob.kind === 2 ? 0.6 : 2.4;
          mob.push = ahead(mob, a, mob.kind === 2 ? 10 : crit ? 65 : 31);
        }
      }
    }
    p.cd[skill] = spec.cooldown;
  }

  defeat(mob) {
    const boss = mob.kind === 2;
    mob.reset = 14;
    const spec = MONSTERS[mob.kind];
    this.effect('death', mob, mob);
    if (boss) this.hunt = 0;
    else this.hunt = Math.min(FIELD.bossAt, this.hunt + 1);
    for (const p of this.players.values()) {
      const at = mob.contributors.get(p.id);
      const helped = at !== undefined && this.time - at <= 20 && distance(p, mob) < 950;
      if (!helped) {
        if (boss && p.progress.hunt) this.save(p, { ...p.progress, hunt: 0 }, 0, 'Boss đã bị hạ');
        continue;
      }
      const progress = { ...p.progress, kills: p.progress.kills + 1, xp: p.progress.xp + spec.xp,
        hunt: this.hunt, bosses: p.progress.bosses + Number(boss) };
      const old = progress.level;
      while (progress.level < FIELD.cap && progress.xp >= requiredXp(progress.level)) {
        progress.xp -= requiredXp(progress.level);
        progress.level++;
      }
      if (progress.level === FIELD.cap) progress.xp = 0;
      const levelUp = progress.level > old;
      if (!this.save(p, progress, 0, levelUp ? 'Thăng cấp ' + progress.level + '!' : '+' + spec.xp + ' EXP')) continue;
      if (levelUp && p.hp) {
        p.hp = stats(progress).hp;
        this.effect('level', p, p, progress.level);
      }
      this.drop(p, mob, 'gold', spec.gold);
      for (let i = 0; i < (boss ? 3 : 1); i++) {
        const roll = this.random();
        this.drop(p, mob, roll < 0.4 ? 'weapon' : roll < 0.8 ? 'armor' : 'potion', 0);
      }
    }
    mob.contributors.clear();
  }

  drop(p, mob, type, gold) {
    const id = ++this.dropId;
    const rarity = type === 'gold' ? 0 : rollRarity(this.random());
    const end = ahead(mob, id * 2.4, 48 + this.random() * 45);
    const item = type === 'weapon' || type === 'armor'
      ? gear(type, rarity, p.progress.level, p.progress.kills + '-' + id, this.random() < 0.5 ? 'warden' : undefined)
      : undefined;
    p.drops.push({ id, ...end, type, gold, item, rarity, fromX: mob.x, fromY: mob.y,
      name: item?.name ?? (gold ? gold + ' vàng' : 'Bình máu'), born: this.time });
  }

  pickups(p) {
    p.drops = p.drops.filter(d => {
      const age = this.time - d.born;
      if (age > 90) return false;
      if (age < 0.58 || d.retry > this.time) return true;
      if (d.type === 'gold') {
        if (distance(p, d) > 195) return true;
        move(d, p, 30, false);
        if (distance(p, d) > 20) return true;
      } else if (p.pick !== d.id || distance(p, d) > 85) return true;
      const next = { ...p.progress };
      if (d.item) {
        if (next.bag.length >= 40) {
          this.sendProgress(p, 'Túi đầy. Hãy bán bớt trang bị.');
          p.pick = undefined;
          return true;
        }
        next.bag = [...next.bag, d.item];
      } else if (!d.gold) next.potions += 1 + d.rarity;
      const message = d.gold ? '+' + d.gold + ' vàng' : d.name + ' • ' + RARITIES[d.rarity].name;
      if (!this.save(p, next, d.gold, message)) {
        d.retry = this.time + 3;
        return true;
      }
      if (p.pick === d.id) p.pick = p.target = undefined;
      this.effect('loot', p, d, d.gold);
      return false;
    });
  }

  updateMonster(m, dt) {
    const spec = MONSTERS[m.kind];
    if (m.hp <= 0) {
      m.reset -= dt;
      if (m.reset <= 0) Object.assign(m, spawn(m.id, m.kind, m.home.x, m.home.y), { strike: null, push: null });
      return;
    }
    if (m.push) {
      move(m, m.push, dt * 370, false);
      if (distance(m, m.push) < 1) m.push = null;
    }
    m.frozen = Math.max(0, m.frozen - dt);
    if (m.frozen > 0) return;
    m.cooldown = Math.max(0, m.cooldown - dt);
    if (m.strike) {
      const hit = m.strike;
      hit.remaining -= dt;
      if (hit.remaining > 0) return;
      if (m.kind === 1) Object.assign(m, point(hit.x, hit.y));
      this.effect('impact', m, hit);
      for (const p of this.players.values()) {
        if (!p.hp || p.dash || distance(p, hit) > spec.radius) continue;
        const damage = Math.max(2, spec.atk - stats(p.progress).def);
        p.hp = Math.max(0, p.hp - damage);
        this.effect('hit', m, p, damage);
        if (!p.hp) {
          p.revive = 4;
          p.target = p.pick = undefined;
        }
      }
      m.strike = null;
      m.cooldown = m.kind === 2 ? 2.2 : 1.25;
      return;
    }
    let target;
    let gap = Infinity;
    for (const p of this.players.values()) {
      const d = distance(m, p);
      if (p.hp && d < gap && (m.kind === 2 || d < 235 || (m.contributors.has(p.id) && d < 540))) {
        target = p;
        gap = d;
      }
    }
    if (m.kind !== 2 && distance(m, m.home) > 650) {
      m.contributors.clear();
      target = null;
    }
    if (!target) {
      const t = this.time * 0.48 + m.id;
      move(m, { x: m.home.x + Math.cos(t) * 32, y: m.home.y + Math.sin(t) * 25 }, dt * spec.speed);
    } else if (gap > spec.reach) {
      move(m, target, dt * spec.speed);
    } else if (!m.cooldown) {
      m.yaw = bearing(m, target);
      m.strike = { x: target.x, y: target.y, remaining: spec.delay };
    }
  }

  tick() {
    const dt = 0.05;
    this.time += dt;
    for (const p of this.players.values()) {
      for (const key of Object.keys(p.cd)) p.cd[key] = Math.max(0, p.cd[key] - dt);
      if (!p.hp) {
        p.revive = Math.max(0, p.revive - dt);
        if (!p.revive) {
          p.hp = stats(p.progress).hp;
          p.x = FIELD.startX;
          p.y = FIELD.startY;
        }
      } else {
        if (p.dash) {
          move(p, p.dash, dt * 985);
          if (distance(p, p.dash) < 1) p.dash = null;
        } else if (p.target) move(p, p.target, dt * FIELD.speed, !(p.swingUntil > this.time));
        this.pickups(p);
      }
    }
    this.mobs = this.mobs.filter(m => m.kind !== 2 || m.hp > 0);
    if (this.hunt >= FIELD.bossAt && !this.mobs.some(m => m.kind === 2)) {
      const hero = this.players.values().next().value;
      if (hero) {
        const pos = point(hero.x + (hero.x > FIELD.startX ? -290 : 290), hero.y - 145);
        this.mobs.push(spawn(999, 2, pos.x, pos.y));
        for (const player of this.players.values()) this.sendProgress(player, 'Bạo chúa tro tàn đã xuất hiện!');
      }
    }
    for (const m of this.mobs) this.updateMonster(m, dt);
    this.frame = (this.frame ?? 0) + 1;
    if (this.frame % 2) return;
    const players = Array.from(this.players.values(), p => ({
      id: p.id, ...position(p), hp: p.hp, maxHp: stats(p.progress).hp, dashing: !!p.dash,
      weaponTier: p.progress.weapon?.rarity ?? -1, armorTier: p.progress.armor?.rarity ?? -1,
      weaponStyle: p.progress.weapon?.style, armorStyle: p.progress.armor?.style,
      character: p.progress.character ?? 'male',
      level: p.progress.level, revive: Math.ceil(p.revive)
    }));
    const mobs = this.mobs.filter(m => m.hp > 0).map(m => ({
      id: m.id, kind: m.kind, ...position(m), hp: m.hp, frozen: m.frozen > 0, strike: m.strike ? { ...m.strike } : null
    }));
    for (const p of this.players.values()) {
      const drops = p.drops.map(({ id, x, y, name, type, rarity, item, born, fromX, fromY }) =>
        ({ id, x, y, name, type, rarity, style: item?.style, age: this.time - born, fromX, fromY }));
      this.manager.sendTo(p.id, { type: 'field_state', state: {
        players, mobs: mobs.filter(m => m.kind === 2 || distance(p, m) < 1280),
        drops, cd: { ...p.cd }, hunt: this.hunt
      } });
    }
  }
}
