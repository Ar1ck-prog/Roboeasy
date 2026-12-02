/**
 * Screenshots for docs/audit/visual-borrow.md.
 *
 *   npx tsx scripts/audit/visual-borrow-shots.mts refs
 *     the reference sites at 1440 and 390 px → docs/audit/visual-borrow/references/
 *   npx tsx scripts/audit/visual-borrow-shots.mts ours <before|after> [baseUrl]
 *     our pages at 375/768/1440 px, light and dark → docs/audit/visual-borrow/<before|after>/
 *
 * Uses the installed Chrome (channel "chrome"). The pictures are not committed (see .gitignore).
 */

import fs from 'node:fs'
import path from 'node:path'
import { chromium } from '@playwright/test'

const [mode = 'ours', which = 'before', base = 'http://localhost:3000'] = process.argv.slice(2)
const root = path.resolve('docs/audit/visual-borrow')

const REFS = [
  { name: 'robotics-lab', url: 'https://robotics-lab-app.vercel.app/', wait: 6000 },
  { name: 'learn-esp32', url: 'https://learn-esp32.vercel.app/', wait: 15000 },
  { name: 'constructa', url: 'https://constructa-page.atumx.in/', wait: 6000 },
  { name: 'learn-arduino', url: 'https://learn-arduino-red.vercel.app/ru/', wait: 15000 },
  { name: 'benchtwin', url: 'https://benchtwin.com/', wait: 6000 },
]

const OURS = [
  { name: 'landing', url: '/ru' },
  { name: 'electronics', url: '/ru/electronics' },
  { name: 'uno', url: '/ru/electronics/uno' },
  { name: 'esp32', url: '/ru/electronics/esp32' },
  { name: 'lab-free', url: '/ru/electronics/lab' },
  { name: 'lab-mission', url: '/ru/electronics/lab?mission=led' },
  { name: 'uno-kk', url: '/kk/electronics/uno' },
  { name: 'design', url: '/ru/design' },
]

async function main() {
  const browser = await chromium.launch({ channel: 'chrome' })
  try {
    if (mode === 'refs') {
      const out = path.join(root, 'references')
      fs.mkdirSync(out, { recursive: true })
      for (const ref of REFS)
        for (const width of [1440, 390]) {
          const page = await browser.newPage({ viewport: { width, height: width > 500 ? 900 : 844 } })
          try {
            await page.goto(ref.url, { waitUntil: 'load', timeout: 60_000 })
            await page.waitForTimeout(ref.wait)
            await page.screenshot({ path: path.join(out, `${ref.name}-${width}.jpg`), type: 'jpeg', quality: 60 })
            console.log('ok', ref.name, width)
          } catch (e) {
            console.log('failed', ref.name, width, (e as Error).message.split('\n')[0])
          } finally {
            await page.close()
          }
        }
      return
    }
    const out = path.join(root, which)
    fs.mkdirSync(out, { recursive: true })
    for (const theme of ['light', 'dark'] as const)
      for (const width of [375, 768, 1440]) {
        const context = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: 'reduce', colorScheme: theme })
        await context.addInitScript((t) => window.localStorage.setItem('theme', t), theme)
        const page = await context.newPage()
        for (const p of OURS) {
          try {
            await page.goto(base + p.url, { waitUntil: 'load', timeout: 120_000 })
            await page.waitForTimeout(2500)
            await page.screenshot({ path: path.join(out, `${p.name}-${width}-${theme}.jpg`), type: 'jpeg', quality: 55, fullPage: true })
            console.log('ok', p.name, width, theme)
          } catch (e) {
            console.log('failed', p.name, width, theme, (e as Error).message.split('\n')[0])
          }
        }
        await context.close()
      }
  } finally {
    await browser.close()
  }
}

void main()
