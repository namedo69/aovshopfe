import { after, test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { createServer } from 'vite'

const server = await createServer({ server: { middlewareMode: true }, appType: 'custom' })
after(() => server.close())
const { serviceCatalog, matchesService, findService } = await server.ssrLoadModule('/src/utils/service-catalog.ts')

test('home lists supported service categories, not individual products or fallback prices', async () => {
  const home = await readFile(new URL('../src/pages/shop/HomePage.vue', import.meta.url), 'utf8')
  assert.match(home, /v-for="service in serviceCatalog"/)
  assert.match(home, /Chọn hạng mục dịch vụ/)
  assert.doesNotMatch(home, /productService|featuredProducts|originalPrice|item\.price|Gói Dịch Vụ Nổi Bật/)
  assert.deepEqual(serviceCatalog.map(s => s.id), ['gts_draw', 'buff_like', 'chungsuc', 'group_chest_open'])
  assert.equal(new Set(serviceCatalog.map(s => s.to)).size, 4)
  assert.equal(findService('gts_draw').to, '/gts')
  assert.equal(findService('chungsuc').to, '/products?service=chungsuc')
  assert.equal(findService('buff_like').to, '/buff-like')
  assert.equal(findService('group_chest_open').to, '/group-chest')
})

test('Chung Suc category keeps legacy products and excludes other services', () => {
  assert.equal(matchesService({}, 'chungsuc'), true)
  assert.equal(matchesService({ productType: 'chungsuc' }, 'chungsuc'), true)
  assert.equal(matchesService({ productType: 'buff_like' }, 'chungsuc'), false)
  assert.equal(matchesService({ productType: 'group_chest_open' }, 'chungsuc'), false)
})

test('service filter is exact; missing or unknown filter preserves all-products view', () => {
  assert.equal(matchesService({ productType: 'buff_like' }, 'buff_like'), true)
  assert.equal(matchesService({ productType: 'chungsuc' }, 'buff_like'), false)
  assert.equal(matchesService({ productType: 'group_chest_open' }, 'group_chest_open'), true)
  for (const filter of [undefined, '', 'unknown', ['chungsuc']]) {
    assert.equal(matchesService({ productType: 'buff_like' }, filter), true)
    assert.equal(findService(filter), undefined)
  }
})
