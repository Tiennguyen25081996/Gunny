export class InputManager {
  private keys: Set<string> = new Set();
  public onSpaceDown?: () => void;
  public onSpaceUp?: () => void;
  public onSkipTurn?: () => void;
  public onRestart?: () => void;

  constructor() {
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
  }

  private handleKeyDown = (e: KeyboardEvent): void => {
    // Ngăn chặn cuộn trang với phím mũi tên và Space
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
      e.preventDefault();
    }

    if (!this.keys.has(e.code)) {
      this.keys.add(e.code);

      if (e.code === 'Space' && this.onSpaceDown) {
        this.onSpaceDown();
      } else if (e.code === 'KeyP' && this.onSkipTurn) {
        this.onSkipTurn();
      } else if (e.code === 'KeyR' && this.onRestart) {
        this.onRestart();
      }
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);

    if (e.code === 'Space' && this.onSpaceUp) {
      this.onSpaceUp();
    }
  };

  public isKeyDown(code: string): boolean {
    return this.keys.has(code);
  }

  public cleanup(): void {
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    this.keys.clear();
  }
}
