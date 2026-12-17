import { createContext, useContext } from 'react'

/** Where overlays are portaled. Undefined means document.body; /dev/ui points it at a themed panel. */
export const PortalContext = createContext<HTMLElement | undefined>(undefined)
export const usePortalContainer = () => useContext(PortalContext)
