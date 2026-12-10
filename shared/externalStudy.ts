export type ExternalStudyPauseReason = 'recovered' | 'system' | 'stall' | 'suspend-cap'

export interface ExternalStudySuspendNotice {
  addedSeconds: number
  capped: boolean
}

export interface ExternalStudyState {
  status: 'idle' | 'running' | 'paused'
  courseCode: string | null
  seconds: number
  recovered?: boolean
  pauseReason?: ExternalStudyPauseReason
  suspendNotice?: ExternalStudySuspendNotice
  error?: string
}

export type ExternalStudyCommand =
  | { type: 'start'; courseCode: string }
  | { type: 'pause'; reason?: 'system' }
  | {
      type:
        | 'resume'
        | 'stop'
        | 'discard'
        | 'confirm-suspend'
        | 'discard-suspend'
    }
