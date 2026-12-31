import * as T from 'three';
import { Kit, group, tau } from './Kit';

export type Section = [y:number, width:number, depth:number, z?:number, x?:number];
type Point = [number,number,number];
const parts = new WeakMap<Kit,Map<string,T.BufferGeometry>>();

function shared(kit:Kit,key:string,make:()=>T.BufferGeometry) {
  let cache=parts.get(kit);
  if (!cache) { cache=new Map(); parts.set(kit,cache); }
  let shape=cache.get(key);
  if (!shape) { shape=kit.keep(make()); cache.set(key,shape); }
  return shape;
}

// Cross-sections follow the anatomical contour from bottom to top.
// The rig, inventory model and other players reuse these local-space shapes.
function surface(sections:Section[],count:number) {
  const xyz:number[]=[], uv:number[]=[], index:number[]=[];
  for (const [i,[y,rx,rz,z=0,x=0]] of sections.entries()) {
    for (let j=0;j<count;j++) {
      const a=tau*j/count;
      xyz.push(x+rx*Math.sin(a),y,z+rz*Math.cos(a));
      uv.push(j/count,i/(sections.length-1));
      if (i<sections.length-1) {
        const p=i*count+j,q=i*count+(j+1)%count;
        index.push(p,q,p+count,q,q+count,p+count);
      }
    }
  }
  const end=(sections.length-1)*count;
  for(let i=1;i<count-1;i++) index.push(0,i+1,i,end,end+i,end+i+1);
  const shape=new T.BufferGeometry();
  shape.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  shape.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  shape.setIndex(index);
  shape.computeVertexNormals();
  return shape;
}

// Sculpt the brows, eye sockets, cheekbones and bridge on a continuous skin
// surface. Vertex tints add only local warmth and occlusion under the brows.
function faceSurface(female:boolean) {
  const profile:Section[]=[
    [0.012,0.012,0.022,0.066],[0.017,0.027,0.038,0.061],
    [0.026,female?0.041:0.052,0.059,0.043],[0.044,female?0.055:0.067,0.076,0.025],
    [0.065,female?0.067:0.074,0.089,0.013],[0.087,0.08,0.095,0.004],
    [0.106,0.082,0.095,0.001],[0.129,0.081,0.096,0.001],
    [0.158,0.084,0.094,-0.003],[0.191,0.08,0.087,-0.007],[0.23,0.048,0.05,-0.012]
  ];
  const rows:Section[]=[];
  for(let i=0;i<profile.length-1;i++){
    const a=profile[i],b=profile[i+1];
    for(let n=0;n<6;n++){
      const u=n/6;
      rows.push([T.MathUtils.lerp(a[0],b[0],u),T.MathUtils.lerp(a[1],b[1],u),
        T.MathUtils.lerp(a[2],b[2],u),T.MathUtils.lerp(a[3]!,b[3]!,u)]);
    }
  }
  const geo=surface(rows,84);
  const v=geo.attributes.position;
  const tint:number[]=[];
  const g=(a:number,b:number)=>Math.exp(-a*a-b*b);
  for(let i=0;i<v.count;i++){
    const x=Math.abs(v.getX(i)),y=v.getY(i),z=v.getZ(i);
    if(z<0.044) { tint.push(1,1,1); continue; }
    const eye=g((x-0.033)/0.021,(y-0.112)/0.012);
    const brow=g((x-0.031)/0.033,(y-0.132)/0.011);
    const cheek=g((x-0.041)/0.026,(y-0.09)/0.019);
    const bridge=g(x/0.011,(y-0.104)/0.031);
    const nose=g(x/0.013,(y-0.09)/0.009);
    const lip=g(x/0.024,(y-0.064)/0.012);
    const chin=g(x/0.025,(y-0.033)/0.016);
    const shade=0.38*eye+0.18*g(x/0.019,(y-0.08)/0.004);
    const warmth=cheek*0.12+lip*0.14+nose*0.088;
    v.setZ(i,z+0.012*bridge+0.011*nose-0.007*eye+0.005*brow+0.004*cheek+0.002*lip+0.002*chin);
    tint.push(1-shade,1-shade-warmth,1-shade-warmth*0.84);
  }
  geo.setAttribute('color',new T.Float32BufferAttribute(tint,3));
  geo.computeVertexNormals();
  return geo;
}

