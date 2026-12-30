import { FLOWERS, TOWN_PHRASES, TOWN_QUESTS, townPoint, type TownZone } from '../../shared/townRules.mjs';
import { doorAt, drawPortals, portalAt, PORTAL_Y, type Storefront } from './ShoppingStreet';
import { previewOutfit } from '../data/equipmentVisuals';
import type { RoomClient } from '../network/RoomClient';
import type { TownPlayer } from '../network/roomProtocol';
import { PlayerStore } from '../systems/PlayerStore';
import { drawChibiGunner, GUNNY_FONT } from './GunnyTheme';
import { label, button, plate, clamp } from './TownDrawing';
import { UIAssetManager } from './uiAssets';
import { heroPose, JUMP_SECONDS } from './HeroMotion';
import { getArt } from './SceneArt';

type Place = TownZone | 'farm';
export type TownAction = 'lobby' | 'farm' | 'inventory' | 'card_game' | 'field';
type Point = { x: number; y: number };
type Walker = Point & { moving: boolean; distance: number; facing: 1 | -1 };
type SpeechBox = Point & { w: number; text: string };
type Control = Place | 'back' | 'inventory' | 'card_game' | 'field' | 'npc' | 'quest' | 'dismiss' | 'jump' | number;
type Context = CanvasRenderingContext2D;

const places = {
  farm:   { x: 242, y: 277, title: 'Nông trại',    color: '#64bd38', shade: '#247136' },
  park:   { x: 946, y: 277, title: 'Công viên',    color: '#20c7bd', shade: '#046982' },
  casino: { x: 242, y: 604, title: 'Sòng bài',     color: '#ef5558', shade: '#a21947' },
  mall:   { x: 946, y: 604, title: 'Khu shopping', color: '#aa74f4', shade: '#5b369e' }
} as const;
const destinations = Object.keys(places) as Place[];
const mapStart = (): Walker => ({ x: 600, y: 376, facing: 1, moving: false, distance: 0 });
const quickX = [510, 667, 842];
const quickW = [142, 145, 182];
export class TownUI {
  private readonly store = PlayerStore.getInstance();
  private readonly peers = new Map<string, Walker>();
  private jumpedAt = -Infinity;
  private hero = mapStart();
  private destination?: Point;
  private route: Point[] = [];
  private portal?: Storefront;
  private travelTime = 0;
  private hover?: Control;
  private spawned = false;
  private pendingMove = false;
  private nextMove = 0;
  private nextRetry = 0;
  public inDialog = false;

  constructor(private readonly client: RoomClient) {}

  get zone() { return this.client.townZone === 'field' ? null : this.client.townZone; }

  public openMap(): void {
    this.client.leaveTown();
    this.resetWalk();
    this.hero = mapStart();
    getArt('town/town');
  }

  public jump(): void {
    const now = Date.now();
    if (this.portal || this.inDialog || now - this.jumpedAt < JUMP_SECONDS * 1000) return;
    this.jumpedAt = now;
    if (this.zone) this.client.send({ type: 'town_jump' });
  }

  public exitStore(): void {
    // Keep the player clear of the tailor and the entrance when leaving the first shop.
    this.hero.x = Math.max(this.hero.x, 308);
    this.hero.y = 496;
    this.portal = undefined;
    this.destination = undefined;
    this.route = [];
    this.travelTime = 0;
    this.nextMove = 0;
    this.pendingMove = true;
  }

  private resetWalk(): void {
    this.jumpedAt = -Infinity;
    this.route = [];
    this.portal = undefined;
    this.travelTime = 0;
    this.inDialog = false;
    this.destination = undefined;
    this.hover = undefined;
    this.peers.clear();
    this.spawned = this.pendingMove = false;
    this.nextRetry = this.nextMove = 0;
  }

  public back(): TownAction | null {
    if (this.inDialog) {
      this.inDialog = false;
      return null;
    }
    if (!this.zone) return 'lobby';
    this.openMap();
    return null;
  }

