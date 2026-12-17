import { format } from 'date-fns'
import { CalendarCheck, FolderPlus } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router'
import { NewMenu } from '../components/forms/new-menu'
import { Card } from '../components/layout/card'
import { Grid, Main, Side } from '../components/layout/grid'
import { InlineEmpty } from '../components/layout/inline-empty'
import { Page } from '../components/layout/page'
import { Button, EmptyState, InlineError, MonthSwitcher, SkeletonCard, SkeletonRows, SkeletonStats, StatTile, TodayCard } from '../components/ui'
import { canGoForward, greeting, monthLabel, monthOf, monthRange, shiftMonth } from '../lib/calendar-text'
import { formatRs, fromISODate, plural } from '../lib/format'
import { usePeriodSummary, useReminders } from '../lib/queries/reminders'
import { todayCounts, upNext, type ReminderItem } from '../lib/reminders'
import { useDocumentTitle } from '../lib/useDocumentTitle'
import { useIsLaptop } from '../lib/useMediaQuery'

function UpNext({ items }: { items: ReminderItem[] }) {
  return (
    <Card title="Up next">
      {items.length === 0 ? (
        <InlineEmpty text="Nothing coming up" />
      ) : (
        <ul className="m-0 list-none p-0">
          {items.map((item) => (
            <li key={item.id} className="[&:not(:last-child)]:hair-b">
              <Link to={`/projects/${item.project_id}`} className="flex min-h-14 items-center gap-3 rounded-control py-1 text-fg no-underline hov:bg-hover prs:bg-pressed">
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-row">{item.client_name}</span>
                  <span className="block truncate text-secondary text-muted">{item.label}</span>
                </span>
                <span className="shrink-0 text-secondary text-muted">{item.relative}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <Link to="/reminders" className="flex min-h-11 items-center self-start rounded-control text-row text-info no-underline hov:underline prs:bg-pressed lg:min-h-9">
        All reminders
      </Link>
    </Card>
  )
}

/** Laptop: Today and the month in 8 columns, Up next in 4. Phone: Today, Up next, month. */
function Dashboard({ laptop, today, next, month }: { laptop: boolean; today: ReactNode; next: ReactNode; month: ReactNode }) {
  if (!laptop) {
    return (
      <>
        {today}
        {next}
        {month}
      </>
    )
  }
  return (
    <Grid>
      <Main>
        {today}
        {month}
      </Main>
      <Side>{next}</Side>
    </Grid>
  )
}

/** Every figure is read from period_summary. */
function MonthStats({ today }: { today: string }) {
  const [month, setMonth] = useState(() => monthOf(today))
  const { from, to } = monthRange(month)
  const summary = usePeriodSummary(from, to)
  const s = summary.data
  const loading = summary.isPending
  const laptop = useIsLaptop()
  const switcher = (
    <MonthSwitcher
      label={monthLabel(month)}
      onPrevious={() => setMonth(shiftMonth(month, -1))}
      onNext={() => setMonth(shiftMonth(month, 1))}
      nextBlocked={canGoForward(month, today) ? undefined : 'this is the current month'}
    />
  )
  return (
    // On phones the switcher gets its own line, so the title stays on one.
    <Card title={month === monthOf(today) ? 'This month' : 'By month'} actions={laptop && switcher}>
      {!laptop && <div className="self-center">{switcher}</div>}
      {summary.isError && !s ? (
        <InlineError message="Couldn't load the figures." onRetry={() => summary.refetch()} retrying={summary.isFetching} />
      ) : (
        <div className="grid grid-cols-2 gap-2 lg:grid-cols-3 lg:gap-4">
          <StatTile label="Collected" value={s ? formatRs(s.collected) : ''} loading={loading} />
          <StatTile label="Outstanding" tag="now" value={s ? formatRs(s.outstanding_now) : ''} loading={loading} />
          <StatTile label="New inquiries" value={s?.inquiries ?? ''} hint={s && `${plural(s.scripts_sent, 'script')} sent`} loading={loading} />
          <StatTile
            label="Accepted / refused"
            value={s ? `${s.accepted} / ${s.refused}` : ''}
            hint={s && (s.conversion == null ? 'No decisions yet' : `${Math.round(s.conversion * 100)}% conversion`)}
            loading={loading}
          />
          <StatTile
            label="Delivered on time / late"
            value={s ? `${s.delivered_on_time} / ${s.delivered_late}` : ''}
            hint={s && (s.delivered_no_due ? `${s.delivered_no_due} with no due date` : `${s.delivered} delivered`)}
            loading={loading}
          />
          <StatTile label="Active projects" tag="now" value={s?.active_now ?? ''} loading={loading} />
        </div>
      )}
    </Card>
  )
}

export default function Home() {
  useDocumentTitle('Home')
  const laptop = useIsLaptop()
  const navigate = useNavigate()
  const reminders = useReminders()
  const { today } = reminders
  const items = reminders.items ?? []
  const counts = todayCounts(items)

  return (
    <Page title={greeting(new Date().getHours())} subtitle={format(fromISODate(today), 'EEEE, d MMMM')} actions={laptop && <NewMenu />}>
      {reminders.isPending ? (
        <Grid>
          <div className="lg:col-span-8">
            <SkeletonCard />
          </div>
          <div className="lg:col-span-4">
            <SkeletonRows rows={3} />
          </div>
          <div className="lg:col-span-12">
            <SkeletonStats />
          </div>
        </Grid>
      ) : reminders.isError ? (
        <InlineError message="Couldn't load your summary." onRetry={() => reminders.refetch()} retrying={reminders.isFetching} />
      ) : reminders.projectCount === 0 ? (
        <div className="pt-4 lg:pt-16">
          <EmptyState
            icon={FolderPlus}
            title="Add your first project"
            text="Your summary and stats will show here."
            // Only one yellow button on screen: the header or floating + already is.
            action={<Button onClick={() => navigate('/projects/new')}>New project</Button>}
          />
        </div>
      ) : (
        <Dashboard
          laptop={laptop}
          today={
            <div className="flex min-w-0 flex-col gap-2">
              <TodayCard
                counts={[
                  { label: 'Deliveries today', count: counts.deliveries, to: '/reminders?type=delivery' },
                  { label: 'Overdue', count: counts.overdue, to: '/reminders#overdue' },
                  { label: 'Payments pending', count: counts.payments, to: '/reminders?type=payment' },
                ]}
                secondary={[
                  { label: `${plural(counts.followUps, 'follow-up')} due`, to: '/reminders?type=follow-up' },
                  { label: `${plural(counts.shoots, 'shoot')} today`, to: '/reminders?type=shoot' },
                ]}
              />
              {items.length === 0 && (
                <p className="m-0 flex items-center gap-2 text-secondary text-muted">
                  <CalendarCheck size={16} strokeWidth={1.75} aria-hidden="true" />
                  Nothing is due or overdue.
                </p>
              )}
            </div>
          }
          next={<UpNext items={upNext(items)} />}
          month={<MonthStats today={today} />}
        />
      )}
      {!laptop && <NewMenu />}
    </Page>
  )
}
