import { askConcierge } from '../core/apiClient';
import { PublicSiteConfig } from '../core/configState';
import { WalletState, formatShortAddress, groveWallet } from '../core/wallet';

export type ThemeChoice = 'system' | 'light' | 'dark';

const NAV_ITEMS = [
  { label: 'The Grove', href: '/#grove', match: '/' },
  { label: 'App', href: '/app', match: '/app' },
  { label: 'Keeper', href: '/#keeper', match: '#keeper' },
  { label: 'Receipts', href: '/#receipts', match: '#receipts' },
  { label: 'Contracts', href: '/contracts', match: '/contracts' },
  { label: 'Docs', href: '/docs', match: '/docs' }
];

export function leafRingSvg(): string {
  return `<img class="brand-mark" src="/logo-keeper-arch-192.png" alt="" aria-hidden="true" />`;
}

export function xIconSvg(): string {
  return `<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
  </svg>`;
}

export function githubIconSvg(): string {
  return `<svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path fill-rule="evenodd" clip-rule="evenodd" d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z"/>
  </svg>`;
}

export function walletIconSvg(): string {
  return `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <rect x="2.5" y="5.5" width="19" height="14" rx="2.5"/>
    <path d="M16 12.5h5.5"/>
    <circle cx="16.5" cy="12.5" r="1.2" fill="currentColor"/>
    <path d="M5.5 5.5V4.5A2 2 0 017.5 2.5h10"/>
  </svg>`;
}

/**
 * Shared Wallet Popover (SAYYN pattern for Robinhood Mainnet 4663 default + Testnet 46630 toggle)
 * Mounted once per document; opened by any [data-wallet-trigger] button in header or /app.
 */
