import { FirebaseError } from 'firebase/app'

export function errorMessage(err: unknown, fallback = 'Something went wrong.'): string {
  if (err instanceof FirebaseError) {
    const msg = err.message?.replace(/^Firebase:\s*/, '').replace(/\s*\(.*\)\.?$/, '')
    if (err.code === 'functions/internal' || !msg || msg === 'INTERNAL') return fallback
    if (err.code === 'permission-denied') return "You don't have access to that."
    return msg
  }
  if (err instanceof Error && err.message) return err.message
  return fallback
}
