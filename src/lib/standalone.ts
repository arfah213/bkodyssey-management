// The iPhone home-screen app. Opening a blob link there can strand the owner in a
// viewer with no way back, so files leave it through the share sheet only.

export type Device = { standalone: boolean; ios: boolean; canShare: boolean }
export type ExportChoice = { share: boolean; download: boolean; message: string | null }

export const NO_SHARE_MESSAGE = "This home-screen app can't share or download files. Open Bkodyssey in Safari to download it."

export function exportChoice({ standalone, ios, canShare }: Device): ExportChoice {
  const download = !(standalone && ios)
  return { share: canShare, download, message: !canShare && !download ? NO_SHARE_MESSAGE : null }
}

/** iPadOS reports itself as a Mac, but has a touch screen. */
export const isIOS = (userAgent: string, touchPoints: number) => /iP(hone|ad|od)/.test(userAgent) || (userAgent.includes('Macintosh') && touchPoints > 1)

export const isStandalone = () => (navigator as Navigator & { standalone?: boolean }).standalone === true || window.matchMedia('(display-mode: standalone)').matches

export function device(file: File): Device {
  return {
    standalone: isStandalone(),
    ios: isIOS(navigator.userAgent, navigator.maxTouchPoints),
    canShare: Boolean(navigator.canShare?.({ files: [file] })),
  }
}