export class Sculpture {
  constructor(private kit: Kit) {}
  face(head:T.Group,skin:string,female:boolean) {
    const geo=shared(this.kit,'face-'+female,()=>faceSurface(female));
    this.mount(head,geo,skin,'face');
  }

  private mount(parent:T.Group,shape:T.BufferGeometry,color:string,finish:string) {
    const mesh=new T.Mesh(shape,this.kit.paint(color,finish));
    mesh.castShadow=mesh.receiveShadow=true;
    parent.add(mesh);
    return mesh;
  }
  loft(parent:T.Group,color:string,sections:Section[],finish='plate',sides=16) {
    const shape=shared(this.kit,JSON.stringify([sides,sections]),()=>surface(sections,sides));
    return this.mount(parent,shape,color,finish);
  }
  curve(parent:T.Group,color:string,radius:number,points:Point[],finish='plate') {
    const shape=shared(this.kit,JSON.stringify([points,radius,finish]),()=>{
      const path=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
      const tube=new T.TubeGeometry(path,points.length*4,radius,9,false);
      if (finish==='hair') {
        const v=tube.attributes.position;
        for(let i=0;i<v.count;i++){
          const u=Math.floor(i/10)/(points.length*4);
          const center=path.getPointAt(u);
          const taper=0.02+0.98*Math.pow(Math.sin(Math.PI*u),0.48);
          v.setXYZ(i,center.x+(v.getX(i)-center.x)*taper,center.y+(v.getY(i)-center.y)*taper,
            center.z+(v.getZ(i)-center.z)*taper);
        }
        tube.computeVertexNormals();
      }
      return tube;
    });
    return this.mount(parent,shape,color,finish);
  }
  oval(parent:T.Group,color:string,x:number,y:number,z:number,w:number,h:number,d:number,finish='skin') {
    return this.kit.mesh(parent,'ball',color,x,y,z,w,h,d,finish);
  }
}

