import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it } from 'vitest'
import { ResumeStudyCard } from '../../src/components/ResumeStudyCard'
import type { Lecture } from '../../shared/archive'

const lecture: Lecture = {
  id: 'lec-1',
  courseCode: 'SO',
  title: 'Scheduling della CPU',
  recordedAt: '2026-12-08T10:00:00.000Z',
  importedAt: '2026-12-08T10:00:00.000Z',
  updatedAt: '2026-12-08T10:00:00.000Z',
  audioFileName: 'audio.mp3',
  sourceAudioFileName: 'audio.mp3',
  status: 'completed',
  studyStatus: 'in_progress'
}

it('mostra un solo pulsante Ritorna in focus e metadati essenziali senza eccesso di tag', () => {
  const html = renderToStaticMarkup(
    createElement(ResumeStudyCard, {
      target: { lecture, language: 'it', hasPosition: true },
      formatDate: () => '08/12/2026',
      onResume: () => {}
    })
  )

  expect(html).toContain('Ritorna in focus')
  expect(html).not.toContain('>Riprendi<')
  expect(html).not.toContain('resume-study-chip')
  expect(html).toContain('Scheduling della CPU')
  expect(html).toContain('SO')
  expect(html).toContain('08/12/2026 · IT · Nel punto lasciato')
})

it('omette Nel punto lasciato quando non esiste una posizione salvata', () => {
  const html = renderToStaticMarkup(
    createElement(ResumeStudyCard, {
      target: { lecture, language: 'en', hasPosition: false },
      formatDate: () => '08/12/2026',
      onResume: () => {}
    })
  )

  expect(html).toContain('08/12/2026 · ENG')
  expect(html).not.toContain('Nel punto lasciato')
  expect(html).not.toContain('Dall’inizio')
})
