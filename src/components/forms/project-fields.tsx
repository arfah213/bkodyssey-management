// Package, ads and price fields, shared by the New project page and the project drawers.
import { useEffect, useRef, useState } from 'react'
import { Controller, useWatch, type UseFormReturn } from 'react-hook-form'
import { uniformTotal } from '../../lib/ads'
import { adTypeOptions, platformOptions } from '../../lib/constants'
import { formatRs, plural } from '../../lib/format'
import { overwritesEdits, packageFill, type FilledValues } from '../../lib/project-rules'
import { usePackages, type Package } from '../../lib/queries/packages'
import { FieldRow } from '../layout/form-section'
import { AmountInput, ConfirmDialog, DurationInput, Field, MultiSelectChips, Select, TextInput } from '../ui'

export type PricingValues = {
  package_id: string
  ad_count: string
  ad_duration_sec: string
  ad_unit_price: number | null
  total_price: number | null
}

const CUSTOM = 'custom'
const toCount = (text: string | undefined) => (/^\d+$/.test((text ?? '').trim()) ? Number(text) : null)

/**
 * The rules between package, count, price per ad and total:
 * a package fills count and total; count × price per ad sets the total; and typing a
 * price per ad over a package price asks first.
 */
export function usePricing(form: UseFormReturn<PricingValues>) {
  const { control, setValue, getValues } = form
  const packages = usePackages()
  const [packageId, count, unit, total] = useWatch({ control, name: ['package_id', 'ad_count', 'ad_unit_price', 'total_price'] })
  const lastFill = useRef<FilledValues | null | undefined>(undefined)
  /** The package's total while it stands in place of count × price per ad. */
  const [packagePrice, setPackagePrice] = useState<number | null>(null)
  const [newPackage, setNewPackage] = useState<Package | null>(null)
  const [askUnit, setAskUnit] = useState<number | null>(null)
  const checked = useRef(false)
  const ads = toCount(count)

  // An existing project whose total came from its package is still on the package price.
  useEffect(() => {
    if (checked.current || !packages.data) return
    checked.current = true
    const pkg = packages.data.find((p) => p.id === getValues('package_id'))
    if (pkg?.price != null && getValues('ad_unit_price') == null && getValues('total_price') === pkg.price) setPackagePrice(pkg.price)
  }, [packages.data, getValues])

  const product = uniformTotal(ads, unit)
  const computed = product != null && packagePrice == null
  useEffect(() => {
    if (computed && total !== product) setValue('total_price', product, { shouldDirty: true })
  }, [computed, product, total, setValue])

  const current = (): FilledValues => ({ ad_count: toCount(getValues('ad_count')), total_price: getValues('total_price') })
  const apply = (pkg: Package) => {
    const next = packageFill(pkg, current())
    setValue('ad_count', next.ad_count == null ? '' : String(next.ad_count), { shouldDirty: true })
    if (pkg.price != null) setValue('ad_unit_price', null, { shouldDirty: true })
    setValue('total_price', next.total_price, { shouldDirty: true })
    setPackagePrice(pkg.price)
    lastFill.current = next
  }
  const pick = (value: string) => {
    // What counts as "filled by a package" before any change here: the current package's own values.
    if (lastFill.current === undefined) {
      const existing = packages.data?.find((p) => p.id === getValues('package_id'))
      lastFill.current = existing ? { ad_count: existing.ad_count, total_price: existing.price } : null
    }
    setValue('package_id', value === CUSTOM ? '' : value, { shouldDirty: true })
    const pkg = packages.data?.find((p) => p.id === value)
    if (!pkg) return setPackagePrice(null)
    if (overwritesEdits(current(), lastFill.current, pkg)) setNewPackage(pkg)
    else apply(pkg)
  }
  /** Called when the price per ad is finished being typed. */
  const commitUnit = () => {
    const next = uniformTotal(toCount(getValues('ad_count')), getValues('ad_unit_price'))
    if (packagePrice == null || next == null) return
    if (next === packagePrice) setPackagePrice(null)
    else setAskUnit(next)
  }

  const dialogs = (
    <>
      <ConfirmDialog
        open={newPackage != null}
        onOpenChange={(open) => !open && setNewPackage(null)}
        title="Replace your values?"
        description={`Use ${newPackage?.name}'s number of ads and price in place of what is typed now. Cancel keeps yours.`}
        confirmLabel="Replace"
        onConfirm={() => {
          if (newPackage) apply(newPackage)
          setNewPackage(null)
        }}
      />
      <ConfirmDialog
        open={askUnit != null}
        onOpenChange={(open) => {
          if (open) return
          setAskUnit(null)
          // Cancel keeps the package price, so the typed price per ad goes.
          setValue('ad_unit_price', null, { shouldDirty: true })
        }}
        title="Replace the package price?"
        description={`The total becomes ${formatRs(askUnit)} in place of the package price of ${formatRs(packagePrice)}.`}
        confirmLabel="Replace"
        cancelLabel="Keep package price"
        onConfirm={() => {
          setPackagePrice(null)
          setAskUnit(null)
        }}
      />
    </>
  )

  const choices = (packages.data ?? []).filter((p) => p.is_active || p.id === packageId)
  return {
    packageId,
    packageOptions: [...choices.map((p) => ({ value: p.id, label: p.price == null ? p.name : `${p.name} · ${formatRs(p.price)}` })), { value: CUSTOM, label: 'Custom' }],
    loading: packages.isPending,
    pick,
    ads,
    unit,
    total,
    computed,
    packagePrice,
    commitUnit,
    dialogs,
  }
}

