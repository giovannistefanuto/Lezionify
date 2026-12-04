import { afterEach, expect, it, vi } from 'vitest'
import { registerScreenshotSource, screenshotSource } from '../../src/utils/screenshotSource'

afterEach(() => vi.useRealTimers())
it('usa la cattura nativa se il ritaglio ad alta risoluzione non termina', async () => {
  vi.useFakeTimers()
  const element = { getBoundingClientRect: () => ({ left:0,top:0,right:100,bottom:100,width:100,height:100 }) } as HTMLElement
  let releaseCrop!: (value: Uint8Array) => void
  const unregister = registerScreenshotSource(element, () => new Promise(resolve => { releaseCrop=resolve }))
  try {
    let finished=false
    const result = screenshotSource({x:1,y:1,width:10,height:10}).then(value=>{finished=true;return value})
    await vi.advanceTimersByTimeAsync(8000)
    expect(finished).toBe(true)
    expect(await result).toBeNull()
    releaseCrop(new Uint8Array([1,2,3]))
    await Promise.resolve()
    expect(await result).toBeNull()
  } finally { unregister() }
})
it('conserva il ritaglio disponibile senza aspettare la scadenza', async () => {
  const element = { getBoundingClientRect: () => ({ left:0,top:0,right:100,bottom:100,width:100,height:100 }) } as HTMLElement
  const png = new Uint8Array([1,2,3])
  const unregister=registerScreenshotSource(element,async()=>png)
  try { expect(await screenshotSource({x:1,y:1,width:10,height:10})).toBe(png) }
  finally { unregister() }
})
