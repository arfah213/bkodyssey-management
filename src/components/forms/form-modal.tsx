import { zodResolver } from '@hookform/resolvers/zod'
import { useId, useState, type FormEvent, type ReactNode } from 'react'
import { useForm, type DefaultValues, type FieldValues } from 'react-hook-form'
import type { z } from 'zod'
import { OFFLINE_REASON, useOnline } from '../../lib/useOnline'
import type { DrawerSize } from '../layout/drawer'
import { FormOverlay } from '../layout/form-overlay'
import { Button, ConfirmDialog } from '../ui'
import { discardText, useUnsaved } from './unsaved'

/** react-hook-form wired to one of the schemas. */
export function useSchemaForm<Input extends FieldValues, Output>(schema: z.ZodType<Output, Input>, defaultValues: DefaultValues<Input>) {
  return useForm<Input, unknown, Output>({ resolver: zodResolver(schema), defaultValues })
}

type Props = {
  title: string
  onClose: () => void
  dirty: boolean
  /** Resolves true when saved; the modal then closes. A failed save keeps it open. */
  onSubmit: (event: FormEvent) => Promise<boolean>
  onSaved?: () => void
  saving?: boolean
  saveLabel?: string
  /** `lg` is the 720px drawer, for the client form and the ads editor. */
  size?: DrawerSize
  children: ReactNode
}

/** Bottom sheet on phone, side drawer otherwise, with a prompt before unsaved changes are lost. */
export function FormModal({ title, onClose, dirty, onSubmit, onSaved, saving, saveLabel = 'Save', size, children }: Props) {
  const formId = useId()
  const online = useOnline()
  const [asking, setAsking] = useState(false)
  const unsaved = useUnsaved(dirty)
  const close = () => {
    if (saving) return
    if (dirty) setAsking(true)
    else onClose()
  }

  return (
    <>
      <FormOverlay
        size={size}
        open
        onOpenChange={(open) => !open && close()}
        title={title}
        footer={
          <>
            <Button variant="ghost" onClick={close} disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" form={formId} variant="primary" loading={saving} disabled={!online} title={online ? undefined : OFFLINE_REASON}>
              {saveLabel}
            </Button>
          </>
        }
      >
        <form
          id={formId}
          noValidate
          className="flex flex-col gap-5 pb-2"
          onSubmit={async (event) => {
            event.preventDefault()
            event.stopPropagation() // a form opened from inside another must not submit both
            if (!online || saving) return
            if (await onSubmit(event)) {
              unsaved.clear()
              onClose()
              onSaved?.()
            }
          }}
        >
          {children}
          {!online && <p className="m-0 text-secondary text-info">{OFFLINE_REASON}. Saving is off until you reconnect.</p>}
        </form>
      </FormOverlay>
      <ConfirmDialog
        {...discardText}
        destructive
        open={asking}
        onOpenChange={setAsking}
        onConfirm={() => {
          setAsking(false)
          unsaved.clear()
          onClose()
        }}
      />
    </>
  )
}

/** Runs a react-hook-form submit and reports whether the save succeeded. */
export const submitter =
  <Output,>(handleSubmit: (onValid: (values: Output) => Promise<void>) => (e?: FormEvent) => Promise<void>, save: (values: Output) => Promise<unknown>) =>
  async (event: FormEvent) => {
    let saved = false
    await handleSubmit(async (values) => {
      try {
        await save(values)
        saved = true
      } catch {
        // The query layer already showed a toast; keep the form open.
      }
    })(event)
    return saved
  }
