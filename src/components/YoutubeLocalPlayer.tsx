import { useLayoutEffect, useRef } from 'react'
import catalog from '../../shared/musicCatalog.json'
import { getCustomYoutubeTitle } from '../hooks/useYoutubeAudio'
import {
  useYoutubePlayback,
  youtubeAudioElement
} from '../utils/youtubePlayback'

export function YoutubeLocalPlayer({
  titles
}: {
  titles?: Record<string, string>
}) {
  const state = useYoutubePlayback()
  const host = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const element = youtubeAudioElement(),
      container = host.current
    if (container) moveAudio(container, element)
    // Chromium pauses media removed from the document. Keep the same connected
    // element in a hidden parking host while the music controls are unmounted.
    return () => {
      if (element.parentNode !== container) return
      let parking = document.getElementById('youtube-audio-parking')
      if (!parking) {
        parking = document.createElement('div')
        parking.id = 'youtube-audio-parking'
        parking.hidden = true
        document.body.append(parking)
      }
      moveAudio(parking, element)
    }
  }, [])
  const currentTitle = state.videoId
    ? (titles?.[state.videoId] ??
      catalog.find((item) => item.videoId === state.videoId)?.title ??
      getCustomYoutubeTitle(state.videoId) ??
      state.videoId)
    : ''
  return (
    <section
      className="youtube-local-player"
      aria-label="Riproduzione locale YouTube"
      hidden={!state.videoId && !state.error}
    >
      {state.videoId && (
        <p>
          <strong>{state.playing ? 'In riproduzione' : 'In pausa'}</strong> ·{' '}
          {currentTitle}
        </p>
      )}
      <div ref={host} />
      {state.error && (
        <p className="music-error" role="alert">
          {state.error}
        </p>
      )}
    </section>
  )
}

function moveAudio(host: HTMLElement, audio: HTMLAudioElement) {
  const target = host as HTMLElement & {
    moveBefore?: (node: Node, child: Node | null) => void
  }
  if (audio.isConnected && target.moveBefore) target.moveBefore(audio, null)
  else {
    const playing = !audio.paused
    target.append(audio)
    if (playing) void audio.play().catch(() => {})
  }
}
