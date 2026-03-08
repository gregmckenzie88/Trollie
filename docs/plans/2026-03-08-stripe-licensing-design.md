# Stripe Licensing Integration Design

**Date:** 2026-03-08
**Status:** Approved
**Pricing:** $5 one-time purchase via Stripe Checkout

## Overview

Add a frictionless paid upgrade flow to Trollie. Free tier limits users to 3 tasks per track (already built, currently disabled). Paid tier unlocks unlimited tasks via a one-click purchase that auto-activates through a custom URL scheme.

## Payment Flow

1. User hits 3-task limit, sees existing upgrade prompt in TaskList
2. Clicks "Upgrade to full version"
3. App opens default browser to `https://www.trollie.site/api/checkout`
4. API route creates a Stripe Checkout session ($5, one-time) and redirects to Stripe
5. User pays on Stripe's hosted checkout page
6. Stripe redirects to `https://www.trollie.site/api/activate?session_id={CHECKOUT_SESSION_ID}`
7. Activate route verifies payment with Stripe API, signs a JWT activation token (Ed25519)
8. Redirects to `trollie://activate?token=<signed-jwt>`
9. Electron app catches deep link, validates JWT with bundled public key, stores token, unlocks instantly

## Electron App Changes

### Custom URL Scheme
- Register `trollie://` via `app.setAsDefaultProtocolClient('trollie')`
- Handle `open-url` event on macOS to catch `trollie://activate?token=xxx`

### LicenseService (new, main process)
- Reads/writes `license.json` in `app.getPath('userData')` (separate from SQLite DB so it survives DB resets)
- On startup: check if `license.json` exists and contains a valid signed token
- Verifies JWT signature using bundled Ed25519 public key -- fully offline, no network call
- Exposes status to renderer via IPC: `license:getStatus`, `license:activate`

### Renderer Changes
- Replace `ENABLE_FREE_TIER_LIMIT = false` with reactive state from `license:getStatus` IPC
- Wire "Upgrade to full version" click to `window.api.license.upgrade()` (opens browser)
- Listen for activation event to unlock UI without app restart

### Existing Code Reused
- TaskList.tsx free tier gating logic (limit check, upgrade prompt) -- already built
- App.tsx free tier guard in `handleAddTask` -- already built (commented out)

## trollie-landing API Routes

### GET /api/checkout
- Creates Stripe Checkout session (`mode: 'payment'`, $5)
- Sets `success_url` to `/api/activate?session_id={CHECKOUT_SESSION_ID}`
- Redirects to Stripe hosted checkout

### GET /api/activate
- Receives `session_id` from Stripe redirect
- Verifies payment via Stripe API (`payment_status === 'paid'`)
- Signs JWT with Ed25519 private key: `{ paymentId, activatedAt }`
- Redirects to `trollie://activate?token=<jwt>`
- On failure: redirects to error page

### Environment Variables (Vercel)
- `STRIPE_SECRET_KEY`
- `STRIPE_PRICE_ID`
- `LICENSE_SIGNING_KEY` (Ed25519 private key)

### New Dependencies
- `stripe` (Stripe Node SDK)
- `jose` (JWT library with Ed25519 support)

## Security

- Activate route always verifies payment with Stripe before signing -- URL alone can't forge tokens
- Ed25519 asymmetric signing: private key stays on Vercel, app only needs public key
- Each token contains unique payment ID
- No machine fingerprinting (not worth the complexity at $5 price point)

## New Dependencies

| Repo | Package | Purpose |
|------|---------|---------|
| trollie-landing | `stripe` | Stripe API |
| trollie-landing | `jose` | JWT signing |
| trolley (Electron) | None | Node.js `crypto` handles Ed25519 verification |
