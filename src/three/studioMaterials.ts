import * as THREE from 'three';

/**
 * Shared Studio PMREM Environment + Procedural PBR Texture Generators
 * Skills: light-photorealistic-threejs-sets, 3d-feature-objects
 * Single procedural render language (antislop-webcraft Pattern #3) across all GROVIA WebGL stages.
 */

const envCache = new WeakMap<THREE.WebGLRenderer, THREE.Texture>();
const texCache = new Map<string, THREE.CanvasTexture>();

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Tailored dark-studio + morning-dawn softbox PMREM environment map.
 * Gives brushed steel, satin brass, hammered gold, and sapphire glass true studio reflections.
 */
export function getStudioEnvironment(renderer: THREE.WebGLRenderer): THREE.Texture {
  const existing = envCache.get(renderer);
  if (existing) return existing;

  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x090e0b);

  // Overhead broad warm-ivory studio softbox
  const topBox = new THREE.Mesh(
    new THREE.PlaneGeometry(14, 14),
    new THREE.MeshBasicMaterial({ color: 0xfff0d4, side: THREE.DoubleSide })
  );
  topBox.position.set(-2.5, 6.5, 2.2);
  topBox.lookAt(0, 0, 0);
  envScene.add(topBox);

  // Left cool-mist daylight rim strip (Saltmere precision steel highlight)
  const leftStrip = new THREE.Mesh(
    new THREE.PlaneGeometry(3.2, 12),
    new THREE.MeshBasicMaterial({ color: 0xcbe4dc, side: THREE.DoubleSide })
  );
  leftStrip.position.set(-7.2, 1.5, 1.8);
  leftStrip.lookAt(0, 0, 0);
  envScene.add(leftStrip);

  // Right warm dawn amber bounce strip
  const rightStrip = new THREE.Mesh(
    new THREE.PlaneGeometry(3.6, 10),
    new THREE.MeshBasicMaterial({ color: 0xf6cf7c, side: THREE.DoubleSide })
  );
  rightStrip.position.set(7.4, 2.0, -1.6);
  rightStrip.lookAt(0, 0, 0);
  envScene.add(rightStrip);

  // Subtle emerald forest floor bounce from below
  const floorBounce = new THREE.Mesh(
    new THREE.PlaneGeometry(18, 18),
    new THREE.MeshBasicMaterial({ color: 0x163121, side: THREE.DoubleSide })
  );
  floorBounce.position.set(0, -6.5, 0);
  floorBounce.rotation.x = -Math.PI / 2;
  envScene.add(floorBounce);

  // Front crisp specular highlight card for glass crystals and bevels
  const frontHighlight = new THREE.Mesh(
    new THREE.PlaneGeometry(4.5, 2.2),
    new THREE.MeshBasicMaterial({ color: 0xebf3ed, side: THREE.DoubleSide })
  );
  frontHighlight.position.set(1.4, 3.8, 7.6);
  frontHighlight.lookAt(0, 0, 0);
  envScene.add(frontHighlight);

  const rt = pmrem.fromScene(envScene, 0.032);
  pmrem.dispose();

  envScene.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.geometry.dispose();
      if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
      else obj.material.dispose();
    }
  });

  envCache.set(renderer, rt.texture);
  return rt.texture;
}

function cachedCanvasTex(
  key: string,
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  opts?: { repeat?: [number, number]; srgb?: boolean; clamp?: boolean }
): THREE.CanvasTexture {
  const hit = texCache.get(key);
  if (hit) return hit;

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  draw(ctx, w, h);

  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = 4;
  if (opts?.srgb) tex.colorSpace = THREE.SRGBColorSpace;
  if (opts?.clamp) {
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
  } else {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
  }
  if (opts?.repeat) {
    tex.repeat.set(opts.repeat[0], opts.repeat[1]);
  }
  tex.needsUpdate = true;
  texCache.set(key, tex);
  return tex;
}

/**
 * Gnarled Bonsai Cedar Bark PBR (albedo + bump + roughness) — deeply furrowed weathered bark with grain & roughness variation
 */
