/** PLAN.md 6.11: phone below 768px gets sheets, everything wider a side drawer. */
export const DRAWER_FROM = 768
export const overlayKind = (width: number): 'sheet' | 'drawer' => (width >= DRAWER_FROM ? 'drawer' : 'sheet')
