import { describe, expect, it } from 'vitest'

import { type CircuitDoc, type PartProps, boardOf } from '@/lib/electronics/board'
import { MISSION_IDS, type MissionId, createChecker, getMission } from '@/lib/electronics/missions'
import { Simulation } from '@/lib/electronics/sim'
import { getElectronicsText } from '@/lib/i18n/electronics'

/** What the learner does on the bench during the run: at time t (ms), set props of a part. */
type Action = { t: number; part: string; props: PartProps }

const ACTIONS: Partial<Record<MissionId, Action[]>> = {
  alarm: [
    { t: 300, part: 'm1', props: { motion: true } },
    { t: 900, part: 'm1', props: { motion: false } },
  ],
  thermo: [{ t: 1200, part: 't1', props: { temp: 31 } }],
  button: [
    { t: 300, part: 'b1', props: { pressed: true } },
    { t: 700, part: 'b1', props: { pressed: false } },
  ],
  dimmer: [0, 0.2, 0.4, 0.6, 0.8, 1].map((pos, i) => ({ t: 200 + i * 200, part: 'p1', props: { pos } })),
  radar: [
    { t: 100, part: 'u1', props: { distance: 12 } },
    { t: 1200, part: 'u1', props: { distance: 55 } },
  ],
  night: [
    { t: 200, part: 'q1', props: { light: 0.1 } },
    { t: 800, part: 'q1', props: { light: 0.9 } },
  ],
}

const DURATION: Partial<Record<MissionId, number>> = { blink: 6000, traffic: 17000, servo: 4000, melody: 3000, radar: 2400, rgb: 3000, thermo: 2500 }

function play(id: MissionId, which: 'solution' | 'starter') {
  const mission = getMission(id)
  let doc: CircuitDoc = structuredClone(mission[which].doc)
  const sim = new Simulation(mission[which].code, doc)
  const check = createChecker(id)
  const actions = [...(ACTIONS[id] ?? [])]
  let goals: boolean[] = []
  for (let t = 0; t < (DURATION[id] ?? 2000); t += 20) {
    while (actions.length && actions[0].t <= t) {
      const a = actions.shift()!
      doc = { ...doc, parts: doc.parts.map((p) => (p.id === a.part ? { ...p, props: { ...p.props, ...a.props } } : p)) }
      sim.board.setDoc(doc)
    }
    const frame = sim.step(20)
    goals = check({ frame, doc, serial: sim.board.serialOut })
  }
  return { goals, sim }
}

describe('lab missions', () => {
  for (const id of MISSION_IDS) {
    it(`${id}: the reference solution meets every goal`, () => {
      const { goals, sim } = play(id, 'solution')
      expect(sim.status.kind).toBe('running')
      expect(goals.length).toBeGreaterThan(0)
      expect(goals).toEqual(goals.map(() => true))
    })

    // An empty loop() spins until the simulator's real-time budget each frame: 17 s of a traffic light take
    // several real seconds, more than vitest's default 5 s on a busy machine. The check itself is the same.
    it(`${id}: the empty starter meets none`, { timeout: 30_000 }, () => {
      const { goals } = play(id, 'starter')
      expect(goals.some(Boolean)).toBe(false)
    })
  }
})

describe('mission lessons: overview, pinout and parameters', () => {
  const LANGS = ['ru', 'kk', 'en'] as const

  for (const id of MISSION_IDS) {
    it(`${id}: pins of the reference circuit exist on its board and are explained in every language`, () => {
      const m = getMission(id)
      const board = boardOf(m.solution.doc)
      expect(m.pins).toBeDefined()
      for (const terminal of m.pins!) expect(board.headers.some((h) => h.terminal === terminal)).toBe(true)
      for (const lang of LANGS) {
        const t = getElectronicsText(lang)
        const text = t.missions[id]
        expect(text.overview.length).toBeGreaterThan(20)
        for (const terminal of m.pins!) {
          const label = board.headers.find((h) => h.terminal === terminal)!.label
          expect([lang, label, text.pins[label] ?? t.lessons.power[label]]).toEqual([lang, label, expect.any(String)])
        }
        // Every explained pin is really used.
        for (const label of Object.keys(text.pins)) expect(m.pins!.map((x) => board.headers.find((h) => h.terminal === x)!.label)).toContain(label)
      }
      expect(m.params!.board).toBe(m.solution.doc.board ?? 'uno')
      expect(m.params!.parts.reduce((n, p) => n + p.count, 0)).toBe(m.solution.doc.parts.length)
    })
  }

  it('signal pins come first, in pin order, and one GND is enough', () => {
    expect(getMission('traffic').pins).toEqual(['uno.D10', 'uno.D11', 'uno.D12', 'uno.GND.3'])
    expect(getMission('thermo').pins).toEqual(['uno.D4', 'uno.A4', 'uno.A5', 'uno.5V', 'uno.GND.1', 'uno.IOREF'])
    expect(getMission('blink').pins).toEqual([])
    expect(getMission('traffic').params!.parts).toEqual([
      { type: 'resistor', count: 3, ohms: [220] },
      { type: 'led', count: 3, colors: ['red', 'yellow', 'green'] },
    ])
  })
})
