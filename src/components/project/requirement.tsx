// "Ads & requirement": what was asked for, and how the ads are priced.
import { Pencil, Plus } from 'lucide-react'
import { useState } from 'react'
import type { UseFormReturn } from 'react-hook-form'
import { adsDiffer, draftFromRow, newDraft, type AdDraft, type AdRow } from '../../lib/ads'
import { todayISO } from '../../lib/dates'
import { formatDuration, formatRs, plural, uniformSummary } from '../../lib/format'
import { useMarkAd, useProjectAds, useSaveAds, useSetAdsMode } from '../../lib/queries/ads'
import { usePackages } from '../../lib/queries/packages'
import { useUpdateProject, type Project } from '../../lib/queries/projects'
import { requirementSchema } from '../../lib/schemas'
import { useIsLaptop } from '../../lib/useMediaQuery'
import { useOnline } from '../../lib/useOnline'
import { AdsEditor } from '../forms/ads-editor'
import { FormModal, submitter, useSchemaForm } from '../forms/form-modal'
import { AdTypeFields, PackageField, PriceFields, UniformAdFields, usePricing, type PricingValues } from '../forms/project-fields'
import { Card } from '../layout/card'
import { FormSection } from '../layout/form-section'
import { InlineEmpty } from '../layout/inline-empty'
import { Button, Checkbox, ConfirmDialog, Field, InlineError, SkeletonRows, TagList, Textarea, useToast } from '../ui'

/** `ads` is present when each ad has its own row. */
function RequirementForm({ project, ads, addRow, onClose }: { project: Project; ads?: AdRow[]; addRow?: boolean; onClose: () => void }) {
  const update = useUpdateProject(project)
  const saveAds = useSaveAds(project)
  const form = useSchemaForm(requirementSchema, {
    requirement: project.requirement ?? '',
    ad_types: project.ad_types ?? [],
    platforms: project.platforms ?? [],
    package_id: project.package_id ?? '',
    ad_count: project.ad_count == null ? '' : String(project.ad_count),
    ad_duration_sec: project.ad_duration_sec == null ? '' : String(project.ad_duration_sec),
    ad_unit_price: project.ad_unit_price,
    total_price: project.total_price,
  })
  const pricingForm = form as unknown as UseFormReturn<PricingValues>
  const pricing = usePricing(pricingForm)
  const [drafts, setDrafts] = useState<AdDraft[]>(() => {
    const rows = (ads ?? []).map(draftFromRow)
    return addRow ? [...rows, newDraft({ title: `Ad ${rows.length + 1}`, ad_type: project.ad_types?.[0] ?? '', duration: rows.at(-1)?.duration ?? '' })] : rows
  })
  const [adsChanged, setAdsChanged] = useState(Boolean(addRow))
  const { isDirty, errors } = form.formState

  const words = (
    <FormSection title="Requirement">
      <Field label="What the client wants">
        <Textarea {...form.register('requirement')} />
      </Field>
      <AdTypeFields form={form as unknown as UseFormReturn<any>} />
    </FormSection>
  )

  return (
    <FormModal
      title="Ads & requirement"
      size={ads ? 'lg' : 'md'}
      onClose={onClose}
      dirty={isDirty || adsChanged}
      saving={update.isPending || saveAds.isPending}
      onSubmit={submitter(form.handleSubmit, async ({ requirement, ad_types, platforms, package_id, ...pricingValues }) => {
        const shared = { requirement, ad_types, platforms, package_id }
        await update.mutateAsync(ads ? shared : { ...shared, ...pricingValues })
        if (ads && adsChanged) await saveAds.mutateAsync(drafts)
      })}
    >
      <div className="flex flex-col gap-8">
        {words}
        <FormSection title="Ads">
          <PackageField pricing={pricing} itemized={Boolean(ads)} />
          {ads ? (
            <AdsEditor
              value={drafts}
              adTypes={form.getValues('ad_types') ?? []}
              onChange={(next) => {
                setDrafts(next)
                setAdsChanged(true)
              }}
            />
          ) : (
            <>
              <UniformAdFields form={pricingForm} countError={errors.ad_count?.message} />
              <PriceFields form={pricingForm} pricing={pricing} />
            </>
          )}
        </FormSection>
      </div>
      {pricing.dialogs}
    </FormModal>
  )
}

/** "5 ads · 30 sec each · Rs 18,400 each · Rs 92,000 total", without the parts that are empty. */
function UniformLine({ project }: { project: Project }) {
  return <p className="m-0 text-row">{uniformSummary(project)}</p>
}

