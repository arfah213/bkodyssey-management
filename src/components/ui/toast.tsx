import { CircleAlert, CircleCheck, RefreshCw, Undo2, X } from 'lucide-react'
import { Toast as T } from 'radix-ui'
import { createContext, useCallback, useContext, useState, type HTMLAttributes, type ReactNode } from 'react'
import { cn } from '../../lib/cn'
import { Button, IconButton } from './button'

export type ToastKind = 'success' | 'error' | 'undo' | 'update'
/** `action` adds a button; an update stays until it is used or dismissed. */
export type ToastInput = { kind: ToastKind; message: string; onUndo?: () => void; action?: { label: string; onClick: () => void } }

const icons = {
  success: <CircleCheck size={20} strokeWidth={1.75} className="shrink-0 text-success" aria-hidden="true" />,
  error: <CircleAlert size={20} strokeWidth={1.75} className="shrink-0 text-danger" aria-hidden="true" />,
  undo: <Undo2 size={20} strokeWidth={1.75} className="shrink-0 text-muted" aria-hidden="true" />,
  update: <RefreshCw size={20} strokeWidth={1.75} className="shrink-0 text-info" aria-hidden="true" />,
}

type SurfaceProps = HTMLAttributes<HTMLDivElement> & { kind: ToastKind; message: ReactNode; action?: ReactNode; close?: ReactNode }

export function ToastSurface({ kind, message, action, close, className, ...props }: SurfaceProps) {
  return (
    <div className={cn('flex min-h-12 w-full items-center gap-3 rounded-card hair border-line bg-surface py-1 pl-3 pr-1 shadow-float', className)} {...props}>
      {icons[kind]}
      <div className="min-w-0 flex-1 text-body">{message}</div>
      {action}
      {close}
    </div>
  )
}

const ToastContext = createContext<((toast: ToastInput) => void) | null>(null)

export function useToast() {
  const show = useContext(ToastContext)
  if (!show) throw new Error('useToast needs ToastProvider')
  return show
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Array<ToastInput & { id: number }>>([])
  const show = useCallback((toast: ToastInput) => setToasts((all) => [...all.filter((t) => t.kind === 'update'), ...all.filter((t) => t.kind !== 'update').slice(-2), { ...toast, id: Date.now() + Math.random() }]), [])
  const remove = (id: number) => setToasts((all) => all.filter((t) => t.id !== id))

  return (
    <ToastContext.Provider value={show}>
      <T.Provider swipeDirection="right">
        {children}
        {toasts.map((toast) => (
          <T.Root
            key={toast.id}
            type={toast.kind === 'error' ? 'foreground' : 'background'}
            duration={toast.kind === 'update' ? 24 * 60 * 60 * 1000 : toast.kind === 'error' ? 8000 : 5000}
            onOpenChange={(open) => !open && remove(toast.id)}
            className="animate-rise"
          >
            <ToastSurface
              kind={toast.kind}
              message={<T.Description>{toast.message}</T.Description>}
              action={
                toast.action ? (
                  <T.Action asChild altText={toast.action.label}>
                    {/* The toast stays: the owner may still choose to keep typing. */}
                    <Button size="sm" variant="ghost" onClick={(e) => (e.preventDefault(), toast.action!.onClick())}>
                      {toast.action.label}
                    </Button>
                  </T.Action>
                ) : toast.onUndo && (
                  <T.Action asChild altText="Undo">
                    <Button size="sm" variant="ghost" onClick={toast.onUndo}>
                      Undo
                    </Button>
                  </T.Action>
                )
              }
              close={
                <T.Close asChild>
                  <IconButton icon={X} label="Dismiss" />
                </T.Close>
              }
            />
          </T.Root>
        ))}
        <T.Viewport className="toast-viewport fixed inset-x-4 z-[60] m-0 flex list-none flex-col gap-2 p-0 lg:left-auto lg:right-8 lg:w-96" />
      </T.Provider>
    </ToastContext.Provider>
  )
}
