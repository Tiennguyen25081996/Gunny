import type * as T from 'three';
import type { FieldProgress, Gear } from '../../../shared/fieldRules.mjs';
import type { Outfit } from '../../network/roomProtocol';
import { Kit } from './Kit';

export const STARTER: Outfit = { character:'male', weaponTier:-1, armorTier:-1 };
export const armorStyles = [
  { steel:'#223f73', edge:'#c7d4e4', cloth:'#831f37', jewel:'#1caacf' },
  { steel:'#8b9bab', edge:'#ffd391', cloth:'#146759', jewel:'#ecffd0' },
  { steel:'#1e417d', edge:'#d1e1ef', cloth:'#1a274e', jewel:'#149ccb' },
  { steel:'#174d52', edge:'#e1c18b', cloth:'#153444', jewel:'#48dfce' },
  { steel:'#6f3023', edge:'#ffb335', cloth:'#932811', jewel:'#ff6824' }
];
const wardenStyles = [
  { steel:'#815039', edge:'#d4b282', cloth:'#534135', jewel:'#ffe1a1' },
  { steel:'#265780', edge:'#c4e9ee', cloth:'#10364f', jewel:'#58cffd' },
  { steel:'#19624f', edge:'#f5c578', cloth:'#0f3541', jewel:'#79ffe2' },
  { steel:'#952f32', edge:'#ffd584', cloth:'#471926', jewel:'#ffae48' }
];
export function armorStyle(tier:number,style?:Gear['style']) {
  return (style==='warden' ? wardenStyles[tier] : armorStyles[tier+1]) ?? armorStyles[0];
}
const bladeColors = ['#bbdfff','#fff6db','#629cff','#bdf8ef','#ff8c27'];

export function appearance(p: FieldProgress, trials: Gear[] = []): Outfit {
  const weapon=trials.find(g=>g.type==='weapon') ?? p.weapon;
  const armor=trials.find(g=>g.type==='armor') ?? p.armor;
  return {
    character: p.character ?? 'male',
    weaponTier:weapon?.rarity ?? -1, armorTier:armor?.rarity ?? -1,
    weaponStyle:weapon?.style, armorStyle:armor?.style
  };
}

export const sameOutfit = (a:Outfit, b:Outfit) =>
  a.character===b.character && a.armorTier===b.armorTier && a.weaponTier===b.weaponTier &&
  a.weaponStyle===b.weaponStyle && a.armorStyle===b.armorStyle;

export function swordColor(tier:number) { return bladeColors[tier+1] ?? bladeColors[0]; }

// The same sword is used as a ground drop, in combat and in the dressing room.
export function swordModel(parent:T.Group,kit:Kit,tier:number) {
  const m = kit.mesh.bind(kit,parent);
  const glow = swordColor(tier);
  const edge = tier===1 ? '#d8f6ff' : '#ffbd53';
  const size = 1.21+0.115*(tier+1);
  m('post','#572638',0,0,0,0.115,0.57,0.113);
  m('gem',edge,0,-0.29,0,0.2,0.24,0.21,'trim');
  m('box',edge,0,0.255,0,0.65,0.11,0.17,'trim');
  m('blade',tier>0 ? glow : '#d4e8ff',0,0.29,0,0.26+0.026*tier,size,0.114,'metal');
  m('gem',glow,0,0.29+size*0.44,0,0.105,size*0.97,0.21,'crystal');
  m('gem',edge,0,0.295,0,0.35,0.39,0.29,'trim');
  m('gem',glow,0,0.305,0,0.17,0.23,0.36,'crystal');
  for (const s of [-1,1]) {
    m('gem',edge,s*0.29,0.33,0,0.125,0.36,0.15,'trim').rotation.z=-s*0.68;
    if (tier>=1) m('feather',glow,s*0.21,0.39,0,0.21,0.46,0.09,'crystal').rotation.z=-s*0.34;
    if (tier>=2) m('blade',edge,s*0.135,0.57,0,0.098,0.56,0.09,'trim').rotation.z=-s*0.22;
    if (tier===3) {
      for (let i=0;i<3;i++) m('gem',glow,s*(0.16-i*0.018),0.96+i*0.28,0,0.073,0.24,0.08,'crystal');
    }
  }
}

export function shieldModel(parent:T.Group,kit:Kit,tier:number) {
  const {edge,steel,jewel} = armorStyles[tier+1] ?? armorStyles[0];
  const m = kit.mesh.bind(kit,parent);
  m('shield',edge,0,0,0,0.97,1.08,0.13,'trim');
  m('shield',steel,0,0,0.085,0.79,0.9,0.1,'plate');
  m('gem',edge,0,0,0.167,0.42,0.72,0.21,'trim');
  m('gem',jewel,0,0.02,0.24,0.2,0.42,0.11,'crystal');
  for (const s of [-1,1]) {
    m('gem',edge,s*0.32,0.26,0.16,0.08,0.08,0.08,'trim');
    if (tier>=1) m('feather',edge,s*0.1,0.03,0.18,0.115,0.43,0.085,'trim').rotation.z=-s*1.02;
    if (tier>=2) m('feather',jewel,s*0.08,-0.11,0.18,0.074,0.34,0.085,'crystal').rotation.z=-s*1.04;
  }
}