  private controlAt(x: number, y: number): Control | undefined {
    if (this.inDialog) {
      if (Math.abs(x - 696) <= 118 && Math.abs(y - 462) <= 26) return 'quest';
      if (Math.abs(x - 918) <= 24 && Math.abs(y - 208) <= 26) return 'dismiss';
      return;
    }
    if (this.zone && x >= 74 && x <= 290) {
      const offset = this.zone === 'mall' ? 183 : 0;
      if (y >= 228 + offset && y <= 444 + offset) return 'npc';
    }
    if (y >= 12 && y <= 70) {
      if (x >= 16 && x <= 164) return 'back';
      if (x >= 994 && x <= 1184) return 'inventory';
    }
    if (Math.abs(x - this.hero.x) < 30 && y < this.hero.y - 20 && y > this.hero.y - 100 &&
        !(this.zone === 'mall' && doorAt(x, y))) return 'jump';
    if (!this.zone) {
      if (x >= 471 && x <= 729 && y > 80 && y < 240) return 'field';
      return destinations.find(key => {
        const p = places[key];
        return Math.abs(x - p.x) <= 195 && y >= p.y - 211 && y <= p.y + 34;
      });
    }
    if (y >= 625 && y <= 686) {
      if (x >= 968 && x <= 1182) {
        if (this.zone === 'casino') return 'card_game';
      }
      for (let i = 0; i < TOWN_PHRASES.length; i++) {
        if (Math.abs(x - quickX[i]) <= quickW[i] / 2) return i;
      }
    }
  }

  public setHover(x: number, y: number): boolean {
    this.hover = this.controlAt(x, y);
    return this.hover !== undefined;
  }

  public handleClick(x: number, y: number): TownAction | null {
    const action = this.controlAt(x, y);
    if (this.inDialog) {
      if (action === 'dismiss') this.inDialog = false;
      if (action === 'quest') {
        const quest = this.client.townQuest;
        if (!quest || !this.zone) return null;
        if (!quest.accepted) {
          if (this.client.send({ type: 'town_accept' })) this.inDialog = false;
        } else if (!quest.claimed && quest.steps.length >= TOWN_QUESTS[this.zone].target) {
          this.client.send({ type: 'town_claim' });
        } else {
          this.inDialog = false;
        }
      }
      return null;
    if (action === 'jump') {
      this.jump();
      return null;
    }
    }
    if (this.portal && action !== 'back') return null;
    if (action === 'npc') {
      this.route = [];
      this.destination = undefined;
      this.inDialog = true;
      this.client.send({ type: 'town_status' });
      return null;
    }
    if (action === 'back') return this.back();
    if (action === 'field' || action === 'inventory' || action === 'farm' || action === 'card_game') return action;
    if (typeof action === 'number') {
      this.client.sayInTown(TOWN_PHRASES[action]);
    } else if (action === 'park' || action === 'casino' || action === 'mall') {
      this.resetWalk();
      this.hero = { ...mapStart(), y: 485 };
      this.client.enterTown(action);
    } else if (y > 70 && y < 625) {
      const shop = this.zone === 'mall' && doorAt(x, y);
      this.route = [];
      if (shop) {
        // Approach along the aisle so a distant door never triggers a nearer portal.
        if (Math.abs(this.hero.x - shop.x) > 80) this.route.push({ x: shop.x, y: 465 });
        this.route.push({ x: shop.x, y: PORTAL_Y });
        this.destination = this.route.shift();
        return null;
      }
      // On the overview, stay on the central paved plaza. Landmarks are portals.
      this.destination = this.zone ? townPoint(x, y) : { x: clamp(x, 500, 700), y: clamp(y, 307, 404) };
    }
    return null;
  }

