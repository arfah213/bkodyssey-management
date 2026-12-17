import type { ReactNode } from 'react'
import { DRAWER_FROM } from '../../lib/layout'
import { useMediaQuery } from '../../lib/useMediaQuery'
import { BottomSheet } from '../ui'
import { Drawer, type DrawerSize } from './drawer'

type Props = { open: boolean; onOpenChange: (open: boolean) => void; title: string; size?: DrawerSize; footer?: ReactNode; children?: ReactNode }

/** Sheet on phone, drawer otherwise. Screens never choose. */
export function FormOverlay({ size, ...props }: Props) {
  const drawer = useMediaQuery(`(min-width: ${DRAWER_FROM}px)`)
  return drawer ? <Drawer size={size} {...props} /> : <BottomSheet {...props} />
}
