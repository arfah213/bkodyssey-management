import { ArrowUpDown, FolderPlus, MessageCircle, MoreHorizontal, Pencil, Phone, SearchX, UserRound, Users } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { ClientForm } from '../components/forms/client-form'
import { ContactIcons, contactLinks } from '../components/forms/contact-links'
import { NewMenu } from '../components/forms/new-menu'
import { Page } from '../components/layout/page'
import {
  Avatar, BalanceBadge, Button, DataTable, DropdownMenu, EmptyState, FilterChips, IconButton, IconLink, InlineError, ListRow, SearchInput, SkeletonRows,
} from '../components/ui'
import { activityLabel } from '../lib/dates'
import { plural } from '../lib/format'
import { useClientCounts, useClientList, type Client, type ClientFilter, type ClientSort } from '../lib/queries/clients'
import { useDocumentTitle } from '../lib/useDocumentTitle'
import { useIsLaptop } from '../lib/useMediaQuery'

const filterLabels: Record<ClientFilter, string> = { active: 'Active', balance: 'Has balance', refused: 'Refused', all: 'All' }
const sortLabels: Record<ClientSort, string> = { activity: 'Last activity', name: 'Name A–Z', balance: 'Balance high–low' }

export default function Clients() {
  useDocumentTitle('Clients')
  const laptop = useIsLaptop()
  const [params, setParams] = useSearchParams()
  const q = params.get('q') ?? ''
  const filter = (params.get('filter') ?? '') in filterLabels ? (params.get('filter') as ClientFilter) : 'active'
  const sort = (params.get('sort') ?? '') in sortLabels ? (params.get('sort') as ClientSort) : 'activity'
  const [text, setText] = useState(q)
  const [adding, setAdding] = useState(false)
  const [editing, setEditing] = useState<Client | null>(null)
  const navigate = useNavigate()

  const setParam = (name: string, value: string) =>
    setParams(
      (current) => {
        const next = new URLSearchParams(current)
        if (value) next.set(name, value)
        else next.delete(name)
        return next
      },
      { replace: true, preventScrollReset: true },
    )

  // The URL, and so the query, follows typing after a pause.
  useEffect(() => {
    if (text === q) return
    const timer = setTimeout(() => setParam('q', text), 250)
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text])
  // Back and forward change the box.
  useEffect(() => setText(q), [q])

  const list = useClientList({ q, filter, sort })
  const counts = useClientCounts(q)
  const rows = list.data?.pages.flat() ?? []

  const sentinel = useRef<HTMLDivElement>(null)
  const { hasNextPage, isFetchingNextPage, fetchNextPage } = list
  useEffect(() => {
    const el = sentinel.current
    if (!el || !hasNextPage || isFetchingNextPage) return
    const observer = new IntersectionObserver(([entry]) => entry.isIntersecting && fetchNextPage(), { rootMargin: '400px' })
    observer.observe(el)
    return () => observer.disconnect()
  }, [hasNextPage, isFetchingNextPage, fetchNextPage])

  const noClientsAtAll = !q && counts.data?.all === 0

  return (
    <Page title="Clients" actions={laptop && <NewMenu />}>
      <div className="flex flex-col gap-3">
        <div className="flex items-center gap-2">
          <SearchInput className="flex-1" aria-label="Search by name, business or phone" placeholder="Name, business or phone" value={text} onValueChange={setText} />
          <DropdownMenu
            trigger={
              laptop ? (
                <Button variant="ghost" icon={ArrowUpDown} aria-label={`Sort: ${sortLabels[sort]}`}>
                  {sortLabels[sort]}
                </Button>
              ) : (
                <IconButton variant="secondary" icon={ArrowUpDown} label={`Sort: ${sortLabels[sort]}`} className="!size-12" />
              )
            }
            items={(Object.keys(sortLabels) as ClientSort[]).map((value) => ({
              label: sortLabels[value],
              checked: value === sort,
              onSelect: () => setParam('sort', value === 'activity' ? '' : value),
            }))}
          />
        </div>
        <FilterChips
          aria-label="Filter clients"
          value={[filter]}
          onValueChange={(next) => {
            const picked = next.find((v) => v !== filter)
            if (picked) setParam('filter', picked === 'active' ? '' : picked)
          }}
          options={(Object.keys(filterLabels) as ClientFilter[]).map((value) => ({ value, label: filterLabels[value], count: counts.data?.[value] }))}
        />
      </div>

      {list.isPending ? (
        <SkeletonRows rows={6} />
      ) : list.isError && !rows.length ? (
        <InlineError message="Couldn't load clients." onRetry={() => list.refetch()} retrying={list.isFetching} />
      ) : rows.length === 0 ? (
        noClientsAtAll ? (
          <EmptyState icon={Users} text="Add your first client" action={<Button variant="primary" onClick={() => setAdding(true)}>New client</Button>} />
        ) : q ? (
          <EmptyState icon={SearchX} text={`No clients match "${q}"`} action={<Button onClick={() => { setText(''); setParam('q', '') }}>Clear search</Button>} />
        ) : (
          <EmptyState icon={Users} text={`No clients under "${filterLabels[filter]}".`} action={<Button onClick={() => setParam('filter', 'all')}>Show all</Button>} />
        )
      ) : laptop ? (
        <DataTable<Client>
          label="Clients"
          rows={rows}
          rowKey={(c) => c.id!}
          rowHref={(c) => `/clients/${c.id}`}
          actions={(c) => {
            const { call, whatsapp } = contactLinks({ name: c.name, phone: c.phone, whatsapp: c.whatsapp })
            return (
              <>
                {call && <IconLink icon={Phone} label={`Call ${c.name}`} href={call} />}
                {whatsapp && <IconLink icon={MessageCircle} label={`WhatsApp ${c.name}`} href={whatsapp} />}
                <DropdownMenu
                  trigger={<IconButton icon={MoreHorizontal} label={`More for ${c.name}`} />}
                  items={[
                    { label: 'Open', icon: UserRound, onSelect: () => navigate(`/clients/${c.id}`) },
                    { label: 'Edit client', icon: Pencil, onSelect: () => setEditing(c) },
                    { label: 'New project', icon: FolderPlus, onSelect: () => navigate(`/projects/new?client=${c.id}`) },
                  ]}
                />
              </>
            )
          }}
          columns={[
            {
              key: 'name',
              header: 'Client',
              cell: (c) => (
                <span className="flex min-w-0 items-center gap-3">
                  <Avatar name={c.name!} />
                  <span className="min-w-0">
                    <span className="block truncate">{c.name}</span>
                    {c.business_name && <span className="block truncate text-secondary font-normal text-muted">{c.business_name}</span>}
                  </span>
                </span>
              ),
              wide: true,
            },
            { key: 'phone', header: 'Phone', cell: (c) => c.phone ?? '–' },
            { key: 'projects', header: 'Active projects', cell: (c) => c.active_projects, align: 'right' },
            { key: 'balance', header: 'Balance due', align: 'right', cell: (c) => (c.balance_due ? <BalanceBadge amount={c.balance_due} /> : '–') },
            { key: 'activity', header: 'Last activity', cell: (c) => (c.last_activity_at ? activityLabel(c.last_activity_at) : '–') },
          ]}
        />
      ) : (
        <div>
          {rows.map((c) => (
            <ListRow
              key={c.id}
              to={`/clients/${c.id}`}
              leading={<Avatar name={c.name!} />}
              title={c.name!}
              secondary={c.business_name ?? undefined}
              badge={
                <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="text-secondary text-muted">{plural(c.active_projects ?? 0, 'active project')}</span>
                  {c.balance_due ? <BalanceBadge amount={c.balance_due} /> : null}
                </span>
              }
              trailing={<ContactIcons client={{ name: c.name, phone: c.phone, whatsapp: c.whatsapp }} />}
            />
          ))}
        </div>
      )}
      {hasNextPage && (
        <div ref={sentinel} className="flex justify-center">
          <Button loading={isFetchingNextPage} onClick={() => fetchNextPage()}>
            Load more
          </Button>
        </div>
      )}
      {!laptop && <NewMenu />}
      {adding && <ClientForm onClose={() => setAdding(false)} onSaved={(id) => navigate(`/clients/${id}`)} />}
      {editing && <ClientForm client={editing} onClose={() => setEditing(null)} />}
    </Page>
  )
}
