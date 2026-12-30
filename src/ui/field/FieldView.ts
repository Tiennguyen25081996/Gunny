/// <reference types="vite/client" />
import './field.css';
import { FIELD, MONSTERS, requiredXp, stats, type FieldProgress, type Skill } from '../../../shared/fieldRules.mjs';
import type { ClientToServerMessage, FieldEffect, FieldPoint, FieldState, Fighter } from '../../network/roomProtocol';
import { World } from './World';
import { actions, cooldown, hud, inventory } from './Hud';

export type FieldInput = Extract<ClientToServerMessage, {type: `field_${string}`}>;
export interface FieldConnection {
  playerId: string | null;
  townPlayers: Map<string, {name:string}>;
  townSpeech: Map<string, {text:string;until:number}>;
  fieldState?: FieldState;
  fieldProgress?: FieldProgress;
  fieldNotice?: {text:string;until:number};
  fieldEffects: FieldEffect[];
  send(msg: FieldInput): void;
}
const gap = (a: FieldPoint,b: FieldPoint) => Math.hypot(a.x-b.x,a.y-b.y);

export class FieldView {
  private root = document.createElement('div');
  private world: World;
  private bag = false;
  private lastProgress?: FieldProgress;
  private lastState?: FieldState;
  private held = false;
  private mouse?: FieldPoint;
  private walk?: FieldPoint;
  private moveAt = 0;
  private attackAt = 0;
  private controller = new AbortController();

  constructor(host: HTMLElement, private client: FieldConnection, private gold: ()=>number, exit?: ()=>void) {
    this.root.className = 'wf-scene';
    this.root.innerHTML = hud(!!exit);
    host.append(this.root);
    try {
      this.world = new World(this.root,this.el('.wf-labels'),matchMedia('(prefers-reduced-motion: reduce)').matches);
    } catch (error) {
      this.root.remove();
      throw error;
    }
    const canvas = this.el('canvas');
    canvas.oncontextmenu = e => e.preventDefault();
    canvas.onpointermove = e => {
      if (e.pointerType !== 'touch') this.mouse = { x:e.clientX, y:e.clientY };
    };
    canvas.onpointerdown = e => {
      if (this.bag || !e.isPrimary) return;
      const pt = this.world.ground(e.clientX,e.clientY);
      if (!pt) return;
      const drops = this.client.fieldState?.drops ?? [];
      const item = drops.find(d=>d.type !== 'gold' && gap(pt,d)<42);
      if (item && e.button === 0) return this.pickup(item.id);
      if (e.pointerType === 'touch' || e.button === 2) {
        this.mouse = undefined;
        this.client.send({type:'field_move',x:pt.x,y:pt.y});
      } else if (e.button === 0) {
        this.mouse = {x:e.clientX,y:e.clientY};
        this.held = true;
        this.cast('slash');
      }
    };
    const clear = () => { this.held = false; };
    for (const event of ['blur','pointerup','pointercancel']) {
      window.addEventListener(event,clear,{signal:this.controller.signal});
    }
    this.root.onclick = e => {
      const target = e.target as HTMLElement;
      const btn = target.closest('button');
      if (!btn) {
        if (target.classList.contains('wf-shade')) this.toggle();
        return;
      }
      btn.blur();
      const d = btn.dataset;
      if ('exit' in d) exit?.();
      else if ('bag' in d) this.toggle();
      else if (d.action === 'sell' || d.action === 'equip') {
        this.client.send({type:'field_item',action:d.action,id:d.id!});
      } else if (d.skill) this.cast(d.skill as Skill);
      else if ('pick' in d || d.loot) this.pickup(d.loot ? Number(d.loot) : undefined);
    };
  }

  private el(selector:string) { return this.root.querySelector<HTMLElement>(selector)!; }
  get inBag() { return this.bag; }

  private toggle() {
    this.held = false;
    this.bag = !this.bag;
    this.el('.wf-shade').hidden = !this.bag;
    if (this.bag) {
      this.client.send({type:'field_stop'});
      if (this.client.fieldProgress) inventory(this.root,this.client.fieldProgress);
    }
  }

  private notify(text:string) {
    this.client.fieldNotice = {text,until:Date.now()+1900};
  }

  private pickup(id?: number) {
    const state = this.client.fieldState;
    const me = state?.players.find(p=>p.id===this.client.playerId);
    if (!me) return;
    const drop = state!.drops.find(d=>id === undefined ? d.type !== 'gold' && gap(me,d)<750 : id === d.id);
    if (!drop) return this.notify('Không có đồ để nhặt ở gần');
    if (drop.type === 'gold') this.client.send({type:'field_move',x:drop.x,y:drop.y});
    else this.client.send({type:'field_pick',id});
  }

  key(code:string) {
    if (code === 'KeyI' || code === 'Tab' || (code === 'Escape' && this.bag)) return this.toggle();
    if (this.bag) return;
    if (code === 'KeyE') return this.pickup();
    const action = actions.find(a=>a[2] === (code==='ShiftRight'?'ShiftLeft':code));
    if (action) this.cast(action[0]);
  }

