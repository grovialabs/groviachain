import { ReceiptRecord } from './configState';

/**
 * True client-side Web Crypto SHA-256 verification (antislop-webcraft Pattern #11)
 */
export async function computeReceiptSha256(prevHash: string, payload: string): Promise<string> {
  const input = `${prevHash}|${payload}`;
  const bytes = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  const hex = Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
  return `0x${hex}`;
}

export async function verifyReceiptLocally(receipt: ReceiptRecord): Promise<{
  match: boolean;
  computed: string;
}> {
  const computed = await computeReceiptSha256(receipt.prevHash, receipt.payload);
  return {
    match: computed.toLowerCase() === receipt.hash.toLowerCase(),
    computed
  };
}

/**
 * Generates a downloadable Receipt Card PNG artifact client-side in GROVIA's visual language
 */
export function downloadReceiptCardPng(receipt: ReceiptRecord, verifiedHex: string) {
  const W = 960;
  const H = 540;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Deep Volcanic Loam background
  ctx.fillStyle = '#080c09';
  ctx.fillRect(0, 0, W, H);

  // Subtle dawn gradient wash
  const grad = ctx.createRadialGradient(740, 120, 40, 740, 120, 460);
  grad.addColorStop(0, 'rgba(227, 179, 76, 0.2)');
  grad.addColorStop(0.5, 'rgba(47, 125, 79, 0.14)');
  grad.addColorStop(1, 'transparent');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Outer framing rails
  ctx.strokeStyle = 'rgba(214, 229, 210, 0.22)';
  ctx.lineWidth = 1;
  ctx.strokeRect(32, 32, W - 64, H - 64);

  // Header
  ctx.fillStyle = '#e3b34c';
  ctx.font = '600 14px "Spline Sans Mono", monospace';
  ctx.fillText(`GROVIA RECEIPT #${String(receipt.id).padStart(4, '0')} · ${receipt.isSimulation ? 'SIMULATION' : 'LIVE CHAIN'}`, 60, 78);

  ctx.fillStyle = '#f2f5ef';
  ctx.font = '500 40px "Bricolage Grotesque", sans-serif';
  ctx.fillText(`${receipt.tree} · ${receipt.action}`, 60, 140);

  ctx.fillStyle = '#b8c4b6';
  ctx.font = '400 18px "Bricolage Grotesque", sans-serif';
  ctx.fillText(receipt.summary.slice(0, 78), 60, 182);

  // Data block
  ctx.fillStyle = 'rgba(15, 22, 17, 0.9)';
  ctx.fillRect(60, 220, W - 120, 210);
  ctx.strokeStyle = 'rgba(227, 179, 76, 0.35)';
  ctx.strokeRect(60, 220, W - 120, 210);

  const rows: [string, string][] = [
    ['AMOUNT / DELTA', receipt.amount],
    ['TIMESTAMP', receipt.timestamp],
    ['PREV HASH', receipt.prevHash],
    ['SHA-256 SEAL', verifiedHex]
  ];

  rows.forEach(([k, v], i) => {
    const y = 258 + i * 44;
    ctx.fillStyle = '#839184';
    ctx.font = '500 12px "Spline Sans Mono", monospace';
    ctx.fillText(k, 84, y);
    ctx.fillStyle = i === 3 ? '#7ee0a4' : '#f2f5ef';
    ctx.font = '400 13px "Spline Sans Mono", monospace';
    ctx.fillText(v.length > 68 ? `${v.slice(0, 68)}...` : v, 240, y);
  });

  ctx.fillStyle = '#7ee0a4';
  ctx.font = '500 13px "Spline Sans Mono", monospace';
  ctx.fillText('VERIFIED LOCALLY IN BROWSER VIA WEB CRYPTO SHA-256 · ROBINHOOD CHAIN', 60, 476);

  const link = document.createElement('a');
  link.download = `grovia-receipt-${receipt.id}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}
