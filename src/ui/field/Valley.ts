import * as T from 'three';
import { Pennants } from './Pennants';
import { Kit, tau, unit } from './Kit';
import { FIELD } from '../../../shared/fieldRules.mjs';

const width = FIELD.width / unit, depth = FIELD.height / unit;
function rng(seed: number) {
  return () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
}

function ground(kit: Kit) {
  const random = rng(2107);
  const c = document.createElement('canvas');
  const relief = document.createElement('canvas');
  c.width = relief.width = 3072;
  c.height = relief.height = 1792;
  const g = c.getContext('2d')!, h = relief.getContext('2d')!;
  const w = c.width, d = c.height;
  g.fillStyle = '#668745'; g.fillRect(0, 0, w, d);
  h.fillStyle = '#b3b3b3'; h.fillRect(0, 0, w, d);
  for (let i = 0; i < 6200; i++) {
    const x = random() * w, y = random() * d;
    g.fillStyle = ['#25533821', '#d3c55b27', '#76ac562d', '#446a4238'][i % 4];
    g.beginPath(); g.ellipse(x, y, 15 + random() * 82, 12 + random() * 45, random() * tau, 0, tau); g.fill();
  }
  const paths = [
    [-50, 210, 640, 100, 986, 857, 1520, 900, 2250, 990, 2200, 260, 3200, 260],
    [0, 1390, 530, 1500, 910, 954, 1520, 900, 2100, 820, 2150, 1450, 3130, 1580],
    [1070, -100, 1270, 420, 1590, 420, 1520, 900, 1460, 1400, 1700, 1490, 1740, 1860]
  ];
  for (const path of paths) {
    g.beginPath(); g.moveTo(path[0], path[1]);
    for (let j = 2; j < path.length; j += 6) g.bezierCurveTo(path[j], path[j+1], path[j+2], path[j+3], path[j+4], path[j+5]);
    for (let j = 0; j < 8; j++) {
      g.lineWidth = 265 - j * 25;
      g.strokeStyle = '#ce9e6530'; g.stroke();
    }
  }
  for (let i = 0; i < 82000; i++) {
    const x = random() * w, y = random() * d;
    const len = random() * 7 + 2;
    g.fillStyle = ['#f6d68152', '#3557393b', '#ecf1bd38', '#41583245'][i % 4];
    g.beginPath(); g.moveTo(x, y); g.lineTo(x - 3, y + 1); g.lineTo(x + len, y - len * 0.6); g.fill();
    h.fillStyle = i % 2 ? '#ddd' : '#888'; h.fillRect(x, y, 3, 2);
  }
  // Hand-laid paving with individual chips, weathering and recessed joints.
  for (const [cx, cy, count] of [[w / 2, d / 2, 6], [630, 440, 3], [2400, 515, 4], [945, 1300, 3], [2310, 1270, 3]]) {
    for (let n = 0; n < count; n++) {
      const inner = n * 41, outer = inner + 39;
      const total = Math.max(4, n * 4 + 2);
      for (let j = 0; j < total; j++) {
        if (n >= count - 2 && random() < 0.28) continue;
        const angle = (n % 2) * 0.4 + j * tau / total;
        const path = new Path2D();
        path.arc(cx, cy, outer, angle, angle + tau / total - 0.014);
        path.arc(cx, cy, inner, angle + tau / total - 0.014, angle, true);
        path.closePath();
        g.fillStyle = ['#998762','#a29574','#b5a282','#938667','#998b72'][Math.floor(random()*5)];
        g.fill(path);
        g.lineWidth = 3; g.strokeStyle = '#645941'; g.stroke(path);
        h.fillStyle = '#aaa'; h.fill(path);
        h.lineWidth = 4; h.strokeStyle = '#393939'; h.stroke(path);
        g.save(); g.clip(path); g.translate(0, 3); g.strokeStyle = '#fff0b64d'; g.stroke(path); g.restore();
      }
    }
    g.strokeStyle = '#d1b473'; g.lineWidth = 3;
    g.beginPath(); g.arc(cx, cy, 85, 0, tau); g.stroke();
    g.beginPath();
    for (let k = 0; k <= 16; k++) {
      const r = k % 2 ? 30 : 78;
      g.lineTo(cx + r * Math.cos(k * tau / 16), cy + r * Math.sin(k * tau / 16));
    }
    g.stroke();
  }
  for (let i = 0; i < 36000; i++) {
    g.fillStyle = i%2 ? '#34222520' : '#faf1c826';
    g.fillRect(random() * w, random() * d, 1 + random() * 7, 1 + random() * 3);
  }
  const texture = kit.keep(new T.CanvasTexture(c));
  texture.colorSpace = T.SRGBColorSpace;
  texture.anisotropy = 4;
  const bump = kit.keep(new T.CanvasTexture(relief));
  const material = kit.keep(new T.MeshStandardMaterial({ map: texture, roughnessMap: bump,
    bumpMap: bump, bumpScale: 0.26, roughness: 1, metalness: 0 }));
  const floor = new T.Mesh(kit.keep(new T.PlaneGeometry(width, depth)), material);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(width / 2, 0, depth / 2);
  floor.receiveShadow = true;
  return floor;
}

