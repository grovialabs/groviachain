import { ReceiptRecord, formatShortHash } from '../core/configState';
import { DotMatrixSeal } from '../core/dotMatrix';
import { downloadReceiptCardPng, verifyReceiptLocally } from '../core/receiptVerify';
import { SharedObjectRenderer } from '../three/sharedRenderer';
import { buildFeatureObject } from '../three/featureObjects';

const mountedReceiptSeals = new Map<number, DotMatrixSeal>();

function disposeReceiptSeals() {
  mountedReceiptSeals.forEach((s) => s.dispose());
  mountedReceiptSeals.clear();
}

export function redrawReceiptSeals() {
  mountedReceiptSeals.forEach((s) => s.draw());
}

export function renderReceiptsLedger(options: {
  receipts: ReceiptRecord[];
  state: 'live' | 'degraded' | 'empty';
  updatedAt: string;
  query: string;
  sharedRenderer: SharedObjectRenderer;
  onRefresh: () => void;
}) {
  const grid = document.getElementById('receipts-grid');
  const metaEl = document.getElementById('receipts-source-meta');
  if (!grid) return;

  if (metaEl) {
    const ts = new Date(options.updatedAt).toLocaleTimeString('en-US', { hour12: false });
    if (options.state === 'degraded') {
      metaEl.innerHTML = `<span class="status-tag" data-state="degraded"><span class="status-dot" aria-hidden="true"></span>CACHED</span> <span>Receipt endpoint unreachable; showing fallback.</span> <button type="button" class="turn-btn" id="receipts-retry-btn">Refresh</button>`;
      document.getElementById('receipts-retry-btn')?.addEventListener('click', options.onRefresh);
    } else if (options.state === 'empty') {
      metaEl.innerHTML = `<span class="status-tag" data-state="planned"><span class="status-dot" aria-hidden="true"></span>EMPTY</span> <span>No sealed keeper moves recorded yet.</span>`;
    } else {
      const hasSim = options.receipts.some((r) => r.isSimulation);
      metaEl.innerHTML = `<span class="status-tag" data-state="${hasSim ? 'simulation' : 'live'}"><span class="status-dot" aria-hidden="true"></span>${hasSim ? 'SIMULATION' : 'LIVE LEDGER'}</span> <span>Source: /api/receipts · Checked ${ts}</span>`;
    }
  }

  const q = options.query.trim().toLowerCase();
  const filtered = options.receipts.filter((r) => {
    if (!q) return true;
    return (
      r.tree.toLowerCase().includes(q) ||
      r.action.toLowerCase().includes(q) ||
      r.summary.toLowerCase().includes(q) ||
      r.hash.toLowerCase().includes(q)
    );
  });

  if (!filtered.length) {
    disposeReceiptSeals();
    grid.innerHTML = `
      <div class="flash-card receipt-card" style="grid-column:span 12;padding:32px">
        <h3>${options.state === 'degraded' ? 'Receipt feed temporarily unavailable' : 'No matching receipts'}</h3>
        <p style="color:var(--grove-soft);margin:0">${
          q
            ? `No receipt matched "${q}". Clear the filter to inspect the full hash chain.`
            : 'Click Refresh to pull the latest hash-chained keeper moves.'
        }</p>
        <div class="receipt-actions" style="margin-top:14px">
          <button type="button" class="receipt-btn primary" id="receipts-empty-action">${q ? 'Clear filter' : 'Refresh feed'}</button>
        </div>
      </div>
    `;
    document.getElementById('receipts-empty-action')?.addEventListener('click', () => {
      const inp = document.getElementById('receipt-search-input') as HTMLInputElement | null;
      if (q && inp) {
        inp.value = '';
        inp.dispatchEvent(new Event('input'));
      } else {
        options.onRefresh();
      }
    });
    return;
  }

  disposeReceiptSeals();
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  grid.innerHTML = filtered
    .slice(0, 5)
    .map((r, idx) => {
      const isLead = idx === 0;
      const badgeState = r.isSimulation ? 'simulation' : 'live';
      const badgeLabel = r.isSimulation ? 'SIMULATION' : 'SEALED';
      const sealSize = isLead ? 68 : 54;
      return `
        <article class="flash-card receipt-card ${isLead ? 'lead-receipt' : ''}" data-receipt-id="${r.id}">
          <div class="flash-glow" aria-hidden="true"></div>
          <div class="receipt-cover">
            <div class="receipt-cover-tag">
              <span>${r.tree}</span>
              <span>#${String(r.id).padStart(4, '0')}</span>
            </div>
            <canvas data-receipt-canvas="${r.id}" data-receipt-kind="${r.objKind}" width="360" height="220" aria-label="3D emblem for ${r.action}"></canvas>
          </div>
          <div class="receipt-body">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap">
              <span class="status-tag" data-state="${badgeState}"><span class="status-dot" aria-hidden="true"></span>${badgeLabel}</span>
              <span class="mono" style="font-size:11px;color:var(--grove-quiet)">${r.amount}</span>
            </div>
            <div class="receipt-title-row">
              <div>
                <h3>${r.action}</h3>
                <p style="margin:6px 0 0;font-size:14px;color:var(--grove-soft)">${r.summary}</p>
              </div>
              <div class="receipt-seal-wrap" title="Hash-sealed dot-matrix stamp derived from SHA-256 digest">
                <canvas
                  class="dot-seal-canvas"
                  data-receipt-seal="${r.id}"
                  data-seal-hash="${r.hash}"
                  width="${sealSize}"
                  height="${sealSize}"
                  aria-label="Dot-matrix SHA-256 hash seal for receipt ${r.id}"
                ></canvas>
                <span class="receipt-seal-code mono">SEAL</span>
              </div>
            </div>
            <div class="receipt-hash-box" aria-label="Receipt SHA-256 hash ${r.hash}">
              <div>PREV: ${formatShortHash(r.prevHash, 8, 6)}</div>
              <div>HASH: ${formatShortHash(r.hash, 10, 8)}</div>
            </div>
            <div class="verify-output" data-verify-out="${r.id}"></div>
            <div class="receipt-actions">
              <button type="button" class="receipt-btn primary" data-verify-btn="${r.id}">Verify SHA-256 locally</button>
              ${isLead ? `<button type="button" class="receipt-btn" data-download-png="${r.id}">Download Card PNG</button>` : ''}
            </div>
          </div>
        </article>
      `;
    })
    .join('');

  // Mount hash-derived Dot-Matrix Seals with assemble-on-view animation
  grid.querySelectorAll<HTMLCanvasElement>('canvas[data-receipt-seal]').forEach((canvas) => {
    const id = Number(canvas.dataset.receiptSeal);
    const hash = canvas.dataset.sealHash || String(id);
    mountedReceiptSeals.set(
      id,
      new DotMatrixSeal(canvas, { seedHash: hash, variant: 'receipt', reducedMotion })
    );
  });

  // Mount 3D emblems on shared WebGLRenderer
  grid.querySelectorAll<HTMLCanvasElement>('canvas[data-receipt-canvas]').forEach((canvas) => {
    const kind = canvas.dataset.receiptKind || 'receipt-lead';
    const id = `rc-${canvas.dataset.receiptCanvas}`;
    const camZ = kind === 'receipt-lead' ? 4.7 : kind === 'receipt-support' ? 4.95 : 4.75;
    options.sharedRenderer.register({
      id,
      canvas,
      cameraZ: camZ,
      buildObject: () => buildFeatureObject(kind)
    });
  });

  // Wire Web Crypto SHA-256 local verification + PNG card artifact download
  grid.querySelectorAll<HTMLButtonElement>('[data-verify-btn]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const id = Number(btn.dataset.verifyBtn);
      const rec = filtered.find((x) => x.id === id);
      const out = grid.querySelector<HTMLElement>(`[data-verify-out="${id}"]`);
      if (!rec || !out) return;
      const result = await verifyReceiptLocally(rec);
      out.textContent = result.match
        ? `MATCH · Web Crypto SHA-256 verified (${formatShortHash(result.computed, 6, 4)})`
        : 'MISMATCH · Hash does not match payload';
      if (result.match) {
        mountedReceiptSeals.get(id)?.pulseVerified();
      }
    });
  });

  grid.querySelectorAll<HTMLButtonElement>('[data-download-png]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const id = Number(btn.dataset.downloadPng);
      const rec = filtered.find((x) => x.id === id);
      if (!rec) return;
      const res = await verifyReceiptLocally(rec);
      downloadReceiptCardPng(rec, res.computed);
    });
  });
}
