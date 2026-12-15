export interface KeeperModuleSpec {
  id: string;
  title: string;
  eyebrow: string;
  status: 'LIVE' | 'PLANNED';
  summary: string;
  capRule: string;
  limitLine: string;
  ratioStock: number;
  ratioSupport: number;
  ratioBurn: number;
}

export const KEEPER_SPECS: Record<string, KeeperModuleSpec> = {
  graft: {
    id: 'graft',
    title: 'Fruit Graft (NVDA & SPY Reserve)',
    eyebrow: 'STOCK TOKEN ACCUMULATION',
    status: 'PLANNED',
    summary:
      'Routes creator fees into verified NVDA and SPY stock tokens on Robinhood Chain, held transparently inside the public coin reserve.',
    capRule: 'Max 25% of escrow per graft · Beacon-verified stock token addresses only',
    limitLine: 'Limit: Keeper cannot swap into unverified ticker clones; bytecode beacon check reverts invalid pools.',
    ratioStock: 0.45,
    ratioSupport: 0.25,
    ratioBurn: 0.2
  },
  support: {
    id: 'support',
    title: 'Root Support (Dip Buyback)',
    eyebrow: 'INSTANT DAILY ACTION',
    status: 'PLANNED',
    summary:
      'Deploys a capped slice of accumulated creator fees during real market drawdowns without creating synthetic wash loops.',
    capRule: 'Max 15% of escrow per support move · Minimum 45m cooldown',
    limitLine: 'Limit: Never executes paired buy/sell beats. Triggers only on verified spot drawdown thresholds.',
    ratioStock: 0.3,
    ratioSupport: 0.45,
    ratioBurn: 0.15
  },
  trim: {
    id: 'trim',
    title: 'Canopy Trim (Rally Return)',
    eyebrow: 'TREASURY REBALANCING',
    status: 'PLANNED',
    summary:
      'Realizes a bounded portion of held token inventory during sustained rallies to refill the stock reserve and holder gift pool.',
    capRule: 'Max 8% of keeper token balance per trim · Hard slippage ceiling 1.5%',
    limitLine: 'Limit: Cannot liquidate above the immutable daily trim ceiling stored on-chain.',
    ratioStock: 0.55,
    ratioSupport: 0.15,
    ratioBurn: 0.2
  },
  burn: {
    id: 'burn',
    title: 'Deadwood Burn (Supply Cut)',
    eyebrow: 'PERMANENT SUPPLY REDUCTION',
    status: 'PLANNED',
    summary:
      'Sends acquired tokens directly to the immutable 0x000...dEaD burn sink and chains the burn amount into the public SHA-256 receipt ledger.',
    capRule: 'Zero re-mint capability · Every burn emits a chained receipt event',
    limitLine: 'Limit: Burned tokens are irreversible; keeper can only burn tokens held in its own escrow.',
    ratioStock: 0.25,
    ratioSupport: 0.2,
    ratioBurn: 0.45
  },
  drop: {
    id: 'drop',
    title: 'Harvest Drop (Holder Gifts)',
    eyebrow: 'STOCK & FEE DISTRIBUTION',
    status: 'PLANNED',
    summary:
      'Distributes fractional stock fruit or fee rewards to eligible holders and recent buyers on scheduled harvest windows.',
    capRule: 'Merkle proof claim · Capped at 12% of daily fee inflow',
    limitLine: 'Limit: No wash-trade farming multipliers; snapshot eligibility uses real holding duration.',
    ratioStock: 0.35,
    ratioSupport: 0.2,
    ratioBurn: 0.15
  },
  valve: {
    id: 'valve',
    title: 'Fee Escrow & Hard-Cap Valve',
    eyebrow: 'ON-CHAIN TREASURY GUARDRAIL',
    status: 'PLANNED',
    summary:
      'Exposes live creator fee balances and enforces per-move, slippage, and daily spend caps directly in smart-contract storage.',
    capRule: 'Hard daily spend cap: 35% of escrow · Zero admin withdrawal path',
    limitLine: 'Limit: Admin parameters can never drain user or keeper escrow; any cap update logs publicly on /contracts.',
    ratioStock: 0.4,
    ratioSupport: 0.25,
    ratioBurn: 0.2
  }
};