export type Pricing = ReturnType<typeof usePricing>

export function PackageField({ pricing, itemized }: { pricing: Pricing; itemized?: boolean }) {
  return (
    <Field label="Package" helper={itemized && pricing.packageId ? 'Recorded only: prices come from each ad' : undefined}>
      <Select options={pricing.packageOptions} value={pricing.packageId || CUSTOM} onValueChange={pricing.pick} loading={pricing.loading} />
    </Field>
  )
}

/** Number of ads and their length, when every ad is the same. */
export function UniformAdFields({ form, countError }: { form: UseFormReturn<PricingValues>; countError?: string }) {
  return (
    <>
      <FieldRow>
        <Field label="Number of ads" error={countError}>
          <TextInput inputMode="numeric" autoComplete="off" {...form.register('ad_count')} />
        </Field>
      </FieldRow>
      <Field label="Duration of each ad">
        <Controller control={form.control} name="ad_duration_sec" render={({ field }) => <DurationInput value={field.value} onValueChange={field.onChange} />} />
      </Field>
    </>
  )
}

export function PriceFields({ form, pricing }: { form: UseFormReturn<PricingValues>; pricing: Pricing }) {
  const { ads, unit, total, computed, packagePrice } = pricing
  const hint =
    packagePrice != null && unit == null && ads
      ? `Package price ${formatRs(packagePrice)} for ${plural(ads, 'ad')} (≈ ${formatRs(Math.round(packagePrice / ads))} each)`
      : undefined
  return (
    <FieldRow>
      <Field label="Price per ad">
        <Controller
          control={form.control}
          name="ad_unit_price"
          render={({ field }) => (
            <AmountInput
              placeholder=""
              value={field.value}
              onValueChange={field.onChange}
              onBlur={pricing.commitUnit}
              onKeyDown={(e) => {
                // Enter would submit without the question being asked.
                if (e.key === 'Enter' && packagePrice != null && field.value != null) {
                  e.preventDefault()
                  pricing.commitUnit()
                }
              }}
            />
          )}
        />
      </Field>
      {computed ? (
        <div className="flex flex-col gap-1.5">
          <p className="m-0 text-formlabel text-muted">Total</p>
          <p className="m-0 flex min-h-11 flex-col justify-center text-row" role="status">
            {formatRs(total)}
            <span className="text-secondary text-muted">
              {plural(ads!, 'ad')} × {formatRs(unit)}
            </span>
          </p>
        </div>
      ) : (
        <Field label="Total price" helper={hint}>
          <Controller control={form.control} name="total_price" render={({ field }) => <AmountInput value={field.value} onValueChange={field.onChange} />} />
        </Field>
      )}
    </FieldRow>
  )
}

export function AdTypeFields({ form }: { form: UseFormReturn<any> }) {
  return (
    <>
      <Field label="Ad types">
        <Controller control={form.control} name="ad_types" render={({ field }) => <MultiSelectChips options={adTypeOptions} value={field.value} onValueChange={field.onChange} />} />
      </Field>
      <Field label="Platforms">
        <Controller control={form.control} name="platforms" render={({ field }) => <MultiSelectChips options={platformOptions} value={field.value} onValueChange={field.onChange} />} />
      </Field>
    </>
  )
}
