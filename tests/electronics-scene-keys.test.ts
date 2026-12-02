import { describe, expect, it } from 'vitest'

import { historyKey, sceneMove } from '@/lib/electronics/scene-keys'

const key = (code: string, k = '', mods: Partial<{ ctrlKey: boolean; metaKey: boolean; altKey: boolean; shiftKey: boolean }> = {}) => ({
  code,
  key: k,
  ctrlKey: false,
  metaKey: false,
  altKey: false,
  shiftKey: false,
  ...mods,
})

describe('scene keys', () => {
  it('WASD, Q/E and +/− by key position, so other layouts work too', () => {
    expect(sceneMove(key('KeyW', 'ц'))).toBe('forward')
    expect(sceneMove(key('KeyA', 'a'))).toBe('left')
    expect(sceneMove(key('KeyS', 'ы'))).toBe('back')
    expect(sceneMove(key('KeyD', 'в'))).toBe('right')
    expect(sceneMove(key('KeyQ', 'й'))).toBe('turnLeft')
    expect(sceneMove(key('KeyE', 'у'))).toBe('turnRight')
    expect(sceneMove(key('Equal', '+'))).toBe('zoomIn')
    expect(sceneMove(key('Minus', '-'))).toBe('zoomOut')
    expect(sceneMove(key('NumpadAdd', '+'))).toBe('zoomIn')
  })

  it('leaves R, Delete and browser shortcuts alone', () => {
    expect(sceneMove(key('KeyR', 'r'))).toBe(null)
    expect(sceneMove(key('Delete', 'Delete'))).toBe(null)
    expect(sceneMove(key('KeyW', 'w', { ctrlKey: true }))).toBe(null)
    expect(sceneMove(key('Minus', '-', { metaKey: true }))).toBe(null)
  })

  it('undo and redo', () => {
    expect(historyKey(key('KeyZ', 'z', { ctrlKey: true }))).toBe('undo')
    expect(historyKey(key('KeyZ', 'я', { metaKey: true }))).toBe('undo')
    expect(historyKey(key('KeyZ', 'Z', { ctrlKey: true, shiftKey: true }))).toBe('redo')
    expect(historyKey(key('KeyY', 'y', { ctrlKey: true }))).toBe('redo')
    expect(historyKey(key('KeyZ', 'z'))).toBe(null)
    expect(historyKey(key('KeyZ', 'z', { ctrlKey: true, altKey: true }))).toBe(null)
  })
})
