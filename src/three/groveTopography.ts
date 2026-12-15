import * as THREE from 'three';

/**
 * Unified Analytical Height-Field for GROVIA Valley (interactive-topography skill)
 * Shared by Band 4 (Cinematic 2m Plan-View Contour Atlas) and Band 7 (Full-Bleed 3D Raised Relief + Seismic Wave).
 */
export function groveElevation(nx: number, ny: number): number {
  const x = nx * 3.8;
  const y = ny * 3.1;
  const ridge1 = Math.exp(-Math.pow((x + 0.78) * 0.68, 2) - Math.pow((y - 0.32) * 0.62, 2)) * 18.5;
  const ridge2 = Math.exp(-Math.pow((x - 1.05) * 0.65, 2) - Math.pow((y + 0.48) * 0.68, 2)) * 15.2;
  const ridge3 = Math.exp(-Math.pow((x - 0.1) * 0.85, 2) - Math.pow((y + 1.45) * 0.72, 2)) * 11.4;
  const valley = -Math.exp(-Math.pow((x * 0.52 + y * 0.58) * 1.35, 2)) * 6.8;
  const fine =
    Math.sin(x * 2.1 + y * 1.4) * 1.85 +
    Math.cos(x * 1.6 - y * 2.3) * 1.45 +
    Math.sin(x * 3.6 - y * 3.0) * 0.68;
  return ridge1 + ridge2 + ridge3 + valley + fine + 10.5;
}

interface CachedContourLevel {
  level: number;
  isIndex: boolean;
  segments: Float32Array;
}

/**
 * Band 4: Cinematic Scroll-Driven 2m Topographic Contour Atlas
 * - Scroll-linked contour reveal & flowing topographic energy
 * - Travelling luminous surveyor beam along the 5-stage spline route
 * - Stage marker ignition + radar ripple rings + elevation survey annotations
 * - Parallax depth washes & drifting golden map spores
 */
export class GroveContourAtlas {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D | null;
  private pointer = { x: -999, y: -999, active: false };
  private activeStage = 0;
  private scrollProgress = 0.65;
  private elapsed = 0;
  private reducedMotion = false;
  private visible = true;
  private cachedW = 0;
  private cachedH = 0;
  private cachedLevels: CachedContourLevel[] = [];
  private spores: { x: number; y: number; vx: number; vy: number; r: number; phase: number }[] = [];
  private observer: IntersectionObserver | null = null;
  private resizeObserver: ResizeObserver | null = null;

  constructor(canvas: HTMLCanvasElement, reducedMotion: boolean) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.reducedMotion = reducedMotion;

    for (let i = 0; i < 48; i++) {
      this.spores.push({
        x: Math.random(),
        y: Math.random(),
        vx: (Math.random() - 0.3) * 0.014,
        vy: (Math.random() - 0.5) * 0.01,
        r: 1 + Math.random() * 1.8,
        phase: Math.random() * Math.PI * 2
      });
    }

    const sheet = canvas.parentElement;
    if (sheet) {
      sheet.addEventListener('pointermove', (e: PointerEvent) => {
        if (this.reducedMotion || e.pointerType === 'touch') return;
        const r = this.canvas.getBoundingClientRect();
        this.pointer.x = e.clientX - r.left;
        this.pointer.y = e.clientY - r.top;
        this.pointer.active = true;
      });
      sheet.addEventListener('pointerleave', () => {
        this.pointer.active = false;
      });
    }

    this.observer = new IntersectionObserver(
      (entries) => {
        this.visible = entries[0]?.isIntersecting ?? true;
      },
      { rootMargin: '140px 0px' }
    );
    this.observer.observe(canvas);

