/**
 * «Check before power-up»: the mistakes a teacher looks for before a kid
 * plugs the board in. Two kinds of checks:
 *
 * - wiring checks on the nets of the bench (`buildNets`): a leg that touches
 *   nothing, a wire that leads nowhere, an LED with no resistor in series,
 *   5 V straight on an ESP32 pin, a supply wired to GND;
 * - a short dry run of the sketch on the same simulator the lab uses, so the
 *   fault rules of `sim.ts` (burnt LED, overloaded pin, reversed LED, …) are
 *   reused, not written a second time.
 *
 * Nothing here blocks the run: mistakes are part of learning. The lab shows
 * the list and lets the learner click an item to see where it is.
 */

import { type CircuitDoc, type Part, boardOf, buildNets, legPoints } from './board'
import { CodeError } from './lang'
import { type Fault, Simulation } from './sim'

export type PrecheckCode = 'leg_floating' | 'wire_dangling' | 'led_no_resistor' | 'gpio_5v' | 'supply_short' | 'fault'

export interface PrecheckIssue {
  code: PrecheckCode
  /** The part the issue is about. */
  part?: string
  /** Leg ids of a part that touch nothing (`leg_floating`). */
  legs?: string[]
  /** The wire the issue is about. */
  wire?: string
  /** Silkscreen label of a board pin or supply. */
  pin?: string
  /** A fault found by the dry run. */
  fault?: Fault
  /** What to select on the bench to show the issue. */
  target?: { kind: 'part' | 'wire'; id: string }
}

/** Faults the dry run reports that the wiring checks already explain better. */
const COVERED: Partial<Record<Fault['code'], PrecheckCode>> = { led_burned: 'led_no_resistor', short: 'supply_short', pin_overvoltage: 'gpio_5v' }

const partOf = (terminal: string, doc: CircuitDoc): Part | undefined => {
  const dot = terminal.indexOf('.')
  if (dot < 0) return undefined
  const id = terminal.slice(0, dot)
  return doc.parts.find((p) => p.id === id)
}

/** Net id → every terminal in it. (`buildNets` has no entry for a net's root itself: it is the net's name.) */
function members(nets: Map<string, string>): Map<string, string[]> {
  const out = new Map<string, Set<string>>()
  for (const [t, root] of nets) {
    const set = out.get(root) ?? new Set([root])
    set.add(t)
    out.set(root, set)
  }
  return new Map([...out].map(([root, set]) => [root, [...set]]))
}

