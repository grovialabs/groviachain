import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

export type FrameTask = (dt: number) => void;

/**
 * Single Global Motion Engine (Pattern #15 + GSAP ScrollTrigger + Cinematic Pass 3)
 * Skills: scroll-3d-scene-tour, block-first-person-camera-motion, design-motion-for-shot-transitions,
 * direct-procedural-short-films, render-depth-snow
 * - 1 global rAF loop with adaptive frame budget
 * - Stops completely under prefers-reduced-motion: reduce (0 wakeups/s)
 * - Pauses automatically when tab is hidden
 * - Off-screen CSS & canvas layers paused via IntersectionObserver
 */
export class GroveMotionEngine {
  private tasks: FrameTask[] = [];
  private rafId = 0;
  private lastTime = 0;
  private paused = false;
  public readonly reducedMotion: boolean;
  private ruleObserver: IntersectionObserver | null = null;

  constructor() {
    this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.setupOffscreenRulePause();

    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') {
        this.stopLoop();
      } else if (!this.paused && !this.reducedMotion) {
        this.startLoop();
      }
    });
  }

  public addTask(task: FrameTask) {
    this.tasks.push(task);
  }

  public setPaused(p: boolean) {
    this.paused = p;
    document.body.dataset.motion = p ? 'paused' : 'running';
    if (p) this.stopLoop();
    else if (!this.reducedMotion) this.startLoop();
  }

  public isPaused() {
    return this.paused;
  }

  public start() {
    if (this.reducedMotion) {
      this.tasks.forEach((t) => t(0));
      return;
    }
    this.startLoop();
  }

  private startLoop() {
    if (this.rafId || this.paused || this.reducedMotion) return;
    this.lastTime = performance.now();
    const tick = (now: number) => {
      this.rafId = 0;
      if (this.paused || document.visibilityState === 'hidden') return;
      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
      this.lastTime = now;
      for (let i = 0; i < this.tasks.length; i++) {
        this.tasks[i](dt);
      }
      this.rafId = window.requestAnimationFrame(tick);
    };
    this.rafId = window.requestAnimationFrame(tick);
  }

  private stopLoop() {
    if (this.rafId) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = 0;
    }
  }

  private setupOffscreenRulePause() {
    const targets = document.querySelectorAll<HTMLElement>('.section-rule, .keeper-section, .predict-section');
    if (!targets.length) return;
    this.ruleObserver = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          (e.target as HTMLElement).dataset.off = e.isIntersecting ? 'false' : 'true';
        }
      },
      { rootMargin: '120px 0px' }
    );
    targets.forEach((r) => this.ruleObserver?.observe(r));
  }

  /**
   * Wires GSAP ScrollTrigger for:
   * 1. Non-blocking Hero micro-settle
   * 2. Moiraloom Pinned Scroll-Scrubbed Tracking Shot + Jatte Coin Dolly Finale
   * 3. Cinematic Focus-Pull Text Reveals (desktop lens defocus->sharp, mobile transform-only 60fps)
   * 4. Scroll-Scrubbed Optical Shutter Transitions across every .section-rule seam
   * 5. Inter-Section Parallax Depth across Keeper Wash, Charter Plate, Epoch Panel, and Forecast Backdrop
   * 6. Staggered 3D Exhibit & Receipt Card choreography
   */
  public initGsapChoreography(options: {
    onTourProgress: (progress: number) => void;
    onStationChange: (stationIdx: number) => void;
    onCycleScroll?: (progress: number, autoStage: number) => void;
  }) {
    if (this.reducedMotion) {
      options.onTourProgress(0.16);
      options.onStationChange(0);
      options.onCycleScroll?.(1, 0);
      return;
    }

    // 1. Subtle hero micro-settle without blocking first paint (opacity stays 1!)
    gsap.fromTo(
      '.hero-copy .hero-h1',
      { y: 12 },
      { y: 0, duration: 0.55, ease: 'power3.out', clearProps: 'transform' }
    );

    const mm = gsap.matchMedia();

    // 2. Desktop Cinematic Choreography (> 680px)
    // Native browser scroll untouched (ZERO wheel hijacking!) — smooth inertia handled cleanly by Three.js camera damper!
    mm.add('(min-width: 681px)', () => {
      // 2.0 Seamless Hero-to-Tour Atmospheric Mist Dissolve Transition (eliminates any hard bottom seam!)
      const heroEl = document.querySelector<HTMLElement>('.hero');
      const heroStage = document.querySelector<HTMLElement>('#hero-webgl');
      const heroBg = document.querySelector<HTMLElement>('.hero-backdrop');
      const heroCopy = document.querySelector<HTMLElement>('.hero-copy');
      if (heroEl && heroStage) {
        gsap.to(heroStage, {
          y: -52,
          scale: 1.04,
          opacity: 0.22,
          ease: 'none',
          scrollTrigger: {
            trigger: heroEl,
            start: 'top top',
            end: 'bottom top',
            scrub: true
          }
        });
      }
      if (heroEl && heroBg) {
        gsap.to(heroBg, {
          opacity: 0.24,
          ease: 'none',
          scrollTrigger: {
            trigger: heroEl,
            start: '20% top',
            end: 'bottom top',
            scrub: true
          }
        });
      }
      if (heroEl && heroCopy) {
        gsap.to(heroCopy, {
          y: -36,
          opacity: 0.15,
          ease: 'none',
          scrollTrigger: {
            trigger: heroEl,
            start: '15% top',
            end: '85% top',
            scrub: true
          }
        });
      }

      // 2a. Pinned Scroll-Scrubbed Grove Tour (direct scrub: true -> single-layer silky camera damping in GroveTourScene!)
      const tourEl = document.querySelector<HTMLElement>('#grove-tour');
      const canopyFg = document.querySelector<HTMLElement>('.tour-canopy-fg');
      const dissolveVeil = document.querySelector<HTMLElement>('.tour-dissolve-veil');
      if (tourEl) {
        ScrollTrigger.create({
          trigger: tourEl,
          start: 'top top',
          end: 'bottom bottom',
          scrub: true,
          onUpdate: (self) => {
            const p = self.progress;
            options.onTourProgress(p);

            if (canopyFg) {
              const tx = (p - 0.5) * -70;
              const scale = 1 + p * 0.1;
              canopyFg.style.transform = `translate3d(${tx.toFixed(1)}px, 0, 0) scale(${scale.toFixed(3)})`;
            }

            if (dissolveVeil) {
              const fade = p > 0.985 ? Math.min(0.45, ((p - 0.985) / 0.015) * 0.45) : 0;
              dissolveVeil.style.opacity = fade.toFixed(3);
            }

            const station = p < 0.34 ? 0 : p < 0.67 ? 1 : 2;
            options.onStationChange(station);
          }
        });
      }

      // 2b. Focus-Pull Text Reveals (optical lens rack-focus on headlines & charter statement)
      gsap.utils.toArray<HTMLElement>('.reveal-up, .charter-quote, .predict-form-col .section-h2').forEach((el) => {
        gsap.fromTo(
          el,
          { y: 26, scale: 0.985, opacity: 0.32, filter: 'blur(5px)' },
          {
            y: 0,
            scale: 1,
            opacity: 1,
            filter: 'blur(0px)',
            duration: 0.72,
            ease: 'power3.out',
            clearProps: 'filter,transform',
            scrollTrigger: {
              trigger: el,
              start: 'top 90%',
              once: true
            }
          }
        );
      });

      // 2c. Scroll-Scrubbed Band Seam Shutter Transitions (design-motion-for-shot-transitions)
      gsap.utils.toArray<HTMLElement>('.section-rule').forEach((rule) => {
        const hatch = rule.querySelector<HTMLElement>('.rule-hatch');
        const diag = rule.querySelector<HTMLElement>('.rule-diag-single');
        ScrollTrigger.create({
          trigger: rule,
          start: 'top bottom',
          end: 'bottom top',
          scrub: 0.55,
          onUpdate: (self) => {
            const p = self.progress;
            rule.style.setProperty('--seam-p', p.toFixed(3));
            if (hatch) {
              const shift = (p - 0.5) * 44;
              const flip = rule.classList.contains('rule-east') ? -1 : 1;
              hatch.style.transform = `scaleX(${flip}) translate3d(${shift.toFixed(1)}px, 0, 0)`;
            }
            if (diag) {
              const dx = (0.5 - p) * 56;
              diag.style.transform = `translate3d(${dx.toFixed(1)}px, 0, 0) skewX(-28deg)`;
            }
          }
        });
      });

      // 2d. Inter-Section Parallax Depth (block-first-person-camera-motion)
      const keeperWash = document.querySelector<HTMLElement>('.keeper-wash');
      if (keeperWash) {
        gsap.fromTo(
          keeperWash,
          { y: -44, scale: 0.94 },
          {
            y: 52,
            scale: 1.08,
            ease: 'none',
            scrollTrigger: { trigger: '#keeper', start: 'top bottom', end: 'bottom top', scrub: 0.8 }
          }
        );
      }

      const macroPlate = document.querySelector<HTMLElement>('.macro-plate');
      if (macroPlate) {
        gsap.fromTo(
          macroPlate,
          { y: 28 },
          {
            y: -26,
            ease: 'none',
            scrollTrigger: { trigger: '#charter', start: 'top bottom', end: 'bottom top', scrub: 0.7 }
          }
        );
      }

      const epochPanel = document.querySelector<HTMLElement>('.epoch-panel');
      if (epochPanel) {
        gsap.fromTo(
          epochPanel,
          { y: 26 },
          {
            y: -22,
            ease: 'none',
            scrollTrigger: { trigger: '#epoch', start: 'top bottom', end: 'bottom top', scrub: 0.7 }
          }
        );
      }

      const predictImg = document.querySelector<HTMLElement>('.predict-backdrop img');
      if (predictImg) {
        gsap.fromTo(
          predictImg,
          { yPercent: -8, scale: 1.1 },
          {
            yPercent: 8,
            scale: 1.02,
            ease: 'none',
            scrollTrigger: { trigger: '#predict', start: 'top bottom', end: 'bottom top', scrub: 0.75 }
          }
        );
      }

      // 2e. Staggered Exhibit & Pillar Card Depth Entrances
      const staggerGroups = [
        { wrap: '.roots-grid', items: '.root-pillar' },
        { wrap: '.keeper-grid', items: '.exhibit-card' },
        { wrap: '.protocol-strip-grid', items: '.protocol-pill' }
      ];
      for (const grp of staggerGroups) {
        const container = document.querySelector(grp.wrap);
        const cards = container ? gsap.utils.toArray<HTMLElement>(container.querySelectorAll(grp.items)) : [];
        if (container && cards.length) {
          gsap.fromTo(
            cards,
            { y: 28, scale: 0.982, opacity: 0.48 },
            {
              y: 0,
              scale: 1,
              opacity: 1,
              duration: 0.62,
              stagger: 0.08,
              ease: 'power3.out',
              clearProps: 'transform',
              scrollTrigger: { trigger: container, start: 'top 88%', once: true }
            }
          );
        }
      }
    });
    mm.add('(max-width: 680px)', () => {
      gsap.utils.toArray<HTMLElement>('.reveal-up, .charter-quote').forEach((el) => {
        gsap.fromTo(
          el,
          { y: 16, opacity: 0.55 },
          {
            y: 0,
            opacity: 1,
            duration: 0.44,
            ease: 'power2.out',
            clearProps: 'transform',
            scrollTrigger: { trigger: el, start: 'top 93%', once: true }
          }
        );
      });
    });

    // 4. Grove Cycle Topographic Scroll Flow & Sequential Stage Ignition (Desktop + Mobile)
    const cycleEl = document.querySelector<HTMLElement>('#cycle');
    if (cycleEl && options.onCycleScroll) {
      ScrollTrigger.create({
        trigger: cycleEl,
        start: 'top 82%',
        end: 'bottom 22%',
        scrub: 0.4,
        onUpdate: (self) => {
          const p = self.progress;
          const autoStage = Math.min(4, Math.floor(p * 5));
          options.onCycleScroll?.(p, autoStage);
        }
      });
    }
  }

  /**
   * Call after dynamic receipts render so newly mounted receipt cards also receive staggered depth entrance
   */
  public animateReceiptCards() {
    if (this.reducedMotion) return;
    const cards = gsap.utils.toArray<HTMLElement>('#receipts-grid .receipt-card');
    if (!cards.length) return;
    gsap.fromTo(
      cards,
      { y: 22, opacity: 0.55 },
      {
        y: 0,
        opacity: 1,
        duration: 0.52,
        stagger: 0.07,
        ease: 'power3.out',
        clearProps: 'transform'
      }
    );
  }

  public dispose() {
    this.stopLoop();
    this.ruleObserver?.disconnect();
    ScrollTrigger.getAll().forEach((st) => st.kill());
  }
}

