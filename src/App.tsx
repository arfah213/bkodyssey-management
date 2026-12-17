import { Component, lazy, Suspense, type ReactNode } from 'react'
import { createBrowserRouter, Navigate, Outlet, RouterProvider, useLocation } from 'react-router'
import { AppShell } from './components/layout/AppShell'
import { FullPageError, SkeletonRows } from './components/ui'
import { useAuth } from './lib/auth'
import { safeReturnPath } from './lib/files'
import { isSupabaseConfigured } from './lib/supabase'
import { addHomeBeneath, startOverlays, watchPage } from './lib/overlays'
import { isStandalone } from './lib/standalone'

const ClientDetail = lazy(() => import('./routes/client-detail'))
const Clients = lazy(() => import('./routes/clients'))
const Home = lazy(() => import('./routes/home'))
const InvoiceDetail = lazy(() => import('./routes/invoice-detail'))
const InvoiceForm = lazy(() => import('./routes/invoice-form'))
const Invoices = lazy(() => import('./routes/invoices'))
const NewProject = lazy(() => import('./routes/new-project'))
const NotFound = lazy(() => import('./routes/not-found'))
const ProjectDetail = lazy(() => import('./routes/project-detail'))
const Reminders = lazy(() => import('./routes/reminders'))
const Reports = lazy(() => import('./routes/reports'))
const Settings = lazy(() => import('./routes/settings'))
const SignIn = lazy(() => import('./routes/sign-in'))

const loadingView = (
  <div className="mx-auto max-w-md p-4">
    <SkeletonRows />
  </div>
)
// A screen that fails to load (e.g. offline) or crashes.
const failed = <FullPageError title="Something went wrong" message="Reload the app to continue." retryLabel="Reload" onRetry={() => window.location.reload()} />

// import.meta.env.DEV is false in production, so the page is not even bundled.
const DevUi = import.meta.env.DEV ? lazy(() => import('./routes/dev-ui')) : null

function Gate({ signedIn }: { signedIn: boolean }) {
  const { session, loading } = useAuth()
  const location = useLocation()
  if (!isSupabaseConfigured) {
    return <FullPageError title="Not set up yet" message="Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to .env.local, then restart." />
  }
  if (loading) {
    return loadingView
  }
  if (signedIn && !session) return <Navigate to="/sign-in" replace state={{ from: location.pathname + location.search + location.hash }} />
  if (!signedIn && session) return <Navigate to={safeReturnPath(location.state?.from)} replace />
  return <Outlet />
}

// Before the router, so overlay history hears Back first.
addHomeBeneath(isStandalone())
startOverlays()

const router = createBrowserRouter([
  ...(DevUi
    ? [{ path: '/dev/ui', element: <Suspense fallback={<SkeletonRows />}><DevUi /></Suspense> }]
    : []),
  { element: <Gate signedIn={false} />, errorElement: failed, children: [{ path: '/sign-in', element: <Suspense fallback={loadingView}><SignIn /></Suspense> }] },
  {
    element: <Gate signedIn />,
    errorElement: failed,
    children: [
      {
        element: <AppShell />,
        children: [
          { path: '/', element: <Home /> },
          { path: '/clients', element: <Clients /> },
          { path: '/clients/:id', element: <ClientDetail /> },
          { path: '/projects/new', element: <NewProject /> },
          { path: '/projects/:id', element: <ProjectDetail /> },
          { path: '/reminders', element: <Reminders /> },
          { path: '/reports', element: <Reports /> },
          { path: '/invoices', element: <Invoices /> },
          { path: '/invoices/new', element: <InvoiceForm /> },
          { path: '/invoices/:id', element: <InvoiceDetail /> },
          { path: '/invoices/:id/edit', element: <InvoiceForm /> },
          { path: '/settings', element: <Settings /> },
          { path: '*', element: <NotFound /> },
        ],
      },
    ],
  },
])

watchPage(() => router.state.location.key)

export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    if (!this.state.failed) return this.props.children
    return <FullPageError title="Something went wrong" message="Reload the app to continue." retryLabel="Reload" onRetry={() => location.reload()} />
  }
}

export default function App() {
  return <RouterProvider router={router} />
}
