import type { ChibiDrawOptions } from './GunnyTheme';
import { heroPose } from './HeroMotion';
import { drawOutfit } from './HeroRig';
import { getArt } from './SceneArt';
import { UIAssetManager } from './uiAssets';

// The local origin and feet (+22) match the collision and nameplate coordinates.
export function drawHero(ctx: CanvasRenderingContext2D, opts: ChibiDrawOptions, now: number): boolean {
  const blue = opts.team === 2;
  const helmet = opts.hatStyle ?? (blue ? 'royal' : 'knight');
  const armor = opts.clothStyle ?? (blue ? 'paladin' : 'dragon');
  const wing = opts.wingStyle ?? (blue ? 'angel' : 'demon');
  const head = getArt(`gear/head_${opts.hasHat === false ? 'plain' : helmet}`);
  const body = getArt(`gear/body_${opts.hasCloth === false ? 'plain' : armor}`);
  if (!head || !body) return false;

  const assets = opts.assetManager ?? UIAssetManager.getInstance();
  const pose = opts.pose ?? heroPose(now / 1000, !!opts.isMoving, undefined, opts.reducedMotion);
  const hurt = opts.expression === 'hurt';
  const charge = opts.expression === 'charge';
  ctx.save();
  ctx.scale(opts.facing ?? 1, 1);
  ctx.translate(0, pose.bob);
  ctx.rotate(hurt ? -0.16 : pose.tilt);
  if (opts.hasWing !== false) {
    const wings = assets.getIcon(wing === 'phoenix' ? 'wing_phoenix' : wing === 'angel' ? 'wing_angel' : 'equip_wing');
    if (wings?.complete && wings.naturalWidth) {
      const half = wings.naturalWidth / 2;
      // Each wing hinges independently behind the shoulders.
      for (const side of [-1, 1]) {
        ctx.save();
        ctx.translate(-2, 2);
        ctx.rotate(side * (pose.flap - (charge ? 0.32 : 0.12)));
        ctx.drawImage(wings, side < 0 ? 0 : half, 0, half, wings.naturalHeight,
          side < 0 ? -45 : 0, -31, 45, 52);
        ctx.restore();
      }
    }
  }

  if (pose.step || pose.wave || pose.height || pose.squat || pose.portal) {
    drawOutfit(ctx, body, opts.hasCloth === false ? 'plain' : armor, pose);
  } else {
    const width = 32 * body.naturalWidth / body.naturalHeight;
    ctx.drawImage(body, -width / 2, -10, width, 32);
  }
  ctx.save();
  ctx.translate(0, -5 + pose.head + (opts.lowHp || charge ? 1.5 : 0));
  ctx.rotate(opts.lowHp ? 0.11 : charge ? -0.08 : pose.wave * 0.16 - pose.tilt * 0.25);
  const height = 38 * head.naturalHeight / head.naturalWidth;
  ctx.drawImage(head, -19, -height, 38, height);
  if (!opts.reducedMotion && (opts.expression === 'blink' || (pose.blink && !hurt && !charge))) {
    for (const [x, w] of [[1.5, 3.6], [10, 1.8]]) {
      ctx.beginPath();
      ctx.ellipse(x, -9, w, 2.6, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#ffdac4';
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(x - w, -9.7);
      ctx.quadraticCurveTo(x, -7.8, x + w, -9.7);
      ctx.lineWidth = 0.8;
      ctx.strokeStyle = '#32131b';
      ctx.stroke();
    }
  }
  ctx.restore();

  if (opts.weaponId) {
    ctx.save();
    ctx.translate(12 + pose.swing * 6, 8 - pose.height * 4 - Math.abs(pose.step) * 1.8);
    ctx.rotate((20 - (opts.weaponAngleDeg ?? 20)) * Math.PI / 180 - pose.swing * 0.5 - pose.portal * 0.6);
    assets.drawIcon(ctx, opts.weaponSkin ?? `weapon_${opts.weaponId}`, -6, -11, 23, 23);
    ctx.restore();
  }
  ctx.restore();
  return true;
}
