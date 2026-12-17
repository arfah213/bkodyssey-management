import { useNavigate } from 'react-router'
import { useIsLaptop } from '../../lib/useMediaQuery'
import { SegmentedControl } from '../ui'

/** Below 1024px the Reports tab holds both pages; laptops have a sidebar item for each. */
export function ReportsSwitch({ value }: { value: 'reports' | 'invoices' }) {
  const navigate = useNavigate()
  if (useIsLaptop()) return null
  return (
    <SegmentedControl
      aria-label="Reports or invoices"
      options={[
        { value: 'reports' as const, label: 'Reports' },
        { value: 'invoices' as const, label: 'Invoices' },
      ]}
      value={value}
      onValueChange={(next) => navigate(`/${next}`, { replace: true })}
    />
  )
}
