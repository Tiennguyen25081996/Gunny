import * as THREE from 'three';
import type { FarmAnimalZoneId } from '../types/game';
import type { FarmSystem } from '../systems/FarmSystem';
import { BED, FarmArt, FarmLandscape, plotCenter } from './FarmLandscape';
import { FarmAnimalMotion, FOOT_LINE, zoneCenters } from './FarmAnimalMotion';

const DEFAULT_VIEW = { azimuth: 0, polar: 0.68, targetZ: -0.78 };

export type FarmPickTarget =
  | { kind: 'plot'; plotIndex: number }
  | { kind: 'zone'; zoneId: FarmAnimalZoneId };

export class Farm3DRenderer {
  readonly art = new FarmArt();
  readonly animals = new FarmAnimalMotion();
  private readonly camera = new THREE.OrthographicCamera(-10, 10, 6, -6, 0.1, 120);
  private readonly scene = new THREE.Scene();
  private readonly light = new THREE.DirectionalLight(0xfff3d2, 1.65);
  private readonly sky = new THREE.HemisphereLight(0xfffefd, 0xe3e4c7, 1.85);
  private readonly raycaster = new THREE.Raycaster();
  private readonly ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  private readonly bedSurface = new THREE.Plane(new THREE.Vector3(0, 1, 0), -BED.height);
  private readonly pickable = new Set([0, 1, 2, 3, 4, 5, 6]);
  private renderer?: THREE.WebGLRenderer;
  private landscape?: FarmLandscape;
  private fishing: 'idle' | 'waiting' | 'biting' = 'idle';
  private width: number;
  private height: number;
  public timeOfDay: 'day' | 'sunset' = 'day';
  public zoomLevel = 1;
  public orbitAzimuth = DEFAULT_VIEW.azimuth;
  public orbitPolar = DEFAULT_VIEW.polar;
  public targetOffsetX = 0;
  public targetOffsetZ = DEFAULT_VIEW.targetZ;

  constructor(width = 814, height = 458) {
    this.width = width;
    this.height = height;
    this.applyCameraTransform();
    if (typeof document === 'undefined') return;
    void this.art.load().then(() => {
      const canvas = document.createElement('canvas');
      const context = canvas.getContext('webgl2', { antialias: true, alpha: false });
      if (!context) return;
      this.renderer = new THREE.WebGLRenderer({ canvas, context, antialias: true });
      this.renderer.setPixelRatio(Math.min(1.5, window.devicePixelRatio || 1));
      this.renderer.setSize(this.width, this.height, false);
      this.scene.background = new THREE.Color('#73924f');
      this.light.position.set(-6, 10, 4);
      this.scene.add(this.sky, this.light);
      this.landscape = new FarmLandscape(this.scene, this.art);
    });
  }

  public setViewportSize(width: number, height: number) {
    if (this.width === width && this.height === height) return;
    this.width = width;
    this.height = height;
    this.renderer?.setSize(width, height, false);
    this.applyCameraTransform();
  }

  public applyCameraTransform() {
    const halfHeight = 5.65 / this.zoomLevel;
    const halfWidth = halfHeight * this.width / this.height;
    Object.assign(this.camera, { left: -halfWidth, right: halfWidth, top: halfHeight, bottom: -halfHeight });
    this.camera.updateProjectionMatrix();
    const offset = new THREE.Vector3().setFromSphericalCoords(48, this.orbitPolar, this.orbitAzimuth);
    const target = new THREE.Vector3(this.targetOffsetX, 0, this.targetOffsetZ);
    this.camera.position.copy(target).add(offset);
    this.camera.lookAt(target);
    this.camera.updateMatrixWorld(true);
  }

  public setZoom(next: number) {
    this.zoomLevel = THREE.MathUtils.clamp(Math.round(next * 100) / 100, 0.48, 2.4);
    this.applyCameraTransform();
    return this.zoomLevel;
  }

  public zoomBy(delta: number) {
    return this.setZoom(this.zoomLevel + delta);
  }

  public panByScreenDelta(dx: number, dy: number) {
    const scale = 11.3 / (this.height * this.zoomLevel);
    const cos = Math.cos(this.orbitAzimuth);
    const sin = Math.sin(this.orbitAzimuth);
    const forward = dy / Math.cos(this.orbitPolar);
    this.panByWorld((-dx * cos - forward * sin) * scale, (dx * sin - forward * cos) * scale);
  }

