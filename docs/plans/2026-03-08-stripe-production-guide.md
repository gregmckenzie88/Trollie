# Stripe Licensing -- Production Setup Guide

**Date:** 2026-03-08

## What Was Built

Frictionless $5 one-time upgrade flow for Trollie:

1. Free tier limits users to 3 tasks per track
2. "Upgrade to full version" link opens Stripe Checkout in browser
3. After payment, Stripe redirects to trollie.site API route
4. API route signs a JWT activation token (Ed25519) and redirects to `trollie://activate?token=xxx`
5. Electron app catches the deep link, validates the token offline, unlocks unlimited tasks

## Files Changed

### trolley repo (Electron app)

| File | Change |
|------|--------|
| `resources/license/public.pem` | New -- Ed25519 public key (bundled with app) |
| `resources/license/private.pem` | New -- Ed25519 private key (LOCAL ONLY, gitignored) |
| `.gitignore` | Updated -- excludes private key |
| `src/main/services/license.service.ts` | New -- offline JWT verification, license persistence |
| `src/main/ipc/license.handlers.ts` | New -- IPC handlers for license status/activate/upgrade |
| `src/shared/ipc.ts` | Modified -- added LICENSE_CHANNELS |
| `src/main/index.ts` | Modified -- deep link registration, license service wiring |
| `src/preload/index.ts` | Modified -- license API bridge to renderer |
| `src/preload/index.d.ts` | Modified -- license type declarations |
| `src/renderer/src/components/TaskList.tsx` | Modified -- prop-driven free tier gating |
| `src/renderer/src/App.tsx` | Modified -- license state, upgrade handler |

### trollie-landing repo (Next.js on Vercel)

| File | Change |
|------|--------|
| `package.json` | Modified -- added `stripe`, `jose` |
| `src/app/api/checkout/route.ts` | New -- creates Stripe Checkout session |
| `src/app/api/activate/route.ts` | New -- verifies payment, signs JWT, deep link redirect |

## Vercel Environment Variables

Set these in: Vercel Dashboard > trollie-landing project > Settings > Environment Variables

### Test Mode (for development/testing)

| Variable | Value | Where to find it |
|----------|-------|-----------------|
| `STRIPE_SECRET_KEY` | `sk_test_...` | Stripe Dashboard > Developers > API keys > Secret key (test mode) |
| `STRIPE_PRICE_ID` | `price_...` | Stripe Dashboard > Products > Your test product > Price ID |
| `LICENSE_SIGNING_KEY` | Full content of `resources/license/private.pem` | Run: `cat resources/license/private.pem` |

### Production Mode (for real payments)

| Variable | Value | Where to find it |
|----------|-------|-----------------|
| `STRIPE_SECRET_KEY` | `sk_live_...` | Stripe Dashboard > Developers > API keys > Secret key (live mode toggle ON) |
| `STRIPE_PRICE_ID` | `price_...` | Stripe Dashboard > Products > Your live product > Price ID |
| `LICENSE_SIGNING_KEY` | Same private key as test mode | Same `resources/license/private.pem` |

### Switching from Test to Production

1. Toggle Stripe Dashboard to **live mode** (top-right toggle)
2. Create a product: Products > Add product > "Trollie - Full Version" > One-time $5.00 USD
3. Copy the live Price ID
4. In Vercel, update `STRIPE_SECRET_KEY` to `sk_live_...` and `STRIPE_PRICE_ID` to the live price
5. Redeploy the landing site (Vercel > Deployments > Redeploy)

The `LICENSE_SIGNING_KEY` stays the same -- it's your signing key, not Stripe's.

## Testing the Full Flow

### Stripe Test Mode

1. Set Vercel env vars to test keys (see above)
2. Run: `cd /path/to/trolley && pnpm dev`
3. Create a track, add 3 tasks -- verify limit and upgrade prompt appear
4. Click "Upgrade to full version" -- browser opens Stripe Checkout
5. Use test card: `4242 4242 4242 4242` (any future expiry, any CVC, any zip)
6. After payment, app should auto-activate via deep link
7. Restart app -- verify license persists

### Edge Cases

- Delete `license.json` from `~/Library/Application Support/Trollie/` -- verify free tier re-engages
- Try `trollie://activate?token=garbage` -- verify graceful rejection
- Try the upgrade flow while app is closed -- Stripe payment completes, deep link opens the app

## Key Architecture Notes

- **Private key** never leaves Vercel (or your local machine). The app only has the public key.
- **License persists** in `~/Library/Application Support/Trollie/license.json` -- separate from the SQLite DB so it survives database resets on version changes.
- **Offline validation** -- no network call needed after activation. The app verifies the JWT signature locally with the bundled public key.
- **No machine fingerprinting** -- at $5, not worth the friction. Token works on any machine.