/** Wiring checks only: fast, no code needed. */
export function checkWiring(doc: CircuitDoc): PrecheckIssue[] {
  const board = boardOf(doc)
  const prefix = `${board.prefix}.`
  const nets = buildNets(doc)
  const groups = members(nets)
  const net = (t: string) => nets.get(t) ?? t
  const isHeader = (t: string) => t.startsWith(prefix)
  const issues: PrecheckIssue[] = []
  const wireAt = (terminals: Set<string>) => doc.wires.find((w) => terminals.has(w.a) || terminals.has(w.b))?.id
  const wireInNet = (root: string) => doc.wires.find((w) => net(w.a) === root || net(w.b) === root)?.id

  // A supply wired straight to ground, or two supplies wired together.
  const ground = net(`${prefix}${board.ground}`)
  const supplies = board.supplies.map((s) => ({ ...s, root: net(`${prefix}${s.name}`) }))
  supplies.forEach((s, i) => {
    const other = supplies.slice(0, i).find((o) => o.root === s.root)
    if (s.root === ground || other) {
      const wire = wireInNet(s.root)
      issues.push({ code: 'supply_short', pin: s.name, ...(wire ? { wire, target: { kind: 'wire' as const, id: wire } } : {}) })
    }
  })

  // 5 V on a 3.3 V board's pin: the ESP32 is not 5 V tolerant.
  if (board.logicV < 5) {
    const five = supplies.filter((s) => s.volts > board.logicV + 0.6).map((s) => s.root)
    for (const h of board.headers) {
      if (!board.pinNames.includes(h.terminal.slice(prefix.length))) continue
      const root = net(h.terminal)
      if (!five.includes(root)) continue
      const wire = wireAt(new Set([h.terminal])) ?? wireInNet(root)
      issues.push({ code: 'gpio_5v', pin: h.label, ...(wire ? { wire, target: { kind: 'wire' as const, id: wire } } : {}) })
    }
  }

  for (const part of doc.parts) {
    const legs = legPoints(part)
    // A leg is connected when its net reaches a board pin or a leg of another part.
    const floating = legs.filter((leg) => !(groups.get(net(leg.terminal)) ?? []).some((t) => isHeader(t) || (partOf(t, doc) && partOf(t, doc) !== part)))
    if (floating.length) issues.push({ code: 'leg_floating', part: part.id, legs: floating.map((l) => l.id), target: { kind: 'part', id: part.id } })

    // An LED (or a colour of an RGB LED) between two board terminals has nothing to limit its current.
    const pairs: [string, string][] =
      part.type === 'led'
        ? [['a', 'k']]
        : part.type === 'rgb'
          ? [
              ['r', 'k'],
              ['g', 'k'],
              ['b', 'k'],
            ]
          : []
    const direct = pairs.some(([a, k]) => {
      const na = net(`${part.id}.${a}`)
      const nk = net(`${part.id}.${k}`)
      if (na === nk) return false
      const touchesBoard = (root: string) => (groups.get(root) ?? []).some(isHeader)
      return touchesBoard(na) && touchesBoard(nk)
    })
    if (direct) issues.push({ code: 'led_no_resistor', part: part.id, target: { kind: 'part', id: part.id } })
  }

  // A wire whose breadboard end reaches nothing: a pin, a leg or another wire's useful end.
  for (const w of doc.wires) {
    const without = buildNets({ ...doc, wires: doc.wires.filter((x) => x.id !== w.id) })
    const loose = [w.a, w.b].some((end) => {
      if (isHeader(end) || partOf(end, doc)) return false
      const root = without.get(end) ?? end
      if (isHeader(root) || partOf(root, doc)) return false
      for (const [t, r] of without) if (r === root && (isHeader(t) || partOf(t, doc))) return false
      return true
    })
    if (loose) issues.push({ code: 'wire_dangling', wire: w.id, target: { kind: 'wire', id: w.id } })
  }
  return issues
}

/**
 * Every check, with a dry run of `code` for `ms` of board time. A sketch that does not
 * compile is skipped here: the run shows that error with its line anyway.
 */
export function precheck(doc: CircuitDoc, code?: string, ms = 1000): PrecheckIssue[] {
  const issues = checkWiring(doc)
  if (code === undefined) return issues
  let sim: Simulation
  try {
    sim = new Simulation(code, doc)
  } catch (e) {
    if (e instanceof CodeError) return issues
    throw e
  }
  const seen = new Set<string>()
  const faults: Fault[] = []
  for (let t = 0; t < ms; t += 20) {
    // A small real-time budget per step: the check must not freeze the page.
    const frame = sim.step(20, 2)
    for (const f of frame.faults) {
      const key = `${f.code}:${f.part ?? ''}:${f.pin ?? ''}`
      if (seen.has(key)) continue
      seen.add(key)
      faults.push(f)
    }
    if (sim.status.kind !== 'running') break
  }
  const board = boardOf(doc)
  for (const f of faults) {
    const covered = COVERED[f.code]
    if (covered && issues.some((i) => i.code === covered && (!f.part || !i.part || i.part === f.part))) continue
    let target: PrecheckIssue['target']
    if (f.part) target = { kind: 'part', id: f.part }
    else if (f.pin) {
      const header = board.headers.find((h) => h.label === f.pin)
      const wire = header && doc.wires.find((w) => w.a === header.terminal || w.b === header.terminal)
      if (wire) target = { kind: 'wire', id: wire.id }
    }
    issues.push({ code: 'fault', fault: f, ...(f.part ? { part: f.part } : {}), ...(target ? { target } : {}) })
  }
  return issues
}
