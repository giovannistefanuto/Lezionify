import { spawn } from 'node:child_process'
import { createInterface } from 'node:readline'
import { join } from 'node:path'
import { powerMonitor } from 'electron'
import { request } from 'node:https'
import { InternetConnection } from '../../shared/internetConnection'
import { deviceNoticePreferences, HeadphoneConnection, type DeviceNotice, type DeviceNoticePreferences } from '../../shared/deviceNotices'
import { BLUETOOTH_PROBE } from './bluetoothProbe'

export function startDeviceNotices(read: () => Promise<{ deviceNotices?: DeviceNoticePreferences }>, notify: (notice: DeviceNotice) => void) {
  let stopped = false, busy = false, battery = powerMonitor.isOnBatteryPower()
  let bluetooth: 'starting' | 'ready' | 'unavailable' = process.platform === 'win32' ? 'starting' : 'unavailable'
  const connection = new HeadphoneConnection()
  const internet = new InternetConnection()
  let probing = false
  const pending = new Set<ReturnType<typeof request>>()
  const probe = (url: string, expected: number) => new Promise<boolean>(resolve => {
    const req = request(url, { method: 'HEAD', timeout: 5000, headers: { 'User-Agent': 'Lezionify connectivity' } }, response => {
      response.resume(); resolve(response.statusCode === expected)
    })
    pending.add(req)
    const deadline = setTimeout(() => req.destroy(), 5000)
    req.on('timeout', () => req.destroy())
    req.on('error', () => resolve(false))
    req.on('close', () => { clearTimeout(deadline); pending.delete(req) })
    req.end()
  })
  const checkInternet = async () => {
    if (stopped || probing) return
    probing = true
    try {
      const preferences = deviceNoticePreferences((await read()).deviceNotices)
      if (!preferences.internet) { internet.reset(); return }
      const results = await Promise.all([probe('https://www.google.com/generate_204', 204), probe('https://cp.cloudflare.com/generate_204', 204)])
      if (!stopped && internet.sample(results.some(Boolean), performance.now())) notify({ kind: 'internet-disconnected' })
    } catch { internet.reset() }
    finally { probing = false }
  }
  const internetTimer = setInterval(() => void checkInternet(), 15_000)
  const resumeInternet = () => { internet.reset(); void checkInternet() }
  powerMonitor.on('resume', resumeInternet)
  void checkInternet()
  const power = (next: boolean) => {
    if (battery === next) return
    battery = next
    void read().then(settings => { if (!stopped && deviceNoticePreferences(settings.deviceNotices).power) notify({ kind: next ? 'battery' : 'ac' }) }).catch(() => {})
  }
  const ac = () => power(false), onBattery = () => power(true)
  powerMonitor.on('on-ac', ac); powerMonitor.on('on-battery', onBattery)
  const child = process.platform === 'win32' ? spawn(join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe'),
    ['-NoLogo', '-NoProfile', '-NonInteractive', '-EncodedCommand', Buffer.from(BLUETOOTH_PROBE, 'utf16le').toString('base64')],
    { windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'] }) : null
  const lines = child?.stdout ? createInterface({ input: child.stdout }) : null
  child?.on('error', () => { bluetooth = 'unavailable'; connection.reset() })
  child?.on('exit', () => { bluetooth = 'unavailable'; connection.reset() })
  lines?.on('line', line => {
    if (stopped || busy || line.length > 65536) return
    busy = true
    void (async () => {
      try {
        const value = JSON.parse(line)
        if (!Array.isArray(value.names) || !value.names.every((name: unknown) => typeof name === 'string')) { bluetooth = 'unavailable'; connection.reset(); return }
        bluetooth = 'ready'
        const preferences = deviceNoticePreferences((await read()).deviceNotices)
        const connected = connection.sample(value.names, preferences)
        if (!stopped && (connected || connection.disconnected)) notify({ kind: connected ? 'headphones' : 'headphones-disconnected', name: preferences.headphonesName })
      } catch { bluetooth = 'unavailable'; connection.reset() }
      finally { busy = false }
    })()
  })
  return { status: () => ({ bluetooth }), stop: () => {
    stopped = true; clearInterval(internetTimer); pending.forEach(req => req.destroy()); powerMonitor.removeListener('resume', resumeInternet); lines?.close(); child?.kill()
    powerMonitor.removeListener('on-ac', ac); powerMonitor.removeListener('on-battery', onBattery)
  } }
}
