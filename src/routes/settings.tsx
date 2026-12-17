import { LogOut } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Link, useLocation } from 'react-router'
import { Card } from '../components/layout/card'
import { Page } from '../components/layout/page'
import { useSchemaForm } from '../components/forms/form-modal'
import { InvoiceDefaultsForm } from '../components/forms/invoice-defaults'
import { PackagesSection } from '../components/forms/packages'
import { BackupCard } from '../components/reports/backup-card'
import { useUnsaved } from '../components/forms/unsaved'
import { Button, Field, InlineError, InstallPanel, SegmentedControl, SkeletonCard, Stepper, Textarea, TextInput, useToast } from '../components/ui'
import { signOut, useAuth } from '../lib/auth'
import { useInstall } from '../lib/install'
import { useSettings, type Settings as SettingsRow } from '../lib/queries/settings'
import { reportSettingsSchema } from '../lib/schemas'
import { useDocumentTitle } from '../lib/useDocumentTitle'
import { useIsLaptop } from '../lib/useMediaQuery'
import { OFFLINE_REASON, useOnline } from '../lib/useOnline'
import { useTheme, type ThemePreference } from '../theme/theme'

const themes: Array<{ value: ThemePreference; label: string }> = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
]

const sections = [
  { id: 'appearance', label: 'Appearance' },
  { id: 'packages', label: 'Packages' },
  { id: 'follow-ups', label: 'Follow-ups' },
  { id: 'reports', label: 'Reports' },
  { id: 'invoices', label: 'Invoice defaults' },
  { id: 'backup', label: 'Backup' },
  { id: 'install', label: 'Install app' },
  { id: 'account', label: 'Account' },
] as const

function ReportForm({ settings, save, saving }: { settings: SettingsRow; save: (values: { business_name: string | null; report_footer: string | null }) => Promise<unknown>; saving: boolean }) {
  const online = useOnline()
  const toast = useToast()
  const { register, handleSubmit, reset, formState } = useSchemaForm(reportSettingsSchema, {
    business_name: settings.business_name ?? 'Bkodyssey',
    report_footer: settings.report_footer ?? '',
  })
  useUnsaved(formState.isDirty)
  return (
    <form
      noValidate
      className="flex flex-col gap-5"
      onSubmit={handleSubmit(async (values) => {
        try {
          await save(values)
          reset({ business_name: values.business_name ?? '', report_footer: values.report_footer ?? '' })
          toast({ kind: 'success', message: 'Report details saved' })
        } catch {
          // Already shown as a toast.
        }
      })}
    >
      <Field label="Report header name">
        <TextInput autoComplete="organization" {...register('business_name')} />
      </Field>
      <Field label="Report footer" helper="Printed at the bottom of reports">
        <Textarea {...register('report_footer')} />
      </Field>
      <Button type="submit" className="self-start" disabled={!online || !formState.isDirty} loading={saving} title={online ? undefined : OFFLINE_REASON}>
        Save
      </Button>
    </form>
  )
}

export default function Settings() {
  useDocumentTitle('Settings')
  const { preference, setPreference } = useTheme()
  const { session } = useAuth()
  const online = useOnline()
  const settings = useSettings(preference)
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)

  const onSignOut = async () => {
    setBusy(true)
    setFailed(false)
    const { error } = await signOut()
    if (error) {
      setFailed(true)
      setBusy(false)
    }
  }

  const laptop = useIsLaptop()
  const { hash } = useLocation()
  const install = useInstall()
  // The card is left out where the app can't be installed.
  const shown = sections.filter((s) => s.id !== 'install' || install.state !== 'hidden')
  const active = shown.find((s) => `#${s.id}` === hash)?.id ?? 'appearance'
  const stored = (content: (row: SettingsRow) => ReactNode) =>
    settings.isPending ? (
      <SkeletonCard />
    ) : settings.isError || !settings.data ? (
      <InlineError message="Couldn't load your settings." onRetry={() => settings.refetch()} retrying={settings.isFetching} />
    ) : (
      content(settings.data)
    )

  const content: Record<(typeof sections)[number]['id'], ReactNode> = {
    appearance: (
      <Card title="Appearance">
        <Field label="Theme">
          <SegmentedControl
            options={themes}
            value={preference}
            onValueChange={(theme) => {
              // The choice works offline too; it is stored with the account when possible.
              setPreference(theme)
              if (online && settings.data) settings.update.mutate({ theme })
            }}
          />
        </Field>
      </Card>
    ),
    packages: <PackagesSection />,
    'follow-ups': (
      <Card title="Follow-ups">
        {stored((row) => (
          <Field label="Follow up after" helper="Days without a reply to a sent script">
            <Stepper
              label="Follow up after"
              min={1}
              max={30}
              value={row.follow_up_after_days}
              format={(v) => `${v} ${v === 1 ? 'day' : 'days'}`}
              disabled={!online}
              onValueChange={(days) => settings.update.mutate({ follow_up_after_days: days })}
            />
          </Field>
        ))}
      </Card>
    ),
    reports: (
      <Card title="Reports">
        {stored((row) => (
          <ReportForm settings={row} saving={settings.update.isPending} save={(values) => settings.update.mutateAsync(values)} />
        ))}
      </Card>
    ),
    backup: stored((row) => <BackupCard settings={row} />),
    install: (
      <Card title="Install app">
        <InstallPanel state={install.state} onInstall={install.install} />
      </Card>
    ),
    invoices: (
      <Card title="Invoice defaults">
        {stored((row) => (
          <InvoiceDefaultsForm settings={row} saving={settings.update.isPending} save={(patch) => settings.update.mutateAsync(patch)} />
        ))}
      </Card>
    ),
    account: (
      <Card title="Account">
        <div>
          <p className="m-0 text-formlabel text-muted">Signed in as</p>
          <p className="m-0 break-all text-body">{session?.user.email}</p>
        </div>
        {failed && <InlineError message="Could not sign out. Try again." />}
        <Button icon={LogOut} loading={busy} onClick={onSignOut} className="self-start">
          Sign out
        </Button>
        <p className="m-0 text-secondary text-muted">Version {__APP_VERSION__}</p>
      </Card>
    ),
  }

  return (
    <Page title="Settings">
      <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
        {laptop && (
          <nav aria-label="Settings sections" className="sticky top-8 flex w-48 shrink-0 flex-col gap-1">
            {shown.map((s) => (
              <Link
                key={s.id}
                to={`#${s.id}`}
                replace
                preventScrollReset
                aria-current={active === s.id ? 'true' : undefined}
                className={`flex min-h-11 items-center rounded-control px-3 text-body no-underline prs:bg-pressed ${active === s.id ? 'bg-pressed font-medium text-fg' : 'text-muted hov:bg-hover hov:text-fg'}`}
              >
                {s.label}
              </Link>
            ))}
          </nav>
        )}
        {/* All stay mounted, so typing in one section survives looking at another. */}
        <div className="flex min-w-0 flex-1 flex-col gap-6">
          {shown.map((s) => (
            <div key={s.id} id={s.id} hidden={laptop && active !== s.id} className={laptop && s.id !== 'packages' ? 'max-w-xl' : undefined}>
              {content[s.id]}
            </div>
          ))}
        </div>
      </div>
    </Page>
  )
}