  public tick(dt: number, keys: ReadonlySet<string>): Storefront | undefined {
    if (this.portal) {
      this.travelTime += dt;
      if (this.travelTime >= 0.35) return this.portal;
      return;
    }
    const me = this.hero;
    const players = this.client.townPlayers;
    const self = players.get(this.client.playerId ?? '');
    if (this.zone && !self) {
      this.spawned = false;
      if (this.client.status === 'disconnected' && Date.now() >= this.nextRetry) {
        this.nextRetry = Date.now() + 5000;
        this.client.connect();
      }
    }
    if (self && !this.spawned) {
      // Apply the server spawn once. Roster updates must not rewind a moving player.
      if (!this.pendingMove) {
        me.x = self.x;
        me.y = self.y;
        me.facing = self.facing;
      }
      this.spawned = true;
    }

    let dx = Number(keys.has('KeyD') || keys.has('ArrowRight')) - Number(keys.has('KeyA') || keys.has('ArrowLeft'));
    let dy = Number(keys.has('KeyS') || keys.has('ArrowDown')) - Number(keys.has('KeyW') || keys.has('ArrowUp'));
    if (this.inDialog) dx = dy = 0;
    if (dx || dy) {
      this.route = [];
      this.destination = undefined;
    }
    if (this.destination) {
      dx = this.destination.x - me.x;
      dy = this.destination.y - me.y;
    }
    const distance = Math.hypot(dx, dy);
    const speed = this.zone ? 240 : 195;
    const step = this.destination ? Math.min(distance, speed * dt) : speed * dt;
    const x = clamp(me.x + dx * step / (distance || 1), this.zone ? 86 : 500, this.zone ? 1114 : 700);
    const y = clamp(me.y + dy * step / (distance || 1), this.zone ? 370 : 307, this.zone ? 595 : 404);
    me.moving = x !== me.x || y !== me.y;
    me.distance += Math.hypot(x - me.x, y - me.y);
    if (x !== me.x) me.facing = x > me.x ? 1 : -1;
    if (this.destination && distance <= step) this.destination = this.route.shift();
    me.x = x;
    me.y = y;
    if (!this.zone) return;

    if (this.zone === 'mall' && me.moving && !this.route.length) {
      this.portal = portalAt(x, y);
      if (this.portal) {
        me.moving = false;
        this.destination = undefined;
        this.pendingMove = true;
        this.nextMove = 0;
        getArt('town/store');
      }
    }
    this.pendingMove ||= me.moving;
    this.nextMove -= dt;
    if (self && this.pendingMove && this.nextMove <= 0) {
      this.client.send({ type: 'town_move', ...townPoint(x, y), facing: me.facing });
      this.nextMove = 0.1;
      this.pendingMove = false;
    }
    for (const id of this.peers.keys()) if (!players.has(id)) this.peers.delete(id);
    for (const peer of players.values()) {
      if (peer.id === this.client.playerId) continue;
      const pos = this.peers.get(peer.id) ?? { x: peer.x, y: peer.y, facing: peer.facing, moving: false, distance: 0 };
      const gap = Math.hypot(peer.x - pos.x, peer.y - pos.y);
      const fraction = gap < 0.5 ? 1 : 1 - Math.exp(-dt * 14);
      pos.x += (peer.x - pos.x) * fraction;
      pos.y += (peer.y - pos.y) * fraction;
      pos.facing = peer.facing;
      pos.moving = gap > 2;
      pos.distance += gap * fraction;
      this.peers.set(peer.id, pos);
    }
  }

