export const stages = [
  'inquiry', 'script_sent', 'negotiating', 'accepted', 'in_production', 'delivered', 'revisions', 'completed', 'refused', 'cancelled',
] as const

const options = (values: string[]) => values.map((value) => ({ value, label: value }))
export const adTypeOptions = options(['Reel', 'Story', 'TV', 'YouTube', 'Post', 'Other'])
export const platformOptions = options(['Instagram', 'TikTok', 'YouTube', 'Facebook', 'TV', 'Other'])

export const paymentKinds = [
  { value: 'advance', label: 'Advance' },
  { value: 'partial', label: 'Partial' },
  { value: 'final', label: 'Final' },
] as const

export const paymentMethods = [
  { value: 'cash', label: 'Cash' },
  { value: 'bank_transfer', label: 'Bank transfer' },
  { value: 'jazzcash', label: 'JazzCash' },
  { value: 'easypaisa', label: 'Easypaisa' },
  { value: 'cheque', label: 'Cheque' },
  { value: 'card', label: 'Card' },
  { value: 'other', label: 'Other' },
] as const

export const productStatuses = [
  { value: 'not_needed', label: 'Not needed' },
  { value: 'awaiting', label: 'Awaiting' },
  { value: 'received', label: 'Received' },
  { value: 'returned', label: 'Returned' },
] as const

export const labelOf = (list: ReadonlyArray<{ value: string; label: string }>, value: string | null | undefined) =>
  list.find((o) => o.value === value)?.label ?? ''
