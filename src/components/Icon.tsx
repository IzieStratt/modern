import type { SVGProps } from 'react'

/*
 * Material Symbols Rounded, straight from Google's @material-symbols/svg-* packages.
 * Every symbol is one path in a 960-unit viewBox, in two weights: 300 is the default
 * light line, 500 is used when a caller asks for a heavier stroke. "-fill" files are
 * Google's own filled variants.
 */
const light = import.meta.glob<string>(
  '/node_modules/@material-symbols/svg-300/rounded/{home,group,history,notifications,person,menu_book,chat_bubble,add,more_horiz,settings,close,chevron_left,chevron_right,keyboard_arrow_down,arrow_forward,favorite,favorite-fill,send,reply,content_copy,key,lock,calendar_month,apartment,explore,photo_camera,search,ios_share,download,delete,check,pause-fill,play_arrow-fill,casino,image,edit,person_add,logout,mail,star_shine,grid_view,link,visibility_off,sticky_note_2,keep,crown}.svg',
  { query: '?raw', import: 'default', eager: true },
)
// Only the symbols some caller draws heavier (active nav tabs, small controls) ship at 500.
const bold = import.meta.glob<string>(
  '/node_modules/@material-symbols/svg-500/rounded/{home-fill,group-fill,history,notifications-fill,person-fill,menu_book,chat_bubble-fill,chat_bubble,add,close,chevron_left,chevron_right,keyboard_arrow_down,check,key,send,reply,content_copy,keep,pause-fill,progress_activity}.svg',
  { query: '?raw', import: 'default', eager: true },
)

/** Symbol file name -> path data. */
function pathData(files: Record<string, string>) {
  const out: Record<string, string> = {}
  for (const [file, svg] of Object.entries(files)) {
    out[file.slice(file.lastIndexOf('/') + 1, -'.svg'.length)] = /\sd="([^"]+)"/.exec(svg)![1]
  }
  return out
}
const weights = { 300: pathData(light), 500: pathData(bold) }

const icons = {
  home: 'home',
  'home-fill': 'home-fill',
  friends: 'group',
  'friends-fill': 'group-fill',
  rewind: 'history',
  bell: 'notifications',
  'bell-fill': 'notifications-fill',
  profile: 'person',
  'profile-fill': 'person-fill',
  book: 'menu_book',
  chat: 'chat_bubble',
  'chat-fill': 'chat_bubble-fill',
  plus: 'add',
  more: 'more_horiz',
  gear: 'settings',
  close: 'close',
  back: 'chevron_left',
  'chevron-left': 'chevron_left',
  'chevron-right': 'chevron_right',
  'chevron-down': 'keyboard_arrow_down',
  'arrow-right': 'arrow_forward',
  heart: 'favorite',
  'heart-fill': 'favorite-fill',
  comment: 'chat_bubble',
  send: 'send',
  reply: 'reply',
  copy: 'content_copy',
  key: 'key',
  lock: 'lock',
  calendar: 'calendar_month',
  building: 'apartment',
  location: 'explore',
  camera: 'photo_camera',
  search: 'search',
  share: 'ios_share',
  download: 'download',
  trash: 'delete',
  tag: 'person',
  check: 'check',
  pause: 'pause-fill',
  play: 'play_arrow-fill',
  dice: 'casino',
  image: 'image',
  pencil: 'edit',
  'user-plus': 'person_add',
  logout: 'logout',
  mail: 'mail',
  sparkle: 'star_shine',
  grid: 'grid_view',
  link: 'link',
  'eye-off': 'visibility_off',
  note: 'sticky_note_2',
  pin: 'keep',
  crown: 'crown',
  spinner: 'progress_activity',
} as const

export type IconName = keyof typeof icons

export function Icon({
  name,
  size = 24,
  stroke = 1.7,
  ...rest
}: { name: IconName; size?: number; stroke?: number } & Omit<SVGProps<SVGSVGElement>, 'name' | 'stroke'>) {
  // Callers still speak in Lucide-style stroke widths; anything around 2px or heavier gets weight 500.
  // A symbol missing from the requested weight falls back to the other one.
  const symbol = icons[name]
  const d = stroke >= 1.9 ? (weights[500][symbol] ?? weights[300][symbol]) : (weights[300][symbol] ?? weights[500][symbol])
  return (
    <svg width={size} height={size} viewBox="0 -960 960 960" fill="currentColor" aria-hidden="true" {...rest}>
      <path d={d} />
    </svg>
  )
}
