import { FIELD, RARITIES } from '../../../shared/fieldRules.mjs';
import type { FieldPoint, FieldState, Fighter } from '../../network/roomProtocol';

// Render from the same ground texture as the arena. Only draw the small 2D
// overlay when a new server snapshot arrives, not on every animation frame.
export class FieldMap {
  private readonly context: CanvasRenderingContext2D;
  private last?:FieldState;

  constructor(private readonly button:HTMLButtonElement, private readonly terrain:HTMLCanvasElement) {
    this.context=button.querySelector('canvas')!.getContext('2d')!;
  }

  toggle() {
    const expanded=this.button.getAttribute('aria-expanded')!=='true';
    this.button.setAttribute('aria-expanded',String(expanded));
    this.button.title=expanded ? 'Thu nhỏ [M]' : 'Bản đồ chiến trường [M]';
    this.last=undefined;
  }

  draw(state:FieldState,me:Fighter) {
    if (this.last===state) return;
    this.last=state;
    const g=this.context, map=g.canvas;
    const full=this.button.getAttribute('aria-expanded')==='true';
    const w=full ? 720 : 288, h=full ? 420 : 288;
    if (map.width!==w || map.height!==h) { map.width=w; map.height=h; }
    const scale=full ? w/FIELD.width : w/1460;
    const x=full ? 0 : w/2-me.x*scale, y=full ? 0 : h/2-me.y*scale;
    g.fillStyle='#101622';
    g.fillRect(0,0,w,h);
    g.globalAlpha=0.66;
    g.drawImage(this.terrain,x,y,FIELD.width*scale,FIELD.height*scale);
    g.globalAlpha=1;
    g.strokeStyle='#d7b979';
    g.lineWidth=2;
    g.strokeRect(x+140*scale,y+140*scale,(FIELD.width-280)*scale,(FIELD.height-280)*scale);
    const mark=(p:FieldPoint,r:number,color:string,shape:'circle'|'gem'|'arrow'='circle',angle=0)=>{
      let px=x+p.x*scale, py=y+p.y*scale;
      if (!full && Math.hypot(px-w/2,py-h/2)>w/2-17) {
        if (r<9) return;
        const a=Math.atan2(py-h/2,px-w/2);
        px=w/2+Math.cos(a)*(w/2-17);
        py=h/2+Math.sin(a)*(h/2-17);
      }
      g.save(); g.translate(px,py); g.rotate(angle);
      g.fillStyle=color; g.strokeStyle='#160d13'; g.lineWidth=2.5;
      g.beginPath();
      if (shape==='circle') g.arc(0,0,r,0,2*Math.PI);
      else if (shape==='gem') {
        g.moveTo(0,-r);g.lineTo(r*.82,0);g.lineTo(0,r);g.lineTo(-r*.82,0);g.closePath();
      } else {
        g.moveTo(0,r);g.lineTo(-r*.74,-r*.78);g.lineTo(0,-r*.43);g.lineTo(r*.74,-r*.78);g.closePath();
      }
      g.fill();g.stroke();g.restore();
    };
    for (const m of state.mobs) {
      if (!m.hp) continue;
      if (m.kind===2) mark(m,14,'#ff682c','gem');
      else mark(m,m.kind===1 ? 6 : 5,'#ff6753');
    }
    for (const drop of state.drops) {
      if (drop.type!=='gold') mark(drop,8,RARITIES[drop.rarity].color,'gem');
    }
    for (const p of state.players) if (p.id!==me.id) mark(p,9,p.hp?'#65fada':'#a19e9c');
    mark(me,14,'#fff4be','arrow',-me.yaw);
  }
}
