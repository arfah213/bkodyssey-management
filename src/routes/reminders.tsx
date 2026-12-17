import { CircleCheck, FilterX } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router'
import { ContactIcons } from '../components/forms/contact-links'
import { MarkDone, type Marking } from '../components/forms/mark-done'
import { Page } from '../components/layout/page'
import { Button, EmptyState, FilterChips, InlineError, ReminderRow, SkeletonRows, useToast, type Status } from '../components/ui'
import { plural } from '../lib/format'
import { useReminders, useUndo } from '../lib/queries/reminders'
import { bucketLabels, buckets, parseTypes, reminderTypes, typeLabels, type ReminderItem, type ReminderType } from '../lib/reminders'
import { useDocumentTitle } from '../lib/useDocumentTitle'
import { useIsLaptop } from '../lib/useMediaQuery'

// Money and follow-ups are the pending colour; anything overdue is red.
const tones: Record<ReminderType, Status> = { delivery: 'neutral', payment: 'info', shoot: 'neutral', product: 'neutral', revision: 'neutral', 'follow-up': 'info' }
const LATER_LIMIT = 10

export default function Reminders() {
  useDocumentTitle('Reminders')
  const laptop = useIsLaptop()
  const navigate = useNavigate()
  const toast = useToast()
  const undo = useUndo()
  const [params, setParams] = useSearchParams()
  const { hash } = useLocation()
  const reminders = useReminders()
  const [marking, setMarking] = useState<Marking | null>(null)
  const [showAllLater, setShowAllLater] = useState(false)

  const selected = parseTypes(params.get('type'))
  const items = reminders.items ?? []
  const shown = selected.length ? items.filter((i) => selected.includes(i.type)) : items

  const setTypes = (next: string[]) =>
    setParams(
      (current) => {
        const result = new URLSearchParams(current)
        if (next.length) result.set('type', next.join(','))
        else result.delete('type')
        return result
      },
      { replace: true, preventScrollReset: true },
    )

  // Home's "Overdue" count lands on that section once the list is there.
  const loaded = Boolean(reminders.items)
  useEffect(() => {
    if (loaded && hash) document.getElementById(hash.slice(1))?.scrollIntoView({ block: 'start' })
  }, [loaded, hash])

  const done = (message: string, revert?: () => Promise<unknown>) =>
    toast(revert ? { kind: 'undo', message, onUndo: () => undo.mutate(revert) } : { kind: 'success', message })

  const markDone = (item: ReminderItem) => {
    const project = reminders.projectsById.get(item.project_id)!
    // Several open revisions can't be closed in one go: show them.
    if (item.type === 'revision' && (project.open_revisions ?? 0) > 1) return navigate(`/projects/${item.project_id}#revisions`)
    setMarking({ item, project })
  }

  const row = (item: ReminderItem) => {
    const contact = reminders.contacts?.get(item.client_id)
    return (
      <ReminderRow
        key={item.id}
        layout={laptop ? 'row' : 'card'}
        tone={item.bucket === 'overdue' ? 'danger' : tones[item.type]}
        client={item.client_name}
        clientTo={`/clients/${item.client_id}`}
        project={item.project_title}
        projectTo={`/projects/${item.project_id}`}
        label={item.label}
        relative={item.relative}
        late={item.bucket === 'overdue'}
        contact={contact && <ContactIcons client={contact} />}
        markDone={
          item.type !== 'shoot' && (
            <Button size="sm" onClick={() => markDone(item)}>
              Mark done
            </Button>
          )
        }
      />
    )
  }

  return (
    <Page title="Reminders" subtitle={items.length > 0 && plural(items.length, 'item')}>
      {reminders.isPending ? (
        <SkeletonRows rows={5} />
      ) : reminders.isError ? (
        <InlineError message="Couldn't load reminders." onRetry={() => reminders.refetch()} retrying={reminders.isFetching} />
      ) : items.length === 0 ? (
        <div className="lg:pt-16">
          <EmptyState icon={CircleCheck} title="You're all caught up" text="Nothing is due or overdue." />
        </div>
      ) : (
        <>
          <FilterChips
            aria-label="Filter reminders"
            value={selected}
            onValueChange={setTypes}
            options={reminderTypes.map((type) => ({ value: type, label: typeLabels[type], count: items.filter((i) => i.type === type).length }))}
          />
          {shown.length === 0 && <EmptyState icon={FilterX} text="Nothing under these filters." action={<Button onClick={() => setTypes([])}>Show all</Button>} />}
          {buckets.map((bucket) => {
            const group = shown.filter((i) => i.bucket === bucket)
            if (!group.length) return null
            const limited = bucket === 'later' && !showAllLater && group.length > LATER_LIMIT
            return (
              <section key={bucket} id={bucket} aria-labelledby={`${bucket}-title`} className="scroll-mt-4">
                <h2 id={`${bucket}-title`} className="m-0 flex items-center gap-2 pb-2 text-section">
                  {bucket === 'overdue' && <span className="size-2 rounded-full bg-danger" aria-hidden="true" />}
                  {bucketLabels[bucket]}
                  <span className="text-secondary text-muted">{group.length}</span>
                </h2>
                <ul className="m-0 list-none rounded-card hair border-line bg-surface px-3 py-0 lg:px-4">{(limited ? group.slice(0, LATER_LIMIT) : group).map(row)}</ul>
                {limited && (
                  <Button variant="ghost" className="mt-2" onClick={() => setShowAllLater(true)}>
                    Show all {group.length}
                  </Button>
                )}
              </section>
            )
          })}
        </>
      )}
      {marking && <MarkDone {...marking} today={reminders.today} onClose={() => setMarking(null)} done={done} />}
    </Page>
  )
}
