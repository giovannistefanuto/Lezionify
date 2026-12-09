import { afterEach, expect, it, vi } from 'vitest'
import { mkdtemp, writeFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { ArchiveService } from '../../electron/main/archive'
import { logger } from '../../electron/main/logger'
import { SettingsService } from '../../electron/main/settings'
import { scanAudioFiles } from '../../electron/main/usbDetector'

let root = ''
afterEach(async () => { vi.restoreAllMocks(); if (root) await rm(root, { recursive: true, force: true }) })
it('requires confirmation before importing and preserves the chosen course and time', async () => {
  root = await mkdtemp(join(tmpdir(), 'manual-audio-'))
  const audio = join(root, 'recording.mp3')
  await writeFile(audio, 'synthetic audio')
  const archive = new ArchiveService(join(root, 'library'), undefined, true)
  await archive.initialize()
  const queue = vi.spyOn(archive, 'queueAutomaticLectureProcessing').mockImplementation(() => {})
  const settings = new SettingsService(join(root, 'library'))
  await settings.saveSettings({ courses: { TEST: { code: 'TEST', name: 'Corso sintetico', cfu: 6, lectureHours: 40, individualStudyHours: 100, totalHours: 140, schedule: [] } } })
  const selection = await archive.prepareAudioImport([audio])
  expect(await archive.listLectures()).toHaveLength(0)
  expect(queue).not.toHaveBeenCalled()
  const result = await archive.confirmAudioImport(selection.token, [{ id: selection.files[0].id, courseCode: 'TEST', recordedAt: '2026-11-24T10:30' }])
  expect(result.imported[0].recordedAt).toBe('2026-11-24T10:30')
  expect(result.imported[0].courseCode).toBe('TEST')
  expect(queue).toHaveBeenCalledExactlyOnceWith([result.imported[0].id], false)
  archive.destroy()
  await expect(archive.confirmAudioImport(selection.token, [])).rejects.toThrow()
})
it.each([false, true])('honors explicit AI choice %s and stores the optional title', async queueRequested => {
  root = await mkdtemp(join(tmpdir(), 'manual-audio-consent-'))
  const audio = join(root, 'recording.mp3')
  await writeFile(audio, 'synthetic audio consent')
  const archive = new ArchiveService(join(root, 'library'), undefined, true)
  await archive.initialize()
  try {
    const queue = vi.spyOn(archive, 'queueAutomaticLectureProcessing').mockImplementation(() => {})
    const selection = await archive.prepareAudioImport([audio])
    const result = await archive.confirmAudioImport(selection.token, [{ id: selection.files[0].id, courseCode: null, recordedAt: '2026-12-09T10:30', title: 'Titolo sintetico' }], queueRequested)
    expect(result.imported[0].title).toBe('Titolo sintetico')
    if (queueRequested) expect(queue).toHaveBeenCalledExactlyOnceWith([result.imported[0].id], true)
    else expect(queue).not.toHaveBeenCalled()
  } finally { archive.destroy() }
})
it('scopes manual processing to the selected course, including an empty selection', async () => {
  root = await mkdtemp(join(tmpdir(), 'course-pipeline-scope-'))
  const archive = new ArchiveService(join(root, 'library'), undefined, false)
  await archive.initialize()
  try {
    const audio = join(root, 'recording.mp3')
    await writeFile(audio, 'synthetic scope')
    const result = await archive.importFiles([audio])
    const start = vi.spyOn((archive as any).archivePipeline, 'start').mockResolvedValue({ started: false, status: {} })
    await archive.startArchivePipeline('OTHER')
    expect(start.mock.calls[0][0]).toMatchObject({ lectureIds: [] })
    await archive.startArchivePipeline('Senza corso')
    expect(start.mock.calls[1][0]).toMatchObject({ lectureIds: [result.imported[0].id] })
    await archive.startArchivePipeline()
    expect(start.mock.calls[2][0]).toMatchObject({ lectureIds: undefined })
  } finally { archive.destroy() }
})
it('does not emit routine scan timing logs repeatedly', async () => {
  root = await mkdtemp(join(tmpdir(), 'scan-log-'))
  const log = vi.spyOn(logger, 'info')
  await scanAudioFiles(root)
  await scanAudioFiles(root)
  expect(log.mock.calls.filter(call => call[1] === 'Tempi scansione locale (ms).')).toHaveLength(0)
})
