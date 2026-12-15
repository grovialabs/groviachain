import './styles/tokens.css';
import './styles/layout.css';
import './styles/hero.css';
import './styles/components.css';
import './styles/reduced-motion.css';

import { DEFAULT_CONFIG, PublicSiteConfig, applyConfigToDOM, hasPublishedCA } from './core/configState';
import { fetchPublicConfig } from './core/apiClient';
import { initCopyButtons, initThemeToggle, mountConcierge, renderNavigation } from './ui/chrome';

interface ContractRow {
  label: string;
  role: string;
  address: string;
  status: 'LIVE' | 'PLANNED';
  limit: string;
}

async function checkBytecode(address: string): Promise<{ ok: boolean; bytes: number; note: string }> {
  if (!/^0x[a-fA-F0-9]{40}$/.test(address)) {
    return { ok: false, bytes: 0, note: 'Not published yet' };
  }
  try {
    const res = await fetch('/api/rpc', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ method: 'eth_getCode', params: [address, 'latest'] })
    });
    const data = await res.json();
    if (!res.ok || data.error) {
      return { ok: false, bytes: 0, note: data.error || 'RPC unavailable (config fallback)' };
    }
    const hex = String(data.result || '0x');
    const bytes = hex.length > 2 ? (hex.length - 2) / 2 : 0;
    return {
      ok: bytes > 0,
      bytes,
      note: bytes > 0 ? `Deployed · ${bytes.toLocaleString('en-US')} bytes (Chain ${data.chainId})` : `EOA / Empty (0 bytes on Chain ${data.chainId})`
    };
  } catch {
    return { ok: false, bytes: 0, note: 'RPC proxy offline (cached config)' };
  }
}

async function bootContracts() {
  renderNavigation('/contracts');
  initThemeToggle();
  initCopyButtons();

  const { config } = await fetchPublicConfig();
  const cfg: PublicSiteConfig = config || DEFAULT_CONFIG;
  applyConfigToDOM(cfg);
  mountConcierge(() => cfg);

  const published = hasPublishedCA(cfg);
  const cleanTicker = (cfg.ticker || '').trim();
  const rows: ContractRow[] = [
    {
      label: cleanTicker ? `Official Token (${cleanTicker})` : 'Official Token (Ticker revealed at launch)',
      role: 'Primary GROVIA ecosystem token on Robinhood Chain',
      address: published ? cfg.contractAddress : '',
      status: published ? 'LIVE' : 'PLANNED',
      limit: 'Limit: Zero hidden mint functions or stealth tax upgrades.'
    },
    {
      label: 'Grove Keeper Factory',
      role: 'Deploys one hard-capped keeper contract per Pons coin launch',
      address: '',
      status: 'PLANNED',
      limit: 'Limit: Cannot withdraw liquidity or bypass per-move cap storage.'
    },
    {
      label: 'Creator Fee Escrow',
      role: 'Receives swap creator fees and exposes live queryable balance',
      address: '',
      status: 'PLANNED',
      limit: 'Limit: Only the bound keeper contract can draw within its daily ceiling.'
    },
    {
      label: 'Stock Reserve Vault (NVDA / SPY)',
      role: 'Holds beacon-verified stock tokens acquired from creator fees',
      address: '',
      status: 'PLANNED',
      limit: 'Limit: Rejects look-alike stock tokens failing shared beacon bytecode verification.'
    },
    {
      label: 'Public Receipt Chain',
      role: 'Emits hash-chained SHA-256 execution logs for every keeper action',
      address: '',
      status: 'PLANNED',
      limit: 'Limit: Append-only event stream; past receipts cannot be edited or deleted.'
    }
  ];

  const tbody = document.getElementById('contracts-tbody');
  if (tbody) {
    tbody.innerHTML = rows
      .map((r, idx) => {
        const hasAddr = /^0x[a-fA-F0-9]{40}$/.test(r.address);
        return `
          <tr>
            <td>
              <strong>${r.label}</strong>
              <div style="font-size:12.5px;color:var(--grove-soft);margin-top:4px">${r.role}</div>
              <div class="mono" style="font-size:11px;color:var(--grove-quiet);margin-top:4px">${r.limit}</div>
            </td>
            <td class="mono" style="overflow-wrap:anywhere">
              ${hasAddr ? r.address : '<span style="color:var(--grove-quiet)">Published here at launch</span>'}
            </td>
            <td>
              <span class="status-tag" data-state="${r.status === 'LIVE' ? 'live' : 'planned'}">
                <span class="status-dot" aria-hidden="true"></span>${r.status}
              </span>
            </td>
            <td class="mono" id="bytecode-cell-${idx}" style="font-size:12px;color:var(--grove-soft)">
              ${hasAddr ? 'Checking eth_getCode...' : 'Awaiting launch address'}
            </td>
            <td>
              <button type="button" class="ca-copy-btn" data-copy-ca data-ca-value="${r.address}" ${hasAddr ? '' : 'disabled'}>
                ${hasAddr ? 'Copy CA' : 'Copy disabled'}
              </button>
            </td>
          </tr>
        `;
      })
      .join('');

    for (let i = 0; i < rows.length; i++) {
      if (/^0x[a-fA-F0-9]{40}$/.test(rows[i].address)) {
        const check = await checkBytecode(rows[i].address);
        const cell = document.getElementById(`bytecode-cell-${i}`);
        if (cell) cell.textContent = check.note;
      }
    }
  }
}

void bootContracts();