  private cast(skill:Skill) {
    const state = this.client.fieldState;
    const me = state?.players.find(p=>p.id===this.client.playerId);
    if (!state || !me?.hp || state.cd[skill]>0 || this.bag) return;
    if (skill === 'slash') {
      if (performance.now()<this.attackAt) return;
      this.attackAt = performance.now()+440;
    }
    if (skill === 'heal') {
      if (me.hp===me.maxHp) return this.notify('Sinh lực đã đầy');
      if (!this.client.fieldProgress?.potions) return this.notify('Đã hết bình máu');
    }
    let aim = this.mouse && this.world.ground(this.mouse.x,this.mouse.y);
    if (skill === 'dash' && this.walk) aim = this.walk;
    if (!aim && skill !== 'dash') {
      aim = [...state.mobs].sort((a,b)=>gap(a,me)-gap(b,me))[0];
    }
    aim ??= { x:me.x+Math.sin(me.yaw)*100, y:me.y+Math.cos(me.yaw)*100 };
    this.client.send({ type:'field_skill', skill, x:aim.x, y:aim.y });
  }

  private control(me:Fighter, keys:ReadonlySet<string>) {
    const down = (a:string,b:string) => Number(keys.has(a) || keys.has(b));
    const dx = down('KeyD','ArrowRight')-down('KeyA','ArrowLeft');
    const dy = down('KeyS','ArrowDown')-down('KeyW','ArrowUp');
    const typing = document.activeElement?.tagName === 'INPUT';
    if ((dx || dy) && !this.bag && !typing && me.hp) {
      const now = performance.now();
      if (!this.walk || now>=this.moveAt) {
        this.walk = {x:me.x+dx*96,y:me.y+dy*96};
        this.client.send({type:'field_move',...this.walk});
        this.moveAt = now+105;
      }
    } else if (this.walk) {
      this.walk = undefined;
      this.client.send({type:'field_stop'});
    }
    if (!typing && (this.held || keys.has('Space'))) this.cast('slash');
  }

  private refresh(me:Fighter, state:FieldState, p:FieldProgress) {
    const attr = stats(p);
    this.el('.wf-level strong').textContent = String(p.level);
    const need = requiredXp(p.level);
    const cap = p.level >= FIELD.cap;
    this.el('.wf-bars div:first-child i').style.width = 100*me.hp/me.maxHp+'%';
    this.el('.wf-bars div:first-child b').textContent = 'HP   '+me.hp+' / '+me.maxHp;
    this.el('.wf-bars div:last-child i').style.width = (cap ? 100 : 100*p.xp/need)+'%';
    this.el('.wf-bars div:last-child b').textContent = cap ? 'EXP   Tối đa' : 'EXP   '+p.xp+' / '+need;
    this.el('.wf-stats').textContent = 'ATK '+attr.atk+'    DEF '+attr.def+'    Crit '+attr.crit+'%';
    this.el('.wf-money').textContent = this.gold().toLocaleString('vi-VN');
    const boss = state.mobs.find(m=>m.kind===2);
    this.el('.wf-hunt small').textContent = boss ? MONSTERS[2].name : 'TRIỆU HỒI BOSS';
    this.el('.wf-hunt b').textContent = boss ? boss.hp+' / '+MONSTERS[2].hp+' HP' : state.hunt+' / '+FIELD.bossAt+' quái';
    this.el('.wf-hunt i').style.width = 100*(boss ? boss.hp/MONSTERS[2].hp : state.hunt/FIELD.bossAt)+'%';
    this.el('[data-skill=heal] span').textContent = 'Bình ×'+p.potions;
    for (const [skill] of actions) {
      cooldown(this.el('[data-skill='+skill+']') as HTMLButtonElement,skill,state.cd[skill]);
    }
    if (this.bag && this.lastProgress !== p) inventory(this.root,p);
    this.lastState = state;
    this.lastProgress = p;
  }

  tick(dt:number,keys:ReadonlySet<string>) {
    const c = this.client;
    const state = c.fieldState;
    const p = c.fieldProgress;
    const me = state?.players.find(v=>v.id===c.playerId);
    const wait = this.el('.wf-wait');
    if (!state || !me || !p) {
      wait.hidden = false;
      wait.textContent = 'Đang kết nối chiến trường…';
      return;
    }
    wait.hidden = !!me.hp;
    if (!me.hp) wait.textContent = 'Hồi sinh sau '+me.revive+' giây';
    this.control(me,keys);
    const notice = c.fieldNotice;
    const toast = this.el('.wf-toast');
    const text = notice && notice.until>Date.now() ? notice.text : '';
    if (toast.textContent !== text) toast.textContent = text;
    if (this.lastState !== state || this.lastProgress !== p) this.refresh(me,state,p);
    this.world.render(dt,state,me.id,c.townPlayers,c.townSpeech,c.fieldEffects.splice(0));
  }

  dispose() {
    this.controller.abort();
    this.world.dispose();
    this.root.remove();
  }
}
