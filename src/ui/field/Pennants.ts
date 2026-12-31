import * as T from 'three';
import { Kit } from './Kit';

// Paint the heraldry once. All pennants of the same color share this fabric.
function fabric(kit:Kit, color:string) {
  const canvas=document.createElement('canvas');
  canvas.width=192;
  canvas.height=320;
  const g=canvas.getContext('2d')!;
  const dye=g.createLinearGradient(0,0,0,320);
  dye.addColorStop(0,color);
  dye.addColorStop(0.75,color);
  dye.addColorStop(1,'#341727');
  g.fillStyle=dye;
  g.beginPath();
  g.moveTo(0,0);g.lineTo(192,0);g.lineTo(192,320);g.lineTo(96,256);g.lineTo(0,320);
  g.closePath();g.fill();g.clip();
  g.lineWidth=7;g.strokeStyle='#fec465';
  g.strokeRect(10,6,172,335);
  g.fillStyle='#ffdf88';
  g.beginPath();g.moveTo(96,46);
  for (const [x,y] of [[116,113],[172,130],[116,147],[96,222],[76,147],[20,130],[76,113]]) g.lineTo(x,y);
  g.closePath();g.fill();
  g.fillStyle=color;
  g.beginPath();g.arc(96,130,19,0,Math.PI*2);g.fill();
  g.beginPath();g.moveTo(0,291);g.lineTo(96,229);g.lineTo(192,291);g.stroke();
  const map=kit.keep(new T.CanvasTexture(canvas));
  map.colorSpace=T.SRGBColorSpace;
  return kit.keep(new T.MeshStandardMaterial({map,side:T.DoubleSide,alphaTest:0.5,roughness:0.91}));
}

export class Pennants {
  private readonly panels:T.PlaneGeometry[]=[];

  constructor(scene:T.Scene,kit:Kit) {
    const fabrics=[fabric(kit,'#bc2540'),fabric(kit,'#007d88')];
    for (const [x,z,team] of [[26.6,16,0],[44.4,15,1],[11,13,0],[52,8,1],[57,32,1],[13,34,0],[32.6,36,0]]) {
      const m=kit.mesh.bind(kit,scene);
      m('taper','#716357',x,0.27,z,0.65,0.54,0.65);
      m('post','#613827',x,1.77,z,0.115,3.42,0.115);
      m('gem','#ffc471',x,3.61,z,0.25,0.58,0.25,'metal');
      m('post','#efb05b',x,3.22,z,0.096,1.55,0.096,'metal').rotation.z=Math.PI/2;
      for (const s of [-1,1]) m('gem','#ffdb7b',x+s*0.75,3.22,z,0.22,0.23,0.18,'metal');
      const cloth=kit.keep(new T.PlaneGeometry(1.19,1.98,10,12));
      (cloth.attributes.position as T.BufferAttribute).setUsage(T.DynamicDrawUsage);
      const flag=new T.Mesh(cloth,fabrics[team]);
      flag.position.set(x,2.21,z+0.091);
      flag.castShadow=true;
      scene.add(flag);
      this.panels.push(cloth);
    }
  }

  update(time:number) {
    for (const [n,geometry] of this.panels.entries()) {
      const vertices=geometry.attributes.position;
      for (let i=0;i<vertices.count;i++) {
        const u=(i%11)/10, v=Math.floor(i/11)/12;
        const wave = Math.sin(time*3.34-v*5+u*4+n);
        vertices.setXYZ(i,(u-0.5)*1.19+v*v*(0.24+wave*0.14),
          (0.5-v)*1.98+v*v*wave*0.093,0.028*Math.sin(u*23)+v*(0.24+wave*0.18));
      }
      vertices.needsUpdate=true;
      geometry.computeVertexNormals();
    }
  }
}
