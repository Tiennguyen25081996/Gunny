import { Vector2D } from '../types/game';
import { VIEWPORT_WIDTH, VIEWPORT_HEIGHT, MAP_WIDTH, MAP_HEIGHT } from '../physics/constants';

/**
 * Camera hỗ trợ:
 * - Theo dõi mượt mà nhân vật hoặc viên đạn (Smooth Follow).
 * - Kéo chuột tự do để soi toàn bản đồ (Free Pan).
 * - Hiệu ứng rung chấn màn hình khi nổ (Screen Shake).
 */
export class Camera {
  public x: number = 0;
  public y: number = 0;
  private targetX: number = 0;
  private targetY: number = 0;
  private shakeIntensity: number = 0;
  private shakeDecay: number = 0.9;
  public isDragging: boolean = false;
  private dragStartX: number = 0;
  private dragStartY: number = 0;
  private cameraStartX: number = 0;
  private cameraStartY: number = 0;

  constructor() {
    this.x = 0;
    this.y = 0;
  }

  public setTarget(worldX: number, worldY: number): void {
    if (this.isDragging) return;
    this.targetX = worldX - VIEWPORT_WIDTH / 2;
    this.targetY = worldY - VIEWPORT_HEIGHT / 2;
  }

  public centerImmediately(worldX: number, worldY: number): void {
    this.isDragging = false;
    this.targetX = worldX - VIEWPORT_WIDTH / 2;
    this.targetY = worldY - VIEWPORT_HEIGHT / 2;
    this.x = this.targetX;
    this.y = this.targetY;
    this.clampToBounds();
  }

  public triggerShake(intensity: number): void {
    this.shakeIntensity = Math.min(25, this.shakeIntensity + intensity);
  }

  public update(dt: number): void {
    if (!this.isDragging) {
      // Lerp mượt mà về target
      const lerpSpeed = Math.min(1, 6 * dt);
      this.x += (this.targetX - this.x) * lerpSpeed;
      this.y += (this.targetY - this.y) * lerpSpeed;
    }

    // Giảm dần rung chấn
    if (this.shakeIntensity > 0.1) {
      this.shakeIntensity *= Math.pow(this.shakeDecay, dt * 60);
    } else {
      this.shakeIntensity = 0;
    }

    this.clampToBounds();
  }

  private clampToBounds(): void {
    const maxX = Math.max(0, MAP_WIDTH - VIEWPORT_WIDTH);
    const maxY = Math.max(0, MAP_HEIGHT - VIEWPORT_HEIGHT);
    this.x = Math.max(0, Math.min(maxX, this.x));
    this.y = Math.max(0, Math.min(maxY, this.y));
  }

  public getShakeOffset(): Vector2D {
    if (this.shakeIntensity <= 0.1) return { x: 0, y: 0 };
    return {
      x: (Math.random() * 2 - 1) * this.shakeIntensity,
      y: (Math.random() * 2 - 1) * this.shakeIntensity
    };
  }

  // Xử lý kéo chuột tự do
  public startDrag(screenX: number, screenY: number): void {
    this.isDragging = true;
    this.dragStartX = screenX;
    this.dragStartY = screenY;
    this.cameraStartX = this.x;
    this.cameraStartY = this.y;
  }

  public onDrag(screenX: number, screenY: number): void {
    if (!this.isDragging) return;
    const dx = screenX - this.dragStartX;
    const dy = screenY - this.dragStartY;
    this.x = this.cameraStartX - dx;
    this.y = this.cameraStartY - dy;
    this.clampToBounds();
    this.targetX = this.x;
    this.targetY = this.y;
  }

  public endDrag(): void {
    this.isDragging = false;
  }

  public worldToScreen(worldPos: Vector2D): Vector2D {
    const shake = this.getShakeOffset();
    return {
      x: worldPos.x - this.x + shake.x,
      y: worldPos.y - this.y + shake.y
    };
  }

  public screenToWorld(screenPos: Vector2D): Vector2D {
    return {
      x: screenPos.x + this.x,
      y: screenPos.y + this.y
    };
  }
}
