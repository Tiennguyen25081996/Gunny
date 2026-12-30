import type { RoomClient } from '../network/RoomClient';
import { PlayerStore } from '../systems/PlayerStore';
import type { FieldView } from './field/FieldView';

// Three.js and the field styles are downloaded only when the gate opens.
export class BattlefieldUI {
  private view?: FieldView;
  private waiting?: HTMLButtonElement;
  private nextRetry = 0;

  constructor(private readonly client: RoomClient, private readonly exit: () => void) {}

  enter() {
    const host = document.getElementById('game-container')!;
    const waiting = this.waiting = document.createElement('button');
    waiting.style.cssText = 'position:absolute;padding:16px;color:#ffecb7;background:#18192c;border:1px solid #ddad69;border-radius:8px;cursor:pointer';
    waiting.textContent = 'Đang mở Chiến trường…  •  Quay lại Map';
    waiting.onclick = this.exit;
    host.append(waiting);
    void import('./field/FieldView').then(({ FieldView }) => {
      if (this.waiting !== waiting) return;
      this.view = new FieldView(host, this.client, () => PlayerStore.getInstance().profile.gold, this.exit);
      waiting.remove();
      this.waiting = undefined;
      this.client.enterTown('field');
    }).catch(error => {
      console.error(error);
      waiting.textContent = 'Không thể mở cảnh 3D. Kiểm tra WebGL 2 và kết nối.  •  Quay lại Map';
    });
  }

  get inBag() { return !!this.view?.inBag; }

  key(code: string) { this.view?.key(code); }

  tick(dt: number, keys: ReadonlySet<string>) {
    if (!this.view) return;
    if (this.client.status === 'disconnected' && Date.now() > this.nextRetry) {
      this.nextRetry = Date.now() + 3200;
      this.client.connect();
    }
    this.view.tick(dt, keys);
  }

  leave() {
    if (!this.waiting && !this.view) return;
    this.waiting?.remove();
    this.waiting = undefined;
    this.view?.dispose();
    this.view = undefined;
    if (this.client.townZone === 'field') this.client.leaveTown();
  }
}
