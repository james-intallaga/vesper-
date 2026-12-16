import { chromium } from 'playwright'
import { preview } from 'vite'
import assert from 'node:assert/strict'

const routes = [
  ['', 'Camp'],
  ['0&site=solstice&hour=18.3', 'Walk'],
  ['0&ride&hour=11', 'Walk'],
  ['1&arch&hour=13', 'Yacht'],
  ['1&dive', 'Dive'],
  ['0&orchard=walk&hour=14', 'Walk'],
  ['3', 'Fly'],
  ['1&site=veil&hour=13', 'Walk'],
  ['1&site=aurelia&hour=13', 'Walk'],
  ['0&city=0&alt=260', 'Fly'],
  ['1&harbour', 'Yacht'],
  ['0&site=wood&hour=13', 'Walk'],
]
const browser = await chromium.launch({channel: process.env.BROWSER_CHANNEL || undefined})
let server
try {
  server = await preview({preview: {host: '127.0.0.1', port: 0}})
  const page = await browser.newPage()
  const errors = []
  const loaded = new Set()
  page.on('pageerror', e => errors.push(e.message))
  page.on('response', r => {
    if (r.ok()) loaded.add(new URL(r.url()).pathname)
    if (r.status() >= 400) errors.push(r.url())
  })
  page.on('console', m => {
    if (m.type() === 'error' || m.text().includes('Cast unavailable')) errors.push(m.text().slice(0, 300))
  })
  for (const [query, mode] of routes) {
    await page.goto(server.resolvedUrls.local[0] + (query ? '?explore=' + query : ''))
    if (query) await page.waitForFunction(expected => window.vesper?.engine?.mode === expected, mode)
    else await page.locator('#begin').waitFor()
    await page.waitForLoadState('networkidle')
    if (/ride|arch|dive/.test(query)) {
      await page.keyboard.down('w')
      await page.waitForTimeout(1000)
      await page.keyboard.up('w')
    }
    assert.deepEqual(errors, [])
    console.log(mode, query)
  }
  for (const path of ['/models/Picker.glb', '/models/cast/crew.glb', '/models/cast/Face.jpg', '/models/cast/Hair_t.jpg']) {
    assert.ok(loaded.has(path), 'Missing character asset ' + path)
  }
} finally {
  await browser.close()
  server?.httpServer.close()
}
