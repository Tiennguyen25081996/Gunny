import { MONSTERS } from '../../../shared/fieldRules.mjs';
import * as T from 'three';
import { Kit, group, unit } from './Kit';
import type { Fighter, Monster } from '../../network/roomProtocol';

const gold = '#edaf45', silver = '#d6e5f5', ink = '#192236', leather = '#663626';
const fire = '#ff6a16';

export class Actor {
  readonly root: T.Group;
  readonly body: T.Group;
  private readonly head: T.Group;
  private readonly arms: T.Group[] = [];
  private readonly legs: T.Group[] = [];
  private readonly cape: T.Group;
  private readonly blade: T.Group;
  private readonly halo: T.Mesh;
  private readonly warning: T.Group;
  private readonly flashParts: [T.Mesh,T.Material][] = [];
  private readonly white: T.Material;
  private flashed = false;
  private phase = 0;
  private init = false;
  public hurtUntil = 0;
  public attackTime = -10;
  public readonly labelHeight: number;

  constructor(scene: T.Scene, kit: Kit, readonly kind: number, local: boolean) {
    this.root = group(scene);
    this.body = group(this.root);
    this.head = group(this.body, 0, 1.58, 0);
    this.cape = group(this.body, 0, 1.29, -0.25);
    this.blade = group(this.body);
    this.labelHeight = kind === 2 ? 4.8 : kind === 0 ? 1.27 : kind === 1 ? 2.02 : 2.36;
    this.white = kit.paint('#ffe0ca', 'glow');
    const part = kit.mesh.bind(kit);
    this.halo = part(this.root,'ring',kit.light(local ? '#ffcf52' : '#76f4ff',0.82),0,0.033,0,1.59,1,1.59);
    this.halo.visible = kind === -1;
    this.warning = group(scene);
    this.warning.visible = false;
    if (kind >= 0) {
      const red = kit.light('#ed162b', 0.48, false);
      part(this.warning,'disk',red,0,0,0,1,1,1);
      part(this.warning,'ring',kit.light('#ff2b16'),0,0.012,0,1,1,1);
      part(this.warning,'ring',kit.light('#ff996a'),0,0.015,0,1,1,1);
    }
    if (kind === 0) {
      this.head.position.y = 0;
      part(this.body,'ball','#30d691',0,0.48,0,1.34,1.04,1.16,'jelly');
      part(this.body,'ball','#98f5ac',0,0.37,0.34,1.06,0.62,0.52,'jelly');
      for (const s of [-1,1]) {
        part(this.body,'ball','#189674',0.43*s,0.17,0,0.68,0.3,0.86,'jelly');
        part(this.head,'ball','#162738',s*0.216,0.55,0.555,0.156,0.224,0.084);
        part(this.head,'ball','#edff87',s*0.216,0.56,0.596,0.092,0.14,0.05,'glow');
        part(this.head,'gem',s===1?'#c8e94c':'#5dba42',s*0.136,1.067,0,0.22,0.46,0.24).rotation.z=-s*0.96;
      }
      part(this.body,'ball','#e4ffcb',-0.27,0.81,0.349,0.18,0.085,0.06,'glow');
    } else {
      const goblin = kind === 1, boss = kind === 2;
      const steel = boss ? '#482b54' : goblin ? '#75432e' : local ? '#33627c' : '#51488b';
      const trim = boss ? '#c78037' : goblin ? '#c69b61' : gold;
      const skin = goblin ? '#77ae48' : steel;
      const mantle = boss ? '#622047' : local ? '#c23532' : '#393ba4';
      if (boss) this.body.scale.setScalar(1.95);
      if (goblin) this.body.scale.setScalar(0.87);

      part(this.body,'taper',ink,0,0.9,0,0.81,0.8,0.55);
      part(this.body,'rock',steel,0,1.05,0.02,0.97,0.82,0.72,'metal');
      part(this.body,'post',leather,0,0.76,0,0.92,0.16,0.7);
      part(this.body,'box',trim,0,0.76,0.364,0.22,0.14,0.04,'metal');
      part(this.body,'gem',trim,0,1.12,0.37,0.31,0.44,0.10,'metal');
      part(this.body,'gem',boss ? fire : '#56e6ed',0,1.12,0.411,0.14,0.23,0.07,'glow');
      part(this.body,'post',mantle,0,1.36,0,0.86,0.17,0.74);
      if (!goblin) {
        part(this.cape,'cloak',mantle,0,-0.56,-0.15,1.05,1.23,1,'cloth');
        part(this.cape,'cloak',trim,0,-1.1,-0.295,1.27,0.084,1,'cloth');
      }
      for (const side of [-1,1]) {
        const leg = group(this.body,side*0.22,0.67,0);
        this.legs.push(leg);
        part(leg,'taper',leather,0,-0.24,0,0.29,0.52,0.32);
        part(leg,'rock',steel,0,-0.41,0.04,0.39,0.39,0.43,'metal');
        part(leg,'post',trim,0,-0.34,0,0.355,0.07,0.37,'metal');
        part(leg,'rock',ink,0,-0.56,0.1,0.425,0.28,0.64);
        const arm = group(this.body,side*0.5,1.25,0);
        this.arms.push(arm);
        part(arm,'post',skin,0,-0.27,0,0.28,0.58,0.3);
        part(arm,'rock',steel,0,0,0,boss?0.76:0.53,0.42,0.55,'metal');
        part(arm,'taper',trim,0,-0.065,0,0.55,0.09,0.55,'metal');
        part(arm,'taper',trim,0,-0.46,0.04,0.32,0.18,0.37,'metal');
        part(arm,'rock',leather,0,-0.59,0.08,0.34,0.34,0.37);
        if (boss) part(arm,'cone',fire,side*0.08,0.26,0,0.245,0.65,0.24,'glow').rotation.z=-side*0.45;
      }
      const head = this.head;
      if (goblin) {
        part(head,'rock',skin,0,0.07,0,1.18,0.87,0.91);
        part(head,'rock','#549539',0,-0.1,0.29,0.86,0.45,0.51);
        part(head,'cone','#95b655',0,0,0.5,0.23,0.28,0.25).rotation.x=1.75;
        part(head,'taper','#923826',0,0.32,-0.04,1.08,0.17,0.79);
        for (const s of [-1,1]) {
          part(head,'cone',skin,s*0.64,0.12,0,0.36,0.74,0.24).rotation.z=-s*1.15;
          part(head,'cone','#fff0b7',s*0.197,-0.14,0.505,0.09,0.21,0.09);
          part(head,'box','#26382a',s*0.19,0.108,0.409,0.32,0.075,0.05).rotation.z=s*0.31;
        }
      } else {
        part(head,'rock',steel,0,0.09,0,1.05,1.04,0.975,'metal');
        part(head,'rock',ink,0,0,0.149,0.98,0.73,0.94);
        part(head,'taper',trim,0,0.205,0.066,1.092,0.11,1.05,'metal');
        part(head,'gem',trim,0,0.18,0.569,0.185,0.45,0.14,'metal');
        for (const side of [-1,1]) {
          part(head,'gem',steel,side*0.375,-0.061,0.302,0.31,0.67,0.36,'metal');
          if (boss) {
            part(head,'taper',trim,side*0.56,0.28,0,0.31,0.58,0.31,'metal').rotation.z=-side*0.9;
            part(head,'cone','#ffe18b',side*0.78,0.615,0,0.23,0.55,0.26,'glow').rotation.z=-side*0.21;
            part(head,'cone',fire,side*0.215,0.55,0.24,0.21,0.49,0.22,'glow');
          }
        }
        if (boss) part(head,'gem','#ff4822',0,0.63,0.31,0.25,0.68,0.23,'glow');
        else {
          part(head,'rock',mantle,0,0.59,-0.046,0.27,0.52,0.74).rotation.x=-0.45;
          part(head,'gem',mantle,0,0.54,-0.53,0.28,0.43,0.84).rotation.x=0.7;
        }
      }
      for (const s of [-1,1]) {
        const eye = part(head,'box',boss || goblin ? '#ff8520' : '#72ebff',
          s*0.18,0.023,goblin?0.429:0.58,0.21,0.088,0.05,'glow');
        eye.rotation.z=s*0.2;
      }

      const sword = this.blade;
      this.arms[1].add(sword);
      sword.position.set(0,-0.57,0.07);
      sword.rotation.x = 1.24;
      part(sword,'post',leather,0,0,0,0.107,0.56,0.105);
      if (goblin) {
        part(sword,'taper','#613b2b',0,0.68,0,0.37,0.94,0.39).rotation.x=Math.PI;
        part(sword,'post','#a3a196',0,0.93,0,0.395,0.16,0.407,'metal');
        for (let i=0;i<4;i++) part(sword,'cone',silver,Math.sin(i*1.57)*0.205,0.96,Math.cos(i*1.57)*0.205,0.14,0.43,0.14,'metal').rotation.z=i*1.57;
      } else {
        part(sword,'box',gold,0,0.24,0,0.62,0.12,0.18,'metal');
        part(sword,'gem',boss ? '#ff5120' : silver,0,0.984,0,0.33,1.58,0.155,boss?'glow':'metal');
        part(sword,'box',boss ? '#ffe4a2' : '#59c5f0',0,0.83,0.049,0.053,1.09,0.045,'glow');
        const shield = group(this.arms[0],-0.055,-0.39,0.29);
        shield.rotation.x=0.74;
        part(shield,'post',trim,0,0,0,0.91,0.13,1.035,'metal').rotation.x=Math.PI / 2;
        part(shield,'post',steel,0,0,0.07,0.78,0.095,0.913,'metal').rotation.x=Math.PI / 2;
        part(shield,'gem',trim,0,0,0.135,0.35,0.6,0.18,'metal');
      }
    }
    this.body.traverse(obj => {
      if (obj instanceof T.Mesh) this.flashParts.push([obj, obj.material]);
    });
  }

