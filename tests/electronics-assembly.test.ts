import { describe, expect, it } from 'vitest'

import { createAssembly, drop, hint, isDone, isPlaced, onFootprint, pick, placeOn, remaining, score, skip } from '@/lib/electronics/assembly'

const IDS = ['mcu', 'usb', 'jack', 'reset', 'crystal', 'led']
const HOME = { x: 10, z: -5 }

describe('assemble the board', () => {
  it('lays every part on the tray once, in a shuffled order that is the same for a seed', () => {
    const a = createAssembly(IDS, 7)
    expect([...a.order].sort()).toEqual([...IDS].sort())
    expect(createAssembly(IDS, 7).order).toEqual(a.order)
    expect(createAssembly([...IDS, 'mcu']).order).toHaveLength(IDS.length)
    expect(remaining(a)).toEqual(a.order)
    expect(isDone(a)).toBe(false)
    expect(isDone(createAssembly([]))).toBe(false)
  })

  it('a drop within the tolerance lands on the footprint, outside it does not', () => {
    expect(onFootprint(HOME, { x: 13, z: -1 }, 5)).toBe(true)
    expect(onFootprint(HOME, { x: 14, z: -1 }, 5)).toBe(false)
    expect(onFootprint(HOME, HOME, 0)).toBe(true)
  })

  it('soldering on the first try scores; a miss returns the part and it no longer scores', () => {
    let s = createAssembly(IDS)
    s = drop(s, 'mcu', HOME, { x: 11, z: -4 }, 3)
    expect(isPlaced(s, 'mcu')).toBe(true)
    expect(s.last).toEqual({ kind: 'snap', id: 'mcu' })
    expect(score(s)).toBe(1)

    s = drop(s, 'usb', HOME, { x: 40, z: 40 }, 3)
    expect(isPlaced(s, 'usb')).toBe(false)
    expect(s.last).toEqual({ kind: 'miss', id: 'usb' })
    s = drop(s, 'usb', HOME, HOME, 3)
    expect(isPlaced(s, 'usb')).toBe(true)
    expect(score(s)).toBe(1)
    // A placed part cannot be dropped again.
    expect(drop(s, 'usb', HOME, HOME, 3)).toBe(s)
  })

  it('without dragging: pick a part, then a numbered footprint', () => {
    let s = pick(createAssembly(IDS), 'jack')
    expect(s.picked).toBe('jack')
    s = placeOn(s, 'jack', 'reset')
    expect(s.picked).toBe(null)
    expect(isPlaced(s, 'jack')).toBe(false)
    s = placeOn(pick(s, 'jack'), 'jack', 'jack')
    expect(isPlaced(s, 'jack')).toBe(true)
    expect(score(s)).toBe(0)
    // Picking a placed or unknown part changes nothing.
    expect(pick(s, 'jack')).toBe(s)
    expect(pick(s, 'nope')).toBe(s)
  })

  it('a hint and a skip give no points', () => {
    let s = createAssembly(IDS)
    s = hint(s, 'crystal')
    expect(s.hinted).toEqual(['crystal'])
    s = drop(s, 'crystal', HOME, HOME, 3)
    expect(isPlaced(s, 'crystal')).toBe(true)
    s = skip(s, 'led')
    expect(isPlaced(s, 'led')).toBe(true)
    expect(s.skipped).toEqual(['led'])
    expect(score(s)).toBe(0)
  })

  it('the board is whole when every part is placed', () => {
    let s = createAssembly(IDS, 3)
    for (const id of s.order.slice(0, -1)) s = drop(s, id, HOME, HOME, 1)
    expect(isDone(s)).toBe(false)
    expect(remaining(s)).toHaveLength(1)
    s = skip(s, remaining(s)[0])
    expect(isDone(s)).toBe(true)
    expect(score(s)).toBe(IDS.length - 1)
    expect(s.placed).toHaveLength(IDS.length)
  })
})
