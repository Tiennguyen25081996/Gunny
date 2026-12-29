import * as THREE from 'three';
import type { FarmAnimalZoneId } from '../types/game';
import type { FarmSystem } from '../systems/FarmSystem';
import { FarmArt, FarmLandscape, plotCenter, zoneCenters } from './FarmLandscape';

export type FarmPickTarget =
  | { kind: 'plot'; plotIndex: number }
  | { kind: 'zone'; zoneId: FarmAnimalZoneId };

export class Farm3DRenderer {
  readonly art = new FarmArt();
  private readonly camera = new THREE.OrthographicCamera(-10, 10, 6, -6, 0.1, 120);
  private readonly scene = new THREE.Scene();
  private readonly light = new THREE.DirectionalLight(0xfff3d2, 1.65);
  private readonly sky = new THREE.HemisphereLight(0xfffefd, 0xe3e4c7, 1.85);
  private readonly raycaster = new THREE.Raycaster();
  private readonly ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  private readonly pickable = new Set([0, 1, 2, 3, 4, 5, 6]);
  private renderer?: THREE.WebGLRenderer;
  private landscape?: FarmLandscape;
  private fishing: 'idle' | 'waiting' | 'biting' = 'idle';
  private width: number;
  private height: number;
  public timeOfDay: 'day' | 'sunset' = 'day';
  public zoomLevel = 1;
  public orbitAzimuth = 0.12;
  public orbitPolar = 0.79;
  public targetOffsetX = 0;
  public targetOffsetZ = -0.6;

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
    this.orbitAzimuth = 0.12;
    this.orbitPolar = 0.79;
    this.targetOffsetX = 0;
    this.targetOffsetZ = -0.6;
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
    if (!this.renderer || !this.landscape) return;
    this.landscape.animate(this.camera, reducedMotion ? 0 : dt, {
      cow: state.animals?.cow.count ?? 0,
      chicken: state.animals?.chicken.count ?? 0,
      fish: state.animals?.fish.count ?? 0
    }, this.fishing);
    this.renderer.render(this.scene, this.camera);
  }

  public getDomCanvas() {
    return this.landscape ? this.renderer?.domElement : undefined;
  }

  public pickTargetAt(nx: number, ny: number): FarmPickTarget | null {
    this.raycaster.setFromCamera(new THREE.Vector2(nx * 2 - 1, 1 - ny * 2), this.camera);
    const point = this.raycaster.ray.intersectPlane(this.ground, new THREE.Vector3());
    if (!point) return null;
    for (const index of this.pickable) {
      const center = plotCenter(index);
      if (Math.abs(point.x - center.x) < 0.66 && Math.abs(point.z - center.z) < 0.615) {
        return { kind: 'plot', plotIndex: index };
      }
    }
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

  private project(pos: { x: number; z: number }, x: number, y: number, w: number, h: number) {
    const point = new THREE.Vector3(pos.x, 0, pos.z).project(this.camera);
    return { x: x + (point.x + 1) * w / 2, y: y + (1 - point.y) * h / 2 };
  }

  public projectPlotToViewport(index: number, x: number, y: number, w: number, h: number) {
    return this.project(plotCenter(index), x, y, w, h);
  }

  public projectZoneToViewport(zone: FarmAnimalZoneId, x: number, y: number, w: number, h: number) {
    return this.project(zoneCenters[zone], x, y, w, h);
  }
}
