import * as T from 'three';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import type { FieldEffect, Outfit } from '../../network/roomProtocol';
import { armorStyle, shieldModel, swordModel } from './Armory';
import { Kit, group } from './Kit';

// Các giá trị bên dưới lấy từ hai GLB đi kèm. Có thể đổi sang URL .gltf.
// Đường dẫn tương đối với trang để cùng chạy trên Vite và Live Server.
export const DEBUG_MODEL = new URLSearchParams(globalThis.location?.search).get('debugModel')==='1';
export const MODELS = {
  male: './models/hero_male.glb',
  female: './models/hero_female.glb'
};
export const MODEL_HEIGHT = 1.8;
export const MODEL_YAW = 0; // Math.PI nếu model nhìn về -Z
export const EXTRA_ANIMATIONS: string[] = [];
export const ANIM_MAP = {
  idle: 'Idle_Loop', run: 'Jog_Fwd_Loop', attack: 'Sword_Attack',
  cast: 'Spell_Simple_Shoot', hurt: 'Hit_Chest', death: 'Death01'
};
export const HAND_BONE_MAP = {
  weapon: {
    name:'hand_r', offset:[-0.026,0.097,0.018], rotation:[1.86,0,-0.72], scale:[0.32,0.485,0.33]
  },
  shield: {
    name:'hand_l', offset:[-0.097,0.113,0.12], rotation:[-0.62,-0.655,0.32], scale:[0.53,0.53,0.53]
  }
};
// Khoá là bậc trang bị, từ -1 (khởi đầu) đến 3 (huyền thoại).
export const EQUIPMENT_MODELS: Record<Slot,Record<number,string>> = {
  weapon: {
    [-1]:'./models/gear/sword-11907e.glb',
    0:'./models/gear/arming_sword.glb',
    1:'./models/gear/side_sword.glb',
    2:'./models/gear/gilded_sword.glb',
    3:'./models/gear/broad_greatsword.glb'
  },
  shield: {
    [-1]:'./models/gear/kite-shield-343e62.glb',
    0:'./models/gear/tower-shield-09ff7d.glb',
    1:'./models/gear/kite-shield-343e62.glb'
  }
};
export const WARDEN_MODELS = {
  weapon:['dagger','axe_1handed','sword_2handed_color','axe_2handed'],
  shield:['shield_round_barbarian','shield_square_color','shield_badge','shield_spikes_color']
};
export const ARMOR_MESHES = ['Ranger_Body','Ranger_Pauldron','Ranger_Bracers','Traveller_Body','Warden_Bracers'];
const BROOCH = { bone:'spine_03', male:[0,0.128,0.141], female:[0,0.118,0.143] };
const HAIR_MATERIALS = ['MI_Hair_1','MI_Hair_2'];
type Slot = keyof typeof HAND_BONE_MAP;
type Motion = keyof typeof ANIM_MAP;
type Loaded = { source:GLTF; clips:T.AnimationClip[] };

const loader = new GLTFLoader();
// Cache in-flight requests too. Originals live for the page lifetime and are
// never inserted into a scene or mutated by an individual character.
const files = new Map<string, Promise<GLTF>>();
function load(url:string) {
  const key=new URL(url,document.baseURI).href;
  let job=files.get(key);
  if (!job) {
    job=loader.loadAsync(key).then(asset=>{
      const bones:string[]=[], meshes:string[]=[];
      asset.scene.traverse(node=>{
        if (node instanceof T.Bone) bones.push(node.name);
        if (node instanceof T.Mesh) {
          node.castShadow=node.receiveShadow=true;
          meshes.push(node.name);
        }
      });
      if (DEBUG_MODEL) console.log('[GLTF]',key,{bones,meshes,clips:asset.animations.map(c=>c.name)});
      return asset;
    });
    files.set(key,job);
  }
  return job;
}

// Use identical models on the ground and in the left/right hand. Each request
// owns its mount, so a late response cannot replace a newer selection.
export function loadEquipment(mount:T.Group,slot:Slot,tier:number,style?:Outfit['weaponStyle']) {
  const model=style==='warden' && WARDEN_MODELS[slot][tier];
  const url=model ? './models/gear/'+model+'.glb' : EQUIPMENT_MODELS[slot][tier];
  if (!url) return;
  void load(url).then(data=>{
    if (!mount.parent) return;
    const prop=SkeletonUtils.clone(data.scene);
    if (model==='axe_1handed' || model==='axe_2handed') {
      prop.rotation.y=0.44;
      prop.scale.x=1.18;
    }
    if (!model && slot==='weapon' && tier>=0) {
      prop.scale.x=1.19;
      prop.rotation.y=0.28;
    }
    if (model==='sword_2handed_color') prop.scale.setScalar(0.91);
    mount.clear().add(prop);
  }).catch(error=>console.warn('Dùng trang bị dự phòng',url,error));
}

