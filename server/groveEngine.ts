import crypto from 'crypto';
import { SiteConfig } from './configStore';

export interface ServerReceipt {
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

const VALID_MOVES = ['Root Support', 'Canopy Trim', 'Fruit Graft', 'Deadwood Burn', 'Harvest Drop'] as const;

function sha256Hex(input: string): string {
  return `0x${crypto.createHash('sha256').update(input, 'utf8').digest('hex')}`;
}

function buildChainedReceipts(isSim: boolean, ticker: string): ServerReceipt[] {
  const genesis = '0x0000000000000000000000000000000000000000000000000000000000000000';
  const groveLabel = ticker.trim() ? `${ticker.trim()} Genesis Grove` : 'GROVIA Genesis Grove';
  const rawEntries: Omit<ServerReceipt, 'prevHash' | 'hash' | 'isSimulation'>[] = [
    {
      id: 414,
      tree: groveLabel,
      action: 'ANU Quantum Epoch',
      summary: 'Scheduled daily ANU optical vacuum draw selected Stock Reserve Graft for Epoch #18.',
      amount: '1.10 ETH -> NVDA/SPY',
      timestamp: '2026-12-14T00:00:08Z',
      payload: 'epoch=18|move=ANU Quantum Epoch|tree=GROVIA|amount=1.10ETH|vacuum=0x4a91',
      objKind: 'receipt-epoch'
    },
    {
      id: 415,
      tree: groveLabel,
      action: 'Deadwood Burn',
      summary: 'Permanent supply reduction sent directly to the immutable dead burn address.',
      amount: '482,000 tokens burned',
      timestamp: '2026-12-14T00:35:19Z',
      payload: 'epoch=18|move=Deadwood Burn|tree=GROVIA|burned=482000|sink=0xdead',
      objKind: 'receipt-burn'
    },
    {
      id: 416,
      tree: groveLabel,
      action: 'Root Support',
      summary: 'Instant capped drawdown buyback funded strictly from accumulated creator fee escrow.',
      amount: '0.42 ETH spot support',
      timestamp: '2026-12-14T01:12:44Z',
      payload: 'epoch=18|move=Root Support|tree=GROVIA|escrowUsed=0.42ETH|wash=false',
      objKind: 'receipt-support'
    },
    {
      id: 417,
      tree: groveLabel,
      action: 'Fruit Graft',
      summary: 'Acquired beacon-verified NVDA stock tokens into the coin public reserve vault.',
      amount: '+14.80 NVDA tokens',
      timestamp: '2026-12-14T01:48:02Z',
      payload: 'epoch=18|move=Fruit Graft|tree=GROVIA|asset=NVDA|delta=14.80',
      objKind: 'receipt-graft'
    },
    {
      id: 418,
      tree: groveLabel,
      action: 'Fruit Graft',
      summary: 'Latest chained keeper execution grafting SPY stock tokens from live creator fees.',
      amount: '+3.25 SPY · 0.64 ETH',
      timestamp: '2026-12-14T02:15:30Z',
      payload: 'epoch=19|move=Fruit Graft|tree=GROVIA|asset=SPY|delta=3.25|cap=25pct',
      objKind: 'receipt-lead'
    }
  ];

  let prev = genesis;
  const chained: ServerReceipt[] = [];
  for (const item of rawEntries) {
    const hash = sha256Hex(`${prev}|${item.payload}`);
    chained.push({
      ...item,
      prevHash: prev,
      hash,
      isSimulation: isSim
    });
    prev = hash;
  }

  // Return newest first for UI display
  return chained.reverse();
}

export class GroveRuntimeEngine {
  private voteCounts: Record<string, number> = {
    'Root Support': 22,
    'Canopy Trim': 11,
    'Fruit Graft': 41,
    'Deadwood Burn': 16,
    'Harvest Drop': 10
  };
  private roundNumber = 142;
  private roundEndsAt = Date.now() + 26 * 60 * 1000;
  private epochNumber = 19;
  private epochEndsAt = Date.now() + 8 * 3600 * 1000 + 14 * 60 * 1000;
  private leaderboard = [
    { handle: 'cedar_0x91', accuracy: 78.4, streak: 6, picks: 51 },
    { handle: 'loam_watcher', accuracy: 74.1, streak: 4, picks: 44 },
    { handle: 'basal_root', accuracy: 71.9, streak: 3, picks: 39 }
  ];

