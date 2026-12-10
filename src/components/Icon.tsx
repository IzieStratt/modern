import type { SVGProps } from 'react'

export type IconName =
  | 'home'
  | 'home-fill'
  | 'friends'
  | 'friends-fill'
  | 'rewind'
  | 'bell'
  | 'bell-fill'
  | 'profile'
  | 'profile-fill'
  | 'book'
  | 'chat'
  | 'chat-fill'
  | 'plus'
  | 'more'
  | 'gear'
  | 'close'
  | 'back'
  | 'chevron-left'
  | 'chevron-right'
  | 'chevron-down'
  | 'heart'
  | 'heart-fill'
  | 'comment'
  | 'send'
  | 'key'
  | 'lock'
  | 'calendar'
  | 'building'
  | 'location'
  | 'camera'
  | 'search'
  | 'share'
  | 'download'
  | 'trash'
  | 'tag'
  | 'check'
  | 'pause'
  | 'play'
  | 'dice'
  | 'image'
  | 'pencil'
  | 'user-plus'
  | 'logout'
  | 'mail'
  | 'sparkle'
  | 'grid'
  | 'link'
  | 'eye-off'
  | 'note'
  | 'crown'

const paths: Record<IconName, React.ReactNode> = {
  home: <path d="M4 10.2 12 4l8 6.2V19a1.5 1.5 0 0 1-1.5 1.5H15v-6h-6v6H5.5A1.5 1.5 0 0 1 4 19z" />,
  'home-fill': (
    <path
      d="M4 10.2 12 4l8 6.2V19a1.5 1.5 0 0 1-1.5 1.5H15v-6h-6v6H5.5A1.5 1.5 0 0 1 4 19z"
      fill="currentColor"
    />
  ),
  friends: (
    <>
      <circle cx="9" cy="8.5" r="3.5" />
      <path d="M2.5 20c.6-3.6 3.2-5.6 6.5-5.6s5.9 2 6.5 5.6" />
      <path d="M15.5 5.2a3.4 3.4 0 0 1 0 6.6M18 14.7c2 .8 3.2 2.6 3.5 5.3" />
    </>
  ),
  'friends-fill': (
    <>
      <circle cx="9" cy="8.5" r="3.5" fill="currentColor" />
      <path d="M2.5 20c.6-3.6 3.2-5.6 6.5-5.6s5.9 2 6.5 5.6z" fill="currentColor" />
      <path d="M15.5 5.2a3.4 3.4 0 0 1 0 6.6M18 14.7c2 .8 3.2 2.6 3.5 5.3" />
    </>
  ),
  rewind: (
    <>
      <path d="M3.6 12a8.4 8.4 0 1 0 2.5-6" />
      <path d="M3.5 4.2v4.3h4.3" />
      <path d="M12 7.6V12l3 2.2" />
    </>
  ),
  bell: (
    <>
      <path d="M6 16.5V11a6 6 0 1 1 12 0v5.5l1.5 2h-15z" />
      <path d="M10 20.5a2.2 2.2 0 0 0 4 0" />
    </>
  ),
  'bell-fill': (
    <>
      <path d="M6 16.5V11a6 6 0 1 1 12 0v5.5l1.5 2h-15z" fill="currentColor" />
      <path d="M10 20.5a2.2 2.2 0 0 0 4 0" />
    </>
  ),
  profile: (
    <>
      <circle cx="12" cy="12" r="9" />
      <circle cx="12" cy="10" r="3.2" />
      <path d="M6.3 18.6c1.2-2.2 3.2-3.4 5.7-3.4s4.5 1.2 5.7 3.4" />
    </>
  ),
  'profile-fill': (
    <>
      <circle cx="12" cy="12" r="9" fill="currentColor" />
      <circle cx="12" cy="10" r="3.2" fill="var(--bg)" stroke="none" />
      <path d="M6.3 18.6c1.2-2.2 3.2-3.4 5.7-3.4s4.5 1.2 5.7 3.4" stroke="var(--bg)" />
    </>
  ),
  book: (
    <>
      <path d="M12 6.5C10.3 5 7.6 4.5 3.5 4.8v13.4c4.1-.3 6.8.2 8.5 1.7 1.7-1.5 4.4-2 8.5-1.7V4.8c-4.1-.3-6.8.2-8.5 1.7z" />
      <path d="M12 6.5v13.4" />
    </>
  ),
  chat: <path d="M12 4c4.7 0 8.5 3.2 8.5 7.2S16.7 18.4 12 18.4c-1 0-2-.1-2.9-.4L5 20l.9-3.6C4.4 15 3.5 13.2 3.5 11.2 3.5 7.2 7.3 4 12 4z" />,
  'chat-fill': (
    <path
      d="M12 4c4.7 0 8.5 3.2 8.5 7.2S16.7 18.4 12 18.4c-1 0-2-.1-2.9-.4L5 20l.9-3.6C4.4 15 3.5 13.2 3.5 11.2 3.5 7.2 7.3 4 12 4z"
      fill="currentColor"
    />
  ),
  plus: <path d="M12 4.5v15M4.5 12h15" />,
  more: (
    <>
      <circle cx="5.5" cy="12" r="1.4" fill="currentColor" stroke="none" />
      <circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none" />
      <circle cx="18.5" cy="12" r="1.4" fill="currentColor" stroke="none" />
    </>
  ),
  gear: (
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="M12 2.8l1.7 2.4 2.9-.6.6 2.9 2.4 1.7-1.4 2.6 1.4 2.6-2.4 1.7-.6 2.9-2.9-.6L12 21.2l-1.7-2.4-2.9.6-.6-2.9-2.4-1.7L5.8 12 4.4 9.4l2.4-1.7.6-2.9 2.9.6z" />
    </>
  ),
  close: <path d="M6 6l12 12M18 6 6 18" />,
  back: <path d="M15 5l-7 7 7 7" />,
  'chevron-left': <path d="M14.5 6 8.5 12l6 6" />,
  'chevron-right': <path d="M9.5 6l6 6-6 6" />,
  'chevron-down': <path d="M6 9.5l6 6 6-6" />,
  heart: <path d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.2a4.3 4.3 0 0 1 7.5 2.6C19.5 15.4 12 20 12 20z" />,
  'heart-fill': (
    <path
      d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.2a4.3 4.3 0 0 1 7.5 2.6C19.5 15.4 12 20 12 20z"
      fill="currentColor"
    />
  ),
  comment: <path d="M20.5 11.5c0 4.1-3.8 7.5-8.5 7.5-1.3 0-2.6-.3-3.7-.8L4 19.5l1.3-3.6a7 7 0 0 1-1.8-4.4C3.5 7.4 7.3 4 12 4s8.5 3.4 8.5 7.5z" />,
  send: <path d="M20.5 3.5 10 14M20.5 3.5 14 20.5l-4-6.5-6.5-4z" />,
  key: (
    <>
      <circle cx="8" cy="15.5" r="4" />
      <path d="M10.8 12.7 19.5 4M16 7.5l2.5 2.5M13.8 9.7l2 2" />
    </>
  ),
  lock: (
    <>
      <rect x="5" y="10.5" width="14" height="10" rx="2.5" />
      <path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" />
    </>
  ),
  calendar: (
    <>
      <rect x="3.5" y="5" width="17" height="15" rx="2.5" />
      <path d="M3.5 9.5h17M8 3v4M16 3v4" />
      <path d="M7.5 13h.01M10.5 13h.01M13.5 13h.01M16.5 13h.01M7.5 16h.01M10.5 16h.01M13.5 16h.01" strokeWidth="2.2" />
    </>
  ),
  building: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M8.5 17V8.5h7V17M10.5 11h.01M13.5 11h.01M10.5 14h.01M13.5 14h.01" />
    </>
  ),
  location: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M8 12.2 16 8l-4.2 8-1-3z" />
    </>
  ),
  camera: (
    <>
      <path d="M4 8.5A1.5 1.5 0 0 1 5.5 7h2.3l1.5-2h5.4l1.5 2h2.3A1.5 1.5 0 0 1 20 8.5V18a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 18z" />
      <circle cx="12" cy="13" r="3.5" />
    </>
  ),
  search: (
    <>
      <circle cx="11" cy="11" r="6.5" />
      <path d="m16 16 4.5 4.5" />
    </>
  ),
  share: (
    <>
      <path d="M12 3.5v12M7.5 8 12 3.5 16.5 8" />
      <path d="M6 11.5H5v9h14v-9h-1" />
    </>
  ),
  download: (
    <>
      <path d="M12 4v11.5M7.5 11 12 15.5 16.5 11" />
      <path d="M5 19.5h14" />
    </>
  ),
  trash: (
    <>
      <path d="M4.5 6.5h15M9.5 6.5V4.5h5v2M6.5 6.5l1 13.5h9l1-13.5" />
      <path d="M10 10.5v6M14 10.5v6" />
    </>
  ),
  tag: (
    <>
      <circle cx="12" cy="8.5" r="3.8" />
      <path d="M4.5 20c.8-3.6 3.7-5.7 7.5-5.7s6.7 2.1 7.5 5.7" />
    </>
  ),
  check: <path d="m5 12.5 4.5 4.5L19 7.5" />,
  pause: (
    <>
      <rect x="6.5" y="5" width="4" height="14" rx="1.2" fill="currentColor" stroke="none" />
      <rect x="13.5" y="5" width="4" height="14" rx="1.2" fill="currentColor" stroke="none" />
    </>
  ),
  play: <path d="M7.5 5.2v13.6a.8.8 0 0 0 1.2.7l11-6.8a.8.8 0 0 0 0-1.4l-11-6.8a.8.8 0 0 0-1.2.7z" fill="currentColor" stroke="none" />,
  dice: (
    <>
      <rect x="4" y="4" width="16" height="16" rx="3.5" />
      <circle cx="8.5" cy="8.5" r="1.2" fill="currentColor" stroke="none" />
      <circle cx="15.5" cy="15.5" r="1.2" fill="currentColor" stroke="none" />
      <circle cx="12" cy="12" r="1.2" fill="currentColor" stroke="none" />
      <circle cx="15.5" cy="8.5" r="1.2" fill="currentColor" stroke="none" />
      <circle cx="8.5" cy="15.5" r="1.2" fill="currentColor" stroke="none" />
    </>
  ),
  image: (
    <>
      <rect x="3.5" y="4.5" width="17" height="15" rx="2.5" />
      <circle cx="9" cy="10" r="1.8" />
      <path d="m4 17 4.8-4.5 3.7 3.3 3-2.6L20 17" />
    </>
  ),
  pencil: <path d="m15.5 5 3.5 3.5L8.5 19H5v-3.5zM13.5 7l3.5 3.5" />,
  'user-plus': (
    <>
      <circle cx="10" cy="8.5" r="3.6" />
      <path d="M3.5 20c.6-3.6 3.2-5.6 6.5-5.6 1.6 0 3 .4 4.1 1.2M18.5 14v6M15.5 17h6" />
    </>
  ),
  logout: (
    <>
      <path d="M14 4.5H6.5A1.5 1.5 0 0 0 5 6v12a1.5 1.5 0 0 0 1.5 1.5H14" />
      <path d="M10.5 12h10M17 8.5l3.5 3.5-3.5 3.5" />
    </>
  ),
  mail: (
    <>
      <rect x="3.5" y="5.5" width="17" height="13" rx="2.5" />
      <path d="m4.5 7 7.5 6 7.5-6" />
    </>
  ),
  sparkle: <path d="M12 3.5c.6 4.6 3.9 7.9 8.5 8.5-4.6.6-7.9 3.9-8.5 8.5-.6-4.6-3.9-7.9-8.5-8.5 4.6-.6 7.9-3.9 8.5-8.5z" />,
  grid: (
    <>
      <rect x="4" y="4" width="7" height="7" rx="1.5" />
      <rect x="13" y="4" width="7" height="7" rx="1.5" />
      <rect x="4" y="13" width="7" height="7" rx="1.5" />
      <rect x="13" y="13" width="7" height="7" rx="1.5" />
    </>
  ),
  link: (
    <>
      <path d="M10 14a4 4 0 0 0 5.7 0l3.1-3.1a4 4 0 0 0-5.7-5.7L11.6 6.7" />
      <path d="M14 10a4 4 0 0 0-5.7 0l-3.1 3.1a4 4 0 0 0 5.7 5.7l1.5-1.5" />
    </>
  ),
  'eye-off': (
    <>
      <path d="M3.5 12S6.5 6 12 6s8.5 6 8.5 6-3 6-8.5 6-8.5-6-8.5-6z" />
      <circle cx="12" cy="12" r="2.6" />
      <path d="M4.5 4.5l15 15" />
    </>
  ),
  note: (
    <>
      <path d="M5.5 4.5h13v10l-5 5h-8z" />
      <path d="M13.5 19.5v-5h5M8.5 9h7M8.5 12h4" />
    </>
  ),
  crown: <path d="M4 17.5 3 7.5l5 4 4-6.5 4 6.5 5-4-1 10z" />,
}

export function Icon({
  name,
  size = 24,
  stroke = 1.7,
  ...rest
}: { name: IconName; size?: number; stroke?: number } & Omit<SVGProps<SVGSVGElement>, 'name' | 'stroke'>) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={stroke}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...rest}
    >
      {paths[name]}
    </svg>
  )
}