  public panByWorld(x: number, z: number) {
    this.targetOffsetX = THREE.MathUtils.clamp(this.targetOffsetX + x, -8.8, 8.8);
    this.targetOffsetZ = THREE.MathUtils.clamp(this.targetOffsetZ + z, -5.8, 5.8);
    this.applyCameraTransform();
  }

  public orbitBy(azimuth: number, polar = 0) {
    this.orbitAzimuth += azimuth;
    this.orbitPolar = THREE.MathUtils.clamp(this.orbitPolar + polar, 0.4, 1.25);
    this.applyCameraTransform();
  }

  public resetCamera() {
    this.orbitAzimuth = DEFAULT_VIEW.azimuth;
    this.orbitPolar = DEFAULT_VIEW.polar;
    this.targetOffsetX = 0;
    this.targetOffsetZ = DEFAULT_VIEW.targetZ;
    this.setZoom(1);
  }

  public toggleTimeOfDay() {
    const dusk = this.timeOfDay === 'day';
    this.timeOfDay = dusk ? 'sunset' : 'day';
    this.light.color.setHex(dusk ? 0xff9b4a : 0xfff3d2);
    this.light.position.set(-6, dusk ? 4 : 10, 4);
    this.sky.color.setHex(dusk ? 0xffcba2 : 0xfffefd);
    return this.timeOfDay;
  }

  public getCropStage(ratio: number, isReady: boolean) {
    if (isReady || ratio >= 1) return 3;
    if (ratio >= 0.6) return 2;
    return ratio >= 0.25 ? 1 : 0;
  }

  public setFishingVisualState(state: 'idle' | 'waiting' | 'biting') {
    this.fishing = state;
  }

  public triggerWateringAnimation(index: number) {
    this.landscape?.waterPlot(index);
  }

  public updateAndRender(farm: FarmSystem, selected: number, hovered: number, dt: number, reducedMotion: boolean) {
    const state = farm.getState();
    const next = state.plots.findIndex(plot => !plot.unlocked);
    this.pickable.clear();
    for (const plot of state.plots) {
      const index = plot.index;
      if (plot.unlocked || index === next) this.pickable.add(index);
      if (!this.landscape) continue;
      const progress = farm.getPlotProgress(plot);
      this.landscape.setBed(index, plot.unlocked, index === next, index === selected || index === hovered,
        plot.seedId, plot.watered, this.getCropStage(progress.ratio, progress.status === 'ready'));
    }
    this.animals.update(dt, {
      cow: state.animals?.cow.count ?? 0,
      chicken: state.animals?.chicken.count ?? 0,
      fish: state.animals?.fish.count ?? 0
    }, this.orbitAzimuth, this.orbitPolar, reducedMotion);
    if (!this.renderer || !this.landscape) return;
    this.landscape.animate(this.camera, reducedMotion ? 0 : dt, this.animals.poses, this.fishing);
    this.renderer.render(this.scene, this.camera);
  }

  // Use the same animation and projection on devices without WebGL2.
  public drawAnimalFallback(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
    // Project the pond as well, so the koi stay in water when the camera moves.
    const pond = zoneCenters.fish;
    const center = this.project(pond, x, y, w, h);
    const right = this.project({ ...pond, x: pond.x + 1.94 }, x, y, w, h);
    const front = this.project({ ...pond, z: pond.z + 1.58 }, x, y, w, h);
    ctx.save();
    ctx.transform(right.x - center.x, right.y - center.y, front.x - center.x, front.y - center.y, center.x, center.y);
    ctx.beginPath();
    ctx.arc(0, 0, 1, 0, Math.PI * 2);
    ctx.strokeStyle = '#9a8e72';
    ctx.lineWidth = 0.12;
    ctx.stroke();
    ctx.clip();
    ctx.fillStyle = '#215961';
    ctx.fill();
    const water = this.art.image('water');
    if (water) ctx.drawImage(water, -1, -1, 2, 2);
    ctx.restore();

    for (const pose of this.animals.poses) {
      const pt = this.project(pose, x, y, w, h, 0.09);
      const atlas = this.art.image(`${pose.kind}_motion`);
      const size = pose.size * h / (this.camera.top - this.camera.bottom);
      ctx.save();
      ctx.translate(pt.x, pt.y);
      ctx.rotate(pose.rotation);
      if (pose.flip) ctx.scale(-1, 1);
      const anchor = pose.kind === 'fish' ? 0.5 : FOOT_LINE;
      if (atlas) {
        const sw = atlas.width / 4;
        const sh = atlas.height / 2;
        ctx.drawImage(atlas, (pose.frame % 4) * sw, Math.floor(pose.frame / 4) * sh, sw, sh,
          -size / 2, -size * anchor, size, size);
      } else {
        const still = this.art.image(pose.kind);
        if (still) {
          const scale = size / Math.max(still.width, still.height);
          ctx.drawImage(still, -still.width * scale / 2, -still.height * scale * anchor, still.width * scale, still.height * scale);
        }
      }
      ctx.restore();
    }
  }

