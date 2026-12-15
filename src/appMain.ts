import './styles/tokens.css';
import './styles/layout.css';
import './styles/hero.css';
import './styles/components.css';
import './styles/app.css';
import './styles/reduced-motion.css';

import gsap from 'gsap';
import {
  DEFAULT_CONFIG,
  GroveMetrics,
  PublicSiteConfig,
  ReceiptRecord,
  applyConfigToDOM,
  formatShortHash,
  hasPublishedCA
} from './core/configState';
import {
  fetchGroveMetrics,
  fetchPublicConfig,
  fetchReceipts,
  startVisibilityPolling
} from './core/apiClient';
import { downloadReceiptCardPng, verifyReceiptLocally } from './core/receiptVerify';
import { DotMatrixGroveTree, DotMatrixSeal } from './core/dotMatrix';
import { WalletState, formatShortAddress, groveWallet } from './core/wallet';
import { initCopyButtons, initThemeToggle, mountConcierge, mountWalletPopover } from './ui/chrome';

type AppView = 'overview' | 'coins' | 'launch' | 'burn' | 'stats' | 'receipts' | 'disclosures';

interface SimCoin {
  id: 'genesis' | 'cedar' | 'basalt' | 'canopy';
  name: string;
  symbol: string;
  groveRole: string;
  escrowEth: number;
  reserveUsd: number;
  burnedPct: number;
  trades24h: number;
  lastMove: string;
  dailyCapUsedPct: number;
  nvdaShares: number;
  spyShares: number;
  spark: number[];
  deltaLabel: string;
}

interface FeedEvent {
  id: string;
  kind: 'graft' | 'support' | 'burn' | 'drop' | 'trim' | 'fee';
  label: string;
  coin: string;
  detail: string;
  time: string;
}

const VIEW_TITLES: Record<AppView, string> = {
  overview: 'Grove Overview',
  coins: 'Active Coins & Keepers',
  launch: 'Plant a Coin on Pons',
  burn: 'Deadwood Burn Ledger',
  stats: 'Keeper Telemetry & Charts',
  receipts: 'SHA-256 Receipt Ledger',
  disclosures: 'Protocol Disclosures & Limits'
};

const INITIAL_COINS: SimCoin[] = [
  {
    id: 'genesis',
    name: 'GROVIA Genesis Grove',
    symbol: 'TBD',
    groveRole: 'Flagship Stock-Fruit Keeper',
    escrowEth: 3.84,
    reserveUsd: 42850,
    burnedPct: 6.42,
    trades24h: 1284,
    lastMove: 'Fruit Graft (+3.25 SPY)',
    dailyCapUsedPct: 21.4,
    nvdaShares: 162.4,
    spyShares: 31.8,
    spark: [28, 31, 30, 34, 37, 36, 40, 42.8],
    deltaLabel: '+6.4% 24h'
  },
  {
    id: 'cedar',
    name: 'Cedar Reserve',
    symbol: 'SIM-CDR',
    groveRole: 'Drawdown Support Specialist',
    escrowEth: 1.92,
    reserveUsd: 19420,
    burnedPct: 4.18,
    trades24h: 642,
    lastMove: 'Root Support (0.28 ETH)',
    dailyCapUsedPct: 16.8,
    nvdaShares: 74.0,
    spyShares: 14.2,
    spark: [14, 15.2, 14.8, 16.4, 17.1, 18.0, 18.6, 19.4],
    deltaLabel: '+4.1% 24h'
  },
  {
    id: 'basalt',
    name: 'Basalt Index',
    symbol: 'SIM-BSL',
    groveRole: 'High-Burn Deflationary Grove',
    escrowEth: 1.35,
    reserveUsd: 13960,
    burnedPct: 8.05,
    trades24h: 491,
    lastMove: 'Deadwood Burn (310k)',
    dailyCapUsedPct: 24.0,
    nvdaShares: 48.5,
    spyShares: 11.4,
    spark: [11, 11.4, 12.1, 11.9, 12.8, 13.0, 13.5, 13.9],
    deltaLabel: '+3.8% 24h'
  },
  {
    id: 'canopy',
    name: 'Canopy Yield',
    symbol: 'SIM-CNPY',
    groveRole: 'Holder Harvest Distributor',
    escrowEth: 0.88,
    reserveUsd: 9120,
    burnedPct: 2.94,
    trades24h: 318,
    lastMove: 'Harvest Drop (18 holders)',
    dailyCapUsedPct: 11.2,
    nvdaShares: 31.2,
    spyShares: 7.5,
    spark: [6.8, 7.1, 7.4, 7.2, 7.9, 8.4, 8.8, 9.1],
    deltaLabel: '+2.9% 24h'
  }
];

const SIM_STREAM_TEMPLATES: Omit<FeedEvent, 'id' | 'time'>[] = [
  { kind: 'fee', label: 'Fee Inflow', coin: 'GROVIA Genesis', detail: '+0.042 ETH creator swap fee routed to escrow' },
  { kind: 'graft', label: 'Fruit Graft', coin: 'GROVIA Genesis', detail: 'Acquired +0.85 NVDA beacon-verified stock token' },
  { kind: 'support', label: 'Root Support', coin: 'Cedar Reserve', detail: 'Deployed 0.16 ETH capped drawdown bid (zero wash)' },
  { kind: 'burn', label: 'Deadwood Burn', coin: 'Basalt Index', detail: 'Sent 42,500 tokens permanently to 0x000...dEaD' },
  { kind: 'drop', label: 'Harvest Drop', coin: 'Canopy Yield', detail: 'Distributed fractional SPY rewards to 14 holders' },
  { kind: 'trim', label: 'Canopy Trim', coin: 'Cedar Reserve', detail: 'Trimmed 2.4% rally slice into stock reserve well' }
];

function nowClock(): string {
  return new Date().toLocaleTimeString('en-US', { hour12: false });
}

/**
 * Bespoke Botanical Keeper Avatar SVG per coin (zero external/stock assets; one render language)
 */
function coinAvatarSvg(id: SimCoin['id']): string {
  if (id === 'genesis') {
    return `<svg width="24" height="24" viewBox="0 0 28 28" fill="none" aria-hidden="true">
      <circle cx="14" cy="14" r="11" stroke="#e3b34c" stroke-width="1.4" stroke-dasharray="2.5 2"/>
      <path d="M14 21V11" stroke="#e3b34c" stroke-width="1.6" stroke-linecap="round"/>
      <path d="M14 14C10 14 7.5 11.2 7.5 8C11.2 8 14 10.5 14 14Z" fill="#45c882" fill-opacity="0.82"/>
      <path d="M14 12.5C18 12.5 20.5 9.8 20.5 6.8C16.8 6.8 14 9.2 14 12.5Z" fill="#e3b34c"/>
      <circle cx="14" cy="7.2" r="2" fill="#f7e2a8"/>
    </svg>`;
  }
  if (id === 'cedar') {
    return `<svg width="24" height="24" viewBox="0 0 28 28" fill="none" aria-hidden="true">
      <path d="M14 4L21 12H17L22 19H6L11 12H7L14 4Z" stroke="#6ee7a0" stroke-width="1.5" fill="rgba(47,125,79,0.32)"/>
      <path d="M14 19V24" stroke="#e3b34c" stroke-width="1.8" stroke-linecap="round"/>
      <circle cx="14" cy="12" r="1.8" fill="#e3b34c"/>
    </svg>`;
  }
  if (id === 'basalt') {
    return `<svg width="24" height="24" viewBox="0 0 28 28" fill="none" aria-hidden="true">
      <polygon points="14,3.5 23,8.5 23,19.5 14,24.5 5,19.5 5,8.5" stroke="#d96b43" stroke-width="1.5" fill="rgba(217,107,67,0.18)"/>
      <path d="M14 8.5C16.2 11 17.5 13 17.5 15.2A3.5 3.5 0 1110.5 15.2C10.5 13 12 11 14 8.5Z" fill="#e3b34c"/>
    </svg>`;
  }
  return `<svg width="24" height="24" viewBox="0 0 28 28" fill="none" aria-hidden="true">
    <circle cx="14" cy="14" r="10" stroke="#7ee0a4" stroke-width="1.4"/>
    <path d="M8.5 16.5C10.5 10.5 16.5 8 19.5 8.5C19 12.5 16.5 18 10.5 19.5" stroke="#e3b34c" stroke-width="1.6" stroke-linecap="round"/>
    <circle cx="17.2" cy="11.2" r="2.1" fill="#e3b34c"/>
  </svg>`;
}

/**
 * Instrument SVG Sparkline with glowing brass live end-node
 */
function buildSparklineSvg(values: number[], opts?: { width?: number; height?: number; stroke?: string; area?: string }): string {
  const w = opts?.width ?? 92;
  const h = opts?.height ?? 34;
  const stroke = opts?.stroke ?? '#45c882';
  const area = opts?.area ?? 'rgba(69, 200, 130, 0.16)';
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = Math.max(0.0001, max - min);
  const pts = values.map((v, i) => {
    const x = 3 + (i / Math.max(1, values.length - 1)) * (w - 8);
    const y = h - 5 - ((v - min) / span) * (h - 11);
    return { x, y };
  });
  const lineD = pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
  const areaD = `${lineD} L${pts[pts.length - 1].x.toFixed(1)} ${(h - 2).toFixed(1)} L${pts[0].x.toFixed(1)} ${(h - 2).toFixed(1)} Z`;
  const last = pts[pts.length - 1];
  return `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" fill="none" aria-hidden="true">
    <path d="${areaD}" fill="${area}" />
    <path d="${lineD}" stroke="${stroke}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />
    <circle cx="${last.x.toFixed(1)}" cy="${last.y.toFixed(1)}" r="2.7" fill="#e3b34c" />
  </svg>`;
}

