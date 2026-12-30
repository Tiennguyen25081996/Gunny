import * as T from 'three';

export type Shape = 'rock' | 'ball' | 'cone' | 'taper' | 'post' | 'box' | 'gem' | 'ring' | 'disk' | 'arc' | 'cloak';
export const unit = 50;
export const tau = Math.PI * 2;
export const group = (parent: T.Object3D, x = 0, y = 0, z = 0) => {
  const obj = new T.Group();
  obj.position.set(x, y, z);
  parent.add(obj);
  return obj;
};

function geometry(shape: Shape): T.BufferGeometry {
  switch (shape) {
    case 'rock': return new T.DodecahedronGeometry(0.55);
    case 'ball': return new T.SphereGeometry(0.5, 14, 10);
    case 'cone': return new T.ConeGeometry(0.54, 1, 8);
    case 'taper': return new T.CylinderGeometry(0.35, 0.52, 1, 10);
    case 'post': return new T.CylinderGeometry(0.5, 0.5, 1, 12);
    case 'box': return new T.BoxGeometry();
    case 'gem': return new T.OctahedronGeometry(0.55);
    case 'ring': return new T.TorusGeometry(0.48, 0.033, 5, 40).rotateX(-Math.PI / 2);
    case 'disk': return new T.CircleGeometry(0.5, 40).rotateX(-Math.PI / 2);
    case 'arc': return new T.RingGeometry(0.71, 1, 28, 1, 0, 2.48).rotateX(-Math.PI / 2);
    case 'cloak': {
      const cloth = new T.PlaneGeometry(1, 1, 8, 4);
      const v = cloth.attributes.position;
      for (let i = 0; i < v.count; i++) {
        const x = v.getX(i), y = v.getY(i);
        v.setXYZ(i, x * (1 - 0.48 * y), y + 0.07 * x * x, Math.cos(x * 18) * 0.055 + y * 0.2);
      }
      cloth.computeVertexNormals();
      return cloth;
    }
  }
}

// Geometry, shaders and textures live for exactly one visit to the world.
// Short-lived actors and particles share the pool and allocate no GPU data of their own.
export class Kit {
  private readonly shapes = new Map<Shape, T.BufferGeometry>();
  private readonly paints = new Map<string, T.Material>();
  private readonly resources = new Set<{ dispose(): void }>();
  private readonly grain: T.CanvasTexture;

  constructor() {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d')!;
    const fade = g.createLinearGradient(0, 0, 0, 128);
    fade.addColorStop(0, '#fffdf3');
    fade.addColorStop(0.56, '#efeee9');
    fade.addColorStop(1, '#b6abb2');
    g.fillStyle = fade;
    g.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 1300; i++) {
      g.fillStyle = i % 2 ? '#fff4c713' : '#49253a0b';
      g.fillRect(Math.random() * 128, Math.random() * 128, 3, 1);
    }
    this.grain = this.keep(new T.CanvasTexture(c));
    this.grain.colorSpace = T.SRGBColorSpace;
  }

  keep<A extends { dispose(): void }>(asset: A): A {
    this.resources.add(asset);
    return asset;
  }

  shape(id: Shape) {
    if (!this.shapes.has(id)) this.shapes.set(id, this.keep(geometry(id)));
    return this.shapes.get(id)!;
  }

  paint(color: string, finish = 'matte') {
    const key = color + finish;
    if (!this.paints.has(key)) {
      const metal = finish === 'metal', glow = finish === 'glow', jelly = finish === 'jelly';
      const material = new T.MeshStandardMaterial({
        color, roughness: jelly ? 0.21 : metal ? 0.32 : 0.88, metalness: metal ? 0.5 : 0,
        emissive: glow ? color : '#000000', emissiveIntensity: glow ? 1.65 : 0,
        map: glow ? null : this.grain, flatShading: !jelly, side: finish === 'cloth' ? T.DoubleSide : T.FrontSide
      });
      this.paints.set(key, this.keep(material));
    }
    return this.paints.get(key)!;
  }

  light(color: string, opacity = 1, additive = true) {
    const key = color + opacity + additive;
    if (!this.paints.has(key)) this.paints.set(key, this.keep(new T.MeshBasicMaterial({
      color, transparent: true, opacity, depthWrite: false, side: T.DoubleSide,
      blending: additive ? T.AdditiveBlending : T.NormalBlending, toneMapped: false
    })));
    return this.paints.get(key)!;
  }

  mesh(parent: T.Object3D, shape: Shape, color: string | T.Material,
    x: number, y: number, z: number, w: number, h: number, d: number, finish?: string) {
    const obj = new T.Mesh(this.shape(shape), typeof color === 'string' ? this.paint(color, finish) : color);
    obj.position.set(x, y, z);
    obj.scale.set(w, h, d);
    obj.castShadow = obj.receiveShadow = !obj.material.transparent && finish !== 'glow';
    parent.add(obj);
    return obj;
  }

  dispose() {
    this.resources.forEach(r => r.dispose());
    this.resources.clear();
    this.shapes.clear();
    this.paints.clear();
  }
}
