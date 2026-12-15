import { GroveMetrics } from '../core/configState';

/**
 * Draggable Glass AR Telemetry Cards (Mouse + Keyboard Arrow/Home — Saltmere 1:1)
 */
export function initDraggableArCards() {
  const cards = document.querySelectorAll<HTMLElement>('.ar-card[data-draggable="true"]');
  cards.forEach((card) => {
    let ox = 0;
    let oy = 0;
    let dragging = false;
    let startX = 0;
    let startY = 0;

    const apply = () => {
      card.style.transform = `translate3d(${ox}px, ${oy}px, 0)`;
    };

    card.addEventListener('pointerdown', (e: PointerEvent) => {
      if ((e.target as HTMLElement).closest('button, a')) return;
      if (window.innerWidth <= 680) return;
      dragging = true;
      startX = e.clientX - ox;
      startY = e.clientY - oy;
      card.setPointerCapture(e.pointerId);
    });

    card.addEventListener('pointermove', (e: PointerEvent) => {
      if (!dragging) return;
      ox = Math.max(-180, Math.min(40, e.clientX - startX));
      oy = Math.max(-90, Math.min(180, e.clientY - startY));
      apply();
    });

    const endDrag = () => {
      dragging = false;
    };
    card.addEventListener('pointerup', endDrag);
    card.addEventListener('pointercancel', endDrag);

    card.addEventListener('keydown', (e: KeyboardEvent) => {
      const step = 12;
      if (e.key === 'ArrowLeft') {
        ox = Math.max(-180, ox - step);
        apply();
        e.preventDefault();
      } else if (e.key === 'ArrowRight') {
        ox = Math.min(40, ox + step);
        apply();
        e.preventDefault();
      } else if (e.key === 'ArrowUp') {
        oy = Math.max(-90, oy - step);
        apply();
        e.preventDefault();
      } else if (e.key === 'ArrowDown') {
        oy = Math.min(180, oy + step);
        apply();
        e.preventDefault();
      } else if (e.key === 'Home') {
        ox = 0;
        oy = 0;
        apply();
        e.preventDefault();
      }
    });
  });
}

/**
 * Formats live countdowns cleanly in tabular mono (Hourly Round + Daily ANU Quantum Epoch)
 */
export function startCountdowns(getMetrics: () => GroveMetrics) {
  const update = () => {
    const m = getMetrics();
    const now = Date.now();

    // Hourly FOMO Round Ring Timer
    const roundEnd = new Date(m.roundEndsAt).getTime();
    const roundSec = Math.max(0, Math.floor((roundEnd - now) / 1000));
    const rMin = String(Math.floor((roundSec % 3600) / 60)).padStart(2, '0');
    const rSec = String(roundSec % 60).padStart(2, '0');
    const roundText = `${rMin}:${rSec}`;

    document.querySelectorAll<HTMLElement>('[data-round-timer]').forEach((el) => {
      el.textContent = roundText;
    });

    const ringCircle = document.getElementById('round-ring-progress') as SVGCircleElement | null;
    if (ringCircle) {
      const circumference = 2 * Math.PI * 26;
      const frac = Math.max(0.05, Math.min(1, roundSec / 3600));
      ringCircle.style.strokeDasharray = `${circumference.toFixed(1)}`;
      ringCircle.style.strokeDashoffset = `${(circumference * (1 - frac)).toFixed(1)}`;
    }

    // Daily ANU Quantum Epoch Countdown
    const epochEnd = new Date(m.epochEndsAt).getTime();
    const epochSec = Math.max(0, Math.floor((epochEnd - now) / 1000));
    const eHrs = String(Math.floor(epochSec / 3600)).padStart(2, '0');
    const eMin = String(Math.floor((epochSec % 3600) / 60)).padStart(2, '0');
    const eSec = String(epochSec % 60).padStart(2, '0');
    const epochText = `${eHrs}:${eMin}:${eSec}`;

    document.querySelectorAll<HTMLElement>('[data-epoch-timer]').forEach((el) => {
      el.textContent = epochText;
    });
  };

  update();
  return window.setInterval(update, 1000);
}
