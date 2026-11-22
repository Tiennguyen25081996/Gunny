export interface Vector2D {
  x: number;
  y: number;
}

export interface Wind {
  speed: number;        // Cường độ gió: 0.0 - 5.0
  direction: -1 | 1;    // -1: gió sang trái, 1: gió sang phải
}

export type PlayerFacing = 'left' | 'right';

export interface WeaponInfo {
  id: string;
  name: string;
  damage: number;
  craterRadius: number;
  projectileRadius: number;
  projectileColor: string;
  delayCost: number;
  description: string;
}

export interface PlayerState {
  id: string;
  name: string;
  team: 1 | 2;
  color: string;
  x: number;
  y: number;
  radius: number;
  facing: PlayerFacing;
  angle: number;         // Góc bắn (0 - 90 độ so với hướng nhìn)
  power: number;         // Lực nạp (0 - 100)
  hp: number;
  maxHp: number;
  stamina: number;       // Thể lực dùng để di chuyển (0 - 100)
  maxStamina: number;
  delay: number;         // Điểm delay cộng dồn xác định lượt
  isAlive: boolean;
  isGrounded: boolean;
}

export interface ProjectileState {
  id: string;
  ownerId: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  craterRadius: number;
  damage: number;
  color: string;
  trail: Vector2D[];
  isActive: boolean;
}

export interface ExplosionParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
}

export type GamePhase = 'aiming' | 'charging' | 'projectile_flying' | 'turn_resolving' | 'game_over';
