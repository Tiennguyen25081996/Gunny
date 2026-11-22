import { GameEngine } from './core/GameEngine';

window.addEventListener('DOMContentLoaded', () => {
  const canvas = document.getElementById('gameCanvas') as HTMLCanvasElement;
  if (!canvas) {
    console.error('Không tìm thấy phần tử canvas #gameCanvas');
    return;
  }

  try {
    const game = new GameEngine(canvas);
    game.start();
    console.log('Gunny Game Engine initialized successfully!');
  } catch (err) {
    console.error('Lỗi khi khởi chạy game Gunny:', err);
  }
});
