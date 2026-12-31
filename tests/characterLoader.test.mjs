import { describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { ANIM_MAP, CharacterModel, EQUIPMENT_MODELS, HAND_BONE_MAP, MODEL_HEIGHT, WARDEN_MODELS, fitCharacter, loadCharacter } from '../src/ui/field/CharacterLoader';
import { appearance, sameOutfit } from '../src/ui/field/Armory';

// Keep the actual rigs, mesh data and clips. Skip image decoding only in Node
// (Chrome tests exercise the original GLBs with textures and CSP enabled).
async function loadFixture(sex) {
  const bytes=readFileSync('public/models/hero_'+sex+'.glb');
  const len=bytes.readUInt32LE(12);
  const meta=JSON.parse(bytes.subarray(20,20+len).toString());
  expect(meta.images.length).toBeGreaterThan(0);
  for (const material of meta.materials) {
    delete material.pbrMetallicRoughness?.baseColorTexture;
    delete material.pbrMetallicRoughness?.metallicRoughnessTexture;
    delete material.normalTexture;
    delete material.occlusionTexture;
    delete material.emissiveTexture;
  }
  meta.images=[];
  meta.textures=[];
  meta.extensionsUsed=meta.extensionsUsed.filter(name=>name!=='EXT_texture_webp');
  bytes.fill(32,20,20+len);
  bytes.write(JSON.stringify(meta),20);
  return new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
}

describe('Battlefield character models',()=>{
  it('packages every hand model locally with meshes and no external buffers',()=>{
    const paths=new Set();
    for (const slot of ['weapon','shield']) {
      for (const url of Object.values(EQUIPMENT_MODELS[slot])) paths.add(url);
      expect(WARDEN_MODELS[slot]).toHaveLength(4);
      for (const file of WARDEN_MODELS[slot]) paths.add('./models/gear/'+file+'.glb');
    }
    for (const path of paths) {
      const bytes=readFileSync('public/'+path);
      expect(bytes.toString('ascii',0,4)).toBe('glTF');
      const meta=JSON.parse(bytes.subarray(20,20+bytes.readUInt32LE(12)).toString());
      expect(meta.meshes.length).toBeGreaterThan(0);
      expect(meta.extensionsRequired??[]).not.toContain('EXT_meshopt_compression');
      for (const resource of [...meta.buffers,...(meta.images??[])]) expect(resource.uri).toBeUndefined();
    }
    expect(paths.size).toBe(15);
  });

  it('centres uneven models, anchors the feet and rejects empty assets',()=>{
    const root=new T.Group();
    const child=new T.Mesh(new T.BoxGeometry(4,6,2));
    child.position.set(-3,2,4);
    root.add(child);
    const box=fitCharacter(root);
    expect(box.min.y).toBeCloseTo(0);
    expect(box.max.y).toBeCloseTo(MODEL_HEIGHT);
    expect(box.getCenter(new T.Vector3()).x).toBeCloseTo(0);
    expect(()=>fitCharacter(new T.Group())).toThrow();
  });

  it.each(['male','female'])('loads %s once with independent gear, bones and animation mixers',async character=>{
    const asset=await loadFixture(character);
    const request=vi.spyOn(GLTFLoader.prototype,'loadAsync').mockImplementation(async url=>
      url.includes('/gear/') ? {scene:new T.Group(),animations:[]} : asset);
    vi.stubGlobal('document',{baseURI:'http://localhost/'});
    try {
      const [a,b]=await Promise.all([loadCharacter(character),loadCharacter(character)]);
      expect(request).toHaveBeenCalledTimes(1);
      expect(a.clips.map(c=>c.name)).toEqual(expect.arrayContaining(Object.values(ANIM_MAP)));
      const progress={character,weapon:{rarity:1},armor:{rarity:1}};
      const kit={mesh:()=>new T.Group()};
      const player=new CharacterModel(a,appearance(progress),kit);
      const trial=appearance(progress,[{type:'armor',rarity:2},{type:'weapon',rarity:3}]);
      expect(trial).toEqual({character,armorTier:2,weaponTier:3});
      const preview=new CharacterModel(b,trial,kit);
      const object=(actor,name)=>actor.root.getObjectByName(name);
      const hand=HAND_BONE_MAP.weapon.name;
      expect(object(player,hand)).toBeInstanceOf(T.Bone);
      expect(object(player,hand)).not.toBe(object(preview,hand));
      expect(object(player,HAND_BONE_MAP.shield.name)).toBeInstanceOf(T.Bone);
      expect(player.bounds.min.y).toBeCloseTo(0);
      expect(player.bounds.max.y).toBeCloseTo(MODEL_HEIGHT);
      const armor=object(player,'Ranger_Body');
      expect(object(player,'Traveller_Body')).toBeUndefined();
      const alternate={...trial,armorStyle:'warden',weaponStyle:'warden'};
      expect(sameOutfit(alternate,trial)).toBe(false);
      const warden=new CharacterModel(b,alternate,kit);
      expect(object(warden,'Ranger_Body')).toBeUndefined();
      expect(object(warden,'Traveller_Body')).toBeDefined();
      expect(object(warden,'Warden_Feet')).toBeDefined();
      warden.dispose();
      expect(armor.castShadow && armor.receiveShadow).toBe(true);
      expect(armor.material.color.getHex()).not.toEqual(object(preview,'Ranger_Body').material.color.getHex());
      expect(progress.armor.rarity).toBe(1);
      const pose=object(preview,hand).quaternion.clone();
      player.update(0.2,true,true,false,false);
      player.perform('slash');
      player.update(0.15,true,true,false,false);
      expect(object(preview,hand).quaternion.equals(pose)).toBe(true);
      expect(object(player,hand).quaternion.equals(pose)).toBe(false);
      player.dispose();
      expect(()=>preview.update(0.05,false,true,false,false)).not.toThrow();
      preview.dispose();
    } finally {
      request.mockRestore();
      vi.unstubAllGlobals();
    }
  });
});
