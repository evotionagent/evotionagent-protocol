# Evotion

**Agents built on Elysium, bound by an exit plan.**

[![Live site](https://img.shields.io/badge/live-evotionagent.xyz-02f897?style=flat-square&labelColor=0b1613)](https://evotionagent.xyz)

Evotion takes a market belief, checks it against live pool data, and writes the way out before it writes the way in. A watch loop then keeps re-reading the locked terms until the story breaks or the position closes.

- **Chain:** Elysium (chain ID `99901`, hex `0x1863d`, currency `HYPE`)
- **RPC:** https://rpc.elysium.kinetiq.xyz
- **Explorer:** https://explorer.elysium.kinetiq.xyz
- **Contract address:** `TBA` (not announced yet; the site shows a placeholder and wakes up the moment the address is stated)

## Overview

This repository holds the Evotion landing site and live market board. It is a static Vite build that deploys from `dist/`.

## Features

- Always-visible contract address slot with click-to-copy (inert until stated)
- Live Elysium market board: top ten pools by daily volume, ticker, skeletons, backoff, 60 s polling that pauses in hidden tabs
- Pinned own-token row driven by the contract record (brand-logo placeholder while absent)
- Register-driven facts: every chain value, address and link lives in `src/registry.js` with a `stated | absent | unconfirmed` state
- Motion system with full `prefers-reduced-motion` fallback

## Links

- Site: https://evotionagent.xyz
- Whitepaper: [docs/whitepaper.md](docs/whitepaper.md)
- X: not published yet
- GitHub: not published yet

## Develop

```bash
npm install
npm run dev      # local dev server
npm run build    # writes dist/
```

## License

MIT, see [LICENSE](LICENSE).
