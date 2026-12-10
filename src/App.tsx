import { useAuthUser } from './lib/auth'
import { Login } from './screens/Login'

export default function App() {
  const { user, ready } = useAuthUser()
  if (!ready) return null
  if (!user) return <Login />
  return <div style={{ padding: 40 }}>Signed in as {user.uid}</div>
}
