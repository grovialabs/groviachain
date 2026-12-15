import { DEFAULT_CONFIG, GroveMetrics, PublicSiteConfig, ReceiptRecord } from './configState';

const FALLBACK_METRICS: GroveMetrics = {
  sourceState: 'degraded',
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

export async function fetchPublicConfig(): Promise<{ config: PublicSiteConfig; degraded: boolean }> {
  try {
    const res = await fetch('/api/config', { headers: { Accept: 'application/json' } });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()) as PublicSiteConfig;
    return { config: data, degraded: false };
  } catch {
    return { config: DEFAULT_CONFIG, degraded: true };
  }
}

export async function fetchGroveMetrics(): Promise<{ metrics: GroveMetrics; cause?: string }> {
  try {
    const res = await fetch('/api/grove', { headers: { Accept: 'application/json' } });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()) as GroveMetrics;
    return { metrics: data };
  } catch (err) {
    return {
      metrics: { ...FALLBACK_METRICS, updatedAt: new Date().toISOString() },
      cause: err instanceof Error ? `API unreachable (${err.message}); showing cached config` : 'API unreachable; showing cached config'
    };
  }
}

export async function fetchReceipts(): Promise<{
  receipts: ReceiptRecord[];
  state: 'live' | 'degraded' | 'empty';
  updatedAt: string;
}> {
  try {
    const res = await fetch('/api/receipts', { headers: { Accept: 'application/json' } });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()) as { receipts: ReceiptRecord[]; updatedAt: string };
    return {
      receipts: data.receipts || [],
      state: data.receipts?.length ? 'live' : 'empty',
      updatedAt: data.updatedAt || new Date().toISOString()
    };
  } catch {
    return {
      receipts: [],
      state: 'degraded',
      updatedAt: new Date().toISOString()
    };
  }
}

export async function submitForecast(move: string, handle: string): Promise<{
  ok: boolean;
  ticket?: { id: string; move: string; roundNumber: number; timestamp: string; modeLabel: string };
  metrics?: GroveMetrics;
  error?: string;
}> {
  try {
    const res = await fetch('/api/predict', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ move, handle })
    });
    const data = await res.json();
    if (!res.ok) return { ok: false, error: data.error || `HTTP ${res.status}` };
    return { ok: true, ticket: data.ticket, metrics: data.metrics };
  } catch {
    return { ok: false, error: 'Forecast server unreachable. Try refreshing the round panel.' };
  }
}

export async function askConcierge(message: string): Promise<{
  ok: boolean;
  reply?: string;
  groundedAt?: string;
  error?: string;
}> {
  try {
    const res = await fetch('/api/concierge', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message })
    });
    const data = await res.json();
    if (!res.ok) return { ok: false, error: data.error || 'Concierge temporarily unavailable.' };
    return { ok: true, reply: data.reply, groundedAt: data.groundedAt };
  } catch {
    return { ok: false, error: 'Unable to reach Grove Concierge right now.' };
  }
}

/**
 * Visibility-gated polling (15s cadence, 0 calls when tab hidden)
 */
export function startVisibilityPolling(fn: () => void, intervalMs = 15000): () => void {
  let timer: number | null = null;
  const run = () => {
    if (document.visibilityState === 'visible') fn();
  };
  timer = window.setInterval(run, intervalMs);
  const onVis = () => {
    if (document.visibilityState === 'visible') fn();
  };
  document.addEventListener('visibilitychange', onVis);
  return () => {
    if (timer !== null) window.clearInterval(timer);
    document.removeEventListener('visibilitychange', onVis);
  };
}
