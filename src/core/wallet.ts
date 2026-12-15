/**
 * GROVIA Wallet Controller (SAYYN Pattern for Robinhood Chain)
 * - Default network: Robinhood Chain Mainnet (4663 / 0x1237)
 * - Separate toggle: Robinhood Chain Testnet (46630 / 0xB626)
 * - Wrong network detected -> directs user to switch with wallet_switchEthereumChain / wallet_addEthereumChain
 * - Connected -> short address + copy + disconnect
 * - All read & verification features stay open without a wallet
 */

export interface ChainSpec {
  chainId: number;
  chainIdHex: string;
  name: string;
  shortName: string;
  rpcUrls: string[];
  explorerUrl: string;
  nativeCurrency: { name: string; symbol: string; decimals: number };
  isTestnet: boolean;
}

export const ROBINHOOD_MAINNET: ChainSpec = {
  chainId: 4663,
  chainIdHex: '0x1237',
  name: 'Robinhood Chain',
  shortName: 'Mainnet 4663',
  rpcUrls: ['https://rpc.robinhoodchain.com'],
  explorerUrl: 'https://explorer.robinhoodchain.com',
  nativeCurrency: { name: 'Ether', symbol: 'ETH', decimals: 18 },
  isTestnet: false
};

export const ROBINHOOD_TESTNET: ChainSpec = {
  chainId: 46630,
  chainIdHex: '0xb626',
  name: 'Robinhood Chain Testnet',
  shortName: 'Testnet 46630',
  rpcUrls: ['https://rpc.testnet.chain.robinhood.com'],
  explorerUrl: 'https://explorer.testnet.chain.robinhood.com',
  nativeCurrency: { name: 'Ether', symbol: 'ETH', decimals: 18 },
  isTestnet: true
};

export type TargetNetworkKey = 'mainnet' | 'testnet';

export interface WalletState {
  address: string | null;
  walletChainId: number | null;
  targetNetwork: TargetNetworkKey;
  targetChain: ChainSpec;
  wrongNetwork: boolean;
  connecting: boolean;
  switching: boolean;
  hasProvider: boolean;
  notice: string;
}

interface Eip1193Provider {
  request: (args: { method: string; params?: unknown[] }) => Promise<unknown>;
  on?: (event: string, listener: (...args: unknown[]) => void) => void;
  removeListener?: (event: string, listener: (...args: unknown[]) => void) => void;
}

declare global {
  interface Window {
    ethereum?: Eip1193Provider;
  }
}

const STORAGE_NET_KEY = 'grovia-target-network';

function getProvider(): Eip1193Provider | null {
  return typeof window !== 'undefined' && window.ethereum ? window.ethereum : null;
}

export function formatShortAddress(addr: string): string {
  if (!addr || addr.length < 10) return addr;
  return `${addr.slice(0, 6)}...${addr.slice(-4)}`;
}

class GroveWalletController {
  private listeners = new Set<(state: WalletState) => void>();
  private state: WalletState;
  private boundProvider = false;

  constructor() {
    const savedNet =
      typeof localStorage !== 'undefined' && localStorage.getItem(STORAGE_NET_KEY) === 'testnet'
        ? 'testnet'
        : 'mainnet';
    const targetChain = savedNet === 'testnet' ? ROBINHOOD_TESTNET : ROBINHOOD_MAINNET;
    this.state = {
      address: null,
      walletChainId: null,
      targetNetwork: savedNet,
      targetChain,
      wrongNetwork: false,
      connecting: false,
      switching: false,
      hasProvider: Boolean(getProvider()),
      notice: ''
    };
    this.bindProviderEvents();
  }

  private bindProviderEvents() {
    if (this.boundProvider) return;
    const eth = getProvider();
    if (!eth?.on) return;
    this.boundProvider = true;

    eth.on('accountsChanged', (accs: unknown) => {
      const list = Array.isArray(accs) ? (accs as string[]) : [];
      const nextAddr = list[0] || null;
      this.patch({
        address: nextAddr,
        wrongNetwork: nextAddr !== null && this.state.walletChainId !== null && this.state.walletChainId !== this.state.targetChain.chainId,
        notice: nextAddr ? '' : 'Wallet disconnected. Read features stay open.'
      });
    });

    eth.on('chainChanged', (chainHex: unknown) => {
      const cid = typeof chainHex === 'string' ? parseInt(chainHex, 16) : Number(chainHex);
      const validCid = Number.isFinite(cid) && cid > 0 ? cid : null;
      this.patch({
        walletChainId: validCid,
        wrongNetwork: this.state.address !== null && validCid !== null && validCid !== this.state.targetChain.chainId,
        notice:
          this.state.address && validCid && validCid !== this.state.targetChain.chainId
            ? `Wallet is on Chain ${validCid}. Switch to ${this.state.targetChain.name} (${this.state.targetChain.chainId}).`
            : ''
      });
    });
  }