    this.resizeObserver = new ResizeObserver(() => {
      this.cachedW = 0;
      this.draw();
    });
    this.resizeObserver.observe(canvas);
    this.draw();
  }

  public setStage(idx: number) {
    this.activeStage = idx;
    this.draw();
  }

  public setScrollProgress(p: number) {
    this.scrollProgress = THREE.MathUtils.clamp(p, 0, 1);
  }

  private buildContours(w: number, h: number) {
    const cols = w < 680 ? 48 : 92;
    const rows = w < 680 ? 30 : 54;
    const cw = w / cols;
    const ch = h / rows;

    const field: number[][] = [];
    for (let r = 0; r <= rows; r++) {
      const row: number[] = [];
      for (let c = 0; c <= cols; c++) {
        row.push(groveElevation((c / cols) * 2 - 1, (r / rows) * 2 - 1));
      }
      field.push(row);
    }

    const levels: CachedContourLevel[] = [];
    for (let level = 4; level <= 30; level += 2) {
      const segs: number[] = [];
      const addTri = (
        x0: number, y0: number, v0: number,
        x1: number, y1: number, v1: number,
        x2: number, y2: number, v2: number
      ) => {
        const pts: [number, number][] = [];
        const edge = (ax: number, ay: number, av: number, bx: number, by: number, bv: number) => {
          if ((av < level && bv >= level) || (bv < level && av >= level)) {
            const t = (level - av) / (bv - av);
            pts.push([ax + (bx - ax) * t, ay + (by - ay) * t]);
          }
        };
        edge(x0, y0, v0, x1, y1, v1);
        edge(x1, y1, v1, x2, y2, v2);
        edge(x2, y2, v2, x0, y0, v0);
        if (pts.length === 2) {
          segs.push(pts[0][0], pts[0][1], pts[1][0], pts[1][1]);
        }
      };

      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const x0 = c * cw;
          const y0 = r * ch;
          const x1 = (c + 1) * cw;
          const y1 = (r + 1) * ch;
          addTri(x0, y0, field[r][c], x1, y0, field[r][c + 1], x1, y1, field[r + 1][c + 1]);
          addTri(x0, y0, field[r][c], x1, y1, field[r + 1][c + 1], x0, y1, field[r + 1][c]);
        }
      }
      levels.push({ level, isIndex: level % 10 === 0, segments: new Float32Array(segs) });
    }
    this.cachedLevels = levels;
    this.cachedW = w;
    this.cachedH = h;
  }

  public tick(dt = 0.016) {
    if (!this.visible) return;
    if (!this.reducedMotion) {
      this.elapsed += dt;
      this.draw();
    }
  }

  public draw() {
    if (!this.ctx) return;
    const rect = this.canvas.getBoundingClientRect();
    const w = Math.max(320, Math.round(rect.width || 1200));
    const h = Math.max(360, Math.round(rect.height || 620));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    if (this.canvas.width !== Math.round(w * dpr) || this.canvas.height !== Math.round(h * dpr)) {
      this.canvas.width = Math.round(w * dpr);
      this.canvas.height = Math.round(h * dpr);
    }
    if (this.cachedW !== w || this.cachedH !== h) {
      this.buildContours(w, h);
    }

    const ctx = this.ctx;
    ctx.save();
    ctx.scale(dpr, dpr);

    const isLight = document.documentElement.dataset.theme === 'light';
    ctx.fillStyle = isLight ? '#e8eee3' : '#060c08';
    ctx.fillRect(0, 0, w, h);

    // Rich multi-layer parallax atmospheric valley wash (zero dead black expanses!)
    const parallaxX = (this.scrollProgress - 0.5) * 48 + (this.pointer.active ? (this.pointer.x / w - 0.5) * 24 : 0);
    const parallaxY = (this.scrollProgress - 0.5) * 28;

    const bg1 = ctx.createRadialGradient(w * 0.25 + parallaxX, h * 0.38 + parallaxY, 20, w * 0.25 + parallaxX, h * 0.38 + parallaxY, w * 0.48);
    bg1.addColorStop(0, isLight ? 'rgba(31, 99, 59, 0.14)' : 'rgba(42, 128, 78, 0.20)');
    bg1.addColorStop(1, 'transparent');
    ctx.fillStyle = bg1;
    ctx.fillRect(0, 0, w, h);

    const bg2 = ctx.createRadialGradient(w * 0.74 - parallaxX * 0.7, h * 0.56 - parallaxY * 0.5, 20, w * 0.74 - parallaxX * 0.7, h * 0.56 - parallaxY * 0.5, w * 0.44);
    bg2.addColorStop(0, isLight ? 'rgba(148, 101, 17, 0.14)' : 'rgba(227, 179, 76, 0.16)');
    bg2.addColorStop(1, 'transparent');
    ctx.fillStyle = bg2;
    ctx.fillRect(0, 0, w, h);

    // Subtle cartographic survey grid ticks
    ctx.strokeStyle = isLight ? 'rgba(18, 27, 20, 0.055)' : 'rgba(214, 229, 210, 0.045)';
    ctx.lineWidth = 1;
    const gridStep = w < 680 ? 80 : 120;
    ctx.beginPath();
    for (let gx = (gridStep + (parallaxX * 0.3) % gridStep); gx < w; gx += gridStep) {
      ctx.moveTo(gx, 0);
      ctx.lineTo(gx, h);
    }
    ctx.stroke();

    // Scroll-flowing 2m elevation contour lines with pulsing topographic wave!
    const waveBand = 6 + ((this.elapsed * 2.8 + this.scrollProgress * 22) % 26);
    const drawCutoffX = w * (0.28 + 0.78 * Math.min(1, this.scrollProgress * 1.35 + 0.35));

    for (const lv of this.cachedLevels) {
      const distBand = Math.abs(lv.level - waveBand);
      const pulse = Math.exp(-distBand * distBand * 0.14);
      const shiftY = Math.sin(this.elapsed * 0.55 + lv.level * 0.32) * (this.reducedMotion ? 0 : 2.2);

      ctx.beginPath();
      const s = lv.segments;
      for (let i = 0; i < s.length; i += 4) {
        if (s[i] > drawCutoffX && !this.reducedMotion) continue;
        ctx.moveTo(s[i], s[i + 1] + shiftY);
        ctx.lineTo(s[i + 2], s[i + 3] + shiftY);
      }

      ctx.lineWidth = lv.isIndex ? 1.35 + pulse * 0.7 : 0.7 + pulse * 0.45;
      if (isLight) {
        ctx.strokeStyle = lv.isIndex
          ? `rgba(148, 101, 17, ${(0.28 + pulse * 0.35).toFixed(3)})`
          : `rgba(24, 64, 40, ${(0.12 + pulse * 0.2).toFixed(3)})`;
      } else {
        ctx.strokeStyle = lv.isIndex
          ? `rgba(232, 186, 84, ${(0.28 + pulse * 0.46).toFixed(3)})`
          : `rgba(128, 198, 152, ${(0.11 + pulse * 0.24).toFixed(3)})`;
      }
      ctx.stroke();
    }

    // Cartographic elevation callout ticks (+12m, +18m, +24m)
    ctx.font = '500 10.5px "Spline Sans Mono", monospace';
    ctx.fillStyle = isLight ? 'rgba(18, 27, 20, 0.38)' : 'rgba(214, 229, 210, 0.34)';
    const elevMarks: [number, number, string][] = [
      [w * 0.18, h * 0.22, '+12m LOAM'],
      [w * 0.46, h * 0.19, '+24m CREST'],
      [w * 0.77, h * 0.25, '+18m RIDGE'],
      [w * 0.62, h * 0.74, '+14m BASIN']
    ];
    for (const [mx, my, txt] of elevMarks) {
      ctx.fillText(txt, mx + parallaxX * 0.22, my);
    }

    // 5 Stage Coordinates matching the DOM station nodes
    const trailPts: [number, number][] = [
      [w * 0.11, h * 0.48],
      [w * 0.30, h * 0.36],
      [w * 0.50, h * 0.52],
      [w * 0.70, h * 0.38],
      [w * 0.89, h * 0.54]
    ];

    // Helper to sample smooth polyline along the 5 stages
    const sampleRoute = (u: number): [number, number] => {
      const scaled = THREE.MathUtils.clamp(u, 0, 1) * (trailPts.length - 1);
      const idx = Math.min(trailPts.length - 2, Math.floor(scaled));
      const f = scaled - idx;
      const p0 = trailPts[idx];
      const p1 = trailPts[idx + 1];
      const smooth = f * f * (3 - 2 * f);
      return [p0[0] + (p1[0] - p0[0]) * f, p0[1] + (p1[1] - p0[1]) * smooth];
    };

    // Base dashed surveyor route
    ctx.save();
    ctx.setLineDash([4, 6]);
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = isLight ? 'rgba(31, 99, 59, 0.42)' : 'rgba(132, 204, 155, 0.36)';
    ctx.beginPath();
    for (let i = 0; i <= 60; i++) {
      const [px, py] = sampleRoute(i / 60);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
    ctx.restore();

    // Ignited progress trail up to activeStage + travelling golden photon light!
    const activeFrac = this.activeStage / 4;
    const travelU = this.reducedMotion ? activeFrac : (this.elapsed * 0.18) % 1;

    ctx.save();
    ctx.lineWidth = 2.6;
    const routeGrad = ctx.createLinearGradient(trailPts[0][0], 0, trailPts[4][0], 0);
    routeGrad.addColorStop(0, 'rgba(92, 214, 144, 0.85)');
    routeGrad.addColorStop(0.5, 'rgba(235, 190, 82, 0.95)');
    routeGrad.addColorStop(1, 'rgba(255, 224, 134, 0.95)');
    ctx.strokeStyle = routeGrad;
    ctx.beginPath();
    const activeSteps = Math.max(4, Math.round(activeFrac * 60));
    for (let i = 0; i <= activeSteps; i++) {
      const [px, py] = sampleRoute(i / 60);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();

    // Travelling light comet gliding continuously along the entire route!
    const [tx, ty] = sampleRoute(travelU);
    const cometGlow = ctx.createRadialGradient(tx, ty, 2, tx, ty, 54);
    cometGlow.addColorStop(0, 'rgba(255, 240, 186, 0.92)');
    cometGlow.addColorStop(0.35, 'rgba(227, 179, 76, 0.36)');
    cometGlow.addColorStop(1, 'transparent');
    ctx.fillStyle = cometGlow;
    ctx.beginPath();
    ctx.arc(tx, ty, 54, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#fff5cf';
    ctx.beginPath();
    ctx.arc(tx, ty, 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Active stage expanding beacon rings + pointer localized spotlight
    const [sx, sy] = trailPts[this.activeStage] ?? trailPts[0];
    const pulseR = 24 + ((this.elapsed * 26) % 44);
    ctx.strokeStyle = isLight
      ? `rgba(148, 101, 17, ${(0.55 * (1 - (pulseR - 24) / 44)).toFixed(3)})`
      : `rgba(227, 179, 76, ${(0.65 * (1 - (pulseR - 24) / 44)).toFixed(3)})`;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(sx, sy, pulseR, 0, Math.PI * 2);
    ctx.stroke();

    const hlX = this.pointer.active ? this.pointer.x : sx;
    const hlY = this.pointer.active ? this.pointer.y : sy;
    const hl = ctx.createRadialGradient(hlX, hlY, 8, hlX, hlY, 220);
    hl.addColorStop(0, isLight ? 'rgba(148, 101, 17, 0.16)' : 'rgba(227, 179, 76, 0.22)');
    hl.addColorStop(1, 'transparent');
    ctx.fillStyle = hl;
    ctx.fillRect(0, 0, w, h);

    // Floating golden survey spores across the contour atlas
    for (const sp of this.spores) {
      if (!this.reducedMotion) {
        sp.x = (sp.x + sp.vx * 0.016 + 1) % 1;
        sp.y = (sp.y + sp.vy * 0.016 + 1) % 1;
      }
      const alpha = 0.22 + 0.28 * Math.sin(this.elapsed * 1.8 + sp.phase);
      ctx.fillStyle = isLight ? `rgba(148, 101, 17, ${alpha.toFixed(2)})` : `rgba(235, 192, 92, ${alpha.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(sp.x * w, sp.y * h, sp.r, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  public dispose() {
    this.observer?.disconnect();
    this.resizeObserver?.disconnect();
  }
}

/**
 * Band 7: Full-Bleed 3D Raised Topographic Relief + Atmospheric Horizon Glow + Stars/Spores + 1.5s Seismic Wave
 * Zero empty black void anywhere above the relief terrain!
 */
export class QuantumReliefScene {
  private canvas: HTMLCanvasElement;
  private renderer: THREE.WebGLRenderer | null = null;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private terrainMat: THREE.ShaderMaterial;
  private wavePointsMat: THREE.ShaderMaterial;
  private skyMat: THREE.ShaderMaterial;
  private skySporesMat: THREE.ShaderMaterial;

  private waveOrigin = new THREE.Vector2(0, 0);
  private waveTime = 99;
  private hoverWorld = new THREE.Vector2(99, 99);
  private visible = true;
  private paused = false;
  private reducedMotion = false;
  private elapsed = 0;
  private observer: IntersectionObserver | null = null;
  private resizeObserver: ResizeObserver | null = null;

  constructor(canvas: HTMLCanvasElement, reducedMotion: boolean) {
    this.canvas = canvas;
    this.reducedMotion = reducedMotion;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(40, 16 / 9, 0.1, 80);
    // Cinematic low sweeping vantage across full-bleed valley ridges toward glowing dawn horizon
    this.camera.position.set(-1.8, 3.85, 7.6);
    this.camera.lookAt(-0.3, 0.72, -2.4);

    try {
      this.renderer = new THREE.WebGLRenderer({
        canvas,
        antialias: true,
        alpha: false,
        powerPreference: 'high-performance'
      });
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    } catch {
      this.renderer = null;
    }

    // === Full-Bleed Atmospheric Sky, Horizon Dawn Glow & Quantum Aurora Veil (eliminates black void!) ===
    this.skyMat = new THREE.ShaderMaterial({
      depthWrite: false,
      uniforms: {
        uTime: { value: 0 },
        uLightMode: { value: 0 }
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        varying vec2 vUv;
        uniform float uTime;
        uniform float uLightMode;
        void main() {
          // Deep pine twilight zenith melting into glowing emerald-gold horizon
          vec3 darkZenith = vec3(0.03, 0.065, 0.052);
          vec3 darkMid = vec3(0.075, 0.17, 0.125);
          vec3 darkGlow = vec3(0.42, 0.34, 0.16);

          vec3 lightZenith = vec3(0.76, 0.84, 0.77);
          vec3 lightMid = vec3(0.86, 0.90, 0.84);
          vec3 lightGlow = vec3(0.95, 0.88, 0.70);

          vec3 zenith = mix(darkZenith, lightZenith, uLightMode);
          vec3 mid = mix(darkMid, lightMid, uLightMode);
          vec3 glow = mix(darkGlow, lightGlow, uLightMode);

          float h = vUv.y;
          vec3 col = mix(glow, mid, smoothstep(0.18, 0.56, h));
          col = mix(col, zenith, smoothstep(0.52, 0.96, h));

          // Soft rolling quantum aurora curtains across upper atmosphere
          float band1 = sin(vUv.x * 6.2 + uTime * 0.25 + sin(vUv.y * 5.0)) * 0.5 + 0.5;
          float band2 = cos(vUv.x * 9.5 - uTime * 0.18) * 0.5 + 0.5;
          float aurora = pow(band1 * band2, 2.2) * smoothstep(0.32, 0.72, h) * smoothstep(0.98, 0.62, h);
          vec3 auroraCol = mix(vec3(0.28, 0.76, 0.52), vec3(0.95, 0.76, 0.34), band2);
          col += auroraCol * aurora * mix(0.26, 0.12, uLightMode);

          // Distant glowing horizon ridge silhouettes
          float rFar = 0.34 + 0.06 * sin(vUv.x * 7.5 + 0.8) + 0.035 * cos(vUv.x * 16.0);
          float farMask = smoothstep(rFar + 0.02, rFar - 0.015, h);
          col = mix(col, mix(vec3(0.04, 0.10, 0.075), vec3(0.56, 0.68, 0.58), uLightMode), farMask * 0.78);

          gl_FragColor = vec4(col, 1.0);
        }
      `
    });
    const skyPlane = new THREE.Mesh(new THREE.PlaneGeometry(54, 24), this.skyMat);
    skyPlane.position.set(-0.2, 4.2, -16.5);
    this.scene.add(skyPlane);

    // === Upper-Sky Stars & Drifting Quantum Spores ===
    const starCount = window.innerWidth <= 680 ? 180 : 420;
    const sPos = new Float32Array(starCount * 3);
    const sSeed = new Float32Array(starCount * 2);
    for (let i = 0; i < starCount; i++) {
      sPos[i * 3] = (Math.random() - 0.5) * 32;
      sPos[i * 3 + 1] = 0.6 + Math.random() * 9.2;
      sPos[i * 3 + 2] = -14 + Math.random() * 14;
      sSeed[i * 2] = Math.random() * 6.28;
      sSeed[i * 2 + 1] = Math.random();
    }
    const sGeo = new THREE.BufferGeometry();
    sGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
    sGeo.setAttribute('aSeed', new THREE.BufferAttribute(sSeed, 2));
    this.skySporesMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) }
      },
      vertexShader: `
        attribute vec2 aSeed;
        uniform float uTime;
        uniform float uPixelRatio;
        varying float vA;
        varying float vWarm;
        void main() {
          vec3 p = position;
          p.x += sin(uTime * 0.25 + aSeed.x) * 0.35;
          p.y += cos(uTime * 0.32 + aSeed.x * 1.4) * 0.18;
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = mix(1.4, 3.6, aSeed.y) * uPixelRatio;
          vA = 0.32 + 0.55 * (0.5 + 0.5 * sin(uTime * 1.6 + aSeed.x * 3.0));
          vWarm = aSeed.y;
        }
      `,
      fragmentShader: `
        varying float vA;
        varying float vWarm;
        void main() {
          vec2 c = gl_PointCoord - vec2(0.5);
          float r2 = dot(c, c);
          if (r2 > 0.25) discard;
          vec3 col = mix(vec3(0.68, 0.94, 0.78), vec3(1.0, 0.86, 0.50), vWarm);
          gl_FragColor = vec4(col, exp(-r2 * 12.0) * vA * 0.8);
        }
      `
    });
    this.scene.add(new THREE.Points(sGeo, this.skySporesMat));

    // === Full-Bleed Sweeping 3D Displaced Relief Terrain ===
    const segs = window.innerWidth <= 680 ? 84 : 144;
    const planeGeo = new THREE.PlaneGeometry(26, 20, segs, segs);
    planeGeo.rotateX(-Math.PI / 2);
    const pos = planeGeo.attributes.position;
    const elevs = new Float32Array(pos.count);

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const nx = x / 10.0;
      const nz = z / 8.5;
      const backLift = THREE.MathUtils.clamp((-z + 2.0) * 0.085, 0, 1.4);
      const h = groveElevation(nx, nz) * 0.145 + backLift;
      pos.setY(i, h - 1.55);
      elevs[i] = h;
    }
    planeGeo.setAttribute('aElev', new THREE.BufferAttribute(elevs, 1));
    planeGeo.computeVertexNormals();

    this.terrainMat = new THREE.ShaderMaterial({
      uniforms: {
        uHover: { value: new THREE.Vector2(99, 99) },
        uWaveOrigin: { value: new THREE.Vector2(0, 0) },
        uWaveAge: { value: 99.0 },
        uLightMode: { value: 0.0 },
        uTime: { value: 0.0 }
      },
      vertexShader: `
        attribute float aElev;
        varying float vElev;
        varying vec3 vNormal;
        varying vec3 vWorldPos;
        void main() {
          vElev = aElev;
          vNormal = normalize(normalMatrix * normal);
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        varying float vElev;
        varying vec3 vNormal;
        varying vec3 vWorldPos;
        uniform vec2 uHover;
        uniform vec2 uWaveOrigin;
        uniform float uWaveAge;
        uniform float uLightMode;
        uniform float uTime;
        void main() {
          vec3 lightDir = normalize(vec3(-0.72, 0.56, 0.42));
          float ndl = max(dot(normalize(vNormal), lightDir), 0.0);
          float rim = pow(1.0 - max(dot(normalize(vNormal), vec3(0.0, 0.55, 0.83)), 0.0), 2.3);

          // Crisp analytical isolines
          float level = vElev * 6.8;
          float dLine = abs(fract(level + 0.5) - 0.5);
          float isoline = 1.0 - smoothstep(0.022, 0.068, dLine);
          float majorLine = 1.0 - smoothstep(0.015, 0.048, abs(fract(vElev * 1.7 + 0.5) - 0.5));

          float dHover = length(vWorldPos.xz - uHover);
          float hoverGlow = exp(-dHover * dHover * 0.22);

          // Subtle ambient quantum shimmer ring across ridges
          float ambientPulse = exp(-pow(fract(vElev * 0.45 - uTime * 0.08) - 0.5, 2.0) * 32.0) * 0.24;

          // 1.5s seismic wavefront
          float waveRadius = uWaveAge * 10.5;
          float dWave = length(vWorldPos.xz - uWaveOrigin);
          float crest = exp(-pow((dWave - waveRadius) * 1.35, 2.0)) * smoothstep(1.55, 0.0, uWaveAge);

          vec3 darkBase = mix(vec3(0.035, 0.08, 0.058), vec3(0.16, 0.40, 0.26), ndl * 0.88 + rim * 0.4);
          vec3 lightBase = mix(vec3(0.76, 0.83, 0.76), vec3(0.28, 0.54, 0.38), ndl * 0.8 + rim * 0.25);
          vec3 col = mix(darkBase, lightBase, uLightMode);

          vec3 isoCol = mix(vec3(0.92, 0.74, 0.34), vec3(0.14, 0.38, 0.24), uLightMode);
          col = mix(col, isoCol, isoline * (0.28 + hoverGlow * 0.45 + crest * 0.72 + ambientPulse));
          col = mix(col, vec3(0.98, 0.84, 0.46), majorLine * 0.24);
          col += vec3(0.96, 0.80, 0.38) * (hoverGlow * 0.16 + crest * 0.46);

          // Distance horizon atmospheric fog blend (melts seamlessly into glowing horizon sky!)
          float distFog = smoothstep(5.0, 14.5, -vWorldPos.z + 2.5);
          vec3 fogCol = mix(vec3(0.14, 0.23, 0.17), vec3(0.84, 0.88, 0.82), uLightMode);
          col = mix(col, fogCol, distFog * 0.78);

          gl_FragColor = vec4(col, 1.0);
        }
      `
    });
    const mesh = new THREE.Mesh(planeGeo, this.terrainMat);
    mesh.position.z = -1.2;
    this.scene.add(mesh);

    // Seeded seismic particle layer across full terrain
    const pCount = window.innerWidth <= 680 ? 1500 : 3400;
    const pPos = new Float32Array(pCount * 3);
    const pSeed = new Float32Array(pCount);
    for (let i = 0; i < pCount; i++) {
      const x = (Math.random() - 0.5) * 24;
      const z = (Math.random() - 0.5) * 18 - 1.2;
      const nx = x / 10.0;
      const nz = (z + 1.2) / 8.5;
      const backLift = THREE.MathUtils.clamp((-(z + 1.2) + 2.0) * 0.085, 0, 1.4);
      const y = groveElevation(nx, nz) * 0.145 + backLift - 1.48;
      pPos[i * 3] = x;
      pPos[i * 3 + 1] = y;
      pPos[i * 3 + 2] = z;
      pSeed[i] = Math.random();
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
    pGeo.setAttribute('aSeed', new THREE.BufferAttribute(pSeed, 1));

    this.wavePointsMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uWaveOrigin: { value: new THREE.Vector2(0, 0) },
        uWaveAge: { value: 99.0 },
        uTime: { value: 0.0 },
        uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) }
      },
      vertexShader: `
        attribute float aSeed;
        uniform vec2 uWaveOrigin;
        uniform float uWaveAge;
        uniform float uTime;
        uniform float uPixelRatio;
        varying float vCrest;
        void main() {
          vec3 p = position;
          float waveR = uWaveAge * 10.5;
          vec2 delta = p.xz - uWaveOrigin;
          float d = length(delta) + 0.0001;
          float diff = d - waveR;
          float fade = smoothstep(1.55, 0.0, uWaveAge);
          float impulse = exp(-pow(diff * 1.5, 2.0)) * 0.62 - exp(-pow((diff + 0.85) * 1.9, 2.0)) * 0.24;
          float lift = impulse * fade;
          p.y += lift * 0.92 + sin(uTime * 0.9 + aSeed * 6.28) * 0.04;
          p.xz += normalize(delta) * lift * 0.45;
          vCrest = clamp(abs(lift) * 2.2 + 0.22 * aSeed, 0.0, 1.0);
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = mix(1.6, 4.4, vCrest) * uPixelRatio;
        }
      `,
      fragmentShader: `
        varying float vCrest;
        void main() {
          vec2 c = gl_PointCoord - vec2(0.5);
          if (dot(c, c) > 0.25) discard;
          vec3 col = mix(vec3(0.46, 0.86, 0.60), vec3(0.98, 0.82, 0.38), vCrest);
          gl_FragColor = vec4(col, vCrest * 0.82);
        }
      `
    });
    this.scene.add(new THREE.Points(pGeo, this.wavePointsMat));

    this.bindInput();
    this.observer = new IntersectionObserver(
      (entries) => {
        this.visible = entries[0]?.isIntersecting ?? true;
      },
      { rootMargin: '120px 0px' }
    );
    this.observer.observe(canvas);

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(canvas);
    this.resize();
  }

  private bindInput() {
    const toWorldXZ = (e: PointerEvent): THREE.Vector2 => {
      const r = this.canvas.getBoundingClientRect();
      const nx = ((e.clientX - r.left) / Math.max(1, r.width)) * 2 - 1;
      const ny = ((e.clientY - r.top) / Math.max(1, r.height)) * 2 - 1;
      return new THREE.Vector2(nx * 7.5 - 0.4, ny * 5.2 - 1.0);
    };

    this.canvas.addEventListener('pointermove', (e) => {
      if (this.reducedMotion || e.pointerType === 'touch') return;
      this.hoverWorld.copy(toWorldXZ(e));
    });
    this.canvas.addEventListener('pointerleave', () => {
      this.hoverWorld.set(99, 99);
    });
    this.canvas.addEventListener('pointerdown', (e) => {
      if (this.reducedMotion) return;
      this.triggerWave(toWorldXZ(e));
    });
  }

  public triggerWave(origin = new THREE.Vector2(-0.8, -0.5)) {
    if (this.reducedMotion) return;
    this.waveOrigin.copy(origin);
    this.waveTime = 0;
  }

  public setPaused(p: boolean) {
    this.paused = p;
  }

  public resize() {
    if (!this.renderer) return;
    const r = this.canvas.getBoundingClientRect();
    const w = Math.max(300, Math.round(r.width));
    const h = Math.max(320, Math.round(r.height));
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderOnce();
  }

  public tick(dt: number) {
    if (!this.renderer || !this.visible || this.paused) return;
    this.elapsed += dt;
    if (this.waveTime < 2.2) {
      this.waveTime += dt;
    }

    const isLight = document.documentElement.dataset.theme === 'light' ? 1.0 : 0.0;
    this.terrainMat.uniforms.uLightMode.value = isLight;
    this.terrainMat.uniforms.uHover.value.copy(this.hoverWorld);
    this.terrainMat.uniforms.uWaveOrigin.value.copy(this.waveOrigin);
    this.terrainMat.uniforms.uWaveAge.value = this.waveTime;
    this.terrainMat.uniforms.uTime.value = this.elapsed;

    this.wavePointsMat.uniforms.uWaveOrigin.value.copy(this.waveOrigin);
    this.wavePointsMat.uniforms.uWaveAge.value = this.waveTime;
    this.wavePointsMat.uniforms.uTime.value = this.elapsed;

    this.skyMat.uniforms.uTime.value = this.elapsed;
    this.skyMat.uniforms.uLightMode.value = isLight;
    this.skySporesMat.uniforms.uTime.value = this.elapsed;

    if (!this.reducedMotion) {
      this.camera.position.x = -1.8 + Math.sin(this.elapsed * 0.2) * 0.35;
      this.camera.lookAt(-0.3, 0.72, -2.4);
    }
    this.renderOnce();
  }

  private renderOnce() {
    if (!this.renderer) return;
    this.renderer.render(this.scene, this.camera);
  }

  public dispose() {
    this.observer?.disconnect();
    this.resizeObserver?.disconnect();
    this.scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.Points) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
        else obj.material.dispose();
      }
    });
    this.renderer?.dispose();
    this.renderer = null;
  }
}
