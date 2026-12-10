/** Shared guards for window-level keyboard handlers. */

/** The key event comes from somewhere the user is typing. */
export function isTyping(e: KeyboardEvent) {
  const t = e.target as HTMLElement | null
  return !!t && (t.isContentEditable || !!t.closest?.('input, textarea, select, [contenteditable]'))
}

/** Modifier chords belong to the browser/OS (copy, address bar, save…). */
export const hasModifier = (e: KeyboardEvent) => e.metaKey || e.ctrlKey || e.altKey

/** A sheet or the command palette is on top and owns the keyboard. */
export const overlayOpen = () => !!document.querySelector('.sheet-root, .pal-scrim')

/** Space/Enter on a focused button should press it, not drive a page shortcut. */
export const onButton = (e: KeyboardEvent) => !!(e.target as HTMLElement | null)?.closest?.('button, a, [role="button"]')
