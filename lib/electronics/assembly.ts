/**
 * «Assemble the board»: the parts of a board lie on a tray, the learner puts
 * each one back on its footprint and it is soldered in. This module is the
 * game's logic only (no 3D): the tray order, whether a drop lands on the
 * footprint, and the score. Every function returns a new state.
 *
 * Scoring follows the quiz «Find the part»: a part counts when it was put on
 * its place on the first try without a hint. A skipped part is placed for the
 * learner and counts nothing.
 */

export interface Spot {
  x: number
  z: number
}

export interface AssemblyState {
  /** Parts in the order they lie on the tray. */
  order: string[]
  /** Parts already soldered in, in the order they were placed. */
  placed: string[]
  /** Parts placed on the first try without a hint. */
  firstTry: string[]
  /** Parts that were dropped in the wrong place at least once. */
  missed: string[]
  /** Parts whose footprint was shown as a hint. */
  hinted: string[]
  /** Parts placed by «Skip». */
  skipped: string[]
  /** The part picked up (for click-then-place and the keyboard). */
  picked: string | null
  /** What happened last, for the message under the stage. */
  last: { kind: 'snap' | 'miss' | 'skip' | 'hint'; id: string } | null
}

/** A small seeded generator, so the tray is the same for a given seed (and in tests). */
function rng(seed: number) {
  let s = seed >>> 0 || 1
  return () => {
    s ^= s << 13
    s ^= s >>> 17
    s ^= s << 5
    return (s >>> 0) / 4294967296
  }
}

export function createAssembly(ids: string[], seed = 1): AssemblyState {
  const order = [...new Set(ids)]
  const next = rng(seed)
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1))
    ;[order[i], order[j]] = [order[j], order[i]]
  }
  return { order, placed: [], firstTry: [], missed: [], hinted: [], skipped: [], picked: null, last: null }
}

export const isPlaced = (s: AssemblyState, id: string) => s.placed.includes(id)
export const isDone = (s: AssemblyState) => s.order.length > 0 && s.placed.length === s.order.length
export const score = (s: AssemblyState) => s.firstTry.length
/** Parts still on the tray, in tray order. */
export const remaining = (s: AssemblyState) => s.order.filter((id) => !s.placed.includes(id))

/** True when a drop at `at` is close enough to the footprint `home` (millimetres on the board). */
export function onFootprint(home: Spot, at: Spot, tolerance: number): boolean {
  return Math.hypot(at.x - home.x, at.z - home.z) <= tolerance
}

const add = (list: string[], id: string) => (list.includes(id) ? list : [...list, id])

export function pick(s: AssemblyState, id: string | null): AssemblyState {
  if (id !== null && (!s.order.includes(id) || isPlaced(s, id))) return s
  return { ...s, picked: id }
}

function solder(s: AssemblyState, id: string): AssemblyState {
  const clean = !s.missed.includes(id) && !s.hinted.includes(id)
  return { ...s, placed: [...s.placed, id], firstTry: clean ? add(s.firstTry, id) : s.firstTry, picked: null, last: { kind: 'snap', id } }
}

function miss(s: AssemblyState, id: string): AssemblyState {
  return { ...s, missed: add(s.missed, id), picked: null, last: { kind: 'miss', id } }
}

/** A part dragged and let go at `at`: soldered in when it is on its footprint, back to the tray when not. */
export function drop(s: AssemblyState, id: string, home: Spot, at: Spot, tolerance: number): AssemblyState {
  if (!s.order.includes(id) || isPlaced(s, id)) return s
  return onFootprint(home, at, tolerance) ? solder(s, id) : miss(s, id)
}

/** Without dragging: the picked part goes to the footprint the learner chose (by its number, with the keyboard or a tap). */
export function placeOn(s: AssemblyState, id: string, footprint: string): AssemblyState {
  if (!s.order.includes(id) || isPlaced(s, id)) return s
  return footprint === id ? solder(s, id) : miss(s, id)
}

/** Shows where a part goes; that part then counts nothing. */
export function hint(s: AssemblyState, id: string): AssemblyState {
  if (!s.order.includes(id) || isPlaced(s, id)) return s
  return { ...s, hinted: add(s.hinted, id), last: { kind: 'hint', id } }
}

/** Puts a part in place for the learner; it counts nothing. */
export function skip(s: AssemblyState, id: string): AssemblyState {
  if (!s.order.includes(id) || isPlaced(s, id)) return s
  return { ...s, placed: [...s.placed, id], skipped: add(s.skipped, id), picked: null, last: { kind: 'skip', id } }
}
