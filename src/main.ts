import { GameEngine } from './core/GameEngine';

window.addEventListener('DOMContentLoaded', () => {
  const canvas = document.getElementById('gameCanvas') as HTMLCanvasElement;
  if (!canvas) {
    console.error('Không tìm thấy #gameCanvas');
    return;
  }

  try {
    const game = new GameEngine(canvas);
    game.start();
    console.log('Gunny Classic Web Game initialized successfully!');
  } catch (err) {
    console.error('Lỗi khởi tạo Gunny Game:', err);
  }
});
