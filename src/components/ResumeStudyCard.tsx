import React from 'react'
import type { CourseDefinition } from '../../shared/archive'
import type { ResumeStudyTarget } from '../utils/lastStudy'
import { InlineMathTitle } from './InlineMathTitle'
import { courseColor } from '../utils/courseColor'
import { formatCourseDisplayName } from '../utils/courseFormat'
import { describeLectureStudy } from '../utils/lectureRowStatus'

interface ResumeStudyCardProps {
  target: ResumeStudyTarget
  courses?: CourseDefinition[]
  formatDate: (value: string) => string
  onResume: (target: ResumeStudyTarget, options?: { focus?: boolean }) => void
}

export const ResumeStudyCard: React.FC<ResumeStudyCardProps> = ({
  target,
  courses,
  formatDate,
  onResume
}) => {
  const { lecture, language, hasPosition } = target
  const title = lecture.title?.trim() || lecture.sourceAudioFileName || lecture.audioFileName
  const study = describeLectureStudy(lecture.studyStatus)
  const color = courseColor(lecture.courseCode, courses ?? [])

  return (
    <section className="resume-study-card" aria-label="Riprendi lo studio">
      <div className="resume-study-accent" style={{ backgroundColor: color }} aria-hidden="true" />
      <div className="resume-study-body">
        <div className="resume-study-eyebrow">
          <span>Riprendi lo studio</span>
          <span className="resume-study-chip">{language === 'en' ? 'ENG' : 'IT'}</span>
          <span className="resume-study-chip is-muted">
            {hasPosition ? 'Nel punto lasciato' : 'Dall’inizio'}
          </span>
          <span className={`resume-study-chip is-status ${study.cls}`}>
            {study.visibleLabel}
          </span>
        </div>
        <h2 className="resume-study-title" title={title}>
          <InlineMathTitle text={title} />
        </h2>
        <div className="resume-study-meta">
          {lecture.courseCode && (
            <span
              className="lecture-row-course-tag"
              title={formatCourseDisplayName(lecture.courseCode, courses)}
            >
              {lecture.courseCode}
            </span>
          )}
          <span>{formatDate(lecture.recordedAt || lecture.importedAt)}</span>
        </div>
      </div>
      <div className="resume-study-actions">
        <button
          type="button"
          className="btn-primary resume-study-primary"
          onClick={() => onResume(target, { focus: false })}
        >
          Riprendi
        </button>
        <button
          type="button"
          className="btn-secondary resume-study-focus"
          onClick={() => onResume(target, { focus: true })}
        >
          Focus
        </button>
      </div>
    </section>
  )
}
