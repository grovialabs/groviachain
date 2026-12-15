/**
 * Neighborhood Gradient Border Flashlight (gradient-border-flashlight skill)
 * One document pointer listener + IntersectionObserver writes unclamped local coords
 * so neighboring cards across gutters pick up the same moving dawn light.
 */
export function initBorderFlashlight(reducedMotion: boolean): () => void {
  const canHover = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  if (!canHover || reducedMotion) return () => {};

  const cards = Array.from(document.querySelectorAll<HTMLElement>('.flash-card'));
  if (!cards.length) return () => {};

  const visible = new Set<HTMLElement>();
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        const el = e.target as HTMLElement;
        if (e.isIntersecting) visible.add(el);
        else {
          visible.delete(el);
          el.dataset.lit = 'false';
        }
      }
    },
    { rootMargin: '80px 0px' }
  );
  cards.forEach((c) => io.observe(c));

  let pointerX = -9999;
  let pointerY = -9999;
  let rafId = 0;
  const radius = 260;

  const update = () => {
    rafId = 0;
    const rects = new Map<HTMLElement, DOMRect>();
    visible.forEach((el) => rects.set(el, el.getBoundingClientRect()));

    rects.forEach((rect, el) => {
      const x = pointerX - rect.left;
      const y = pointerY - rect.top;
      const dx = Math.max(0, -x, x - rect.width);
      const dy = Math.max(0, -y, y - rect.height);
      const lit = Math.hypot(dx, dy) < radius;
      if (lit) {
        el.style.setProperty('--lamp-x', `${x.toFixed(1)}px`);
        el.style.setProperty('--lamp-y', `${y.toFixed(1)}px`);
        el.dataset.lit = 'true';
      } else if (el.dataset.lit === 'true') {
        el.dataset.lit = 'false';
      }
    });
  };

  const schedule = () => {
    if (!rafId) rafId = window.requestAnimationFrame(update);
  };

  const onMove = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse') return;
    pointerX = e.clientX;
    pointerY = e.clientY;
    schedule();
  };

  const onClear = () => {
    pointerX = -9999;
    pointerY = -9999;
    visible.forEach((el) => {
      el.dataset.lit = 'false';
    });
  };

  document.addEventListener('pointermove', onMove, { passive: true });
  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('blur', onClear);
  document.addEventListener('pointerleave', onClear);

  return () => {
    io.disconnect();
    document.removeEventListener('pointermove', onMove);
    window.removeEventListener('scroll', schedule);
    window.removeEventListener('blur', onClear);
    document.removeEventListener('pointerleave', onClear);
    if (rafId) window.cancelAnimationFrame(rafId);
  };
}
