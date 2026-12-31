import * as T from 'three';
import type { Outfit } from '../../network/roomProtocol';
import { Actor } from './Actor';
import { sameOutfit } from './Armory';
import { Kit } from './Kit';

// The background is independent of the camera, with warm bounce below and
// cool light behind the shoulders. It carries no specular lighting information.
function backdrop(kit:Kit) {
  const c=document.createElement('canvas');
  c.width=512; c.height=720;
  const g=c.getContext('2d')!;
  const glow=g.createRadialGradient(236,275,10,240,284,445);
  glow.addColorStop(0,'#65768c');
  glow.addColorStop(0.49,'#293449');
  glow.addColorStop(1,'#090c16');
  g.fillStyle=glow;g.fillRect(0,0,c.width,c.height);
  const bounce=g.createRadialGradient(196,675,0,216,713,312);
  bounce.addColorStop(0,'#bc834658');bounce.addColorStop(1,'#b77e3a00');
  g.fillStyle=bounce;g.fillRect(0,0,c.width,c.height);
  const texture=kit.keep(new T.CanvasTexture(c));
  texture.colorSpace=T.SRGBColorSpace;
  return texture;
}

// A broad ambient shadow and two tighter patches anchored to the boot soles.
function footShadow(kit:Kit) {
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=256;
  const g=canvas.getContext('2d')!;
  function shadow(x:number,y:number,w:number,h:number,strength:number) {
    g.save(); g.translate(x,y);g.scale(w,h);
    const falloff=g.createRadialGradient(0,0,0,0,0,1);
    falloff.addColorStop(0,'rgba(0,0,0,'+strength+')');
    falloff.addColorStop(1,'rgba(0,0,0,0)');
    g.fillStyle=falloff;g.fillRect(-1,-1,2,2);g.restore();
  }
  shadow(128,129,120,97,0.86);
  shadow(86,120,31,59,1);shadow(170,145,31,59,1);
  const mesh=new T.Mesh(kit.keep(new T.PlaneGeometry(1.72,1.72)),kit.keep(new T.MeshBasicMaterial({
    map:kit.keep(new T.CanvasTexture(canvas)),transparent:true,depthWrite:false,toneMapped:false
  })));
  mesh.rotation.x=-Math.PI/2;
  mesh.position.y=-0.004;
  return mesh;
}

// Reuse the field's WebGL context and pooled materials. Render the portrait into
// a corner of the framebuffer before the main scene clears it for this frame.
export class DressingRoom {
  private readonly scene = new T.Scene();
  private readonly camera = new T.PerspectiveCamera(38,1,0.05,35);
  private readonly contact:T.Mesh;
  private actor?: Actor;
  private yaw = 0.26;
  private close=false;
  private zoomFactor=0;
  private drag?: { id:number; x:number };
  private last = -1;
  private readonly ctx: CanvasRenderingContext2D;

  constructor(private readonly canvas: HTMLCanvasElement, private kit:Kit) {
    this.ctx = canvas.getContext('2d',{alpha:false})!;
    this.scene.background = backdrop(kit);
    const key=new T.DirectionalLight(0xffddba,2.05);
    key.position.set(-3.8,5.3,4.9);
    const fill=new T.DirectionalLight(0xc0dcff,0.91);
    fill.position.set(4.4,2.5,3.1);
    const rim=new T.DirectionalLight(0xc4e4ff,3.65);
    rim.position.set(2.5,3.2,-4.3);
    this.scene.add(key,fill,rim,new T.HemisphereLight(0xd9ebff,0xc48e78,0.45));
    this.scene.environmentIntensity=0.54;
    this.scene.environmentRotation.y=0.72;

    const base=(top:number,bottom:number,h:number,y:number,color:string,finish:string)=>{
      const geo=kit.keep(new T.CylinderGeometry(top,bottom,h,80));
      const mesh=new T.Mesh(geo,kit.paint(color,finish));
      mesh.position.y=y;
      this.scene.add(mesh);
    };
    base(0.94,1.02,0.098,-0.15,'#192637','plate');
    base(0.964,0.964,0.023,-0.089,'#aa8856','trim');
    base(0.89,0.966,0.075,-0.045,'#344055','plate');
    const ring=new T.Mesh(kit.keep(new T.TorusGeometry(0.831,0.008,8,96)),
      kit.light('#ffc689',0.66));
    ring.rotation.x=-Math.PI/2;
    ring.position.y=-0.003;
    this.scene.add(ring);
    this.contact=footShadow(kit);
    this.scene.add(this.contact);
    canvas.onpointerdown = e=>{
      if (!e.isPrimary) return;
      canvas.setPointerCapture(e.pointerId);
      this.drag={id:e.pointerId,x:e.clientX};
    };
    canvas.onpointermove = e=>{
      if (this.drag?.id !== e.pointerId) return;
      this.yaw += (e.clientX-this.drag.x)*Math.PI*2/Math.max(1,canvas.clientWidth);
      this.drag.x=e.clientX;
    };
    canvas.onlostpointercapture = ()=>{this.drag=undefined;};
    canvas.onkeydown=e=>{
      if (e.code==='ArrowLeft'||e.code==='ArrowRight') {
        e.preventDefault();
        e.stopPropagation();
        this.yaw += e.code==='ArrowLeft'?-0.32:0.32;
      }
    };
  }

