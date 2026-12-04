import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

test('uses TLTTool.com branding and logo in customer/admin layouts', async () => {
  const logo = await readFile(new URL('../src/components/common/BrandLogo.vue', import.meta.url), 'utf8')
  assert.match(logo, /TLTTool\.com/)
  assert.match(logo, /\/assets\/tlttool-brand\.png/)
  for (const file of ['CustomerLayout.vue', 'AdminLayout.vue']) {
    const layout = await readFile(new URL(`../src/layouts/${file}`, import.meta.url), 'utf8')
    assert.match(layout, /<BrandLogo/)
    assert.doesNotMatch(layout, /langxang/i)
  }
  const png = await readFile(new URL('../public/assets/tlttool-brand.png', import.meta.url))
  assert.equal(png.subarray(1, 4).toString(), 'PNG')
})

test('uses branded document title/favicon and maps old deployment name to new brand', async () => {
  const html = await readFile(new URL('../index.html', import.meta.url), 'utf8')
  assert.match(html, /<title>TLTTool\.com/)
  assert.match(html, /\/assets\/tlttool-icon\.png/)
  const router = await readFile(new URL('../src/router/index.ts', import.meta.url), 'utf8')
  assert.match(router, /configuredName\.toLowerCase\(\) === 'langxang\.shop' \? 'TLTTool\.com'/)
})
