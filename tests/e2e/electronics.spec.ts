import { expect, test } from '@playwright/test'

/**
 * The Electronics section: the hub, a lab mission solved with the reference
 * circuit and code (the checker marks the goals and the mission as done),
 * a compile error with its line, and the Uno page without relying on WebGL.
 */

test('a lab mission: build the circuit, load the solution, run, goals met', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('dialog', (d) => d.accept())
  await page.goto('/ru/electronics')
  await expect(page.getByRole('heading', { name: 'Электроника', level: 1 })).toBeVisible()
  await page.getByRole('link', { name: 'Свой светодиод' }).click()
  await expect(page).toHaveURL(/\/ru\/electronics\/lab\?mission=led$/)
  const card = page.getByTestId('mission-card')
  await expect(card.getByRole('heading', { name: 'Свой светодиод' })).toBeVisible()

  await card.getByRole('button', { name: 'Собрать схему за меня' }).click()
  // «Show the solution» lives in the Example tab now.
  await card.getByRole('tab', { name: 'Пример' }).click()
  await card.getByRole('button', { name: 'Открыть в редакторе' }).click()
  // The bench is 3D by default; it reports what it holds.
  await expect(page.getByTestId('bench-3d')).toHaveAttribute('data-wires', '3')
  await expect(page.getByTestId('bench-3d-canvas')).toBeVisible()
  await page.getByTestId('run').click()
  await expect(page.getByTestId('status')).toHaveText('Работает')
  // The LED blinks every half second: three goals within a few seconds.
  await expect(card.locator('[data-met="true"]')).toHaveCount(3, { timeout: 15_000 })
  await expect(page.getByRole('button', { name: /Свой светодиод/ }).locator('svg')).toBeVisible()
  await page.getByRole('button', { name: 'Стоп' }).click()
  await expect(page.getByTestId('status')).toHaveText('Остановлено')

  // The hub remembers the finished mission.
  await page.goto('/ru/electronics')
  await expect(page.getByRole('listitem').filter({ hasText: 'Свой светодиод' }).getByText('Готово')).toBeVisible()
  expect(errors).toEqual([])
})

test('3D lab: add modules, build the thermometer and read it on the display', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('dialog', (d) => d.accept())
  await page.goto('/ru/electronics/lab?mission=thermo')
  const bench = page.getByTestId('bench-3d')
  await expect(page.getByTestId('bench-3d-canvas')).toBeVisible()
  const card = page.getByTestId('mission-card')
  await card.getByRole('button', { name: 'Собрать схему за меня' }).click()
  await card.getByRole('tab', { name: 'Пример' }).click()
  await card.getByRole('button', { name: 'Открыть в редакторе' }).click()
  await expect(bench).toHaveAttribute('data-wires', '7')
  await page.getByTestId('run').click()
  await expect(card.locator('[data-met="true"]')).toHaveCount(2, { timeout: 15_000 })
  // Warm the sensor up in the part panel: the display follows.
  await page.getByTestId('view-2d').click()
  await page.locator('[data-part="t1"]').click()
  await page.getByTestId('tab-part').click()
  await page.getByTestId('inspector').getByRole('slider', { name: /Температура/ }).fill('31')
  await expect(card.locator('[data-met="true"]')).toHaveCount(3, { timeout: 15_000 })

  // The parts box adds a module next to the breadboard.
  await page.getByRole('button', { name: 'Стоп' }).click()
  await page.getByTestId('view-3d').click()
  await page.locator('[data-add="joystick"]').click()
  await expect(bench).toHaveAttribute('data-parts', '3')
  await page.getByRole('button', { name: 'Убрать провода' }).click()
  await expect(bench).toHaveAttribute('data-wires', '0')
  expect(errors).toEqual([])
})

test('a mistake in the code is shown with its line, in plain words', async ({ page }) => {
  await page.goto('/ru/electronics/lab')
  await expect(page.getByTestId('code-editor').locator('.cm-content')).toBeVisible()
  await page.getByTestId('code-editor').locator('.cm-content').click()
  await page.keyboard.press('Control+A')
  await page.keyboard.insertText('void setup() {\n  pinmode(13, OUTPUT);\n}\nvoid loop() {}\n')
  await page.getByTestId('run').click()
  await expect(page.getByTestId('code-error')).toContainText('Строка 2')
  await expect(page.getByTestId('code-error')).toContainText('pinmode')
  await expect(page.getByTestId('status')).toHaveText('Ошибка в коде')
})

test('the Uno page: parts, pinout and specifications', async ({ page }) => {
  await page.goto('/en/electronics/uno')
  await expect(page.getByRole('heading', { name: 'Arduino Uno in 3D' })).toBeVisible()
  await page.getByRole('button', { name: '16 MHz crystal' }).click()
  await expect(page.getByRole('tabpanel').getByText('16 million oscillations a second')).toBeVisible()
  await page.getByRole('tab', { name: 'Pinout' }).click()
  await expect(page.getByText('A4 is SDA and A5 is SCL')).toBeVisible()
  await page.getByRole('tab', { name: 'Specifications' }).click()
  await expect(page.getByRole('row', { name: /Clock speed/ })).toContainText('16 MHz')
})