  zoom() {
    this.close=!this.close;
    this.last=-1;
    return this.close;
  }

  render(renderer:T.WebGLRenderer,outfit:Outfit,t:number,reduced:boolean) {
    const {canvas} = this;
    this.scene.environment ??= this.kit.environment(renderer);
    if (!this.actor || !sameOutfit(this.actor.outfit,outfit)) {
      this.actor?.remove();
      this.actor = new Actor(this.scene,this.kit,-1,true,outfit,true);
      this.last = -1;
    }
    if (!this.drag && t-this.last<1/30) return;
    const w=canvas.clientWidth, h=canvas.clientHeight;
    if (!w || !h) return;
    const ratio=Math.min(1.6,renderer.domElement.width/w,renderer.domElement.height/h);
    const width=Math.round(w*ratio),height=Math.round(h*ratio);
    if (canvas.width!==width || canvas.height!==height) {
      canvas.width=width; canvas.height=height;
    }
    const dt = this.last<0 ? 1/30 : Math.min(0.1,t-this.last);
    this.last=t;
    const box=this.actor.displayBounds;
    const height3D=box.max.y-box.min.y;
    const radius=Math.max(box.max.x-box.min.x,box.max.z-box.min.z)*0.5;
    const target=this.close ? 1 : 0;
    this.zoomFactor=reduced ? target : T.MathUtils.damp(this.zoomFactor,target,10,dt);
    const z=this.zoomFactor;
    this.camera.aspect=w/h;
    const full=Math.max(height3D*0.702,(radius+height3D*0.29)*h/w);
    const detail=Math.max(height3D*0.256,radius*1.13*h/w);
    const half=T.MathUtils.lerp(full,detail,z);
    const focus=box.min.y+height3D*T.MathUtils.lerp(0.477,0.816,z);
    const distance=half / Math.tan(T.MathUtils.degToRad(this.camera.fov/2));
    const pitch=T.MathUtils.lerp(0.126,0.028,z);
    this.camera.position.set(0,focus+distance*Math.sin(pitch),distance*Math.cos(pitch));
    this.camera.lookAt(0,focus,0);
    this.camera.updateProjectionMatrix();
    const yaw=this.yaw+(reduced?0:Math.sin(t*0.71)*0.08);
    this.actor.update({id:'preview', x:0,y:0,yaw,hp:1,maxHp:1,dashing:false,level:1,revive:0,...outfit},dt,t,reduced);
    this.actor.root.rotation.y=yaw;
    this.contact.rotation.z=yaw;
    const scale=renderer.getPixelRatio();
    const bounds=new T.Vector4(0,0,width/scale,height/scale);
    const previous = renderer.getViewport(new T.Vector4());
    const clip = renderer.getScissor(new T.Vector4());
    const clipped = renderer.getScissorTest();
    renderer.setViewport(bounds);
    renderer.setScissor(bounds);
    renderer.setScissorTest(true);
    // Use the field renderer's ACESFilmicToneMapping and sRGB output.
    try {
      renderer.render(this.scene,this.camera);
      this.ctx.drawImage(renderer.domElement,0,renderer.domElement.height-height,width,height,0,0,width,height);
    } finally {
      renderer.setViewport(previous);
      renderer.setScissor(clip);
      renderer.setScissorTest(clipped);
    }
  }

  dispose() {
    this.actor?.remove();
    this.scene.clear();
    this.canvas.width=this.canvas.height=1;
  }
}