export function getBarkTextures() {
  const map = cachedCanvasTex(
    'bark-albedo-v2',
    512,
    512,
    (ctx, w, h) => {
      const rand = mulberry32(4109);
      ctx.fillStyle = '#382a20';
      ctx.fillRect(0, 0, w, h);

      // Broad fibrous bark plates (warm umber & weathered grey-brown streaks)
      for (let i = 0; i < 180; i++) {
        const x = rand() * w;
        const y = rand() * h;
        const len = 70 + rand() * 190;
        const thick = 4 + rand() * 11;
        const tone = rand();
        ctx.strokeStyle =
          tone < 0.42
            ? `rgba(24, 16, 11, ${0.38 + rand() * 0.42})`
            : tone < 0.78
              ? `rgba(88, 68, 52, ${0.24 + rand() * 0.34})`
              : `rgba(116, 98, 82, ${0.16 + rand() * 0.24})`;
        ctx.lineWidth = thick;
        ctx.beginPath();
        ctx.moveTo(x, y);
        const sway = (rand() - 0.5) * 18;
        ctx.bezierCurveTo(x + sway, y + len * 0.33, x - sway * 0.7, y + len * 0.66, x + sway * 0.4, y + len);
        ctx.stroke();
      }

      // Deep vertical fissures and fine wood-grain striations
      for (let i = 0; i < 680; i++) {
        const x = rand() * w;
        const y = rand() * h;
        const len = 30 + rand() * 130;
        const thick = 0.8 + rand() * 3.4;
        const dark = rand() < 0.58;
        ctx.strokeStyle = dark
          ? `rgba(14, 9, 6, ${0.42 + rand() * 0.46})`
          : `rgba(134, 108, 86, ${0.14 + rand() * 0.28})`;
        ctx.lineWidth = thick;
        ctx.beginPath();
        ctx.moveTo(x, y);
        const sway = (rand() - 0.5) * 14;
        ctx.bezierCurveTo(x + sway, y + len * 0.35, x - sway * 0.6, y + len * 0.7, x + sway * 0.3, y + len);
        ctx.stroke();
      }

      // Horizontal lenticel cracks & gnarl knots
      for (let i = 0; i < 140; i++) {
        const x = rand() * w;
        const y = rand() * h;
        const cw = 6 + rand() * 22;
        ctx.strokeStyle = `rgba(18, 12, 8, ${0.28 + rand() * 0.35})`;
        ctx.lineWidth = 0.8 + rand() * 1.6;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + cw, y + (rand() - 0.5) * 4);
        ctx.stroke();
      }

      // Restrained dark muted moss/lichen flecks nestled inside bark grooves
      for (let i = 0; i < 110; i++) {
        const x = rand() * w;
        const y = rand() * h;
        const r = 2 + rand() * 6.5;
        ctx.fillStyle = `rgba(54, 70, 50, ${0.12 + rand() * 0.18})`;
        ctx.beginPath();
        ctx.ellipse(x, y, r, r * 0.48, rand() * Math.PI, 0, Math.PI * 2);
        ctx.fill();
      }
    },
    { repeat: [2, 4], srgb: true }
  );

  const bumpMap = cachedCanvasTex(
    'bark-bump-v2',
    512,
    512,
    (ctx, w, h) => {
      const rand = mulberry32(4109);
      ctx.fillStyle = '#787878';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 780; i++) {
        const x = rand() * w;
        const y = rand() * h;
        const len = 35 + rand() * 155;
        const thick = 1.0 + rand() * 5.8;
        const v = rand() < 0.52 ? 12 + Math.floor(rand() * 38) : 185 + Math.floor(rand() * 68);
        ctx.strokeStyle = `rgba(${v},${v},${v},0.78)`;
        ctx.lineWidth = thick;
        ctx.beginPath();
        ctx.moveTo(x, y);
        const sway = (rand() - 0.5) * 18;
        ctx.bezierCurveTo(x + sway, y + len * 0.35, x - sway * 0.6, y + len * 0.7, x + sway * 0.3, y + len);
        ctx.stroke();
      }
      for (let i = 0; i < 160; i++) {
        const x = rand() * w;
        const y = rand() * h;
        ctx.strokeStyle = 'rgba(20,20,20,0.65)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + 8 + rand() * 18, y + (rand() - 0.5) * 3);
        ctx.stroke();
      }
    },
    { repeat: [2, 4] }
  );

  const roughnessMap = cachedCanvasTex(
    'bark-roughness-v2',
    512,
    512,
    (ctx, w, h) => {
      const rand = mulberry32(4117);
      // Base matte bark ~0.88 (224), deep fissures 0.99 (252), worn sunlit ridges 0.62 (158)
      ctx.fillStyle = '#e0e0e0';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 620; i++) {
        const x = rand() * w;
        const y = rand() * h;
        const len = 35 + rand() * 140;
        const thick = 1.2 + rand() * 5.2;
        const v = rand() < 0.45 ? 152 + Math.floor(rand() * 38) : 232 + Math.floor(rand() * 23);
        ctx.strokeStyle = `rgba(${v},${v},${v},0.72)`;
        ctx.lineWidth = thick;
        ctx.beginPath();
        ctx.moveTo(x, y);
        const sway = (rand() - 0.5) * 16;
        ctx.bezierCurveTo(x + sway, y + len * 0.35, x - sway * 0.6, y + len * 0.7, x + sway * 0.3, y + len);
        ctx.stroke();
      }
    },
    { repeat: [2, 4] }
  );

  return { map, bumpMap, roughnessMap };
}

/**
 * Dark Desaturated Pacific Northwest Forest Moss & Damp Loam PBR (albedo + bump + roughness)
 */
