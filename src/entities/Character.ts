import { CharacterState, PlayerFacing, WeaponId, WeaponSkin, BuffState, BuffType, PlayerStats, EquipmentCosmeticStyle } from '../types/game';
import {
  CHARACTER_RADIUS,
  MAX_STAMINA,
  MOVE_SPEED,
  MOVE_STAMINA_COST,
  MAX_CLIMB_HEIGHT,
  MAP_HEIGHT
} from '../physics/constants';
import { Terrain } from '../world/Terrain';
import { WEAPONS_DATA } from '../data/weapons';
import { UIAssetManager } from '../ui/uiAssets';
import { GUNNY_FONT, GUNNY_NUM_FONT, drawChibiGunner, drawOutlinedText } from '../ui/GunnyTheme';

export class Character implements CharacterState {
  public id: string;
  public name: string;
  public team: 1 | 2;
  public color: string;
  public x: number;
  public y: number;
  public radius: number = CHARACTER_RADIUS;
  public facing: PlayerFacing;
  public weaponAngle: number;
  public trueAngle: number = 45;
  public terrainAngle: number = 0;
  public power: number = 0;
  public lastPower: number | null = null;
  public lastAngle: number | null = null;
  public muzzleFlashTimer: number = 0;
  public recoilTimer: number = 0;
  public fellToDeath: boolean = false;
  public isBoss: boolean = false;
  // Default outfit for local opponents. Player loadouts override all three slots.
  public hatStyle?: EquipmentCosmeticStyle = 'royal';
  public clothStyle?: EquipmentCosmeticStyle = 'paladin';
  public wingStyle?: EquipmentCosmeticStyle = 'angel';
  public weaponSkin?: WeaponSkin;
  public hp: number = 1000;
  public maxHp: number = 1000;
  public stamina: number = MAX_STAMINA;
  public maxStamina: number = MAX_STAMINA;
  public rage: number = 0;
  public delay: number = 0;
  public isAlive: boolean = true;
  public isGrounded: boolean = true;
  public weaponId: WeaponId;
  public buffs: BuffState[] = [];
  public healUsedCount: number = 0;
  public enhanceLevel: number = 0;
  public stats?: PlayerStats;

  // Trạng thái hoạt ảnh Chibi
  private blinkTimer: number = 0;
  private isBlinking: boolean = false;
  private hurtTimer: number = 0;
  public lastMoveTime: number = 0;

  constructor(
    id: string,
    name: string,
    team: 1 | 2,
    color: string,
    initialX: number,
    weaponId: WeaponId,
    terrain: Terrain
  ) {
    this.id = id;
    this.name = name;
    this.team = team;
    this.color = color;
    this.facing = team === 1 ? 1 : -1;
    this.weaponId = weaponId;
    this.weaponAngle = 45;

    this.x = initialX;
    this.y = terrain.getSurfaceY(initialX, 0) - this.radius;
    this.updateAngles(terrain);
  }

  public resetTurn(): void {
    this.stamina = this.maxStamina;
    this.power = 0;
  }

  public updateAngles(terrain: Terrain): void {
    this.terrainAngle = terrain.getTerrainAngle(this.x, this.y);
    const weaponDef = WEAPONS_DATA[this.weaponId];
    // Giới hạn góc súng trong dải góc hợp lệ của vũ khí
    this.weaponAngle = Math.max(weaponDef.minAngle, Math.min(weaponDef.maxAngle, this.weaponAngle));

    // Công thức Góc bắn thật (True Angle) Section 3.1:
    // theta_true = theta_weapon - facing * theta_terrain (đổi radian -> độ)
    const terrainDeg = (this.terrainAngle * 180) / Math.PI;
    this.trueAngle = this.weaponAngle - this.facing * terrainDeg;
  }

  public adjustAngle(deltaDeg: number, terrain: Terrain): void {
    const weaponDef = WEAPONS_DATA[this.weaponId];
    this.weaponAngle = Math.max(weaponDef.minAngle, Math.min(weaponDef.maxAngle, this.weaponAngle + deltaDeg));
    this.updateAngles(terrain);
  }