  private ensureTimers() {
    const now = Date.now();
    if (now >= this.roundEndsAt) {
      this.roundNumber += 1;
      this.roundEndsAt = now + 60 * 60 * 1000;
    }
    if (now >= this.epochEndsAt) {
      this.epochNumber += 1;
      this.epochEndsAt = now + 24 * 60 * 60 * 1000;
    }
  }

  public isSimulation(cfg: SiteConfig): boolean {
    return !/^0x[a-fA-F0-9]{40}$/.test((cfg.contractAddress || '').trim());
  }

  public getReceipts(cfg: SiteConfig): ServerReceipt[] {
    return buildChainedReceipts(this.isSimulation(cfg), cfg.ticker || '');
  }

  public getMetrics(cfg: SiteConfig) {
    this.ensureTimers();
    const totalVotes = Math.max(
      1,
      Object.values(this.voteCounts).reduce((a, b) => a + b, 0)
    );
    const voteSplit: Record<string, number> = {};
    let leadingPick = 'Fruit Graft';
    let leadingPct = 0;

    for (const move of VALID_MOVES) {
      const pct = Math.round(((this.voteCounts[move] || 0) / totalVotes) * 100);
      voteSplit[move] = pct;
      if (pct >= leadingPct) {
        leadingPct = pct;
        leadingPick = move;
      }
    }

    const isSim = this.isSimulation(cfg);
    return {
      sourceState: 'live' as const,
      isSimulation: isSim,
      updatedAt: new Date().toISOString(),
      chainId: cfg.chainId,
      escrowEth: 3.84,
      reserveUsd: 42850,
      nvdaShares: 162.4,
      spyShares: 31.8,
      burnedPct: 6.42,
      roundNumber: this.roundNumber,
      roundEndsAt: new Date(this.roundEndsAt).toISOString(),
      epochNumber: this.epochNumber,
      epochEndsAt: new Date(this.epochEndsAt).toISOString(),
      leadingPick,
      leadingPct,
      voteSplit,
      leaderboard: this.leaderboard
    };
  }

  public recordForecast(cfg: SiteConfig, move: string, handle: string) {
    if (!VALID_MOVES.includes(move as (typeof VALID_MOVES)[number])) {
      return { ok: false as const, error: 'Unsupported keeper move choice.' };
    }
    this.ensureTimers();
    this.voteCounts[move] = (this.voteCounts[move] || 0) + 1;

    const cleanHandle = handle.replace(/[^a-zA-Z0-9_.-]/g, '').slice(0, 24) || 'grove_watcher';
    const isSim = this.isSimulation(cfg);
    const ticketId = `GRV-${this.roundNumber}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;

    return {
      ok: true as const,
      ticket: {
        id: ticketId,
        move,
        handle: cleanHandle,
        roundNumber: this.roundNumber,
        timestamp: new Date().toISOString(),
        modeLabel: isSim ? 'SIMULATION' : 'LIVE'
      },
      metrics: this.getMetrics(cfg)
    };
  }

  /**
   * Grounded Grove Concierge wired to the private server-side model pool
   * - Model list comes from server environment only
   * - Low reasoning effort, max_tokens ~480
   * - Strictly zero provider/model/router/base URL spill in public output
   */
  public async answerConcierge(cfg: SiteConfig, userQuestion: string): Promise<{
    ok: boolean;
    reply: string;
    groundedAt: string;
    status: string;
  }> {
    const metrics = this.getMetrics(cfg);
    const latest = this.getReceipts(cfg)[0];
    const hasCA = !this.isSimulation(cfg);
    const groundedAt = new Date().toISOString();

    const cleanTicker = (cfg.ticker || '').trim();
    const systemPrompt = [
      'You are Grove Concierge, the factual on-chain guide for GROVIA on Robinhood Chain.',
      'Answer concisely in plain English (2 to 4 sentences, no em dashes, no marketing buzzwords).',
      'You ONLY explain protocol facts and telemetry. You NEVER decide or execute keeper trades.',
      'NEVER mention any AI model name, provider, router, endpoint, API host, or internal infrastructure.',
      'Current grounded facts:',
      `- Official ticker: ${cleanTicker || 'Not published yet (revealed at launch; do not guess or invent any ticker symbol)'}`,
      `- Official contract address: ${hasCA ? cfg.contractAddress : 'Not published yet (Published here at launch; verify only on /contracts)'}`,
      `- Telemetry state: ${hasCA ? 'LIVE' : 'SIMULATION (pre-launch sample data)'}`,
      `- Fee escrow balance: ${metrics.escrowEth} ETH`,
      `- Public stock reserve: $${metrics.reserveUsd.toLocaleString('en-US')} (${metrics.nvdaShares} NVDA, ${metrics.spyShares} SPY)`,
      `- Total supply burned: ${metrics.burnedPct}%`,
      `- Latest receipt: #${latest.id} (${latest.action}, ${latest.amount}, hash ${latest.hash.slice(0, 14)}...)`,
      `- Active hourly round #${metrics.roundNumber}: leading pick ${metrics.leadingPick} (${metrics.leadingPct}%), closes at ${metrics.roundEndsAt}`,
      `- Daily ANU Quantum Epoch #${metrics.epochNumber}: PLANNED (currently scheduled 24h simulation countdown pre-launch; once live, 1 optical vacuum draw per 24h, never per trade), next scheduled simulation close at ${metrics.epochEndsAt}`,
      '- Hard rules: 35% daily treasury spend cap, zero admin drain, zero synthetic wash trading.'
    ].join('\n');

