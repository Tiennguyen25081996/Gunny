import * as T from 'three';
import type { Outfit } from '../../network/roomProtocol';
import { armorStyle, shieldModel, swordModel } from './Armory';
import { Kit, group } from './Kit';
import { portrait, Sculpture, type Section } from './Sculpture';

const leather='#502c21', boot='#31232a', coat='#202535', rim='#ba8556';
export class Warrior {
  private readonly trunk:T.Group;
  private readonly head:T.Group;
  private readonly cape:T.Group;
  private readonly face:ReturnType<typeof portrait>;
  private readonly arms:T.Group[]=[];
  private readonly elbows:T.Group[]=[];
  private readonly legs:T.Group[]=[];
  private readonly knees:T.Group[]=[];
  private readonly blade:T.Group;
  private readonly female:boolean;
  private pace=0;

  constructor(private root:T.Group,kit:Kit,outfit:Outfit) {
    const female=this.female=outfit.character==='female';
    const tier=outfit.armorTier;
    const {steel,edge,cloth,jewel}=armorStyle(tier,outfit.armorStyle);
    const skin=female?'#eab287':'#ce926c';
    const sc=new Sculpture(kit);
    const m=kit.mesh.bind(kit);
    // Build in metres first. The same rig fits the world and the portrait viewport.
    root.scale.setScalar(female?1.49:1.54);
    const torso=this.trunk=group(root,0,0.935,0);
    const shoulder=female?0.182:0.213, waist=female?0.134:0.167;
    const hip=female?0.179:0.174;
    const chest=female?0.178:0.204;
    this.head=group(torso,0,0.628,0.018);
    this.head.scale.setScalar(female?1.13:1.098);
    this.face=portrait(this.head,sc,female,edge);
    sc.loft(torso,skin,[[0.536,0.077,0.071],[0.605,female?0.049:0.059,0.056],
      [0.661,female?0.046:0.054,0.056,0.002],[0.702,0.055,0.059,0.007]],'skin');

    // Breastplate with a continuous rolled lip. Mount all decoration on the
    // measured front surface instead of routing straps through the collar.
    sc.loft(torso,coat,[[-0.1,hip,0.113],[0.08,hip,0.134],[0.21,waist,0.11],
      [0.43,chest-0.012,0.126],[0.514,shoulder,0.109],[0.568,0.104,0.076]],'woven');
    const shell:Section[]=[
      [0.209,waist,0.114],[0.267,waist+0.011,0.131],[0.343,chest-0.009,0.148,0.009],
      [0.419,chest,0.166,0.016],[0.491,chest+0.006,0.154,0.008],
      [0.547,chest-0.015,0.123,0.004],[0.56,0.122,0.103],[0.566,0.113,0.098]
    ];
    sc.loft(torso,steel,shell,'plate',40);
    const mount=(x:number,y:number):[number,number,number]=>{
      const i=shell.findIndex(row=>row[0]>=y);
      const a=shell[i-1],b=shell[i];
      const u=(y-a[0])/(b[0]-a[0]);
      const rx=T.MathUtils.lerp(a[1],b[1],u),rz=T.MathUtils.lerp(a[2],b[2],u);
      const offset=T.MathUtils.lerp(a[3]??0,b[3]??0,u);
      return [x,y,offset+rz*Math.sqrt(Math.max(0,1-(x/rx)**2))+0.002];
    };
    for (let i=0;i<3;i++) {
      const y=0.131+i*0.05,r=waist+i*0.006;
      sc.loft(torso,steel,[[y,r+0.009,0.127],[y+0.063,r,0.12]]);
      sc.loft(torso,edge,[[y,r+0.011,0.129],[y+0.008,r+0.01,0.129]]);
    }
    sc.loft(torso,leather,[[0.061,hip+0.015,0.153],[0.149,waist+0.027,0.14]],'leather');
    m(torso,'box',edge,0,0.104,0.15,0.1,0.071,0.025,'plate');
    m(torso,'box',leather,0,0.104,0.166,0.078,0.049,0.013,'leather');
    m(torso,'gem',edge,0,0.104,0.18,0.035,0.046,0.017,'plate');
    sc.loft(torso,cloth,[[-0.229,0.084,0.022,0.139],[-0.131,0.112,0.03,0.14],
      [0.069,0.125,0.036,0.105]],'woven');
    sc.loft(torso,edge,[[-0.223,0.086,0.024,0.14],[-0.207,0.091,0.024,0.14]]);
    // Padded inner collar sits inside a low, bevelled gorget.
    sc.loft(torso,cloth,[[0.561,0.095,0.086],[0.587,0.102,0.087],
      [0.611,0.091,0.077],[0.618,0.081,0.073],[0.622,0.069,0.062]],'woven',24);
    sc.loft(torso,steel,[[0.542,0.128,0.118],[0.554,0.144,0.123],
      [0.591,0.11,0.098],[0.596,0.103,0.091]],'plate',32);
    sc.loft(torso,edge,[[0.585,0.119,0.106],[0.591,0.114,0.101],[0.596,0.105,0.094]],'trim',32);
    for (const s of [-1,1]) {
      const x=s*chest;
      sc.curve(torso,edge,0.0055,[mount(0,0.289),mount(x*0.24,0.326),mount(x*0.5,0.369),
        mount(x*0.69,0.428),mount(x*0.76,0.497)],'trim');
      sc.curve(torso,edge,0.0035,[mount(0,0.326),mount(x*0.21,0.359),mount(x*0.44,0.394),
        mount(x*0.59,0.438),mount(x*0.67,0.501)],'trim');
      sc.curve(torso,edge,0.007,[mount(0,0.44),mount(x*0.24,0.469),mount(x*0.42,0.493),
        mount(x*0.61,0.512)],'trim');
      const clasp=mount(x*0.61,0.512);
      sc.oval(torso,edge,...clasp,0.038,0.038,0.022,'trim');
      const skirt=group(torso,s*(hip-0.026),0.067,0);
      skirt.rotation.z=s*0.226;
      for(let j=0;j<3;j++){
        const y=-0.175+j*0.061;
        sc.loft(skirt,steel,[[y,0.079,0.148],[y+0.078,0.069,0.131]]);
        sc.loft(skirt,j===0?edge:rim,[[y,0.081,0.149],[y+0.011,0.08,0.148]]);
      }
    }
    m(torso,'gem',edge,0,0.43,0.184,0.094,0.135,0.056,'trim');
    m(torso,'gem',jewel,0,0.43,0.205,0.052,0.089,0.03,'crystal');

    this.cape=group(torso,0,0.565,-0.146);
    m(this.cape,'cloak',cloth,0,-0.615,-0.094,0.635,1.24,0.62,'woven');
    m(this.cape,'cloak',edge,0,-1.173,-0.161,0.771,0.024,0.62,'woven');
    m(this.cape,'gem',edge,0,-0.42,-0.158,0.236,0.404,0.042,'plate');

    for (const s of [-1,1]) {
      const leg=group(root,s*(female?0.098:0.106),0.925,0);
      const knee=group(leg,0,-0.431,0.012);
      this.legs.push(leg);this.knees.push(knee);
      sc.loft(leg,coat,[[-0.46,0.067,0.071],[-0.38,0.073,0.083],[-0.24,0.092,0.102],
        [-0.096,0.104,0.118],[0,0.087,0.095]],'woven');
      sc.loft(leg,leather,[[-0.298,0.092,0.101],[-0.256,0.095,0.109]],'leather');
      sc.oval(knee,steel,0,-0.011,0.048,0.159,0.172,0.128,'plate');
      m(knee,'gem',edge,0,-0.013,0.111,0.074,0.114,0.027,'plate');
      sc.loft(knee,boot,[[-0.438,0.066,0.082],[-0.33,0.054,0.067,-0.01],
        [-0.16,0.083,0.097,-0.022],[-0.063,0.077,0.081],[0,0.064,0.064]],'leather');
      sc.loft(knee,steel,[[-0.351,0.054,0.036,0.039],[-0.221,0.074,0.05,0.035],[-0.078,0.084,0.054,0.035]]);
      for (const y of [-0.321,-0.11]) {
        const r=y< -0.2?0.066:0.085;
        sc.loft(knee,edge,[[y,r,r+0.014],[y+0.018,r+0.002,r+0.016]]);
      }
      sc.loft(knee,boot,[[-0.486,0.071,0.131,0.051],[-0.451,0.076,0.138,0.056],
        [-0.412,0.069,0.121,0.048],[-0.374,0.057,0.077,0]],'leather');
      sc.loft(knee,'#18181b',[[-0.496,0.075,0.138,0.057],[-0.474,0.077,0.139,0.057]],'leather');

      const arm=group(torso,s*shoulder,0.5,0);
      const elbow=group(arm,0,-0.297,0);
      this.arms.push(arm);this.elbows.push(elbow);
      const radius=female?0.066:0.079;
      sc.loft(arm,coat,[[-0.328,0.056,0.062],[-0.191,radius,0.085],[-0.073,radius+0.013,0.09],[0,0.067,0.07]],'woven');
      // Each overlapping lame tapers toward the neck and flares over the arm.
      // The bevel and lip follow the same cross-section so they stay aligned.
      const pad=group(arm,s*0.021,0.002,0);
      pad.scale.setScalar(female?0.84:0.94);
      pad.rotation.z=-s*0.21;
      const layers = [
        { y:-0.147, rx:0.102, rz:0.113, h:0.086 },
        { y:-0.089, rx:0.114, rz:0.127, h:0.081 },
        { y:-0.028, rx:0.124, rz:0.137, h:0.112 }
      ];
      for(const [i,{y,rx,rz,h}] of layers.entries()) {
        const top=i===2;
        const dx=top ? -s*0.031 : -s*0.008;
        sc.loft(pad,steel,[
          [y,rx-0.009,rz-0.008], [y+0.008,rx,rz], [y+0.019,rx,rz],
          [y+h*0.72,rx-0.017,rz-0.015,0,dx*0.5],
          [y+h*0.94,rx-(top?0.05:0.023),rz-(top?0.061:0.028),0,dx],
          [y+h,rx-(top?0.061:0.031),rz-(top?0.074:0.036),0,dx]
        ],'plate',10);
        sc.loft(pad,edge,[[y+0.001,rx-0.006,rz-0.005],[y+0.007,rx+0.002,rz+0.002],
          [y+0.014,rx+0.002,rz+0.002],[y+0.016,rx,rz]],'trim',10);
        for (const j of [-1,1]) {
          sc.oval(pad,edge,j*rx*0.56,y+0.031,rz*0.79,0.014,0.014,0.011,'trim');
        }
      }
      // Inlaid rank badges sit on the outside face, below the shoulder ridge.
      for(let i=0;i<=tier;i++) {
        m(pad,'gem',edge,s*0.117,0.011,-0.043+i*0.028,0.015,0.041,0.018,'trim');
      }
      sc.oval(elbow,leather,0,0,0,0.133,0.138,0.135,'leather');
      sc.loft(elbow,steel,[[-0.262,0.05,0.052],[-0.214,0.052,0.06],[-0.079,0.075,0.077],[-0.042,0.072,0.079]]);
      for(const y of [-0.256,-0.066]){
        const r=y< -0.2?0.056:0.079;
        sc.loft(elbow,edge,[[y,r,r],[y+0.018,r+0.001,r+0.003]]);
      }
      sc.oval(elbow,leather,0,-0.297,0.014,0.097,0.139,0.109,'leather');
      for(let j=0;j<4;j++) sc.oval(elbow,boot,-s*0.026,-0.259-j*0.023,0.048,0.048,0.026,0.059,'leather');
      if (s<0) {
        // Attach the grip to the forearm. Offset the shield along its normal
        // so its rear face stays clear of the hand through the elbow swing.
        const grip=group(elbow,-0.063,-0.263,0.053);
        grip.rotation.set(0.84,-0.46,0.1);
        m(grip,'box',leather,0,0,0.043,0.051,0.094,0.166,'leather');
        const shield=group(grip,0,0,0.145);
        shield.scale.setScalar(female?0.45:0.5);
        shieldModel(shield,kit,tier);
      }
    }
    this.blade=group(this.elbows[1],0,-0.299,0.035);
    this.blade.scale.set(0.355,0.563,0.37);
    swordModel(this.blade,kit,outfit.weaponTier);
  }