  public move(dir: PlayerFacing, dt: number, terrain: Terrain): void {
    if (!this.isAlive || this.stamina <= 0 || this.isFrozen()) return;

    this.facing = dir;
    const moveDist = MOVE_SPEED * dt;
    const targetX = this.x + dir * moveDist;

    // Giới hạn trong bản đồ
    if (targetX < this.radius || targetX > terrain.width - this.radius) return;

    // Quét tìm bề mặt đất tại vị trí mới, cho phép leo dốc tối đa MAX_CLIMB_HEIGHT (12 px)
    const scanStartY = Math.max(0, this.y + this.radius - MAX_CLIMB_HEIGHT);
    const targetSurfaceY = terrain.getSurfaceY(targetX, scanStartY);
    const deltaY = targetSurfaceY - (this.y + this.radius);

    // Bị chặn nếu dốc dựng đứng quá 12 px
    if (deltaY < -MAX_CLIMB_HEIGHT) {
      return;
    }

    this.x = targetX;
    this.y = targetSurfaceY - this.radius;
    this.lastMoveTime = Date.now();
    this.stamina = Math.max(0, this.stamina - moveDist * MOVE_STAMINA_COST);
    this.updateAngles(terrain);
  }

  public updateFalling(terrain: Terrain, dt: number): void {
    if (!this.isAlive) return;

    const surfaceY = terrain.getSurfaceY(this.x, Math.max(0, this.y - 10));
    const targetY = surfaceY - this.radius;

    if (this.y < targetY) {
      this.isGrounded = false;
      this.y += 420 * dt; // Rơi xuống hố
      if (this.y >= targetY) {
        this.y = targetY;
        this.isGrounded = true;
        this.updateAngles(terrain);
      }
    } else {
      this.isGrounded = true;
    }

    // Rơi hố tử thần
    if (this.y > MAP_HEIGHT + 40) {
      this.fellToDeath = true;
      this.takeDamage(this.maxHp, false);
    }

    // Cập nhật hoạt ảnh chớp mắt, nháy đỏ khi bị thương & recoil
    this.blinkTimer += dt;
    if (this.blinkTimer > 3.0) {
      this.isBlinking = true;
      if (this.blinkTimer > 3.15) {
        this.isBlinking = false;
        this.blinkTimer = 0;
      }
    }
    if (this.hurtTimer > 0) {
      this.hurtTimer -= dt;
    }
    if (this.muzzleFlashTimer > 0) {
      this.muzzleFlashTimer -= dt;
    }
    if (this.recoilTimer > 0) {
      this.recoilTimer -= dt;
    }
  }

  public triggerMuzzleFlash(): void {
    this.muzzleFlashTimer = 0.14;
    this.recoilTimer = 0.13;
  }

  public isNearPitEdge(terrain: Terrain): boolean {
    if (!this.isAlive || !this.isGrounded) return false;
    const leftDrop = terrain.getSurfaceY(this.x - 16, Math.max(0, this.y - 10));
    const rightDrop = terrain.getSurfaceY(this.x + 16, Math.max(0, this.y - 10));
    return leftDrop >= MAP_HEIGHT - 10 || rightDrop >= MAP_HEIGHT - 10;
  }

  public applyKnockback(hitX: number, strength: number, terrain: Terrain): void {
    if (!this.isAlive || strength <= 1) return;
    const dir: PlayerFacing = this.x >= hitX ? 1 : -1;
    const targetX = Math.max(this.radius, Math.min(terrain.width - this.radius, this.x + dir * strength));
    const surfaceY = terrain.getSurfaceY(targetX, Math.max(0, this.y - 18));
    this.x = targetX;
    this.y = Math.min(surfaceY - this.radius, this.y);
    this.updateAngles(terrain);
  }

  public takeDamage(amount: number, addRage: boolean = true): void {
    this.hp = Math.max(0, this.hp - amount);
    this.hurtTimer = 0.4; // Nháy đỏ 0.4s

    // Phá băng ngay lập tức nếu bị dính sát thương
    this.removeBuff('frozen');

    if (addRage) {
      // Tích Nộ theo sát thương nhận: min(35, floor(Damage / 18))
      const gainedRage = Math.min(35, Math.floor(amount / 18));
      this.addRage(gainedRage);
    }

    if (this.hp <= 0) {
      this.isAlive = false;
    }
  }

