/**
 * Passport numbers of the boards we have (Arduino Uno R3, ESP32 DevKit V1),
 * for the comparison table. The logic level and the ADC come from the board
 * profiles the simulator uses; the rest must match the «Specifications» tab
 * of each board page (tests/electronics-board-facts.test.ts checks both).
 * No prices: we do not publish numbers we cannot verify.
 */

import { BOARDS, type BoardId } from './board'

export interface BoardFacts {
  id: BoardId
  name: string
  /** Logic level of the pins, volts. */
  logicV: number
  clockMHz: number
  /** Program memory and RAM, kilobytes. */
  flashKB: number
  sramKB: number
  /** Uno: 14 digital + 6 analog pins; ESP32: 25 GPIO on the DevKit. */
  pins: { digital: number; analog: number } | { gpio: number }
  adc: { channels: number; bits: number }
  wifi: boolean
  bluetooth: boolean
}

const adcBits = (id: BoardId) => Math.log2(BOARDS[id].adcMax + 1)

export const BOARD_FACTS: BoardFacts[] = [
  {
    id: 'uno',
    name: 'Arduino Uno R3',
    logicV: BOARDS.uno.logicV,
    clockMHz: 16,
    flashKB: 32,
    sramKB: 2,
    pins: { digital: 14, analog: 6 },
    adc: { channels: 6, bits: adcBits('uno') },
    wifi: false,
    bluetooth: false,
  },
  {
    id: 'esp32',
    name: 'ESP32 DevKit V1',
    logicV: BOARDS.esp32.logicV,
    clockMHz: 240,
    flashKB: 4096,
    sramKB: 520,
    pins: { gpio: 25 },
    adc: { channels: 18, bits: adcBits('esp32') },
    wifi: true,
    bluetooth: true,
  },
]

export interface FactUnits {
  v: string
  mhz: string
  kb: string
  mb: string
  bits: string
  pinsSplit: string
  pinsGpio: string
  adc: string
  none: string
  wifiBt: string
}

/** A number with the decimal separator of the language: 3,3 in Russian and Kazakh, 3.3 in English. */
export const decimal = (n: number, lang: string) => (lang === 'en' ? String(n) : String(n).replace('.', ','))

const fill = (text: string, params: Record<string, string | number>) => text.replace(/\{(\w+)\}/g, (_, k: string) => String(params[k] ?? ''))

const memory = (kb: number, u: FactUnits, lang: string) => (kb >= 1024 ? `${decimal(kb / 1024, lang)} ${u.mb}` : `${kb} ${u.kb}`)

/** The cells of a board's row, as text in one language. */
export function formatFacts(f: BoardFacts, u: FactUnits, lang: string) {
  return {
    logic: `${decimal(f.logicV, lang)} ${u.v}`,
    clock: `${f.clockMHz} ${u.mhz}`,
    memory: `${memory(f.flashKB, u, lang)} / ${memory(f.sramKB, u, lang)}`,
    pins: 'gpio' in f.pins ? fill(u.pinsGpio, { n: f.pins.gpio }) : fill(u.pinsSplit, f.pins),
    adc: fill(u.adc, { channels: f.adc.channels, bits: f.adc.bits }),
    wireless: f.wifi || f.bluetooth ? u.wifiBt : u.none,
  }
}