  public render(ctx: Context): void {
    const zone = this.zone;
    const image = getArt(`town/${zone ?? 'town'}`);
    ctx.save();
    if (!image) {
      ctx.fillStyle = '#16233c';
      ctx.fillRect(0, 0, 1200, 700);
    } else {
      ctx.drawImage(image, 0, 0, 1200, 700);
    }
    const edge = ctx.createLinearGradient(0, 0, 0, 700);
    edge.addColorStop(0, '#13183999');
    edge.addColorStop(0.17, '#17153500');
    edge.addColorStop(0.8, '#17153500');
    edge.addColorStop(1, '#10102eab');
    ctx.fillStyle = edge;
    ctx.fillRect(0, 0, 1200, 700);

    if (!zone) {
      for (const key of destinations) this.drawSign(ctx, key);
      const focus = this.hover === 'field';
      ctx.save();
      ctx.translate(600, focus ? 138 : 143);
      ctx.shadowColor = '#38133a9a';
      ctx.shadowBlur = 12;
      plate(ctx, 0, 0, 86, 86, '#7c2338', '#ffe27f', 42);
      const assets = UIAssetManager.getInstance();
      assets.drawIcon(ctx, 'icon_sword', -33, -35, 66, 66);
      const bg = ctx.createLinearGradient(0, 28, 0, 86);
      bg.addColorStop(0, focus ? '#ff8955' : '#e45535');
      bg.addColorStop(1, '#912040');
      plate(ctx, 0, 57, 244, 53, bg, '#ffdf82', 24);
      ctx.shadowBlur = 0;
      label(ctx, 'Chiến trường  ›', 0, 57, 24);
      ctx.restore();
      plate(ctx, 600, 656, 544, 42, '#151933df', '#edcf8b');
      label(ctx, 'Chọn khu để vào   •   Chạm đường đi hoặc dùng WASD', 600, 656, 18);
    } else {
      if (zone === 'mall') drawPortals(ctx, this.store.getSettings().reducedMotion, this.portal, this.travelTime / 0.35);
      this.drawNpc(ctx, zone);
      TOWN_PHRASES.forEach((text, i) => {
        button(ctx, quickX[i], 655, quickW[i], text, this.hover === i);
      });
      if (zone === 'casino') {
        button(ctx, 1075, 655, 208, 'Vào bàn bài  ›', this.hover === 'card_game', true);
      } else {
        plate(ctx, 1075, 655, 204, 46, '#171932c9', '#e4c390');
        label(ctx, zone === 'mall' ? 'Bước vào vòng sáng' : 'Chạm để đi  /  WASD', 1075, 655, 17, '#fff6da', 186);
      }
    }
    if (this.destination) {
      ctx.beginPath();
      ctx.ellipse(this.destination.x, this.destination.y, 16, 7, 0, 0, Math.PI * 2);
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#fff5aa';
      ctx.stroke();
    }
    const actors: { walker: Walker; peer?: TownPlayer }[] = [{ walker: this.hero }];
    for (const [id, walker] of this.peers) {
      const peer = this.client.townPlayers.get(id);
      if (peer) actors.push({ walker, peer });
    }
    actors.sort((a, b) => a.walker.y - b.walker.y);
    const bubbles: SpeechBox[] = [];
    for (const { walker, peer } of actors) this.drawActor(ctx, walker, bubbles, peer);
    for (const { x, y, w, text } of bubbles) {
      plate(ctx, x, y, w, 39, '#fff6dc', '#755438');
      label(ctx, text, x, y, 18, '#411d37', w - 22);
    }

    button(ctx, 90, 41, 144, zone ? '‹   Map' : '‹   Sảnh', this.hover === 'back');
    button(ctx, 1089, 41, 184, 'Trang bị  [B]', this.hover === 'inventory', true);
    const count = this.client.townPlayers.size;
    plate(ctx, 600, 35, 338, zone ? 90 : 68, '#121a3df0', '#ffdb83', 28);
    label(ctx, zone ? places[zone].title : 'Bản đồ thị trấn', 600, zone ? 29 : 37, 29, '#ffe191');
    if (zone) {
      const status = count ? count + ' người trong khu'
        : this.client.status === 'disconnected' ? 'Đang thử kết nối lại…' : 'Đang kết nối…';
      label(ctx, status, 600, 60, 17, count ? '#82f7cb' : '#ffcf99');
      if (this.inDialog) this.drawQuest(ctx, zone);
      if (this.portal) {
        const t = Math.min(1, this.travelTime / 0.35);
        ctx.globalAlpha = this.store.getSettings().reducedMotion ? 0.28 : t * t;
        ctx.fillStyle = this.portal.dark;
        ctx.fillRect(0, 0, 1200, 700);
      }
    }
    ctx.restore();
  }