export function getMossTextures() {
  const map = cachedCanvasTex(
    'moss-albedo-v2',
    512,
    512,
    (ctx, w, h) => {
      const rand = mulberry32(7731);
      // Rich dark forest humus & damp slate-moss base (zero bright cartoon lime!)
      ctx.fillStyle = '#1b2419';
      ctx.fillRect(0, 0, w, h);

      // Organic damp soil, deep olive moss, and dark slate patches
      for (let i = 0; i < 1200; i++) {
        const x = rand() * w;
        const y = rand() * h;
        const r = 3 + rand() * 18;
        const tone = rand();
        if (tone < 0.32) ctx.fillStyle = `rgba(22, 20, 15, ${0.22 + rand() * 0.32})`; // damp humus earth
        else if (tone < 0.68) ctx.fillStyle = `rgba(34, 48, 30, ${0.22 + rand() * 0.30})`; // deep muted moss
        else if (tone < 0.90) ctx.fillStyle = `rgba(52, 66, 42, ${0.18 + rand() * 0.24})`; // olive-sage moss tip
        else ctx.fillStyle = `rgba(68, 78, 56, ${0.14 + rand() * 0.18})`; // pale dry lichen fleck
        ctx.beginPath();
        ctx.ellipse(x, y, r, r * (0.5 + rand() * 0.5), rand() * Math.PI, 0, Math.PI * 2);
        ctx.fill();
      }

      // Fine velvety micro-fibers & tiny fallen cedar needles
      for (let i = 0; i < 1400; i++) {
        const x = rand() * w;
        const y = rand() * h;
        const a = rand() * Math.PI * 2;
        const len = 2 + rand() * 6;
        ctx.strokeStyle =
          rand() < 0.65
            ? `rgba(42, 56, 36, ${0.22 + rand() * 0.26})`
            : `rgba(74, 58, 38, ${0.20 + rand() * 0.24})`; // fallen dry cedar needle
        ctx.lineWidth = 0.8 + rand() * 0.9;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len);
        ctx.stroke();
      }
    },
    { repeat: [2, 2], srgb: true }
  );

  const bumpMap = cachedCanvasTex(
    'moss-bump-v2',
    512,
    512,
    (ctx, w, h) => {
      const rand = mulberry32(7731);
      ctx.fillStyle = '#686868';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 2400; i++) {
        const v = Math.floor(25 + rand() * 210);
        ctx.fillStyle = `rgba(${v},${v},${v},0.34)`;
        const r = 1.2 + rand() * 8;
        ctx.beginPath();
        ctx.arc(rand() * w, rand() * h, r, 0, Math.PI * 2);
        ctx.fill();
      }
    },
    { repeat: [2, 2] }
  );

  const roughnessMap = cachedCanvasTex(
    'moss-roughness-v2',
    512,
    512,
    (ctx, w, h) => {
      const rand = mulberry32(7741);
      ctx.fillStyle = '#ebebe8';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 900; i++) {
        const v = rand() < 0.25 ? 168 + Math.floor(rand() * 32) : 228 + Math.floor(rand() * 27);
        ctx.fillStyle = `rgba(${v},${v},${v},0.36)`;
        const r = 3 + rand() * 16;
        ctx.beginPath();
        ctx.arc(rand() * w, rand() * h, r, 0, Math.PI * 2);
        ctx.fill();
      }
    },
    { repeat: [2, 2] }
  );

  return { map, bumpMap, roughnessMap };
}

/**
 * Mossy Volcanic Basalt Stone Plinth PBR (albedo + bump)
 */
export function getStoneTextures() {
  const map = cachedCanvasTex(
    'stone-albedo',
    512,
    512,
    (ctx, w, h) => {
      const rand = mulberry32(9901);
      ctx.fillStyle = '#252c29';
      ctx.fillRect(0, 0, w, h);

      for (let i = 0; i < 900; i++) {
        const x = rand() * w;
        const y = rand() * h;
        const r = 3 + rand() * 22;
        const tone = rand();
        if (tone < 0.45) ctx.fillStyle = `rgba(18, 23, 21, ${0.15 + rand() * 0.3})`;
        else if (tone < 0.85) ctx.fillStyle = `rgba(68, 78, 74, ${0.12 + rand() * 0.22})`;
        else ctx.fillStyle = `rgba(48, 86, 56, ${0.12 + rand() * 0.24})`;
        ctx.beginPath();
        ctx.ellipse(x, y, r, r * (0.5 + rand() * 0.5), rand() * Math.PI, 0, Math.PI * 2);
        ctx.fill();
      }

      // Mineral quartz micro-flecks & subtle dew glint
      for (let i = 0; i < 650; i++) {
        ctx.fillStyle = `rgba(195, 210, 200, ${0.08 + rand() * 0.22})`;
        ctx.fillRect(rand() * w, rand() * h, 1.5, 1.5);
      }
    },
    { repeat: [2, 2], srgb: true }
  );

  const bumpMap = cachedCanvasTex(
    'stone-bump',
    512,
    512,
    (ctx, w, h) => {
      const rand = mulberry32(9901);
      ctx.fillStyle = '#7c7c7c';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 1100; i++) {
        const v = Math.floor(40 + rand() * 175);
        ctx.fillStyle = `rgba(${v},${v},${v},0.28)`;
        const r = 2 + rand() * 18;
        ctx.beginPath();
        ctx.arc(rand() * w, rand() * h, r, 0, Math.PI * 2);
        ctx.fill();
      }
    },
    { repeat: [2, 2] }
  );

  return { map, bumpMap };
}

