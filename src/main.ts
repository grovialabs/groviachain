import './styles/tokens.css';
import './styles/layout.css';
import './styles/hero.css';
import './styles/components.css';
import './styles/reduced-motion.css';

import {
  DEFAULT_CONFIG,
  GroveMetrics,
  PublicSiteConfig,
  ReceiptRecord,
  applyConfigToDOM,
  formatShortHash
} from './core/configState';
import {
  fetchGroveMetrics,
  fetchPublicConfig,
  fetchReceipts,
  startVisibilityPolling,
  submitForecast
} from './core/apiClient';
import { initBorderFlashlight } from './core/flashlight';
import { DotMatrixSeal, initBandDotDissolves } from './core/dotMatrix';
import { GroveMotionEngine, initAmbientGroveDust, initRuleParticles } from './core/motionEngine';
import { verifyReceiptLocally } from './core/receiptVerify';
import { SharedObjectRenderer } from './three/sharedRenderer';
import { HERO_SPECIMENS, HeroGroveScene } from './three/heroGroveScene';
import { GroveTourScene } from './three/groveTourScene';
import { mountAllFeatureObjects } from './three/featureObjects';
import { GroveContourAtlas, QuantumReliefScene } from './three/groveTopography';
import { HorizonWordmarkScene } from './three/horizonWordmark';
import { initCopyButtons, initThemeToggle, mountConcierge, renderNavigation } from './ui/chrome';
import { initDraggableArCards, startCountdowns } from './ui/heroInteractions';
import { initKeeperDialog } from './ui/keeperDialog';
import { redrawReceiptSeals, renderReceiptsLedger } from './ui/receiptsUI';

const CYCLE_STAGES = [
  {
    code: '01 PLANT',
    title: 'Pons Launch & Keeper Bind',
    desc: 'A coin launches on Pons (Robinhood Chain) and binds an immutable keeper contract as its creator-fee recipient.',
    limit: 'Limit: Creator fee routing is locked at coin creation; keepers cannot siphon user LP.'
  },
  {
    code: '02 FEED',
    title: 'Creator Fee Escrow Inflow',
    desc: 'Real swap activity routes creator fees directly into the coin keeper escrow, displayed with live on-chain balance visibility.',
    limit: 'Limit: No wash-trading beats or synthetic volume loops are permitted anywhere in the protocol.'
  },
  {
    code: '03 FORECAST',
    title: 'Hourly Crowd Lock & Ring Timer',
    desc: 'Before the hourly ring closes, watchers predict the next keeper action (Support, Trim, Graft, Burn, or Drop) for the public leaderboard.',
    limit: 'Limit: Forecasts lock strictly before keeper execution; predictions never override contract hard caps.'
  },
  {
    code: '04 TEND',
    title: 'Instant Daily Keeper Execution',
    desc: 'Without waiting for quantum draws, the keeper executes capped daily moves: buying NVDA/SPY stock tokens, supporting dips, burning supply, or dropping gifts.',
    limit: 'Limit: Every move obeys on-chain per-move spend ceilings, slippage caps, and cooldown timers.'
  },
  {
    code: '05 EPOCH',
    title: 'Daily ANU Quantum Epoch & Receipt Seal',
    desc: 'Once every 24 hours, a single ANU vacuum fluctuation measurement selects the scheduled macro move and seals its SHA-256 receipt onto the public chain.',
    limit: 'Limit: ANU quantum entropy is queried once per daily epoch (quota-safe), never per trade.'
  }
];

