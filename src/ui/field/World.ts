import * as T from 'three';
import { FIELD, MONSTERS, RARITIES } from '../../../shared/fieldRules.mjs';
import type { FieldEffect, FieldPoint, FieldState, Loot } from '../../network/roomProtocol';
import { Kit, group, unit } from './Kit';
import { Valley } from './Valley';
import { Actor } from './Actor';
import type { Outfit } from '../../network/roomProtocol';
import { sameOutfit, STARTER, swordModel, swordColor, armorStyle } from './Armory';
import { loadEquipment } from './CharacterLoader';
import { FieldMap } from './FieldMap';
import { DressingRoom } from './DressingRoom';

type V = T.Vector3;
type Popup = { el: HTMLElement; origin: V; born: number };
type Particle = { mesh: T.Object3D; speed: V; born: number; duration: number };
type Trail = { mesh: T.Object3D; born: number; duration: number; animate: (t: number) => void };
const loc = (p: FieldPoint, h = 0) => new T.Vector3(p.x / unit, h, p.y / unit);

export class World {
  private readonly kit = new Kit();
  private dressing?: DressingRoom;
  private trial?: Outfit;

  zoomPortrait() { return this.dressing?.zoom() ?? false; }

  preview(canvas: HTMLCanvasElement, outfit?: Outfit) {
    this.trial=outfit;
    if (outfit) this.dressing ??= new DressingRoom(canvas,this.kit);
  }
  private readonly scene = new T.Scene();
  private readonly camera = new T.PerspectiveCamera(42, 12 / 7, 0.1, 165);
  private readonly renderer: T.WebGLRenderer;
  readonly map:FieldMap;
  private readonly valley: Valley;
  private readonly actors = new Map<string | number, Actor>();
  private readonly labels = new Map<string | number, HTMLDivElement>();
  private readonly drops = new Map<number, { root: T.Group; item: T.Group; born: number; label: HTMLButtonElement }>();
  private particles: Particle[] = [];
  private trails: Trail[] = [];
  private popups: Popup[] = [];
  private readonly target = new T.Vector3();
  private readonly ray = new T.Raycaster();
  private readonly plane = new T.Plane(new T.Vector3(0,1,0),0);
  private readonly screen = new T.Vector3();
  private readonly cursor: T.Mesh;
  private readonly observer: ResizeObserver;
  private width = 1;
  private height = 1;
  private centered = false;
  private time = 0;
  private freeze = 0;
  private shake = 0;