  pose(dt:number,time:number,phase:number,running:boolean,breath:number,lean:number,
    slash:number,cast:number,turn:number,a:number,recoil:number,down:number,reduced:boolean) {
    this.pace = reduced?0:T.MathUtils.damp(this.pace,running?1:0,14,dt);
    const step=Math.sin(phase)*this.pace;
    const swing=slash*(1.6-a*3.5)*turn;
    const twist=this.female?0.119:0.093;
    this.root.rotation.set(0,0,down*1.51);
    this.root.position.y=0.027*Math.abs(step)+down*0.43;
    this.trunk.position.y=0.935+breath*0.005;
    this.trunk.rotation.set(lean*0.5+slash*0.19-cast*0.083-recoil*0.32,
      -0.15-step*0.22+swing-cast*0.53,step*0.039+slash*0.11*turn);
    this.head.rotation.set(-this.trunk.rotation.x*0.6+breath*0.025,0.02-this.trunk.rotation.y*0.43,-step*0.033);
    this.face.eyes.scale.y = reduced?1:1-0.96*Math.max(0,1-Math.abs(time%4.6-3.3)*12);
    this.face.tail.rotation.set(lean*0.29+breath*0.043,step*0.27+swing*0.34,breath*0.058);
    this.cape.rotation.x=0.22+0.08*breath+this.pace*0.31+lean*0.26+cast*0.27;
    this.cape.rotation.z=step*0.081+swing*0.24;
    for(let i=0;i<2;i++){
      const side=i===0?-1:1;
      const push=Math.max(0,-Math.cos(phase)*side)*this.pace;
      const knee=0.086+push*0.93+lean*0.28;
      this.legs[i].rotation.set(step*side*0.55-knee*0.4-side*0.092,side*twist,side*(0.102-0.038*this.pace));
      this.knees[i].rotation.x=knee;
      this.arms[i].rotation.x=0.113-side*step*0.47-(i?slash*1.13+cast*1.35:recoil*0.49+cast*0.66);
      this.arms[i].rotation.z=side*(0.18+0.04*breath+0.36*slash+0.19*cast);
      this.arms[i].rotation.y=(i?1:-1)*0.08+(i?swing*0.98:0);
      this.elbows[i].rotation.x=(i?-0.58:-0.92)-this.pace*0.31+slash*0.21;
    }
    this.blade.rotation.set(0.85+slash*1.41+cast*0.49,-swing,-0.68+swing*0.94);
  }
}
