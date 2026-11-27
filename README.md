# AURUM — Live Gold & Silver Bullion Terminal

A dark-luxury bullion web application that automatically syncs live **Gold (XAU)** and **Silver (XAG)** rates without manual daily updates. Supports **India Retail (IBJA — 141 Indian cities)**, **MCX Live Futures**, and **Global Spot (COMEX)** pricing, with interactive multi-interval charts, a purity/weight matrix, and a live valuation calculator.

## Features

- **Automatic Live Rate Sync**: Configurable auto-refresh (`15s`, `30s`, `60s`, or `Manual`) with a live countdown and manual sync trigger.
- **Three Market Modes (INR)**:
  - **India Retail (IBJA)**: Live city-wise 24K, 22K, 18K, 14K Gold and Silver rates across **141 Indian cities** with a searchable city selector.
  - **MCX Live Futures**: Live near-month MCX Gold & Silver futures contracts with expiry, high/low, previous close, and percentage change.
  - **Global Spot (COMEX)**: Raw international USD/oz spot rates converted across `INR`, `USD`, `AED`, `EUR`, `GBP`, and `SGD`.
- **Interactive Price Charts**: Area charts for Gold and Silver across `1D`, `1W`, `1M`, `3M`, `1Y`, and `5Y` intervals with period Open, High, Low, and Net Change stats.
- **Purity & Weight Matrix**: Instant rates for `1g`, `8g`, `10g`, and `1kg` across `24K`, `22K`, `18K`, `14K` Gold and `999`, `925` Silver.
- **Bullion Valuation Calculator**: Estimates total value from weight, unit (`g`, `10g`, `oz`, `kg`), purity, making/premium `%`, and tax/GST `%`.
- **Mobile Responsive**: Responsive layout with dark-obsidian & champagne-gold themed scrollbars.

## Tech Stack

- **Frontend**: React 19, Vite 6, Recharts, Lucide Icons
- **Backend (Local)**: Node.js + Express (`server/index.js`)
- **Serverless (Cloudflare Pages)**: Cloudflare Pages Functions (`functions/api/*`)

## Run Locally

```bash
npm install
npm run build
npm start
```

Open **http://localhost:3001** (or run `npm run dev` for Vite hot-reload on `http://localhost:5173` proxied to `http://localhost:3001`).

## Deploy to Cloudflare Pages (`*.pages.dev`)

This project includes `wrangler.toml` and serverless Pages Functions under `functions/api/` (`rates.js`, `history.js`, `health.js`).

**Option 1 — GitHub Integration:**
1. Push this repository to GitHub.
2. In **Cloudflare Dashboard → Workers & Pages → Create → Pages → Connect to Git**:
   - **Build command:** `npm run build`
   - **Build output directory:** `dist`

**Option 2 — Wrangler CLI:**
```bash
npm run build
npx wrangler pages deploy dist
```