/**
 * Lightweight golden spore particles inside .section-rule[data-particles]
 */
export function initRuleParticles(reducedMotion: boolean): FrameTask {
  const canvases = Array.from(document.querySelectorAll<HTMLCanvasElement>('canvas.rule-particles'));
  const sets = canvases.map((c) => {
    const ctx = c.getContext('2d');
    const dots = Array.from({ length: 48 }, () => ({
      x: Math.random(),
      y: Math.random(),
      vx: (Math.random() - 0.35) * 0.02,
      vy: (Math.random() - 0.5) * 0.014,
      r: 0.8 + Math.random() * 1.5,
      phase: Math.random() * Math.PI * 2,
      gold: Math.random() < 0.5
    }));
    return { c, ctx, dots };
  });

  let elapsed = 0;
  return (dt: number) => {
    elapsed += dt;
    const isLight = document.documentElement.dataset.theme === 'light';
    for (const s of sets) {
      const parent = s.c.parentElement;
      if (parent?.dataset.off === 'true') continue;
      const rect = s.c.getBoundingClientRect();
      const w = Math.max(200, Math.round(rect.width));
      const h = Math.max(40, Math.round(rect.height));
      if (s.c.width !== w || s.c.height !== h) {
        s.c.width = w;
        s.c.height = h;
      }
      if (!s.ctx) continue;
      s.ctx.clearRect(0, 0, w, h);
      for (const d of s.dots) {
        if (!reducedMotion) {
          d.x = (d.x + d.vx * dt + 1) % 1;
          d.y = (d.y + d.vy * dt + 1) % 1;
        }
        const tw = 0.65 + 0.35 * Math.sin(elapsed * 2.1 + d.phase);
        s.ctx.beginPath();
        s.ctx.arc(d.x * w, d.y * h, d.r, 0, Math.PI * 2);
        s.ctx.fillStyle = d.gold
          ? isLight
            ? `rgba(148, 101, 17, ${(0.34 * tw).toFixed(2)})`
            : `rgba(227, 179, 76, ${(0.48 * tw).toFixed(2)})`
          : isLight
            ? `rgba(31, 99, 59, ${(0.24 * tw).toFixed(2)})`
            : `rgba(184, 196, 182, ${(0.28 * tw).toFixed(2)})`;
        s.ctx.fill();
      }
    }
  };
}

