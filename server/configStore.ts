import fs from 'fs';
import path from 'path';

export type SiteMode = 'LIVE' | 'MAINTENANCE' | 'DEVELOPMENT';

export interface SiteConfig {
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
  testnetChainId: number;
  chainName: string;
  explorerBase: string;
  testnetExplorerBase: string;
  updatedAt: string;
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const CONFIG_PATH = path.join(DATA_DIR, 'site-config.json');

const DEFAULT_CONFIG: SiteConfig = {
  // Deploy-first safety: defaults to MAINTENANCE until owner flips LIVE in Admin v2.1
  siteMode: 'MAINTENANCE',
  statusMessage: 'GROVIA is preparing for launch on Robinhood Chain. Official contracts open once maintenance concludes.',
  ticker: '',
  contractAddress: '',
  socials: {
    xUrl: '',
    githubUrl: '',
    telegramUrl: ''
  },
  chainId: Number(process.env.ROBINHOOD_CHAIN_ID || 4663),
  testnetChainId: 46630,
  chainName: 'Robinhood Chain',
  explorerBase: process.env.ROBINHOOD_EXPLORER_BASE || 'https://explorer.robinhoodchain.com',
  testnetExplorerBase: 'https://explorer.testnet.chain.robinhood.com',
  updatedAt: new Date().toISOString()
};

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function sanitizeUrl(val: unknown): string {
  const s = String(val ?? '').trim().slice(0, 200);
  if (!s) return '';
  if (/^https?:\/\//i.test(s)) return s;
  return '';
}

export function loadConfig(): SiteConfig {
  ensureDataDir();
  if (!fs.existsSync(CONFIG_PATH)) {
    saveConfig(DEFAULT_CONFIG);
    return { ...DEFAULT_CONFIG };
  }
  try {
    const raw = fs.readFileSync(CONFIG_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<SiteConfig>;
    return {
      ...DEFAULT_CONFIG,
      ...parsed,
      socials: {
        xUrl: sanitizeUrl(parsed.socials?.xUrl ?? ''),
        githubUrl: sanitizeUrl(parsed.socials?.githubUrl ?? ''),
        telegramUrl: sanitizeUrl(parsed.socials?.telegramUrl ?? '')
      },
      chainId: Number(process.env.ROBINHOOD_CHAIN_ID || 4663),
      testnetChainId: 46630,
      chainName: 'Robinhood Chain',
      explorerBase: process.env.ROBINHOOD_EXPLORER_BASE || 'https://explorer.robinhoodchain.com',
      testnetExplorerBase: 'https://explorer.testnet.chain.robinhood.com'
    };
  } catch {
    return { ...DEFAULT_CONFIG };
  }
}

export function saveConfig(next: SiteConfig): SiteConfig {
  ensureDataDir();
  const clean: SiteConfig = {
    siteMode: next.siteMode === 'LIVE' || next.siteMode === 'DEVELOPMENT' ? next.siteMode : 'MAINTENANCE',
    statusMessage: String(next.statusMessage || '').slice(0, 280),
    ticker: String(next.ticker ?? '').trim().slice(0, 16),
    contractAddress: String(next.contractAddress || '').trim().slice(0, 66),
    socials: {
      xUrl: sanitizeUrl(next.socials?.xUrl ?? ''),
      githubUrl: sanitizeUrl(next.socials?.githubUrl ?? ''),
      telegramUrl: sanitizeUrl(next.socials?.telegramUrl ?? '')
    },
    chainId: Number(process.env.ROBINHOOD_CHAIN_ID || 4663),
    testnetChainId: 46630,
    chainName: 'Robinhood Chain',
    explorerBase: process.env.ROBINHOOD_EXPLORER_BASE || 'https://explorer.robinhoodchain.com',
    testnetExplorerBase: 'https://explorer.testnet.chain.robinhood.com',
    updatedAt: new Date().toISOString()
  };

  const tmp = `${CONFIG_PATH}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(clean, null, 2), 'utf8');
  fs.renameSync(tmp, CONFIG_PATH);
  return clean;
}
