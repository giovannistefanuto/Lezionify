import type { Lecture, StudyStatus } from '../../shared/archive'

export interface LectureMaterialDescriptor {
  code: string
  note: string | null
  cls: 'pipeline-md' | 'pipeline-partial' | 'pipeline-txt' | 'pipeline-audio' | 'pipeline-error'
  tooltip: string
}

export interface LectureStudyDescriptor {
  cls: 'badge-done' | 'badge-inprogress' | 'badge-todo'
  visibleLabel: 'Studiata' | 'In corso' | 'Da studiare'
  accessibleLabel: string
  tooltip: string
}

export function describeLectureMaterial(lecture: Lecture): LectureMaterialDescriptor {
  if (lecture.missingAudio) {
    return {
      code: 'Audio mancante',
      note: null,
      cls: 'pipeline-error',
      tooltip: 'Il file audio originale non è presente nella cartella locale'
    }
  }
  if (lecture.markdownFileName && lecture.markdownEnFileName) {
    if (lecture.markdownEnNeedsUpdate) {
      return {
        code: 'IT/ENG',
        note: 'ENG da aggiornare',
        cls: 'pipeline-partial',
        tooltip: 'Dispensa italiana aggiornata: la versione inglese è da rigenerare'
      }
    }
    if (lecture.examNotesStatus === 'failed') {
      return {
        code: 'IT/ENG',
        note: 'Note esame?',
        cls: 'pipeline-partial',
        tooltip: 'Dispensa bilingue pronta; estrazione note d’esame da verificare'
      }
    }
    if (lecture.courseCode && (lecture.courseLogisticsStatus === 'pending' || lecture.courseLogisticsStatus === 'failed')) {
      return {
        code: 'IT/ENG',
        note: 'Note corso?',
        cls: 'pipeline-partial',
        tooltip: 'Dispensa bilingue pronta; aggiornamento delle note del corso da completare'
      }
    }
    return {
      code: 'IT/ENG',
      note: null,
      cls: 'pipeline-md',
      tooltip: 'Dispensa didattica bilingue (Italiano + Inglese con formule LaTeX)'
    }
  }
  if (lecture.markdownFileName) {
    if (lecture.examNotesStatus === 'failed') {
      return {
        code: 'IT',
        note: 'Note esame?',
        cls: 'pipeline-partial',
        tooltip: 'Dispensa italiana pronta; note d’esame da verificare e versione inglese mancante'
      }
    }
    if (lecture.courseCode && (lecture.courseLogisticsStatus === 'pending' || lecture.courseLogisticsStatus === 'failed')) {
      return {
        code: 'IT',
        note: 'Note corso?',
        cls: 'pipeline-partial',
        tooltip: 'Dispensa italiana pronta; note del corso da completare e versione inglese mancante'
      }
    }
    return {
      code: 'IT',
      note: 'ENG mancante',
      cls: 'pipeline-partial',
      tooltip: 'Dispensa italiana pronta; versione inglese mancante'
    }
  }
  if (lecture.markdownEnFileName) {
    return {
      code: 'ENG',
      note: 'IT mancante',
      cls: 'pipeline-partial',
      tooltip: 'Solo dispensa inglese presente; dispensa italiana mancante'
    }
  }
  if (lecture.status === 'transcript-available') {
    return {
      code: 'TXT',
      note: 'Dispensa mancante',
      cls: 'pipeline-txt',
      tooltip: 'Trascrizione grezza pronta per generare la dispensa'
    }
  }
  return {
    code: 'Audio',
    note: 'Solo audio',
    cls: 'pipeline-audio',
    tooltip: 'File audio senza trascrizione'
  }
}

export function describeLectureStudy(status: StudyStatus | string): LectureStudyDescriptor {
  switch (status) {
    case 'completata':
      return {
        cls: 'badge-done',
        visibleLabel: 'Studiata',
        accessibleLabel: 'Stato: Studiata',
        tooltip: 'Stato di studio: Studiata'
      }
    case 'in-corso':
      return {
        cls: 'badge-inprogress',
        visibleLabel: 'In corso',
        accessibleLabel: 'Stato: In corso',
        tooltip: 'Stato di studio: In corso'
      }
    default:
      return {
        cls: 'badge-todo',
        visibleLabel: 'Da studiare',
        accessibleLabel: 'Stato: Da studiare',
        tooltip: 'Stato di studio: Da studiare'
      }
  }
}
