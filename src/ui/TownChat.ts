import type { RoomClient } from '../network/RoomClient';

// A native input keeps Vietnamese IME, mobile keyboards and screen readers usable.
export class TownChat {
  private readonly form = document.querySelector<HTMLFormElement>('#town-chat')!;
  private readonly input = this.form.querySelector('input')!;
  private readonly toggle = this.form.querySelector('button')!;
  private readonly submit = this.form.querySelector<HTMLButtonElement>('button[type=submit]')!;
  private readonly log = this.form.querySelector<HTMLElement>('[role=log]')!;
  private last?: object;
  private zone: RoomClient['townZone'] = null;

  constructor(private readonly client: RoomClient) {
    this.form.addEventListener('submit', e => {
      e.preventDefault();
      if (this.client.sayInTown(this.input.value)) this.input.value = '';
      this.input.focus();
    });
    this.toggle.addEventListener('click', () => this.expand(!!this.log.hidden));
    this.input.addEventListener('focus', () => this.expand(true));
    this.form.addEventListener('focusout', e => {
      if (!this.form.contains(e.relatedTarget as Node | null)) this.expand(false);
    });
    this.form.addEventListener('keydown', e => {
      if (e.key === 'Escape' && !e.isComposing) {
        this.expand(false);
        (e.target as HTMLElement).blur();
      }
      e.stopPropagation();
    });
  }

  private expand(open: boolean) {
    this.log.hidden = !open;
    this.toggle.textContent = open ? '▾' : '▴';
    this.toggle.setAttribute('aria-expanded', String(open));
    if (open) this.log.scrollTop = this.log.scrollHeight;
  }

  public focus() {
    if (!this.form.hidden) this.input.focus();
  }

  public sync(visible: boolean) {
    if (this.client.townZone !== this.zone) {
      this.zone = this.client.townZone;
      this.input.value = '';
      this.last = undefined;
      this.log.replaceChildren();
      this.expand(false);
    }
    const show = visible && !!this.zone;
    if (this.form.hidden === show) {
      this.form.hidden = !show;
      this.expand(false);
    }
    if (!show) return;
    const online = this.client.townPlayers.size > 0;
    if (this.input.disabled === online) this.input.disabled = !online;
    const placeholder = online ? 'Chat khu vực  [Enter]' : 'Chờ kết nối…';
    if (this.input.placeholder !== placeholder) this.input.placeholder = placeholder;
    const canSend = this.client.canSayInTown();
    if (this.submit.disabled === canSend) this.submit.disabled = !canSend;
    const messages = this.client.townMessages;
    if (this.last === messages.at(-1)) return;
    this.last = messages.at(-1);
    const atBottom = this.log.scrollHeight - this.log.scrollTop - this.log.clientHeight < 28;
    this.log.replaceChildren(...messages.map(m => {
      const row = document.createElement('div');
      const name = document.createElement('b');
      name.textContent = m.name + '  ';
      row.append(name, m.text);
      return row;
    }));
    if (atBottom) this.log.scrollTop = this.log.scrollHeight;
    if (this.log.hidden) this.toggle.textContent = '•';
  }
}