/**
 * Individual Botanical Laurel/Cedar Leaf Card Texture (alpha cutout, midrib + lateral veins)
 */
export function getBotanicalLeafTexture(): THREE.CanvasTexture {
  return cachedCanvasTex(
    'botanical-leaf-card',
    256,
    256,
    (ctx, w, h) => {
      ctx.clearRect(0, 0, w, h);
      ctx.save();
      ctx.translate(w / 2, h / 2);

      // Pointed organic leaf silhouette
      const grad = ctx.createLinearGradient(0, 110, 0, -112);
      grad.addColorStop(0, '#2a593f');
      grad.addColorStop(0.45, '#46825c');
      grad.addColorStop(0.85, '#68a878');
      grad.addColorStop(1, '#98cc96');

      ctx.beginPath();
      ctx.moveTo(0, 112);
      ctx.bezierCurveTo(64, 72, 74, -22, 0, -116);
      ctx.bezierCurveTo(-74, -22, -64, 72, 0, 112);
      ctx.closePath();
      ctx.fillStyle = grad;
      ctx.fill();

      // Subtle sunlit edge rim
      ctx.strokeStyle = 'rgba(186, 224, 174, 0.42)';
      ctx.lineWidth = 2.2;
      ctx.stroke();

      // Central midrib & delicate veins
      ctx.strokeStyle = 'rgba(198, 232, 185, 0.5)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, 110);
      ctx.lineTo(0, -102);
      ctx.stroke();

      ctx.lineWidth = 1.6;
      for (let i = -3; i <= 3; i++) {
        const y = i * 24;
        const spread = 44 - Math.abs(i) * 8;
        ctx.beginPath();
        ctx.moveTo(0, y + 12);
        ctx.quadraticCurveTo(spread * 0.45, y - 2, spread, y - 18);
        ctx.moveTo(0, y + 12);
        ctx.quadraticCurveTo(-spread * 0.45, y - 2, -spread, y - 18);
        ctx.stroke();
      }
      ctx.restore();
    },
    { srgb: true, clamp: true }
  );
}

/**
 * Delicate 5-Petal Flowering Grove Blossom Card Texture (warm morning-ivory & golden stamen core)
 */
export function getBlossomTexture(): THREE.CanvasTexture {
  return cachedCanvasTex(
    'botanical-blossom-card',
    256,
    256,
    (ctx, w, h) => {
      ctx.clearRect(0, 0, w, h);
      ctx.save();
      ctx.translate(w / 2, h / 2);

      // 5 overlapping cupped petals
      for (let i = 0; i < 5; i++) {
        ctx.save();
        ctx.rotate((i / 5) * Math.PI * 2 - Math.PI / 2);
        const pg = ctx.createRadialGradient(0, -48, 8, 0, -52, 68);
        pg.addColorStop(0, '#fff7e0');
        pg.addColorStop(0.55, '#f2d388');
        pg.addColorStop(0.88, '#c99742');
        pg.addColorStop(1, '#8c6122');

        ctx.beginPath();
        ctx.moveTo(0, -8);
        ctx.bezierCurveTo(44, -22, 54, -84, 0, -108);
        ctx.bezierCurveTo(-54, -84, -44, -22, 0, -8);
        ctx.closePath();
        ctx.fillStyle = pg;
        ctx.fill();

        ctx.strokeStyle = 'rgba(255, 250, 232, 0.55)';
        ctx.lineWidth = 1.6;
        ctx.stroke();
        ctx.restore();
      }

      // Deep emerald-amber pistil & stamen ring
      const cg = ctx.createRadialGradient(0, 0, 2, 0, 0, 28);
      cg.addColorStop(0, '#4f2f0c');
      cg.addColorStop(0.5, '#b87f24');
      cg.addColorStop(1, 'rgba(244, 210, 128, 0)');
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.arc(0, 0, 28, 0, Math.PI * 2);
      ctx.fill();

      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        ctx.fillStyle = '#fff5cf';
        ctx.beginPath();
        ctx.arc(Math.cos(a) * 16, Math.sin(a) * 16, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    },
    { srgb: true, clamp: true }
  );
}

/**
 * Single Falling Petal Texture (organic tear-cupped petal)
 */
export function getSinglePetalTexture(): THREE.CanvasTexture {
  return cachedCanvasTex(
    'single-petal-card',
    128,
    128,
    (ctx, w, h) => {
      ctx.clearRect(0, 0, w, h);
      ctx.save();
      ctx.translate(w / 2, h / 2);
      const grad = ctx.createLinearGradient(0, 52, 0, -54);
      grad.addColorStop(0, '#c8923a');
      grad.addColorStop(0.55, '#f4d996');
      grad.addColorStop(1, '#fff9e6');
      ctx.beginPath();
      ctx.moveTo(0, 52);
      ctx.bezierCurveTo(36, 26, 42, -30, 0, -54);
      ctx.bezierCurveTo(-42, -30, -36, 26, 0, 52);
      ctx.closePath();
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.restore();
    },
    { srgb: true, clamp: true }
  );
}

/**
 * Machined Vertical Knurling Bump Map for precision instrument bezels & crowns
 */
export function getKnurlBumpTexture(): THREE.CanvasTexture {
  return cachedCanvasTex(
    'metal-knurl-bump',
    512,
    128,
    (ctx, w, h) => {
      ctx.fillStyle = '#404040';
      ctx.fillRect(0, 0, w, h);
      const teeth = 96;
      const step = w / teeth;
      for (let i = 0; i < teeth; i++) {
        const grad = ctx.createLinearGradient(i * step, 0, (i + 1) * step, 0);
        grad.addColorStop(0, '#202020');
        grad.addColorStop(0.5, '#f0f0f0');
        grad.addColorStop(1, '#202020');
        ctx.fillStyle = grad;
        ctx.fillRect(i * step, 0, step, h);
      }
    },
    { repeat: [2, 1] }
  );
}

/**
 * Anisotropic Brushed Metal Micro-Scratch Bump/Roughness Map
 */
export function getBrushedMetalTexture(): THREE.CanvasTexture {
  return cachedCanvasTex(
    'brushed-metal-bump',
    256,
    256,
    (ctx, w, h) => {
      const rand = mulberry32(2288);
      ctx.fillStyle = '#808080';
      ctx.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y++) {
        const v = Math.floor(105 + rand() * 48);
        ctx.fillStyle = `rgb(${v},${v},${v})`;
        ctx.fillRect(0, y, w, 1);
      }
      for (let i = 0; i < 180; i++) {
        const y = rand() * h;
        ctx.fillStyle = rand() < 0.5 ? 'rgba(220,220,220,0.22)' : 'rgba(40,40,40,0.22)';
        ctx.fillRect(rand() * w, y, 20 + rand() * 140, 1);
      }
    },
    { repeat: [2, 2] }
  );
}