  update(state: Fighter | Monster, dt: number, t: number, reduced: boolean) {
    const pos = this.root.position, x = state.x / unit, z = state.y / unit;
    const gap = Math.hypot(x - pos.x, z - pos.z);
    const blend = !this.init || gap > 6 ? 1 : 1 - Math.exp(-dt * ('dashing' in state && state.dashing ? 33 : 18));
    pos.x += (x - pos.x) * blend;
    pos.z += (z - pos.z) * blend;
    const delta = state.yaw - this.root.rotation.y;
    this.root.rotation.y += Math.atan2(Math.sin(delta), Math.cos(delta)) * (!this.init ? 1 : Math.min(1, dt * 21));
    this.init = true;
    const running = !reduced && gap > 0.062 && gap < 6;
    const breath = reduced ? 0 : Math.sin(t * 3.5 + this.root.id);
    if (running) this.phase += gap * blend * 3.67;
    const stride = running ? Math.sin(this.phase) : 0;
    const a = Math.min(1, Math.max(0, (t - this.attackTime) / 0.36));
    const slash = reduced || a >= 1 ? 0 : Math.sin(a * Math.PI);
    const dash = 'dashing' in state && state.dashing;
    this.body.rotation.y = slash * (1.2 - a * 2.8);
    this.body.rotation.x = (dash ? 0.62 : running ? 0.14 : 0) + slash * 0.25;
    this.body.position.y = Math.abs(stride) * 0.09 + breath * 0.024;
    this.body.rotation.z = state.hp ? stride * 0.038 : 1.53;
    this.head.rotation.y = 0.07 * breath;
    this.cape.rotation.x = 0.16 + 0.06 * breath + (running ? 0.55 + stride * 0.16 : 0);
    if (this.kind === 0) {
      const b = reduced ? 0 : Math.sin(t * (running ? 11 : 5) + this.root.id);
      this.body.position.y = (running ? 0.31 : 0.09) * Math.max(0,b);
      this.body.scale.set(1-b*0.09,1+b*0.15,1-b*0.09);
    } else {
      this.legs[0].rotation.x = stride * 0.83;
      this.legs[1].rotation.x = -stride * 0.83;
      this.arms[0].rotation.x = -0.55 - stride * 0.45;
      this.arms[1].rotation.x = -0.43 + stride * 0.49 - slash * 1.16;
      this.arms[1].rotation.z = 0.15 + slash * 0.36;
      this.blade.rotation.x = 1.24 + slash * 1.65;
      this.blade.rotation.z = -0.4 + slash * (1.6 - 2.7 * a);
      this.blade.rotation.y = -slash;
    }
    const flash = !reduced && t < this.hurtUntil;
    if (flash !== this.flashed) {
      for (const [part, material] of this.flashParts) part.material = flash ? this.white : material;
      this.flashed = flash;
    }
    const hit = 'strike' in state && state.strike;
    this.warning.visible = !!hit;
    if (hit) {
      const spec = MONSTERS[this.kind];
      this.warning.position.set(hit.x / unit, 0.052, hit.y / unit);
      this.warning.scale.setScalar(2 * spec.radius / unit);
      this.warning.children[2].scale.setScalar(Math.max(0.03,1 - hit.remaining / spec.delay));
      if (this.kind > 0 && !reduced) this.arms[1].rotation.x = -2.33;
    }
  }

  remove() {
    this.root.removeFromParent();
    this.warning.removeFromParent();
  }
}
