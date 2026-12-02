import { describe, expect, it } from 'vitest'

import { type CircuitDoc, type Part, removeFromDoc } from '@/lib/electronics/board'
import { canRedo, canUndo, createHistory, record, redo, replace, sameLayout, undo } from '@/lib/electronics/history'

const led: Part = { id: 'led1', type: 'led', x: 400, y: 90, rot: 0, props: { color: 'red' } }
const empty: CircuitDoc = { parts: [], wires: [] }
const withLed: CircuitDoc = { parts: [led], wires: [] }
const rotated: CircuitDoc = { parts: [{ ...led, rot: 1 }], wires: [] }
const wired: CircuitDoc = { parts: [{ ...led, rot: 1 }], wires: [{ id: 'w1', a: 'uno.D13', b: 'led1.a', color: '#d93025' }] }

describe('lab history (undo / redo)', () => {
  it('undoes and redoes adding a part', () => {
    let h = record(createHistory(empty), withLed)
    expect(canUndo(h)).toBe(true)
    h = undo(h)
    expect(h.present).toBe(empty)
    expect(canRedo(h)).toBe(true)
    h = redo(h)
    expect(h.present).toBe(withLed)
    expect(canRedo(h)).toBe(false)
  })

  it('undoes removing, rotating and wiring in order', () => {
    let h = createHistory(empty)
    for (const doc of [withLed, rotated, wired, rotated]) h = record(h, doc) // the last step removes the wire
    expect(h.present.wires).toHaveLength(0)
    h = undo(h)
    expect(h.present).toBe(wired)
    h = undo(h)
    expect(h.present).toBe(rotated)
    h = undo(h)
    expect(h.present.parts[0].rot).toBe(0)
    h = undo(h)
    expect(h.present).toBe(empty)
    expect(canUndo(h)).toBe(false)
    expect(undo(h)).toBe(h)
  })

  it('a new action after undo clears the redo list', () => {
    let h = record(record(createHistory(empty), withLed), rotated)
    h = undo(h)
    expect(canRedo(h)).toBe(true)
    h = record(h, wired)
    expect(canRedo(h)).toBe(false)
    expect(redo(h)).toBe(h)
    expect(undo(h).present).toBe(withLed)
  })

  it('keeps at most `limit` steps', () => {
    let h = createHistory<number>(0, 100)
    for (let i = 1; i <= 150; i++) h = record(h, i)
    expect(h.past).toHaveLength(100)
    expect(h.past[0]).toBe(50)
    for (let i = 0; i < 100; i++) h = undo(h)
    expect(h.present).toBe(50)
    expect(canUndo(h)).toBe(false)
  })

  it('replace changes the present without a step', () => {
    const h = replace(record(createHistory(empty), withLed), rotated)
    expect(h.present).toBe(rotated)
    expect(undo(h).present).toBe(empty)
  })

  it('live controls are not layout changes; moves, colours and wires are', () => {
    const pressed: CircuitDoc = { parts: [{ ...led, props: { ...led.props, pressed: true } }], wires: [] }
    expect(sameLayout(withLed, pressed)).toBe(true)
    expect(sameLayout(withLed, { parts: [{ ...led, x: 410 }], wires: [] })).toBe(false)
    expect(sameLayout(withLed, { parts: [{ ...led, props: { color: 'blue' } }], wires: [] })).toBe(false)
    expect(sameLayout(rotated, wired)).toBe(false)
    expect(sameLayout(empty, { ...empty, board: 'esp32' })).toBe(false)
  })
})

describe('removing from the bench', () => {
  it('keeps the board: an ESP32 bench stays an ESP32 bench', () => {
    const doc: CircuitDoc = { board: 'esp32', parts: [led], wires: [{ id: 'w1', a: 'esp.G2', b: 'led1.a', color: '#d93025' }, { id: 'w2', a: 'esp.3V3', b: 'bb.tp1', color: '#d93025' }] }
    const noLed = removeFromDoc(doc, { kind: 'part', id: 'led1' })
    expect(noLed.board).toBe('esp32')
    expect(noLed.parts).toEqual([])
    expect(noLed.wires.map((w) => w.id)).toEqual(['w2'])
    expect(removeFromDoc(doc, { kind: 'wire', id: 'w2' })).toMatchObject({ board: 'esp32', parts: [led], wires: [{ id: 'w1' }] })
  })
})
