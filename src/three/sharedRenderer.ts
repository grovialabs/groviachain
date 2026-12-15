import * as THREE from 'three';
import { getStudioEnvironment } from './studioMaterials';

export type ObjectAnimator = (dt: number, elapsed: number, hoverMix: number) => void;

export interface TurntableItem {
  id: string;
  canvas: HTMLCanvasElement;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  pivot: THREE.Group;
  keyLight: THREE.DirectionalLight;
  warmRim: THREE.DirectionalLight;
  baseYaw: number;
  basePitch: number;
  yaw: number;
  pitch: number;
  targetYaw: number;
  targetPitch: number;
  hoverMix: number;
  pointerNx: number;
  pointerNy: number;
  hovered: boolean;
  visible: boolean;
  dirty: boolean;
  idleTimer: number;
  phase: number;
  onAnimate?: ObjectAnimator;
}

/**
 * Shared transparent Studio WebGLRenderer with PMREM environment reflections
 * Skills: 3d-feature-objects, light-photorealistic-threejs-sets
 * - Continuous subtle living idle motion (needles, gimbals, light play, breathing pose) on visible cards
 * - Adaptive frame budget: ~30fps idle when visible, full 60fps when hovered, 0fps off-screen/paused/reducedMotion
 * - Dynamic studio specular rim light reacts to pointer position across brushed metal and sapphire crystal
 */
export class SharedObjectRenderer {
  private renderer: THREE.WebGLRenderer | null = null;
  private envMap: THREE.Texture | null = null;
  private items: TurntableItem[] = [];
  private observer: IntersectionObserver | null = null;
  private paused = false;
  private reducedMotion = false;
  private elapsed = 0;