/**
 * Crisp Printed Instrument Dial Face Texture (Saltmere Gauge & Compass class!)
 */
export function createInstrumentDialTexture(opts: {
  key: string;
  theme: 'ivory' | 'obsidian';
  labels: string[];
  topCaption: string;
  bottomCaption: string;
  ticks?: number;
  startAngleDeg?: number;
  endAngleDeg?: number;
  compass?: boolean;
}): THREE.CanvasTexture {
  return cachedCanvasTex(
    `dial-${opts.key}`,
    512,
    512,
    (ctx, w, h) => {
      const cx = w / 2;
      const cy = h / 2;
      const r = w * 0.46;

      // Recessed dial base gradient
      const bg = ctx.createRadialGradient(cx - 40, cy - 55, 24, cx, cy, r * 1.15);
      if (opts.theme === 'ivory') {
        bg.addColorStop(0, '#eef1eb');
        bg.addColorStop(0.75, '#cfd6cc');
        bg.addColorStop(1, '#9ca69b');
      } else {
        bg.addColorStop(0, '#18211c');
        bg.addColorStop(0.75, '#0d1310');
        bg.addColorStop(1, '#060907');
      }
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      const ink = opts.theme === 'ivory' ? '#162019' : '#e8efe6';
      const quiet = opts.theme === 'ivory' ? 'rgba(22,32,25,0.45)' : 'rgba(210,225,212,0.42)';
      const accent = opts.theme === 'ivory' ? '#9e6b14' : '#e3b34c';

      // Fine concentric instrument chapter rings
      ctx.strokeStyle = quiet;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.91, 0, Math.PI * 2);
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.85, 0, Math.PI * 2);
      ctx.stroke();

      if (opts.compass) {
        // 72 degree ticks around full circle
        for (let i = 0; i < 72; i++) {
          const a = (i / 72) * Math.PI * 2 - Math.PI / 2;
          const major = i % 9 === 0;
          const mid = i % 3 === 0;
          const rIn = major ? r * 0.75 : mid ? r * 0.81 : r * 0.84;
          const rOut = r * 0.9;
          ctx.strokeStyle = major ? accent : quiet;
          ctx.lineWidth = major ? 3 : 1.5;
          ctx.beginPath();
          ctx.moveTo(cx + Math.cos(a) * rIn, cy + Math.sin(a) * rIn);
          ctx.lineTo(cx + Math.cos(a) * rOut, cy + Math.sin(a) * rOut);
          ctx.stroke();
        }

        // Compass rose star
        ctx.strokeStyle = 'rgba(227, 179, 76, 0.25)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(cx, cy, r * 0.48, 0, Math.PI * 2);
        ctx.stroke();

        // Cardinal / sector labels
        ctx.fillStyle = ink;
        ctx.font = '600 28px "Spline Sans Mono", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        opts.labels.forEach((lbl, idx) => {
          const a = (idx / opts.labels.length) * Math.PI * 2 - Math.PI / 2;
          ctx.fillStyle = idx === 0 ? accent : ink;
          ctx.fillText(lbl, cx + Math.cos(a) * r * 0.62, cy + Math.sin(a) * r * 0.62);
        });
      } else {
        const startRad = ((opts.startAngleDeg ?? 135) * Math.PI) / 180;
        const endRad = ((opts.endAngleDeg ?? 405) * Math.PI) / 180;
        const totalTicks = opts.ticks ?? 48;

        // Coloured safe/cap arc
        ctx.strokeStyle = accent;
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(cx, cy, r * 0.88, startRad + (endRad - startRad) * 0.68, endRad);
        ctx.stroke();

        for (let i = 0; i <= totalTicks; i++) {
          const frac = i / totalTicks;
          const a = startRad + frac * (endRad - startRad);
          const major = i % 8 === 0;
          const mid = i % 4 === 0;
          const rIn = major ? r * 0.74 : mid ? r * 0.79 : r * 0.83;
          const rOut = r * 0.89;
          ctx.strokeStyle = major ? ink : quiet;
          ctx.lineWidth = major ? 3.2 : 1.5;
          ctx.beginPath();
          ctx.moveTo(cx + Math.cos(a) * rIn, cy + Math.sin(a) * rIn);
          ctx.lineTo(cx + Math.cos(a) * rOut, cy + Math.sin(a) * rOut);
          ctx.stroke();
        }

        // Printed gauge numerals
        ctx.fillStyle = ink;
        ctx.font = '500 22px "Spline Sans Mono", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        opts.labels.forEach((lbl, idx) => {
          const frac = idx / Math.max(1, opts.labels.length - 1);
          const a = startRad + frac * (endRad - startRad);
          ctx.fillText(lbl, cx + Math.cos(a) * r * 0.59, cy + Math.sin(a) * r * 0.59);
        });
      }

      // Precision top/bottom engraved captions
      ctx.fillStyle = quiet;
      ctx.font = '600 16px "Spline Sans Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(opts.topCaption, cx, cy - r * 0.25);

      ctx.fillStyle = accent;
      ctx.font = '600 15px "Spline Sans Mono", monospace';
      ctx.fillText(opts.bottomCaption, cx, cy + r * 0.33);

      // Subtle inner vignette shadow for recessed bezel depth
      const vig = ctx.createRadialGradient(cx, cy, r * 0.74, cx, cy, r * 1.02);
      vig.addColorStop(0, 'rgba(0,0,0,0)');
      vig.addColorStop(1, 'rgba(0,0,0,0.42)');
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, w, h);
    },
    { srgb: true, clamp: true }
  );
}