async function boot() {
  renderNavigation('/');
  initCopyButtons();
  initDraggableArCards();
  initKeeperDialog();

  let currentConfig: PublicSiteConfig = { ...DEFAULT_CONFIG };
  let currentMetrics: GroveMetrics = {
    sourceState: 'live',
    isSimulation: true,
    updatedAt: new Date().toISOString(),
    chainId: 4663,
    escrowEth: 3.84,
    reserveUsd: 42850,
    nvdaShares: 162.4,
    spyShares: 31.8,
    burnedPct: 6.42,
    roundNumber: 142,
    roundEndsAt: new Date(Date.now() + 26 * 60 * 1000).toISOString(),
    epochNumber: 19,
    epochEndsAt: new Date(Date.now() + 8 * 3600 * 1000 + 14 * 60 * 1000).toISOString(),
    leadingPick: 'Fruit Graft',
    leadingPct: 41,
    voteSplit: {
      'Root Support': 22,
      'Canopy Trim': 11,
      'Fruit Graft': 41,
      'Deadwood Burn': 16,
      'Harvest Drop': 10
    },
    leaderboard: [
      { handle: 'cedar_0x91', accuracy: 78.4, streak: 6, picks: 51 },
      { handle: 'loam_watcher', accuracy: 74.1, streak: 4, picks: 44 },
      { handle: 'basal_root', accuracy: 71.9, streak: 3, picks: 39 }
    ]
  };
  let currentReceipts: ReceiptRecord[] = [];
  let selectedMove = 'Fruit Graft';

  const motion = new GroveMotionEngine();
  const shared3D = new SharedObjectRenderer(motion.reducedMotion);
  mountAllFeatureObjects(shared3D);

  // Mount Hero 3D Living Coin-Tree (Saltmere 1:1 + Hover Particle Dissolve)
  const heroContainer = document.getElementById('hero-webgl');
  const heroScene = heroContainer ? new HeroGroveScene(heroContainer, motion.reducedMotion) : null;
  if (heroScene) {
    heroScene.setPinElements({
      fruit: document.getElementById('ar-pin-fruit'),
      roots: document.getElementById('ar-pin-roots'),
      burn: document.getElementById('ar-pin-burn')
    });
  }

  // Mount Moiraloom Pinned Scroll-Scrubbed Grove Tour + Jatte Dolly-into-Coin Finale
  const tourContainer = document.getElementById('tour-webgl');
  const tourScene = tourContainer ? new GroveTourScene(tourContainer, motion.reducedMotion) : null;

  // Mount Band 4 2m Contour Atlas & Band 7 3D Raised Relief + Seismic Wave
  const atlasCanvas = document.getElementById('atlas-canvas') as HTMLCanvasElement | null;
  const atlas = atlasCanvas ? new GroveContourAtlas(atlasCanvas, motion.reducedMotion) : null;

  const reliefCanvas = document.getElementById('relief-canvas') as HTMLCanvasElement | null;
  const relief = reliefCanvas ? new QuantumReliefScene(reliefCanvas, motion.reducedMotion) : null;

  // Mount Band 9 Footer Living Horizon + Molten-Gold SDF Wordmark
  const horizonCanvas = document.getElementById('horizon-canvas') as HTMLCanvasElement | null;
  const horizon = horizonCanvas ? new HorizonWordmarkScene(horizonCanvas, motion.reducedMotion) : null;

  // Mount Band 7 Quantum Epoch Dot-Matrix Seal
  const epochSealCanvas = document.getElementById('epoch-dot-seal') as HTMLCanvasElement | null;
  const epochSeal = epochSealCanvas
    ? new DotMatrixSeal(epochSealCanvas, {
        seedHash: 'ANU-QUANTUM-EPOCH-24H-4663',
        variant: 'epoch',
        reducedMotion: motion.reducedMotion
      })
    : null;

  // Theme toggle updates 2D contour atlas & dot-matrix seals immediately
  initThemeToggle(() => {
    atlas?.draw();
    epochSeal?.draw();
    redrawReceiptSeals();
  });

  // Flashlight border tracking across gutters
  initBorderFlashlight(motion.reducedMotion);

  // Register tasks on single global rAF engine
  const ruleParticles = initRuleParticles(motion.reducedMotion);
  const bandDissolves = initBandDotDissolves(motion.reducedMotion);
  const ambientDust = initAmbientGroveDust(motion.reducedMotion);
  motion.addTask((dt) => {
    heroScene?.tick(dt);
    tourScene?.tick(dt);
    shared3D.tick(dt);
    atlas?.tick(dt);
    relief?.tick(dt);
    horizon?.tick(dt);
    ruleParticles(dt);
    bandDissolves(dt);
    ambientDust(dt);
  });

  // Station UI synchronization (Moiraloom 3 fireflies + alternating glass cards)
  const setTourStation = (stationIdx: number) => {
    document.querySelectorAll<HTMLElement>('.tour-station-card').forEach((card, i) => {
      card.dataset.visible = i === stationIdx ? 'true' : 'false';
    });
    document.querySelectorAll<HTMLButtonElement>('.tour-firefly').forEach((btn, i) => {
      btn.dataset.active = i === stationIdx ? 'true' : 'false';
      btn.setAttribute('aria-pressed', String(i === stationIdx));
    });
  };

  // Band 4 Grove Cycle interactive stages (< > + stage buttons + scroll-linked ignition)
  let stageIndex = 0;
  let userPinnedStage = false;
  const applyStage = (idx: number, fromUser = false) => {
    if (fromUser) userPinnedStage = true;
    stageIndex = (idx + CYCLE_STAGES.length) % CYCLE_STAGES.length;
    const st = CYCLE_STAGES[stageIndex];
    atlas?.setStage(stageIndex);
    document.querySelectorAll<HTMLButtonElement>('.atlas-node').forEach((n, i) => {
      n.setAttribute('aria-pressed', String(i === stageIndex));
      n.dataset.ignited = i <= stageIndex ? 'true' : 'false';
    });
    const tEl = document.getElementById('atlas-detail-title');
    const dEl = document.getElementById('atlas-detail-desc');
    const lEl = document.getElementById('atlas-detail-limit');
    if (tEl) tEl.textContent = `${st.code} · ${st.title}`;
    if (dEl) dEl.textContent = st.desc;
    if (lEl) lEl.textContent = st.limit;
  };

  motion.initGsapChoreography({
    onTourProgress: (p) => tourScene?.setProgress(p),
    onStationChange: (idx) => setTourStation(idx),
    onCycleScroll: (p, autoStage) => {
      atlas?.setScrollProgress(p);
      if (!userPinnedStage && autoStage !== stageIndex) {
        applyStage(autoStage, false);
      }
    }
  });

  // Firefly click navigation (works on both desktop scroll and mobile tap-rail)
  const stationProgressMap = [0.16, 0.50, 0.93];
  document.querySelectorAll<HTMLButtonElement>('.tour-firefly').forEach((btn, idx) => {
    btn.addEventListener('click', () => {
      setTourStation(idx);
      tourScene?.setProgress(stationProgressMap[idx] ?? 0.16, window.innerWidth <= 680);
      if (window.innerWidth > 680) {
        const tourEl = document.getElementById('grove-tour');
        if (tourEl) {
          const rect = tourEl.getBoundingClientRect();
          const top = window.scrollY + rect.top;
          const scrollable = Math.max(1, tourEl.offsetHeight - window.innerHeight);
          window.scrollTo({ top: top + scrollable * (stationProgressMap[idx] ?? 0.16), behavior: 'smooth' });
        }
      }
    });
  });

  document.getElementById('tour-skip-btn')?.addEventListener('click', () => {
    document.getElementById('protocol-strip')?.scrollIntoView({ behavior: 'smooth' });
  });

  // Specimen Switcher + Pause Motion (R-39)
  const specOut = document.getElementById('specimen-output');
  const pauseBtn = document.getElementById('specimen-pause');
  const syncSpecimenLabel = (idx: number) => {
    if (specOut) specOut.textContent = HERO_SPECIMENS[idx]?.name || 'Coin-Tree Canopy';
  };
  document.getElementById('specimen-prev')?.addEventListener('click', () => {
    if (!heroScene) return;
    const info = heroScene.cycleSpecimen(-1);
    if (specOut) specOut.textContent = info.name;
  });
  document.getElementById('specimen-next')?.addEventListener('click', () => {
    if (!heroScene) return;
    const info = heroScene.cycleSpecimen(1);
    if (specOut) specOut.textContent = info.name;
  });
  pauseBtn?.addEventListener('click', () => {
    const nextPaused = !motion.isPaused();
    motion.setPaused(nextPaused);
    heroScene?.setPaused(nextPaused);
    tourScene?.setPaused(nextPaused);
    shared3D.setPaused(nextPaused);
    relief?.setPaused(nextPaused);
    horizon?.setPaused(nextPaused);
    pauseBtn.setAttribute('aria-pressed', String(nextPaused));
    pauseBtn.textContent = nextPaused ? 'Play' : '||';
    pauseBtn.setAttribute('aria-label', nextPaused ? 'Resume motion' : 'Pause motion');
  });
  syncSpecimenLabel(0);

  // Keyboard turn buttons for 3D pillars
  document.querySelectorAll<HTMLButtonElement>('[data-turn-obj]').forEach((btn) => {
    btn.addEventListener('click', () => {
      shared3D.nudgeTurn(btn.dataset.turnObj || '', 0.8);
    });
  });

  // Band 4 stage listeners
  document.querySelectorAll<HTMLButtonElement>('.atlas-node').forEach((btn, idx) => {
    btn.addEventListener('click', () => applyStage(idx, true));
  });
  document.getElementById('atlas-prev')?.addEventListener('click', () => applyStage(stageIndex - 1, true));
  document.getElementById('atlas-next')?.addEventListener('click', () => applyStage(stageIndex + 1, true));
  applyStage(0, false);

  // Band 7 keyboard pulse trigger
  document.getElementById('epoch-pulse-btn')?.addEventListener('click', () => {
    relief?.triggerWave();
    epochSeal?.pulseVerified();
  });

  // Inline Hero Move Selection + Band 8 Forecast Console (synchronized!)
  const syncSelectedMove = (move: string) => {
    selectedMove = move;
    document.querySelectorAll<HTMLButtonElement>('[data-move-choice]').forEach((btn) => {
      btn.setAttribute('aria-pressed', String(btn.dataset.moveChoice === move));
    });
    const moveIdx = ['Root Support', 'Canopy Trim', 'Fruit Graft', 'Deadwood Burn', 'Harvest Drop'].indexOf(move);
    if (moveIdx >= 0) {
      shared3D.nudgeTurn('predict-calyx', 0.65);
    }
  };
  document.querySelectorAll<HTMLButtonElement>('[data-move-choice]').forEach((btn) => {
    btn.addEventListener('click', () => syncSelectedMove(btn.dataset.moveChoice || 'Fruit Graft'));
  });
  syncSelectedMove('Fruit Graft');

  // Render live metrics across Hero AR Cards, Tour, Epoch, and Forecast Leaderboard
  const renderMetrics = (m: GroveMetrics, degradedCause?: string) => {
    currentMetrics = m;
    heroScene?.setDataBinding({
      reserveUsd: m.reserveUsd,
      escrowEth: m.escrowEth,
      burnedPct: m.burnedPct
    });

    const reserveEl = document.getElementById('ar-reserve-val');
    const escrowEl = document.getElementById('ar-escrow-sub');
    const leadEl = document.getElementById('ar-leading-sub');
    const roundBadge = document.getElementById('ar-round-badge');
    const reserveBadge = document.getElementById('ar-reserve-badge');

    if (reserveEl) reserveEl.textContent = `$${Math.round(m.reserveUsd).toLocaleString('en-US')}`;
    if (escrowEl) escrowEl.textContent = `Escrow ${m.escrowEth.toFixed(2)} ETH`;
    if (leadEl) leadEl.textContent = `${m.leadingPick} ${m.leadingPct}%`;

    const badgeState = degradedCause ? 'degraded' : m.isSimulation ? 'simulation' : 'live';
    const badgeText = degradedCause ? 'CACHED' : m.isSimulation ? 'SIMULATION' : 'LIVE';
    if (roundBadge) {
      roundBadge.dataset.state = badgeState;
      roundBadge.textContent = badgeText;
    }
    if (reserveBadge) {
      reserveBadge.dataset.state = badgeState;
      reserveBadge.textContent = badgeText;
    }

    // Update degraded retry hint locally on the telemetry panel (never a global banner!)
    const degBox = document.getElementById('telemetry-degraded-note');
    if (degBox) {
      if (degradedCause) {
        degBox.hidden = false;
        degBox.innerHTML = `<span>${degradedCause}</span> <button type="button" class="turn-btn" id="metrics-retry-btn">Refresh</button>`;
        document.getElementById('metrics-retry-btn')?.addEventListener('click', () => void refreshAll());
      } else {
        degBox.hidden = true;
      }
    }

    // Update per-move crowd percentages in Band 8
    Object.entries(m.voteSplit || {}).forEach(([moveName, pct]) => {
      const el = document.querySelector<HTMLElement>(`[data-move-pct="${moveName}"]`);
      if (el) el.textContent = `${pct}%`;
    });

    // Update Public Accuracy Leaderboard
    const lbEl = document.getElementById('leaderboard-list');
    if (lbEl && m.leaderboard?.length) {
      lbEl.innerHTML = m.leaderboard
        .slice(0, 3)
        .map(
          (row, idx) => `
          <div class="lb-row">
            <span style="color:var(--grove-fruit)">#${idx + 1} ${row.handle}</span>
            <strong style="color:var(--grove-ink)">${row.accuracy.toFixed(1)}% accuracy</strong>
            <span style="color:var(--grove-quiet)">Streak ${row.streak} · ${row.picks} calls</span>
          </div>`
        )
        .join('');
    }
  };

  // Forecast form submit (hits real POST /api/predict)
  const forecastForm = document.getElementById('forecast-form') as HTMLFormElement | null;
  const forecastFeedback = document.getElementById('forecast-feedback');
  const runForecastSubmit = async (handleInput: string) => {
    if (forecastFeedback) forecastFeedback.textContent = 'Sealing round forecast...';
    const res = await submitForecast(selectedMove, handleInput || 'grove_watcher');
    if (res.ok && res.ticket) {
      if (forecastFeedback) {
        forecastFeedback.textContent = `Locked ${res.ticket.move} for Round #${res.ticket.roundNumber} (${res.ticket.modeLabel}) · Ticket ${res.ticket.id}`;
      }
      if (res.metrics) renderMetrics(res.metrics);
    } else if (forecastFeedback) {
      forecastFeedback.textContent = res.error || 'Could not submit forecast.';
    }
  };

  forecastForm?.addEventListener('submit', (e) => {
    e.preventDefault();
    const inp = document.getElementById('forecast-handle') as HTMLInputElement | null;
    void runForecastSubmit(inp?.value || '');
  });

  // Hero Primary CTA executes inline OR scrolls cleanly to forecast feedback
  document.getElementById('hero-cast-btn')?.addEventListener('click', async () => {
    const heroProofStatus = document.getElementById('hero-proof-status');
    if (heroProofStatus) heroProofStatus.textContent = `Locking ${selectedMove}...`;
    const res = await submitForecast(selectedMove, 'canopy_watcher');
    if (res.ok && res.ticket) {
      if (heroProofStatus) {
        heroProofStatus.textContent = `Locked ${res.ticket.move} · Round #${res.ticket.roundNumber} (${res.ticket.modeLabel})`;
      }
      if (res.metrics) renderMetrics(res.metrics);
    } else if (heroProofStatus) {
      heroProofStatus.textContent = res.error || 'Try locking below.';
    }
  });

  // Hero inline receipt SHA-256 verification button
  document.getElementById('hero-verify-btn')?.addEventListener('click', async () => {
    const latest = currentReceipts[0];
    const statusEl = document.getElementById('hero-proof-status');
    if (!latest || !statusEl) return;
    const res = await verifyReceiptLocally(latest);
    statusEl.textContent = res.match
      ? `SHA-256 MATCH · #${String(latest.id).padStart(4, '0')} verified in browser`
      : 'Hash mismatch';
  });

  // Receipt search (⌘ K / Ctrl K)
  const searchInput = document.getElementById('receipt-search-input') as HTMLInputElement | null;
  let lastReceiptState: { receipts: ReceiptRecord[]; state: 'live' | 'degraded' | 'empty'; updatedAt: string } = {
    receipts: [],
    state: 'empty',
    updatedAt: new Date().toISOString()
  };

  let receiptsAnimatedOnce = false;
  const repaintReceipts = () => {
    renderReceiptsLedger({
      receipts: lastReceiptState.receipts,
      state: lastReceiptState.state,
      updatedAt: lastReceiptState.updatedAt,
      query: searchInput?.value || '',
      sharedRenderer: shared3D,
      onRefresh: () => void refreshAll()
    });
    if (!receiptsAnimatedOnce && lastReceiptState.receipts.length) {
      receiptsAnimatedOnce = true;
      motion.animateReceiptCards();
    }
  };

  searchInput?.addEventListener('input', repaintReceipts);
  document.addEventListener('keydown', (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      searchInput?.focus();
      searchInput?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  });

  // Initial & visibility-gated refresh
  const refreshAll = async () => {
    const [{ config }, { metrics, cause }, recRes] = await Promise.all([
      fetchPublicConfig(),
      fetchGroveMetrics(),
      fetchReceipts()
    ]);

    currentConfig = config;
    applyConfigToDOM(currentConfig);
    renderMetrics(metrics, cause);

    currentReceipts = recRes.receipts;
    lastReceiptState = recRes;
    repaintReceipts();

    // Update Hero Latest Receipt Hash Bar
    const hashEl = document.getElementById('hero-latest-hash');
    if (hashEl && currentReceipts[0]) {
      hashEl.textContent = `#${String(currentReceipts[0].id).padStart(4, '0')} · ${formatShortHash(currentReceipts[0].hash, 6, 4)}`;
    }
  };

  await refreshAll();
  startCountdowns(() => currentMetrics);
  startVisibilityPolling(() => void refreshAll(), 15000);
  mountConcierge(() => currentConfig);
  motion.start();
}

void boot();
