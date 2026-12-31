/// <reference types="vite/client" />
import './field.css';
import { FIELD, MONSTERS, requiredXp, stats, type FieldProgress, type Gear, type Skill } from '../../../shared/fieldRules.mjs';
import type { ClientToServerMessage, FieldEffect, FieldPoint, FieldState, Fighter } from '../../network/roomProtocol';
import { World } from './World';
import { appearance } from './Armory';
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
      const p = this.client.fieldProgress;
      if ('exit' in d) exit?.();
      else if ('bag' in d) this.toggle();
      else if ('radar' in d) this.world.map.toggle();
      else if (p && 'collection' in d) {
        this.sample = this.sample===undefined ? 0 : undefined;
        this.showInventory(p);
      } else if (p && this.sample!==undefined && d.set!==undefined) {
        this.sample = Number(d.set);
        this.showInventory(p);
      } else if (p && (d.character==='male' || d.character==='female')) {
        this.character = d.character;
        this.showInventory(p);
      } else if ('apply' in d && p && this.sample===undefined) {
        this.submit({type:'field_character', character:this.character ?? p.character ?? 'male',
          weaponId:this.trial.weapon, armorId:this.trial.armor});
      } else if ('zoom' in d) {
        const close=this.world.zoomPortrait();
        btn.setAttribute('aria-pressed',String(close));
        btn.textContent=close?'Toàn thân':'Cận cảnh';
      } else if (d.action === 'try' && p) {
        const item = p.bag.find(g=>g.id===d.id);
        if (!item) return;
        if (this.trial[item.type]===item.id) delete this.trial[item.type];
        else this.trial[item.type]=item.id;
        this.showInventory(p);
      } else if ((d.action === 'sell' || d.action === 'equip') && d.id) {
        this.submit({type:'field_item',action:d.action,id:d.id});
      } else if (d.skill) this.cast(d.skill as Skill);
      else if ('pick' in d || d.loot) this.pickup(d.loot ? Number(d.loot) : undefined);
    };
  }

  private el(selector:string) { return this.root.querySelector<HTMLElement>(selector)!; }
  get inBag() { return this.bag; }

  private sample?: number;
  private trial: Partial<Record<Gear['type'],string>> = {};
  private character?: 'female'|'male';
  private pending?: { progress: FieldProgress; notice: FieldConnection['fieldNotice']; until:number };

  private submit(message:Extract<FieldInput,{type:'field_character'|'field_item'}>) {
    const progress = this.client.fieldProgress;
    if (this.pending || !progress) return;
    this.pending = {progress, notice:this.client.fieldNotice, until:Date.now()+5000};
    this.setBusy(true);
    this.client.send(message);
  }

  private setBusy(busy:boolean) {
    for (const btn of this.root.querySelectorAll<HTMLButtonElement>('[data-action], [data-character], [data-apply], [data-collection]')) {
      const changed = this.character || this.trial.weapon || this.trial.armor;
      btn.disabled = busy || ('apply' in btn.dataset && (this.sample!==undefined || !changed));
    }
  }

  private showInventory(p:FieldProgress) {
    const trials = p.bag.filter(item=>this.trial[item.type]===item.id);
    this.trial = {};
    for (const item of trials) this.trial[item.type]=item.id;
    const selected=appearance(p,trials);
    if (this.character===selected.character) this.character=undefined;
    if (this.character) selected.character=this.character;
    inventory(this.root,p,trials);
    for (const btn of this.root.querySelectorAll<HTMLButtonElement>('[data-character]')) {
      btn.setAttribute('aria-pressed',String(btn.dataset.character===selected.character));
    }
    this.setBusy(!!this.pending);
    const gallery = this.sample!==undefined;
    const collection = this.el('[data-collection]');
    collection.textContent=gallery ? 'Về túi' : 'Thử bộ mới';
    collection.setAttribute('aria-pressed',String(gallery));
    this.el('.wf-list').hidden=gallery;
    this.el('.wf-collection').hidden=!gallery;
    this.el('[data-apply]').hidden=gallery;
    if (this.sample!==undefined) {
      selected.weaponTier=selected.armorTier=this.sample;
      selected.weaponStyle=selected.armorStyle='warden';
      for (const btn of this.root.querySelectorAll<HTMLButtonElement>('[data-set]')) {
        btn.setAttribute('aria-pressed',String(Number(btn.dataset.set)===this.sample));
      }
      const caption=this.el('.wf-model b');
      caption.textContent='Xem mẫu';
      caption.style.color='';
    } else if (this.character && !trials.length) this.el('.wf-model b').textContent='Xem thử';
    this.world.preview(this.el('.wf-model canvas') as HTMLCanvasElement,selected);
  }

  private toggle() {
    this.held = false;
    this.bag = !this.bag;
    this.el('.wf-shade').hidden = !this.bag;
    if (this.bag) {
      this.client.send({type:'field_stop'});
      if (this.client.fieldProgress) this.showInventory(this.client.fieldProgress);
    } else {
      this.trial = {};
      this.sample = undefined;
      this.character = undefined;
      this.world.preview(this.el('.wf-model canvas') as HTMLCanvasElement);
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
    if (code==='KeyM') return this.world.map.toggle();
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
    this.el('.wf-level').style.setProperty('--life',100*me.hp/me.maxHp+'%');
    this.root.classList.toggle('wf-danger',!!me.hp && me.hp/me.maxHp<=0.25);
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
    if (this.bag && this.lastProgress !== p) {
      // An immediate equip supersedes any other preview in that slot only.
      for (const slot of ['weapon','armor'] as const) {
        if (this.lastProgress && this.lastProgress[slot]?.id !== p[slot]?.id) delete this.trial[slot];
      }
      this.showInventory(p);
    }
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
    const now=Date.now();
    if (this.pending && (p!==this.pending.progress || notice!==this.pending.notice || now>=this.pending.until)) {
      if (p===this.pending.progress && notice===this.pending.notice) this.notify('Chưa nhận được phản hồi. Hãy thử lại.');
      this.pending=undefined;
      if (this.bag) this.setBusy(false);
    }
    if (this.lastState !== state || this.lastProgress !== p) this.refresh(me,state,p);
    const toast=this.el('.wf-toast');
    const text=notice && notice.until>now ? notice.text : '';
    if (toast.textContent !== text) toast.textContent=text;
    if (this.bag) {
      const footer=this.el('.wf-bag footer');
      const hint=this.character || this.trial.weapon || this.trial.armor
        ? 'Lưu để áp dụng các lựa chọn đang thử' : 'Thử để xem trước · Mặc để dùng ngay';
      const feedback=this.sample!==undefined ? 'Xem mẫu · Hạ quái để nhặt từng món'
        : this.pending ? 'Đang lưu…' : text || hint;
      if (footer.textContent!==feedback) footer.textContent=feedback;
    }
    this.world.render(dt,state,me.id,c.townPlayers,c.townSpeech,c.fieldEffects.splice(0));
  }

  dispose() {
    this.controller.abort();
    this.world.dispose();
    this.root.remove();
  }
}
