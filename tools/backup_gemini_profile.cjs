const fs = require('node:fs')
const path = require('node:path')

// Electron/Chromium protects safeStorage values with the profile's encrypted
// master key. Copy only that encrypted field, never plaintext or the source file.
function prepareProfile(sourceDirectory, isolatedDirectory) {
  const source = JSON.parse(fs.readFileSync(path.join(sourceDirectory, 'Local State'), 'utf8'))
  const encrypted = source.os_crypt?.encrypted_key
  if (typeof encrypted !== 'string' || !encrypted) throw new Error('cipher_profile_key_missing')
  fs.mkdirSync(isolatedDirectory, { recursive: true })
  const targetPath = path.join(isolatedDirectory, 'Local State')
  const target = fs.existsSync(targetPath) ? JSON.parse(fs.readFileSync(targetPath, 'utf8')) : {}
  target.os_crypt = { ...target.os_crypt, encrypted_key: encrypted }
  fs.writeFileSync(targetPath, JSON.stringify(target), { mode: 0o600 })
}
module.exports = { prepareProfile }
