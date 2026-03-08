# Stripe Licensing Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Add a frictionless $5 one-time upgrade flow: Stripe Checkout in browser, auto-activation via deep link back into the Electron app.

**Architecture:** Two repos involved. The Electron app (trolley) gets a LicenseService for offline token validation and a custom URL scheme (`trollie://`). The Next.js landing site (trollie-landing) gets two API routes: one to create a Stripe Checkout session, one to sign an activation token after payment.

**Tech Stack:** Electron (Node.js crypto for Ed25519), Next.js API routes, Stripe Checkout, jose (JWT signing on server)

**Repos:**
- Electron app: `/Users/gregmckenzie/Desktop/repos/trolley`
- Landing site: `/Users/gregmckenzie/Desktop/repos/trollie-landing`

**Design doc:** `docs/plans/2026-03-08-stripe-licensing-design.md`

---

## Task 1: Generate Ed25519 Key Pair

The key pair is the foundation. The private key goes to Vercel env vars (server-side signing). The public key gets bundled in the Electron app (offline verification).

**Step 1: Generate the key pair**

Run in the trolley repo root:

```bash
mkdir -p resources/license
node -e "
const { generateKeyPairSync } = require('crypto');
const { privateKey, publicKey } = generateKeyPairSync('ed25519');
const fs = require('fs');
fs.writeFileSync('resources/license/private.pem', privateKey.export({ type: 'pkcs8', format: 'pem' }));
fs.writeFileSync('resources/license/public.pem', publicKey.export({ type: 'spki', format: 'pem' }));
console.log('Keys generated in resources/license/');
"
```

**Step 2: Verify both files exist**

```bash
ls -la resources/license/
cat resources/license/public.pem
```

Expected: Two PEM files, each a few lines long.

**Step 3: Add private key to .gitignore**

Add to the trolley repo `.gitignore`:

```
resources/license/private.pem
```