// Already decoded rigs can be cloned synchronously on a wardrobe change.
const ready = new Map<string,Loaded>();
export function cachedCharacter(type:Outfit['character']) {
  return ready.get(MODELS[type]);
}

export async function loadCharacter(type:Outfit['character']):Promise<Loaded> {
  const cached = cachedCharacter(type);
  if (cached) return cached;
  const source=await load(MODELS[type]);
  const extras=await Promise.all(EXTRA_ANIMATIONS.map(url=>load(url).catch(error=>{
    console.warn('Bỏ qua tệp animation không tải được',url,error);
    return null;
  })));
  const result={source,clips:[...source.animations,...extras.flatMap(asset=>asset?.animations??[])]};
  ready.set(MODELS[type],result);
  return result;
}

// The neutral idle frame, before hand props are added, determines body height.
// Keep the animated node transforms intact by normalizing the outer group.
export function fitCharacter(body:T.Group):T.Box3 {
  body.updateMatrixWorld(true);
  const bounds=new T.Box3().setFromObject(body,true);
  const size=bounds.getSize(new T.Vector3());
  if (!Number.isFinite(size.y) || size.y<1e-6) throw new Error('Model không có chiều cao hợp lệ');
  const center=bounds.getCenter(new T.Vector3());
  const factor=MODEL_HEIGHT/size.y;
  body.scale.setScalar(factor);
  body.position.set(-center.x*factor,-bounds.min.y*factor,-center.z*factor);
  body.updateMatrixWorld(true);
  return bounds.applyMatrix4(body.matrixWorld);
}

function freeSkeletons(root:T.Object3D) {
  const skeletons=new Set<T.Skeleton>();
  root.traverse(node=>{ if (node instanceof T.SkinnedMesh) skeletons.add(node.skeleton); });
  skeletons.forEach(s=>s.dispose());
}

export class CharacterModel {
  readonly root=new T.Group();
  readonly bounds:T.Box3;
  private readonly rig:T.Group;
  private readonly mixer:T.AnimationMixer;
  private readonly clips:Partial<Record<Motion,T.AnimationAction>>={};
  private current?:T.AnimationAction;
  private locked?:T.AnimationAction;
  private readonly hands:Partial<Record<Slot,T.Group>>={};
  private readonly paints=new Map<T.Mesh,T.Material|T.Material[]>();
  private readonly owned=new Set<T.Material>();
  private dead=false;
  private disposed=false;
  private flashed=false;

  constructor(data:Loaded,outfit:Outfit,private readonly kit:Kit) {
    this.rig=SkeletonUtils.clone(data.source.scene) as T.Group;
    // Select a single fitted set before computing bounds. Keep the other
    // meshes on the cached source for the next outfit, never on this rig.
    if (this.rig.getObjectByName('Traveller_Body') && this.rig.getObjectByName('Ranger_Body')) {
      const unused=outfit.armorStyle==='warden' ? /^Ranger_/ : /^(Traveller|Warden)_/;
      // A glTF node with multiple materials becomes a Group of submeshes.
      const hidden:T.Object3D[]=[];
      this.rig.traverse(node=>{
        if (unused.test(node.name)) hidden.push(node);
      });
      for (const node of hidden) node.removeFromParent();
    }
    this.mixer=new T.AnimationMixer(this.rig);
    for(const motion of Object.keys(ANIM_MAP) as Motion[]) {
      const clip=T.AnimationClip.findByName(data.clips,ANIM_MAP[motion]);
      if (clip) this.clips[motion]=this.mixer.clipAction(clip);
      else if (DEBUG_MODEL) console.warn('Thiếu clip',ANIM_MAP[motion]);
    }
    this.mixer.addEventListener('finished',this.finished);
    this.play('idle',0);
    this.mixer.update(0);
    const body=group(this.root);
    const facing=group(body);
    facing.rotation.y=MODEL_YAW;
    facing.add(this.rig);
    this.bounds=fitCharacter(body);
    this.recolor(outfit);
    const bone=this.rig.getObjectByName(BROOCH.bone);
    if (bone && this.rig.getObjectByName('Ranger_Body')) {
      const pin=group(bone);
      const {edge,jewel}=armorStyle(outfit.armorTier,outfit.armorStyle);
      pin.position.fromArray(BROOCH[outfit.character]);
      pin.rotation.x=outfit.character==='female'?0.48:0.09;
      kit.mesh(pin,'gem',edge,0,0,0,0.078,0.111,0.036,'trim');
      kit.mesh(pin,'gem',jewel,0,0,0.014,0.047,0.078,0.026,'crystal');
    }
    this.attach('weapon',outfit.weaponTier,outfit.weaponStyle);
    this.attach('shield',outfit.armorTier,outfit.armorStyle);
  }

  private readonly finished=(event:{action:T.AnimationAction})=>{
    if (event.action===this.locked && !this.dead) this.locked=undefined;
  };