test('ESP32: the 3D page and the lab with the board switched', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('/ru/electronics/esp32')
  await expect(page.getByRole('heading', { name: 'ESP32 DevKit в 3D' })).toBeVisible()
  await page.getByRole('button', { name: 'Антенна на плате', exact: true }).click()
  await expect(page.getByRole('tabpanel').getByText('дорожка-змейка')).toBeVisible()
  await page.getByRole('tab', { name: 'Распиновка' }).click()
  await expect(page.getByText('Только вход: нет выхода и подтяжки')).toBeVisible()

  await page.getByRole('link', { name: 'В лаборатории' }).first().click()
  // A dev server compiles the lab on the first visit: give the navigation time.
  await expect(page).toHaveURL(/\/ru\/electronics\/lab\?board=esp32$/, { timeout: 30_000 })
  await expect(page.locator('[data-board="esp32"]')).toHaveAttribute('aria-pressed', 'true')
  await page.getByTestId('view-2d').click()
  await expect(page.locator('[data-terminal="esp.G2"]')).toHaveCount(1)
  await page.getByTestId('run').click()
  await expect(page.getByTestId('status')).toHaveText('Работает')
  // Back to the Uno: its own bench and pins.
  await page.locator('[data-board="uno"]').click()
  await expect(page.locator('[data-terminal="uno.D13"]')).toHaveCount(1)
  await expect(page.getByTestId('status')).toHaveText('Остановлено')
  expect(errors).toEqual([])
})

test('lessons: the Arduino tab and a circuit step solved by wiring', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  // A new learner meets the path picker; electronics opens from the card under it, no path needed.
  await page.goto('/ru/learn')
  await page.getByTestId('pick-electronics').click()
  await expect(page).toHaveURL(/family=arduino/)
  await expect(page.getByTestId('tab-arduino')).toHaveAttribute('aria-selected', 'true')
  await expect(page.getByRole('heading', { name: 'Электричество с нуля' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Arduino: первые программы' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Что такое робот' })).toHaveCount(0)

  await page.goto('/ru/learn/electricity/elec-02')
  await page.getByRole('button', { name: 'Всё равно открыть' }).click()
  await page.getByRole('button', { name: 'Начать урок' }).click()
  const next = page.getByRole('button', { name: 'Дальше' })
  await next.click()
  await next.click()
  await page.getByText('Цепь где-то разорвана').click()
  await page.getByRole('button', { name: 'Проверить' }).click()
  await next.click()
  const step = page.getByTestId('circuit-step')
  await expect(step).toBeVisible()
  for (const terminal of ['uno.5V', 'bb.b10', 'bb.b15', 'uno.GND.1']) {
    const el = step.locator(`[data-terminal="${terminal}"]`)
    await el.evaluate((n) => n.scrollIntoView({ block: 'center' }))
    const box = (await el.boundingBox())!
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
  }
  await expect(step.locator('[data-wire]')).toHaveCount(2)
  await page.getByTestId('circuit-run').click()
  await expect(page.getByTestId('circuit-done')).toBeVisible({ timeout: 15_000 })
  await expect(next).toBeEnabled()
  expect(errors).toEqual([])
})