export function mountWalletPopover() {
  if (document.getElementById('wallet-popover-root')) return;

  const root = document.createElement('div');
  root.id = 'wallet-popover-root';
  root.className = 'wallet-popover-backdrop';
  root.dataset.open = 'false';
  root.innerHTML = `
    <div class="wallet-popover" id="wallet-popover" role="dialog" aria-modal="true" aria-labelledby="wallet-pop-title">
      <div class="wallet-pop-head">
        <div>
          <strong id="wallet-pop-title">Robinhood Chain Wallet</strong>
          <span class="mono wallet-pop-sub">Read features stay open without a wallet</span>
        </div>
        <button type="button" class="wallet-pop-close" id="wallet-pop-close" aria-label="Close wallet menu">Esc</button>
      </div>

      <div class="wallet-net-block">
        <div class="wallet-net-label mono">
          <span>Target Network</span>
          <span id="wallet-net-id-tag">Chain 4663</span>
        </div>
        <div class="wallet-net-toggle" role="group" aria-label="Select Robinhood Chain network">
          <button type="button" class="wallet-net-btn" data-net-select="mainnet" aria-pressed="true">
            <span>Mainnet</span>
            <small class="mono">4663</small>
          </button>
          <button type="button" class="wallet-net-btn" data-net-select="testnet" aria-pressed="false">
            <span>Testnet</span>
            <small class="mono">46630</small>
          </button>
        </div>
      </div>

      <div class="wallet-wrong-net" id="wallet-wrong-net" hidden>
        <div class="mono" style="font-size:11.5px;color:var(--grove-ember)" id="wallet-wrong-net-msg">
          Wrong network detected.
        </div>
        <button type="button" class="wallet-switch-btn" id="wallet-switch-btn">Switch to Robinhood Chain</button>
      </div>

      <div class="wallet-connected-box" id="wallet-connected-box" hidden>
        <div class="wallet-addr-row">
          <div>
            <span class="mono" style="font-size:10.5px;color:var(--grove-quiet);text-transform:uppercase">Connected Address</span>
            <strong class="mono wallet-addr-val" id="wallet-addr-val">0x0000...0000</strong>
          </div>
          <span class="status-tag" id="wallet-chain-pill" data-state="live">4663</span>
        </div>
        <div class="wallet-conn-actions">
          <button type="button" class="wallet-sec-btn" id="wallet-copy-addr">Copy address</button>
          <button type="button" class="wallet-disconnect-btn" id="wallet-disconnect-btn">Disconnect</button>
        </div>
      </div>

      <div class="wallet-disconnected-box" id="wallet-disconnected-box">
        <button type="button" class="wallet-connect-primary" id="wallet-connect-action">
          ${walletIconSvg()}
          <span>Connect EVM Wallet</span>
        </button>
        <div class="wallet-chain-meta mono">
          <span>RPC: <span id="wallet-rpc-preview">rpc.robinhoodchain.com</span></span>
          <span>Explorer: <a id="wallet-explorer-preview" href="https://explorer.robinhoodchain.com" target="_blank" rel="noopener noreferrer">Open</a></span>
        </div>
      </div>

      <div class="wallet-notice mono" id="wallet-notice" aria-live="polite"></div>
    </div>
  `;
  document.body.appendChild(root);

  const closeBtn = document.getElementById('wallet-pop-close') as HTMLButtonElement;
  const connectBtn = document.getElementById('wallet-connect-action') as HTMLButtonElement;
  const switchBtn = document.getElementById('wallet-switch-btn') as HTMLButtonElement;
  const copyAddrBtn = document.getElementById('wallet-copy-addr') as HTMLButtonElement;
  const disconnectBtn = document.getElementById('wallet-disconnect-btn') as HTMLButtonElement;
  const wrongBox = document.getElementById('wallet-wrong-net') as HTMLElement;
  const wrongMsg = document.getElementById('wallet-wrong-net-msg') as HTMLElement;
  const connBox = document.getElementById('wallet-connected-box') as HTMLElement;
  const discBox = document.getElementById('wallet-disconnected-box') as HTMLElement;
  const addrVal = document.getElementById('wallet-addr-val') as HTMLElement;
  const chainPill = document.getElementById('wallet-chain-pill') as HTMLElement;
  const netIdTag = document.getElementById('wallet-net-id-tag') as HTMLElement;
  const rpcPrev = document.getElementById('wallet-rpc-preview') as HTMLElement;
  const expPrev = document.getElementById('wallet-explorer-preview') as HTMLAnchorElement;
  const noticeEl = document.getElementById('wallet-notice') as HTMLElement;

  let lastTrigger: HTMLElement | null = null;

  const setOpen = (open: boolean, trigger?: HTMLElement | null) => {
    root.dataset.open = open ? 'true' : 'false';
    document.querySelectorAll<HTMLElement>('[data-wallet-trigger]').forEach((el) => {
      el.setAttribute('aria-expanded', String(open));
    });
    if (open) {
      if (trigger) lastTrigger = trigger;
      closeBtn.focus();
    } else if (lastTrigger) {
      lastTrigger.focus();
      lastTrigger = null;
    }
  };

  document.addEventListener('click', (e) => {
    const trig = (e.target as HTMLElement)?.closest<HTMLElement>('[data-wallet-trigger]');
    if (trig) {
      e.preventDefault();
      const isOpen = root.dataset.open === 'true';
      setOpen(!isOpen, trig);
      return;
    }
    if (e.target === root && root.dataset.open === 'true') {
      setOpen(false);
    }
  });

  closeBtn.addEventListener('click', () => setOpen(false));
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && root.dataset.open === 'true') setOpen(false);
  });

  root.querySelectorAll<HTMLButtonElement>('[data-net-select]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const net = btn.dataset.netSelect === 'testnet' ? 'testnet' : 'mainnet';
      void groveWallet.setTargetNetwork(net);
    });
  });

  connectBtn.addEventListener('click', () => void groveWallet.connect());
  switchBtn.addEventListener('click', () => void groveWallet.switchToTargetNetwork());
  disconnectBtn.addEventListener('click', () => groveWallet.disconnect());

  copyAddrBtn.addEventListener('click', async () => {
    const addr = groveWallet.getState().address;
    if (!addr) return;
    try {
      await navigator.clipboard.writeText(addr);
      copyAddrBtn.textContent = 'Copied';
      window.setTimeout(() => {
        copyAddrBtn.textContent = 'Copy address';
      }, 1400);
    } catch {
      copyAddrBtn.textContent = 'Copy failed';
    }
  });

  const renderState = (st: WalletState) => {
    // Sync network toggle buttons
    root.querySelectorAll<HTMLButtonElement>('[data-net-select]').forEach((btn) => {
      btn.setAttribute('aria-pressed', String(btn.dataset.netSelect === st.targetNetwork));
    });
    netIdTag.textContent = `Chain ${st.targetChain.chainId}${st.targetChain.isTestnet ? ' (Testnet)' : ' (Default)'}`;
    rpcPrev.textContent = st.targetChain.rpcUrls[0].replace(/^https?:\/\//, '');
    expPrev.href = st.targetChain.explorerUrl;
    switchBtn.textContent = st.switching
      ? 'Switching...'
      : `Switch to ${st.targetChain.name} (${st.targetChain.chainId})`;
    switchBtn.disabled = st.switching;

    const connected = Boolean(st.address);
    connBox.hidden = !connected;
    discBox.hidden = connected;
    wrongBox.hidden = !st.wrongNetwork;

    if (st.wrongNetwork) {
      wrongMsg.textContent = `Wallet is on Chain ${st.walletChainId}. Switch to ${st.targetChain.name} (${st.targetChain.chainId}).`;
    }

    if (connected && st.address) {
      addrVal.textContent = formatShortAddress(st.address);
      addrVal.title = st.address;
      chainPill.dataset.state = st.wrongNetwork ? 'degraded' : 'live';
      chainPill.textContent = st.wrongNetwork
        ? `Chain ${st.walletChainId}`
        : `${st.targetChain.isTestnet ? 'Testnet' : 'Mainnet'} ${st.targetChain.chainId}`;
    }

    connectBtn.disabled = st.connecting;
    const span = connectBtn.querySelector('span');
    if (span) span.textContent = st.connecting ? 'Connecting...' : 'Connect EVM Wallet';

    noticeEl.textContent = st.notice || '';
    noticeEl.hidden = !st.notice;

    // Update all wallet trigger buttons page-wide
    document.querySelectorAll<HTMLButtonElement>('[data-wallet-trigger]').forEach((btn) => {
      const labelEl = btn.querySelector<HTMLElement>('[data-wallet-label]');
      const dotEl = btn.querySelector<HTMLElement>('[data-wallet-dot]');
      btn.dataset.walletState = st.wrongNetwork ? 'wrong' : connected ? 'connected' : 'disconnected';
      if (labelEl) {
        if (st.wrongNetwork) {
          labelEl.textContent = `Switch ${st.targetChain.chainId}`;
        } else if (connected && st.address) {
          labelEl.textContent = formatShortAddress(st.address);
        } else {
          labelEl.textContent = 'Connect Wallet';
        }
      }
      if (dotEl) {
        dotEl.style.display = connected ? 'inline-block' : 'none';
      }
    });
  };

  groveWallet.subscribe(renderState);
}