/**
 * Macro Engraved GROVIA Coin Relief Texture (1024px high-res for Jatte 3D Dolly Finale + Receipt Medallions)
 */
export function getCoinReliefTextures() {
  const map = cachedCanvasTex(
    'grovia-coin-albedo-v2',
    1024,
    1024,
    (ctx, w, h) => {
      const cx = w / 2;
      const cy = h / 2;
      const r = w * 0.47;

      // Brushed antique bullion gold radial base
      const bg = ctx.createRadialGradient(cx - 110, cy - 130, 32, cx, cy, r * 1.04);
      bg.addColorStop(0, '#fae29e');
      bg.addColorStop(0.45, '#deb04f');
      bg.addColorStop(0.82, '#9c7120');
      bg.addColorStop(1, '#5d3f0c');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // Fine radial lathe spin lines across gold field
      ctx.save();
      for (let i = 0; i < 180; i++) {
        const a = (i / 180) * Math.PI * 2;
        ctx.strokeStyle = i % 2 === 0 ? 'rgba(255, 248, 220, 0.06)' : 'rgba(42, 26, 4, 0.07)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * r * 0.14, cy + Math.sin(a) * r * 0.14);
        ctx.lineTo(cx + Math.cos(a) * r * 0.94, cy + Math.sin(a) * r * 0.94);
        ctx.stroke();
      }
      ctx.restore();

      // Raised outer double-stepped coin rim
      ctx.strokeStyle = 'rgba(255, 246, 206, 0.72)';
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.935, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(42, 26, 5, 0.75)';
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.875, 0, Math.PI * 2);
      ctx.stroke();

      // 120 precision numismatic denticles (beaded border)
      for (let i = 0; i < 120; i++) {
        const a = (i / 120) * Math.PI * 2;
        ctx.strokeStyle = i % 2 === 0 ? 'rgba(255, 244, 204, 0.56)' : 'rgba(38, 24, 5, 0.52)';
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * r * 0.88, cy + Math.sin(a) * r * 0.88);
        ctx.lineTo(cx + Math.cos(a) * r * 0.94, cy + Math.sin(a) * r * 0.94);
        ctx.stroke();
      }

      // Recessed dark forest-basalt enamel chapter ring
      ctx.strokeStyle = '#152218';
      ctx.lineWidth = 46;
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.71, 0, Math.PI * 2);
      ctx.stroke();

      // Hairline brass borders framing the enamel ring
      ctx.strokeStyle = '#f2d07a';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.76, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.66, 0, Math.PI * 2);
      ctx.stroke();

      // Micro-engraved SHA-256 perimeter legend on enamel inlay
      const ringText = 'GROVIA · SEALED RECEIPT LEDGER · HARD-CAPPED KEEPER · SHA-256 · ';
      ctx.save();
      ctx.fillStyle = '#f5dc93';
      ctx.font = '600 26px "Spline Sans Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (let i = 0; i < ringText.length; i++) {
        const a = (i / ringText.length) * Math.PI * 2 - Math.PI / 2;
        ctx.save();
        ctx.translate(cx + Math.cos(a) * r * 0.71, cy + Math.sin(a) * r * 0.71);
        ctx.rotate(a + Math.PI / 2);
        ctx.fillText(ringText[i], 0, 0);
        ctx.restore();
      }
      ctx.restore();

      // Inner recessed sanctuary medallion field
      const innerGrad = ctx.createRadialGradient(cx - 40, cy - 55, 16, cx, cy, r * 0.63);
      innerGrad.addColorStop(0, '#f8dd94');
      innerGrad.addColorStop(0.55, '#cf9d3a');
      innerGrad.addColorStop(1, '#7a5414');
      ctx.fillStyle = innerGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.645, 0, Math.PI * 2);
      ctx.fill();

      // Fine compass crosshairs & orbital arcs engraved into inner field
      ctx.strokeStyle = 'rgba(255, 245, 204, 0.28)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.52, 0, Math.PI * 2);
      ctx.stroke();

      // Sculpted Botanical Bonsai Coin-Tree Bas-Relief (gnarled trunk, tapered boughs, clustered canopy leaves, flared roots)
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(Math.PI / 2);

      // Soft embossed drop shadow under sculpted medallion relief
      ctx.save();
      ctx.translate(6, 6);
      ctx.strokeStyle = 'rgba(34, 20, 3, 0.58)';
      ctx.lineCap = 'round';
      ctx.lineWidth = 24;
      ctx.beginPath();
      ctx.moveTo(0, 146);
      ctx.bezierCurveTo(-28, 72, 26, -12, -4, -108);
      ctx.stroke();
      ctx.restore();

      // Flared grounded gnarled roots at bottom
      const rootStrokes: [number, number, number, number, number][] = [
        [0, 118, -52, 142, -118],
        [0, 126, -24, 158, -64],
        [0, 122, 48, 144, 116],
        [0, 128, 22, 160, 66],
        [0, 134, 0, 162, 4]
      ];
      ctx.lineCap = 'round';
      for (const [x0, y0, cx1, cy1, x2] of rootStrokes) {
        ctx.strokeStyle = '#6c490d';
        ctx.lineWidth = 11;
        ctx.beginPath();
        ctx.moveTo(x0, y0 + 2);
        ctx.quadraticCurveTo(cx1, cy1 + 2, x2, 168);
        ctx.stroke();
        ctx.strokeStyle = '#f8df96';
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.quadraticCurveTo(cx1, cy1, x2, 166);
        ctx.stroke();
      }

      // Tapered S-curve sculpted bonsai trunk (thick base tapering cleanly upward)
      const trunkGrad = ctx.createLinearGradient(-32, 0, 32, 0);
      trunkGrad.addColorStop(0, '#9c6e1c');
      trunkGrad.addColorStop(0.45, '#fff4ca');
      trunkGrad.addColorStop(1, '#c89432');
      ctx.fillStyle = trunkGrad;
      ctx.beginPath();
      ctx.moveTo(-22, 134);
      ctx.bezierCurveTo(-32, 64, 6, 4, -10, -106);
      ctx.lineTo(8, -106);
      ctx.bezierCurveTo(26, 2, -6, 62, 22, 134);
      ctx.closePath();
      ctx.fill();

      // Sweeping gnarled branches + lush sculpted leaf clusters + embossed equity fruit medallions
      const boughs: [number, number, number, number, number, number, boolean][] = [
        [-4, 52, -72, 34, -134, -12, true],
        [6, 36, 76, 18, 138, -28, true],
        [-6, -4, -76, -34, -128, -82, true],
        [4, -22, 72, -52, 122, -96, false],
        [-4, -68, -46, -108, -76, -144, false],
        [2, -78, 42, -114, 72, -148, true],
        [-2, -96, 0, -134, 4, -166, false]
      ];

      for (const [x0, y0, cpx, cpy, tx, ty, hasFruit] of boughs) {
        ctx.strokeStyle = '#6c490d';
        ctx.lineWidth = 11;
        ctx.beginPath();
        ctx.moveTo(x0, y0 + 2);
        ctx.quadraticCurveTo(cpx, cpy + 2, tx, ty + 2);
        ctx.stroke();

        ctx.strokeStyle = '#fae29e';
        ctx.lineWidth = 7.5;
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.quadraticCurveTo(cpx, cpy, tx, ty);
        ctx.stroke();

        // Rich embossed botanical leaf cluster crowning each branch tip (5 overlapping sculpted leaves)
        for (let k = -2; k <= 2; k++) {
          const ang = Math.atan2(ty - cpy, tx - cpx) + k * 0.48;
          const lx = tx + Math.cos(ang) * (16 + Math.abs(k) * 4);
          const ly = ty + Math.sin(ang) * (16 + Math.abs(k) * 4);
          ctx.save();
          ctx.translate(lx, ly);
          ctx.rotate(ang);
          ctx.fillStyle = k % 2 === 0 ? '#fff5ce' : '#e6bd5c';
          ctx.strokeStyle = '#6c490d';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.ellipse(0, 0, 20, 9.5, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }

        // Hanging golden fruit medallion
        if (hasFruit) {
          const fx = (cpx + tx) * 0.5;
          const fy = (cpy + ty) * 0.5 + 24;
          const fg = ctx.createRadialGradient(fx - 5, fy - 5, 2, fx, fy, 17);
          fg.addColorStop(0, '#fffbe6');
          fg.addColorStop(0.55, '#f2c85b');
          fg.addColorStop(1, '#825711');
          ctx.fillStyle = fg;
          ctx.beginPath();
          ctx.arc(fx, fy, 16, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#5c3c09';
          ctx.lineWidth = 2.5;
          ctx.stroke();
        }
      }

      // Flanking heraldic laurel arcs
      ctx.strokeStyle = 'rgba(255, 243, 194, 0.78)';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.54, 0.20 * Math.PI, 0.80 * Math.PI);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.54, 1.20 * Math.PI, 1.80 * Math.PI);
      ctx.stroke();
      ctx.restore();
    },
    { srgb: true, clamp: true }
  );

  const bumpMap = cachedCanvasTex(
    'grovia-coin-bump-v2',
    1024,
    1024,
    (ctx, w, h) => {
      const cx = w / 2;
      const cy = h / 2;
      const r = w * 0.47;
      ctx.fillStyle = '#707070';
      ctx.fillRect(0, 0, w, h);

      // Raised outer rim
      ctx.strokeStyle = '#f8f8f8';
      ctx.lineWidth = 22;
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.935, 0, Math.PI * 2);
      ctx.stroke();

      // Beaded denticles
      for (let i = 0; i < 120; i++) {
        const a = (i / 120) * Math.PI * 2;
        ctx.strokeStyle = '#efefef';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * r * 0.88, cy + Math.sin(a) * r * 0.88);
        ctx.lineTo(cx + Math.cos(a) * r * 0.94, cy + Math.sin(a) * r * 0.94);
        ctx.stroke();
      }

      // Recessed enamel chapter ring
      ctx.strokeStyle = '#1c1c1c';
      ctx.lineWidth = 48;
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.71, 0, Math.PI * 2);
      ctx.stroke();

      // Embossed perimeter lettering in bump map!
      const ringText = 'GROVIA · SEALED RECEIPT LEDGER · HARD-CAPPED KEEPER · SHA-256 · ';
      ctx.save();
      ctx.fillStyle = '#e8e8e8';
      ctx.font = '600 26px "Spline Sans Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (let i = 0; i < ringText.length; i++) {
        const a = (i / ringText.length) * Math.PI * 2 - Math.PI / 2;
        ctx.save();
        ctx.translate(cx + Math.cos(a) * r * 0.71, cy + Math.sin(a) * r * 0.71);
        ctx.rotate(a + Math.PI / 2);
        ctx.fillText(ringText[i], 0, 0);
        ctx.restore();
      }
      ctx.restore();

      // High-relief center bonsai emblem (matched upright rotation)
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(Math.PI / 2);
      ctx.strokeStyle = '#ffffff';
      ctx.lineCap = 'round';
      ctx.lineWidth = 16;
      ctx.beginPath();
      ctx.moveTo(0, 148);
      ctx.bezierCurveTo(-22, 42, 22, -34, 0, -144);
      ctx.stroke();

      for (const side of [-1, 1]) {
        ctx.lineWidth = 10;
        ctx.beginPath();
        ctx.moveTo(0, 118);
        ctx.quadraticCurveTo(side * 42, 138, side * 96, 156);
        ctx.stroke();
      }
      for (let i = 0; i < 6; i++) {
        const y = 62 - i * 36;
        const side = i % 2 === 0 ? 1 : -1;
        ctx.lineWidth = 10;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.quadraticCurveTo(side * 74, y - 22, side * 124, y - 64);
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.ellipse(side * 128, y - 68, 22, 11, side * -0.48, 0, Math.PI * 2);
        ctx.fill();
        if (i === 1 || i === 3 || i === 4) {
          ctx.beginPath();
          ctx.arc(side * 102, y - 20, 15, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    },
    { clamp: true }
  );

  return { map, bumpMap };
}
