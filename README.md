# GROVIA

**A living keeper for every coin.**

GROVIA pairs every launched coin with a living, hard-capped keeper. Creator
fees flow into a dedicated escrow and the keeper tends the coin in public:
supporting dips, trimming rallies, grafting verified stock tokens into a
reserve, burning supply, and dropping holder gifts. Every move is sealed in
an append-only SHA-256 receipt chain that anyone can verify in the browser.
The crowd forecasts each move before it happens, and once a day a scheduled
Quantum Epoch lets one optical vacuum measurement select the macro move.

No wash trading. No admin drain. Hard caps on every move.

## Status, honestly

| Surface | State |
| --- | --- |
| Website, app shell, docs, contracts page | Live |
| Grove Concierge (grounded guide, never trades) | Live |
| Receipt hash verification in browser | Live |
| Wallet connect (Robinhood Chain mainnet + testnet) | Live |
| Keeper Factory and Genesis Keeper contracts | Live on Robinhood Chain mainnet (4663), source verified; see [groviachain-core](https://github.com/grovialabs/groviachain-core) |
| On-chain receipt feed | Live, reads keeper `Receipt` events from mainnet and verifies the hash chain; awaiting the first epoch, so the count is honestly still 0 |
| Keeper trading moves (support, trim, stock, burn, gifts) | Contracts live, first real-fee epoch not yet executed |
| Daily ANU Quantum Epoch | Planned |
| Token | Not launched. No official token contract address exists yet |

Any token claiming to be GROVIA before the official announcement on the
[contracts page](https://groviachain.xyz/contracts) is not GROVIA. The
contracts page is the single source of truth for official addresses.

## How it works

1. **Plant.** A coin launches and receives its own keeper with a name,
   level, mood, and public history.
2. **Feed.** Creator fees route into the keeper escrow, never a private
   wallet.
3. **Forecast.** Spectators predict the next move: Support, Return, Burn,
   Buy stock, or Drop. Rounds close hourly.
4. **Tend.** The keeper acts within hard caps, at most 35% of treasury per
   day, and seals a receipt for every action.
5. **Epoch.** Once daily, a scheduled quantum measurement selects the macro
   move. Ordinary moves never wait on it.

## Develop

```bash
npm install
cp .env.example .env   # fill server-side values locally, never commit them
npm run dev
npm run build
```

Stack: TypeScript, Vite, Three.js, GSAP, Express. Public copy is English.
Live surfaces read real mainnet data; the only projection left in the UI is
the Plant slider, labelled `LOCAL PROJECTION` in place.

## Repository map

- `index.html`, `app/`, `contracts.html`, `docs.html` - page entries
- `src/` - landing, app, wallet, receipt verification, motion, 3D grove
- `server/` - API, site config store, concierge, RPC read proxy, admin
- `public/` - fonts, artwork, models, Keeper Arch logo and favicons

## Security

See [SECURITY.md](SECURITY.md). Secrets live only in server environment
variables. The concierge explains facts and telemetry; it never decides or
executes trades.

## License

MIT, see [LICENSE](LICENSE).