function AdsList({ project, ads }: { project: Project; ads: AdRow[] }) {
  const laptop = useIsLaptop()
  const online = useOnline()
  const toast = useToast()
  const mark = useMarkAd(project)

  const tick = (ad: AdRow, name: string) => (
    <Checkbox
      hideLabel
      label={`${name} delivered`}
      checked={Boolean(ad.delivered_on)}
      disabled={!online}
      onCheckedChange={(on) => {
        const before = ad.delivered_on
        mark.mutate(
          { id: ad.id, delivered_on: on ? todayISO() : null },
          {
            onSuccess: () => {
              if (on) toast({ kind: 'undo', message: `${name} delivered`, onUndo: () => mark.mutate({ id: ad.id, delivered_on: before }) })
            },
          },
        )
      }}
    />
  )

  const rows = ads.map((ad, i) => ({ ad, number: i + 1, name: ad.title || `Ad ${i + 1}` }))
  const footer = (
    <p className="m-0 flex justify-between gap-2 text-row">
      <span>{plural(ads.length, 'ad')}</span>
      <span>{formatRs(project.total_price) || '—'}</span>
    </p>
  )

  if (!laptop) {
    return (
      <div className="flex flex-col gap-2">
        <ul aria-label="Ads" className="m-0 list-none p-0">
          {rows.map(({ ad, name }) => (
            <li key={ad.id} className="flex items-center gap-2 py-1 hair-b border-line">
              {tick(ad, name)}
              <div className="min-w-0 flex-1">
                <p className="m-0 truncate text-row">{name}</p>
                <p className="m-0 text-secondary text-muted">{[ad.ad_type, ad.platform, formatDuration(ad.duration_sec)].filter(Boolean).join(' · ')}</p>
              </div>
              <span className="shrink-0 text-body">{formatRs(ad.price) || '—'}</span>
            </li>
          ))}
        </ul>
        {footer}
      </div>
    )
  }
  const th = 'px-2 py-2 text-label font-normal text-muted'
  const td = 'h-14 px-2 py-1'
  return (
    <div className="flex flex-col gap-2">
      <table aria-label="Ads" className="w-full border-collapse text-left text-body">
        <thead>
          <tr className="hair-b border-line">
            {['#', 'Title', 'Type', 'Platform', 'Duration'].map((h) => (
              <th key={h} scope="col" className={th}>
                {h}
              </th>
            ))}
            <th scope="col" className={`${th} text-right`}>
              Price
            </th>
            <th scope="col" className={th}>
              Done
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ ad, number, name }) => (
            <tr key={ad.id} className="hair-b border-line">
              <td className={`${td} text-muted`}>{number}</td>
              <td className={`${td} max-w-40 truncate font-medium`}>{name}</td>
              <td className={td}>{ad.ad_type ?? '—'}</td>
              <td className={td}>{ad.platform ?? '—'}</td>
              <td className={`${td} whitespace-nowrap`}>{formatDuration(ad.duration_sec)}</td>
              <td className={`${td} whitespace-nowrap text-right`}>{formatRs(ad.price) || '—'}</td>
              <td className={td}>{tick(ad, name)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="px-2">{footer}</div>
    </div>
  )
}

export function RequirementSection({ project }: { project: Project }) {
  const packages = usePackages()
  const online = useOnline()
  const ads = useProjectAds(project.id, !project.ads_uniform)
  const mode = useSetAdsMode(project)
  const [editing, setEditing] = useState<'edit' | 'add' | null>(null)
  const [asking, setAsking] = useState(false)
  const uniform = project.ads_uniform!
  const ready = uniform || Boolean(ads.data)
  const packageName = project.package_id ? packages.data?.find((p) => p.id === project.package_id)?.name : 'Custom'

  const setUniform = (on: boolean) => {
    if (on && adsDiffer((ads.data ?? []).map((a) => ({ duration: a.duration_sec, price: a.price })))) setAsking(true)
    else mode.mutate(on)
  }

  return (
    <Card
      title="Ads & requirement"
      actions={
        <Button size="sm" variant="ghost" icon={Pencil} aria-label="Edit ads and requirement" disabled={!ready} onClick={() => setEditing('edit')}>
          Edit
        </Button>
      }
    >
      {project.requirement ? (
        <p className="m-0 whitespace-pre-wrap break-words text-body">{project.requirement}</p>
      ) : (
        <InlineEmpty text="No requirement written" />
      )}
      <dl className="m-0 grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-2">
        {(
          [
            ['Ad types', project.ad_types],
            ['Platforms', project.platforms],
          ] as const
        ).map(([label, tags]) => (
          <div key={label} className="contents">
            <dt className="text-label text-muted">{label}</dt>
            <dd className="m-0 min-w-0">{tags?.length ? <TagList label={label} tags={tags} /> : <span className="text-muted">—</span>}</dd>
          </div>
        ))}
        <dt className="text-label text-muted">Package</dt>
        <dd className="m-0 text-body">{packageName ?? '…'}</dd>
      </dl>
      <Checkbox
        label="Same duration and price for every ad"
        checked={uniform}
        disabled={!online || mode.isPending || !ready}
        onCheckedChange={setUniform}
      />
      {uniform ? (
        project.ad_count ? (
          <UniformLine project={project} />
        ) : (
          <InlineEmpty text="No ads set" />
        )
      ) : ads.isPending ? (
        <SkeletonRows rows={2} />
      ) : ads.isError ? (
        <InlineError message="Couldn't load the ads." onRetry={() => ads.refetch()} retrying={ads.isFetching} />
      ) : (
        <>
          <AdsList project={project} ads={ads.data} />
          <Button size="sm" variant="ghost" icon={Plus} className="self-start" onClick={() => setEditing('add')}>
            Add ad
          </Button>
        </>
      )}
      {editing && ready && <RequirementForm project={project} ads={uniform ? undefined : ads.data} addRow={editing === 'add'} onClose={() => setEditing(null)} />}
      <ConfirmDialog
        open={asking}
        onOpenChange={setAsking}
        title="Use one duration and price?"
        description={`Ads have different durations or prices. Switching keeps the total (${formatRs(project.total_price) || 'none'}) but removes the per-ad details.`}
        confirmLabel="Switch"
        onConfirm={() => {
          setAsking(false)
          mode.mutate(true)
        }}
      />
    </Card>
  )
}
