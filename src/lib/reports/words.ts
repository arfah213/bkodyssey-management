// Status words and their colours, shared with the screen's pills. Files can't read CSS
// variables, so the light-theme values of PLAN.md 6.1 are repeated here.
import type { ProjectStage } from '../project-rules'

export type Tone = 'info' | 'success' | 'neutral'
export type PaymentStatusKey = 'no_price' | 'unpaid' | 'advance_paid' | 'paid'

export const stageLabels: Record<ProjectStage, string> = {
  inquiry: 'Inquiry',
  script_sent: 'Script sent',
  negotiating: 'Negotiating',
  accepted: 'Accepted',
  in_production: 'In production',
  delivered: 'Delivered',
  revisions: 'Revisions',
  completed: 'Completed',
  refused: 'Refused',
  cancelled: 'Cancelled',
}
export const stageTones: Record<ProjectStage, Tone> = {
  inquiry: 'info',
  script_sent: 'info',
  negotiating: 'info',
  accepted: 'info',
  in_production: 'info',
  delivered: 'success',
  revisions: 'info',
  completed: 'success',
  refused: 'neutral',
  cancelled: 'neutral',
}
export const paymentStatusLabels: Record<PaymentStatusKey, string> = { no_price: 'No price', unpaid: 'Unpaid', advance_paid: 'Advance paid', paid: 'Paid' }
export const paymentStatusTones: Record<PaymentStatusKey, Tone> = { no_price: 'neutral', unpaid: 'info', advance_paid: 'info', paid: 'success' }

export const colors = {
  ink: '#020712',
  text: '#16181D',
  muted: '#6E6B64',
  border: '#E7E2D7',
  band: '#F3F0E8',
  brand: '#FCD50F',
  info: '#2F5FB8',
  success: '#297C4E',
  neutral: '#716E67',
  white: '#FFFFFF',
} as const
