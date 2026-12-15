import { useModalFocus } from '../hooks/useModalFocus'
import React, { useEffect, useRef, useState } from 'react'
import type { useQuickCapture } from '../hooks/useQuickCapture'
import { captureGroups, copyCapture } from '../utils/quickCapture'
import { MemoTodoText } from './MemoTodoText'
import { CopyGuardDialog } from './CopyGuard'
import { isCopyProtected, readCopyGuardHours, selectCopyPhrase } from '../utils/copyGuard'

type Capture = ReturnType<typeof useQuickCapture>
export function QuickCaptureOverlay({ capture, page = false, onClosePage }: { capture: Capture; page?: boolean; onClosePage?: () => void }) {
  const [pendingCopy, setPendingCopy] = useState<{ text: string; phrase: string; groupId?: string; mode?: 'all' | 'text' | 'images' } | null>(null)
  const [editing, setEditing] = useState<string | null | undefined>(undefined)
  const [name, setName] = useState('')
  const [letter, setLetter] = useState('')
  const [error, setError] = useState('')
  const [feedback, setFeedback] = useState('')
  const [deleting, setDeleting] = useState<string | null>(null)
  const actions = useRef<HTMLDetailsElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  useModalFocus(panel, !page)
  useEffect(() => {
    const dismiss = (event: PointerEvent) => {
      if (actions.current && !actions.current.contains(event.target as Node))
        actions.current.open = false
    }
    document.addEventListener('pointerdown', dismiss)
    return () => document.removeEventListener('pointerdown', dismiss)
  }, [])
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null
    panel.current?.querySelector<HTMLInputElement>('.postit-input')?.focus()
    return () => {
      if (previous?.isConnected) previous.focus({ preventScroll: true })
    }
  }, [capture.selectedGroupId, capture.isLoaded])
  const performCopy = async (text: string, groupId?: string, mode: 'all' | 'text' | 'images' = 'all') => {
    try {
      const count = capture.copyMemo ? await capture.copyMemo(groupId, mode) : 0
      if (!capture.copyMemo) await navigator.clipboard.writeText(text)
      setPendingCopy(null)
      setFeedback(count ? mode === 'images' ? `Copiate ${count} immagini. Incolla nella chat.` : `Copiati Memo.txt e ${count} immagini. Incolla nella chat per allegare tutto insieme.` : 'Copiato negli appunti.')
      return true
    } catch {
      setFeedback('Copia non riuscita. Riprova.')
      return false
    }
  }
  const copy = async (id?: string, mode: 'all' | 'text' | 'images' = 'all') => {
    const text = copyCapture(capture.data, id)
    if (isCopyProtected(new Date(), readCopyGuardHours())) {
      setPendingCopy({ text, phrase: selectCopyPhrase(), groupId: id, mode })
      return
    }
    await performCopy(text, id, mode)
  }
  const groups = captureGroups(capture.data)
  return (
    <div className={page ? "memo-page" : "quick-capture-backdrop"} onClick={page ? undefined : capture.closeOverlay}>
      <div
        className="quick-capture-deck"
        ref={panel}
        role={page ? "region" : "dialog"}
        aria-modal={page ? undefined : true}
        aria-label="Memo"
        onClick={(event) => event.stopPropagation()}
        onKeyDown={(event) => {
          if (page || event.key !== 'Tab') return
          const items = Array.from(
            panel.current?.querySelectorAll<HTMLElement>(
              'button:not(:disabled), input:not(:disabled), textarea:not(:disabled), select:not(:disabled), summary'
            ) ?? []
          ).filter((element) => element.getClientRects().length)
          const first = items[0],
            last = items.at(-1)
          if (event.shiftKey && document.activeElement === first) {
            event.preventDefault()
            last?.focus()
          } else if (!event.shiftKey && document.activeElement === last) {
            event.preventDefault()
            first?.focus()
          }
        }}
      >
        <header className="memo-heading">
          <div>
            <span className="memo-eyebrow">IL TUO SPAZIO</span>
            <h2>Memo</h2>
            <p>Attività e appunti, organizzati per gruppo. Ctrl+V per aggiungere immagini; Ctrl+M o Ctrl+P per aprire Memo.</p>
          </div>
          <div className="memo-heading-actions">
            <span className="memo-progress">
              {capture.todos.filter((todo) => !todo.completed).length} da fare
            </span>
            <button
              type="button"
              className="memo-close"
              onClick={page ? onClosePage : capture.closeOverlay}
              aria-label="Chiudi Memo"
            >
              ×
            </button>
          </div>
        </header>
        <div className="capture-toolbar memo-main-toolbar">
          <nav aria-label="Gruppi delle catture">
            {[{ id: 'all', name: 'Tutti', shortcut: '' }, ...groups].map(
              (group) => (
                <button
                  type="button"
                  key={group.id}
                  aria-pressed={capture.selectedGroupId === group.id}
                  disabled={!capture.isLoaded}
                  onClick={() => {
                    capture.selectGroup(group.id)
                    setFeedback('')
                    setEditing(undefined)
                    setDeleting(null)
                    if (actions.current) actions.current.open = false
                  }}
                >
                  {group.name}
                  {group.shortcut && ` · Alt+${group.shortcut}`}
                </button>
              )
            )}
          </nav>
          <button
            type="button"
            disabled={!capture.isLoaded}
            onClick={() => {
              setEditing(null)
              setName('')
              setLetter('')
              setError('')
            }}
          >
            + Gruppo
          </button>
        </div>
        <div className="memo-view-actions">
          <div>
            <h3>
              {capture.selectedGroupId === 'all'
                ? 'Tutte le attività'
                : groups.find((group) => group.id === capture.selectedGroupId)
                    ?.name}
            </h3>
            <span>
              {capture.selectedGroupId === 'all'
                ? 'Una lista, tutti i gruppi'
                : 'Attività e appunti del gruppo'}
            </span>
          </div>
          <div className="memo-view-buttons">
            <button
              type="button"
              disabled={!capture.isLoaded}
              onClick={() =>
                void copy(
                  capture.selectedGroupId === 'all'
                    ? undefined
                    : capture.selectedGroupId
                )
              }
            >
              {capture.selectedGroupId === 'all'
                ? 'Copia tutto'
                : 'Copia gruppo'}
            </button>
            {(capture.images?.length ?? 0) > 0 && <>
              <button type="button" onClick={() => void copy(capture.selectedGroupId === 'all' ? undefined : capture.selectedGroupId, 'text')}>Copia solo testo</button>
              <button type="button" onClick={() => void copy(capture.selectedGroupId === 'all' ? undefined : capture.selectedGroupId, 'images')}>Copia immagini</button>
            </>}
            {capture.selectedGroupId !== 'all' && (
              <details
                className="memo-group-actions"
                ref={actions}
                onKeyDown={(event) => {
                  if (event.key === 'Escape' && actions.current?.open) {
                    event.preventDefault()
                    event.stopPropagation()
                    actions.current.open = false
                    actions.current.querySelector('summary')?.focus()
                  }
                }}
              >
                <summary aria-label="Azioni gruppo">⋯</summary>
                <div className="memo-group-action-list">
                  <button
                    type="button"
                    disabled={!capture.isLoaded}
                    onClick={() => {
                      void copy()
                      if (actions.current) actions.current.open = false
                    }}
                  >
                    Copia tutto
                  </button>
                  {capture.selectedGroupId !== '' && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          const group = groups.find(
                            (item) => item.id === capture.selectedGroupId
                          )!
                          setEditing(group.id)
                          setName(group.name)
                          setLetter(group.shortcut)
                          setError('')
                          if (actions.current) actions.current.open = false
                        }}
                      >
                        Modifica gruppo
                      </button>
                      <button
                        type="button"
                        className="memo-danger-action"
                        onClick={() => {
                          setDeleting(capture.selectedGroupId)
                          if (actions.current) actions.current.open = false
                        }}
                      >
                        Elimina gruppo
                      </button>
                    </>
                  )}
                </div>
              </details>
            )}
          </div>
        </div>
        {capture.error && (
          <p role="alert">
            {capture.error}{' '}
            {capture.isLoaded && (
              <button onClick={() => void capture.retrySave()}>
                Riprova salvataggio
              </button>
            )}
          </p>
        )}
        {feedback && <p role="status">{feedback}</p>}
        {editing !== undefined && (
          <form
            className="capture-toolbar memo-group-form"
            onSubmit={(event) => {
              event.preventDefault()
              const problem = capture.saveGroup(editing, name, letter)
              if (problem) setError(problem)
              else {
                setEditing(undefined)
                setError('')
              }
            }}
          >
            <label>
              Nome{' '}
              <input
                value={name}
                maxLength={80}
                onChange={(event) => setName(event.target.value)}
                autoFocus
              />
            </label>
            <label>
              Lettera{' '}
              <input
                value={letter}
                maxLength={1}
                onChange={(event) =>
                  setLetter(event.target.value.toUpperCase())
                }
              />
            </label>
            <button type="submit">Salva gruppo</button>
            <button type="button" onClick={() => setEditing(undefined)}>
              Annulla
            </button>
            {error && <span role="alert">{error}</span>}
          </form>
        )}
        {capture.selectedGroupId === 'all' && (
          <>
            <CaptureGroup capture={capture} groupId="" notes="" all />
            <details className="memo-all-notes">
              <summary>Appunti</summary>
              {groups.map((group) => (
                <details key={group.id}>
                  <summary>{group.name}</summary>
                  <CaptureGroup
                    capture={capture}
                    groupId={group.id}
                    notes={group.notes}
                    notesOnly
                  />
                </details>
              ))}
            </details>
          </>
        )}
        {groups
          .filter((group) => capture.selectedGroupId === group.id)
          .map((group) => (
            <section
              key={group.id}
              className="capture-group"
              aria-label={group.name}
            >
              {deleting === group.id && (
                <div role="alert" className="memo-delete-confirm">
                  Eliminare «{group.name}»? Attività e note verranno spostate in
                  Senza tag.
                  <button
                    onClick={() => {
                      capture.deleteGroup(group.id)
                      setDeleting(null)
                    }}
                  >
                    Conferma eliminazione
                  </button>
                  <button onClick={() => setDeleting(null)}>Annulla</button>
                </div>
              )}
              <CaptureGroup
                capture={capture}
                groupId={group.id}
                notes={group.notes}
              />
            </section>
          ))}
      </div>
      {pendingCopy && <CopyGuardDialog phrase={pendingCopy.phrase} onCancel={() => setPendingCopy(null)} onConfirm={() => performCopy(pendingCopy.text, pendingCopy.groupId, pendingCopy.mode)} />}
    </div>
  )
}
function CaptureGroup({
  capture,
  groupId,
  notes,
  all = false,
  notesOnly = false
}: {
  capture: Capture
  groupId: string
  notes: string
  all?: boolean
  notesOnly?: boolean
}) {
  const [draft, setDraft] = useState('')
  const [newGroup, setNewGroup] = useState('')
  const todos = capture.todos.filter(
    (todo) => all || (todo.groupId ?? '') === groupId
  )
  return (
    <fieldset
      className={`quick-capture-grid capture-fields${all || notesOnly ? ' memo-compact-fields' : ''}`}
      disabled={!capture.isLoaded}
      onPaste={event => {
        if (capture.scope === 'session') return
        const files = Array.from(event.clipboardData.files).filter(file => file.type.startsWith('image/'))
        if (!files.length) return
        const field = event.target
        if (!(field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement)) return
        event.preventDefault()
        const todoId = field.closest<HTMLElement>('[data-memo-todo]')?.dataset.memoTodo
        const targetGroup = todoId ? capture.todos.find(todo => todo.id === todoId)?.groupId ?? '' : all ? newGroup : groupId
        const text = field.value, start = field.selectionStart ?? text.length, end = field.selectionEnd ?? start
        if (todoId) capture.updateTodoText(todoId, text)
        void capture.attachImages(files, targetGroup, todoId, field.matches('.postit-textarea') ? undefined : text, start, end)
          .then(() => { if (field.matches('.postit-input')) setDraft(previous => previous === text ? '' : previous) }).catch(() => {})
      }}
    >
      {!notesOnly && (
        <div className="postit-card postit-todo">
          <div className="postit-header">
            <span className="postit-title">Cose da fare</span>
            {todos.some((todo) => todo.completed) && (
              <button
                className="memo-clear-completed"
                onClick={() =>
                  capture.clearCompletedTodos(all ? undefined : groupId)
                }
              >
                Pulisci completati
              </button>
            )}
          </div>
          <form
            className="postit-input-row"
            onSubmit={(event) => {
              event.preventDefault()
              if (draft.trim()) {
                capture.addTodo(draft, all ? newGroup : groupId)
                setDraft('')
              }
            }}
          >
            {all && (
              <select
                aria-label="Gruppo nuova attività"
                value={newGroup}
                onChange={(event) => setNewGroup(event.target.value)}
              >
                {captureGroups(capture.data).map((group) => (
                  <option key={group.id} value={group.id}>
                    {group.name}
                  </option>
                ))}
              </select>
            )}
            <input
              placeholder="Aggiungi un’attività e premi Invio"
              className="postit-input"
              aria-label="Nuova attività"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              maxLength={10000}
            />
            <button
              className="memo-add-todo"
              type="submit"
              disabled={!draft.trim()}
              aria-label="Aggiungi attività"
            >
              +
            </button>
          </form>
          <div className="postit-todo-list">
            {!todos.length && (
              <p className="memo-empty">
                Nessuna attività. Aggiungi la prima qui sopra.
              </p>
            )}
            {todos.map((todo) => (
              <div
                key={todo.id}
                data-memo-todo={todo.id}
                className={`todo-item-row ${todo.completed ? 'is-completed' : ''}`}
              >
                <button
                  className={`todo-checkbox ${todo.completed ? 'checked' : ''}`}
                  aria-label="Completa attività"
                  aria-pressed={todo.completed}
                  onClick={() => capture.toggleTodo(todo.id)}
                >
                  {todo.completed ? '✓' : ''}
                </button>
                <MemoTodoText
                  text={todo.text}
                  onSave={(text) => capture.updateTodoText(todo.id, text)}
                />
                <select
                  aria-label="Sposta attività nel gruppo"
                  value={todo.groupId ?? ''}
                  onChange={(event) =>
                    capture.moveTodo(todo.id, event.target.value)
                  }
                >
                  {captureGroups(capture.data).map((group) => (
                    <option key={group.id} value={group.id}>
                      {group.name}
                    </option>
                  ))}
                </select>
                <button
                  className="todo-delete-btn"
                  aria-label="Elimina attività"
                  onClick={() => capture.deleteTodo(todo.id)}
                >
                  ×
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
      {all && <MemoImageGallery capture={capture} />}
      {!all && (
        <div className="postit-card postit-notes">
          <div className="postit-header">
            <span className="postit-title">Note</span>
          </div>
          <div className="postit-notes-body">
            <textarea
              className="postit-textarea"
              placeholder="Annota idee, promemoria e cose da approfondire…"
              aria-label="Note del gruppo"
              value={notes}
              maxLength={1000000}
              spellCheck={false}
              onChange={(event) =>
                capture.updateNotes(event.target.value, groupId)
              }
              onKeyDown={(event) => {
                if (
                  !(event.ctrlKey || event.metaKey) ||
                  event.key.toLowerCase() !== 'b'
                )
                  return
                event.preventDefault()
                const field = event.currentTarget,
                  start = field.selectionStart,
                  end = field.selectionEnd
                capture.updateNotes(
                  notes.slice(0, start) +
                    '**' +
                    notes.slice(start, end) +
                    '**' +
                    notes.slice(end),
                  groupId
                )
                requestAnimationFrame(() => {
                  field.focus()
                  field.setSelectionRange(start + 2, end + 2)
                })
              }}
            />
          </div>
          {!notesOnly && <MemoImageGallery capture={capture} />}
        </div>
      )}
    </fieldset>
  )
}

function MemoImageGallery({ capture }: { capture: Capture }) {
  const [urls, setUrls] = useState<Record<string, string>>({})
  const [error, setError] = useState('')
  const images = (capture.images ?? []).filter(image => capture.selectedGroupId === 'all' || (image.groupId ?? '') === capture.selectedGroupId)
  const ids = images.map(image => image.id).join(',')
  useEffect(() => {
    let alive = true
    for (const id of ids.split(',').filter(Boolean)) {
      void window.archive.readMemoImage(id).then(url => { if (alive) setUrls(previous => ({ ...previous, [id]: url })) }).catch(() => { if (alive) setError('Una immagine non è disponibile. Aggiungila nuovamente prima di copiare.') })
    }
    return () => { alive = false }
  }, [ids])
  if (!images.length) return null
  return <section className="memo-image-gallery" aria-label="Immagini nei Memo"><h3>Immagini · {images.length}</h3>
    <p>Incolla immagini con Ctrl+V in un’attività o nelle note. I numeri corrispondono ai riferimenti nel testo.</p>
    {error && <p role="alert">{error}</p>}
    <div>{images.map(image => <figure key={image.id}>
      {urls[image.id] ? <img src={urls[image.id]} alt={`IMMAGINE ${image.number}`} /> : <span>Caricamento…</span>}
      <figcaption title={`IMMAGINE ${image.number}`}>#{image.number} <button type="button" aria-label={`Rimuovi IMMAGINE ${image.number}`} onClick={() => capture.removeImage(image.id)}>×</button></figcaption>
    </figure>)}</div>
  </section>
}

import './memo.css'
