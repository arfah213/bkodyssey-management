import { DatabaseZap } from 'lucide-react'
import { Suspense, useEffect, type CSSProperties } from 'react'
import { Outlet, ScrollRestoration } from 'react-router'
import { useSettings } from '../../lib/queries/settings'
import { UNREACHABLE_MESSAGE, useUnreachable } from '../../lib/reachability'
import { useIsLaptop } from '../../lib/useMediaQuery'
import { useOnline } from '../../lib/useOnline'
import { useTheme } from '../../theme/theme'
import { UnsavedProvider } from '../forms/unsaved'
import { Banner, Sidebar, SkeletonRows, TabBar } from '../ui'

export function AppShell() {
  const laptop = useIsLaptop()
  const online = useOnline()
  const unreachable = useUnreachable()
  const notice = !online ? "You're offline. Changes won't save until you're back online." : unreachable ? UNREACHABLE_MESSAGE : null
  const { preference, setPreference } = useTheme()
  // Creates the owner's settings row on first sign-in.
  const settings = useSettings(preference)
  const savedTheme = settings.data?.theme
  // The theme chosen on another device applies here once it arrives.
  useEffect(() => {
    if (savedTheme) setPreference(savedTheme)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only when the stored value changes
  }, [savedTheme])

  return (
    <UnsavedProvider>
      <ScrollRestoration />
      {/* A notice already clears the status bar, so the page below it needn't. */}
      <div className="flex min-h-dvh" style={{ '--page-top': notice ? '0px' : 'env(safe-area-inset-top)' } as CSSProperties}>
        {laptop && (
          <div className="w-50 shrink-0 hair-r border-line bg-nav">
            <Sidebar className="sticky top-0 h-dvh !w-full !border-r-0 pt-[calc(12px+env(safe-area-inset-top))]" />
          </div>
        )}
        <div className="flex min-w-0 flex-1 flex-col">
          {notice && (
            <div className="sticky top-0 z-20 bg-surface pt-[env(safe-area-inset-top)]">
              <Banner text={notice} icon={online ? DatabaseZap : undefined} />
            </div>
          )}
          <main className="min-w-0 flex-1 pb-[calc(144px+env(safe-area-inset-bottom))] pl-[max(16px,env(safe-area-inset-left))] pr-[max(16px,env(safe-area-inset-right))] pt-[calc(16px+var(--page-top))] lg:max-w-[1200px] lg:px-10 lg:py-8 min-[90rem]:max-w-[1320px] min-[100rem]:mx-auto min-[100rem]:w-full">
            <div className="flex min-w-0 flex-col gap-6">
              <Suspense fallback={<SkeletonRows />}>
                <Outlet />
              </Suspense>
            </div>
          </main>
        </div>
        {!laptop && <TabBar className="fixed inset-x-0 bottom-0 z-30" />}
      </div>
    </UnsavedProvider>
  )
}