  private drawNpc(ctx: Context, zone: TownZone): void {
    const spec = TOWN_QUESTS[zone];
    const quest = this.client.townQuest;
    const ready = quest && quest.steps.length >= spec.target;
    const bob = this.store.getSettings().reducedMotion ? 0 : Math.sin(Date.now() / 320) * 3;
    const title = quest?.claimed ? '✓  ' + spec.name : ready ? '★  Nhận thưởng' : quest?.accepted
      ? spec.name + '   ' + quest.steps.length + '/' + spec.target : '!   ' + spec.name;
    ctx.save();
    if (zone === 'mall') ctx.translate(0, 183);
    ctx.fillStyle = '#21103370';
    ctx.beginPath();
    ctx.ellipse(182, 402, 48, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    this.portrait(ctx, zone, 182, 402, 127);
    plate(ctx, 182, 248 + bob, 176, 38, this.hover === 'npc' ? '#ab531a' : '#602d27', '#ffd579');
    label(ctx, title, 182, 248 + bob, 20, '#ffe58c', 156);
    if (!quest?.claimed) {
      const hint = !quest?.accepted ? 'Nhận nhiệm vụ' : ready ? 'Đã hoàn thành' : spec.hint;
      plate(ctx, 182, 426, 216, 31, '#12203eee', '#ffe097');
      label(ctx, hint, 182, 426, 16, '#fff4ca', 196);
    }
    ctx.restore();
    if (zone !== 'park' || !quest?.accepted || ready) return;
    FLOWERS.forEach(({ x, y }, i) => {
      if (quest.steps.includes(i)) return;
      ctx.save();
      ctx.translate(x, y);
      ctx.beginPath();
      ctx.ellipse(0, 0, 28, 10, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#ffce4166';
      ctx.fill();
      ctx.strokeStyle = '#fff7a5';
      ctx.stroke();
      ctx.translate(0, -16 + bob);
      for (let j = 0; j < 6; j++) {
        ctx.rotate(Math.PI / 3);
        ctx.beginPath();
        ctx.ellipse(0, -11, 7, 11, 0, 0, Math.PI * 2);
        ctx.fillStyle = '#ff7393';
        ctx.strokeStyle = '#fff6e7';
        ctx.fill();
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(0, 0, 8, 0, Math.PI * 2);
      ctx.fillStyle = '#ffd351';
      ctx.fill();
      ctx.restore();
    });
  }

  private portrait(ctx: Context, zone: TownZone, x: number, y: number, h: number) {
    const art = getArt(`town/npc_${zone}`);
    if (!art) return;
    const w = h * art.naturalWidth / art.naturalHeight;
    ctx.drawImage(art, x - w / 2, y - h, w, h);
  }

  private drawQuest(ctx: Context, zone: TownZone) {
    const spec = TOWN_QUESTS[zone];
    const quest = this.client.townQuest;
    const done = quest?.claimed;
    const ready = quest && quest.steps.length >= spec.target;
    const title = done ? 'Đã nhận thưởng' : ready ? 'Hoàn thành!' : spec.title;
    const lines = done ? ['Cảm ơn bạn đã giúp mình!', 'Hẹn gặp lại bạn ngày mai nhé.']
      : ready ? ['Cảm ơn bạn! Đây là quà của bạn.', 'Bấm nhận thưởng để lấy vàng.'] : spec.lines;
    ctx.fillStyle = '#080b22a6';
    ctx.fillRect(0, 0, 1200, 700);
    plate(ctx, 600, 350, 716, 362, '#151836', '#ffca6c', 30);
    plate(ctx, 600, 350, 702, 348, '#262450', '#77527a', 26);
    plate(ctx, 375, 333, 192, 234, '#3b3569', '#ffc873', 24);
    this.portrait(ctx, zone, 375, 411, 176);
    label(ctx, spec.name, 375, 429, 22, '#ffe087');
    label(ctx, 'NHIỆM VỤ HẰNG NGÀY', 696, 218, 17, '#87f1e4');
    label(ctx, title, 696, 258, 27, '#ffdc8a');
    lines.forEach((line, i) => label(ctx, line, 696, 308 + i * 30, 18, '#fffcf2', 410));
    const progress = (quest?.steps.length ?? 0) + ' / ' + spec.target;
    label(ctx, progress + '     •     ' + (done ? 'Đã nhận ' : 'Thưởng ') + spec.gold + ' vàng', 696, 391, 21, '#ffdb74');
    const action = !quest ? 'Chờ kết nối…' : done ? 'Đóng' : !quest.accepted ? 'Nhận nhiệm vụ' : ready ? 'Nhận thưởng' : 'Tiếp tục';
    button(ctx, 696, 462, 236, action, this.hover === 'quest', true);
    button(ctx, 918, 208, 44, '×', this.hover === 'dismiss');
    if (this.client.townQuestError) label(ctx, this.client.townQuestError, 600, 506, 16, '#ffaaaa');
  }

  private drawSign(ctx: Context, key: Place): void {
    const { x, y, title, color, shade } = places[key];
    const active = key === this.hover;
    ctx.save();
    ctx.translate(x, y - (active ? 5 : 0));
    if (active) ctx.scale(1.06, 1.06);
    ctx.shadowColor = '#240f2ea6';
    ctx.shadowBlur = 8;
    ctx.shadowOffsetY = 5;
    plate(ctx, 0, 0, 252, 62, '#421e2f', '#5e3020', 26);
    ctx.shadowColor = 'transparent';
    const ink = ctx.createLinearGradient(0, -28, 0, 26);
    ink.addColorStop(0, color);
    ink.addColorStop(1, shade);
    plate(ctx, 0, -2, 246, 56, ink, active ? '#fff' : '#ffde82', 23);
    // Gold map pin and inset jewel.
    ctx.fillStyle = '#ffe898';
    ctx.beginPath();
    ctx.arc(-95, -6, 12, Math.PI * 0.8, Math.PI * 2.2);
    ctx.lineTo(-95, 13);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = shade;
    ctx.beginPath();
    ctx.arc(-95, -6, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowColor = shade;
    ctx.shadowOffsetY = 2;
    label(ctx, title, 2, -2, 24, '#fffef4', 162);
    label(ctx, '›', 97, -3, 34, '#ffe89f');
    ctx.restore();
  }

  private drawActor(ctx: Context, walker: Walker, bubbles: SpeechBox[], peer?: TownPlayer): void {
    const { x, y, facing, moving } = walker;
    const scale = this.zone ? 1.65 + (y - 370) / 600 : 1.42;
    const outfit = peer
      ? { ...peer, hasHat: !!peer.hatStyle, hasCloth: !!peer.clothStyle, hasWing: !!peer.wingStyle }
      : previewOutfit(this.store.profile.equipped);
    const now = Date.now();
    const id = peer?.id ?? this.client.playerId ?? '';
    const bubble = this.client.townSpeech.get(id);
    const jumpedAt = peer ? this.client.townJumps.get(id) : this.jumpedAt;
    const reducedMotion = this.store.getSettings().reducedMotion;
    const pose = heroPose(now / 1000, moving, {
      distance: walker.distance,
      offset: id ? id.charCodeAt(id.length - 1) * 0.31 : 0,
      jump: jumpedAt ? (now - jumpedAt) / 1000 : undefined,
      greeting: bubble ? (now - bubble.until + 4500) / 1000 : undefined,
      portal: !peer && this.portal ? this.travelTime / 0.35 : 0
    }, reducedMotion);
    const lift = pose.lift * scale;
    const shadow = scale * (1 - 0.35 * pose.height);
    ctx.beginPath();
    ctx.ellipse(x, y, 23 * shadow, 5 * shadow, 0, 0, Math.PI * 2);
    ctx.fillStyle = pose.height > 0.4 ? '#140c3350' : '#140c3380';
    ctx.fill();
    if (!peer) {
      ctx.strokeStyle = '#fff391';
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }
    if (moving && !reducedMotion && pose.height === 0) {
      for (let i = 0; i < 3; i++) {
        const f = (walker.distance / 56 + i / 3) % 1;
        ctx.fillStyle = `rgba(255,240,198,${(1 - f) * 0.65})`;
        ctx.beginPath();
        ctx.arc(x - facing * (10 + f * 40), y - f * (10 + i * 4), 2 + f * 4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    drawChibiGunner(ctx, {
      ...outfit, x, y: y - 22 * scale - lift, scale, facing, isMoving: moving, pose, reducedMotion
    });
    const name = peer?.name ?? this.store.profile.name;
    const tagY = y - lift - scale * 70 - 10;
    const tagX = clamp(x, 92, 1108);
    ctx.font = '800 17px ' + GUNNY_FONT;
    const w = clamp(ctx.measureText(name).width + 30, 72, 174);
    const color = peer ? '#99f6ff' : '#ffe18a';
    plate(ctx, tagX, tagY, w, 29, '#121833df', color);
    label(ctx, name, tagX, tagY, 17, color, w - 16);
    if (bubble && bubble.until > Date.now()) {
      const text = Array.from(bubble.text);
      const preview = text.length <= 28 ? bubble.text : text.slice(0, 27).join('') + '…';
      const w = clamp(ctx.measureText(preview).width + 36, 112, 278);
      const center = clamp(tagX, w / 2 + 6, 1194 - w / 2);
      let top = tagY - 42;
      while (top > 100 && bubbles.some(b => Math.abs(b.y - top) < 44 && Math.abs(b.x - center) < (w + b.w) / 2 + 6)) {
        top -= 45;
      }
      if (top > 100) bubbles.push({ x: center, y: top, w, text: preview });
    }
  }
}
