import React from 'react'
import type { CourseDefinition } from '../../shared/archive'
import type { ResumeStudyTarget } from '../utils/lastStudy'
import { InlineMathTitle } from './InlineMathTitle'
import { courseColor } from '../utils/courseColor'
import { formatCourseDisplayName } from '../utils/courseFormat'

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
  const color = courseColor(lecture.courseCode, courses ?? [])
  const courseName = lecture.courseCode
    ? formatCourseDisplayName(lecture.courseCode, courses)
    : null
  const secondaryParts = [
    formatDate(lecture.recordedAt || lecture.importedAt),
    language === 'en' ? 'ENG' : 'IT',
    ...(hasPosition ? ['Nel punto lasciato'] : [])
  ]

  return (
    <section className="resume-study-card" aria-label="Riprendi lo studio">
      <div className="resume-study-accent" style={{ backgroundColor: color }} aria-hidden="true" />
      <div className="resume-study-body">
        <div className="resume-study-eyebrow">
          <span>Riprendi lo studio</span>
        </div>
        <h2 className="resume-study-title" title={title}>
          <InlineMathTitle text={title} />
        </h2>
        <div className="resume-study-meta">
          {lecture.courseCode && (
            <span
              className="resume-study-course"
              title={courseName ?? lecture.courseCode}
            >
              {lecture.courseCode}
            </span>
          )}
          <span className="resume-study-details">{secondaryParts.join(' · ')}</span>
        </div>
      </div>
      <div className="resume-study-actions">
        <button
          type="button"
          className="btn-primary resume-study-focus"
          onClick={() => onResume(target, { focus: true })}
        >
          Ritorna in focus
        </button>
      </div>
    </section>
  )
}
