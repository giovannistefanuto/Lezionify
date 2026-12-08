export interface ExternalStudyState {
  status: 'idle' | 'running' | 'paused'
  courseCode: string | null
  seconds: number
  recovered?: boolean
  error?: string
}
export type ExternalStudyCommand =
  | { type: 'start'; courseCode: string }
  | { type: 'pause' | 'resume' | 'stop' | 'discard' }
