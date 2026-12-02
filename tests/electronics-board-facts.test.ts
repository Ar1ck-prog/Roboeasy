import { describe, expect, it } from 'vitest'

import { BOARDS } from '@/lib/electronics/board'
import { BOARD_FACTS, decimal, formatFacts } from '@/lib/electronics/board-facts'
import { getElectronicsText } from '@/lib/i18n/electronics'

const LANGS = ['ru', 'kk', 'en'] as const

describe('board comparison: one source of truth', () => {
  it('lists exactly the boards of the lab and the 3D pages', () => {
    expect(BOARD_FACTS.map((f) => f.id)).toEqual(Object.keys(BOARDS))
  })

  it('logic level and ADC resolution are those the simulator uses', () => {
    for (const f of BOARD_FACTS) {
      expect(f.logicV).toBe(BOARDS[f.id].logicV)
      expect(2 ** f.adc.bits - 1).toBe(BOARDS[f.id].adcMax)
    }
  })

  for (const lang of LANGS) {
    it(`${lang}: every number in the table is also in the «Specifications» tab`, () => {
      const t = getElectronicsText(lang)
      for (const f of BOARD_FACTS) {
        const specs = (f.id === 'uno' ? t.uno : t.esp32).specs.map(([k, v]) => `${k}: ${v}`).join(' | ')
        const row = formatFacts(f, t.compare.units, lang)
        // Each fact appears in the specs as the same number with the same unit.
        expect(specs).toContain(`${f.clockMHz} ${t.compare.units.mhz}`)
        expect(specs).toContain(`${decimal(f.logicV, lang)} ${t.compare.units.v}`)
        expect(specs).toContain(`${f.adc.bits} ${t.compare.units.bits}`)
        if (f.flashKB >= 1024) expect(specs).toContain(`${f.flashKB / 1024} ${t.compare.units.mb}`)
        else expect(specs).toContain(`${f.flashKB} ${t.compare.units.kb}`)
        expect(specs).toContain(`${f.sramKB} ${t.compare.units.kb}`)
        if ('gpio' in f.pins) expect(specs).toContain(String(f.pins.gpio))
        else {
          expect(specs).toContain(String(f.pins.digital))
          expect(specs).toContain(String(f.pins.analog))
        }
        expect(specs).toContain(String(f.adc.channels))
        expect(row.wireless).toBe(f.wifi ? t.compare.units.wifiBt : t.compare.units.none)
        if (f.wifi) expect(specs).toMatch(/Wi-Fi/)
        if (f.bluetooth) expect(specs).toMatch(/Bluetooth/)
      }
    })
  }

  it('formats numbers for each language', () => {
    const esp = BOARD_FACTS.find((f) => f.id === 'esp32')!
    expect(formatFacts(esp, getElectronicsText('ru').compare.units, 'ru')).toMatchObject({
      logic: '3,3 В',
      clock: '240 МГц',
      memory: '4 МБ / 520 КБ',
      pins: '25 GPIO',
    })
    expect(formatFacts(esp, getElectronicsText('en').compare.units, 'en')).toMatchObject({ logic: '3.3 V', adc: '18 ch. × 12-bit' })
    const uno = BOARD_FACTS.find((f) => f.id === 'uno')!
    expect(formatFacts(uno, getElectronicsText('en').compare.units, 'en').pins).toBe('14 digital + 6 analog')
  })
})