  public drawFeeding(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
    for (const pose of this.animals.poses) {
      if (!pose.feeding) continue;
      const pt = this.project(pose, x, y, w, h, 0.08);
      const size = pose.size * h / (this.camera.top - this.camera.bottom);
      const progress = this.animals.feedProgress(pose.kind);
      if (pose.kind === 'fish') {
        const ripple = (progress * 5) % 1;
        const radius = size * (0.1 + ripple * 0.4);
        ctx.beginPath();
        ctx.ellipse(pt.x, pt.y, radius, radius * Math.cos(this.orbitPolar), 0, 0, 2 * Math.PI);
        ctx.strokeStyle = `rgba(184,245,255,${0.85 * (1 - ripple)})`;
        ctx.lineWidth = 1.4;
        ctx.stroke();
        continue;
      }

      // Stagger the falling kernels and remove them as the animal eats.
      for (let i = 0; i < 6; i++) {
        if (progress > 1 - i * 0.13) continue;
        const fall = Math.min(1, Math.max(0, progress * 8 - i * 0.055));
        const dx = (0.34 + Math.cos(i * 8) * 0.105) * (pose.flip ? -1 : 1);
        const dy = 0.055 * Math.sin(i * 5) - (1 - fall * fall) * 0.48;
        ctx.beginPath();
        ctx.arc(pt.x + dx * size, pt.y + dy * size, Math.max(1, size * 0.032), 0, Math.PI * 2);
        ctx.fillStyle = i % 2 ? '#ffc24f' : '#ffea9f';
        ctx.fill();
      }
    }
  }

  public getDomCanvas() {
    return this.landscape ? this.renderer?.domElement : undefined;
  }

  public pickTargetAt(nx: number, ny: number): FarmPickTarget | null {
    this.raycaster.setFromCamera(new THREE.Vector2(nx * 2 - 1, 1 - ny * 2), this.camera);
    const point = this.raycaster.ray.intersectPlane(this.bedSurface, new THREE.Vector3());
    if (!point) return null;
    for (const index of this.pickable) {
      const center = plotCenter(index);
      if (Math.abs(point.x - center.x) <= BED.side / 2 && Math.abs(point.z - center.z) <= BED.side / 2) {
        return { kind: 'plot', plotIndex: index };
      }
    }
    if (!this.raycaster.ray.intersectPlane(this.ground, point)) return null;
    for (const zoneId of ['cow', 'fish', 'chicken'] as const) {
      const center = zoneCenters[zoneId];
      const dx = Math.abs(point.x - center.x);
      const dz = Math.abs(point.z - center.z);
      if (zoneId === 'fish' ? Math.hypot(dx / 2, dz / 1.66) < 1 : dx < 1.85 && dz < 2.25) {
        return { kind: 'zone', zoneId };
      }
    }
    return null;
  }

  public pickPlotAt(nx: number, ny: number) {
    const target = this.pickTargetAt(nx, ny);
    return target?.kind === 'plot' ? target.plotIndex : -1;
  }

  private project(pos: { x: number; z: number }, x: number, y: number, w: number, h: number, elevation = 0) {
    const point = new THREE.Vector3(pos.x, elevation, pos.z).project(this.camera);
    return { x: x + (point.x + 1) * w / 2, y: y + (1 - point.y) * h / 2 };
  }

  public projectPlotToViewport(index: number, x: number, y: number, w: number, h: number) {
    return this.project(plotCenter(index), x, y, w, h, BED.height);
  }

  // Three projected corners define the affine transform for the canvas fallback.
  public projectBed(index: number, x: number, y: number, w: number, h: number) {
    const center = plotCenter(index);
    const corner = (u: number, v: number) => this.project({
      x: center.x + u * BED.side / 2,
      z: center.z + v * BED.side / 2
    }, x, y, w, h, BED.height);
    return { topLeft: corner(-1, -1), topRight: corner(1, -1), bottomLeft: corner(-1, 1) };
  }

  public projectZoneToViewport(zone: FarmAnimalZoneId, x: number, y: number, w: number, h: number) {
    return this.project(zoneCenters[zone], x, y, w, h);
  }
}
