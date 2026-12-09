export interface AudioImportFile { confidencePercentage?: number; matchedCourseCode?: string; matchReason?: string; id: string; name: string; courseCode: string | null; recordedAt: string; title?: string }
export interface AudioImportSelection { token: string; files: AudioImportFile[] }
export interface AudioImportMetadata { id: string; courseCode: string | null; recordedAt: string; title?: string }
