import { QueryClient } from '@tanstack/react-query'

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 60_000, refetchOnWindowFocus: false, retry: 1 },
  },
})

export function invalidateWeek(uid: string, weekId: string) {
  queryClient.removeQueries({ queryKey: ['weekMedia', uid, weekId] })
  void queryClient.invalidateQueries({ queryKey: ['profileWeeks', uid] })
}