  constructor(private readonly host: HTMLElement, private readonly overlay: HTMLElement, private readonly reduced: boolean) {
    const renderer = this.renderer = new T.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1,1.5));
    renderer.shadowMap.enabled = true;
    // Three r187 removed PCFSoftShadowMap. PCF now filters a disk using the light's shadow radius.
    renderer.shadowMap.type = T.PCFShadowMap;
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.07;
    renderer.outputColorSpace = T.SRGBColorSpace;
    host.prepend(renderer.domElement);
    this.valley = new Valley(this.scene,this.kit);
    this.scene.environment=this.kit.environment(renderer);
    this.scene.environmentIntensity=0.33;
    this.map=new FieldMap(host.querySelector<HTMLButtonElement>('[data-radar]')!,this.valley.chart);
    this.cursor = this.kit.mesh(this.scene,'ring',this.kit.light('#fff4cd'),0,0.03,0,0.64,1,0.64);
    this.cursor.visible = false;
    const fit = () => {
      const w = Math.max(1,host.clientWidth), h = Math.max(1,host.clientHeight);
      this.width = w;
      this.height = h;
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      renderer.setSize(w,h,false);
    };
    this.observer = new ResizeObserver(fit);
    this.observer.observe(host);
    fit();
  }

  ground(clientX: number, clientY: number): FieldPoint | undefined {
    if (!this.centered) return;
    const r = this.host.getBoundingClientRect();
    this.ray.setFromCamera(new T.Vector2((clientX-r.x)/r.width*2-1, 1-(clientY-r.y)/r.height*2),this.camera);
    const spot = this.ray.ray.intersectPlane(this.plane,new T.Vector3());
    if (!spot) return;
    this.cursor.position.set(spot.x,0.045,spot.z);
    this.cursor.visible = true;
    return { x: spot.x*unit, y: spot.z*unit };
  }

  private project(el: HTMLElement, pos: V, h: number) {
    const p = this.screen.copy(pos);
    p.y += h;
    p.project(this.camera);
    el.hidden = p.z > 1 || Math.abs(p.x) > 1.07 || Math.abs(p.y) > 1.08;
    if (el.hidden) return;
    const x = (p.x+1) * 0.5 * this.width;
    const y = (1-p.y) * 0.5 * this.height;
    el.style.transform = 'translate3d(' + Math.round(x) + 'px,' + Math.round(y) + 'px,0) translate(-50%,-100%)';
  }

  private particle(pos: V, color: string, rise = false) {
    if (this.reduced || this.particles.length > 140) return;
    const s = 0.065 + Math.random()*0.125;
    const mesh = this.kit.mesh(this.scene,'gem',color,pos.x,pos.y,pos.z,s,s*1.2,s,'glow');
    const speed = new T.Vector3((Math.random()-0.5)*6, 2 + Math.random()*4,(Math.random()-0.5)*6);
    if (rise) speed.multiplyScalar(0.32).setY(3);
    this.particles.push({ mesh, speed, born: this.time, duration: 0.4 + Math.random()*0.38 });
  }

  private loot(d: Loot) {
    const k = this.kit;
    const root = group(this.scene), item = group(root);
    const color = RARITIES[d.rarity].color;
    if (d.type === 'gold') {
      for (let i=0; i<4; i++) k.mesh(item,'post','#ffc440',Math.sin(i)*0.12,i*0.067,0,0.37,0.068,0.35,'metal');
    } else if (d.type === 'potion') {
      k.mesh(item,'ball','#e92340',0,0,0,0.45,0.5,0.45,'jelly');
      k.mesh(item,'post','#ffc866',0,0.26,0,0.22,0.19,0.2,'metal');
    } else if (d.type === 'weapon') {
      const model = group(item,0,-0.38,0);
      model.scale.setScalar(0.58);
      swordModel(model,k,d.rarity);
      loadEquipment(model,'weapon',d.rarity,d.style);
      item.rotation.z = -0.7;
    } else {
      const {steel,edge,jewel} = armorStyle(d.rarity,d.style);
      k.mesh(item,'taper',steel,0,0,0,0.7,0.72,0.56,'metal').rotation.z=Math.PI;
      for (const s of [-1,1]) k.mesh(item,'rock',edge,s*0.36,0.26,0,0.44,0.34,0.45,'metal');
      k.mesh(item,'gem',jewel,0,0,0.27,0.19,0.31,0.08,'glow');
    }
    k.mesh(root,'ring',k.light(color),0,0.056,0,1.13,1,1.13);
    const beam = d.rarity===3 ? 4.7 : 2 + d.rarity*0.58;
    k.mesh(root,'taper',k.light(color,0.15),0,beam/2,0,0.34,beam,0.34);
    k.mesh(root,'post',k.light(color,0.59),0,beam/2,0,0.047,beam,0.047);
    const label = document.createElement('button');
    label.className = 'wf-loot';
    label.style.color = color;
    label.textContent = d.name;
    label.dataset.loot = String(d.id);
    if (d.type === 'gold') label.style.pointerEvents = 'none';
    label.title = d.type === 'gold' ? 'Tự nhặt khi đến gần' : RARITIES[d.rarity].name + ' • E để nhặt';
    this.overlay.append(label);
    const rec = {root,item,born:this.time - d.age,label};
    this.drops.set(d.id,rec);
    return rec;
  }

  private animateLoot(d: Loot, delta: number) {
    const {root,item,born,label} = this.drops.get(d.id) ?? this.loot(d);
    const age = this.time - born;
    const t = this.reduced ? 1 : Math.min(1,age/0.55);
    const bounce = 4*t*(1-t)*1.54 + Math.max(0,1-Math.abs(age-0.69)*7)*0.24;
    const target = loc(d);
    if (t < 1) root.position.set(d.fromX/unit,0,d.fromY/unit).lerp(target,t);
    else if (root.position.lengthSq() === 0) root.position.copy(target);
    else root.position.lerp(target,1-Math.exp(-22*delta));
    item.position.y = 0.55 + (this.reduced ? 0 : bounce+Math.sin(age*3)*0.085);
    if (!this.reduced) item.rotation.y = age*1.9;
    if (d.rarity === 3 && Math.random() < delta*16) this.particle(root.position,'#ff922c',true);
    this.project(label,root.position, item.position.y + 0.8);
  }

  private effect(fx: FieldEffect) {
    const caster = this.actors.get(fx.id);
    const victim = fx.target !== undefined ? this.actors.get(fx.target) : undefined;
    const at = loc(fx,0.85);
    const start = new T.Vector3(fx.fromX/unit,0.96,fx.fromY/unit);
    const angle = Math.atan2(at.x - start.x, at.z - start.z);
    const kind = fx.kind;
    if (kind === 'damage' || kind === 'hit' || kind === 'heal' || kind === 'level' || (kind === 'loot' && fx.value)) {
      const el = document.createElement('span');
      el.className = 'wf-number' + (fx.crit ? ' crit' : '');
      el.textContent = (kind === 'level' ? 'Lv.' : kind === 'heal' || kind === 'loot' ? '+' : '−') + fx.value + (fx.crit ? '!' : '');
      el.style.color = kind === 'hit' ? '#ff6252' : kind === 'heal' ? '#80ffb6' : fx.crit || kind === 'loot' ? '#ffce48' : '#fff7dc';
      this.overlay.append(el);
      this.popups.push({ el, origin: at, born: this.time });
    }
    if (kind === 'damage' || kind === 'hit') {
      if (victim) {
        victim.hurtUntil = this.time + 0.125;
        if (kind==='hit') victim.perform(kind,this.time);
      }
      if (!this.reduced && kind === 'damage') this.freeze = 0.044;
      if (!this.reduced && (fx.crit || (kind === 'hit' && fx.boss))) this.shake = 0.18;
    }
    if (kind === 'death' || kind === 'damage' || kind === 'level') {
      for (let i=0; i<(kind==='death'?25:7); i++) this.particle(at, kind==='damage' ? '#ffdb69' : fx.boss?'#ff6826':'#abffba');
    }
    if (caster && ['impact','slash','fire','frost','heal'].includes(kind)) caster.perform(kind,this.time);
    if (this.reduced) return;
    const add = (mesh: T.Mesh,duration: number,animate: (t:number)=>void) =>
      this.trails.push({ mesh, duration, animate, born:this.time });
    if (kind === 'slash') {
      const tint = swordColor(caster?.outfit.weaponTier ?? -1);
      const sweep = caster?.swingDirection ?? 1;
      for (let i=0;i<3;i++) {
        const arc = this.kit.mesh(this.scene,'arc',this.kit.light(i===0?'#fffadb':tint,0.73-i*0.22),start.x,1,start.z,1,1,1);
        add(arc,0.25+i*0.035,t=>{
          arc.rotation.y = angle-Math.PI/2-1.24+sweep*(0.48-t)*1.62;
          arc.rotation.x = Math.sin(angle)*sweep*0.14;
          arc.rotation.z = Math.cos(angle)*sweep*0.14;
          arc.position.y = 1.47-0.86*t-0.16*i;
          arc.scale.setScalar((1.42+Math.sin(Math.PI*t)*1.42)*(1-0.075*i));
        });
      }
      for (let i=0;i<7;i++) {
        const a = angle+(i-3)*0.28;
        this.particle(new T.Vector3(start.x+Math.sin(a)*2,0.69,start.z+Math.cos(a)*2),tint);
      }
    } else if (kind === 'fire') {
      const ball = this.kit.mesh(this.scene,'ball','#ff681a',0,0,0,0.56,0.56,0.56,'glow');
      add(ball,0.235,t=>{
        ball.position.lerpVectors(start,at,t);
        ball.position.y += Math.sin(t*Math.PI);
        if (Math.random()<0.65) this.particle(ball.position,'#ffb945');
      });
      const burst = this.kit.mesh(this.scene,'ball',this.kit.light('#ff6b26',0.48),at.x,0.85,at.z,0,0,0);
      add(burst,0.45,t=>{
        const impact = Math.max(0,(t-0.5)*2);
        burst.scale.setScalar(Math.sin(impact*Math.PI)*2.65);
      });
    } else if (kind === 'dash') {
      for (let i=0;i<14;i++) this.particle(start.clone().lerp(at,i/14),'#77eaff');
      for (const s of [-1,1]) {
        const streak = this.kit.mesh(this.scene,'gem',this.kit.light('#90edff',0.78),0,0,0,0.13,0.13,1);
        streak.rotation.y=angle;
        add(streak,0.27,t=>{
          streak.position.lerpVectors(start,at,t);
          streak.position.x+=s*0.45*Math.cos(angle);
          streak.position.z-=s*0.45*Math.sin(angle);
          streak.position.y=0.36+t*0.53;
          streak.scale.z=Math.sin(Math.PI*t)*3.62;
        });
      }
    } else if (kind === 'impact' || kind === 'frost' || kind === 'heal') {
      const center = kind === 'frost' ? start : at;
      const color = kind === 'impact' ? '#ff5026' : kind==='heal' ? '#57ffa8':'#54dcff';
      const ring = this.kit.mesh(this.scene,'ring',this.kit.light(color),center.x,0.08,center.z,1,1,1);
      add(ring,0.39,t=>ring.scale.setScalar(0.4+Math.sqrt(t)*(kind==='frost'?10:fx.boss?7:2.5)));
      if (kind==='frost' || (kind==='impact' && fx.boss)) {
        const ice=kind==='frost';
        for(let i=0;i<16;i++) {
          const a=i*Math.PI/8;
          const spike=this.kit.mesh(this.scene,'gem',ice?'#70dbff':'#ff5927',center.x,0,center.z,0,0,0,'glow');
          spike.rotation.set(Math.cos(a)*0.48,0,-Math.sin(a)*0.48);
          add(spike,0.69,t=>{
            const power = Math.sin(Math.PI*t);
            const radius = (ice?4.9:3.4)*(1-(1-t)**4);
            spike.position.set(center.x+Math.sin(a)*radius,power*0.34,center.z+Math.cos(a)*radius);
            spike.scale.set(0.29*power,(i%2?1.08:1.65)*power,0.38*power);
          });
        }
      }
      if (kind==='heal') for (let i=0;i<12;i++) {
        const a = i*Math.PI/6;
        const mote = this.kit.mesh(this.scene,'gem',this.kit.light(color),0,0,0,0.092,0.21,0.092);
        add(mote,0.82,t=>mote.position.set(at.x+Math.sin(a+t*4),t*2.31,at.z+Math.cos(a+t*4)));
      }
    }
  }

  render(dt: number, state: FieldState, id: string, names: Map<string,{name:string}>, speech: Map<string,{text:string;until:number}>, effects: FieldEffect[]) {
    const player = state.players.find(p => p.id === id);
    if (!player) return;
    if (!this.trial) this.map.draw(state,player);
    this.freeze = Math.max(0,this.freeze - dt);
    this.shake = Math.max(0,this.shake - dt);
    if (this.freeze) dt=0;
    this.time += dt;
    const seen = new Set<string | number>();
    const visible = [...state.players, ...state.mobs].filter(p => Math.hypot(p.x-player.x,p.y-player.y)<1130);
    for (const p of visible) {
      seen.add(p.id);
      const previous = this.actors.get(p.id);
      const outfit = 'kind' in p ? STARTER : p;
      if (!previous || !sameOutfit(previous.outfit,outfit)) {
        previous?.remove();
        const actor = new Actor(this.scene,this.kit,'kind' in p?p.kind:-1,p.id===id,
          {character:outfit.character,weaponTier:outfit.weaponTier,armorTier:outfit.armorTier,
            weaponStyle:outfit.weaponStyle,armorStyle:outfit.armorStyle});
        this.actors.set(p.id,actor);
        if (previous) for (let i=0;i<12;i++) this.particle(loc(p,1.1),'#ffcf66',true);
      }
      if (!previous) {
        const tag = document.createElement('div');
        tag.className = 'wf-tag' + ('kind' in p ? ' foe' : '');
        tag.innerHTML = '<span></span><b></b><i></i>';
        this.overlay.append(tag);
        this.labels.set(p.id,tag);
      }
      this.actors.get(p.id)!.update(p,dt,this.time,this.reduced);
    }
    for (const fx of effects) this.effect(fx);
    for (const [key,obj] of this.actors) if (!seen.has(key)) {
      obj.remove(); this.actors.delete(key);
      this.labels.get(key)?.remove(); this.labels.delete(key);
    }
    const center = this.actors.get(id)!.root.position;
    if (!this.centered || this.target.distanceTo(center)>8) this.target.copy(center);
    this.centered = true;
    this.target.lerp(center,1-Math.exp(-dt*9));
    const pivot = this.target.clone();
    pivot.x = T.MathUtils.clamp(pivot.x,1,FIELD.width/unit-1);
    const zoom = this.camera.aspect < 1.45 ? 1.18 : 1;
    this.camera.position.copy(pivot).add(new T.Vector3(0,11.7*zoom,12.3*zoom));
    this.camera.position.x += (Math.random()-0.5)*this.shake*1.8;
    this.camera.position.y += (Math.random()-0.5)*this.shake;
    this.camera.lookAt(pivot.x,0.6,pivot.z);
    this.camera.updateMatrixWorld();
    this.valley.update(pivot,this.reduced ? 0 : this.time);

    for (const p of visible) {
      const obj = this.actors.get(p.id)!, tag = this.labels.get(p.id)!;
      const spec = 'kind' in p ? MONSTERS[p.kind] : null;
      const max = 'maxHp' in p ? p.maxHp : spec!.hp;
      const name = 'level' in p ? names.get(p.id)?.name ?? 'Hiệp sĩ' : spec!.name;
      const title = 'Lv.' + ('level' in p ? p.level : spec!.level) + '  ' + name;
      if (tag.children[1].textContent !== title) tag.children[1].textContent = title;
      (tag.children[2] as HTMLElement).style.width = (p.hp/max*100) + '%';
      const said = typeof p.id === 'string' ? speech.get(p.id) : undefined;
      const message = said && said.until > Date.now() ? said.text : '';
      if (tag.children[0].textContent !== message) tag.children[0].textContent = message;
      this.project(tag,obj.root.position,obj.labelHeight);
    }
    for (const d of state.drops) this.animateLoot(d,dt);
    for (const [key,rec] of this.drops) if (!state.drops.some(d => d.id===key)) {
      rec.root.removeFromParent(); rec.label.remove(); this.drops.delete(key);
    }
    this.popups = this.popups.filter(item=>{
      const t = (this.time - item.born)/0.9;
      if (t>=1) { item.el.remove(); return false; }
      this.project(item.el,item.origin,1.35+(this.reduced?0:t*1.7));
      item.el.style.opacity = String(Math.min(1,3-t*3));
      return true;
    });
    this.particles = this.particles.filter(p=>{
      if (this.time-p.born>=p.duration) { p.mesh.removeFromParent(); return false; }
      p.speed.y -= dt*9;
      p.mesh.position.addScaledVector(p.speed,dt);
      p.mesh.rotation.y += dt*5;
      p.mesh.scale.multiplyScalar(Math.exp(-dt*2.2));
      return true;
    });
    this.trails = this.trails.filter(trail=>{
      const t = (this.time-trail.born)/trail.duration;
      if (t>=1) { trail.mesh.removeFromParent(); return false; }
      trail.animate(t);
      return true;
    });
    if (this.trial) this.dressing?.render(this.renderer,this.trial,this.time,this.reduced);
    this.renderer.render(this.scene,this.camera);
  }

  dispose() {
    this.observer.disconnect();
    this.dressing?.dispose();
    this.kit.dispose();
    this.scene.clear();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.renderer.domElement.remove();
    this.overlay.replaceChildren();
  }
}
