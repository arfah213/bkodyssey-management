import { useEffect, useRef, useState } from 'react'
import { useUpdateProject, type Project } from '../../lib/queries/projects'
import { useOnline } from '../../lib/useOnline'
import { useUnsaved } from '../forms/unsaved'
import { Card } from '../layout/card'
import { SaveStatus, Textarea, type SaveState } from '../ui'

/** Saves 800ms after typing stops, and once more when leaving the page. */
export function NotesSection({ project }: { project: Project }) {
  const update = useUpdateProject(project)
  const online = useOnline()
  const [text, setText] = useState(project.notes ?? '')
  const [state, setState] = useState<SaveState>('idle')
  const saved = useRef(project.notes ?? '')
  const latest = useRef(text)
  latest.current = text
  const save = useRef(update.mutate)
  save.current = update.mutate

  const write = (value: string) => {
    setState('saving')
    save.current(
      { notes: value.trim() || null },
      {
        onSuccess: () => {
          saved.current = value
          setState(latest.current === value ? 'saved' : 'saving')
        },
        onError: () => setState('error'),
      },
    )
  }

  useEffect(() => {
    if (text === saved.current) return
    if (!online) return setState('error')
    const timer = setTimeout(() => write(text), 800)
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text, online])

  // Leaving within the 800ms must not lose the text.
  useEffect(
    () => () => {
      if (latest.current !== saved.current && navigator.onLine) save.current({ notes: latest.current.trim() || null })
    },
    [],
  )

  // Only if it could not be saved does leaving ask first.
  useUnsaved(state === 'error' && text !== saved.current)

  return (
    <Card title="Notes" actions={<SaveStatus state={state} />}>
      <Textarea aria-label="Project notes" value={text} onChange={(e) => setText(e.target.value)} placeholder="Anything worth remembering" />
    </Card>
  )
}