The public key IS committed (it's shipped with the app). The private key is NOT -- it goes to Vercel only.

**Step 4: Commit**

```bash
git add resources/license/public.pem .gitignore
git commit -m "feat: add Ed25519 public key for license verification"
```

---

## Task 2: LicenseService (Electron Main Process)

**Files:**
- Create: `src/main/services/license.service.ts`
- Reference: `src/main/services/database.service.ts` (for pattern)

**Step 1: Create the license service**

Create `src/main/services/license.service.ts`:

```typescript
import { app } from 'electron'
import { join } from 'path'
import { readFileSync, writeFileSync, existsSync } from 'fs'
import { createPublicKey, verify } from 'crypto'

const LICENSE_FILE = 'license.json'

interface LicenseToken {
  paymentId: string
  activatedAt: number
}

interface LicenseFile {
  token: string // raw JWT
  activatedAt: number
}

export class LicenseService {
  private publicKey: ReturnType<typeof createPublicKey>
  private licensePath: string
  private _isLicensed: boolean = false

  constructor() {
    const keyPath = join(
      app.isPackaged ? process.resourcesPath : app.getAppPath(),
      'resources',
      'license',
      'public.pem'
    )
    this.publicKey = createPublicKey(readFileSync(keyPath, 'utf-8'))
    this.licensePath = join(app.getPath('userData'), LICENSE_FILE)
    this._isLicensed = this.validateStoredLicense()
  }

  get isLicensed(): boolean {
    return this._isLicensed
  }

  /**
   * Activate with a signed JWT token from the deep link.
   * Returns true if the token is valid and was stored.
   */
  activate(token: string): boolean {
    const payload = this.verifyToken(token)
    if (!payload) return false

    const licenseFile: LicenseFile = {
      token,
      activatedAt: payload.activatedAt
    }
    writeFileSync(this.licensePath, JSON.stringify(licenseFile, null, 2), 'utf-8')
    this._isLicensed = true
    return true
  }

  private validateStoredLicense(): boolean {
    if (!existsSync(this.licensePath)) return false
    try {
      const raw = readFileSync(this.licensePath, 'utf-8')
      const file: LicenseFile = JSON.parse(raw)
      return this.verifyToken(file.token) !== null
    } catch {
      return false
    }
  }

  /**
   * Verify a JWT token signed with Ed25519.
   * JWT format: base64url(header).base64url(payload).base64url(signature)
   */
  private verifyToken(token: string): LicenseToken | null {
    try {
      const parts = token.split('.')
      if (parts.length !== 3) return null

      const header = JSON.parse(Buffer.from(parts[0], 'base64url').toString())
      if (header.alg !== 'EdDSA') return null

      const payload: LicenseToken = JSON.parse(Buffer.from(parts[1], 'base64url').toString())
      if (!payload.paymentId || !payload.activatedAt) return null

      const data = Buffer.from(`${parts[0]}.${parts[1]}`)
      const signature = Buffer.from(parts[2], 'base64url')

      const isValid = verify(null, data, this.publicKey, signature)
      return isValid ? payload : null
    } catch {
      return null
    }
  }
}
```

**Step 2: Verify typecheck passes**

```bash
cd /Users/gregmckenzie/Desktop/repos/trolley && pnpm typecheck:node
```

Expected: No errors related to license.service.ts.

**Step 3: Commit**

```bash
git add src/main/services/license.service.ts
git commit -m "feat: add LicenseService for offline JWT verification"
```

---

## Task 3: License IPC Channels and Handlers

**Files:**
- Modify: `src/shared/ipc.ts` -- add LICENSE_CHANNELS
- Create: `src/main/ipc/license.handlers.ts`
- Reference: `src/main/ipc/settings.handlers.ts` (for pattern)

**Step 1: Add IPC channel constants to `src/shared/ipc.ts`**

Add at the end of the file, before the final line:

```typescript
// ─── License IPC Channels ──────────────────────────────────────────────────

export const LICENSE_CHANNELS = {
  GET_STATUS: 'license:getStatus',
  ACTIVATE: 'license:activate',
  UPGRADE: 'license:upgrade',
  // Main → Renderer push event
  ACTIVATED: 'license:activated'
} as const
```

**Step 2: Create `src/main/ipc/license.handlers.ts`**

```typescript
import { ipcMain, shell } from 'electron'
import { LICENSE_CHANNELS } from '../../shared/ipc'
import type { IpcResult } from '../../shared/ipc'
import type { LicenseService } from '../services/license.service'

const CHECKOUT_URL = 'https://www.trollie.site/api/checkout'

export function registerLicenseHandlers(license: LicenseService): void {
  ipcMain.handle(LICENSE_CHANNELS.GET_STATUS, (): IpcResult<boolean> => {
    return { ok: true, data: license.isLicensed }
  })

  ipcMain.handle(LICENSE_CHANNELS.ACTIVATE, (_, token: string): IpcResult<boolean> => {
    const success = license.activate(token)
    return { ok: success, data: success }
  })

  ipcMain.handle(LICENSE_CHANNELS.UPGRADE, (): IpcResult<void> => {
    shell.openExternal(CHECKOUT_URL)
    return { ok: true }
  })
}
```

**Step 3: Verify typecheck**

```bash
cd /Users/gregmckenzie/Desktop/repos/trolley && pnpm typecheck:node
```

**Step 4: Commit**

```bash
git add src/shared/ipc.ts src/main/ipc/license.handlers.ts
git commit -m "feat: add license IPC channels and handlers"
```

---

## Task 4: Register Deep Link Protocol and Wire Up Main Process

**Files:**
- Modify: `src/main/index.ts`

**Step 1: Add imports and instantiate LicenseService**

At the top of `src/main/index.ts`, add the import:

```typescript
import { LicenseService } from './services/license.service'
import { registerLicenseHandlers } from './ipc/license.handlers'
import { LICENSE_CHANNELS } from '../shared/ipc'
```

After the existing service instantiations (around line 45, after `const overlay = new OverlayService()`), add:

```typescript
let license: LicenseService
```

**Step 2: Register the custom URL scheme**

Inside `app.whenReady().then(...)`, before `createWindow()` (around line 96), add:

```typescript
  // Register trollie:// deep link protocol
  app.setAsDefaultProtocolClient('trollie')

  license = new LicenseService()
  registerLicenseHandlers(license)
```

**Step 3: Handle the deep link on macOS**

After the `app.whenReady()` block (after line 213), add:

```typescript
// macOS deep link handler
app.on('open-url', (event, url) => {
  event.preventDefault()
  try {
    const parsed = new URL(url)
    if (parsed.hostname === 'activate' || parsed.pathname === '//activate') {
      const token = parsed.searchParams.get('token')
      if (token && license.activate(token)) {
        // Push activation event to renderer
        mainWindow?.webContents.send(LICENSE_CHANNELS.ACTIVATED, true)
      }
    }
  } catch {
    // Ignore malformed URLs
  }
})
```

**Step 4: Verify typecheck**

```bash
cd /Users/gregmckenzie/Desktop/repos/trolley && pnpm typecheck:node
```

**Step 5: Commit**

```bash
git add src/main/index.ts
git commit -m "feat: register trollie:// deep link and wire license service"
```

---

## Task 5: Expose License API in Preload

**Files:**
- Modify: `src/preload/index.ts`
- Modify: `src/preload/index.d.ts`

**Step 1: Update `src/preload/index.ts`**

Add `LICENSE_CHANNELS` to the import from `../shared/ipc`:

```typescript
import {
  DB_CHANNELS,
  TIMER_CHANNELS,
  VOICE_CHANNELS,
  OVERLAY_CHANNELS,
  SETTINGS_CHANNELS,
  LICENSE_CHANNELS
} from '../shared/ipc'
```

Add the license namespace inside the `api` object, after the `settings` block:

```typescript
  license: {
    getStatus: (): Promise<IpcResult<boolean>> =>
      ipcRenderer.invoke(LICENSE_CHANNELS.GET_STATUS),
    activate: (token: string): Promise<IpcResult<boolean>> =>
      ipcRenderer.invoke(LICENSE_CHANNELS.ACTIVATE, token),
    upgrade: (): Promise<IpcResult<void>> =>
      ipcRenderer.invoke(LICENSE_CHANNELS.UPGRADE),
    onActivated: (cb: (licensed: boolean) => void): (() => void) => {
      const handler = (_: Electron.IpcRendererEvent, licensed: boolean): void => cb(licensed)
      ipcRenderer.on(LICENSE_CHANNELS.ACTIVATED, handler)
      return () => ipcRenderer.removeListener(LICENSE_CHANNELS.ACTIVATED, handler)
    }
  }
```

Add `IpcResult` to the type imports if not already present (it already is).

**Step 2: Update `src/preload/index.d.ts`**

Add the license section inside the `TrollieAPI` interface, after `settings`:

```typescript
  license: {
    getStatus(): Promise<IpcResult<boolean>>
    activate(token: string): Promise<IpcResult<boolean>>
    upgrade(): Promise<IpcResult<void>>
    onActivated(cb: (licensed: boolean) => void): () => void
  }
```

**Step 3: Verify typecheck**

```bash
cd /Users/gregmckenzie/Desktop/repos/trolley && pnpm typecheck
```

**Step 4: Commit**

```bash
git add src/preload/index.ts src/preload/index.d.ts
git commit -m "feat: expose license API in preload bridge"
```

---

## Task 6: Update Renderer -- TaskList and App.tsx

**Files:**
- Modify: `src/renderer/src/components/TaskList.tsx`
- Modify: `src/renderer/src/App.tsx`

**Step 1: Update TaskList.tsx**

Replace the hardcoded constants (lines 22-23):

```typescript
const ENABLE_FREE_TIER_LIMIT = false
const FREE_TIER_MAX_TASKS = 3
```

With a prop-driven approach. Remove those two lines and add `isLicensed` to the props:

```typescript
const FREE_TIER_MAX_TASKS = 3
```

Update the `TaskListProps` interface to add:

```typescript
  isLicensed: boolean
  onUpgrade: () => void
```

Replace all `ENABLE_FREE_TIER_LIMIT` references with `!isLicensed`:

- Line 93-94: `ENABLE_FREE_TIER_LIMIT && tasks.length >= FREE_TIER_MAX_TASKS` becomes `!isLicensed && tasks.length >= FREE_TIER_MAX_TASKS`
- Line 103: same replacement
- Line 116: same replacement

Wire the upgrade click handler on the span (line 119):

```typescript
          <span
            className="text-primary/80 cursor-pointer hover:text-primary hover:underline"
            onClick={onUpgrade}
          >
            Upgrade to full version
          </span>
```

Add `isLicensed` and `onUpgrade` to the destructured props in the function signature.

**Step 2: Update App.tsx**

Add license state and effects near the top of the `App` component (after existing state declarations around line 21):

```typescript
  const [isLicensed, setIsLicensed] = useState(true) // default to true (no limit) until loaded
```

Add an effect to load license status on mount (near the other effects):

```typescript
  useEffect(() => {
    window.api.license.getStatus().then((res) => {
      if (res.ok) setIsLicensed(res.data ?? false)
    })
    const cleanup = window.api.license.onActivated((licensed) => {
      setIsLicensed(licensed)
    })
    return cleanup
  }, [])
```

Add an upgrade handler:

```typescript
  const handleUpgrade = useCallback(() => {
    window.api.license.upgrade()
  }, [])
```

In `handleAddTask`, replace the commented-out free tier guard (lines 213-214):

```typescript
    // Free tier limit — re-enable by uncommenting:
    // if (tasks.length >= 3) return
```

With:

```typescript
    if (!isLicensed && tasks.length >= FREE_TIER_MAX_TASKS) return
```

Add `const FREE_TIER_MAX_TASKS = 3` near the top of the component or import it.

Pass the new props to the `<TaskList>` component wherever it's rendered:

```typescript
  isLicensed={isLicensed}
  onUpgrade={handleUpgrade}
```

**Step 3: Verify typecheck**

```bash
cd /Users/gregmckenzie/Desktop/repos/trolley && pnpm typecheck
```

**Step 4: Test manually**

```bash
cd /Users/gregmckenzie/Desktop/repos/trolley && pnpm dev
```

- With no `license.json` in userData, free tier limit should be active
- Clicking "Upgrade to full version" should open the browser (will 404 for now -- API routes don't exist yet)
- Adding a 4th task should be blocked

**Step 5: Commit**

```bash
git add src/renderer/src/components/TaskList.tsx src/renderer/src/App.tsx
git commit -m "feat: wire free tier limit to license status with upgrade flow"
```

---

## Task 7: trollie-landing -- Install Dependencies and Add Stripe Config

**Files:**
- Modify: `/Users/gregmckenzie/Desktop/repos/trollie-landing/package.json` (via install)

**Step 1: Install dependencies**

```bash
cd /Users/gregmckenzie/Desktop/repos/trollie-landing && npm install stripe jose
```

**Step 2: Commit**

```bash
git add package.json package-lock.json
git commit -m "feat: add stripe and jose dependencies"
```

---

## Task 8: trollie-landing -- Checkout API Route

**Files:**
- Create: `src/app/api/checkout/route.ts`

**Step 1: Create the checkout route**

Create `src/app/api/checkout/route.ts`:

```typescript
import { NextResponse } from 'next/server'
import Stripe from 'stripe'

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!)

export async function GET(): Promise<NextResponse> {
  try {
    const session = await stripe.checkout.sessions.create({
      mode: 'payment',
      line_items: [
        {
          price: process.env.STRIPE_PRICE_ID!,
          quantity: 1
        }
      ],
      success_url: `${process.env.NEXT_PUBLIC_SITE_URL ?? 'https://www.trollie.site'}/api/activate?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${process.env.NEXT_PUBLIC_SITE_URL ?? 'https://www.trollie.site'}/`
    })

    if (!session.url) {
      return NextResponse.json({ error: 'Failed to create session' }, { status: 500 })
    }

    return NextResponse.redirect(session.url)
  } catch (err) {
    console.error('Checkout error:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
```

**Step 2: Verify it builds**

```bash
cd /Users/gregmckenzie/Desktop/repos/trollie-landing && npm run build
```

Expected: Build succeeds (route won't work without env vars, but it should compile).

**Step 3: Commit**

```bash
git add src/app/api/checkout/route.ts
git commit -m "feat: add Stripe Checkout API route"
```

---

## Task 9: trollie-landing -- Activate API Route

**Files:**
- Create: `src/app/api/activate/route.ts`

**Step 1: Create the activate route**

Create `src/app/api/activate/route.ts`:

```typescript
import { NextRequest, NextResponse } from 'next/server'
import Stripe from 'stripe'
import { SignJWT, importPKCS8 } from 'jose'

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!)

export async function GET(request: NextRequest): Promise<NextResponse> {
  const sessionId = request.nextUrl.searchParams.get('session_id')

  if (!sessionId) {
    return NextResponse.json({ error: 'Missing session_id' }, { status: 400 })
  }

  try {
    // Verify the payment with Stripe
    const session = await stripe.checkout.sessions.retrieve(sessionId)

    if (session.payment_status !== 'paid') {
      return NextResponse.redirect(
        new URL('/?error=payment_incomplete', request.nextUrl.origin)
      )
    }

    // Sign the activation token
    const privateKeyPem = process.env.LICENSE_SIGNING_KEY!
    const privateKey = await importPKCS8(privateKeyPem, 'EdDSA')

    const token = await new SignJWT({
      paymentId: session.payment_intent as string,
      activatedAt: Date.now()
    })
      .setProtectedHeader({ alg: 'EdDSA' })
      .sign(privateKey)

    // Redirect to the app via deep link
    return NextResponse.redirect(`trollie://activate?token=${token}`)
  } catch (err) {
    console.error('Activation error:', err)
    return NextResponse.redirect(
      new URL('/?error=activation_failed', request.nextUrl.origin)
    )
  }
}
```

**Step 2: Verify it builds**

```bash
cd /Users/gregmckenzie/Desktop/repos/trollie-landing && npm run build
```

**Step 3: Commit**

```bash
git add src/app/api/activate/route.ts
git commit -m "feat: add activation API route with JWT signing"
```

---

## Task 10: Set Up Vercel Environment Variables

This is a manual step. Greg needs to configure these in the Vercel dashboard for the trollie-landing project.

**Step 1: Get the private key content**

```bash
cat /Users/gregmckenzie/Desktop/repos/trolley/resources/license/private.pem
```

**Step 2: Set environment variables in Vercel**

Go to Vercel Dashboard > trollie-landing project > Settings > Environment Variables. Add:

| Variable | Value | Environment |
|----------|-------|-------------|
| `STRIPE_SECRET_KEY` | From Stripe Dashboard > Developers > API keys | Production |
| `STRIPE_PRICE_ID` | Create a $5 product in Stripe Dashboard, copy the price ID (starts with `price_`) | Production |
| `LICENSE_SIGNING_KEY` | Full content of `resources/license/private.pem` including BEGIN/END lines | Production |

**Step 3: Create the Stripe product**

In Stripe Dashboard:
1. Go to Products > Add product
2. Name: "Trollie - Full Version"
3. Pricing: One-time, $5.00 USD
4. Save and copy the Price ID

---

## Task 11: End-to-End Testing

**Step 1: Test with Stripe test mode**

Set `STRIPE_SECRET_KEY` to the test key (starts with `sk_test_`) in Vercel env vars.

**Step 2: Run the Electron app locally**

```bash
cd /Users/gregmckenzie/Desktop/repos/trolley && pnpm dev
```

- Create a track, add 3 tasks -- verify limit kicks in
- Click "Upgrade to full version" -- verify browser opens to Stripe Checkout
- Use Stripe test card `4242 4242 4242 4242` (any future expiry, any CVC)
- After payment, verify redirect to `trollie://activate?token=...`
- Verify app unlocks and shows unlimited tasks
- Restart app -- verify license persists

**Step 3: Test edge cases**

- Delete `license.json` from userData directory -- verify free tier re-engages
- Try a malformed token URL (`trollie://activate?token=garbage`) -- verify it's rejected gracefully

**Step 4: Switch to production Stripe keys**

Update `STRIPE_SECRET_KEY` in Vercel to the live key (starts with `sk_live_`). Update `STRIPE_PRICE_ID` to the live price ID.