  public heal(amount: number): void {
    this.hp = Math.min(this.maxHp, this.hp + amount);
  }

  public addRage(amount: number): void {
    this.rage = Math.min(100, Math.max(0, this.rage + amount));
  }

  public consumeRage(): void {
    this.rage = 0;
  }

  public addBuff(type: BuffType, durationTurns: number): void {
    this.buffs = this.buffs.filter((b) => b.type !== type);
    this.buffs.push({ type, durationTurns });
  }

  public removeBuff(type: BuffType): void {
    this.buffs = this.buffs.filter((b) => b.type !== type);
  }

  public hasBuff(type: BuffType): boolean {
    return this.buffs.some((b) => b.type === type);
  }

  public isFrozen(): boolean {
    return this.hasBuff('frozen');
  }

  public isInvisible(): boolean {
    return this.hasBuff('invisible');
  }

  public getBarrelPosition(): { x: number; y: number } {
    const trueRad = (this.trueAngle * Math.PI) / 180;
    const length = this.radius + 12;

    return {
      x: this.x + Math.cos(trueRad) * length * this.facing,
      y: this.y - Math.sin(trueRad) * length
    };
  }

  public render(
    ctx: CanvasRenderingContext2D,
    isCurrentTurn: boolean,
    isLocalTeam: boolean,
    isCharging: boolean = false,
    viewerTeam?: 1 | 2,
    isLocalSelf: boolean = false,
    showAimDots: boolean = true
  ): void {
    if (!this.isAlive) {
      // LINH HỒN THIÊN THẦN BAY LƠ LỬNG KHI CHẾT CHUẨN FLASH GUNNY (Angel Ghost)
      ctx.save();
      const ghostFloat = Math.sin(Date.now() / 320) * 8;
      const gx = this.x;
      const gy = this.y - 18 + ghostFloat;

      ctx.globalAlpha = 0.8;

      // Vòng hào quang thiên thần vàng kim (Golden Angel Halo)
      ctx.beginPath();
      ctx.ellipse(gx, gy - 26, 14, 5, 0, 0, Math.PI * 2);
      ctx.strokeStyle = '#FDE047';
      ctx.lineWidth = 2.5;
      ctx.stroke();

      // Cánh thiên thần nhỏ vỗ nhè nhẹ
      const wingFlap = Math.sin(Date.now() / 160) * 4;
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.ellipse(gx - 16, gy - 4 + wingFlap, 10, 5, -0.4, 0, Math.PI * 2);
      ctx.ellipse(gx + 16, gy - 4 - wingFlap, 10, 5, 0.4, 0, Math.PI * 2);
      ctx.fill();

      // Thân ma Chibi trắng pha lam mộng mơ
      ctx.beginPath();
      ctx.arc(gx, gy - 6, 16, Math.PI, 0, false);
      ctx.quadraticCurveTo(gx + 16, gy + 16, gx, gy + 12);
      ctx.quadraticCurveTo(gx - 16, gy + 16, gx - 16, gy - 6);
      ctx.closePath();
      const ghostGrad = ctx.createLinearGradient(gx, gy - 20, gx, gy + 16);
      ghostGrad.addColorStop(0, '#FFFFFF');
      ghostGrad.addColorStop(1, '#93C5FD');
      ctx.fillStyle = ghostGrad;
      ctx.fill();
      ctx.strokeStyle = '#2B180A';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Mắt nhắm dễ thương (◠ ◠)
      ctx.strokeStyle = '#1E293B';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(gx - 5, gy - 6, 3, Math.PI, 0, false);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(gx + 5, gy - 6, 3, Math.PI, 0, false);
      ctx.stroke();

      // Thẻ tên Thiên thần
      ctx.font = 'bold 10px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#CBD5E1';
      ctx.fillText(`${this.name} (Linh hồn)`, gx, gy - 34);

      ctx.restore();
      return;
    }

    ctx.save();

    // Nếu đang tàng hình: hiển thị mờ 30% với phe mình, ẩn hoàn toàn với đối thủ
    if (this.isInvisible()) {
      if (isLocalTeam) {
        ctx.globalAlpha = 0.35;
      } else {
        ctx.restore();
        return; // Đối thủ không nhìn thấy gì
      }
    }

    // Bóng đổ oval dưới chân nhân vật trên mặt đất
    if (this.isGrounded) {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.38)';
      ctx.beginPath();
      ctx.ellipse(this.x, this.y + this.radius + 1, 18, 5, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Hào quang Nộ 100% / Gồng lực rực sáng quanh nhân vật
    if (this.rage >= 100 || isCharging) {
      const auraPulse = (Math.sin(Date.now() / 110) + 1) / 2;
      const auraR = 30 + auraPulse * 8;
      const auraGrad = ctx.createRadialGradient(this.x, this.y, 10, this.x, this.y, auraR);
      if (this.rage >= 100) {
        auraGrad.addColorStop(0, 'rgba(250, 204, 21, 0.42)');
        auraGrad.addColorStop(0.65, 'rgba(249, 115, 22, 0.28)');
        auraGrad.addColorStop(1, 'rgba(239, 68, 68, 0)');
      } else {
        auraGrad.addColorStop(0, 'rgba(56, 189, 248, 0.35)');
        auraGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
      }
      ctx.fillStyle = auraGrad;
      ctx.beginPath();
      ctx.arc(this.x, this.y, auraR, 0, Math.PI * 2);
      ctx.fill();
    }

    // 1. Vẽ Nhân Vật Chibi Chuẩn Gunny (Đầu to, mắt long lanh, áo giáp, cánh, vũ khí & vòng sáng cường hóa)
    const isMoving = Date.now() - this.lastMoveTime < 180;
    const recoilX = this.recoilTimer > 0 ? -this.facing * (this.recoilTimer / 0.13) * 5 : 0;
    let expression: 'normal' | 'blink' | 'hurt' | 'charge' = 'normal';
    if (this.hurtTimer > 0) expression = 'hurt';
    else if (isCharging) expression = 'charge';
    else if (this.isBlinking) expression = 'blink';
    drawChibiGunner(ctx, {
      x: this.x + recoilX,
      y: this.y - 2,
      scale: this.isBoss ? 1.3 : 1.0,
      facing: this.facing,
      team: this.team,
      weaponId: this.weaponId,
      enhanceLevel: this.enhanceLevel,
      weaponSkin: this.weaponSkin,
      hasHat: !!this.hatStyle,
      hasCloth: !!this.clothStyle,
      hasWing: !!this.wingStyle,
      hatStyle: this.hatStyle,
      clothStyle: this.clothStyle,
      wingStyle: this.wingStyle,
      isBoss: this.isBoss,
      expression,
      lowHp: this.hp / this.maxHp < 0.25,
      weaponAngleDeg: this.trueAngle,
      isMoving,
      assetManager: UIAssetManager.getInstance()
    });

    // 2. Điểm nòng súng chuẩn xác theo trueAngle + Chớp lửa đầu nòng (Muzzle Flash)
    const barrel = this.getBarrelPosition();
    const weaponDef = WEAPONS_DATA[this.weaponId];
    ctx.beginPath();
    ctx.arc(barrel.x, barrel.y, 4, 0, Math.PI * 2);
    ctx.fillStyle = weaponDef.color;
    ctx.fill();
    ctx.strokeStyle = '#FEF08A';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    if (this.muzzleFlashTimer > 0) {
      const mRatio = this.muzzleFlashTimer / 0.14;
      const flashR = 16 * mRatio;
      const mGrad = ctx.createRadialGradient(barrel.x, barrel.y, 1, barrel.x, barrel.y, flashR);
      mGrad.addColorStop(0, '#FFFFFF');
      mGrad.addColorStop(0.45, '#FEF08A');
      mGrad.addColorStop(1, 'rgba(249, 115, 22, 0)');
      ctx.fillStyle = mGrad;
      ctx.beginPath();
      ctx.arc(barrel.x, barrel.y, flashR, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3. Hiệu ứng Khối Băng (Frozen Ice Block) nếu bị đóng băng
    if (this.isFrozen()) {
      ctx.beginPath();
      ctx.roundRect(this.x - 24, this.y - 26, 48, 52, 6);
      ctx.fillStyle = 'rgba(56, 189, 248, 0.55)';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#e0f2fe';
      ctx.stroke();
    }

    // Vòng định vị dưới chân nhân vật của chính người chơi (Client Local Self)
    if (isLocalSelf) {
      ctx.save();
      const pulse = 0.65 + Math.sin(Date.now() / 220) * 0.25;
      ctx.beginPath();
      ctx.ellipse(this.x, this.y + this.radius + 2, 24, 7, 0, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(34, 197, 94, ${0.24 * pulse})`;
      ctx.fill();
      ctx.strokeStyle = '#4ADE80';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    }

    // 4. THANH MÁU & THẺ TÊN HIỂN THỊ TRÊN ĐẦU PHÂN RÕ ĐỊCH - TA
    const barW = 86;
    const barH = 12;
    const barX = this.x - barW / 2;
    const barY = this.y - this.radius - 28;

    let teamBadge = this.team === 1 ? 'ĐỎ' : 'XANH';
    let teamBg = this.team === 1 ? '#EF4444' : '#3B82F6';
    if (isLocalSelf) {
      teamBadge = 'BẠN';
      teamBg = '#16A34A';
    } else if (viewerTeam !== undefined) {
      if (this.team === viewerTeam) {
        teamBadge = 'TA';
        teamBg = '#0284C7';
      } else {
        teamBadge = 'ĐỊCH';
        teamBg = '#DC2626';
      }
    }

    ctx.fillStyle = teamBg;
    ctx.beginPath();
    ctx.roundRect(barX, barY - 18, 28, 14, 3);
    ctx.fill();
    ctx.strokeStyle = '#2B180A';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.font = `800 9.5px ${GUNNY_FONT}`;
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.fillText(teamBadge, barX + 14, barY - 7.5);

    const nameStr = this.enhanceLevel > 0 ? `${this.name} +${this.enhanceLevel}` : this.name;
    drawOutlinedText(ctx, nameStr, barX + 32, barY - 7, {
      font: `800 12px ${GUNNY_FONT}`,
      fill: this.enhanceLevel > 0 ? '#FEF08A' : '#FFFFFF',
      stroke: '#2B180A',
      lineWidth: 3
    });

    ctx.fillStyle = '#2B180A';
    ctx.beginPath();
    ctx.roundRect(barX - 2, barY - 2, barW + 4, barH + 4, 3);
    ctx.fill();

    ctx.fillStyle = '#0F172A';
    ctx.fillRect(barX, barY, barW, barH);

    const hpRatio = Math.max(0, Math.min(1, this.hp / this.maxHp));
    const hpGrad = ctx.createLinearGradient(barX, barY, barX, barY + barH);
    if (hpRatio > 0.5) {
      hpGrad.addColorStop(0, '#86EFAC');
      hpGrad.addColorStop(0.5, '#22C55E');
      hpGrad.addColorStop(1, '#15803D');
    } else if (hpRatio > 0.25) {
      hpGrad.addColorStop(0, '#FEF08A');
      hpGrad.addColorStop(0.5, '#EAB308');
      hpGrad.addColorStop(1, '#A16207');
    } else {
      hpGrad.addColorStop(0, '#FCA5A5');
      hpGrad.addColorStop(0.5, '#EF4444');
      hpGrad.addColorStop(1, '#991B1B');
    }

    ctx.fillStyle = hpGrad;
    ctx.fillRect(barX, barY, barW * hpRatio, barH);

    ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
    ctx.fillRect(barX, barY, barW * hpRatio, barH / 2);

    const hpStr = `${Math.ceil(this.hp)}/${this.maxHp}`;
    drawOutlinedText(ctx, hpStr, this.x, barY + 9.5, {
      font: `800 10px ${GUNNY_NUM_FONT}`,
      fill: '#FFFFFF',
      stroke: '#000000',
      lineWidth: 2.8,
      align: 'center'
    });

    // 5. MŨI TÊN CHỈ LƯỢT HOÀNG KIM (Bouncing Golden Turn Pointer Arrow)
    if (isCurrentTurn) {
      const bounceOffset = Math.sin(Date.now() / 130) * 5;
      const arrowY = barY - 34 + bounceOffset;

      ctx.beginPath();
      ctx.moveTo(this.x, arrowY + 14);
      ctx.lineTo(this.x - 10, arrowY);
      ctx.lineTo(this.x - 5, arrowY);
      ctx.lineTo(this.x - 5, arrowY - 10);
      ctx.lineTo(this.x + 5, arrowY - 10);
      ctx.lineTo(this.x + 5, arrowY);
      ctx.lineTo(this.x + 10, arrowY);
      ctx.closePath();

      const arrowGrad = ctx.createLinearGradient(this.x, arrowY - 10, this.x, arrowY + 14);
      arrowGrad.addColorStop(0, '#FEF08A');
      arrowGrad.addColorStop(0.4, '#FACC15');
      arrowGrad.addColorStop(1, '#D97706');
      ctx.fillStyle = arrowGrad;
      ctx.fill();

      ctx.strokeStyle = '#2B180A';
      ctx.lineWidth = 2.5;
      ctx.stroke();

      let turnLabel = 'LƯỢT';
      if (isLocalSelf) turnLabel = 'BẠN';
      else if (viewerTeam !== undefined) turnLabel = this.team === viewerTeam ? 'TA' : 'ĐỊCH';
      else if (isLocalTeam && this.team === 1) turnLabel = 'BẠN';
      drawOutlinedText(ctx, turnLabel, this.x, arrowY - 14, {
        font: `800 12px ${GUNNY_FONT}`,
        fill: '#FEF08A',
        stroke: '#2B180A',
        lineWidth: 3,
        align: 'center'
      });

      // 6. Dải chấm ngắm bắn đạn đạo 10 chấm có tâm ngắm (chỉ hiện cho máy đang điều khiển)
      if (showAimDots) {
        const trueRad = (this.trueAngle * Math.PI) / 180;
        for (let d = 1; d <= 10; d++) {
          const dist = d * 13;
          const gx = barrel.x + Math.cos(trueRad) * dist * this.facing;
          const gy = barrel.y - Math.sin(trueRad) * dist;
          const rDot = Math.max(2, 4.5 - d * 0.22);

          ctx.beginPath();
          ctx.arc(gx, gy, rDot + 2, 0, Math.PI * 2);
          ctx.fillStyle = d % 2 === 0 ? 'rgba(74, 222, 128, 0.35)' : 'rgba(253, 224, 71, 0.35)';
          ctx.fill();

          ctx.beginPath();
          ctx.arc(gx, gy, rDot, 0, Math.PI * 2);
          ctx.fillStyle = d % 2 === 0 ? '#4ADE80' : '#FDE047';
          ctx.fill();
          ctx.strokeStyle = '#2B180A';
          ctx.lineWidth = 1.2;
          ctx.stroke();

          if (d === 10) {
            ctx.beginPath();
            ctx.arc(gx, gy, 9, 0, Math.PI * 2);
            ctx.strokeStyle = 'rgba(250, 204, 21, 0.85)';
            ctx.lineWidth = 1.8;
            ctx.stroke();

            ctx.beginPath();
            ctx.moveTo(gx - 13, gy);
            ctx.lineTo(gx + 13, gy);
            ctx.moveTo(gx, gy - 13);
            ctx.lineTo(gx, gy + 13);
            ctx.strokeStyle = '#FEF08A';
            ctx.lineWidth = 1.8;
            ctx.stroke();

            // Số góc thực nhỏ ngay cạnh tâm ngắm giúp căn góc nhanh trên sân đấu
            drawOutlinedText(ctx, `${Math.round(this.weaponAngle)}°`, gx + 14, gy - 10, {
              font: `800 11px ${GUNNY_NUM_FONT}`,
              fill: '#FEF08A',
              stroke: '#2B180A',
              lineWidth: 2.5
            });
          }
        }
      }
    }

    ctx.restore();
  }
}