export class Valley {
  readonly chart=document.createElement('canvas');
  readonly sun = new T.DirectionalLight(0xffe0a1, 2.5);
  private readonly dust: T.Points;
  private readonly lamps: T.PointLight[] = [];
  private readonly posts: T.Vector3[] = [];
  private readonly flags: Pennants;
  private readonly leaves: T.InstancedMesh;
  private readonly leaf = new T.Object3D();

  constructor(scene: T.Scene, kit: Kit) {
    const random = rng(2026);
    scene.background = new T.Color('#f1d4a6');
    scene.fog = new T.FogExp2('#f1d4a6', 0.014);
    const sky = new T.Mesh(kit.keep(new T.SphereGeometry(125, 32, 16)), kit.keep(new T.ShaderMaterial({
      side: T.BackSide, depthWrite: false,
      vertexShader: 'varying float v; void main(){v=position.y/125.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'varying float v; void main(){gl_FragColor=vec4(mix(vec3(.94,.78,.54),vec3(.20,.51,.85),smoothstep(0.,.68,v)),1.);}'
    })));
    sky.position.set(width / 2, 0, depth / 2);
    const floor=ground(kit);
    scene.add(sky,floor);
    this.chart.width=720;
    this.chart.height=420;
    this.chart.getContext('2d')!.drawImage(floor.material.map!.image as HTMLCanvasElement,0,0,720,420);
    this.flags = new Pennants(scene,kit);
    this.leaves = kit.keep(new T.InstancedMesh(kit.shape('gem'),kit.paint('#ffb139'),34));
    this.leaves.instanceMatrix.setUsage(T.DynamicDrawUsage);
    this.leaves.frustumCulled=false;
    scene.add(this.leaves);
    scene.add(new T.HemisphereLight(0xbde2ff, 0xffbf85, 1.47));
    const sun = this.sun;
    sun.castShadow = true;
    sun.shadow.mapSize.set(1536, 1536);
    Object.assign(sun.shadow.camera, { left: -15, right: 15, top: 15, bottom: -15, near: 1, far: 62 });
    sun.shadow.camera.updateProjectionMatrix();
    sun.shadow.radius = 1.6;
    sun.shadow.bias = -0.00028; sun.shadow.normalBias = 0.037;
    kit.keep(sun.shadow);
    const rim = new T.DirectionalLight(0xa4ccff, 1.1);
    rim.position.set(3, 5, -8);
    scene.add(sun, sun.target, rim);
    const scenery = new T.Group();
    const m = kit.mesh.bind(kit, scenery);
    const rock = (x: number, z: number, s: number) => {
      const stone = m('rock', random() > 0.4 ? '#837770' : '#767474', x, s * 0.25, z, s, s * 0.85, s * 0.92);
      stone.rotation.set(random() * 0.7, random() * tau, random() * 0.35);
      m('rock', '#798143', x, s * 0.56, z, s * 0.7, 0.18 * s, s * 0.64);
    };
    function tree(x: number, z: number, s: number) {
      const leaves = x < 14 ? ['#ac6037','#dd8940','#e4b653'] : ['#235544','#3e7950','#7d993c'];
      m('taper','#72442b', x, 1.15*s,z,0.52*s,2.5*s,0.5*s);
      for (let j = 0; j < 5; j++) {
        const a = j * 1.57, r = j === 4 ? 0 : s * 0.68;
        m('rock', leaves[j === 4 ? 2 : j % 2], x + Math.sin(a)*r, (j === 4 ? 3.4 : 2.4)*s, z + Math.cos(a)*r,
          2.24*s, 2.1*s, 2.04*s).rotation.y = a;
      }
    }
    for (let i = 0; i < 170; i++) {
      const x = i % 2 ? random() * width : (i % 4 ? width - 0.2 : 0.3) + random() * 1.2;
      const z = i % 2 ? (i % 4 === 1 ? 0.35 : depth - 0.5) + random() : random() * depth;
      if (i % 3 === 0) tree(x, z, 0.7 + random() * 0.6);
      else rock(x, z, 0.8 + random() * 1.75);
    }
    for (let i = 0; i < 4; i++) {
      const length = i % 2 ? depth : width;
      for (let t = 1; t < length; t += 2) {
        const x = i % 2 ? (i === 1 ? 1.6 : width - 1.6) : t;
        const z = i % 2 ? t : (i === 0 ? 1.6 : depth - 1.6);
        const tall = t % 8 === 1;
        const height = tall ? 2.1 : 0.56 + random() * 0.7;
        m('box','#827469',x,height / 2,z, i%2 ? 0.84 : 1.96, height, i%2 ? 1.96 : 0.84);
        if (tall) m('box','#bbbb92',x,height,z,1.4,0.3,1.4);
      }
    }

    for (let i = 0; i < 1900; i++) {
      const x = random() * width, z = random() * depth;
      if (Math.hypot(x - 36, z - 21) < 5.1) continue;
      const h = 0.12 + random() * 0.31;
      for (let j = -1; j <= 1; j++) {
        const blade = m('cone', j === 0 ? '#a4b74d' : '#5d8532',x + j * 0.078,h * 0.45,z,0.1,h,0.06);
        blade.rotation.z = j * -0.46;
        blade.castShadow = false;
      }
      if (i % 7 === 0) m('rock', i % 2 ? '#ffdb6e' : '#ecd4ee', x,h,z,0.18,0.13,0.19);
    }
    for (const [x,z] of [[28,16],[43,15],[27,26],[45,26],[9,13],[51,8],[58,32],[12,34],[34,36]]) {
      for (let i = 0; i < 4; i++) rock(x - 1 + i * 0.5, z + random() * 0.6, random()*0.78+0.36);
      m('taper','#826953',x,0.74,z,0.76,1.45,0.75);
      for (const h of [0.15,1.34,1.57]) m('post','#ce9962',x,h,z,0.92,0.18,0.92,'metal');
      m('gem','#ffb732',x,2.09,z,0.53,1.08,0.53,'glow');
      m('ring','#ffd686',x,2.1,z,0.82,1,0.82,'glow');
      this.posts.push(new T.Vector3(x,2,z));
    }
    for (const [x,z] of [[10,12],[14,32],[53,8],[59,31],[23,14],[47,12],[22,31],[50,30]]) {
      tree(x,z,1); tree(x - 1.4,z - 1.2,0.72);
      rock(x + 1,z + 0.3,1.33);
    }
    // Flowering ground cover around lanterns and at the outer edges of the paths.
    for (const [x,z] of [[28,16],[43,15],[27,26],[45,26],[32,13],[24,20],[46,21],[30,28],
      [42,28],[10,12],[14,32],[53,8],[59,31],[23,14],[47,12],[22,31],[50,30],[37,31],[56,19],[18,23]]) {
      for (let i=0;i<8;i++) {
        const px=x+(random()-0.5)*2.9,pz=z+0.65+random()*0.83;
        const scale=0.42+random()*0.52;
        m('rock',i%2?'#477b42':'#689339',px,0.22*scale,pz,scale,scale*0.65,scale*0.83);
        for (let j=0;j<4;j++) {
          const ax=px+(random()-0.5)*scale*0.68,az=pz+(random()-0.5)*scale*0.51;
          const h=scale*(0.45+random()*0.23);
          m('gem','#8ab341',ax,h*0.67,az,0.13,h*0.79,0.094).rotation.z=random()-0.5;
          m('rock',x<36?'#ff9072':'#aa9fff',ax,h,az,0.165,0.139,0.165);
          m('gem','#fff196',ax,h+0.052,az+0.019,0.077,0.079,0.068);
        }
      }
    }
    for (let j = 0; j < 3; j++) {
      const light = new T.PointLight(0xffa031, 6, 5);
      this.lamps.push(light); scene.add(light);
    }
    // One draw call per shape and material for all static props.
    const batches = new Map<string, T.Mesh[]>();
    for (const child of scenery.children) {
      const mesh = child as T.Mesh<T.BufferGeometry,T.Material>;
      const id = mesh.geometry.uuid + mesh.material.uuid;
      if (!batches.has(id)) batches.set(id, []);
      batches.get(id)!.push(mesh);
    }
    for (const batch of batches.values()) {
      const first = batch[0];
      const instances = kit.keep(new T.InstancedMesh(first.geometry,first.material,batch.length));
      batch.forEach((obj,i) => { obj.updateMatrix(); instances.setMatrixAt(i,obj.matrix); });
      instances.castShadow = first.castShadow;
      instances.receiveShadow = true;
      scene.add(instances);
    }
    const dust = kit.keep(new T.BufferGeometry());
    const coords = Array.from({length: 1650}, (_,i) => random() * [width,3.5,depth][i%3]);
    dust.setAttribute('position', new T.Float32BufferAttribute(coords,3));
    this.dust = new T.Points(dust,kit.keep(new T.PointsMaterial({
      size: 0.065, color: 0xffed93, transparent: true, opacity: 0.8, blending: T.AdditiveBlending, depthWrite: false
    })));
    scene.add(this.dust);
  }

  update(center: T.Vector3, time: number) {
    this.flags.update(time);
    for (let i=0;i<this.leaves.count;i++) {
      const phase=i*2.63+time;
      const t=(i*0.718+time*0.15)%1;
      this.leaf.position.set(36+((i*8.43+time*1.2)%25)-12.5,4.2*(1-t)+0.16*Math.sin(phase*2),
        21+Math.cos(i*2.8)*9+Math.sin(phase)*0.47);
      this.leaf.rotation.set(phase,phase*0.83,phase*2.14);
      const scale=Math.sin(t*Math.PI);
      this.leaf.scale.set(0.12*scale,0.024*scale,0.26*scale);
      this.leaf.updateMatrix();
      this.leaves.setMatrixAt(i,this.leaf.matrix);
    }
    this.leaves.instanceMatrix.needsUpdate=true;
    this.sun.target.position.copy(center);
    this.sun.position.set(center.x - 9, 16, center.z + 7);
    this.posts.sort((a,b) => a.distanceToSquared(center) - b.distanceToSquared(center));
    this.lamps.forEach((light,i) => light.position.copy(this.posts[i]));
    this.dust.position.set(Math.sin(time*0.34),Math.sin(time*0.84)*0.28,Math.cos(time*0.38));
  }
}
