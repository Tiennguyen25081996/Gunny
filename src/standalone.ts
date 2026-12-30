import { Battlefield } from '../server/battlefield.mjs';
import { FieldView, type FieldConnection } from './ui/field/FieldView';
import type { FieldProgress } from '../shared/fieldRules.mjs';

type Save = {gold:number;battlefield?:FieldProgress};
const slot = 'valley.local.v1';
const host = document.getElementById('game-container')!;
let save: Save = { gold:0 };
try {
  const raw = localStorage.getItem(slot);
  if (raw) save = JSON.parse(raw) as Save;
} catch { /* Private browsing can disable storage. */ }

const connection: FieldConnection = {
  playerId:'solo',
  townPlayers:new Map([['solo',{name:'Hiệp sĩ'}]]),
  townSpeech:new Map(),
  fieldEffects:[],
  send(msg) { game.handle('solo',msg); }
};
const game = new Battlefield({
  authStore: {
    getAccountById:()=>save,
    commitWallet(_account,next) {
      save = next;
      try { localStorage.setItem(slot,JSON.stringify(save)); }
      catch { document.getElementById('save-warning')!.hidden = false; }
      return true;
    }
  },
  walletSnapshot:()=>({gold:save.gold}),
  sendTo(_id,msg) {
    if (msg.type === 'field_state') connection.fieldState = msg.state;
    if (msg.type === 'field_fx' && connection.fieldEffects.length < 96) connection.fieldEffects.push(msg.fx);
    if (msg.type === 'field_progress') {
      connection.fieldProgress = msg.progress;
      if (msg.message) connection.fieldNotice = { text:msg.message,until:Date.now()+2700 };
    }
  }
});

function start() {
  const view = new FieldView(host,connection,()=>save.gold);
  const keys = new Set<string>();
  const events = new AbortController();
  window.addEventListener('keydown',e=>{
    if (['Space','Tab','ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.code)) e.preventDefault();
    keys.add(e.code);
    if (!e.repeat) view.key(e.code);
  },{signal:events.signal});
  window.addEventListener('keyup',e=>keys.delete(e.code),{signal:events.signal});
  window.addEventListener('blur',()=>keys.clear(),{signal:events.signal});
  game.join({id:'solo'});
  let last = performance.now();
  let frame = requestAnimationFrame(draw);
  function draw(time:number) {
    view.tick(Math.min(0.08,(time-last)/1000),keys);
    last = time;
    frame = requestAnimationFrame(draw);
  }
  window.addEventListener('pagehide',()=>{
    cancelAnimationFrame(frame);
    events.abort();
    game.leave('solo');
    view.dispose();
  },{once:true});
}

window.addEventListener('pageshow',e=>{
  if (e.persisted) start();
});
try { start(); } catch (error) {
  host.textContent = 'Không thể mở Chiến trường. Hãy bật WebGL 2 và tăng tốc phần cứng trong trình duyệt.';
  console.error(error);
}
