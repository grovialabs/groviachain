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
| Keeper trading, escrow, stock reserve, burns, gifts | Simulation, labelled in the UI |
| Keeper Factory and on-chain contracts | Planned, see [groviachain-core](https://github.com/groviachain/groviachain-core) |
| Daily ANU Quantum Epoch | Planned, simulation countdown today |
| Token | Not launched. No official contract address exists yet |

Any address claiming to be GROVIA before the official announcement on the
contracts page is not GROVIA.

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

Stack: TypeScript, Vite, Three.js, GSAP, Express. Public copy is English;
simulation data is always labelled `SIMULATION` in place.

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
