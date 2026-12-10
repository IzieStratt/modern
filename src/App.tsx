import { useQueryClient } from '@tanstack/react-query'
import { lazy, Suspense, useEffect, useRef } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router'
import { useBadges } from './components/Badges'
import { Composer } from './components/Composer'
import { ErrorBoundary } from './components/ErrorBoundary'
import { Shell } from './components/Shell'
import { Shortcuts } from './components/Shortcuts'
import { Toasts } from './components/Toasts'
import { Viewer } from './components/Viewer'
import { resetLive } from './data/live'
import { useMe } from './data/hooks'
import { useAuthUser } from './lib/auth'
import { useUI } from './lib/ui'
import { Activity } from './screens/Activity'
import { Friends } from './screens/Friends'
import { Home } from './screens/Home'
import { Login, Spinner } from './screens/Login'
import { Onboarding } from './screens/Onboarding'
import { Profile, ProfileByUsername } from './screens/Profile'

// Heavier, less-visited areas load on demand.
const Rewind = lazy(() => import('./screens/Rewind').then((m) => ({ default: m.Rewind })))
const MessagesScreen = lazy(() => import('./screens/messages/Messages').then((m) => ({ default: m.MessagesScreen })))
const AlbumsScreen = lazy(() => import('./screens/albums/Albums').then((m) => ({ default: m.AlbumsScreen })))
const AlbumScreen = lazy(() => import('./screens/albums/Albums').then((m) => ({ default: m.AlbumScreen })))
const SettingsScreen = lazy(() => import('./screens/settings/Settings').then((m) => ({ default: m.SettingsScreen })))

export default function App() {
  const { user, ready } = useAuthUser()
  const qc = useQueryClient()
  const prev = useRef<string | null>(null)

  // Drop every cached listener/query when the signed-in account changes.
  useEffect(() => {
    const uid = user?.uid ?? null
    if (prev.current && prev.current !== uid) {
      resetLive()
      qc.clear()
      useUI.setState({ viewer: null, composer: null })
    }
    prev.current = uid
  }, [user, qc])

  if (!ready) return <Splash />
  if (!user) return <Login />
  return <SignedIn />
}

function Splash() {
  return (
    <div className="splash">
      <span className="display">Modern</span>
    </div>
  )
}

function SignedIn() {
  const { data: me, loading, error } = useMe()
  if (loading && me === undefined) return <Splash />
  // Only a successfully-read profile without a username means "new account";
  // a failed read must never push an existing user through onboarding.
  if (!error && me !== undefined && !me?.username) return <Onboarding initialName={me?.fullName} />
  return <AppShell />
}

function AppShell() {
  const { badges, probes } = useBadges()
  const location = useLocation()

  // Dropping files anywhere opens the composer with them.
  useEffect(() => {
    const over = (e: DragEvent) => {
      if (e.dataTransfer?.types.includes('Files')) e.preventDefault()
    }
    const drop = (e: DragEvent) => {
      const files = [...(e.dataTransfer?.files ?? [])]
      if (!files.length) return
      // Always stop the browser from navigating to a dropped file.
      e.preventDefault()
      if (useUI.getState().composer || location.pathname.startsWith('/messages')) return
      const albumId = location.pathname.match(/^\/albums\/([^/]+)/)?.[1]
      useUI.getState().openComposer(albumId ? { albumId } : undefined)
      // Let the composer mount before handing it the files.
      setTimeout(() => window.dispatchEvent(new CustomEvent('modern:add-files', { detail: files })), 0)
    }
    window.addEventListener('dragover', over)
    window.addEventListener('drop', drop)
    return () => {
      window.removeEventListener('dragover', over)
      window.removeEventListener('drop', drop)
    }
  }, [location.pathname])

  return (
    <>
      {probes}
      <Shell badges={badges}>
        <ErrorBoundary resetKey={location.pathname}>
        <Suspense
          fallback={
            <div className="page-loading">
              <Spinner />
            </div>
          }
        >
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/friends" element={<Friends />} />
            <Route path="/rewind" element={<Rewind />} />
            <Route path="/activity" element={<Activity />} />
            <Route path="/me" element={<Profile />} />
            <Route path="/u/:uid" element={<Profile />} />
            <Route path="/at/:username" element={<ProfileByUsername />} />
            <Route path="/albums" element={<AlbumsScreen />} />
            <Route path="/albums/:id" element={<AlbumScreen />} />
            <Route path="/messages" element={<MessagesScreen />} />
            <Route path="/messages/to/:uid" element={<MessagesScreen />} />
            <Route path="/messages/:threadId" element={<MessagesScreen />} />
            <Route path="/settings" element={<SettingsScreen />} />
            <Route path="/settings/:section" element={<SettingsScreen />} />
            <Route path="/:handle" element={<HandleRoute />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
        </ErrorBoundary>
      </Shell>
      <Viewer />
      <Composer />
      <Shortcuts />
      <Toasts />
    </>
  )
}

/** `/@username` profile links, matching the app's share format. */
function HandleRoute() {
  const { pathname } = useLocation()
  const handle = decodeURIComponent(pathname.slice(1))
  if (handle.startsWith('@') && handle.length > 1) return <Navigate to={`/at/${handle.slice(1)}`} replace />
  return <Navigate to="/" replace />
}
