# ShipGuard — AI Visual QA & Conversion Sentinel

Built for **Merry Shipmas 2026** (Main Challenge: **Linq · One Text Away** · Power-Ups: **Luxor Agent Cloud** + **Nebius Token Factory**).

Paste any live URL on the web (zero forced login wall) or text it over iMessage/SMS via Linq. ShipGuard launches a real Chromium browser inside **Luxor Agent Cloud** across Desktop (`1440×900`) and Mobile (`390×844`), measures real DOM overflow, tap targets, broken images, CTA fold visibility, and WCAG contrast, synthesizes designer-grade visual & conversion diagnostics via **Nebius Token Factory**, and outputs a 1-click **`VISUAL_DIFF.md`** fix contract for Cursor / Claude Code.

---

## Challenge Proof & Architecture

- **Linq · One Text Away (`$2,000` cash)**
  - Public companion page `/` + `GET /api/health` (HTTP `200`, zero forced login wall)
  - One-tap `sms:+1...?&body=START` CTA above the fold when `NEXT_PUBLIC_LINQ_PHONE` is set
  - Live online tester `POST /api/brain` + PII-redacted 5-turn mirror `GET /api/turns`
  - Production webhook `POST /api/linq/webhook` with Standard Webhooks (`whsec_`) 300s replay guard + server-side HMAC-SHA256 Merry Shipmas telemetry
- **Luxor Agent Cloud (`$400` cash)**
  - Real `@luxorai/sandbox` SDK execution in [`src/lib/luxor.ts`](src/lib/luxor.ts) using `LuxorSandbox.createAndWait(...)`, `session.writeFile(...)`, `session.exec(...)`, and `session.close()`
  - Persistent Chromium snapshot builder script in [`scripts/create-luxor-snapshot.mjs`](scripts/create-luxor-snapshot.mjs) using `client.createSnapshotAndWait(...)`
- **Nebius Token Factory (`$1,500` credits)**
  - Calls `https://api.tokenfactory.nebius.com/v1/chat/completions` with `NEBIUS_MODEL_ID` in [`src/lib/nebius.ts`](src/lib/nebius.ts)
  - Live runtime badge (`NebiusModelBadge`: `model | latency ms | tok/s`) in [`src/components/NebiusModelBadge.tsx`](src/components/NebiusModelBadge.tsx)

---

## Quick Start

```bash
cp .env.example .env.local
# Fill in LUXOR_API_KEY, NEBIUS_API_KEY, and optional LINQ_* keys
npm install
npm run dev
```

### Optional: Pre-bake Chromium into a Luxor Snapshot (<1s boot)

```bash
LUXOR_API_KEY=your_key npm run luxor:snapshot
# Copy the printed LUXOR_SNAPSHOT_ID into .env.local
```

### Verify Active Nebius Models

```bash
NEBIUS_API_KEY=your_key npm run nebius:check
```
