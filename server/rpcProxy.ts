interface CacheEntry {
  expiresAt: number;
  value: unknown;
}

const ALLOWED_METHODS = new Set(['eth_getCode', 'eth_chainId', 'eth_blockNumber', 'eth_call']);
const cache = new Map<string, CacheEntry>();
const CACHE_TTL_MS = 15_000;

function getRpcUrls(targetChainId: number): string[] {
  if (targetChainId === 46630) {
    const raw = process.env.RPC_TESTNET_URLS || 'https://rpc.testnet.chain.robinhood.com';
    return raw.split(',').map((u) => u.trim()).filter(Boolean);
  }
  const raw = process.env.RPC_READ_URLS || 'https://rpc.robinhoodchain.com,https://rpc.testnet.chain.robinhood.com';
  return raw.split(',').map((u) => u.trim()).filter(Boolean);
}

async function rpcFetchOnce(url: string, method: string, params: unknown[]): Promise<unknown> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 7000);
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
      signal: controller.signal
    });
    if (res.status === 429 || res.status >= 500) {
      throw new Error(`RPC_RETRY_${res.status}`);
    }
    const json = (await res.json()) as { result?: unknown; error?: { message?: string } };
    if (json.error) throw new Error(json.error.message || 'RPC error');
    return json.result;
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * Single cached read-only /api/rpc proxy (Pattern #18)
 * - 15s TTL cache
 * - Supports Robinhood Mainnet 4663 (default) and Testnet 46630
 * - Asserts expected Robinhood Chain ID before returning results
 */
export async function handleCachedRpc(
  method: string,
  params: unknown[],
  requestedChainId?: number
): Promise<{
  ok: boolean;
  chainId: number;
  result?: unknown;
  cached?: boolean;
  error?: string;
}> {
  const expectedChainId = requestedChainId === 46630 ? 46630 : Number(process.env.ROBINHOOD_CHAIN_ID || 4663);
  if (!ALLOWED_METHODS.has(method)) {
    return { ok: false, chainId: expectedChainId, error: 'Method not permitted on read proxy' };
  }

  const key = JSON.stringify([expectedChainId, method, params]);
  const hit = cache.get(key);
  if (hit && hit.expiresAt > Date.now()) {
    return { ok: true, chainId: expectedChainId, result: hit.value, cached: true };
  }

  const urls = getRpcUrls(expectedChainId);
  for (const url of urls) {
    try {
      const chainHex = String(await rpcFetchOnce(url, 'eth_chainId', []));
      const actualChainId = parseInt(chainHex, 16);
      if (actualChainId !== expectedChainId) {
        continue;
      }
      const result = method === 'eth_chainId' ? chainHex : await rpcFetchOnce(url, method, params);
      cache.set(key, { value: result, expiresAt: Date.now() + CACHE_TTL_MS });
      return { ok: true, chainId: actualChainId, result, cached: false };
    } catch {
      // Try next fallback endpoint
    }
  }

  return {
    ok: false,
    chainId: expectedChainId,
    error: `Chain ${expectedChainId} RPC unavailable; displaying cached/config state`
  };
}
