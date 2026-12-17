// Mirrors the limits of the `scripts` storage bucket (migration 3).
import { formatFileSize } from './format'

export const SCRIPT_MAX_BYTES = 25 * 1024 * 1024

const types: Record<string, string> = {
  pdf: 'application/pdf',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  txt: 'text/plain',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  gif: 'image/gif',
  heic: 'image/heic',
  heif: 'image/heif',
}

export const SCRIPT_ACCEPT = Object.keys(types).map((ext) => `.${ext}`).join(',')

/** The type comes from the extension: browsers often leave it empty for HEIC and DOCX. */
export const scriptContentType = (name: string) => types[name.split('.').pop()?.toLowerCase() ?? ''] ?? null

export function scriptFileProblem(file: { name: string; size: number }): string | null {
  if (!scriptContentType(file.name)) return 'Use a PDF, DOC, DOCX, TXT or image file'
  if (file.size > SCRIPT_MAX_BYTES) return `File is larger than ${formatFileSize(SCRIPT_MAX_BYTES)}`
  return null
}

/** Unlike crypto.randomUUID, this also works over plain http, as on a phone testing the dev server. */
export const randomId = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('')

/** Storage keys allow few characters; the original name is kept in `file_name`. */
export function safeFileName(name: string): string {
  const cleaned = name.normalize('NFKD').replace(/[^\w.-]+/g, '-').replace(/-+/g, '-').replace(/^[-.]+/, '')
  return cleaned.slice(-80) || 'file'
}

export const scriptPath = (ownerId: string, projectId: string, id: string, name: string) => `${ownerId}/${projectId}/${id}-${safeFileName(name)}`

/** Only same-app paths are followed after sign-in. */
export function safeReturnPath(from: unknown): string {
  if (typeof from !== 'string' || !/^\/(?![/\\])/.test(from) || from.startsWith('/sign-in')) return '/'
  return from
}
