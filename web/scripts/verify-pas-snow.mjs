/**
 * Lokalna weryfikacja /pas-snow (Playwright).
 * Uruchom przy działającym `npm run preview` (domyślnie :4173).
 */
import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'

const BASE = process.env.PAS_SNOW_URL || 'http://127.0.0.1:4173'
const outDir =
  process.env.PAS_SNOW_ARTIFACTS ||
  '/Users/piotrtumilowicz/Library/Application Support/Cursor/User/globalStorage/anysphere.cursor-agent-worker/worker-data/cursor-agent-worker-030e665f1c/artifacts'
mkdirSync(outDir, { recursive: true })

const results = []
function ok(name, detail = '') {
  results.push({ name, pass: true, detail })
  console.log('PASS', name, detail)
}
function fail(name, detail = '') {
  results.push({ name, pass: false, detail })
  console.error('FAIL', name, detail)
}

const browser = await chromium.launch({ headless: true })
const page = await browser.newPage()

try {
  await page.goto(BASE + '/', { waitUntil: 'networkidle' })
  const nav = await page.locator('nav.site-nav a', { hasText: 'Pas Snów' }).count()
  if (nav) ok('nav-link', 'Pas Snów w nawigacji')
  else fail('nav-link', 'brak linku Pas Snów')

  await page.goto(BASE + '/pas-snow', { waitUntil: 'networkidle' })
  await page.evaluate(() => localStorage.removeItem('pas-snow-makieta-v1'))
  await page.reload({ waitUntil: 'networkidle' })

  const hasTitle = async (part) => {
    const t = (await page.locator('.pas-snow-root h1').innerText()).toLowerCase()
    return t.includes(part.toLowerCase())
  }
  const viewSelect = page.locator('.pas-snow-root header select')
  const sceneSelect = page.locator('.pas-snow-root .panel').filter({ hasText: 'Sceny sesji' }).locator('select')

  const title = await page.locator('.pas-snow-root h1').innerText()
  if (await hasTitle('Most przy młynie')) ok('direct-entry', title)
  else fail('direct-entry', title)

  // Scena 2 w edytorze — gracz nadal widzi 1
  await sceneSelect.selectOption({ index: 1 })
  await page.waitForTimeout(100)
  const gmTitle = await page.locator('.pas-snow-root h1').innerText()
  if (await hasTitle('Opuszczony młyn')) ok('gm-edits-scene-2', gmTitle)
  else fail('gm-edits-scene-2', gmTitle)

  await viewSelect.selectOption('player')
  await page.waitForTimeout(100)
  const playerTitle = await page.locator('.pas-snow-root h1').innerText()
  if (await hasTitle('Most przy młynie')) ok('player-still-scene-1', playerTitle)
  else fail('player-still-scene-1', playerTitle)

  // Pokaż scenę 2
  await viewSelect.selectOption('gm')
  await sceneSelect.selectOption({ index: 1 })
  await page.getByRole('button', { name: 'Pokaż graczom' }).click()
  await viewSelect.selectOption('player')
  await page.waitForTimeout(100)
  const afterShow = await page.locator('.pas-snow-root h1').innerText()
  if (await hasTitle('Opuszczony młyn')) ok('player-sees-scene-2', afterShow)
  else fail('player-sees-scene-2', afterShow)

  // Potwór na mapie (GM)
  await viewSelect.selectOption('gm')
  await page.locator('form.marker-form select').selectOption('monster')
  await page.locator('form.marker-form input').nth(0).fill('Wilk')
  await page.locator('form.marker-form input').nth(1).fill('Wł')
  await page.locator('form.marker-form button[type="submit"]').click()
  await page.locator('.board button.tile[data-cell="0,0"]').click()
  const wolf = await page.locator('.board .token', { hasText: 'Wł' }).count()
  if (wolf) ok('place-monster', 'Wilk na 0,0')
  else fail('place-monster', 'brak tokenu Wł')

  // Kolejka: Sowa potem Kawka, kości k6+k20 (domyślne)
  const boxes = page.locator('.recipients input[type="checkbox"]')
  await boxes.nth(0).check()
  await boxes.nth(1).check()
  await page.getByRole('button', { name: 'Zleć rzut' }).click()

  await viewSelect.selectOption('player')
  await page.locator('label', { hasText: 'Grasz jako' }).locator('select').selectOption({ label: 'Kawka' })
  const blocked = await page.getByRole('button', { name: 'Rzuć kośćmi' }).isDisabled()
  if (blocked) ok('block-out-of-turn', 'Kawka zablokowana')
  else fail('block-out-of-turn', 'Kawka mogła rzucać')

  await page.locator('label', { hasText: 'Grasz jako' }).locator('select').selectOption({ label: 'Sowa' })
  await page.getByRole('button', { name: 'Rzuć kośćmi' }).click()
  await page.waitForTimeout(800)
  await page.locator('label', { hasText: 'Grasz jako' }).locator('select').selectOption({ label: 'Kawka' })
  await page.getByRole('button', { name: 'Rzuć kośćmi' }).click()
  await page.waitForTimeout(800)

  const journal = await page.locator('.journal').innerText()
  const boneEntries = (journal.match(/Kości/g) || []).length
  if (boneEntries >= 2 && journal.includes('k6:') && journal.includes('k20:')) {
    ok('journal-rolls', `wpisy kości ≥2, znaleziono k6/k20`)
  } else {
    fail('journal-rolls', journal.slice(0, 400))
  }

  await page.screenshot({ path: `${outDir}/pas-snow-after-rolls.png`, fullPage: true })

  await page.reload({ waitUntil: 'networkidle' })
  const afterReloadTitle = await page.locator('.pas-snow-root h1').innerText()
  const afterReloadJournal = await page.locator('.journal').innerText()
  const wolfAfter = await page.locator('.board .token', { hasText: 'Wł' }).count()
  if (
    (await hasTitle('Opuszczony młyn')) &&
    wolfAfter &&
    (afterReloadJournal.match(/Kości/g) || []).length >= 2
  ) {
    ok('persist-refresh', 'scena + wilk + kości po reload')
  } else {
    fail(
      'persist-refresh',
      JSON.stringify({ afterReloadTitle, wolfAfter, journalHead: afterReloadJournal.slice(0, 200) }),
    )
  }

  await page.screenshot({ path: `${outDir}/pas-snow-after-refresh.png`, fullPage: true })

  await page.goto(BASE + '/', { waitUntil: 'networkidle' })
  await page.goto(BASE + '/pas-snow', { waitUntil: 'networkidle' })
  const again = await page.locator('.pas-snow-root h1').innerText()
  if (await hasTitle('Opuszczony młyn')) ok('direct-again', again)
  else fail('direct-again', again)
} catch (err) {
  fail('exception', String(err))
  await page.screenshot({ path: `${outDir}/pas-snow-error.png`, fullPage: true }).catch(() => {})
} finally {
  await browser.close()
}

const failed = results.filter((r) => !r.pass)
console.log('\nSUMMARY', results.length - failed.length + '/' + results.length)
if (failed.length) process.exit(1)