/**
 * Brass Semicircular Instrument Arc Gauge (for Escrow Fill / Cap Utilization)
 */
function buildArcGaugeSvg(pct: number, accent = '#e3b34c', label?: string): string {
  const clamped = Math.max(0.04, Math.min(1, pct));
  const r = 24;
  const arcLen = Math.PI * r;
  const dashOffset = (arcLen * (1 - clamped)).toFixed(1);
  return `<svg width="68" height="40" viewBox="0 0 68 40" fill="none" aria-hidden="true">
    <path d="M10 34 A24 24 0 0 1 58 34" stroke="rgba(214,229,210,0.16)" stroke-width="4.5" stroke-linecap="round"/>
    <path d="M10 34 A24 24 0 0 1 58 34" stroke="${accent}" stroke-width="4.5" stroke-linecap="round" stroke-dasharray="${arcLen.toFixed(1)}" stroke-dashoffset="${dashOffset}"/>
    <circle cx="34" cy="34" r="2.2" fill="#e3b34c"/>
    ${label ? `<text x="34" y="27" text-anchor="middle" fill="#b8c4b6" font-family="Spline Sans Mono, monospace" font-size="8.5">${label}</text>` : ''}
  </svg>`;
}

/**
 * Compact Circular Ring Gauge (for Circulating Supply / Burn Share)
 */
function buildRingGaugeSvg(pct: number, accent = '#45c882'): string {
  const r = 16;
  const circ = 2 * Math.PI * r;
  const off = (circ * (1 - Math.max(0.03, Math.min(1, pct)))).toFixed(1);
  return `<svg width="42" height="42" viewBox="0 0 42 42" fill="none" aria-hidden="true">
    <circle cx="21" cy="21" r="${r}" stroke="rgba(214,229,210,0.16)" stroke-width="3.6"/>
    <circle cx="21" cy="21" r="${r}" stroke="${accent}" stroke-width="3.6" stroke-linecap="round" stroke-dasharray="${circ.toFixed(1)}" stroke-dashoffset="${off}" transform="rotate(-90 21 21)"/>
    <circle cx="21" cy="21" r="2.2" fill="#e3b34c"/>
  </svg>`;
}

/**
 * Mini Bar-Pulse Histogram Instrument (for Keeper Spot Volume)
 */
function buildBarsGaugeSvg(bars: number[]): string {
  const w = 74;
  const h = 34;
  const max = Math.max(...bars, 1);
  const bw = 6;
  const gap = 4;
  const rects = bars
    .map((v, i) => {
      const bh = Math.max(5, Math.round((v / max) * (h - 6)));
      const x = 4 + i * (bw + gap);
      const y = h - 3 - bh;
      const fill = i === bars.length - 1 ? '#e3b34c' : 'rgba(69, 200, 130, 0.78)';
      return `<rect x="${x}" y="${y}" width="${bw}" height="${bh}" rx="2" fill="${fill}"/>`;
    })
    .join('');
  return `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" fill="none" aria-hidden="true">${rects}</svg>`;
}