/**
 * Single Navigation System (Pattern #5 & Tell #3) reused across /, /contracts, /docs
 * - Connect Wallet button (Robinhood Mainnet 4663 default, Testnet 46630 toggle)
 * - GitHub and X icons from admin config single source (empty = hidden, zero hardcoded handle)
 * - Header CA slot deriving from config (empty = Published here at launch + ticker revealed at launch)
 * - Docs link stays; zero public Admin link anywhere
 */
export function renderNavigation(activePath: '/' | '/contracts' | '/docs') {
  const headerSlot = document.getElementById('site-header');
  if (headerSlot) {
    const navLinks = NAV_ITEMS.map((item) => {
      const current = item.match === activePath ? ' aria-current="page"' : '';
      return `<a href="${item.href}"${current}>${item.label}</a>`;
    }).join('');

    headerSlot.innerHTML = `
      <header class="masthead" id="masthead">
        <div class="masthead-brand-group">
          <a class="brand-link" href="/" aria-label="GROVIA Home">
            ${leafRingSvg()}
            <span>GROVIA</span>
          </a>
          <div class="header-ca-pill" id="header-ca-slot" role="region" aria-label="Official contract address status">
            <strong class="header-ca-val mono" data-config-ca data-ca-compact="true">Published here at launch</strong>
            <span class="header-ca-ticker mono" data-config-ticker-note>Ticker revealed at launch</span>
            <button type="button" class="header-ca-btn" data-copy-ca disabled>Copy disabled</button>
            <a class="header-ca-link" data-explorer-ca data-explorer-compact="true" data-hide-when-empty="true" href="/contracts" hidden>Explorer</a>
          </div>
        </div>
        <nav class="main-nav" aria-label="Primary navigation">
          ${navLinks}
        </nav>
        <button type="button" class="mobile-menu-btn" id="mobile-menu-open" aria-expanded="false" aria-controls="mobile-drawer">
          <span aria-hidden="true">&#9776;</span>
          <span>Menu</span>
        </button>
        <div class="masthead-actions">
          <a class="icon-btn social-icon-btn" data-social="github" target="_blank" rel="noopener noreferrer" aria-label="GROVIA GitHub" title="GitHub" hidden>
            ${githubIconSvg()}
          </a>
          <a class="icon-btn social-icon-btn" data-social="x" target="_blank" rel="noopener noreferrer" aria-label="GROVIA on X" title="X" hidden>
            ${xIconSvg()}
          </a>
          <button type="button" class="icon-btn" id="header-theme-btn" aria-label="Switch color theme" title="Switch color theme">
            <span aria-hidden="true" id="header-theme-icon">&#9788;</span>
          </button>
          <button type="button" class="nav-cta wallet-trigger-btn" id="header-wallet-btn" data-wallet-trigger="true" aria-expanded="false" aria-controls="wallet-popover">
            <span class="wallet-live-dot" data-wallet-dot aria-hidden="true" style="display:none"></span>
            ${walletIconSvg()}
            <span data-wallet-label>Connect Wallet</span>
          </button>
        </div>
      </header>

      <div class="mobile-drawer" id="mobile-drawer" data-open="false" role="dialog" aria-modal="true" aria-label="Site navigation">
        <button type="button" class="mobile-drawer-close" id="mobile-menu-close">Close</button>
        ${navLinks}
        <div class="mobile-drawer-ca">
          <span class="mono" style="font-size:11px;color:var(--grove-quiet);text-transform:uppercase" data-config-contract-label>OFFICIAL CONTRACT</span>
          <strong class="mono" style="font-size:12px;color:var(--grove-ink)" data-config-ca data-ca-compact="true">Published here at launch</strong>
          <span class="mono" style="font-size:11px;color:var(--grove-fruit)" data-config-ticker-note>Ticker revealed at launch</span>
          <div style="display:flex;gap:8px;margin-top:6px">
            <button type="button" class="mobile-ca-btn" data-copy-ca disabled>Copy disabled</button>
            <a class="mobile-ca-link" data-explorer-ca data-explorer-compact="true" href="/contracts">Anti-clone registry</a>
          </div>
        </div>
        <div class="mobile-drawer-socials">
          <a class="mobile-social-pill" data-social="github" data-social-text="true" target="_blank" rel="noopener noreferrer" hidden>GitHub</a>
          <a class="mobile-social-pill" data-social="x" data-social-text="true" target="_blank" rel="noopener noreferrer" hidden>X</a>
          <a class="mobile-social-pill" data-social="telegram" data-social-text="true" target="_blank" rel="noopener noreferrer" hidden>Telegram</a>
        </div>
        <button type="button" class="nav-cta mobile-drawer-wallet" data-wallet-trigger="true" aria-expanded="false">
          <span class="wallet-live-dot" data-wallet-dot aria-hidden="true" style="display:none"></span>
          ${walletIconSvg()}
          <span data-wallet-label>Connect Wallet</span>
        </button>
      </div>
    `;
  }

  const footerSlot = document.getElementById('site-footer-links');
  if (footerSlot) {
    footerSlot.innerHTML = `
      <div class="footer-band-row">
        <span class="footer-band-label">Grove Map</span>
        <nav class="footer-inline-links" aria-label="Grove sections">
          <a href="/#grove">The Canopy</a>
          <a href="/app">Keeper App</a>
          <a href="/#keeper">Keeper Moves</a>
          <a href="/#cycle">Grove Cycle</a>
          <a href="/#epoch">Quantum Epoch</a>
          <a href="/#predict">Hourly Forecast</a>
        </nav>
      </div>
      <div class="footer-band-row">
        <span class="footer-band-label">Audit &amp; Channels</span>
        <nav class="footer-inline-links" aria-label="Verification and channels">
          <a href="/#receipts">SHA-256 Receipts</a>
          <a href="/contracts">Anti-Clone Contracts</a>
          <a href="/contracts#changelog">Parameter Changelog</a>
          <a href="/docs">Protocol Docs</a>
          <a class="footer-social-link" data-social="github" target="_blank" rel="noopener noreferrer" hidden>
            ${githubIconSvg()}
            <span>GitHub</span>
          </a>
          <a class="footer-social-link" data-social="x" target="_blank" rel="noopener noreferrer" hidden>
            ${xIconSvg()}
            <span>X</span>
          </a>
          <a class="footer-social-link" data-social="telegram" data-social-text="true" target="_blank" rel="noopener noreferrer" hidden>Telegram</a>
        </nav>
      </div>
    `;
  }

  mountWalletPopover();

  // Masthead scroll solid background
  const masthead = document.getElementById('masthead');
  const onScroll = () => {
    const sc = window.scrollY > 12;
    masthead?.classList.toggle('scrolled', sc);
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  // Accessible mobile drawer (Escape + focus return)
  const openBtn = document.getElementById('mobile-menu-open');
  const closeBtn = document.getElementById('mobile-menu-close');
  const drawer = document.getElementById('mobile-drawer');
  const setOpen = (open: boolean) => {
    if (!drawer || !openBtn) return;
    drawer.dataset.open = open ? 'true' : 'false';
    openBtn.setAttribute('aria-expanded', String(open));
    if (open) closeBtn?.focus();
    else openBtn.focus();
  };
  openBtn?.addEventListener('click', () => setOpen(true));
  closeBtn?.addEventListener('click', () => setOpen(false));
  drawer?.querySelectorAll('a, button[data-wallet-trigger]').forEach((el) =>
    el.addEventListener('click', () => setOpen(false))
  );
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && drawer?.dataset.open === 'true') setOpen(false);
  });
}

