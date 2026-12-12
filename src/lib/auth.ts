import { onAuthStateChanged, signInWithCustomToken, signOut, type User } from 'firebase/auth'
import { useEffect, useRef, useState } from 'react'
import { version } from '../../package.json'
import { auth, call } from './firebase'

/** Sends a verification SMS. `phoneNumber` must be E.164, i.e. + then the country code and number. */
export async function sendCode(phoneNumber: string) {
  return call('sendCodeV2', { phoneNumber, platform: 'web', appVersion: version })
}

/** Verifies the SMS code and signs the browser into Firebase Auth. */
export async function verifyCode(phoneNumber: string, code: string) {
  const res = await call<{ token: string; isNewUser?: boolean } & Record<string, unknown>>('verifyCodeV2', {
    phoneNumber,
    code,
  })
  if (!res?.token) throw new Error('Verification failed')
  await signInWithCustomToken(auth, res.token)
  return res
}

export function logout() {
  return signOut(auth)
}

export function useAuthUser(onAccountChange: () => void) {
  const previous = useRef<string | null>(null)
  const [state, setState] = useState<{ user: User | null; ready: boolean }>({
    user: auth.currentUser,
    ready: false,
  })
  useEffect(() => onAuthStateChanged(auth, (user) => {
    // Clear old snapshots before the next account can render or subscribe.
    if (previous.current && previous.current !== user?.uid) onAccountChange()
    previous.current = user?.uid ?? null
    setState({ user, ready: true })
  }), [onAccountChange])
  return state
}
