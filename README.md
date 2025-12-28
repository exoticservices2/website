# Enforcement Monitor — Local proxy

This repository contains a small Node.js proxy (`server.js`) and a simple frontend (`enforcement-monitor.html`) that together fetch and surface public signals related to enforcement activity on Reddit and Roblox status.

## Quick start

1. Install dependencies:

   npm install

2. Run tests and lint once:

   npm test
   npm run lint

3. Start the proxy server (defaults to port 3000):

   npm start

4. Open the monitor UI in your browser:

   http://localhost:3000/monitor

> Tip: Use `start.ps1` on Windows to run installation, tests, lint, and start the server and open the UI automatically.

## What it does
- Polls Reddit public endpoints (`/r/Roblox`, `/r/RobloxDev`) and searches recent posts for keywords like `ban`, `enforce`, `suspend`.
- Polls Roblox status incidents and reports recent incidents as an `officialUpdate`.
- Returns a compact JSON object at `/api/signals` with `redditCount`, `redditSpike`, `officialUpdate`, and details.

## Live data & fidelity
Yes — this service pulls live public data. It uses a simple keyword-based heuristic on recent posts (last 100 posts, 24-hour window) and a threshold to indicate potential "spikes". This is suitable for smoke detection but **not** a production-grade alerting system. Consider:

- Using authenticated Reddit API access for higher rate limits and reliability
- Storing historical baselines and using statistical anomaly detection
- Improving text matching and de-duplication

## Reverting temporary node_modules edits
Some `node_modules` files were cleaned of trailing commas to fix JSON/JSONC parse issues during development; backups (`*.bak`) were created. To restore original files, run:

```bash
npm run revert-node-baks
```

Or, remove and reinstall dependencies (recommended to fully revert):

```powershell
Remove-Item -Recurse -Force node_modules, package-lock.json
npm install
```

## Deployment notes
- This is a Node server and requires a Node host (Render, Fly, Heroku, Cloud Run, etc.). It cannot be hosted on GitHub Pages alone.
- Add an `engines.node` to `package.json` (already set to `>=18`) to indicate runtime requirements.
- Do not commit secrets. Use environment variables or a secret manager for private keys.

## License
MIT