/**
 * 3-Way Theme Engine (System / Light / Dark — verified in both modes, R-34)
 */
export function initThemeToggle(onThemeChanged?: () => void) {
  const saved = (localStorage.getItem('grovia-theme') as ThemeChoice | null) || 'dark';
  const mq = window.matchMedia('(prefers-color-scheme: light)');

  const resolve = (choice: ThemeChoice): 'light' | 'dark' => {
    if (choice === 'system') return mq.matches ? 'light' : 'dark';
    return choice;
  };

  let currentChoice: ThemeChoice = saved;

  const apply = (choice: ThemeChoice) => {
    currentChoice = choice;
    localStorage.setItem('grovia-theme', choice);
    const resolved = resolve(choice);
    document.documentElement.dataset.theme = resolved;

    const icon = document.getElementById('header-theme-icon');
    if (icon) icon.innerHTML = resolved === 'light' ? '&#9790;' : '&#9788;';

    document.querySelectorAll<HTMLButtonElement>('[data-theme-opt]').forEach((btn) => {
      btn.setAttribute('aria-pressed', String(btn.dataset.themeOpt === choice));
    });
    onThemeChanged?.();
  };

  document.getElementById('header-theme-btn')?.addEventListener('click', () => {
    const resolved = resolve(currentChoice);
    apply(resolved === 'dark' ? 'light' : 'dark');
  });

  document.querySelectorAll<HTMLButtonElement>('[data-theme-opt]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const opt = (btn.dataset.themeOpt as ThemeChoice) || 'dark';
      apply(opt);
    });
  });

  mq.addEventListener('change', () => {
    if (currentChoice === 'system') apply('system');
  });

  apply(saved);
}

