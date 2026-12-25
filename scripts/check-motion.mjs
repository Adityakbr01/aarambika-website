// Run after pnpm build, with Chrome installed or CHROME_PATH set.
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { preview } from 'vite'

const server = await preview({ preview: { host: '127.0.0.1', port: 0, open: false } })
const baseURL = server.resolvedUrls.local[0]
let browser
try {
  browser = await chromium.launch(process.env.CHROME_PATH
    ? { executablePath: process.env.CHROME_PATH }
    : { channel: 'chrome' })
  for (const width of [390, 900, 1366]) {
    const page = await browser.newPage({ baseURL, viewport: { width, height: 844 } })
    const errors = []
    page.on('pageerror', error => errors.push(error.message))
    // Use the existing still fallback so this test also runs without a GPU.
    await page.route('**/aarambika-concept.glb', route => route.abort())
    await page.goto('/')
    await page.waitForSelector('[data-loading=false]')
    await page.evaluate(() => document.fonts.ready)
    const heading = page.locator('#entrances h2')
    await heading.evaluate(el => el.scrollIntoView({ block: 'center' }))
    await heading.locator('[aria-hidden]').first().waitFor({ state: 'attached', timeout: 3000 })
    await heading.locator('[aria-hidden]').first().waitFor({ state: 'detached' })
    await page.evaluate(() => window.scrollTo(0, 0))
    await page.waitForTimeout(200)
    await heading.evaluate(el => el.scrollIntoView({ block: 'center' }))
    await page.waitForTimeout(250)
    assert.equal(await heading.locator('[aria-hidden]').count(), 0, 'Heading replayed')

    for (const progress of [0, 0.35, 1, 0.5]) {
      await page.evaluate(fraction => {
        const section = document.querySelector('#celebrations')
        const row = section.querySelector('[data-occasion-row]')
        const distance = (row.scrollWidth - row.clientWidth) * fraction
        const top = section.getBoundingClientRect().top + scrollY
        window.scrollTo(0, top - document.querySelector('header').offsetHeight + distance)
      }, progress)
      await page.waitForFunction(fraction => {
        const panel = document.querySelector('[data-occasion-panel]')
        const row = panel.querySelector('[data-occasion-row]')
        return Math.abs(panel.getBoundingClientRect().top - document.querySelector('header').offsetHeight) < 2
          && Math.abs(row.scrollLeft - (row.scrollWidth - row.clientWidth) * fraction) < 2
      }, progress, { timeout: 3000 })
    }

    if (width > 1050) {
      for (const selector of ['header nav a', 'footer a[href="/about"]']) {
        const link = page.locator(selector).first()
        await link.evaluate(el => el.scrollIntoView({ block: 'center' }))
        await page.waitForTimeout(350)
        await link.hover({ timeout: 3000 })
        await page.waitForFunction(selector => {
          const back = document.querySelector(selector).querySelector('span [aria-hidden]')
          return getComputedStyle(back).transform === 'none'
        }, selector, { timeout: 3000 })
      }
    }
    await page.goto('/about')
    await page.evaluate(() => document.fonts.ready)
    const dark = () => page.evaluate(() => {
      const letters = [...document.querySelectorAll('main p span span')]
      const ink = getComputedStyle(document.querySelector('main p')).color
      return letters.filter(letter => getComputedStyle(letter).color === ink).length / letters.length
    })
    assert.equal(await dark(), 0)
    await page.evaluate(() => window.scrollTo(0, innerHeight))
    await page.waitForTimeout(250)
    assert.equal(await dark(), 1)
    await page.evaluate(() => window.scrollTo(0, 0))
    await page.waitForTimeout(250)
    assert.equal(await dark(), 0)
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.locator('main p span').first().waitFor({ state: 'detached' })
    assert.deepEqual(errors, [])
    await page.close()
    console.log('Motion checks passed at', width, 'px')
  }
} finally {
  await browser?.close()
  await server.close()
}
