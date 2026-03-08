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
      return false as unknown as null
    }
  }
}
