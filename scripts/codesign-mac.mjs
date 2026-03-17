/**
 * Ad-hoc codesign the macOS app bundle after electron-builder packaging.
 * Runs automatically as part of `pnpm build:mac`.
 *
 * This ensures the .app has a valid signature structure so macOS Gatekeeper
 * doesn't flag it as "damaged". Recipients still need to right-click → Open
 * or run `xattr -cr` on first launch (full Gatekeeper bypass requires notarization).
 */

import { execSync } from 'node:child_process'
import { readdirSync, existsSync } from 'node:fs'
import { join } from 'node:path'

const distDir = join(import.meta.dirname, '..', 'dist')

// Find all mac* output directories (e.g. mac-arm64, mac-x64, mac-universal)
const macDirs = readdirSync(distDir).filter(
  (d) => d.startsWith('mac') && existsSync(join(distDir, d))
)

if (macDirs.length === 0) {
  console.log('⚠ No mac output directories found in dist/, skipping ad-hoc signing.')
  process.exit(0)
}

for (const dir of macDirs) {
  const appBundles = readdirSync(join(distDir, dir)).filter((f) => f.endsWith('.app'))

  for (const app of appBundles) {
    const appPath = join(distDir, dir, app)
    console.log(`Signing ${dir}/${app} ...`)

    try {
      execSync(`codesign --force --deep --sign - "${appPath}"`, {
        stdio: 'inherit'
      })
      console.log(`✓ Ad-hoc signed: ${dir}/${app}`)
    } catch (err) {
      console.error(`✗ Failed to sign ${dir}/${app}:`, err.message)
      process.exit(1)
    }
  }
}
