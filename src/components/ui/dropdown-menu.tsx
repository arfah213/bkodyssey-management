import { Check, type LucideIcon } from 'lucide-react'
import { DropdownMenu as M } from 'radix-ui'
import { useState, type ReactElement } from 'react'
import { cn } from '../../lib/cn'
import { usePortalContainer } from './portal'
import { optionRow, panel } from './select'
import { useBackClose } from '../../lib/overlays'

export type MenuItem = { label: string; icon?: LucideIcon; onSelect: () => void; destructive?: boolean; disabled?: boolean; checked?: boolean }

export const menuItemClass = (destructive?: boolean) => cn(optionRow, '!justify-start', destructive && '!text-danger')

export function DropdownMenu({ trigger, items }: { trigger: ReactElement; items: MenuItem[] }) {
  const container = usePortalContainer()
  const [open, setOpen] = useState(false)
  useBackClose(open, () => setOpen(false))
  return (
    <M.Root open={open} onOpenChange={setOpen}>
      <M.Trigger asChild>{trigger}</M.Trigger>
      <M.Portal container={container}>
        <M.Content align="end" sideOffset={4} collisionPadding={8} className={cn(panel, 'z-50 max-h-[var(--radix-dropdown-menu-content-available-height)] min-w-48 animate-fade overflow-y-auto overscroll-contain p-1')}>
          {items.map(({ label, icon: Icon, onSelect, destructive, disabled, checked }) => (
            <M.Item key={label} disabled={disabled} onSelect={onSelect} className={menuItemClass(destructive)}>
              {Icon && <Icon size={18} strokeWidth={1.75} aria-hidden="true" />}
              {label}
              {checked && (
                <>
                  <Check size={18} strokeWidth={1.75} className="ml-auto" aria-hidden="true" />
                  <span className="sr-only">(current)</span>
                </>
              )}
            </M.Item>
          ))}
        </M.Content>
      </M.Portal>
    </M.Root>
  )
}
