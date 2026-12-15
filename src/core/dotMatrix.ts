/**
 * GROVIA Dot-Matrix Accent Layer
 * Bespoke procedural dot-matrix engine calibrated exclusively to GROVIA's palette
 * (Deep Loam, Cedar Emerald, Dawn Amber/Brass, Ivory Clearing).
 *
 * Skills & Patterns:
 * - project-surface-dot-grids (anti-aliased regular dot lattice, coverage-safe spacing)
 * - hover-particle-dissolve (damped pointer proximity illumination & grain micro-drift)
 * - gradient-border-flashlight (smooth unclamped radial cursor light falloff)
 * - design-motion-for-shot-transitions (damped band-seam dissolve handoff)
 * - scroll-3d-scene-tour (passive scroll reading with exponential 1 - exp(-rate*dt) damping)
 * - bank-referensi: video-koi-letters-ascii, brand-breath-pattern, luxe-brndle-black-gold-tokens
 */

function hashString(input: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

/* ============================================================================
   1. SIGNATURE ACCENT: DOT-MATRIX GROVE TREE (/app Overview Keeper Desk)
   ============================================================================ */

type TreeDotKind = 'bg' | 'plinth' | 'root' | 'trunk' | 'canopy' | 'blossom' | 'fruit' | 'lantern';

interface TreeDot {
  gx: number; // normalized [0..1]
  gy: number; // normalized [0..1]
  kind: TreeDotKind;
  baseR: number;
  phase: number;
  layer: number; // height factor for sway [0..1]
  fruitIdx: number; // 0..5 for fruit cluster, -1 otherwise
  rootT: number; // 0..1 along root conduit
  tone: number; // 0..1 color variation
}

const FRUIT_CENTERS: ReadonlyArray<{ x: number; y: number; r: number }> = [
  { x: 0.34, y: 0.45, r: 0.036 },
  { x: 0.43, y: 0.31, r: 0.038 },
  { x: 0.51, y: 0.21, r: 0.036 },
  { x: 0.59, y: 0.33, r: 0.038 },
  { x: 0.67, y: 0.44, r: 0.035 },
  { x: 0.49, y: 0.42, r: 0.034 }
];

const CANOPY_PODS: ReadonlyArray<{ x: number; y: number; rx: number; ry: number }> = [
  { x: 0.33, y: 0.41, rx: 0.13, ry: 0.11 },
  { x: 0.67, y: 0.40, rx: 0.135, ry: 0.11 },
  { x: 0.42, y: 0.28, rx: 0.145, ry: 0.125 },
  { x: 0.58, y: 0.27, rx: 0.145, ry: 0.125 },
  { x: 0.50, y: 0.19, rx: 0.16, ry: 0.115 },
  { x: 0.50, y: 0.37, rx: 0.17, ry: 0.11 }
];

function distToSegment(px: number, py: number, x1: number, y1: number, x2: number, y2: number): { d: number; t: number } {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy || 1e-6;
  const t = clamp01(((px - x1) * dx + (py - y1) * dy) / lenSq);
  const cx = x1 + t * dx;
  const cy = y1 + t * dy;
  return { d: Math.hypot(px - cx, py - cy), t };
}

export class DotMatrixGroveTree {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D | null;
  private raf = 0;
  private t = 0;
  private lastTs = 0;
  private disposed = false;
  private getPaused: () => boolean;
  private reducedMotion: boolean;
  private dots: TreeDot[] = [];
  private lastCols = 0;
  private lastRows = 0;

  // Damped pointer proximity state (hover-particle-dissolve + flashlight falloff)
  private ptrTargetX = -999;
  private ptrTargetY = -999;
  private ptrX = -999;
  private ptrY = -999;
  private ptrActive = 0;
  private ptrTargetActive = 0;
  private onPtrMove: (e: PointerEvent) => void;
  private onPtrLeave: () => void;

  constructor(canvas: HTMLCanvasElement, getPaused: () => boolean, reducedMotion: boolean) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.getPaused = getPaused;
    this.reducedMotion = reducedMotion;

    const host = canvas.parentElement || canvas;
    this.onPtrMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      const rect = this.canvas.getBoundingClientRect();
      this.ptrTargetX = e.clientX - rect.left;
      this.ptrTargetY = e.clientY - rect.top;
      this.ptrTargetActive = 1;
      if (this.reducedMotion) {
        this.ptrX = this.ptrTargetX;
        this.ptrY = this.ptrTargetY;
        this.ptrActive = 1;
        this.draw(0.8);
      }
    };
    this.onPtrLeave = () => {
      this.ptrTargetActive = 0;
      if (this.reducedMotion) {
        this.ptrActive = 0;
        this.draw(0.8);
      }
    };
    host.addEventListener('pointermove', this.onPtrMove, { passive: true });
    host.addEventListener('pointerleave', this.onPtrLeave, { passive: true });

    this.rebuildGrid();
    // Static balanced frame for reduced motion (or initial frame 0)
    this.draw(reducedMotion ? 0.85 : 0);

    if (!reducedMotion) {
      this.lastTs = performance.now();
      this.loop(this.lastTs);
    }
  }

  private rebuildGrid() {
    const rect = this.canvas.getBoundingClientRect();
    const w = Math.max(260, Math.round(rect.width || 560));
    const h = Math.max(176, Math.round(rect.height || 242));
    const step = w < 420 ? 7.2 : 6.4;
    const cols = Math.floor(w / step);
    const rows = Math.floor(h / step);
    if (cols === this.lastCols && rows === this.lastRows && this.dots.length > 0) return;

    this.lastCols = cols;
    this.lastRows = rows;
    const rand = mulberry32(46630418);
    const dots: TreeDot[] = [];

    const trunkSegs: ReadonlyArray<[number, number, number, number, number]> = [
      // Main gnarled cedar trunk
      [0.50, 0.76, 0.492, 0.61, 0.032],
      [0.492, 0.61, 0.506, 0.46, 0.025],
      [0.506, 0.46, 0.50, 0.34, 0.018],
      // Left & right structural boughs
      [0.498, 0.55, 0.36, 0.43, 0.017],
      [0.504, 0.52, 0.64, 0.42, 0.017],
      [0.502, 0.44, 0.42, 0.31, 0.014],
      [0.504, 0.43, 0.58, 0.30, 0.014]
    ];

    const rootSegs: ReadonlyArray<[number, number, number, number]> = [
      [0.24, 0.78, 0.49, 0.74],
      [0.36, 0.80, 0.50, 0.75],
      [0.75, 0.78, 0.51, 0.74],
      [0.64, 0.80, 0.50, 0.75]
    ];

    const lanternX = 0.725;
    const lanternY = 0.69;

    for (let r = 0; r < rows; r++) {
      const gy = (r + 0.5) / rows;
      for (let c = 0; c < cols; c++) {
        const gx = (c + 0.5) / cols;
        const n = rand();
        const phase = gx * 7.2 + gy * 4.5 + n * 1.4;

        // 1. Check golden stock-fruit dots first (highest visual hierarchy inside canopy)
        let fruitIdx = -1;
        for (let fi = 0; fi < FRUIT_CENTERS.length; fi++) {
          const f = FRUIT_CENTERS[fi];
          const aspect = w / h;
          const dist = Math.hypot((gx - f.x) * aspect * 0.52, gy - f.y);
          if (dist <= f.r) {
            fruitIdx = fi;
            break;
          }
        }
        if (fruitIdx >= 0) {
          dots.push({
            gx,
            gy,
            kind: 'fruit',
            baseR: 1.95 + n * 0.45,
            phase,
            layer: clamp01(1 - gy),
            fruitIdx,
            rootT: 0,
            tone: n
          });
          continue;
        }

        // 2. Keeper lantern dot cluster near right root stone
        const lanDist = Math.hypot((gx - lanternX) * (w / h) * 0.55, gy - lanternY);
        if (lanDist < 0.036) {
          dots.push({
            gx,
            gy,
            kind: 'lantern',
            baseR: lanDist < 0.016 ? 2.1 : 1.35,
            phase,
            layer: 0.12,
            fruitIdx: -1,
            rootT: 0,
            tone: 1 - lanDist / 0.036
          });
          continue;
        }

        // 3. Canopy cedar clusters & sunlit top blossoms
        let canopyStrength = 0;
        for (const pod of CANOPY_PODS) {
          const dx = (gx - pod.x) / pod.rx;
          const dy = (gy - pod.y) / pod.ry;
          const d2 = dx * dx + dy * dy;
          if (d2 < 1.0) {
            canopyStrength = Math.max(canopyStrength, 1 - d2);
          }
        }

        // 4. Trunk & main cedar boughs
        let trunkHit = false;
        let trunkCore = 0;
        for (const [x1, y1, x2, y2, thick] of trunkSegs) {
          const seg = distToSegment(gx, gy, x1, y1, x2, y2);
          if (seg.d <= thick) {
            trunkHit = true;
            trunkCore = Math.max(trunkCore, 1 - seg.d / thick);
          }
        }

        if (canopyStrength > 0.08 && (!trunkHit || gy < 0.42)) {
          // Organic edge feathering so silhouette feels sculpted rather than blocky
          if (canopyStrength > 0.24 || n < canopyStrength * 3.1) {
            const isSunlitTop = gy < 0.25 && canopyStrength > 0.34 && n > 0.68;
            dots.push({
              gx,
              gy,
              kind: isSunlitTop ? 'blossom' : 'canopy',
              baseR: isSunlitTop ? 1.65 + n * 0.45 : 1.25 + canopyStrength * 1.15,
              phase,
              layer: clamp01((0.76 - gy) / 0.68),
              fruitIdx: -1,
              rootT: 0,
              tone: clamp01(canopyStrength * 0.72 + (0.44 - gy) * 0.65 + n * 0.2)
            });
            continue;
          }
        }

        if (trunkHit) {
          dots.push({
            gx,
            gy,
            kind: 'trunk',
            baseR: 1.35 + trunkCore * 0.85,
            phase,
            layer: clamp01((0.76 - gy) / 0.68) * 0.6,
            fruitIdx: -1,
            rootT: 0,
            tone: trunkCore
          });
          continue;
        }

        // 5. Root fee conduits radiating into the plinth
        let rootHit = false;
        let rootT = 0;
        for (const [x1, y1, x2, y2] of rootSegs) {
          const seg = distToSegment(gx, gy, x1, y1, x2, y2);
          if (seg.d < 0.022) {
            rootHit = true;
            rootT = seg.t;
            break;
          }
        }
        if (rootHit) {
          dots.push({
            gx,
            gy,
            kind: 'root',
            baseR: 1.45,
            phase,
            layer: 0.04,
            fruitIdx: -1,
            rootT,
            tone: n
          });
          continue;
        }

        // 6. Basalt plinth dot ellipse
        const pdx = (gx - 0.5) / 0.29;
        const pdy = (gy - 0.77) / 0.088;
        const pd2 = pdx * pdx + pdy * pdy;
        if (pd2 < 1.0 && (pd2 < 0.62 || n > 0.35)) {
          dots.push({
            gx,
            gy,
            kind: 'plinth',
            baseR: 1.1 + (1 - pd2) * 0.65,
            phase,
            layer: 0.02,
            fruitIdx: -1,
            rootT: 0,
            tone: 1 - pd2
          });
          continue;
        }

        // 7. Quiet sparse architectural dot-matrix lattice (keeps visual rhythm without noise)
        if ((r + c) % 2 === 0) {
          dots.push({
            gx,
            gy,
            kind: 'bg',
            baseR: 0.78,
            phase,
            layer: 0,
            fruitIdx: -1,
            rootT: 0,
            tone: n
          });
        }
      }
    }

    this.dots = dots;
    this.canvas.dataset.dotTreeCount = String(dots.length);
  }

  private loop = (now: number) => {
    if (this.disposed) return;
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTs) / 1000));
    this.lastTs = now;

    if (!this.getPaused() && document.visibilityState === 'visible') {
      this.t += dt;
      const damp = 1 - Math.exp(-14 * dt);
      this.ptrActive += (this.ptrTargetActive - this.ptrActive) * damp;
      if (this.ptrTargetX > -500) {
        if (this.ptrX < -500) {
          this.ptrX = this.ptrTargetX;
          this.ptrY = this.ptrTargetY;
        } else {
          this.ptrX += (this.ptrTargetX - this.ptrX) * damp;
          this.ptrY += (this.ptrTargetY - this.ptrY) * damp;
        }
      }
      this.draw(this.t);
    }

    this.raf = window.requestAnimationFrame(this.loop);
  };

  public draw(time: number) {
    const ctx = this.ctx;
    if (!ctx) return;

    this.rebuildGrid();
    const rect = this.canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(260, Math.round(rect.width || 560));
    const h = Math.max(176, Math.round(rect.height || 242));
    if (this.canvas.width !== w * dpr || this.canvas.height !== h * dpr) {
      this.canvas.width = w * dpr;
      this.canvas.height = h * dpr;
    }

    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, w, h);

    // Subtle volumetric morning dawn wash behind dot-matrix tree
    const breathGlobal = Math.sin(time * 1.15);
    const shaft = ctx.createLinearGradient(0, 0, w * 0.72, h);
    shaft.addColorStop(0, `rgba(227, 179, 76, ${(0.085 + breathGlobal * 0.02).toFixed(3)})`);
    shaft.addColorStop(0.5, 'rgba(47, 125, 79, 0.06)');
    shaft.addColorStop(1, 'rgba(8, 12, 9, 0)');
    ctx.fillStyle = shaft;
    ctx.fillRect(0, 0, w, h);

    // Sequential fruit beacon index (cycles smoothly across all 6 equity fruit clusters)
    const seqCycle = (time * 0.75) % FRUIT_CENTERS.length;
    const cursorRadius = Math.min(w, h) * 0.34;
    let cursorLitCount = 0;

    for (let i = 0; i < this.dots.length; i++) {
      const d = this.dots[i];

      // Living organic sway + breathing wave
      const swayX = d.layer > 0 ? Math.sin(time * 0.92 + d.gy * 3.8) * 3.6 * d.layer : 0;
      const breathY = d.layer > 0 ? Math.cos(time * 1.25 + d.phase * 0.5) * 1.15 * d.layer : 0;
      let px = d.gx * w + swayX;
      let py = d.gy * h + breathY;

      // Cursor proximity illumination & subtle radial micro-lift
      let prox = 0;
      if (this.ptrActive > 0.01) {
        const dx = px - this.ptrX;
        const dy = py - this.ptrY;
        const dist = Math.hypot(dx, dy);
        if (dist < cursorRadius) {
          prox = (1 - smoothstep(0, cursorRadius, dist)) * this.ptrActive;
          if (prox > 0.16 && d.kind !== 'bg') cursorLitCount++;
          // Gentle grain displacement (hover-particle-dissolve feel)
          const inv = dist > 1 ? 1 / dist : 0;
          px += dx * inv * prox * (d.kind === 'bg' ? 1.0 : 2.6);
          py += dy * inv * prox * (d.kind === 'bg' ? 1.0 : 2.6);
        }
      }

      let r = d.baseR;
      let fill = 'rgba(214,229,210,0.06)';

      if (d.kind === 'bg') {
        const wave = 0.55 + 0.45 * Math.sin(time * 0.8 + d.phase);
        const alpha = 0.04 + wave * 0.025 + prox * 0.28;
        r = d.baseR + prox * 0.75;
        fill = prox > 0.15
          ? `rgba(227, 179, 76, ${alpha.toFixed(3)})`
          : `rgba(184, 196, 182, ${alpha.toFixed(3)})`;
      } else if (d.kind === 'plinth') {
        const alpha = 0.34 + d.tone * 0.3 + prox * 0.32;
        r = d.baseR + prox * 0.45;
        fill = prox > 0.2
          ? `rgba(126, 224, 164, ${Math.min(1, alpha).toFixed(3)})`
          : `rgba(54, 82, 62, ${Math.min(1, alpha).toFixed(3)})`;
      } else if (d.kind === 'root') {
        // Emerald fee stream traveling inward toward trunk base
        const pulsePos = (time * 0.65) % 1;
        const waveDist = Math.abs(((d.rootT - pulsePos + 1.5) % 1) - 0.5);
        const surge = 1 - smoothstep(0, 0.24, waveDist);
        const alpha = 0.42 + surge * 0.56 + prox * 0.25;
        r = d.baseR + surge * 0.85 + prox * 0.55;
        fill = surge > 0.55 || prox > 0.35
          ? `rgba(227, 179, 76, ${Math.min(1, alpha).toFixed(3)})`
          : `rgba(88, 214, 144, ${Math.min(1, alpha).toFixed(3)})`;
      } else if (d.kind === 'trunk') {
        const barkWarm = 0.58 + d.tone * 0.34 + prox * 0.3;
        r = d.baseR + prox * 0.5;
        fill = prox > 0.28
          ? `rgba(227, 179, 76, ${Math.min(1, barkWarm + 0.15).toFixed(3)})`
          : d.tone > 0.55
            ? `rgba(176, 134, 78, ${Math.min(1, barkWarm).toFixed(3)})`
            : `rgba(116, 86, 58, ${Math.min(1, barkWarm).toFixed(3)})`;
      } else if (d.kind === 'canopy') {
        const breathe = 0.5 + 0.5 * Math.sin(time * 1.55 + d.phase);
        r = d.baseR * (0.88 + breathe * 0.24) + prox * 0.72;
        const luma = clamp01(d.tone + breathe * 0.16 + prox * 0.45);
        if (prox > 0.38) {
          fill = `rgba(232, 206, 126, ${(0.72 + prox * 0.28).toFixed(3)})`;
        } else if (luma > 0.72) {
          fill = `rgba(120, 216, 152, ${(0.66 + breathe * 0.28).toFixed(3)})`;
        } else if (luma > 0.42) {
          fill = `rgba(54, 154, 94, ${(0.62 + breathe * 0.28).toFixed(3)})`;
        } else {
          fill = `rgba(29, 98, 59, ${(0.56 + breathe * 0.26).toFixed(3)})`;
        }
      } else if (d.kind === 'blossom') {
        const tw = 0.65 + 0.35 * Math.sin(time * 2.0 + d.phase);
        r = d.baseR * (0.85 + tw * 0.28) + prox * 0.65;
        fill = prox > 0.25
          ? `rgba(255, 240, 184, ${Math.min(1, 0.85 + prox * 0.15).toFixed(3)})`
          : `rgba(234, 242, 224, ${(0.62 + tw * 0.32).toFixed(3)})`;
      } else if (d.kind === 'fruit') {
        // Sequential golden fruit glow wave across the 6 stock-fruit clusters!
        const rawDiff = Math.abs(d.fruitIdx - seqCycle);
        const cyclicDist = Math.min(rawDiff, FRUIT_CENTERS.length - rawDiff);
        const seqGlow = 1 - smoothstep(0, 1.15, cyclicDist);
        const boost = Math.max(seqGlow, prox);
        r = d.baseR * (0.9 + boost * 0.42);

        if (boost > 0.35) {
          // Soft concentric brass glow behind active sequential fruit dot
          ctx.beginPath();
          ctx.arc(px, py, r * 2.4, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(227, 179, 76, ${(0.18 * boost).toFixed(3)})`;
          ctx.fill();
        }
        fill = boost > 0.55
          ? `rgba(255, 242, 184, ${(0.88 + boost * 0.12).toFixed(3)})`
          : `rgba(227, 179, 76, ${(0.68 + boost * 0.28).toFixed(3)})`;
      } else if (d.kind === 'lantern') {
        const pulse = 0.6 + 0.4 * Math.sin(time * 1.9);
        r = d.baseR * (0.9 + pulse * 0.22) + prox * 0.5;
        fill = `rgba(250, 214, 118, ${(0.62 + pulse * 0.34).toFixed(3)})`;
      }

      ctx.beginPath();
      ctx.arc(px, py, Math.max(0.55, r), 0, Math.PI * 2);
      ctx.fillStyle = fill;
      ctx.fill();
    }

    // Subtle pointer halo ring when hovering over dot-matrix tree
    if (this.ptrActive > 0.04) {
      const grad = ctx.createRadialGradient(this.ptrX, this.ptrY, 2, this.ptrX, this.ptrY, cursorRadius * 0.85);
      grad.addColorStop(0, `rgba(227, 179, 76, ${(0.12 * this.ptrActive).toFixed(3)})`);
      grad.addColorStop(0.55, `rgba(110, 231, 160, ${(0.045 * this.ptrActive).toFixed(3)})`);
      grad.addColorStop(1, 'rgba(227, 179, 76, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(this.ptrX, this.ptrY, cursorRadius * 0.85, 0, Math.PI * 2);
      ctx.fill();
    }

    this.canvas.dataset.dotTreeCursorLit = String(cursorLitCount);
    ctx.restore();
  }

  public dispose() {
    this.disposed = true;
    if (this.raf) window.cancelAnimationFrame(this.raf);
    const host = this.canvas.parentElement || this.canvas;
    host.removeEventListener('pointermove', this.onPtrMove);
    host.removeEventListener('pointerleave', this.onPtrLeave);
  }
}

/* ============================================================================
   2. DOT-MATRIX HASH SEAL / STAMP (Receipts & Quantum Epoch Surfaces)
   ============================================================================ */

interface SealDot {
  tx: number; // target [0..1]
  ty: number;
  sx: number; // scattered start [0..1]
  sy: number;
  r: number;
  delay: number; // 0..0.42
  role: 'ring' | 'core' | 'glyph' | 'orbit';
  angle: number;
}

export class DotMatrixSeal {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D | null;
  private dots: SealDot[] = [];
  private reducedMotion: boolean;
  private variant: 'receipt' | 'epoch';
  private assembleProgress = 0;
  private visible = false;
  private verifyFlash = 0;
  private phase = 0;
  private raf = 0;
  private lastTs = 0;
  private disposed = false;
  private io: IntersectionObserver | null = null;

  constructor(
    canvas: HTMLCanvasElement,
    options: { seedHash: string; variant: 'receipt' | 'epoch'; reducedMotion: boolean }
  ) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.variant = options.variant;
    this.reducedMotion = options.reducedMotion;
    this.assembleProgress = options.reducedMotion ? 1 : 0;

    this.buildPattern(options.seedHash);
    this.draw();

    if (!options.reducedMotion && typeof IntersectionObserver !== 'undefined') {
      this.io = new IntersectionObserver(
        (entries) => {
          for (const e of entries) {
            if (e.isIntersecting) {
              this.visible = true;
              this.ensureLoop();
            } else {
              this.visible = false;
            }
          }
        },
        { threshold: 0.15 }
      );
      this.io.observe(this.canvas);
    } else {
      this.assembleProgress = 1;
      this.draw();
    }
  }

  private buildPattern(seedHash: string) {
    const seed = hashString(seedHash || 'GROVIA-SEAL');
    const rand = mulberry32(seed);
    const gridN = this.variant === 'epoch' ? 19 : 17;
    const half = (gridN - 1) / 2;
    const dots: SealDot[] = [];

    for (let y = 0; y < gridN; y++) {
      for (let x = 0; x < gridN; x++) {
        const nx = (x - half) / half; // -1..1
        const ny = (y - half) / half;
        const dist = Math.hypot(nx, ny);
        const angle = Math.atan2(ny, nx);

        let role: SealDot['role'] | null = null;
        let baseR = 1.15;

        if (this.variant === 'receipt') {
          // Outer circular archival seal ring with 4 cardinal notches
          if (dist >= 0.80 && dist <= 0.98) {
            const cardinal = Math.abs(nx) < 0.14 || Math.abs(ny) < 0.14;
            role = 'ring';
            baseR = cardinal ? 1.55 : 1.12;
          } else if (dist <= 0.62) {
            // Deterministic 4-way symmetric cryptographic hash glyph derived from SHA-256 bytes!
            const mx = Math.abs(x - half);
            const my = Math.abs(y - half);
            const bitIndex = (Math.round(mx) * 7 + Math.round(my) * 13) % 30;
            const hashBit = ((seed >>> bitIndex) & 1) === 1;
            const centerCore = dist < 0.22;
            if (centerCore || hashBit) {
              role = centerCore ? 'core' : 'glyph';
              baseR = centerCore ? 1.5 : 1.28;
            }
          }
        } else {
          // Quantum Epoch seal: outer cadence ring + inner orbital vacuum ring + central core
          if (dist >= 0.84 && dist <= 0.98) {
            role = 'ring';
            baseR = 1.18;
          } else if (dist >= 0.48 && dist <= 0.62) {
            role = 'orbit';
            baseR = 1.24;
          } else if (dist <= 0.24) {
            role = 'core';
            baseR = 1.48;
          } else if (Math.abs(nx) < 0.08 || Math.abs(ny) < 0.08) {
            if (dist < 0.82) {
              role = 'glyph';
              baseR = 0.95;
            }
          }
        }

        if (!role) continue;

        const tx = (x + 0.5) / gridN;
        const ty = (y + 0.5) / gridN;
        const scatterDist = 0.16 + rand() * 0.22;
        const scatterAng = angle + (rand() - 0.5) * 0.9;
        const sx = tx + Math.cos(scatterAng) * scatterDist;
        const sy = ty + Math.sin(scatterAng) * scatterDist;
        const delay = dist * 0.34 + rand() * 0.12;

        dots.push({ tx, ty, sx, sy, r: baseR, delay, role, angle });
      }
    }

    this.dots = dots;
    this.canvas.dataset.sealDots = String(dots.length);
  }

  public pulseVerified() {
    this.verifyFlash = 1;
    this.canvas.dataset.sealVerified = 'true';
    if (this.reducedMotion) {
      this.draw();
      return;
    }
    this.ensureLoop();
  }

  private ensureLoop() {
    if (this.raf || this.disposed || this.reducedMotion) return;
    this.lastTs = performance.now();
    const tick = (now: number) => {
      this.raf = 0;
      if (this.disposed) return;
      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTs) / 1000));
      this.lastTs = now;

      let keepRunning = false;
      if (this.visible && this.assembleProgress < 1) {
        this.assembleProgress = Math.min(1, this.assembleProgress + dt * 1.18);
        keepRunning = true;
      }
      if (this.verifyFlash > 0.01) {
        this.verifyFlash = Math.max(0, this.verifyFlash - dt * 1.25);
        keepRunning = true;
      }
      if (this.visible && this.variant === 'epoch' && document.visibilityState === 'visible') {
        this.phase += dt * 0.85;
        keepRunning = true;
      }

      this.draw();

      if (keepRunning && document.visibilityState === 'visible') {
        this.raf = window.requestAnimationFrame(tick);
      }
    };
    this.raf = window.requestAnimationFrame(tick);
  }

  public draw() {
    const ctx = this.ctx;
    if (!ctx) return;

    const rect = this.canvas.getBoundingClientRect();
    const size = Math.max(40, Math.round(rect.width || this.canvas.width || 64));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (this.canvas.width !== size * dpr || this.canvas.height !== size * dpr) {
      this.canvas.width = size * dpr;
      this.canvas.height = size * dpr;
    }

    const isLight = document.documentElement.dataset.theme === 'light';
    const scaleFactor = size / 68;

    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, size, size);

    const verified = this.canvas.dataset.sealVerified === 'true';

    for (let i = 0; i < this.dots.length; i++) {
      const d = this.dots[i];
      const localP = this.reducedMotion
        ? 1
        : smoothstep(d.delay, Math.min(1, d.delay + 0.56), this.assembleProgress);
      const ease = 1 - Math.pow(1 - localP, 3);
      const px = (d.sx + (d.tx - d.sx) * ease) * size;
      const py = (d.sy + (d.ty - d.sy) * ease) * size;

      let alpha = 0.25 + 0.75 * ease;
      let r = d.r * scaleFactor * (0.72 + 0.28 * ease);

      let color: string;
      if (d.role === 'ring') {
        if (this.variant === 'epoch') {
          const sweep = 0.5 + 0.5 * Math.cos(d.angle - this.phase);
          alpha *= 0.42 + sweep * 0.55;
          r *= 0.9 + sweep * 0.24;
        }
        color = isLight
          ? `rgba(148, 101, 17, ${(alpha * 0.88).toFixed(3)})`
          : `rgba(227, 179, 76, ${(alpha * 0.88).toFixed(3)})`;
      } else if (d.role === 'core') {
        const flashBoost = this.verifyFlash * 0.35;
        r *= 1 + flashBoost;
        color = verified
          ? isLight
            ? `rgba(22, 114, 58, ${Math.min(1, alpha).toFixed(3)})`
            : `rgba(126, 224, 164, ${Math.min(1, alpha).toFixed(3)})`
          : isLight
            ? `rgba(148, 101, 17, ${Math.min(1, alpha).toFixed(3)})`
            : `rgba(246, 214, 128, ${Math.min(1, alpha).toFixed(3)})`;
      } else if (d.role === 'orbit') {
        const sweep = 0.5 + 0.5 * Math.cos(d.angle + this.phase * 1.4);
        alpha *= 0.35 + sweep * 0.62;
        color = isLight
          ? `rgba(31, 99, 59, ${(alpha * 0.9).toFixed(3)})`
          : `rgba(110, 231, 160, ${(alpha * 0.88).toFixed(3)})`;
      } else {
        color = verified
          ? isLight
            ? `rgba(31, 99, 59, ${(alpha * 0.86).toFixed(3)})`
            : `rgba(110, 231, 160, ${(alpha * 0.86).toFixed(3)})`
          : isLight
            ? `rgba(31, 99, 59, ${(alpha * 0.72).toFixed(3)})`
            : `rgba(164, 212, 180, ${(alpha * 0.78).toFixed(3)})`;
      }

      ctx.beginPath();
      ctx.arc(px, py, Math.max(0.65, r), 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();
    }

    ctx.restore();
    this.canvas.dataset.sealAssembled = this.assembleProgress >= 0.98 ? 'true' : 'false';
  }

  public dispose() {
    this.disposed = true;
    if (this.raf) window.cancelAnimationFrame(this.raf);
    this.io?.disconnect();
  }
}

/* ============================================================================
   3. DAMPED BAND TRANSITION DOT-MATRIX DISSOLVE (Landing .section-rule seams)
   ============================================================================ */

// 4x4 Bayer ordered dither threshold matrix (0..1) for optical dot-matrix dissolve
const BAYER4: ReadonlyArray<number> = [
  0, 8, 2, 10,
  12, 4, 14, 6,
  3, 11, 1, 9,
  15, 7, 13, 5
].map((v) => (v + 0.5) / 16);

interface DissolveBand {
  rule: HTMLElement;
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D | null;
  mode: 'loam-emerald' | 'loam-to-clearing' | 'clearing-to-loam' | 'epoch-seam';
  dampedP: number;
  phaseOffset: number;
}

export function initBandDotDissolves(reducedMotion: boolean): (dt: number) => void {
  const rules = Array.from(document.querySelectorAll<HTMLElement>('.section-rule'));
  const bands: DissolveBand[] = rules.map((rule, idx) => {
    let canvas = rule.querySelector<HTMLCanvasElement>('canvas.rule-dot-dissolve');
    if (!canvas) {
      canvas = document.createElement('canvas');
      canvas.className = 'rule-dot-dissolve';
      canvas.setAttribute('aria-hidden', 'true');
      rule.appendChild(canvas);
    }
    const modeAttr = rule.dataset.dissolve as DissolveBand['mode'] | undefined;
    return {
      rule,
      canvas,
      ctx: canvas.getContext('2d'),
      mode: modeAttr || 'loam-emerald',
      dampedP: 0.5,
      phaseOffset: idx * 1.37
    };
  });

  let elapsed = 0;
  let renderedStatic = false;

  return (dt: number) => {
    if (reducedMotion && renderedStatic) return;
    elapsed += dt;
    const isLight = document.documentElement.dataset.theme === 'light';
    const vh = Math.max(320, window.innerHeight || 900);
    const isMobile = window.innerWidth <= 680;
    const damp = dt > 0 ? 1 - Math.exp(-8.5 * dt) : 1;

    for (const b of bands) {
      if (!reducedMotion && b.rule.dataset.off === 'true') continue;
      const rect = b.rule.getBoundingClientRect();
      const w = Math.max(240, Math.round(rect.width));
      const h = Math.max(28, Math.round(rect.height));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);

      if (b.canvas.width !== w * dpr || b.canvas.height !== h * dpr) {
        b.canvas.width = w * dpr;
        b.canvas.height = h * dpr;
      }
      if (!b.ctx) continue;

      // Passive scroll progress [0..1] as the band glides from bottom of viewport to top
      const rawP = clamp01((vh - rect.top) / (vh + h));
      b.dampedP = reducedMotion ? 0.5 : b.dampedP + (rawP - b.dampedP) * damp;
      b.rule.dataset.dissolveProgress = b.dampedP.toFixed(3);

      const ctx = b.ctx;
      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, w, h);

      const cell = isMobile ? 9 : 8;
      const cols = Math.ceil(w / cell);
      const rows = Math.ceil(h / cell);
      const east = b.rule.classList.contains('rule-east') ? -1 : 1;

      // Active brass dissolve front moves across the band as you scroll
      const waveCenterX = east > 0 ? b.dampedP : 1 - b.dampedP;

      for (let r = 0; r < rows; r++) {
        const ny = (r + 0.5) / rows; // 0 (top) -> 1 (bottom)
        const by = (r & 3) * 4;
        for (let c = 0; c < cols; c++) {
          const nx = (c + 0.5) / cols;
          const bayer = BAYER4[by + (c & 3)];

          // Gentle organic elevation contour undulation across width
          const undulate = Math.sin(nx * Math.PI * 3.0 + b.phaseOffset + elapsed * 0.45) * 0.12;
          const front = clamp01(ny + undulate + (b.dampedP - 0.5) * 0.24);
          const distToCrest = Math.abs(nx - waveCenterX);
          const crestBoost = 1 - smoothstep(0.02, 0.28, distToCrest);

          if (b.mode === 'loam-to-clearing' || b.mode === 'clearing-to-loam') {
            // Polarity-flip optical dot dissolve between Deep Loam and Morning Clearing!
            const tFlip = b.mode === 'loam-to-clearing' ? front : 1 - front;
            const threshold = tFlip * 0.92 + crestBoost * 0.14;
            if (threshold < bayer * 0.88) continue;

            const rad = (0.75 + tFlip * 1.45 + crestBoost * 0.45) * (isMobile ? 0.85 : 1);
            const alpha = clamp01(0.18 + tFlip * 0.62 + crestBoost * 0.18);
            ctx.beginPath();
            ctx.arc(c * cell + cell * 0.5, r * cell + cell * 0.5, rad, 0, Math.PI * 2);
            if (crestBoost > 0.52 && Math.abs(ny - 0.5) < 0.26) {
              ctx.fillStyle = isLight
                ? `rgba(148, 101, 17, ${(alpha * 0.82).toFixed(3)})`
                : `rgba(227, 179, 76, ${(alpha * 0.85).toFixed(3)})`;
            } else {
              // Ivory clearing dots dissolve in dark mode; deep loam dots dissolve in light mode
              ctx.fillStyle = isLight
                ? `rgba(18, 27, 20, ${(alpha * 0.55).toFixed(3)})`
                : `rgba(238, 242, 234, ${(alpha * 0.58).toFixed(3)})`;
            }
            ctx.fill();
          } else {
            // Standard cedar-emerald / dawn-brass band dissolve wave
            const edgeFade = Math.sin(ny * Math.PI); // peaks cleanly in center, dissolves to edges
            const density = edgeFade * 0.72 + crestBoost * 0.44;
            if (density < bayer * 0.92) continue;

            const rad = (0.65 + edgeFade * 0.95 + crestBoost * 0.7) * (isMobile ? 0.85 : 1);
            const alpha = clamp01(0.14 + edgeFade * 0.34 + crestBoost * 0.42);
            ctx.beginPath();
            ctx.arc(c * cell + cell * 0.5, r * cell + cell * 0.5, rad, 0, Math.PI * 2);

            if (crestBoost > 0.42) {
              ctx.fillStyle = isLight
                ? `rgba(148, 101, 17, ${(alpha * 0.82).toFixed(3)})`
                : `rgba(227, 179, 76, ${(alpha * 0.85).toFixed(3)})`;
            } else {
              ctx.fillStyle = isLight
                ? `rgba(31, 99, 59, ${(alpha * 0.65).toFixed(3)})`
                : `rgba(82, 186, 124, ${(alpha * 0.68).toFixed(3)})`;
            }
            ctx.fill();
          }
        }
      }

      ctx.restore();
    }

    if (reducedMotion) renderedStatic = true;
  };
}