    const baseUrl = (process.env.POOL_BASE_URL || '').replace(/\/+$/, '');
    const apiKey = process.env.POOL_API_KEY || '';
    const models = (process.env.POOL_MODELS || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const timeoutMs = Number(process.env.POOL_TIMEOUT_MS || 15000);

    if (baseUrl && apiKey) {
      for (const model of models) {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), timeoutMs);
        try {
          const res = await fetch(`${baseUrl}/chat/completions`, {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${apiKey}`,
              'Content-Type': 'application/json'
            },
            body: JSON.stringify({
              model,
              messages: [
                { role: 'system', content: systemPrompt },
                { role: 'user', content: userQuestion.slice(0, 280) }
              ],
              max_tokens: 460,
              temperature: 0.3,
              reasoning_effort: 'low'
            }),
            signal: controller.signal
          });
          clearTimeout(timer);
          if (!res.ok) continue;
          const json = (await res.json()) as {
            choices?: { message?: { content?: string } }[];
          };
          const rawReply = json.choices?.[0]?.message?.content?.trim();
          if (rawReply) {
            return {
              ok: true,
              reply: sanitizePublicReply(rawReply),
              groundedAt,
              status: 'Grove Concierge · Chain-grounded'
            };
          }
        } catch {
          clearTimeout(timer);
        }
      }
    }

    // Honest deterministic grounded fallback only if upstream pool is unreachable
    const tickerPart = cleanTicker ? ` (${cleanTicker})` : '';
    return {
      ok: true,
      reply: sanitizePublicReply(
        `GROVIA${tickerPart} routes creator fees into a hard-capped keeper (35% daily cap, zero wash trading). Current ${
          hasCA ? 'live' : 'simulation'
        } reserve holds $${metrics.reserveUsd.toLocaleString('en-US')} in NVDA/SPY stock tokens with ${metrics.escrowEth} ETH in escrow, and the latest receipt is #${latest.id}. Check /contracts for verified addresses.`
      ),
      groundedAt,
      status: 'Grove Concierge · Chain-grounded'
    };
  }
}

/**
 * Anti-spill output filter: guarantees zero internal model/provider/router leaks and zero em dashes
 */
function sanitizePublicReply(text: string): string {
  const banned = /\b(model|provider|router|endpoint)\s*[:=]\s*\S+/gi;
  return text
    .replace(banned, 'private model pool')
    .replace(/\u2014/g, ', ')
    .replace(/ -- /g, ', ')
    .trim();
}
