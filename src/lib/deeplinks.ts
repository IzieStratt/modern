/** Maps the mobile app's retro:// deeplinks to routes in this client. */
export function routeForDeeplink(link: string): string | null {
  try {
    const u = new URL(link.replace(/^retro:\/\//, 'https://x/'))
    const host = u.pathname.split('/')[1]
    const p = u.searchParams
    switch (host) {
      case 'activity':
        return '/activity'
      case 'friends':
      case 'invite':
        return '/friends'
      case 'feed':
        return p.get('weekId') ? `/?week=${p.get('weekId')}` : '/'
      case 'profile':
        return p.get('uid') ? `/u/${p.get('uid')}` : '/me'
      case 'messaging':
        return p.get('threadId') ? `/messages/${p.get('threadId')}` : p.get('uid') ? `/messages/to/${p.get('uid')}` : '/messages'
      case 'journals':
        return '/albums'
      case 'journal':
        return p.get('journalId') ? `/albums/${p.get('journalId')}` : '/albums'
      case 'settings':
      case 'notificationSettings':
        return '/settings'
      case 'manageKeys':
        return '/me?keys=1'
      case 'history':
      case 'rewind':
        return '/rewind'
      case 'u':
        return `/@${u.pathname.split('/')[2] ?? ''}`
      default:
        return null
    }
  } catch {
    return null
  }
}
