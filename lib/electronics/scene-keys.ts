/**
 * Keyboard control of the 3D scenes (the board page and the lab bench):
 * W A S D move the view, Q / E turn it, + / − zoom. Letters are read by their
 * place on the keyboard (`code`), so they also work with the Russian and
 * Kazakh layouts. Shortcuts with Ctrl, ⌘ or Alt are left to the browser.
 */

export type SceneMove = 'left' | 'right' | 'forward' | 'back' | 'turnLeft' | 'turnRight' | 'zoomIn' | 'zoomOut'

const BY_CODE: Record<string, SceneMove> = {
  KeyW: 'forward',
  KeyS: 'back',
  KeyA: 'left',
  KeyD: 'right',
  KeyQ: 'turnLeft',
  KeyE: 'turnRight',
  ArrowUp: 'forward',
  ArrowDown: 'back',
  ArrowLeft: 'left',
  ArrowRight: 'right',
  NumpadAdd: 'zoomIn',
  NumpadSubtract: 'zoomOut',
}
const BY_KEY: Record<string, SceneMove> = { '+': 'zoomIn', '=': 'zoomIn', '-': 'zoomOut', _: 'zoomOut', '−': 'zoomOut' }

export function sceneMove(e: Pick<KeyboardEvent, 'code' | 'key' | 'ctrlKey' | 'metaKey' | 'altKey'>): SceneMove | null {
  if (e.ctrlKey || e.metaKey || e.altKey) return null
  return BY_CODE[e.code] ?? BY_KEY[e.key] ?? null
}

/** True when a key press belongs to a text field or the code editor, not to the page. */
export function typingTarget(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null
  if (!el || typeof el.closest !== 'function') return false
  if (el.isContentEditable) return true
  return Boolean(el.closest('input, textarea, select, [contenteditable="true"], .cm-editor'))
}

export type HistoryKey = 'undo' | 'redo'

/** Ctrl/⌘ + Z undoes; Ctrl/⌘ + Shift + Z and Ctrl + Y redo. */
export function historyKey(e: Pick<KeyboardEvent, 'code' | 'key' | 'ctrlKey' | 'metaKey' | 'shiftKey' | 'altKey'>): HistoryKey | null {
  if (!(e.ctrlKey || e.metaKey) || e.altKey) return null
  if (e.code === 'KeyZ') return e.shiftKey ? 'redo' : 'undo'
  if (e.code === 'KeyY' && !e.shiftKey) return 'redo'
  return null
}