/**
 * Copy-CA utility bound to config state
 */
export function initCopyButtons() {
  document.addEventListener('click', async (e) => {
    const target = (e.target as HTMLElement)?.closest<HTMLButtonElement>('[data-copy-ca]');
    if (!target || target.disabled) return;
    const val = target.dataset.caValue || '';
    if (!val) return;
    try {
      await navigator.clipboard.writeText(val);
      const prev = target.textContent;
      target.textContent = 'Copied';
      window.setTimeout(() => {
        target.textContent = prev || 'Copy CA';
      }, 1500);
    } catch {
      target.textContent = 'Select & copy';
    }
  });
}

/**
 * Grounded Grove Concierge Drawer
 * Strictly generic public wording ("Grove Concierge · Chain-grounded"), zero provider/model spill.
 */
export function mountConcierge(getConfig: () => PublicSiteConfig) {
  if (document.getElementById('concierge-root')) return;
  const wrap = document.createElement('div');
  wrap.id = 'concierge-root';
  wrap.innerHTML = `
    <button type="button" class="concierge-trigger" id="concierge-toggle" aria-expanded="false" aria-controls="concierge-panel">
      <span class="status-dot" style="color:#7ee0a4" aria-hidden="true"></span>
      <span>Grove Concierge</span>
    </button>
    <aside class="concierge-panel" id="concierge-panel" data-open="false" aria-label="Grove Concierge">
      <div class="concierge-head">
        <div>
          <strong style="font-size:14px;display:block">Grove Concierge</strong>
          <span class="mono" style="font-size:11px;color:var(--grove-quiet)">Chain-grounded guide · Never executes trades</span>
        </div>
        <button type="button" class="dialog-close" id="concierge-close" aria-label="Close concierge">Esc</button>
      </div>
      <div class="concierge-messages" id="concierge-messages" aria-live="polite">
        <div class="concierge-msg bot">Ask about creator fee escrow, NVDA/SPY stock reserve, hourly crowd forecasts, daily ANU Quantum Epochs, or how to verify a SHA-256 receipt.</div>
      </div>
      <div class="concierge-prompts">
        <button type="button" class="concierge-chip" data-c-prompt="How does the keeper use creator fees?">Fee loop</button>
        <button type="button" class="concierge-chip" data-c-prompt="When is the next daily ANU Quantum Epoch?">ANU Epoch</button>
        <button type="button" class="concierge-chip" data-c-prompt="How do I check the official contract address?">Anti-clone CA</button>
      </div>
      <form class="concierge-form" id="concierge-form">
        <label for="concierge-input" class="sr-only">Ask Grove Concierge</label>
        <input id="concierge-input" type="text" maxlength="280" placeholder="Ask about keeper rules or latest receipt..." autocomplete="off" required />
        <button type="submit" id="concierge-send">Ask</button>
      </form>
    </aside>
  `;
  document.body.appendChild(wrap);

  const toggle = document.getElementById('concierge-toggle') as HTMLButtonElement;
  const panel = document.getElementById('concierge-panel') as HTMLElement;
  const close = document.getElementById('concierge-close') as HTMLButtonElement;
  const form = document.getElementById('concierge-form') as HTMLFormElement;
  const input = document.getElementById('concierge-input') as HTMLInputElement;
  const list = document.getElementById('concierge-messages') as HTMLElement;
  const sendBtn = document.getElementById('concierge-send') as HTMLButtonElement;

  const setOpen = (open: boolean) => {
    panel.dataset.open = open ? 'true' : 'false';
    toggle.setAttribute('aria-expanded', String(open));
    if (open) input.focus();
  };

  toggle.addEventListener('click', () => setOpen(panel.dataset.open !== 'true'));
  close.addEventListener('click', () => {
    setOpen(false);
    toggle.focus();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && panel.dataset.open === 'true') {
      setOpen(false);
      toggle.focus();
    }
  });

  const appendMsg = (text: string, role: 'user' | 'bot') => {
    const div = document.createElement('div');
    div.className = `concierge-msg ${role}`;
    div.textContent = text;
    list.appendChild(div);
    list.scrollTop = list.scrollHeight;
    return div;
  };

  const submitQuestion = async (q: string) => {
    const trimmed = q.trim();
    if (!trimmed) return;
    appendMsg(trimmed, 'user');
    input.value = '';
    sendBtn.disabled = true;
    const pending = appendMsg('Checking latest grove state...', 'bot');
    const res = await askConcierge(trimmed);
    sendBtn.disabled = false;
    if (res.ok && res.reply) {
      pending.textContent = res.reply;
    } else {
      const cfg = getConfig();
      const tNote = cfg.ticker?.trim()
        ? `Official ticker is ${cfg.ticker.trim()};`
        : 'Official ticker will be revealed at launch;';
      pending.textContent =
        res.error || `Concierge is temporarily busy. ${tNote} check /contracts for verified addresses.`;
    }
  };

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    void submitQuestion(input.value);
  });

  wrap.querySelectorAll<HTMLButtonElement>('[data-c-prompt]').forEach((chip) => {
    chip.addEventListener('click', () => {
      void submitQuestion(chip.dataset.cPrompt || '');
    });
  });
}
