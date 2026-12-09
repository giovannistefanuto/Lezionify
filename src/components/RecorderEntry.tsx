import { useState } from 'react'
import { UsbRecorderModal } from './UsbRecorderModal'
import { RepetitionWindow } from './RepetitionWindow'
import type { CourseDefinition } from '../../shared/archive'
import '../repetition.css'

export function RecorderEntry(props: {
  onClose: () => void
  onRefreshLibrary: () => Promise<unknown>
  onNotice: (message: string) => void
  courses: CourseDefinition[]
}) {
  const [repeat, setRepeat] = useState(false)
  return repeat ? <RepetitionWindow autoStart onClose={props.onClose} /> : <UsbRecorderModal isOpen {...props} onOpenRepetition={() => setRepeat(true)} />
}

export function RecorderOverlays({ showUsb, showRepetitions, onCloseUsb, onCloseRepetitions, ...props }: {
  showUsb: boolean
  showRepetitions: boolean
  onCloseUsb: () => void
  onCloseRepetitions: () => void
  onRefreshLibrary: () => Promise<unknown>
  onNotice: (message: string) => void
  courses: CourseDefinition[]
}) {
  if (showRepetitions) return <RepetitionWindow onClose={onCloseRepetitions} />
  if (showUsb) return <RecorderEntry {...props} onClose={onCloseUsb} />
  return null
}