async function bootApp() {
  mountWalletPopover();
  initCopyButtons();

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  let currentView: AppView = parseInitialView();
  let currentConfig: PublicSiteConfig = { ...DEFAULT_CONFIG };
  let currentMetrics: GroveMetrics | null = null;
  let currentReceipts: ReceiptRecord[] = [];
  let simPaused = reducedMotion;
  let selectedCoinId: SimCoin['id'] = INITIAL_COINS[0].id;
  let coinQuery = '';
  let receiptQuery = '';
  let launchFeeSim = 5000;
  let miniTree: DotMatrixGroveTree | null = null;
  let activeSeals: Map<string, DotMatrixSeal> = new Map();

  function disposeActiveSeals() {
    activeSeals.forEach((s) => s.dispose());
    activeSeals.clear();
  }

  // Deterministic live simulation telemetry (quietly tagged until Pons contracts deploy)
  const sim = {
    creatorFeesEth: 14.82,
    pendingFeesEth: 1.46,
    keeperVolEth: 62.4,
    burnedTokens: 64200000,
    circulatingPct: 93.58,
    realTrades: 2735,
    nextActionSec: 184,
    tickCount: 0,
    feeSeries: [14.22, 14.34, 14.41, 14.52, 14.61, 14.70, 14.76, 14.82],
    volBars: [38, 44, 52, 46, 58, 54, 62.4],
    tradeSeries: [2690, 2698, 2705, 2712, 2719, 2724, 2730, 2735],
    feed: [
      { id: 'f0', kind: 'graft' as const, label: 'Fruit Graft', coin: 'GROVIA Genesis', detail: 'Acquired +3.25 SPY into public reserve · Receipt #0418', time: nowClock() },
      { id: 'f1', kind: 'support' as const, label: 'Root Support', coin: 'GROVIA Genesis', detail: '0.42 ETH spot drawdown support · Receipt #0416', time: nowClock() },
      { id: 'f2', kind: 'burn' as const, label: 'Deadwood Burn', coin: 'GROVIA Genesis', detail: '482,000 tokens burned to 0x000...dEaD · Receipt #0415', time: nowClock() },
      { id: 'f3', kind: 'fee' as const, label: 'Fee Inflow', coin: 'Cedar Reserve', detail: '+0.095 ETH creator fee streamed into escrow', time: nowClock() }
    ] as FeedEvent[]
  };

  const shell = document.getElementById('app-shell') as HTMLElement;
  const mount = document.getElementById('app-panel-mount') as HTMLElement;
  const viewTitleEl = document.getElementById('app-view-title') as HTMLElement;
  const collapseBtn = document.getElementById('app-collapse-btn') as HTMLButtonElement;
  const mobileMenuBtn = document.getElementById('app-mobile-menu-btn') as HTMLButtonElement;
  const mobileCloseBtn = document.getElementById('app-mobile-close-btn') as HTMLButtonElement;
  const drawerBackdrop = document.getElementById('app-drawer-backdrop') as HTMLElement;
  const pauseSimBtn = document.getElementById('app-pause-sim') as HTMLButtonElement;

  function parseInitialView(): AppView {
    const hash = window.location.hash.replace('#', '').toLowerCase();
    if (hash in VIEW_TITLES) return hash as AppView;
    const p = window.location.pathname.replace(/^\/app\/?/, '').toLowerCase();
    if (p in VIEW_TITLES) return p as AppView;
    return 'overview';
  }

  function simWhisperHtml(): string {
    return hasPublishedCA(currentConfig) ? '' : '<span class="sim-whisper" title="Simulated pre-launch figure">sim</span>';
  }

  function setMobileDrawer(open: boolean) {
    shell.dataset.mobileOpen = open ? 'true' : 'false';
    mobileMenuBtn?.setAttribute('aria-expanded', String(open));
    if (open) mobileCloseBtn?.focus();
    else if (window.innerWidth <= 780) mobileMenuBtn?.focus();
  }

  collapseBtn?.addEventListener('click', () => {
    const next = shell.dataset.collapsed !== 'true';
    shell.dataset.collapsed = next ? 'true' : 'false';
    collapseBtn.setAttribute('aria-expanded', String(!next));
    collapseBtn.setAttribute('aria-label', next ? 'Expand sidebar' : 'Collapse sidebar');
  });

  mobileMenuBtn?.addEventListener('click', () => setMobileDrawer(true));
  mobileCloseBtn?.addEventListener('click', () => setMobileDrawer(false));
  drawerBackdrop?.addEventListener('click', () => setMobileDrawer(false));
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && shell.dataset.mobileOpen === 'true') setMobileDrawer(false);
  });

  function syncPauseUi() {
    document.body.dataset.simPaused = simPaused ? 'true' : 'false';
    if (pauseSimBtn) {
      pauseSimBtn.setAttribute('aria-pressed', String(simPaused));
      pauseSimBtn.textContent = simPaused ? 'Resume' : 'Pause';
    }
    const feedBtn = document.getElementById('feed-pause-toggle');
    if (feedBtn) feedBtn.textContent = simPaused ? 'Resume Stream' : 'Pause Stream';
    const breathLabel = document.getElementById('keeper-breath-status');
    if (breathLabel) {
      breathLabel.textContent = simPaused
        ? 'Keeper Paused · 4 Groves'
        : hasPublishedCA(currentConfig)
          ? 'Keeper Live · 4 Groves'
          : 'Keeper Breathing · 4 Groves (sim)';
    }
    syncEngineSidebar();
  }

  pauseSimBtn?.addEventListener('click', () => {
    simPaused = !simPaused;
    syncPauseUi();
  });

  document.getElementById('app-top-launch-btn')?.addEventListener('click', () => {
    switchView('launch');
  });

  document.querySelectorAll<HTMLButtonElement>('.app-nav-item[data-view]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const v = btn.dataset.view as AppView;
      if (v && v in VIEW_TITLES) {
        switchView(v);
        setMobileDrawer(false);
      }
    });
  });

  // Sync sidebar bottom Wallet status with shared groveWallet controller
  const renderWalletSidebar = (st: WalletState) => {
    const dot = document.getElementById('sidebar-wallet-dot');
    const val = document.getElementById('sidebar-wallet-val');
    const sub = document.getElementById('sidebar-wallet-sub');
    if (!dot || !val || !sub) return;
    if (st.wrongNetwork && st.address) {
      dot.dataset.state = 'wrong';
      val.textContent = formatShortAddress(st.address);
      sub.textContent = `Wrong chain (${st.walletChainId}) -> Switch ${st.targetChain.chainId}`;
    } else if (st.address) {
      dot.dataset.state = 'live';
      val.textContent = formatShortAddress(st.address);
      sub.textContent = `${st.targetChain.name} (${st.targetChain.chainId})`;
    } else {
      dot.dataset.state = 'idle';
      val.textContent = 'Read-only mode';
      sub.textContent = `${st.targetChain.shortName} · No wallet needed`;
    }
  };
  groveWallet.subscribe(renderWalletSidebar);

  function syncEngineSidebar() {
    const dot = document.getElementById('sidebar-engine-dot');
    const val = document.getElementById('sidebar-engine-val');
    const sub = document.getElementById('sidebar-engine-sub');
    const stripClock = document.getElementById('app-strip-clock');
    const stripCopy = document.getElementById('app-strip-copy');
    const live = hasPublishedCA(currentConfig);
    const clk = nowClock();
    if (dot) dot.dataset.state = live ? 'live' : 'sim';
    if (val) val.textContent = live ? 'LIVE KEEPER FEED' : simPaused ? 'SIMULATION PAUSED' : 'SIMULATION ACTIVE';
    if (sub) sub.textContent = `Checked ${clk} · Chain ${currentConfig.chainId || 4663}`;
    if (stripClock) stripClock.textContent = `Tick ${clk} · Chain ${currentConfig.chainId || 4663}`;
    if (stripCopy) {
      stripCopy.innerHTML = live
        ? `Connected to published keeper contracts on Robinhood Chain (${currentConfig.chainId || 4663}). Every action hashes into the public receipt chain.`
        : `Deterministic pre-launch keeper feed until Pons Keeper Factory deploys on Robinhood Chain (${currentConfig.chainId || 4663}). Simulated figures carry a quiet <code class="sim-whisper">sim</code> tag.`;
    }
  }

  function fmtMinSec(sec: number): string {
    const s = Math.max(0, Math.floor(sec));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
  }

  function animatePanelStagger() {
    if (reducedMotion) return;
    const targets = mount.querySelectorAll<HTMLElement>(
      '.keeper-hero-strip, .app-stat-card, .app-card, .coin-row-card, .app-banner'
    );
    if (!targets.length) return;
    gsap.fromTo(
      targets,
      { y: 14, opacity: 0.25 },
      {
        y: 0,
        opacity: 1,
        duration: 0.42,
        stagger: 0.048,
        ease: 'power3.out',
        clearProps: 'transform,opacity'
      }
    );
  }

  function tweenNumericEl(el: HTMLElement | null, from: number, to: number, formatter: (v: number) => string) {
    if (!el) return;
    if (reducedMotion) {
      el.textContent = formatter(to);
      return;
    }
    const obj = { v: from };
    el.classList.add('ticked');
    gsap.to(obj, {
      v: to,
      duration: 0.45,
      ease: 'power2.out',
      onUpdate: () => {
        el.textContent = formatter(obj.v);
      },
      onComplete: () => {
        el.textContent = formatter(to);
        window.setTimeout(() => el.classList.remove('ticked'), 260);
      }
    });
  }

  function switchView(view: AppView) {
    if (miniTree) {
      miniTree.dispose();
      miniTree = null;
    }
    disposeActiveSeals();
    currentView = view;
    if (viewTitleEl) viewTitleEl.textContent = VIEW_TITLES[view];
    document.querySelectorAll<HTMLButtonElement>('.app-nav-item[data-view]').forEach((btn) => {
      if (btn.dataset.view === view) btn.setAttribute('aria-current', 'page');
      else btn.removeAttribute('aria-current');
    });
    window.history.replaceState(null, '', `/app#${view}`);
    renderCurrentView();
    animatePanelStagger();
  }

  function renderFeedItemMarkup(ev: FeedEvent, entering = false): string {
    return `
      <div class="feed-item${entering ? ' feed-entering' : ''}">
        <span class="feed-tag" data-kind="${ev.kind}">${ev.label}</span>
        <div class="feed-desc">
          <strong>${ev.coin}</strong>
          <small>${ev.detail}</small>
        </div>
        <span class="feed-time">${ev.time}</span>
      </div>
    `;
  }

  function renderOverview() {
    const simTag = simWhisperHtml();
    const ringCircumference = 2 * Math.PI * 52;
    const ringProgress = Math.max(0.05, Math.min(1, 1 - sim.nextActionSec / 240));
    const dashOffset = (ringCircumference * (1 - ringProgress)).toFixed(2);
    const tickerLabel = currentConfig.ticker?.trim() || 'Revealed at launch';
    const reserveUsd = Math.round(currentMetrics?.reserveUsd || 42850);
    const escrowFillPct = Math.min(1, sim.pendingFeesEth / 2.5);
    const burnSharePct = Math.min(1, (100 - sim.circulatingPct) / 10);

    mount.innerHTML = `
      <div class="app-panel-stack">
        <!-- Living Keeper Hero Strip (Animated Dot-Matrix Grove Tree + Morning Clearing Dawn Accent) -->
        <section class="keeper-hero-strip" aria-label="Living keeper grove status">
          <div class="keeper-tree-stage">
            <canvas id="overview-mini-tree" aria-label="Animated dot-matrix GROVIA grove tree with sequential golden stock fruits and interactive cursor glow"></canvas>
            <div class="keeper-stage-overlay">
              <div class="keeper-breath-pill">
                <span class="sidebar-dot breathing-dot" data-state="${hasPublishedCA(currentConfig) ? 'live' : 'sim'}"></span>
                <span id="keeper-breath-status">${simPaused ? 'Keeper Paused · 4 Groves' : hasPublishedCA(currentConfig) ? 'Keeper Live · 4 Groves' : 'Keeper Breathing · 4 Groves (sim)'}</span>
              </div>
              <span class="keeper-stage-coords">DOT-MATRIX · HOVER</span>
            </div>
          </div>

          <div class="keeper-dawn-panel">
            <div class="dawn-kicker">
              <span>:: Morning Clearing · Keeper Desk ::</span>
              <span>CHAIN ${currentConfig.chainId || 4663}</span>
            </div>
            <div>
              <h2>Every coin tends its own reserve</h2>
              <p>Creator fees stream directly into immutable escrow, funding verified NVDA and SPY stock fruit, spot dip bids, and irreversible burns with zero wash beats.</p>
            </div>
            <div class="dawn-metrics-row">
              <div class="dawn-metric">
                <span>Stock Reserve</span>
                <strong>$${reserveUsd.toLocaleString('en-US')} ${simTag}</strong>
              </div>
              <div class="dawn-metric">
                <span>Daily Cap Ceiling</span>
                <strong>35.0% / 24h</strong>
              </div>
              <div class="dawn-metric">
                <span>Leading Call</span>
                <strong>${currentMetrics?.leadingPick || 'Fruit Graft'}</strong>
              </div>
            </div>
            <div class="dawn-actions">
              <button type="button" class="dawn-btn-primary" data-jump-view="coins">Inspect Grove Keepers</button>
              <button type="button" class="dawn-btn-ghost" data-jump-view="receipts">Verify SHA-256</button>
              <a class="dawn-btn-ghost" href="/#predict">Cast Forecast</a>
            </div>
          </div>
        </section>

        <!-- 6 Instrument Telemetry Cards (Sparklines, Arc/Ring Gauges, Brass Accents, Quiet sim tags) -->
        <section class="app-stats-grid" aria-label="Keeper instrument telemetry">
          <article class="app-stat-card">
            <div class="app-stat-head">
              <span>Creator Fees Routed</span>
              <span class="instrument-code">01 · FEE IN</span>
            </div>
            <div class="instrument-body">
              <div class="instrument-val-group">
                <div class="app-stat-val"><span id="stat-creator-fees">${sim.creatorFeesEth.toFixed(3)} ETH</span> ${simTag}</div>
              </div>
              <div class="instrument-viz" id="viz-creator-fees">
                ${buildSparklineSvg(sim.feeSeries, { stroke: '#45c882', area: 'rgba(69,200,130,0.16)' })}
              </div>
            </div>
            <div class="app-stat-sub">
              <span>100% swap fees into coin keeper escrow</span>
              <span class="instrument-code">ON-CHAIN</span>
            </div>
          </article>

          <article class="app-stat-card">
            <div class="app-stat-head">
              <span>Pending Fee Escrow</span>
              <span class="instrument-code">02 · WELL</span>
            </div>
            <div class="instrument-body">
              <div class="instrument-val-group">
                <div class="app-stat-val"><span id="stat-pending-fees">${sim.pendingFeesEth.toFixed(3)} ETH</span> ${simTag}</div>
              </div>
              <div class="instrument-viz" id="viz-pending-fees">
                ${buildArcGaugeSvg(escrowFillPct, '#e3b34c', `${Math.round(escrowFillPct * 100)}%`)}
              </div>
            </div>
            <div class="app-stat-sub">
              <span>Queued for next hard-capped keeper move</span>
              <span class="instrument-code">CAP 35%</span>
            </div>
          </article>

          <article class="app-stat-card">
            <div class="app-stat-head">
              <span>Keeper Spot Volume</span>
              <span class="instrument-code">03 · SPOT</span>
            </div>
            <div class="instrument-body">
              <div class="instrument-val-group">
                <div class="app-stat-val"><span id="stat-keeper-vol">${sim.keeperVolEth.toFixed(2)} ETH</span> ${simTag}</div>
              </div>
              <div class="instrument-viz" id="viz-keeper-vol">
                ${buildBarsGaugeSvg(sim.volBars)}
              </div>
            </div>
            <div class="app-stat-sub">
              <span>Real market executions · Zero wash beats</span>
              <span class="instrument-code">VERIFIED</span>
            </div>
          </article>

          <article class="app-stat-card">
            <div class="app-stat-head">
              <span>Deadwood Burned</span>
              <span class="instrument-code">04 · SINK</span>
            </div>
            <div class="instrument-body">
              <div class="instrument-val-group">
                <div class="app-stat-val"><span id="stat-burned">${(sim.burnedTokens / 1e6).toFixed(2)}M</span> ${simTag}</div>
              </div>
              <div class="instrument-viz">
                ${buildArcGaugeSvg(burnSharePct, '#d96b43', '6.4%')}
              </div>
            </div>
            <div class="app-stat-sub">
              <span>Sent irreversibly to 0x000...dEaD</span>
              <span class="instrument-code">FINAL</span>
            </div>
          </article>

          <article class="app-stat-card">
            <div class="app-stat-head">
              <span>Circulating Supply</span>
              <span class="instrument-code">05 · FLOAT</span>
            </div>
            <div class="instrument-body">
              <div class="instrument-val-group">
                <div class="app-stat-val"><span id="stat-supply">${sim.circulatingPct.toFixed(2)}%</span> ${simTag}</div>
              </div>
              <div class="instrument-viz">
                ${buildRingGaugeSvg(sim.circulatingPct / 100, '#45c882')}
              </div>
            </div>
            <div class="app-stat-sub">
              <span>Official ticker: ${tickerLabel}</span>
            </div>
          </article>

          <article class="app-stat-card">
            <div class="app-stat-head">
              <span>Real Trades Sealed</span>
              <span class="instrument-code">06 · HASH</span>
            </div>
            <div class="instrument-body">
              <div class="instrument-val-group">
                <div class="app-stat-val"><span id="stat-trades">${sim.realTrades.toLocaleString('en-US')}</span> ${simTag}</div>
              </div>
              <div class="instrument-viz" id="viz-trades">
                ${buildSparklineSvg(sim.tradeSeries, { stroke: '#e3b34c', area: 'rgba(227,179,76,0.14)' })}
              </div>
            </div>
            <div class="app-stat-sub">
              <span>Chained SHA-256 public audit log</span>
              <span class="instrument-code">SHA-256</span>
            </div>
          </article>
        </section>

        <!-- Countdown Ring + Smooth Streaming Keeper Feed -->
        <section class="app-two-col">
          <article class="app-card">
            <div class="app-card-head">
              <div>
                <h2>Next Keeper Action Ring</h2>
                <p>Countdown to next instant escrow deployment cycle.</p>
              </div>
              <div class="epoch-seal-chip">
                <canvas class="dot-seal-canvas" id="app-overview-epoch-seal" width="44" height="44" aria-label="Dot-matrix Quantum Epoch cadence seal"></canvas>
                <span class="mono instrument-code">INSTANT CYCLE</span>
              </div>
            </div>
            <div class="countdown-ring-stage">
              <div class="countdown-svg-wrap">
                <svg viewBox="0 0 120 120" aria-hidden="true">
                  <circle cx="60" cy="60" r="52" fill="none" stroke="rgba(214,229,210,0.14)" stroke-width="5.5" />
                  <circle
                    id="app-next-ring"
                    cx="60"
                    cy="60"
                    r="52"
                    fill="none"
                    stroke="url(#groveRingGrad)"
                    stroke-width="6"
                    stroke-linecap="round"
                    stroke-dasharray="${ringCircumference.toFixed(2)}"
                    stroke-dashoffset="${dashOffset}"
                    transform="rotate(-90 60 60)"
                  />
                  <defs>
                    <linearGradient id="groveRingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stop-color="#45c882" />
                      <stop offset="100%" stop-color="#e3b34c" />
                    </linearGradient>
                  </defs>
                </svg>
                <div class="countdown-center">
                  <strong id="app-next-timer">${fmtMinSec(sim.nextActionSec)}</strong>
                  <span>Next Move</span>
                </div>
              </div>
              <div class="countdown-meta-list">
                <div class="kv-row"><span>Leading Crowd Call</span><strong>${currentMetrics?.leadingPick || 'Fruit Graft'} (${currentMetrics?.leadingPct || 41}%) ${simTag}</strong></div>
                <div class="kv-row"><span>Stock Reserve Vault</span><strong>$${reserveUsd.toLocaleString('en-US')} ${simTag}</strong></div>
                <div class="kv-row"><span>Daily Spend Cap</span><strong>35% max / 24h</strong></div>
                <div class="kv-row"><span>ANU Quantum Epoch</span><strong>Planned · 1 / 24h sim</strong></div>
              </div>
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:auto">
              <button type="button" class="app-row-btn" data-jump-view="coins">Inspect Coins</button>
              <button type="button" class="app-row-btn" data-jump-view="receipts">Verify Receipts</button>
              <a class="app-row-btn" href="/#predict" style="text-decoration:none;display:inline-flex;align-items:center">Cast Forecast</a>
            </div>
          </article>

          <article class="app-card">
            <div class="app-card-head">
              <div>
                <h2>Streaming Keeper Action Feed</h2>
                <p>Live execution stream across active grove keepers ${simTag}</p>
              </div>
              <button type="button" class="app-row-btn" id="feed-pause-toggle">${simPaused ? 'Resume Stream' : 'Pause Stream'}</button>
            </div>
            <div class="feed-list" id="app-feed-list" aria-live="polite">
              ${sim.feed.slice(0, 7).map((ev) => renderFeedItemMarkup(ev, false)).join('')}
            </div>
          </article>
        </section>

        <!-- Compact Grove Preview Strip -->
        <article class="app-card">
          <div class="app-card-head">
            <div>
              <h2>Active Grove Keepers</h2>
              <p>Each Pons coin binds an immutable keeper contract with live queryable escrow.</p>
            </div>
            <button type="button" class="app-row-btn" data-jump-view="coins">Open full ledger</button>
          </div>
          <div class="coins-ledger-list">
            ${INITIAL_COINS.map((c) => renderCoinRowMarkup(c, c.id === selectedCoinId, false)).join('')}
          </div>
        </article>
      </div>
    `;

    // Mount animated Dot-Matrix Grove Tree Canvas + Overview Epoch Seal
    const treeCanvas = document.getElementById('overview-mini-tree') as HTMLCanvasElement | null;
    if (treeCanvas) {
      miniTree = new DotMatrixGroveTree(treeCanvas, () => simPaused, reducedMotion);
    }
    const ovEpochSeal = document.getElementById('app-overview-epoch-seal') as HTMLCanvasElement | null;
    if (ovEpochSeal) {
      activeSeals.set(
        'ov-epoch',
        new DotMatrixSeal(ovEpochSeal, {
          seedHash: 'ANU-EPOCH-24H-PLANNED-4663',
          variant: 'epoch',
          reducedMotion
        })
      );
    }

    mount.querySelectorAll<HTMLButtonElement>('[data-jump-view]').forEach((b) => {
      b.addEventListener('click', () => switchView(b.dataset.jumpView as AppView));
    });
    mount.querySelectorAll<HTMLButtonElement>('[data-select-coin]').forEach((b) => {
      b.addEventListener('click', () => {
        selectedCoinId = (b.dataset.selectCoin as SimCoin['id']) || INITIAL_COINS[0].id;
        switchView('coins');
      });
    });
    document.getElementById('feed-pause-toggle')?.addEventListener('click', () => {
      simPaused = !simPaused;
      syncPauseUi();
    });
  }

  function renderCoinRowMarkup(c: SimCoin, selected: boolean, showInspectActive: boolean): string {
    const simTag = simWhisperHtml();
    const capPctOf35 = Math.min(100, Math.round((c.dailyCapUsedPct / 35) * 100));
    const tickerTxt = c.id === 'genesis' ? (currentConfig.ticker?.trim() || 'Ticker at launch') : c.symbol;

    return `
      <div class="coin-row-card" data-selected="${selected ? 'true' : 'false'}">
        <div class="coin-identity">
          <div class="keeper-avatar" aria-hidden="true">
            ${coinAvatarSvg(c.id)}
            <span class="keeper-avatar-dot"></span>
          </div>
          <div class="coin-title-block">
            <div class="coin-title-row">
              <strong>${c.name}</strong>
              <span class="coin-ticker-pill">${tickerTxt}</span>
            </div>
            <div class="coin-last-move">${c.groveRole} · Last: ${c.lastMove}</div>
          </div>
        </div>

        <div class="coin-metric-cell">
          <span class="coin-metric-label-mob">Fee Escrow</span>
          <span class="coin-metric-val">${c.escrowEth.toFixed(2)} ETH ${simTag}</span>
          <span class="coin-metric-sub">${c.trades24h.toLocaleString('en-US')} trades</span>
        </div>

        <div class="coin-metric-cell">
          <span class="coin-metric-label-mob">Stock Reserve</span>
          <span class="coin-metric-val">$${c.reserveUsd.toLocaleString('en-US')}</span>
          <span class="coin-metric-sub">${c.burnedPct.toFixed(2)}% burned</span>
        </div>

        <div class="coin-metric-cell">
          <span class="coin-metric-label-mob">24h Cap Used</span>
          <span class="coin-metric-val">${c.dailyCapUsedPct.toFixed(1)}% / 35%</span>
          <div class="cap-meter-track" aria-hidden="true"><div class="cap-meter-fill" style="width:${capPctOf35}%"></div></div>
        </div>

        <div class="coin-spark-cell">
          <span class="coin-metric-label-mob">24h Reserve Trend</span>
          ${buildSparklineSvg(c.spark, { width: 96, height: 30, stroke: '#45c882', area: 'rgba(69,200,130,0.14)' })}
          <span class="coin-metric-sub" style="color:#7ee0a4">${c.deltaLabel}</span>
        </div>

        <div class="coin-action-cell">
          <button type="button" class="app-row-btn" data-select-coin="${c.id}">
            ${showInspectActive && selected ? 'Inspecting' : 'Inspect Keeper'}
          </button>
        </div>
      </div>
    `;
  }

  function renderCoins() {
    const simTag = simWhisperHtml();
    const q = coinQuery.trim().toLowerCase();
    const rows = INITIAL_COINS.filter(
      (c) =>
        !q ||
        c.name.toLowerCase().includes(q) ||
        c.symbol.toLowerCase().includes(q) ||
        c.groveRole.toLowerCase().includes(q) ||
        c.lastMove.toLowerCase().includes(q)
    );
    const active = INITIAL_COINS.find((c) => c.id === selectedCoinId) || INITIAL_COINS[0];
    const capRatio = active.dailyCapUsedPct / 35;

    mount.innerHTML = `
      <div class="app-panel-stack">
        <section class="app-card">
          <div class="app-card-head">
            <div>
              <h2>Coin Keepers on Robinhood Chain</h2>
              <p>Each grove coin carries a living keeper avatar, 24h reserve trajectory, and real-time 35% cap gauge.</p>
            </div>
            <span class="mono instrument-code">${rows.length} GROVES INDEXED</span>
          </div>

          <div class="app-filter-bar">
            <label for="coins-search" class="sr-only">Filter coins</label>
            <input id="coins-search" class="app-search-input" type="search" placeholder="Filter grove, ticker, role, or keeper move..." value="${coinQuery.replace(/"/g, '&quot;')}" />
            <button type="button" class="app-launch-cta" id="coins-go-launch">Plant a Coin</button>
          </div>

          <div class="coins-ledger-head" aria-hidden="true">
            <span>Coin &amp; Living Keeper</span>
            <span>Fee Escrow</span>
            <span>Stock Reserve</span>
            <span>24h Cap Used</span>
            <span>24h Trajectory</span>
            <span>Action</span>
          </div>

          <div class="coins-ledger-list">
            ${
              rows.length
                ? rows.map((c) => renderCoinRowMarkup(c, c.id === active.id, true)).join('')
                : `<div class="app-banner"><span>No groves matched "${coinQuery}". Clear the search filter to view all active keepers.</span></div>`
            }
          </div>
        </section>

        <article class="app-card" aria-label="Selected coin keeper specification">
          <div class="app-card-head">
            <div style="display:flex;align-items:center;gap:12px">
              <div class="keeper-avatar" aria-hidden="true">${coinAvatarSvg(active.id)}</div>
              <div>
                <h2>Keeper Inspector · ${active.name}</h2>
                <p>${active.groveRole} · Immutable contract storage caps and verified stock reserve split.</p>
              </div>
            </div>
            <span class="mono instrument-code">ERC-1967 BEACON CHECK</span>
          </div>

          <div class="app-stats-grid">
            <div class="app-stat-card">
              <div class="app-stat-head"><span>NVDA Stock Fruit</span><span class="instrument-code">EQUITY</span></div>
              <div class="instrument-body">
                <div class="app-stat-val">${active.nvdaShares.toFixed(1)} NVDA ${simTag}</div>
                <div class="instrument-viz">${buildSparklineSvg(active.spark, { width: 76, height: 28, stroke: '#e3b34c', area: 'rgba(227,179,76,0.14)' })}</div>
              </div>
              <div class="app-stat-sub"><span>Beacon-verified public reserve</span></div>
            </div>

            <div class="app-stat-card">
              <div class="app-stat-head"><span>SPY Stock Fruit</span><span class="instrument-code">EQUITY</span></div>
              <div class="instrument-body">
                <div class="app-stat-val">${active.spyShares.toFixed(1)} SPY ${simTag}</div>
                <div class="instrument-viz">${buildRingGaugeSvg(0.74, '#45c882')}</div>
              </div>
              <div class="app-stat-sub"><span>Unverified clones revert on-chain</span></div>
            </div>

            <div class="app-stat-card">
              <div class="app-stat-head"><span>Daily Cap Utilization</span><span class="instrument-code">HARD CAP</span></div>
              <div class="instrument-body">
                <div class="app-stat-val">${active.dailyCapUsedPct.toFixed(1)}% ${simTag}</div>
                <div class="instrument-viz">${buildArcGaugeSvg(capRatio, '#e3b34c', `${Math.round(capRatio * 100)}%`)}</div>
              </div>
              <div class="app-stat-sub"><span>Hard ceiling: 35.0% / 24h · 0 admin drain</span></div>
            </div>
          </div>
        </article>
      </div>
    `;

    document.getElementById('coins-search')?.addEventListener('input', (e) => {
      coinQuery = (e.target as HTMLInputElement).value;
      renderCoins();
      const inp = document.getElementById('coins-search') as HTMLInputElement | null;
      inp?.focus();
      inp?.setSelectionRange(coinQuery.length, coinQuery.length);
    });
    document.getElementById('coins-go-launch')?.addEventListener('click', () => switchView('launch'));
    mount.querySelectorAll<HTMLButtonElement>('[data-select-coin]').forEach((btn) => {
      btn.addEventListener('click', () => {
        selectedCoinId = (btn.dataset.selectCoin as SimCoin['id']) || INITIAL_COINS[0].id;
        renderCoins();
      });
    });
  }

  function renderLaunch() {
    const live = hasPublishedCA(currentConfig);
    const simTag = simWhisperHtml();
    const capBudget = Math.round(launchFeeSim * 0.35);
    const graftOut = Math.round(capBudget * 0.45);
    const supportOut = Math.round(capBudget * 0.25);
    const burnOut = Math.round(capBudget * 0.20);
    const dropOut = capBudget - graftOut - supportOut - burnOut;
    const rangePct = (((launchFeeSim - 500) / (50000 - 500)) * 100).toFixed(2);

    mount.innerHTML = `
      <div class="app-panel-stack">
        <div class="app-banner">
          <div>
            <strong>${live ? 'Pons Keeper Factory Ready' : 'Pre-Launch Planting Shell · Contracts Planned'}</strong> · ${
              live
                ? 'Connect a Robinhood Chain (4663) wallet to bind a hard-capped keeper to your new coin.'
                : 'Planting inputs unlock automatically once Pons Keeper Factory deploys and publishes on /contracts.'
            }
          </div>
          <span class="status-tag" data-state="${live ? 'live' : 'planned'}"><span class="status-dot" aria-hidden="true"></span>${live ? 'LIVE' : 'PLANNED'}</span>
        </div>

        <div class="launch-grid">
          <form class="app-card" id="app-launch-form">
            <div class="app-card-head">
              <div>
                <h2>Plant a Living Keeper Coin</h2>
                <p>Binds a dedicated hard-capped keeper contract on Pons as your coin creator-fee recipient.</p>
              </div>
              <span class="status-tag" data-state="${live ? 'live' : 'planned'}">${live ? 'READY' : 'PLANNED'}</span>
            </div>

            <div class="launch-form-fields">
              <div class="field-group">
                <label for="lf-name">Grove Coin Name</label>
                <input id="lf-name" type="text" placeholder="Your grove coin name" ${live ? '' : 'disabled'} />
              </div>
              <div class="field-group">
                <label for="lf-ticker">Grove Ticker Symbol</label>
                <input id="lf-ticker" type="text" placeholder="e.g. CEDAR" ${live ? '' : 'disabled'} />
              </div>
              <div class="field-group full">
                <label for="lf-logo">Botanical Crest Artwork (PNG / SVG, 512x512)</label>
                <div class="logo-dropzone">
                  <svg width="24" height="24" viewBox="0 0 28 28" fill="none" aria-hidden="true">
                    <circle cx="14" cy="14" r="11" stroke="#e3b34c" stroke-width="1.4" stroke-dasharray="3 2.5"/>
                    <path d="M14 7v14M9 12l5-5 5 5" stroke="#6ee7a0" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
                  </svg>
                  <span>Artwork upload unlocks when Pons Keeper Factory goes live on Robinhood Chain 4663.</span>
                </div>
              </div>
              <div class="field-group">
                <label for="lf-x">Official X Channel</label>
                <input id="lf-x" type="url" placeholder="https://x.com/..." ${live ? '' : 'disabled'} />
              </div>
              <div class="field-group">
                <label for="lf-gh">GitHub Repository</label>
                <input id="lf-gh" type="url" placeholder="https://github.com/..." ${live ? '' : 'disabled'} />
              </div>
              <div class="field-group full">
                <label for="lf-preset">Immutable Keeper Hard-Cap Charter</label>
                <select id="lf-preset" ${live ? '' : 'disabled'}>
                  <option value="standard">Standard Grove Charter (35% daily cap · 25% max graft · 1.5% max slippage)</option>
                  <option value="conservative">Conservative Canopy Charter (20% daily cap · 15% max graft · 1.0% max slippage)</option>
                </select>
              </div>
            </div>

            <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;padding-top:10px;border-top:1px solid var(--grove-line)">
              <span class="mono" style="font-size:11px;color:var(--grove-quiet)">Charter limit: Zero admin drain · Zero synthetic wash beats</span>
              <button type="submit" class="launch-submit-btn" ${live ? '' : 'disabled'}>
                ${live ? 'Plant Coin + Bind Keeper' : 'Planting Opens at Mainnet Deploy'}
              </button>
            </div>
          </form>

          <aside class="app-card">
            <div class="app-card-head">
              <div>
                <h2>Keeper Fee Escrow Simulator</h2>
                <p>Slide projected daily swap fees to preview allocation inside the immutable 35% hard cap.</p>
              </div>
              <span class="mono instrument-code">CAP MATH</span>
            </div>

            <div class="launch-dawn-ceiling">
              <div>
                <span>Daily Deployable Ceiling (35%)</span>
                <div style="font-size:11px;color:var(--charter-quiet);margin-top:2px">Remainder stays locked in on-chain escrow</div>
              </div>
              <strong id="lf-cap">$${capBudget.toLocaleString('en-US')}</strong>
            </div>

            <div class="field-group">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:8px">
                <label for="launch-fee-range">Projected Daily Creator Fees ${simTag}</label>
                <strong class="mono" id="launch-fee-readout" style="color:var(--grove-fruit);font-size:16px">$${launchFeeSim.toLocaleString('en-US')}</strong>
              </div>
              <input
                id="launch-fee-range"
                class="grove-range"
                type="range"
                min="500"
                max="50000"
                step="500"
                value="${launchFeeSim}"
                style="--range-pct:${rangePct}%"
              />
              <div class="slider-scale-ticks">
                <span>$500</span>
                <span>$15,000</span>
                <span>$30,000</span>
                <span>$50,000</span>
              </div>
            </div>

            <div class="cap-split-bar" aria-label="Proportional allocation inside 35 percent cap">
              <span class="cap-seg-graft" title="Fruit Graft 45%"></span>
              <span class="cap-seg-support" title="Root Support 25%"></span>
              <span class="cap-seg-burn" title="Deadwood Burn 20%"></span>
              <span class="cap-seg-drop" title="Harvest Drop 10%"></span>
            </div>

            <div class="kv-row"><span>NVDA / SPY Stock Fruit Graft (45%)</span><strong id="lf-graft">$${graftOut.toLocaleString('en-US')}</strong></div>
            <div class="kv-row"><span>Root Support Dip Reserve (25%)</span><strong id="lf-support">$${supportOut.toLocaleString('en-US')}</strong></div>
            <div class="kv-row"><span>Deadwood Burn Allocation (20%)</span><strong id="lf-burn">$${burnOut.toLocaleString('en-US')}</strong></div>
            <div class="kv-row"><span>Holder Harvest Drop Pool (10%)</span><strong id="lf-drop">$${dropOut.toLocaleString('en-US')}</strong></div>
            <p class="mono" style="margin:6px 0 0;font-size:11px;color:var(--grove-quiet)">
              Unspent fee escrow carries forward on-chain. Verify all factory contracts on <a href="/contracts" style="color:var(--grove-fruit)">/contracts</a>.
            </p>
          </aside>
        </div>
      </div>
    `;

    document.getElementById('launch-fee-range')?.addEventListener('input', (e) => {
      const inp = e.target as HTMLInputElement;
      launchFeeSim = Number(inp.value || 5000);
      const pct = (((launchFeeSim - 500) / (50000 - 500)) * 100).toFixed(2);
      inp.style.setProperty('--range-pct', `${pct}%`);
      const cap = Math.round(launchFeeSim * 0.35);
      const g = Math.round(cap * 0.45);
      const s = Math.round(cap * 0.25);
      const b = Math.round(cap * 0.20);
      const d = cap - g - s - b;
      const setTxt = (id: string, val: string) => {
        const el = document.getElementById(id);
        if (el) el.textContent = val;
      };
      setTxt('launch-fee-readout', `$${launchFeeSim.toLocaleString('en-US')}`);
      setTxt('lf-cap', `$${cap.toLocaleString('en-US')}`);
      setTxt('lf-graft', `$${g.toLocaleString('en-US')}`);
      setTxt('lf-support', `$${s.toLocaleString('en-US')}`);
      setTxt('lf-burn', `$${b.toLocaleString('en-US')}`);
      setTxt('lf-drop', `$${d.toLocaleString('en-US')}`);
    });
  }

  function renderBurn() {
    const simTag = simWhisperHtml();
    const deadSink = '0x000000000000000000000000000000000000dEaD';
    const burnReceipts = currentReceipts.filter((r) => r.action === 'Deadwood Burn');

    mount.innerHTML = `
      <div class="app-panel-stack">
        <div class="app-stats-grid">
          <article class="app-stat-card">
            <div class="app-stat-head"><span>Total Supply Burned</span><span class="instrument-code">SINK</span></div>
            <div class="instrument-body">
              <div class="app-stat-val">${(sim.burnedTokens / 1e6).toFixed(2)}M ${simTag}</div>
              <div class="instrument-viz">${buildArcGaugeSvg(0.64, '#d96b43', '6.4%')}</div>
            </div>
            <div class="app-stat-sub"><span>Permanently removed from circulation</span></div>
          </article>
          <article class="app-stat-card">
            <div class="app-stat-head"><span>Immutable Burn Sink</span><span class="instrument-code">VERIFIED</span></div>
            <div class="app-stat-val" style="font-size:18px">0x0000...dEaD</div>
            <div class="app-stat-sub"><button type="button" class="app-row-btn" data-copy-ca data-ca-value="${deadSink}">Copy burn address</button></div>
          </article>
          <article class="app-stat-card">
            <div class="app-stat-head"><span>Daily Burn Cap</span><span class="instrument-code">HARD-CAPPED</span></div>
            <div class="instrument-body">
              <div class="app-stat-val">10% max</div>
              <div class="instrument-viz">${buildRingGaugeSvg(0.28, '#e3b34c')}</div>
            </div>
            <div class="app-stat-sub"><span>Bounded inside the 35% daily escrow ceiling</span></div>
          </article>
        </div>

        <article class="app-card">
          <div class="app-card-head">
            <div>
              <h2>Sealed Deadwood Burn Proofs</h2>
              <p>Every burn transfer is hashed into the public receipt chain and re-verifiable locally in your browser.</p>
            </div>
            <span class="mono instrument-code">WEB CRYPTO SHA-256</span>
          </div>

          <div class="app-table-wrap">
            <table class="app-table">
              <thead>
                <tr>
                  <th>Receipt</th>
                  <th>Grove</th>
                  <th>Burn Amount</th>
                  <th>SHA-256 Digest</th>
                  <th>Verify</th>
                </tr>
              </thead>
              <tbody>
                ${burnReceipts
                  .map(
                    (r) => `
                  <tr>
                    <td class="mono">#${String(r.id).padStart(4, '0')}</td>
                    <td><strong>${r.tree}</strong></td>
                    <td class="mono" style="color:var(--grove-ember)">${r.amount} ${simTag}</td>
                    <td class="mono">${formatShortHash(r.hash, 10, 6)}</td>
                    <td>
                      <button type="button" class="app-row-btn" data-app-verify="${r.id}">Verify SHA-256</button>
                      <span class="mono" id="app-verify-out-${r.id}" style="font-size:11px;color:#7ee0a4;margin-left:8px"></span>
                    </td>
                  </tr>
                `
                  )
                  .join('')}
              </tbody>
            </table>
          </div>
        </article>
      </div>
    `;
    wireAppVerifyButtons();
  }

  function renderStats() {
    const simTag = simWhisperHtml();
    mount.innerHTML = `
      <div class="app-panel-stack">
        <div class="charts-grid">
          <article class="app-card">
            <div class="app-card-head">
              <div>
                <h2>How much of the 35% daily cap was used (last 24h)?</h2>
                <p>Hourly keeper escrow deployment vs. immutable 35% hard ceiling ${simTag}</p>
              </div>
              <span class="mono instrument-code">CAP TELEMETRY</span>
            </div>
            <div class="chart-canvas-wrap"><canvas id="chart-cap"></canvas></div>
          </article>

          <article class="app-card">
            <div class="app-card-head">
              <div>
                <h2>How is the NVDA &amp; SPY stock reserve accumulating?</h2>
                <p>Beacon-verified equity reserve growth across recent daily epochs ${simTag}</p>
              </div>
              <span class="mono instrument-code">RESERVE CURVE</span>
            </div>
            <div class="chart-canvas-wrap"><canvas id="chart-reserve"></canvas></div>
          </article>

          <article class="app-card chart-card-wide">
            <div class="app-card-head">
              <div>
                <h2>Which keeper moves received fee escrow across the last 18 epochs?</h2>
                <p>Proportional split across Fruit Graft, Root Support, Deadwood Burn, Canopy Trim, and Harvest Drop ${simTag}</p>
              </div>
              <span class="mono instrument-code">MOVE SPLIT</span>
            </div>
            <div class="chart-canvas-wrap"><canvas id="chart-mix"></canvas></div>
          </article>
        </div>
      </div>
    `;

    drawStatsCharts();
  }

  function drawStatsCharts() {
    const isLight = document.documentElement.dataset.theme === 'light';
    const gridCol = isLight ? 'rgba(18,27,20,0.12)' : 'rgba(214,229,210,0.1)';
    const textCol = isLight ? '#364539' : '#96a698';
    const amber = isLight ? '#946511' : '#e3b34c';
    const emerald = isLight ? '#1f633b' : '#45c882';
    const ember = isLight ? '#b5451e' : '#d96b43';

    const prep = (id: string) => {
      const c = document.getElementById(id) as HTMLCanvasElement | null;
      if (!c) return null;
      const rect = c.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(280, Math.round(rect.width || 500));
      const h = Math.max(180, Math.round(rect.height || 230));
      c.width = w * dpr;
      c.height = h * dpr;
      const ctx = c.getContext('2d');
      if (!ctx) return null;
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, w, h);
      return { ctx, w, h };
    };

    const ch1 = prep('chart-cap');
    if (ch1) {
      const { ctx, w, h } = ch1;
      const pad = { l: 40, r: 16, t: 22, b: 30 };
      const data = [14, 18, 22, 19, 26, 21, 16, 24, 28, 19, 23, 21.4];
      const maxVal = 40;
      const plotW = w - pad.l - pad.r;
      const plotH = h - pad.t - pad.b;

      ctx.strokeStyle = gridCol;
      ctx.lineWidth = 1;
      for (let v = 0; v <= 40; v += 10) {
        const y = pad.t + plotH * (1 - v / maxVal);
        ctx.beginPath();
        ctx.moveTo(pad.l, y);
        ctx.lineTo(w - pad.r, y);
        ctx.stroke();
        ctx.fillStyle = textCol;
        ctx.font = '10px "Spline Sans Mono", monospace';
        ctx.fillText(`${v}%`, 8, y + 3);
      }

      const capY = pad.t + plotH * (1 - 35 / maxVal);
      ctx.save();
      ctx.setLineDash([5, 4]);
      ctx.strokeStyle = ember;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(pad.l, capY);
      ctx.lineTo(w - pad.r, capY);
      ctx.stroke();
      ctx.restore();
      ctx.fillStyle = ember;
      ctx.font = '10px "Spline Sans Mono", monospace';
      ctx.fillText('35% HARD CAP', w - 98, capY - 5);

      const gap = plotW / data.length;
      const barW = Math.max(8, gap * 0.56);
      data.forEach((v, i) => {
        const bh = (v / maxVal) * plotH;
        const x = pad.l + i * gap + (gap - barW) / 2;
        const y = pad.t + plotH - bh;
        ctx.fillStyle = i === data.length - 1 ? amber : emerald;
        ctx.fillRect(x, y, barW, bh);
      });
    }

    const ch2 = prep('chart-reserve');
    if (ch2) {
      const { ctx, w, h } = ch2;
      const pad = { l: 48, r: 18, t: 22, b: 30 };
      const nvda = [12, 15, 17, 20, 22, 24, 27, 29, 31.5];
      const spy = [5, 6.2, 7.1, 8.4, 9.2, 10.1, 10.8, 11.1, 11.35];
      const plotW = w - pad.l - pad.r;
      const plotH = h - pad.t - pad.b;
      const maxY = 48;

      ctx.strokeStyle = gridCol;
      for (let v = 0; v <= 45; v += 15) {
        const y = pad.t + plotH * (1 - v / maxY);
        ctx.beginPath();
        ctx.moveTo(pad.l, y);
        ctx.lineTo(w - pad.r, y);
        ctx.stroke();
        ctx.fillStyle = textCol;
        ctx.font = '10px "Spline Sans Mono", monospace';
        ctx.fillText(`$${v}k`, 8, y + 3);
      }

      const drawLine = (vals: number[], stroke: string, fill: string) => {
        ctx.beginPath();
        vals.forEach((v, i) => {
          const x = pad.l + (i / (vals.length - 1)) * plotW;
          const y = pad.t + plotH * (1 - v / maxY);
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        });
        ctx.strokeStyle = stroke;
        ctx.lineWidth = 2.2;
        ctx.stroke();

        ctx.lineTo(pad.l + plotW, pad.t + plotH);
        ctx.lineTo(pad.l, pad.t + plotH);
        ctx.closePath();
        ctx.fillStyle = fill;
        ctx.fill();
      };

      const total = nvda.map((v, i) => v + spy[i]);
      drawLine(total, amber, 'rgba(227, 179, 76, 0.14)');
      drawLine(nvda, emerald, 'rgba(69, 200, 130, 0.16)');

      ctx.font = '10.5px "Spline Sans Mono", monospace';
      ctx.fillStyle = amber;
      ctx.fillText('Total NVDA+SPY ($42.8k)', pad.l + 6, pad.t + 12);
      ctx.fillStyle = emerald;
      ctx.fillText('NVDA Core ($31.5k)', pad.l + 185, pad.t + 12);
    }

    const ch3 = prep('chart-mix');
    if (ch3) {
      const { ctx, w, h } = ch3;
      const items = [
        { name: 'Fruit Graft (NVDA/SPY)', pct: 41, col: amber },
        { name: 'Root Support', pct: 22, col: emerald },
        { name: 'Deadwood Burn', pct: 16, col: ember },
        { name: 'Canopy Trim', pct: 11, col: '#7ea8be' },
        { name: 'Harvest Drop', pct: 10, col: '#95b29e' }
      ];
      const padX = 24;
      const barY = 58;
      const barH = 38;
      const totalW = w - padX * 2;
      let cursor = padX;
      items.forEach((it) => {
        const segW = (it.pct / 100) * totalW;
        ctx.fillStyle = it.col;
        ctx.fillRect(cursor, barY, Math.max(4, segW - 3), barH);
        ctx.fillStyle = '#080c09';
        ctx.font = '600 11px "Spline Sans Mono", monospace';
        if (segW > 42) ctx.fillText(`${it.pct}%`, cursor + 8, barY + 23);
        cursor += segW;
      });

      let lx = padX;
      let ly = 134;
      items.forEach((it) => {
        ctx.fillStyle = it.col;
        ctx.fillRect(lx, ly - 9, 10, 10);
        ctx.fillStyle = textCol;
        ctx.font = '11.5px "Spline Sans Mono", monospace';
        const txt = `${it.name} (${it.pct}%)`;
        ctx.fillText(txt, lx + 16, ly);
        lx += Math.min(250, Math.max(175, txt.length * 7.6 + 26));
        if (lx > w - 180) {
          lx = padX;
          ly += 28;
        }
      });
    }
  }

  function renderReceipts() {
    const simTag = simWhisperHtml();
    const q = receiptQuery.trim().toLowerCase();
    const rows = currentReceipts.filter(
      (r) =>
        !q ||
        r.action.toLowerCase().includes(q) ||
        r.summary.toLowerCase().includes(q) ||
        r.hash.toLowerCase().includes(q)
    );

    mount.innerHTML = `
      <div class="app-panel-stack">
        <article class="app-card">
          <div class="app-card-head">
            <div>
              <h2>Hash-Chained Public Receipts</h2>
              <p>Click Verify SHA-256 on any row to recompute SHA-256(prevHash | payload) locally using Web Crypto.</p>
            </div>
            <span class="mono instrument-code">CLIENT VERIFIER LIVE</span>
          </div>

          <div class="app-filter-bar">
            <label for="app-rec-search" class="sr-only">Filter receipts</label>
            <input id="app-rec-search" class="app-search-input" type="search" placeholder="Filter move, hash, or summary..." value="${receiptQuery.replace(/"/g, '&quot;')}" />
            <span class="mono" style="font-size:11.5px;color:var(--grove-quiet)">Source: /api/receipts · ${rows.length} entries</span>
          </div>

          <div class="app-table-wrap">
            <table class="app-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Action</th>
                  <th>Amount</th>
                  <th>Prev -> Hash</th>
                  <th>Verification</th>
                </tr>
              </thead>
              <tbody>
                ${rows
                  .map(
                    (r) => `
                  <tr>
                    <td class="mono">
                      <div class="app-receipt-id-cell">
                        <canvas class="dot-seal-canvas app-receipt-seal" data-app-seal-id="${r.id}" data-seal-hash="${r.hash}" width="40" height="40" aria-label="Hash-sealed dot-matrix stamp for receipt ${r.id}"></canvas>
                        <span>#${String(r.id).padStart(4, '0')}</span>
                      </div>
                    </td>
                    <td>
                      <strong>${r.action}</strong>
                      <div style="font-size:12px;color:var(--grove-soft)">${r.summary}</div>
                    </td>
                    <td class="mono">${r.amount} ${simTag}</td>
                    <td class="mono" style="font-size:11.5px;color:var(--grove-soft)">
                      <div>PREV ${formatShortHash(r.prevHash, 6, 4)}</div>
                      <div>HASH ${formatShortHash(r.hash, 8, 6)}</div>
                    </td>
                    <td>
                      <div style="display:flex;gap:6px;flex-wrap:wrap">
                        <button type="button" class="app-row-btn" data-app-verify="${r.id}">Verify SHA-256</button>
                        <button type="button" class="app-row-btn" data-app-png="${r.id}">Card PNG</button>
                      </div>
                      <div class="mono" id="app-verify-out-${r.id}" style="font-size:11px;color:#7ee0a4;margin-top:4px"></div>
                    </td>
                  </tr>
                `
                  )
                  .join('')}
              </tbody>
            </table>
          </div>
        </article>
      </div>
    `;

    document.getElementById('app-rec-search')?.addEventListener('input', (e) => {
      receiptQuery = (e.target as HTMLInputElement).value;
      renderReceipts();
      const inp = document.getElementById('app-rec-search') as HTMLInputElement | null;
      inp?.focus();
      inp?.setSelectionRange(receiptQuery.length, receiptQuery.length);
    });
    disposeActiveSeals();
    mount.querySelectorAll<HTMLCanvasElement>('canvas[data-app-seal-id]').forEach((c) => {
      const id = c.dataset.appSealId || '';
      const h = c.dataset.sealHash || id;
      activeSeals.set(
        `rec-${id}`,
        new DotMatrixSeal(c, { seedHash: h, variant: 'receipt', reducedMotion })
      );
    });
    wireAppVerifyButtons();
  }

  function wireAppVerifyButtons() {
    mount.querySelectorAll<HTMLButtonElement>('[data-app-verify]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const id = Number(btn.dataset.appVerify);
        const rec = currentReceipts.find((r) => r.id === id);
        const out = document.getElementById(`app-verify-out-${id}`);
        if (!rec || !out) return;
        const res = await verifyReceiptLocally(rec);
        out.textContent = res.match
          ? `MATCH (${formatShortHash(res.computed, 6, 4)})`
          : 'MISMATCH';
        if (res.match) {
          activeSeals.get(`rec-${id}`)?.pulseVerified();
        }
      });
    });
    mount.querySelectorAll<HTMLButtonElement>('[data-app-png]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const id = Number(btn.dataset.appPng);
        const rec = currentReceipts.find((r) => r.id === id);
        if (!rec) return;
        const res = await verifyReceiptLocally(rec);
        downloadReceiptCardPng(rec, res.computed);
      });
    });
  }

  function renderDisclosures() {
    mount.innerHTML = `
      <div class="app-panel-stack">
        <div class="app-banner">
          <div>
            <strong>Weakest Trust Assumption First:</strong> GROVIA smart contracts and the live ANU QRNG epoch oracle are currently PLANNED and have not completed an independent external security audit. All pre-launch figures run in simulation mode.
          </div>
          <span class="status-tag" data-state="planned">UNAUDITED PRE-LAUNCH</span>
        </div>

        <article class="app-card">
          <div class="app-card-head">
            <div>
              <h2>Live vs Planned Module Status</h2>
              <p>Honest architectural disclosure per module. No scheduled simulation or planned contract is presented as deployed.</p>
            </div>
            <a class="app-row-btn" href="/contracts" style="text-decoration:none;display:inline-flex;align-items:center">Open /contracts Registry</a>
          </div>

          <div class="app-table-wrap">
            <table class="app-table">
              <thead>
                <tr>
                  <th>Module</th>
                  <th>Status</th>
                  <th>Written Limit</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td><strong>Client-Side SHA-256 Receipt Verifier</strong></td>
                  <td><span class="status-tag" data-state="live">LIVE</span></td>
                  <td>Recomputes receipt hash locally; cannot prove mainnet settlement until contracts publish.</td>
                </tr>
                <tr>
                  <td><strong>Wallet Network Guard (Robinhood 4663 / 46630)</strong></td>
                  <td><span class="status-tag" data-state="live">LIVE</span></td>
                  <td>Read features stay open without a wallet; signing stays gated until contracts deploy.</td>
                </tr>
                <tr>
                  <td><strong>Daily ANU Quantum Epoch Draw</strong></td>
                  <td><span class="status-tag" data-state="planned">PLANNED</span></td>
                  <td>Currently displays a 24h scheduled simulation countdown; live ANU vacuum draw activates at mainnet launch.</td>
                </tr>
                <tr>
                  <td><strong>Pons Keeper Factory &amp; Fee Escrow Contracts</strong></td>
                  <td><span class="status-tag" data-state="planned">PLANNED</span></td>
                  <td>Immutable 35% daily cap; admin holds zero escrow withdrawal permissions.</td>
                </tr>
                <tr>
                  <td><strong>NVDA / SPY Beacon Reserve Guard</strong></td>
                  <td><span class="status-tag" data-state="planned">PLANNED</span></td>
                  <td>Verifies shared ERC-1967 beacon bytecode to reject clone stock tokens.</td>
                </tr>
                <tr>
                  <td><strong>Independent External Security Audit</strong></td>
                  <td><span class="status-tag" data-state="planned">PLANNED</span></td>
                  <td>Scheduled before opening public liquidity or mainnet coin launches.</td>
                </tr>
              </tbody>
            </table>
          </div>
        </article>
      </div>
    `;
  }

  function renderCurrentView() {
    if (currentView === 'overview') renderOverview();
    else if (currentView === 'coins') renderCoins();
    else if (currentView === 'launch') renderLaunch();
    else if (currentView === 'burn') renderBurn();
    else if (currentView === 'stats') renderStats();
    else if (currentView === 'receipts') renderReceipts();
    else renderDisclosures();
    applyConfigToDOM(currentConfig);
  }

  // Smooth live ticker: updates countdown ring every second + smooth numeric tweens & incremental feed slide every 4s
  window.setInterval(() => {
    if (simPaused || document.visibilityState !== 'visible') return;
    sim.nextActionSec = sim.nextActionSec > 1 ? sim.nextActionSec - 1 : 240;
    sim.tickCount += 1;

    if (currentView === 'overview') {
      const tEl = document.getElementById('app-next-timer');
      const rEl = document.getElementById('app-next-ring');
      if (tEl) tEl.textContent = fmtMinSec(sim.nextActionSec);
      if (rEl) {
        const c = 2 * Math.PI * 52;
        const p = Math.max(0.05, Math.min(1, 1 - sim.nextActionSec / 240));
        rEl.setAttribute('stroke-dashoffset', (c * (1 - p)).toFixed(2));
      }
    }

    if (sim.tickCount % 4 === 0) {
      const tpl = SIM_STREAM_TEMPLATES[(sim.tickCount / 4) % SIM_STREAM_TEMPLATES.length | 0];
      const prevFees = sim.creatorFeesEth;
      const prevPending = sim.pendingFeesEth;
      const prevVol = sim.keeperVolEth;
      const prevBurn = sim.burnedTokens;
      const prevTrades = sim.realTrades;

      sim.creatorFeesEth = Number((sim.creatorFeesEth + 0.014).toFixed(3));
      sim.pendingFeesEth = Number((((sim.pendingFeesEth + 0.018) % 2.1) + 0.35).toFixed(3));
      sim.keeperVolEth = Number((sim.keeperVolEth + 0.08).toFixed(2));
      sim.realTrades += 1;
      if (tpl.kind === 'burn') sim.burnedTokens += 12500;

      sim.feeSeries = [...sim.feeSeries.slice(1), sim.creatorFeesEth];
      sim.volBars = [...sim.volBars.slice(1), Number((44 + (sim.tickCount % 22)).toFixed(1))];
      sim.tradeSeries = [...sim.tradeSeries.slice(1), sim.realTrades];

      const newEv: FeedEvent = {
        id: `sim-${Date.now()}`,
        ...tpl,
        time: nowClock()
      };
      sim.feed.unshift(newEv);
      if (sim.feed.length > 16) sim.feed.pop();

      if (currentView === 'overview') {
        tweenNumericEl(document.getElementById('stat-creator-fees'), prevFees, sim.creatorFeesEth, (v) => `${v.toFixed(3)} ETH`);
        tweenNumericEl(document.getElementById('stat-pending-fees'), prevPending, sim.pendingFeesEth, (v) => `${v.toFixed(3)} ETH`);
        tweenNumericEl(document.getElementById('stat-keeper-vol'), prevVol, sim.keeperVolEth, (v) => `${v.toFixed(2)} ETH`);
        if (prevBurn !== sim.burnedTokens) {
          tweenNumericEl(document.getElementById('stat-burned'), prevBurn / 1e6, sim.burnedTokens / 1e6, (v) => `${v.toFixed(2)}M`);
        }
        tweenNumericEl(document.getElementById('stat-trades'), prevTrades, sim.realTrades, (v) => Math.round(v).toLocaleString('en-US'));

        // Live-update instrument sparklines & gauges smoothly
        const feeViz = document.getElementById('viz-creator-fees');
        if (feeViz) feeViz.innerHTML = buildSparklineSvg(sim.feeSeries, { stroke: '#45c882', area: 'rgba(69,200,130,0.16)' });
        const pendViz = document.getElementById('viz-pending-fees');
        const fillPct = Math.min(1, sim.pendingFeesEth / 2.5);
        if (pendViz) pendViz.innerHTML = buildArcGaugeSvg(fillPct, '#e3b34c', `${Math.round(fillPct * 100)}%`);
        const volViz = document.getElementById('viz-keeper-vol');
        if (volViz) volViz.innerHTML = buildBarsGaugeSvg(sim.volBars);
        const trViz = document.getElementById('viz-trades');
        if (trViz) trViz.innerHTML = buildSparklineSvg(sim.tradeSeries, { stroke: '#e3b34c', area: 'rgba(227,179,76,0.14)' });

        // Prepend ONLY the single incoming feed item so existing rows stay calm (zero flash!)
        const feedList = document.getElementById('app-feed-list');
        if (feedList) {
          feedList.insertAdjacentHTML('afterbegin', renderFeedItemMarkup(newEv, true));
          while (feedList.children.length > 7) {
            feedList.lastElementChild?.remove();
          }
        }
      }
      syncEngineSidebar();
    }
  }, 1000);

  const refreshData = async () => {
    const [{ config }, { metrics }, recRes] = await Promise.all([
      fetchPublicConfig(),
      fetchGroveMetrics(),
      fetchReceipts()
    ]);
    currentConfig = config || DEFAULT_CONFIG;
    currentMetrics = metrics;
    currentReceipts = recRes.receipts;
    applyConfigToDOM(currentConfig);
    syncEngineSidebar();
    if (currentView === 'receipts' || currentView === 'burn') {
      renderCurrentView();
    }
  };

  initThemeToggle(() => {
    if (currentView === 'stats') drawStatsCharts();
    activeSeals.forEach((s) => s.draw());
  });

  await refreshData();
  syncPauseUi();
  switchView(currentView);
  startVisibilityPolling(() => void refreshData(), 15000);
  mountConcierge(() => currentConfig);
}

void bootApp();
