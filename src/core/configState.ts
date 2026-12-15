export type SiteMode = 'LIVE' | 'MAINTENANCE' | 'DEVELOPMENT';

export interface PublicSiteConfig {
  siteMode: SiteMode;
  statusMessage: string;
  ticker: string;
  contractAddress: string;
  socials: {
    xUrl: string;
    githubUrl: string;
    telegramUrl: string;
  };
  chainId: number;
  testnetChainId?: number;
  chainName: string;
  explorerBase: string;
  testnetExplorerBase?: string;
  updatedAt: string;
}

export interface GroveMetrics {
  sourceState: 'live' | 'degraded' | 'empty';
  isSimulation: boolean;
  updatedAt: string;
  chainId: number;
  escrowEth: number;
  reserveUsd: number;
  nvdaShares: number;
  spyShares: number;
  burnedPct: number;
  roundNumber: number;
  roundEndsAt: string;
  epochNumber: number;
  epochEndsAt: string;
  leadingPick: string;
  leadingPct: number;
  voteSplit: Record<string, number>;
  leaderboard: { handle: string; accuracy: number; streak: number; picks: number }[];
}

export interface ReceiptRecord {
  id: number;
  tree: string;
  action: 'Root Support' | 'Fruit Graft' | 'Canopy Trim' | 'Deadwood Burn' | 'Harvest Drop' | 'ANU Quantum Epoch';
  summary: string;
  amount: string;
  timestamp: string;
  prevHash: string;
  payload: string;
  hash: string;
  isSimulation: boolean;
  objKind: string;
}

export const DEFAULT_CONFIG: PublicSiteConfig = {
  siteMode: 'LIVE',
  statusMessage: 'Pre-launch grove telemetry active. Official token address publishes at launch.',
  ticker: '',
  contractAddress: '',
  socials: {
    xUrl: '',
    githubUrl: '',
    telegramUrl: ''
  },
  chainId: 4663,
  testnetChainId: 46630,
  chainName: 'Robinhood Chain',
  explorerBase: 'https://explorer.robinhoodchain.com',
  testnetExplorerBase: 'https://explorer.testnet.chain.robinhood.com',
  updatedAt: new Date().toISOString()
};

export function hasPublishedCA(cfg: PublicSiteConfig): boolean {
  return /^0x[a-fA-F0-9]{40}$/.test((cfg.contractAddress || '').trim());
}

export function formatShortHash(hex: string, head = 6, tail = 4): string {
  if (!hex || hex.length <= head + tail + 2) return hex;
  return `${hex.slice(0, head + 2)}...${hex.slice(-tail)}`;
}

function extractHandleLabel(url: string, fallback: string): string {
  try {
    const u = new URL(url);
    const seg = u.pathname.replace(/^\/+|\/+$/g, '').split('/')[0];
    if (seg) return fallback === 'X' ? `X (@${seg})` : `${fallback} (${seg})`;
  } catch {
    // ignore
  }
  return fallback;
}

export function applyConfigToDOM(cfg: PublicSiteConfig) {
  const published = hasPublishedCA(cfg);
  const ticker = (cfg.ticker || '').trim();
  const shortCa = published ? formatShortHash(cfg.contractAddress, 4, 4) : '';
  const explorerBase = (cfg.explorerBase || 'https://explorer.robinhoodchain.com').replace(/\/+$/, '');

  document.querySelectorAll<HTMLElement>('[data-config-ticker]').forEach((el) => {
    el.textContent = ticker || 'Revealed at launch';
  });

  document.querySelectorAll<HTMLElement>('[data-config-contract-label]').forEach((el) => {
    el.textContent = ticker ? `OFFICIAL ${ticker} CONTRACT` : 'OFFICIAL CONTRACT';
  });

  document.querySelectorAll<HTMLElement>('[data-config-ticker-note]').forEach((el) => {
    if (ticker) {
      el.textContent = ticker;
      el.hidden = false;
    } else {
      el.textContent = 'Ticker revealed at launch';
      el.hidden = false;
    }
  });

  document.querySelectorAll<HTMLElement>('[data-config-ca]').forEach((el) => {
    const compact = el.dataset.caCompact === 'true';
    if (published) {
      el.textContent = compact ? shortCa : cfg.contractAddress;
      el.setAttribute('aria-label', `Official contract address ${cfg.contractAddress}`);
    } else {
      el.textContent = 'Published here at launch';
      el.setAttribute('aria-label', 'Contract address published at launch');
    }
  });

  document.querySelectorAll<HTMLButtonElement>('[data-copy-ca]').forEach((btn) => {
    btn.disabled = !published;
    btn.textContent = published ? 'Copy CA' : 'Copy disabled';
    btn.dataset.caValue = published ? cfg.contractAddress : '';
  });

  document.querySelectorAll<HTMLAnchorElement>('[data-explorer-ca]').forEach((a) => {
    if (published) {
      a.href = `${explorerBase}/address/${cfg.contractAddress}`;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.textContent = a.dataset.explorerCompact === 'true' ? 'Explorer' : 'View on explorer';
      a.removeAttribute('aria-disabled');
      a.hidden = false;
    } else {
      if (a.dataset.hideWhenEmpty === 'true') {
        a.hidden = true;
      } else {
        a.href = '/contracts';
        a.removeAttribute('target');
        a.removeAttribute('rel');
        a.textContent = 'Anti-clone registry';
        a.hidden = false;
      }
    }
  });

  // Single-source Admin Socials: empty config = hidden, zero hardcoded handle prelaunch!
  const xUrl = (cfg.socials?.xUrl || '').trim();
  const ghUrl = (cfg.socials?.githubUrl || '').trim();
  const tgUrl = (cfg.socials?.telegramUrl || '').trim();

  document.querySelectorAll<HTMLAnchorElement>('[data-social="x"]').forEach((a) => {
    if (xUrl) {
      a.href = xUrl;
      a.hidden = false;
      if (a.dataset.socialText === 'true') {
        a.textContent = extractHandleLabel(xUrl, 'X');
      }
    } else {
      a.removeAttribute('href');
      a.hidden = true;
    }
  });

  document.querySelectorAll<HTMLAnchorElement>('[data-social="github"]').forEach((a) => {
    if (ghUrl) {
      a.href = ghUrl;
      a.hidden = false;
      if (a.dataset.socialText === 'true') {
        a.textContent = extractHandleLabel(ghUrl, 'GitHub');
      }
    } else {
      a.removeAttribute('href');
      a.hidden = true;
    }
  });

  document.querySelectorAll<HTMLAnchorElement>('[data-social="telegram"]').forEach((a) => {
    if (tgUrl) {
      a.href = tgUrl;
      a.hidden = false;
      if (a.dataset.socialText === 'true') {
        a.textContent = extractHandleLabel(tgUrl, 'Telegram');
      }
    } else {
      a.removeAttribute('href');
      a.hidden = true;
    }
  });

  // Update config-derived status chips
  document.querySelectorAll<HTMLElement>('[data-config-status-chip]').forEach((el) => {
    el.dataset.state = published ? 'live' : 'simulation';
    el.innerHTML = `<span class="status-dot" aria-hidden="true"></span>${published ? 'LIVE' : 'SIMULATION'}`;
  });
}
