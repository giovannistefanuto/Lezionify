import { useCallback, useEffect, useRef, useState } from 'react'
import type {
  CustomYoutubeCompilation,
  YoutubeAudioItem
} from '../../shared/youtubeAudio'

const customTitles = new Map<string, string>()

export function getCustomYoutubeTitle(videoId: string): string | undefined {
  return customTitles.get(videoId)
}

function syncCustomTitles(list: CustomYoutubeCompilation[]) {
  customTitles.clear()
  for (const item of list) customTitles.set(item.videoId, item.title)
}

export function useYoutubeAudio() {
  const [items, setItems] = useState<YoutubeAudioItem[]>([])
  const [customItems, setCustomItems] = useState<CustomYoutubeCompilation[]>([])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [adding, setAdding] = useState(false)
  const generation = useRef(0)
  const api = window.archive?.youtubeAudio

  const refresh = useCallback(async () => {
    const request = ++generation.current
    try {
      if (!api) return
      const [next, custom] = await Promise.all([
        api.status(),
        api.listCustom ? api.listCustom() : Promise.resolve([])
      ])
      if (request === generation.current) {
        syncCustomTitles(custom)
        setItems(next)
        setCustomItems(custom)
        setError('')
      }
    } catch {
      if (request === generation.current)
        setError('Impossibile verificare i download locali. Riprova.')
    } finally {
      if (request === generation.current) setLoading(false)
    }
  }, [api])

  useEffect(() => {
    void refresh()
    window.addEventListener('focus', refresh)
    const invalidate = () => {
      generation.current++
    }
    return () => {
      invalidate()
      window.removeEventListener('focus', refresh)
    }
  }, [refresh])

  const active = items.some(
    (item) =>
      item.phase === 'queued' ||
      item.phase === 'downloading' ||
      item.phase === 'converting'
  )

  useEffect(() => {
    if (!active) return
    const timer = setInterval(() => void refresh(), 1500)
    return () => clearInterval(timer)
  }, [active, refresh])

  const action = async (id: string, cancel = false) => {
    try {
      if (!api)
        throw new Error('Download locale non disponibile in questa versione.')
      const next = await (cancel ? api.cancel(id) : api.download(id))
      generation.current++
      setItems(next)
      setError('')
    } catch (failure) {
      generation.current++
      setError(
        failure instanceof Error ? failure.message : 'Operazione non riuscita.'
      )
    }
  }

  const addCustom = async (
    url: string,
    title?: string
  ): Promise<CustomYoutubeCompilation | null> => {
    setAdding(true)
    try {
      if (!api?.addCustom)
        throw new Error('Aggiunta link YouTube non disponibile in questa versione.')
      const nextCustom = await api.addCustom(url, title)
      const nextStatus = await api.status()
      generation.current++
      syncCustomTitles(nextCustom)
      setCustomItems(nextCustom)
      setItems(nextStatus)
      setError('')
      return nextCustom.at(-1) ?? null
    } catch (failure) {
      generation.current++
      setError(
        failure instanceof Error
          ? failure.message
          : 'Impossibile aggiungere il link YouTube.'
      )
      return null
    } finally {
      setAdding(false)
    }
  }

  const removeCustom = async (videoId: string): Promise<boolean> => {
    try {
      if (!api?.removeCustom)
        throw new Error('Rimozione non disponibile in questa versione.')
      const nextCustom = await api.removeCustom(videoId)
      const nextStatus = await api.status()
      generation.current++
      syncCustomTitles(nextCustom)
      setCustomItems(nextCustom)
      setItems(nextStatus)
      setError('')
      return true
    } catch (failure) {
      generation.current++
      setError(
        failure instanceof Error
          ? failure.message
          : 'Impossibile rimuovere il video.'
      )
      return false
    }
  }

  return {
    items,
    customItems,
    error,
    loading,
    adding,
    download: (id: string) => action(id),
    cancel: (id: string) => action(id, true),
    addCustom,
    removeCustom,
    refresh
  }
}