  constructor(reducedMotion: boolean) {
    this.reducedMotion = reducedMotion;
    try {
      const offscreen = document.createElement('canvas');
      offscreen.width = 640;
      offscreen.height = 640;
      this.renderer = new THREE.WebGLRenderer({
        canvas: offscreen,
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance'
      });
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = 1.2;
      this.renderer.outputColorSpace = THREE.SRGBColorSpace;
      this.envMap = getStudioEnvironment(this.renderer);
    } catch {
      this.renderer = null;
    }

    this.observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const item = this.items.find((it) => it.canvas === entry.target);
          if (item) {
            item.visible = entry.isIntersecting;
            if (item.visible) item.dirty = true;
          }
        }
      },
      { rootMargin: '180px 0px' }
    );
  }

  public setPaused(p: boolean) {
    this.paused = p;
  }

  private disposeItem(item: TurntableItem) {
    this.observer?.unobserve(item.canvas);
    item.scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
        else obj.material.dispose();
      }
    });
  }

  public register(config: {
    id: string;
    canvas: HTMLCanvasElement;
    buildObject: (scene: THREE.Scene) => THREE.Group;
    baseYaw?: number;
    basePitch?: number;
    cameraZ?: number;
    fov?: number;
    onAnimate?: ObjectAnimator;
  }): TurntableItem {
    // Clean up existing registration for same ID (e.g. when receipts list re-renders)
    const existingIdx = this.items.findIndex((it) => it.id === config.id);
    if (existingIdx >= 0) {
      this.disposeItem(this.items[existingIdx]);
      this.items.splice(existingIdx, 1);
    }

    const scene = new THREE.Scene();
    if (this.envMap) {
      scene.environment = this.envMap;
    }

    const camera = new THREE.PerspectiveCamera(config.fov ?? 31, 1, 0.1, 40);
    camera.position.set(0, 0.18, config.cameraZ ?? 4.25);
    camera.lookAt(0, 0, 0);

    // Unified Saltmere-grade 3-point studio lighting recipe (broad ivory key, cool steel rim, warm brass bounce)
    const keyLight = new THREE.DirectionalLight(0xfff1d6, 2.85);
    keyLight.position.set(-3.2, 4.6, 4.4);
    scene.add(keyLight);

    const rim = new THREE.DirectionalLight(0xa6d8ee, 1.9);
    rim.position.set(4.2, 2.4, -3.2);
    scene.add(rim);

    const warmRim = new THREE.DirectionalLight(0xf2c86b, 1.25);
    warmRim.position.set(-2.8, -2.2, 2.4);
    scene.add(warmRim);

    const fill = new THREE.HemisphereLight(0xdce8e0, 0x101913, 0.9);
    scene.add(fill);

    const pivot = new THREE.Group();
    const obj = config.buildObject(scene);
    pivot.add(obj);
    scene.add(pivot);

    const builtAnimator = (obj.userData?.animate as ObjectAnimator | undefined) || config.onAnimate;
    const baseYaw = config.baseYaw ?? -0.26;
    const basePitch = config.basePitch ?? 0.14;
    pivot.rotation.set(basePitch, baseYaw, 0);

    const phase = (this.items.length * 1.37) % (Math.PI * 2);

    const item: TurntableItem = {
      id: config.id,
      canvas: config.canvas,
      scene,
      camera,
      pivot,
      keyLight,
      warmRim,
      baseYaw,
      basePitch,
      yaw: baseYaw,
      pitch: basePitch,
      targetYaw: baseYaw,
      targetPitch: basePitch,
      hoverMix: 0,
      pointerNx: 0,
      pointerNy: 0,
      hovered: false,
      visible: true,
      dirty: true,
      idleTimer: 0,
      phase,
      onAnimate: builtAnimator
    };

    const host = config.canvas.closest('.flash-card, .root-pillar, .macro-plate, .predict-calyx-col') as HTMLElement | null;
    if (host) {
      host.addEventListener('pointerenter', () => {
        if (this.reducedMotion) return;
        item.hovered = true;
        item.dirty = true;
      });
      host.addEventListener('pointermove', (e: PointerEvent) => {
        if (this.reducedMotion || e.pointerType === 'touch') return;
        const rect = host.getBoundingClientRect();
        const nx = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
        const ny = ((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 - 1;
        item.pointerNx = nx;
        item.pointerNy = ny;
        item.targetYaw = item.baseYaw + nx * 0.72;
        item.targetPitch = item.basePitch + ny * 0.24;
        item.dirty = true;
      });
      host.addEventListener('pointerleave', () => {
        item.hovered = false;
        item.pointerNx = 0;
        item.pointerNy = 0;
        item.targetYaw = item.baseYaw;
        item.targetPitch = item.basePitch;
        item.dirty = true;
      });
    }

    this.items.push(item);
    this.observer?.observe(config.canvas);
    // Run one settled pose tick at t=0
    item.onAnimate?.(0, phase, 0);
    this.renderItem(item);
    return item;
  }

  public nudgeTurn(id: string, deltaRad = 0.75) {
    const item = this.items.find((it) => it.id === id);
    if (!item) return;
    item.baseYaw += deltaRad;
    item.targetYaw = item.baseYaw;
    if (this.reducedMotion) {
      item.yaw = item.baseYaw;
      item.pivot.rotation.y = item.yaw;
    }
    item.dirty = true;
    this.renderItem(item);
  }

  public tick(dt: number) {
    if (!this.renderer || this.paused) return;
    this.elapsed += dt;
    const damp = 1 - Math.exp(-10 * dt);
    const hoverDamp = 1 - Math.exp(-7 * dt);
    const isMobile = window.innerWidth <= 680;
    const idleInterval = isMobile ? 0.05 : 0.032; // ~20fps mobile idle, ~30fps desktop idle, 60fps hover

    for (const item of this.items) {
      if (!item.visible) continue;

      if (this.reducedMotion) {
        if (item.dirty) {
          item.yaw = item.targetYaw;
          item.pitch = item.targetPitch;
          item.pivot.rotation.set(item.pitch, item.yaw, 0);
          this.renderItem(item);
          item.dirty = false;
        }
        continue;
      }

      item.idleTimer += dt;
      const shouldStep = item.hovered || item.dirty || item.idleTimer >= idleInterval;
      if (!shouldStep) continue;

      const stepDt = item.hovered ? dt : Math.min(0.08, item.idleTimer || dt);
      item.idleTimer = 0;

      if (item.hovered) {
        item.targetYaw += 0.54 * stepDt;
      }

      item.hoverMix += ((item.hovered ? 1 : 0) - item.hoverMix) * hoverDamp;

      // Subtle living breathing yaw/pitch drift when idle so objects never feel frozen
      const t = this.elapsed + item.phase;
      const idleYawOffset = Math.sin(t * 0.78) * 0.068 * (1 - item.hoverMix);
      const idlePitchOffset = Math.cos(t * 0.62) * 0.032 * (1 - item.hoverMix);

      const goalYaw = item.targetYaw + idleYawOffset;
      const goalPitch = item.targetPitch + idlePitchOffset;

      const dy = Math.atan2(Math.sin(goalYaw - item.yaw), Math.cos(goalYaw - item.yaw));
      const dp = goalPitch - item.pitch;
      item.yaw += dy * damp;
      item.pitch += dp * damp;
      item.pivot.rotation.set(item.pitch, item.yaw, 0);

      // Dynamic studio light play: subtle sweeping key & brass rim highlights across bezels/crystals
      const lx = -3.2 + Math.sin(t * 0.85) * 0.9 + item.pointerNx * 2.2 * item.hoverMix;
      const ly = 4.6 + Math.cos(t * 0.65) * 0.45 - item.pointerNy * 1.1 * item.hoverMix;
      item.keyLight.position.set(lx, ly, 4.4);
      item.warmRim.position.set(-2.8 + Math.cos(t * 0.72) * 1.1, -2.2 + Math.sin(t * 0.55) * 0.5, 2.4);
      item.warmRim.intensity = 1.2 + Math.sin(t * 1.4) * 0.16 + item.hoverMix * 0.35;

      // Articulated internal instrument animation (needles, gimbals, embers, laser cavities, balance beam)
      item.onAnimate?.(stepDt, t, item.hoverMix);

      this.renderItem(item);
      item.dirty = false;
    }
  }

  private renderItem(item: TurntableItem) {
    if (!this.renderer) return;
    const rect = item.canvas.getBoundingClientRect();
    const cssW = Math.max(120, Math.round(rect.width || item.canvas.clientWidth || 260));
    const cssH = Math.max(100, Math.round(rect.height || item.canvas.clientHeight || 200));
    const maxDpr = window.innerWidth <= 680 ? 1.5 : 2;
    const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
    const w = Math.min(820, Math.round(cssW * dpr));
    const h = Math.min(820, Math.round(cssH * dpr));

    if (item.canvas.width !== w || item.canvas.height !== h) {
      item.canvas.width = w;
      item.canvas.height = h;
    }

    this.renderer.setPixelRatio(1);
    this.renderer.setSize(w, h, false);
    item.camera.aspect = w / h;
    item.camera.updateProjectionMatrix();
    this.renderer.clear();
    this.renderer.render(item.scene, item.camera);

    const ctx = item.canvas.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, w, h);
      ctx.drawImage(this.renderer.domElement, 0, 0, w, h);
    }
  }

  public dispose() {
    this.observer?.disconnect();
    for (const item of this.items) {
      this.disposeItem(item);
    }
    this.items = [];
    this.renderer?.dispose();
    this.renderer = null;
  }
}