test('board page: sections, bottom view, assembly, comparison, then the lab: check, undo, shortcuts', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
  page.on('dialog', (d) => d.accept())
  await page.goto('/ru/electronics/uno')
  await expect(page.getByTestId('board-3d-canvas')).toBeVisible()

  // The first Tab gives the site's skip link; the page's own («To the lessons») is the first stop inside the main content.
  await page.keyboard.press('Tab')
  await expect(page.locator('.skip-link').first()).toBeFocused()
  const firstInMain = await page.evaluate(() => document.querySelector('#main')?.querySelector<HTMLElement>('a[href], button:not([disabled]), [tabindex="0"]')?.textContent)
  expect(firstInMain).toBe('К урокам')
  await page.getByRole('link', { name: 'К урокам' }).focus()
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/#lessons$/)

  // The sticky row of sections marks the one on screen; a click jumps there.
  const nav = page.getByRole('navigation', { name: 'Разделы страницы' })
  await expect(nav.locator('[aria-current="location"]')).toHaveAttribute('data-nav', 'lessons')
  await nav.getByRole('link', { name: /Сравнение/ }).click()
  await expect(page).toHaveURL(/#compare$/)
  await expect(nav.locator('[aria-current="location"]')).toHaveAttribute('data-nav', 'compare', { timeout: 5_000 })
  // The heading is not hidden under the header and the anchor row.
  const top = await page.locator('#compare-title').evaluate((el) => el.getBoundingClientRect().top)
  expect(top).toBeGreaterThan(110)

  // The comparison: a real table from 1024 px, a card per board below; the 3.3 V warning either way.
  const wide = (page.viewportSize()?.width ?? 0) >= 1024
  const table = page.getByTestId('board-compare')
  const row = (id: string) => (wide ? table.locator(`[data-board-row="${id}"]`) : page.locator(`[data-board-card="${id}"]`))
  if (wide) await expect(table.getByRole('rowheader', { name: /ESP32 DevKit V1/ })).toBeVisible()
  else await expect(table).toBeHidden()
  await expect(row('esp32')).toContainText('3,3 В')
  await expect(page.getByTestId('logic-warning')).toContainText('3,3 В и 5 В')

  // Bottom view: the board turns over.
  await nav.getByRole('link', { name: /Плата/ }).click()
  await page.locator('[data-view="bottom"]').click()
  await expect(page.getByTestId('board-3d')).toHaveAttribute('data-view', 'bottom')
  await expect(page.locator('button[data-view="bottom"]')).toHaveAttribute('aria-pressed', 'true')

  // Assemble two parts without dragging: pick a part on the tray, then its numbered place.
  await page.getByTestId('assemble').click()
  await expect(page.getByTestId('board-3d')).toHaveAttribute('data-mode', 'assembly')
  for (let i = 0; i < 2; i++) {
    const part = page.locator('[data-tray]').first()
    const id = await part.getAttribute('data-tray')
    await part.click()
    await page.locator(`[data-spot="${id}"]`).click()
    await expect(page.getByTestId('assembly-message')).toHaveAttribute('data-kind', 'snap')
  }
  await expect(page.getByTestId('assembly-progress')).toContainText('Припаяно 2 из 15')
  // A wrong place sends the part back and does not count.
  const wrong = page.locator('[data-tray]').first()
  const wrongId = await wrong.getAttribute('data-tray')
  await wrong.click()
  await page.locator(`[data-spot]:not([data-spot="${wrongId}"])`).first().click()
  await expect(page.getByTestId('assembly-message')).toHaveAttribute('data-kind', 'miss')
  await expect(page.getByTestId('assembly-progress')).toContainText('Припаяно 2 из 15')

  // To the lab from the comparison.
  await page.locator('#compare').scrollIntoViewIfNeeded()
  await row('uno').getByRole('link', { name: 'В лабораторию' }).click()
  await expect(page).toHaveURL(/\/ru\/electronics\/lab$/, { timeout: 30_000 })

  // Check before power-up: a new LED touches nothing.
  await page.getByTestId('view-2d').click()
  await page.locator('[data-add="led"]').click()
  await expect(page.locator('[data-part^="led"]')).toHaveCount(1)
  await page.getByTestId('precheck-button').click()
  await expect(page.getByTestId('precheck').locator('[data-issue="leg_floating"]')).toBeVisible()
  // Undo removes the LED that was just added; redo brings it back.
  await page.getByTestId('undo').click()
  await expect(page.locator('[data-part^="led"]')).toHaveCount(0)
  await page.keyboard.press('Control+y')
  await expect(page.locator('[data-part^="led"]')).toHaveCount(1)
  await page.keyboard.press('Control+z')
  await expect(page.locator('[data-part^="led"]')).toHaveCount(0)

  // The shortcuts open with «?».
  await page.getByRole('heading', { name: 'Лаборатория Arduino', level: 1 }).click()
  await page.keyboard.press('Shift+Slash')
  await expect(page.getByTestId('shortcuts-dialog')).toBeVisible()
  await expect(page.getByTestId('shortcuts-dialog')).toContainText('Ctrl + Z')
  await page.keyboard.press('Escape')
  await expect(page.getByTestId('shortcuts-dialog')).toHaveCount(0)
  expect(errors).toEqual([])
})

test('a mission: its pins ring on the bench and the check finds an LED without a resistor', async ({ page }) => {
  page.on('dialog', (d) => d.accept())
  await page.goto('/ru/electronics/lab?mission=led')
  const card = page.getByTestId('mission-card')
  await card.getByRole('button', { name: 'Собрать схему за меня' }).click()
  await page.getByTestId('view-2d').click()
  await card.getByRole('tab', { name: 'Распиновка' }).click()
  await expect(page.getByTestId('mission-pins')).toContainText('D8')
  await expect(page.locator('[data-highlight="uno.D8"]')).toHaveCount(1)
  await card.getByRole('tab', { name: 'Обзор' }).click()
  await expect(page.locator('[data-highlight]')).toHaveCount(0)
  // Take the resistor out and wire D8 straight to the LED's anode: nothing limits the current.
  await page.locator('[data-part="r10"]').click()
  await page.getByTestId('bench').press('Delete')
  const bench = page.getByTestId('bench')
  for (const terminal of ['uno.D8', 'bb.c14']) await bench.locator(`[data-terminal="${terminal}"]`).dispatchEvent('pointerdown')
  await page.getByTestId('run').click()
  await expect(page.getByTestId('precheck').locator('[data-issue="led_no_resistor"]')).toBeVisible()
  await expect(page.getByTestId('precheck')).toContainText('Схема всё равно запущена')
  // Clicking the item selects that LED on the bench.
  await page.getByTestId('precheck').locator('[data-issue="led_no_resistor"]').click()
  await page.getByTestId('tab-part').click()
  await expect(page.getByTestId('inspector')).toContainText('Светодиод')
})
