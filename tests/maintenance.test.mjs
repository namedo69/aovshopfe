import { after, beforeEach, test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { createServer } from 'vite'
import { compile, createSSRApp } from 'vue'
import { parse } from '@vue/compiler-sfc'
import { renderToString } from 'vue/server-renderer'

const server = await createServer({ server: { middlewareMode: true }, appType: 'custom' })
after(() => server.close())
const { apiClient } = await server.ssrLoadModule('/src/services/api.ts')
const { maintenanceService } = await server.ssrLoadModule('/src/services/maintenance.service.ts')
const { useMaintenanceStore } = await server.ssrLoadModule('/src/stores/maintenance.ts')
const { createPinia } = await server.ssrLoadModule('pinia')
let pinia
const calls = []
beforeEach(() => {
  calls.length = 0
  pinia = createPinia()
  apiClient.defaults.adapter = async config => {
    calls.push(config)
    return { data: { enabled: true, message: 'Thông báo bảo trì', updated_at: null }, status: 200, statusText: 'OK', headers: {}, config }
  }
})

test('reads public status and updates only through admin API', async () => {
  await maintenanceService.getStatus()
  assert.equal(calls.at(-1).url, '/site/maintenance')
  await maintenanceService.update({ enabled: false, message: 'Mở lại' })
  assert.equal(calls.at(-1).url, '/admin/maintenance')
  assert.equal(calls.at(-1).method, 'put')
  assert.deepEqual(JSON.parse(calls.at(-1).data), { enabled: false, message: 'Mở lại' })
})
test('coalesces simultaneous refresh and preserves closure on network failure', async () => {
  const store = useMaintenanceStore(pinia)
  await Promise.all([store.refresh(), store.refresh()])
  assert.equal(calls.length, 1)
  assert.equal(store.enabled, true)
  apiClient.defaults.adapter = async () => { throw new Error('offline') }
  await store.refresh()
  assert.equal(store.enabled, true)
  assert.match(store.error, /Không thể kiểm tra/)
})
test('polling reopens the customer screen when maintenance ends', async () => {
  const store = useMaintenanceStore(pinia)
  store.receiveMaintenance('Closed')
  apiClient.defaults.adapter = async config => ({ data: { enabled: false, message: 'Open', updated_at: null }, status: 200, statusText: 'OK', headers: {}, config })
  await store.refresh()
  assert.equal(store.enabled, false)
  assert.equal(store.error, '')
})

const appSource = await readFile(new URL('../src/App.vue', import.meta.url), 'utf8')
const { descriptor } = parse(appSource)
const render = compile(descriptor.template.content)
async function screen({ admin = false, enabled = true, path = '/' } = {}) {
  return renderToString(createSSRApp({ render, setup: () => ({
    route: { path, meta: {} }, auth: { isAdmin: admin },
    maintenance: { enabled, ready: true, error: '', message: 'Closed', refresh() {} },
  }) }).component('router-view', { template: '<p>CustomerOrAdminPage</p>' })
    .component('MaintenanceScreen', { template: '<p>MaintenancePage</p>' })
    .component('LoginPage', { template: '<p>AdminLoginPage</p>' }))
}
test('root unmounts customer pages, including direct deep links, while closed', async () => {
  for (const path of ['/', '/orders/example', '/checkout', '/gts', '/admin']) {
    const html = await screen({ path })
    assert.match(html, /MaintenancePage/)
    assert.doesNotMatch(html, /CustomerOrAdminPage/)
  }
})
test('admin can use all pages during maintenance and guest can reach login', async () => {
  assert.match(await screen({ admin: true, path: '/admin' }), /CustomerOrAdminPage/)
  assert.match(await screen({ path: '/login' }), /AdminLoginPage/)
  assert.match(await screen({ enabled: false }), /CustomerOrAdminPage/)
})
test('maintenance notice is rendered as escaped text, never raw HTML', async () => {
  const source = await readFile(new URL('../src/components/MaintenanceScreen.vue', import.meta.url), 'utf8')
  const { descriptor } = parse(source)
  const html = await renderToString(createSSRApp({ render: compile(descriptor.template.content), setup: () => ({
    message: '<script>bad()</script>', unavailable: false, adminLogin() {},
  }) }).component('Wrench', { template: '<span />' }))
  assert.match(html, /&lt;script&gt;/)
  assert.doesNotMatch(html, /<script>/)
})