/**
 * Ambient Floating Golden Pollen & Firefly Bokeh Layer for Band 3 (Keeper) and Band 8 (Predict)
 * Skill: render-depth-snow (optical depth bokeh, pointer drift, paused off-screen & reduced-motion)
 */
export function initAmbientGroveDust(reducedMotion: boolean): FrameTask {
  const hosts = [
    document.querySelector<HTMLElement>('.keeper-section'),
    document.querySelector<HTMLElement>('.predict-section')
  ].filter((el): el is HTMLElement => Boolean(el));

  let pointerX = 0;
  let pointerY = 0;
  if (!reducedMotion) {
    window.addEventListener(
      'pointermove',
      (e) => {
        if (e.pointerType === 'touch') return;
        pointerX = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 2;
        pointerY = (e.clientY / Math.max(1, window.innerHeight) - 0.5) * 2;
      },
      { passive: true }
    );
  }

  const layers = hosts.map((host) => {
    const canvas = document.createElement('canvas');
    canvas.className = 'ambient-dust-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    host.prepend(canvas);
    const ctx = canvas.getContext('2d');
    const count = window.innerWidth <= 680 ? 18 : 34;
    const motes = Array.from({ length: count }, () => ({
      x: Math.random(),
      y: Math.random(),
      depth: 0.35 + Math.random() * 0.65,
      vx: (Math.random() - 0.42) * 0.012,
      vy: -0.004 - Math.random() * 0.01,
      r: 1.0 + Math.random() * 2.2,
      phase: Math.random() * Math.PI * 2,
      gold: Math.random() < 0.68
    }));
    return { host, canvas, ctx, motes };
  });

  let elapsed = 0;
  return (dt: number) => {
    elapsed += dt;
    const isLight = document.documentElement.dataset.theme === 'light';
    for (const l of layers) {
      if (l.host.dataset.off === 'true') continue;
      const rect = l.host.getBoundingClientRect();
      const w = Math.max(240, Math.round(rect.width));
      const h = Math.max(240, Math.round(rect.height));
      if (l.canvas.width !== w || l.canvas.height !== h) {
        l.canvas.width = w;
        l.canvas.height = h;
      }
      if (!l.ctx) continue;
      l.ctx.clearRect(0, 0, w, h);
      for (const m of l.motes) {
        if (!reducedMotion) {
          m.x = (m.x + m.vx * m.depth * dt + 1) % 1;
          m.y = (m.y + m.vy * m.depth * dt + 1) % 1;
        }
        const px = m.x * w + pointerX * 14 * m.depth;
        const py = m.y * h + pointerY * 10 * m.depth;
        const glow = 0.55 + 0.45 * Math.sin(elapsed * 1.7 + m.phase);
        const alpha = (isLight ? 0.22 : 0.34) * glow * m.depth;
        const rad = m.r * (0.75 + m.depth * 0.55);
        const grad = l.ctx.createRadialGradient(px, py, 0, px, py, rad * 2.6);
        if (m.gold) {
          grad.addColorStop(0, `rgba(227, 179, 76, ${alpha.toFixed(3)})`);
          grad.addColorStop(1, 'rgba(227, 179, 76, 0)');
        } else {
          grad.addColorStop(0, `rgba(126, 224, 164, ${(alpha * 0.85).toFixed(3)})`);
          grad.addColorStop(1, 'rgba(126, 224, 164, 0)');
        }
        l.ctx.fillStyle = grad;
        l.ctx.beginPath();
        l.ctx.arc(px, py, rad * 2.6, 0, Math.PI * 2);
        l.ctx.fill();
      }
    }
  };
}