export function portrait(head:T.Group,sc:Sculpture,female:boolean,metal:string) {
  const skin=female?'#efb48e':'#c68a66';
  const hair=female?'#672217':'#352521', strands=female?'#994129':'#624335';
  sc.face(head,skin,female);
  const eyes=group(head,0,0.111,0);
  for (const s of [-1,1]) {
    sc.oval(head,skin,s*0.08,0.095,-0.003,0.034,0.053,0.031);
    sc.oval(head,'#884033',s*0.008,0.084,0.109,0.005,0.002,0.004);
    const eye=group(eyes,s*0.032,0,0.0845);
    eye.rotation.y=0.46*s;
    sc.oval(eye,'#f0e2cf',0,0,0.002,0.039,0.016,0.011);
    sc.oval(eye,'#281f24',0,0,0.007,0.016,0.015,0.004);
    sc.oval(eye,female?'#307578':'#88603a',0,0,0.008,0.013,0.014,0.004);
    sc.oval(eye,'#17141a',0,0,0.01,0.007,0.01,0.003);
    sc.oval(eye,'#fff8ec',-0.003,0.003,0.012,0.004,0.004,0.002,'crystal');
    sc.curve(eye,'#4a2924',0.0019,[[-0.021,0,0.005],[0,0.007,0.009],[0.021,0.001,0.005]],'hair');
    sc.curve(eye,skin,0.0017,[[-0.02,0,0.004],[0,-0.008,0.006],[0.02,0.001,0.004]],'skin');
    sc.curve(head,hair,female?0.0039:0.0053,[[s*0.011,0.129,0.102],[s*0.039,0.136,0.091],[s*0.062,0.13,0.067]],'hair');
    if (female) sc.oval(head,metal,s*0.087,0.059,0.002,0.014,0.032,0.013,'trim');
  }
  sc.oval(head,female?'#b7494c':'#945149',0,0.061,0.101,0.044,0.011,0.012);
  for(const s of [-1,1]) sc.curve(head,female?'#933335':'#854a44',0.003,
    [[0,0.066,0.103],[s*0.009,0.068,0.103],[s*0.024,0.064,0.098]],'hair');
  sc.curve(head,'#692f29',0.0016,[[-0.024,0.064,0.098],[0,0.063,0.108],[0.024,0.064,0.098]],'hair');
  if (!female) {
    sc.loft(head,'#3f2a23',[[0.006,0.015,0.03,0.071],[0.016,0.044,0.055,0.055],
      [0.031,0.062,0.069,0.042],[0.045,0.069,0.071,0.037],[0.055,0.071,0.062,0.037]],'hair',26);
    for (const s of [-1,1]) {
      for (let j=0;j<5;j++) {
        const x=s*(0.071+j*0.001);
        sc.curve(head,j%2?hair:'#50362a',0.006,[[x,0.116-j*0.006,0.027+j*0.005],
          [x,0.073,0.039+j*0.006],[s*0.052,0.04,0.07+j*0.004],[s*0.027,0.012,0.085]],'hair');
      }
      for(let j=0;j<3;j++) sc.curve(head,hair,0.0038,[[s*0.001,0.076-j*0.002,0.105],
        [s*0.019,0.073-j*0.002,0.103],[s*0.034,0.048+j*0.004,0.093]],'hair');
    }
    for(let i=-7;i<=7;i++) {
      const x=i*0.006,z=0.112-x*x*6;
      sc.curve(head,i%3===0?'#594236':hair,0.0046,[[x,0.055,0.101-x*x*5],
        [x*0.91,0.034,z],[x*0.67,0.005+Math.abs(x)*0.14,z-0.009]],'hair');
    }
  }
  // A swept hairline, fine locks at the temples and a separate animated ponytail.
  sc.loft(head,hair,[[0.052,0.068,0.042,-0.062],[0.14,0.092,0.083,-0.034],
    [0.176,0.093,0.108,-0.011],[0.206,0.089,0.104,-0.013],[0.239,0.068,0.083,-0.017],
    [0.256,0.033,0.039,-0.018],[0.262,0.005,0.006,-0.021]],'hair',24);
  for(let i=-6;i<=6;i++) {
    const u=i/6, x=u*0.074, h=0.262-0.051*u*u;
    sc.curve(head,i%3===0?strands:hair,0.014,[
      [x,0.159-0.02*u*u,0.096-0.043*u*u],[x*1.04,h-0.029,0.067],
      [x*0.89+(female?0.008:0.022),h+0.006,0.001],[x*0.84,h-0.025,-0.07],
      [x*0.48,0.181,-0.117]],'hair');
  }
  for(let i=0;i<9;i++) {
    const f=i/9;
    sc.curve(head,i%3===2?strands:hair,0.011,[
      [0.057-f*0.037,0.197+f*0.046,0.051],[0.024-f*0.02,0.197+f*0.052,0.092-f*0.03],
      [-0.029,0.166+f*0.055,0.096-f*0.024],[-0.068,0.139+f*0.039,0.062],
      [-0.084,0.106+f*0.031,0.025]],'hair');
  }
  const tail=group(head,0,0.204,-0.102);
  if (female) {
    sc.oval(tail,metal,0,0,-0.034,0.117,0.11,0.098,'plate');
    for (let i=-3;i<=3;i++) {
      const x=i*0.018;
      sc.curve(tail,i%2===0?hair:strands,0.023,[[0,0,-0.037],[x*0.93,0.014,-0.112],
        [x,-0.096,-0.184],[x*0.74+0.026,-0.255,-0.216],[x*0.5,-0.356+Math.abs(i)*0.027,-0.278]],'hair');
    }
    for(const s of [-1,1]) sc.curve(head,hair,0.012,[[s*0.025,0.203,0.087],[s*0.079,0.151,0.054],
      [s*0.084,0.087,0.037],[s*0.073,0.028,0.052]],'hair');
    sc.curve(head,metal,0.005,[[-0.077,0.166,0.047],[0,0.152,0.101],[0.077,0.166,0.047]],'trim');
    sc.oval(head,'#83ffdb',0,0.152,0.104,0.013,0.023,0.009,'crystal');
  }
  return {eyes,tail};
}