/**
 * Native <dialog> Keeper Inspector with project-scan-ui beam & interactive fee math simulator
 */
export function initKeeperDialog() {
  const dialog = document.getElementById('grove-inspector') as HTMLDialogElement | null;
  if (!dialog) return;

  const beam = dialog.querySelector<HTMLElement>('.dialog-scan-beam');
  const eyebrowEl = dialog.querySelector<HTMLElement>('#dlg-eyebrow');
  const titleEl = dialog.querySelector<HTMLElement>('#dlg-title');
  const statusEl = dialog.querySelector<HTMLElement>('#dlg-status');
  const summaryEl = dialog.querySelector<HTMLElement>('#dlg-summary');
  const capEl = dialog.querySelector<HTMLElement>('#dlg-cap');
  const limitEl = dialog.querySelector<HTMLElement>('#dlg-limit');
  const slider = dialog.querySelector<HTMLInputElement>('#dlg-fee-slider');
  const sliderLabel = dialog.querySelector<HTMLElement>('#dlg-fee-val');
  const outStock = dialog.querySelector<HTMLElement>('#dlg-out-stock');
  const outSupport = dialog.querySelector<HTMLElement>('#dlg-out-support');
  const outBurn = dialog.querySelector<HTMLElement>('#dlg-out-burn');
  const closeBtn = dialog.querySelector<HTMLButtonElement>('#dlg-close');

  let activeSpec: KeeperModuleSpec = KEEPER_SPECS.graft;

  const recalc = () => {
    const feeUsd = Number(slider?.value || 5000);
    if (slider) {
      const pct = (((feeUsd - 500) / (50000 - 500)) * 100).toFixed(2);
      slider.style.setProperty('--range-pct', `${pct}%`);
    }
    if (sliderLabel) sliderLabel.textContent = `$${feeUsd.toLocaleString('en-US')}`;
    const capped = Math.min(feeUsd, feeUsd * 0.35);
    if (outStock) outStock.textContent = `$${Math.round(capped * activeSpec.ratioStock).toLocaleString('en-US')}`;
    if (outSupport) outSupport.textContent = `$${Math.round(capped * activeSpec.ratioSupport).toLocaleString('en-US')}`;
    if (outBurn) outBurn.textContent = `$${Math.round(capped * activeSpec.ratioBurn).toLocaleString('en-US')}`;
  };

  slider?.addEventListener('input', recalc);
  closeBtn?.addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', (e) => {
    if (e.target === dialog) dialog.close();
  });

  const openInspector = (key: string) => {
    activeSpec = KEEPER_SPECS[key] || KEEPER_SPECS.graft;
    if (eyebrowEl) eyebrowEl.textContent = activeSpec.eyebrow;
    if (titleEl) titleEl.textContent = activeSpec.title;
    if (statusEl) {
      statusEl.dataset.state = activeSpec.status === 'LIVE' ? 'live' : 'planned';
      statusEl.innerHTML = `<span class="status-dot" aria-hidden="true"></span>${activeSpec.status}`;
    }
    if (summaryEl) summaryEl.textContent = activeSpec.summary;
    if (capEl) capEl.textContent = activeSpec.capRule;
    if (limitEl) limitEl.textContent = activeSpec.limitLine;

    // Replay project-scan-ui reveal beam
    if (beam) {
      beam.style.animation = 'none';
      void beam.offsetWidth;
      beam.style.animation = '';
    }
    recalc();
    if (!dialog.open) dialog.showModal();
  };

  document.querySelectorAll<HTMLElement>('[data-inspect-key]').forEach((btn) => {
    btn.addEventListener('click', () => {
      openInspector(btn.dataset.inspectKey || 'graft');
    });
  });
}
