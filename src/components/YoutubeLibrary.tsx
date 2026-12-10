import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { useYoutubeAudio } from '../hooks/useYoutubeAudio'
import {
  playYoutubeAudio,
  pauseYoutubeAudio,
  useYoutubePlayback
} from '../utils/youtubePlayback'
import { YoutubeLocalPlayer } from './YoutubeLocalPlayer'
import catalog from '../../shared/musicCatalog.json'
import {
  formatMusicTimestamp,
  parseMusicTracks,
  parseYoutubeVideoId,
  validateMusicTracks,
  youtubeThumbnailUrl,
  type MusicCompilation,
  type MusicTrack
} from '../../shared/music'
import { MusicArtwork } from './MusicArtwork'
import { MusicIcon } from './MusicIcon'
import { useToolSettings } from './ToolSettingsContext'

const storageKey = 'lezionify:compilation-tracks:v1'
const selectionKey = 'lezionify:music-youtube-selection:v1'
const YOUTUBE_ID_PATTERN = /^[A-Za-z0-9_-]{11}$/

export function YoutubeLibrary({
  configuration = false
}: {
  configuration?: boolean
}) {
  const settings = useToolSettings()
  const local = useYoutubeAudio()
  const playback = useYoutubePlayback()

  const allCompilations = useMemo<MusicCompilation[]>(
    () => [
      ...catalog.map((item) => ({
        videoId: item.videoId,
        title: item.title,
        tracks: item.tracks,
        custom: false,
        thumbnailUrl: youtubeThumbnailUrl(item.videoId)
      })),
      ...local.customItems.map((item) => ({
        videoId: item.videoId,
        title: item.title,
        tracks: [],
        custom: true,
        thumbnailUrl: item.thumbnailUrl || youtubeThumbnailUrl(item.videoId),
        addedAt: item.addedAt
      }))
    ],
    [local.customItems]
  )

  const titlesById = useMemo(
    () =>
      Object.fromEntries(
        allCompilations.map((item) => [item.videoId, item.title])
      ),
    [allCompilations]
  )

  const [selected, setSelected] = useState(() => {
    try {
      const id = localStorage.getItem(selectionKey)
      return id && YOUTUBE_ID_PATTERN.test(id) ? id : catalog[0].videoId
    } catch {
      return catalog[0].videoId
    }
  })
  const [overrides, setOverrides] = useState<Record<string, MusicTrack[]>>({})
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState('')
  const [error, setError] = useState('')
  const [opened, setOpened] = useState<number | null>(null)
  const [busy, setBusy] = useState(false)
  const [linkInput, setLinkInput] = useState('')
  const [titleInput, setTitleInput] = useState('')
  const [addMessage, setAddMessage] = useState('')
  const alive = useRef(true)

  const entry =
    allCompilations.find((item) => item.videoId === selected) ??
    allCompilations[0]
  const activeId = entry.videoId
  const tracks = overrides[activeId] ?? entry.tracks
  const downloaded = local.items.find((item) => item.videoId === activeId)
  const downloading =
    downloaded?.phase === 'queued' ||
    downloaded?.phase === 'downloading' ||
    downloaded?.phase === 'converting'
  const activeDownload = local.items.find(
    (item) => item.phase === 'downloading' || item.phase === 'converting'
  )
  const ready = downloaded?.phase === 'ready'
  const previewVideoId = parseYoutubeVideoId(linkInput)
  const alreadyPresent = Boolean(
    previewVideoId &&
      allCompilations.some((item) => item.videoId === previewVideoId)
  )

  const localAction = async (start = 0) => {
    if (ready) {
      if (downloaded.durationSeconds && start >= downloaded.durationSeconds) {
        setError(
          'Il punto scelto supera la durata dell’audio scaricato. Correggi il timestamp oppure riproduci dall’inizio.'
        )
        return
      }
      setError('')
      await playYoutubeAudio(activeId, start)
      await local.refresh()
    } else await local.download(activeId)
  }

  const actionLabel = ready
    ? 'Riproduci'
    : downloaded?.phase === 'queued'
      ? `In coda · ${downloaded.queuePosition}`
      : downloading
        ? downloaded.phase === 'converting'
          ? 'Conversione…'
          : `Download${downloaded.progress !== undefined ? ` ${downloaded.progress}%` : '…'}`
        : 'Scarica in locale'

  const localButton = (start = 0, title = entry.title) => (
    <button
      type="button"
      className="music-primary youtube-local-action"
      aria-label={`${ready ? 'Riproduci in locale' : 'Scarica in locale'} ${title}`}
      disabled={local.loading || downloading}
      onClick={() => void localAction(start)}
    >
      <MusicIcon name={ready ? 'play' : 'download'} size={16} />
      {actionLabel}
    </button>
  )

  useEffect(() => {
    alive.current = true
    try {
      const text = localStorage.getItem(storageKey)
      if (text) {
        const saved: unknown = JSON.parse(text)
        if (!saved || typeof saved !== 'object' || Array.isArray(saved))
          throw new Error('format')
        for (const [id, value] of Object.entries(saved)) {
          if (!YOUTUBE_ID_PATTERN.test(id)) throw new Error('video')
          validateMusicTracks(value)
        }
        setOverrides(saved as Record<string, MusicTrack[]>)
      }
    } catch {
      setError(
        'Correzioni locali non leggibili. Sono mostrati i timestamp originali; puoi salvarli nuovamente.'
      )
    }
    return () => {
      alive.current = false
    }
  }, [])

  const choose = (id: string) => {
    setSelected(id)
    setEditing(false)
    setError('')
    setOpened(null)
    try {
      localStorage.setItem(selectionKey, id)
    } catch {
      setError('Impossibile ricordare il video selezionato.')
    }
  }

  const open = async (start: number) => {
    setError('')
    setBusy(true)
    try {
      await window.archive.openCompilation(activeId, start)
      if (alive.current) setOpened(start)
    } catch {
      if (alive.current) setError('Impossibile aprire YouTube. Riprova.')
    } finally {
      if (alive.current) setBusy(false)
    }
  }

  const save = () => {
    try {
      const changed = { ...overrides, [activeId]: parseMusicTracks(draft) }
      localStorage.setItem(storageKey, JSON.stringify(changed))
      setOverrides(changed)
      setEditing(false)
      setError('')
    } catch (failure) {
      setError(
        failure instanceof Error ? failure.message : 'Salvataggio non riuscito.'
      )
    }
  }

  const handleAddLink = async (event: FormEvent) => {
    event.preventDefault()
    setError('')
    setAddMessage('')
    if (!previewVideoId) {
      setError(
        'Inserisci un link YouTube valido (es. youtube.com/watch?v=... o youtu.be/...).'
      )
      return
    }
    if (alreadyPresent) {
      setLinkInput('')
      setTitleInput('')
      choose(previewVideoId)
      setAddMessage('Questo video è già nella tua selezione ed è stato selezionato.')
      return
    }
    const added = await local.addCustom(linkInput, titleInput)
    if (added && alive.current) {
      setLinkInput('')
      setTitleInput('')
      choose(added.videoId)
      setAddMessage(
        `Aggiunto "${added.title}". Ora puoi aprirlo o scaricarlo in locale.`
      )
    }
  }

  const handleRemoveCustom = async (videoId: string) => {
    if (busy) return
    setError('')
    setAddMessage('')
    setBusy(true)
    try {
      if (playback.videoId === videoId && playback.playing) {
        pauseYoutubeAudio()
      }
      const removed = await local.removeCustom(videoId)
      if (removed && alive.current) {
        if (overrides[videoId]) {
          const nextOverrides = { ...overrides }
          delete nextOverrides[videoId]
          setOverrides(nextOverrides)
          try {
            localStorage.setItem(storageKey, JSON.stringify(nextOverrides))
          } catch {
            // Best-effort cleanup of local overrides
          }
        }
        if (activeId === videoId) {
          choose(catalog[0].videoId)
        }
      }
    } finally {
      if (alive.current) setBusy(false)
    }
  }

  if (configuration)
    return (
      <section className="youtube-settings" aria-label="Timestamp YouTube">
        <h3>Titoli e timestamp YouTube</h3>
        <label>
          Compilation
          <select
            aria-label="Compilation da configurare"
            value={activeId}
            onChange={(event) => choose(event.target.value)}
          >
            {allCompilations.map((item) => (
              <option key={item.videoId} value={item.videoId}>
                {item.title}
              </option>
            ))}
          </select>
        </label>
        <p>
          {tracks.length} tracce · le correzioni restano sul PC. Una riga per
          traccia: 00:00 Titolo, in ordine crescente.
        </p>
        <button
          type="button"
          onClick={() => {
            setDraft(
              tracks
                .map(
                  (track) =>
                    `${formatMusicTimestamp(track.start)} ${track.title}`
                )
                .join('\n')
            )
            setEditing(true)
          }}
        >
          Modifica titoli e timestamp
        </button>
        {editing && (
          <div className="youtube-editor">
            <label>
              Una traccia per riga: 00:00 Titolo
              <textarea
                aria-label="Titoli e timestamp"
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
              />
            </label>
            <div>
              <button type="button" onClick={save}>
                Salva timestamp sul PC
              </button>
              <button type="button" onClick={() => setEditing(false)}>
                Annulla
              </button>
            </div>
          </div>
        )}
        {error && (
          <p role="alert" className="music-error">
            {error}
          </p>
        )}
      </section>
    )

  return (
    <div className="youtube-library">
      <div className="music-section-heading">
        <div>
          <span className="music-eyebrow">LA TUA SELEZIONE</span>
          <h3>Un sottofondo per ogni sessione</h3>
        </div>
        <span className="music-count">
          {allCompilations.length} compilation
        </span>
      </div>

      <section
        className="youtube-add-panel"
        aria-label="Aggiungi link YouTube"
      >
        <div className="youtube-add-header">
          <div>
            <span className="music-eyebrow">AGGIUNGI DA YOUTUBE</span>
            <h4>Salva un nuovo video nella tua libreria</h4>
            <p>
              Incolla un link YouTube: titolo e copertina vengono recuperati
              automaticamente e potrai scaricarlo in locale come gli altri.
            </p>
          </div>
        </div>
        <form className="youtube-add-form" onSubmit={(e) => void handleAddLink(e)}>
          <div className="youtube-add-fields">
            <input
              type="text"
              className="youtube-add-input"
              aria-label="Link YouTube da aggiungere"
              placeholder="Incolla un link YouTube (es. https://www.youtube.com/watch?v=... o youtu.be/...)"
              value={linkInput}
              disabled={local.adding}
              onChange={(event) => {
                setLinkInput(event.target.value)
                setAddMessage('')
                setError('')
              }}
            />
            <input
              type="text"
              className="youtube-add-title-input"
              aria-label="Titolo personalizzato (opzionale)"
              placeholder="Titolo opzionale (altrimenti recuperato da YouTube)"
              value={titleInput}
              maxLength={200}
              disabled={local.adding}
              onChange={(event) => setTitleInput(event.target.value)}
            />
          </div>
          <button
            type="submit"
            className="music-primary youtube-add-submit"
            disabled={local.adding || !linkInput.trim()}
          >
            <MusicIcon name="play" size={14} />
            {local.adding ? 'Recupero…' : 'Aggiungi video'}
          </button>
        </form>
        {previewVideoId && (
          <div className="youtube-add-preview" aria-live="polite">
            <MusicArtwork
              src={youtubeThumbnailUrl(previewVideoId)}
              title={titleInput.trim() || `Anteprima ${previewVideoId}`}
              wide
            />
            <div className="youtube-add-preview-meta">
              <strong>
                {titleInput.trim() || 'Anteprima copertina YouTube'}
              </strong>
              <small>
                {alreadyPresent
                  ? 'Già presente nella selezione · clicca Aggiungi per aprirlo.'
                  : `ID ${previewVideoId} · pronto da aggiungere e scaricare in locale.`}
              </small>
            </div>
          </div>
        )}
        {addMessage && (
          <p className="youtube-add-feedback" role="status">
            {addMessage}
          </p>
        )}
      </section>

      <div
        className="youtube-collection-grid"
        role="group"
        aria-label="Compilation YouTube"
      >
        {allCompilations.map((item) => (
          <button
            type="button"
            className={`youtube-collection-card${activeId === item.videoId ? ' is-selected' : ''}`}
            key={item.videoId}
            aria-pressed={activeId === item.videoId}
            onClick={() => choose(item.videoId)}
          >
            <MusicArtwork
              src={item.thumbnailUrl || youtubeThumbnailUrl(item.videoId)}
              title={item.title}
              wide
            />
            <span>
              <strong title={item.title}>{item.title}</strong>
              <small>
                {(overrides[item.videoId] ?? item.tracks).length
                  ? `${(overrides[item.videoId] ?? item.tracks).length} tracce`
                  : item.custom
                    ? 'Aggiunto da te'
                    : 'Video completo'}
              </small>
            </span>
            {activeId === item.videoId && <MusicIcon name="check" size={16} />}
          </button>
        ))}
      </div>

      <section className="youtube-detail" aria-label={`Tracce di ${entry.title}`}>
        <div className="youtube-detail-heading">
          <div>
            <span className="music-source-label">
              <span className="youtube-brand-icon">
                <MusicIcon name="play" size={12} />
              </span>
              YouTube
              {entry.custom && (
                <span className="youtube-custom-badge">Personale</span>
              )}
            </span>
            <h3>{entry.title}</h3>
            <p>
              {tracks.length
                ? `${tracks.length} tracce · scegli da dove iniziare`
                : 'Apri il video completo, scaricalo in locale oppure aggiungi i tuoi timestamp.'}
            </p>
          </div>
          <button
            type="button"
            className="music-primary youtube-play"
            disabled={busy}
            onClick={() => void open(0)}
          >
            <MusicIcon name="play" size={18} /> Apri su YouTube{' '}
            <MusicIcon name="external" size={14} />
          </button>
          {localButton()}
          {entry.custom && (
            <button
              type="button"
              className="music-text-button youtube-remove-action"
              disabled={busy}
              onClick={() => void handleRemoveCustom(entry.videoId)}
            >
              Rimuovi
            </button>
          )}
        </div>
        <YoutubeLocalPlayer titles={titlesById} />
        <section className="youtube-download-queue" aria-label="Coda download">
          {local.items
            .filter((item) => item.phase === 'queued' || item.phase === 'error')
            .map((item) => (
              <div className="youtube-download-status" key={item.videoId}>
                <span>
                  {titlesById[item.videoId] ?? item.videoId} ·{' '}
                  {item.phase === 'queued'
                    ? `In coda · ${item.queuePosition}`
                    : item.error}
                </span>
                <button
                  className="music-text-button"
                  onClick={() =>
                    void (item.phase === 'queued'
                      ? local.cancel(item.videoId)
                      : local.download(item.videoId))
                  }
                >
                  {item.phase === 'queued'
                    ? 'Rimuovi dalla coda'
                    : 'Riprova download'}
                </button>
              </div>
            ))}
        </section>
        {activeDownload && activeDownload.videoId !== activeId && (
          <div className="youtube-download-status" role="status">
            <span>
              {activeDownload.phase === 'converting'
                ? 'Conversione'
                : 'Download'}{' '}
              · {titlesById[activeDownload.videoId] ?? activeDownload.videoId}
            </span>
            <button
              type="button"
              className="music-text-button"
              onClick={() => void local.cancel(activeDownload.videoId)}
            >
              Annulla download
            </button>
          </div>
        )}
        {(downloading || ready) && (
          <div className="youtube-download-status" role="status">
            <span>
              {downloading
                ? `${actionLabel} · ${entry.title}`
                : 'Compilation disponibile offline · tutte le tracce usano lo stesso audio locale.'}
            </span>
            {downloading && (
              <button
                type="button"
                className="music-text-button"
                onClick={() => void local.cancel(activeId)}
              >
                Annulla download
              </button>
            )}
            {ready && playback.videoId === activeId && playback.playing && (
              <button
                type="button"
                className="music-text-button"
                onClick={pauseYoutubeAudio}
              >
                Pausa
              </button>
            )}
          </div>
        )}
        {tracks.length > 0 && (
          <>
            <div className="youtube-track-heading">
              <span>#</span>
              <span>TITOLO</span>
              <span>INIZIO</span>
              <span />
            </div>
            <ol className="music-track-list">
              {tracks.map((track, index) => (
                <li
                  key={track.start}
                  className={`youtube-track-row ${opened === track.start ? 'is-opened' : ''}`}
                >
                  <button
                    className="youtube-track-open"
                    type="button"
                    disabled={busy}
                    onClick={() => void open(track.start)}
                    aria-label={`Apri ${track.title} da ${formatMusicTimestamp(track.start)}`}
                  >
                    <span className="youtube-track-number">
                      {opened === track.start ? (
                        <MusicIcon name="external" size={14} />
                      ) : (
                        index + 1
                      )}
                    </span>
                    <strong title={track.title}>{track.title}</strong>
                    <time>{formatMusicTimestamp(track.start)}</time>
                    <MusicIcon name="external" size={15} />
                  </button>
                  {localButton(track.start, track.title)}
                </li>
              ))}
            </ol>
          </>
        )}
        <div className="youtube-list-footer">
          <p>
            {opened !== null
              ? `Aperto su YouTube da ${formatMusicTimestamp(opened)}. I controlli di riproduzione sono nel browser.`
              : 'Apri la traccia su YouTube oppure scarica una sola volta la compilation per ascoltarla offline.'}
          </p>
          <button
            type="button"
            className="music-text-button"
            onClick={() => settings.open('music')}
          >
            Gestisci timestamp nelle Impostazioni
          </button>
        </div>
      </section>
      {(error || local.error || downloaded?.error) && (
        <p role="alert" className="music-error">
          {error || local.error || downloaded?.error}
        </p>
      )}
    </div>
  )
}
