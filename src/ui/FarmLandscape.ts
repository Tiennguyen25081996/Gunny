import * as THREE from 'three';
import type { FarmSeedId } from '../types/game';
import { FOOT_LINE, zoneCenters, type AnimalKind, type AnimalPose } from './FarmAnimalMotion';

// Shared dimensions for the mesh, projected overlays and hit testing.
export const BED = { pitch: 1.24, side: 1.11, rim: 0.055, height: 0.10 } as const;

export function plotCenter(index: number) {
  // Open land in blocks of six so the first beds form a compact garden.
  const block = Math.floor(index / 6);
  const col = (index % 3) + (block % 2) * 3;
  const row = Math.floor(index / 3) % 2 + Math.floor(block / 2) * 2;
  return { x: (col - 2.5) * BED.pitch, z: (row - 2.5) * BED.pitch + 0.535 };
}

const art = [
  'seed_clover', 'seed_wheat', 'seed_carrot', 'seed_tomato', 'seed_corn', 'seed_pumpkin', 'seed_golden',
  'sprout', 'chicken', 'cow', 'fish', 'basket', 'barn', 'cottage', 'coop', 'silo', 'apple', 'oak',
  'chicken_motion', 'cow_motion', 'sheep_motion', 'fish_motion',
  'poplar', 'willow', 'hay', 'barrow', 'tractor', 'scarecrow', 'hydrangea', 'hedge', 'reeds',
  'daisy', 'rocks', 'lavender', 'can', 'sheep', 'crate', 'meadow', 'soil', 'gravel', 'wood', 'water', 'mill', 'sails'
] as const;

type ArtKey = typeof art[number];

export class FarmArt {
  private images = new Map<ArtKey, HTMLImageElement>();
  private textures = new Map<ArtKey, THREE.Texture>();

  async load(): Promise<void> {
    await Promise.all(art.map(async key => {
      const image = new Image();
      image.src = '/art/farm/' + key + '.webp';
      try {
        await image.decode();
        this.images.set(key, image);
      } catch {
        console.warn('Không tải được ảnh nông trại', key);
      }
    }));
  }

  image(key: ArtKey) {
    return this.images.get(key);
  }

  texture(key: ArtKey) {
    const cached = this.textures.get(key);
    if (cached) return cached;
    const image = this.image(key);
    if (!image) return null;
    const texture = new THREE.Texture(image);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.needsUpdate = true;
    this.textures.set(key, texture);
    return texture;
  }
}

