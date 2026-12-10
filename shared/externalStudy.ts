export type ExternalStudyPauseReason = 'recovered' | 'system' | 'stall'

export interface ExternalStudyState {
  status: 'idle' | 'running' | 'paused'
  courseCode: string | null
  seconds: number
  recovered?: boolean
  pauseReason?: ExternalStudyPauseReason
  error?: string
}

export type ExternalStudyCommand =
  | { type: 'start'; courseCode: string }
  | { type: 'pause'; reason?: 'system' }
  | { type: 'resume' | 'stop' | 'discard' }