  private patch(partial: Partial<WalletState>) {
    this.state = {
      ...this.state,
      ...partial,
      hasProvider: Boolean(getProvider())
    };
    this.listeners.forEach((fn) => fn(this.state));
  }

  public getState(): WalletState {
    return this.state;
  }

  public subscribe(fn: (state: WalletState) => void): () => void {
    this.listeners.add(fn);
    fn(this.state);
    return () => this.listeners.delete(fn);
  }

  public async setTargetNetwork(net: TargetNetworkKey) {
    const targetChain = net === 'testnet' ? ROBINHOOD_TESTNET : ROBINHOOD_MAINNET;
    try {
      localStorage.setItem(STORAGE_NET_KEY, net);
    } catch {
      // ignore storage errors
    }

    const wrong =
      this.state.address !== null &&
      this.state.walletChainId !== null &&
      this.state.walletChainId !== targetChain.chainId;

    this.patch({
      targetNetwork: net,
      targetChain,
      wrongNetwork: wrong,
      notice: wrong
        ? `Target set to ${targetChain.name} (${targetChain.chainId}). Click Switch Network to align your wallet.`
        : `Selected ${targetChain.name} (Chain ${targetChain.chainId}).`
    });
  }

  public async connect(): Promise<void> {
    this.bindProviderEvents();
    const eth = getProvider();
    if (!eth) {
      this.patch({
        hasProvider: false,
        notice: 'No EVM wallet extension detected. Install MetaMask or Rabby to sign; all read features remain open without a wallet.'
      });
      return;
    }

    this.patch({ connecting: true, notice: 'Requesting wallet approval...' });
    try {
      const accounts = (await eth.request({ method: 'eth_requestAccounts' })) as string[];
      const address = Array.isArray(accounts) && accounts[0] ? accounts[0] : null;
      const chainHex = (await eth.request({ method: 'eth_chainId' })) as string;
      const walletChainId = parseInt(String(chainHex || '0x0'), 16) || null;
      const wrong = Boolean(address && walletChainId && walletChainId !== this.state.targetChain.chainId);

      this.patch({
        address,
        walletChainId,
        wrongNetwork: wrong,
        connecting: false,
        notice: wrong
          ? `Connected on Chain ${walletChainId}. Switch to ${this.state.targetChain.name} (${this.state.targetChain.chainId}).`
          : address
            ? `Connected to ${this.state.targetChain.name} (${this.state.targetChain.chainId}).`
            : 'No account returned.'
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Wallet request dismissed.';
      this.patch({
        connecting: false,
        notice: msg.length > 90 ? 'Wallet connection cancelled.' : msg
      });
    }
  }

  public async switchToTargetNetwork(): Promise<void> {
    const eth = getProvider();
    if (!eth) {
      this.patch({ notice: 'No EVM wallet detected to switch networks.' });
      return;
    }
    const spec = this.state.targetChain;
    this.patch({ switching: true, notice: `Switching wallet to ${spec.name} (${spec.chainId})...` });
    try {
      await eth.request({
        method: 'wallet_switchEthereumChain',
        params: [{ chainId: spec.chainIdHex }]
      });
      this.patch({
        walletChainId: spec.chainId,
        wrongNetwork: false,
        switching: false,
        notice: `Active on ${spec.name} (${spec.chainId}).`
      });
    } catch (err: unknown) {
      const code = (err as { code?: number })?.code;
      if (code === 4902) {
        try {
          await eth.request({
            method: 'wallet_addEthereumChain',
            params: [
              {
                chainId: spec.chainIdHex,
                chainName: spec.name,
                nativeCurrency: spec.nativeCurrency,
                rpcUrls: spec.rpcUrls,
                blockExplorerUrls: [spec.explorerUrl]
              }
            ]
          });
          this.patch({
            walletChainId: spec.chainId,
            wrongNetwork: false,
            switching: false,
            notice: `Added and switched to ${spec.name} (${spec.chainId}).`
          });
          return;
        } catch {
          this.patch({
            switching: false,
            notice: `Could not add ${spec.name} (${spec.chainId}). Approve in your wallet.`
          });
          return;
        }
      }
      this.patch({
        switching: false,
        notice: `Switch rejected. Manually select ${spec.name} (Chain ${spec.chainId}).`
      });
    }
  }

  public disconnect() {
    this.patch({
      address: null,
      walletChainId: null,
      wrongNetwork: false,
      connecting: false,
      switching: false,
      notice: 'Wallet disconnected. All read features stay open.'
    });
  }
}

export const groveWallet = new GroveWalletController();