function pathTexture(assets: FarmArt) {
  const canvas = document.createElement('canvas');
  canvas.width = 2048;
  canvas.height = 1536;
  const ctx = canvas.getContext('2d')!;
  const gravel = assets.image('gravel');
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.scale(64, 64);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const path = new Path2D();
  path.roundRect(-4.49, -3.59, 8.98, 8.25, 0.6);
  path.moveTo(-0.8, -3.6);
  path.bezierCurveTo(-1.5, -5, -0.2, -6, -2, -13);
  path.moveTo(2.6, -3.6);
  path.lineTo(2.6, -5.3);
  path.moveTo(-16, 4.2);
  path.bezierCurveTo(-8, 5.6, -9, 1.5, -4.5, 2);
  path.moveTo(0, 4.66);
  path.bezierCurveTo(0, 8, 3, 8, 2, 13);
  path.moveTo(4.5, -3.2);
  path.bezierCurveTo(7, -5.2, 8, -4.8, 16, -5.1);
  const pattern = gravel && ctx.createPattern(gravel, 'repeat');
  pattern?.setTransform(new DOMMatrix().scale(0.009));
  ctx.strokeStyle = pattern || '#bd9b66';
  for (const width of [1.15, 0.96, 0.8, 0.69, 0.53]) {
    ctx.globalAlpha = width > 0.9 ? 0.12 : 0.47;
    ctx.stroke(path);
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

function contactShadow() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 96;
  const ctx = canvas.getContext('2d')!;
  const gradient = ctx.createRadialGradient(48, 48, 0, 48, 48, 48);
  gradient.addColorStop(0, 'rgba(21, 22, 7, .76)');
  gradient.addColorStop(0.5, 'rgba(24, 28, 6, .42)');
  gradient.addColorStop(1, 'rgba(30, 32, 5, 0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 96, 96);
  return new THREE.CanvasTexture(canvas);
}

export class FarmLandscape {
  private readonly scene: THREE.Scene;
  private readonly art: FarmArt;
  private readonly plane = new THREE.PlaneGeometry();
  private readonly box = new THREE.BoxGeometry();
  private readonly shadowMaterial = new THREE.MeshBasicMaterial({
    map: contactShadow(), transparent: true, depthWrite: false
  });
  private readonly sprites = new Map<ArtKey, THREE.SpriteMaterial>();
  private readonly lumber: THREE.MeshLambertMaterial;
  private readonly rails: THREE.Matrix4[] = [];
  private readonly water: THREE.Mesh<THREE.ShapeGeometry, THREE.MeshLambertMaterial>;
  private readonly bobber: THREE.Mesh;
  private readonly ripple: THREE.Mesh;
  private readonly rotor: THREE.Sprite;
  private readonly can: THREE.Sprite;
  private readonly plots: ReturnType<FarmLandscape['makeBed']>[] = [];
  private readonly animals: Record<AnimalKind, ReturnType<FarmLandscape['makeAnimal']>[]> = {
    chicken: [], cow: [], fish: [], sheep: []
  };
  private watering = 0;
  private elapsed = 0;

  constructor(scene: THREE.Scene, assets: FarmArt) {
    this.scene = scene;
    this.art = assets;
    this.lumber = new THREE.MeshLambertMaterial({ map: assets.texture('wood'), color: 0xcaa77c });
    const grass = assets.texture('meadow');
    if (grass) {
      grass.wrapS = grass.wrapT = THREE.MirroredRepeatWrapping;
      grass.repeat.set(20, 20);
    }
    this.ground(new THREE.MeshLambertMaterial({ map: grass, color: grass ? 0xffffff : 0x82a24f }), 0, 0, 120, 120, -0.02);
    const paths = new THREE.MeshLambertMaterial({ map: pathTexture(assets), transparent: true, depthWrite: false });
    this.ground(paths, 0, 0, 32, 24, 0).renderOrder = -3;

    this.buildOrchard();
    this.buildFences();
    this.place('mill', -6.1, -4.08, 2.62);
    this.rotor = this.sprite('sails', 2.05);
    this.rotor.center.set(0.5, 0.5);
    this.rotor.renderOrder = 1;
    this.rotor.material.depthTest = false;
    this.water = this.buildPond();
    this.bobber = new THREE.Mesh(new THREE.SphereGeometry(0.09), new THREE.MeshLambertMaterial({ color: '#ff4a22' }));
    this.bobber.position.set(6.5, 0.17, 3.7);
    this.ripple = new THREE.Mesh(new THREE.RingGeometry(0.96, 1, 40),
      new THREE.MeshBasicMaterial({ color: '#e1fcff', transparent: true, opacity: 0.8 }));
    this.ripple.rotation.x = -Math.PI / 2;
    this.ripple.position.set(6.5, 0.11, 3.7);
    scene.add(this.bobber, this.ripple);
    this.can = this.sprite('can', 1);
    this.can.visible = false;
    this.can.renderOrder = 5;
    for (let i = 0; i < 36; i++) this.plots.push(this.makeBed(i));
  }

  private ground<T extends THREE.Material>(material: T, x: number, z: number, width: number, depth: number, y: number) {
    const mesh = new THREE.Mesh(this.plane, material);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, y, z);
    mesh.scale.set(width, depth, 1);
    this.scene.add(mesh);
    return mesh;
  }

  private shadow(x: number, z: number, width: number, depth: number) {
    const shade = this.ground(this.shadowMaterial, x, z, width, depth, 0.035);
    shade.renderOrder = -1;
    return shade;
  }

  private material(key: ArtKey) {
    let material = this.sprites.get(key);
    if (!material) {
      const map = this.art.texture(key);
      material = new THREE.SpriteMaterial({ map, visible: !!map, depthWrite: false, alphaTest: 0.05 });
      this.sprites.set(key, material);
    }
    return material;
  }

  // Photographic cutouts face the camera. Their feet stay anchored in world space.
  private sprite(key: ArtKey, size: number) {
    const sprite = new THREE.Sprite(this.material(key));
    this.sizeSprite(sprite, key, size);
    sprite.center.set(0.5, 0.08);
    this.scene.add(sprite);
    return sprite;
  }

  private sizeSprite(sprite: THREE.Sprite, key: ArtKey, size: number) {
    const image = this.art.image(key);
    const ratio = image ? image.width / image.height : 1;
    sprite.scale.set(size * Math.min(1, ratio), size / Math.max(1, ratio), 1);
    return sprite;
  }

  private place(key: ArtKey, x: number, z: number, size: number) {
    const sprite = this.sprite(key, size);
    sprite.position.set(x, 0.12, z);
    if (key !== 'daisy' && key !== 'lavender') {
      this.shadow(x + size * 0.13, z - 0.13 * size, size * 1.35, size * 0.81);
    }
    return sprite;
  }

  private buildOrchard() {
    for (let i = 0; i < 16; i++) {
      const x = -13 + i * 1.72;
      this.place(i % 3 ? 'oak' : 'poplar', x, -7.4 + Math.sin(i), 3.8 + Math.sin(i * 2));
      this.place('hedge', x, 7.8 + Math.cos(i * 3), 1.5);
    }
    for (const sign of [-1, 1]) {
      for (let i = 0; i < 10; i++) {
        this.place(i % 2 ? 'apple' : 'oak', sign * (10.5 + Math.cos(i)), -6 + i * 1.6, 2.6 + i % 3 * 0.55);
      }
      for (let i = 0; i < 8; i++) {
        this.place(i % 2 ? 'lavender' : 'hydrangea', sign * (1 + i * 0.83), 6.05 + 0.19 * Math.sin(i), 0.91);
      }
    }
    this.place('silo', -3.38, -5.18, 2.32);
    this.place('barn', -1.23, -4.28, 3.4);
    this.place('cottage', 2.66, -4.43, 2.89);
    this.place('barrow', 1.17, -4.1, 1.02);
    this.place('crate', 4.15, -4.16, 0.84);
    this.place('coop', 7.4, -2.47, 2.1);
    this.place('hay', -7.9, -2.5, 1.65);
    this.place('hay', -6.64, -2.76, 1.15);
    this.place('tractor', -6.26, 2.88, 2.25);
    this.place('scarecrow', -4.02, 1.2, 1.22);
    this.place('willow', 8.35, 2.72, 2.55);
    this.place('apple', -8.3, 3.76, 2.16);
    this.place('apple', 5.05, -4.64, 2.43);
    for (let i = 0; i < 44; i++) {
      this.place('daisy', Math.sin(i * 4) * 8.5, 5.28 + Math.cos(i * 3) * 0.21, 0.25 + (i % 4) * 0.09);
    }
    for (let i = 0; i < 12; i++) {
      this.place(i % 3 ? 'hedge' : 'hydrangea', -8.85 + (i % 2) * 17.7, -4 + i * 0.75, 1.12);
    }
  }

  private timber(x: number, y: number, z: number, w: number, h: number, d: number) {
    this.rails.push(new THREE.Matrix4().makeScale(w, h, d).setPosition(x, y, z));
  }

  private buildFences() {
    for (const center of [-6.7, 6.7]) {
      for (const side of [-1, 1]) {
        for (const height of [0.19, 0.42]) {
          this.timber(center, height, -1.12 + side * 2.2, 3.58, 0.095, 0.07);
          this.timber(center + side * 1.77, height, -1.12, 0.07, 0.095, 4.4);
        }
        for (let i = 0; i <= 4; i++) {
          this.timber(center - 1.77 + i * 0.885, 0.29, -1.12 + side * 2.2, 0.12, 0.58, 0.12);
          if (i > 0 && i < 4) this.timber(center + side * 1.77, 0.29, -3.32 + i * 1.1, 0.12, 0.58, 0.12);
        }
      }
    }
    for (let i = 0; i < 8; i++) this.timber(4.76 + i * 0.19, 0.17, 3.47, 0.17, 0.13, 0.86);
    for (const z of [3.1, 3.84]) this.timber(6.05, 0.23, z, 0.12, 0.48, 0.12);
    const fences = new THREE.InstancedMesh(this.box, this.lumber, this.rails.length);
    this.rails.forEach((matrix, i) => fences.setMatrixAt(i, matrix));
    this.scene.add(fences);
  }

  private buildPond() {
    const { x, z } = zoneCenters.fish;
    const shape = new THREE.Shape();
    for (let i = 0; i < 64; i++) {
      const angle = Math.PI * i / 32;
      const radius = 1 + Math.cos(angle * 3) * 0.08;
      const dx = Math.cos(angle) * radius * 1.94;
      const dz = Math.sin(angle) * radius * 1.58;
      if (i === 0) shape.moveTo(dx, dz);
      else shape.lineTo(dx, dz);
      if (i % 2 === 0) this.place('rocks', x + dx, z - dz, 0.46 + 0.13 * Math.sin(i));
      if (i % 5 === 0) this.place('reeds', x + dx, z - dz, 0.75);
    }
    const map = this.art.texture('water');
    if (map) {
      map.wrapS = map.wrapT = THREE.MirroredRepeatWrapping;
      map.repeat.set(0.32, 0.32);
    }
    const pond = new THREE.Mesh(new THREE.ShapeGeometry(shape), new THREE.MeshLambertMaterial({ map, color: map ? 0xffffff : 0x3d9782 }));
    pond.rotation.x = -Math.PI / 2;
    pond.position.set(x, 0.046, z);
    this.scene.add(pond);
    return pond;
  }

  private makeBed(index: number) {
    const { x, z } = plotCenter(index);
    const frame = new THREE.Mesh(this.box, new THREE.MeshLambertMaterial({ map: this.art.texture('wood') }));
    frame.scale.set(BED.side, BED.height, BED.side);
    frame.position.set(x, BED.height / 2, z);
    this.scene.add(frame);
    const inner = BED.side - 2 * BED.rim;
    const soil = this.ground(new THREE.MeshLambertMaterial({ map: this.art.texture('soil') }),
      x, z, inner, inner, BED.height + 0.002);
    const plants = [-0.26, 0, 0.26].map((offset, i) => {
      const sprout = this.sprite('sprout', 0.4);
      sprout.position.set(x + offset, BED.height + 0.02, z + (i === 1 ? 0.02 : 0.34));
      return sprout;
    });
    const flowers = this.place(index % 5 < 2 ? 'lavender' : 'daisy',
      x + Math.cos(index * 5) * 0.16, z + 0.2 + Math.sin(index * 3) * 0.12, 0.5 + Math.cos(index * 2) * 0.14);
    const shade = this.shadow(x, z, BED.pitch * 1.2, BED.pitch * 1.2);
    return { frame, soil, plants, flowers, shade };
  }

  setBed(index: number, unlocked: boolean, next: boolean, selected: boolean, seed: FarmSeedId | null, watered: boolean, stage: number) {
    const { frame, soil, plants, flowers, shade } = this.plots[index];
    frame.visible = unlocked || next;
    frame.material.color.set(selected ? '#ffe353' : next ? '#d9b46a' : '#ac794f');
    frame.material.emissive.set(selected ? '#dc9f21' : '#000000');
    soil.visible = unlocked;
    soil.material.color.set(!this.art.image('soil') ? '#60391e' : watered ? '#b3aaa3' : '#ffffff');
    flowers.visible = !unlocked && !next;
    shade.visible = unlocked || next;
    for (const plant of plants) {
      plant.visible = !!seed && unlocked;
      if (seed) {
        const key = stage < 2 ? 'sprout' : seed;
        plant.material = this.material(key);
        this.sizeSprite(plant, key, [0.27, 0.4, 0.48, 0.58][stage]);
      }
    }
  }

  waterPlot(index: number) {
    const { x, z } = plotCenter(index);
    this.can.position.set(x + 0.4, 0.78, z);
    this.watering = 1;
  }

  private makeAnimal(kind: AnimalKind) {
    const fish = kind === 'fish';
    // Each animal has independent UV coordinates, but shares the atlas image on the GPU.
    const atlas = this.art.texture(`${kind}_motion`)?.clone();
    const map = atlas ?? this.art.texture(kind);
    const body = new THREE.Sprite(new THREE.SpriteMaterial({
      map, visible: !!map, transparent: true, depthWrite: false, alphaTest: 0.075
    }));
    body.center.set(0.5, fish ? 0.5 : atlas ? 1 - FOOT_LINE : 0.08);
    const shadow = this.shadow(0, 0, 1, 1);
    this.scene.add(body);
    return { body, shadow, atlas };
  }

  private animateAnimals(poses: readonly AnimalPose[]) {
    const used = { chicken: 0, cow: 0, fish: 0, sheep: 0 };
    for (const pose of poses) {
      const { kind, x, z, size, frame, flip, rotation } = pose;
      const group = this.animals[kind];
      const index = used[kind]++;
      const { body, shadow, atlas } = group[index] ??= this.makeAnimal(kind);
      body.visible = true;
      if (atlas) {
        const col = frame % 4;
        atlas.repeat.set(flip ? -0.25 : 0.25, 0.5);
        atlas.offset.set((col + Number(flip)) / 4, frame < 4 ? 0.5 : 0);
        body.scale.set(size, size, 1);
      } else {
        this.sizeSprite(body, kind, size);
      }
      body.material.rotation = -rotation;
      body.position.set(x, kind === 'fish' ? 0.105 : 0.085, z);
      shadow.visible = kind !== 'fish';
      shadow.position.set(x, 0.034, z);
      shadow.scale.set(size * 0.95, size * 0.42, 1);
    }
    for (const kind of Object.keys(used) as AnimalKind[]) {
      const group = this.animals[kind];
      for (let i = used[kind]; i < group.length; i++) {
        group[i].body.visible = group[i].shadow.visible = false;
      }
    }
  }

  animate(camera: THREE.Camera, dt: number, animals: readonly AnimalPose[], fishing: 'idle' | 'waiting' | 'biting') {
    this.elapsed += dt;
    const t = this.elapsed;
    // Rotate the sails around their hub, aligned with the projected mill tower.
    this.rotor.position.set(-6.1, 0.12, -4.08);
    this.rotor.position.addScaledVector(new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 1), 1.43);
    this.rotor.material.rotation = t * 0.52 + 0.38;
    if (this.water.material.map) this.water.material.map.offset.x = t * 0.025;
    this.bobber.visible = this.ripple.visible = fishing !== 'idle';
    this.bobber.position.y = 0.14 + Math.sin(t * (fishing === 'biting' ? 21 : 4)) * 0.08;
    this.ripple.scale.setScalar(0.14 + (t % 1) * 0.52);
    this.can.visible = this.watering > 0;
    if (this.can.visible) {
      this.watering -= dt || 0.06;
      this.can.material.rotation = Math.sin(this.watering * Math.PI) * 0.7;
    }
    this.animateAnimals(animals);
  }
}