  private play(name:Motion,fade=0.14,duration?:number) {
    const next=this.clips[name];
    if (!next || (this.current===next && !duration)) return;
    const once=name!=='idle' && name!=='run';
    next.reset().setEffectiveWeight(1).setEffectiveTimeScale(1);
    next.setLoop(once?T.LoopOnce:T.LoopRepeat,once?1:Infinity);
    next.clampWhenFinished=once;
    if (duration) next.setDuration(duration);
    next.play();
    if (this.current && next!==this.current) this.current.crossFadeTo(next,fade,false);
    this.current=next;
    this.locked=once ? next : undefined;
  }

  perform(kind:FieldEffect['kind']) {
    if (this.dead) return;
    if (kind==='slash') this.play('attack',0.058,0.41);
    else if (kind==='fire'||kind==='frost'||kind==='heal') this.play('cast',0.088,0.49);
    else if (kind==='hit' && !this.locked) this.play('hurt',0.065,0.27);
  }

  update(dt:number,running:boolean,alive:boolean,flash:boolean,reduced:boolean) {
    const knockedOut=!alive;
    if (this.dead!==knockedOut) {
      this.dead=knockedOut;
      this.locked=undefined;
      this.play(alive?'idle':'death',0.13);
    }
    if (alive && !this.locked) this.play(running && this.clips.run?'run':'idle');
    if (!reduced) this.mixer.update(dt);
    else if (this.locked && alive) {
      this.locked=undefined;
      this.play('idle',0);
      this.mixer.update(0);
    }
    if (flash!==this.flashed) {
      for(const [mesh,base] of this.paints) mesh.material=flash?this.kit.paint('#ffe6cf','glow'):base;
      this.flashed=flash;
    }
  }

  private recolor(outfit:Outfit) {
    const palette=armorStyle(outfit.armorTier,outfit.armorStyle);
    this.rig.traverse(node=>{
      if (!(node instanceof T.Mesh)) return;
      const armor=ARMOR_MESHES.includes(node.name) || ARMOR_MESHES.includes(node.parent?.name ?? '');
      const tint=(original:T.Material)=>{
        if (!(original instanceof T.MeshStandardMaterial)) return original;
        const hair=HAIR_MATERIALS.includes(original.name);
        if (original.name==='lining' || original.name==='strap') return original;
        if (!armor && !hair && original.name!=='skin') return original;
        const mat=original.clone();
        this.owned.add(mat);
        if (hair) {
          mat.color.set(outfit.character==='female'?'#9d492e':'#493328');
          mat.roughness=0.73;
          mat.metalness=0;
        } else if (original.name==='skin') {
          mat.roughnessMap=null;
          mat.roughness=0.8;
          mat.metalness=0;
        } else {
          // Dye the cloth/metal via luminance, keeping seams and creases.
          // Multiplication by the source green/brown albedo would turn blue nearly black.
          mat.color.set(palette.steel).multiplyScalar(1.04);
          mat.onBeforeCompile=shader=>{
            shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>', `
              vec3 armorDye = diffuseColor.rgb;
              #include <map_fragment>
              #ifdef USE_MAP
                vec3 base = diffuseColor.rgb / max(armorDye,vec3(0.0001));
                float shade = dot(base,vec3(0.2126,0.7152,0.0722));
                diffuseColor.rgb = armorDye * clamp(0.36 + sqrt(shade)*2.6, 0.36, 1.6);
              #endif
            `);
          };
          mat.roughness=0.38;
          mat.metalness=0.67;
          mat.roughnessMap=mat.metalnessMap=null;
        }
        return mat;
      };
      node.material=Array.isArray(node.material)?node.material.map(tint):tint(node.material);
      this.paints.set(node,node.material);
    });
  }

  attach(slot:Slot,tier:number,style?:Outfit['weaponStyle']) {
    if (this.disposed) return;
    const config=HAND_BONE_MAP[slot];
    const bone=this.rig.getObjectByName(config.name);
    if (!bone) {
      if (DEBUG_MODEL) console.warn('Thiếu điểm gắn',config.name);
      return;
    }
    const old=this.hands[slot];
    if (old) { old.removeFromParent();freeSkeletons(old); }
    const mount=this.hands[slot]=group(bone);
    mount.position.fromArray(config.offset);
    mount.rotation.set(config.rotation[0],config.rotation[1],config.rotation[2]);
    mount.scale.fromArray(config.scale);
    if (slot==='weapon') swordModel(mount,this.kit,tier);
    else shieldModel(mount,this.kit,tier);
    loadEquipment(mount,slot,tier,style);
  }

  dispose() {
    if (this.disposed) return;
    this.disposed=true;
    for (const mount of Object.values(this.hands)) {
      mount.removeFromParent();
      freeSkeletons(mount);
    }
    this.mixer.removeEventListener('finished',this.finished);
    this.mixer.stopAllAction();
    this.mixer.uncacheRoot(this.rig);
    this.root.removeFromParent();
    this.owned.forEach(m=>m.dispose());
    this.owned.clear();
    this.paints.clear();
    freeSkeletons(this.rig);
  }
}
