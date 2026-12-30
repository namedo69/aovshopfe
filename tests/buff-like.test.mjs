import { after, test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { createServer } from 'vite'
import { compile, createSSRApp } from 'vue'
import { parse } from '@vue/compiler-sfc'
import { renderToString } from 'vue/server-renderer'

// Load the actual TypeScript services with Vite's alias/env handling.
// All HTTP requests use an in-memory adapter; no backend or real orders are used.
const server = await createServer({ server: { middlewareMode: true }, appType: 'custom' })
after(() => server.close())
const { mapBackendProduct } = await server.ssrLoadModule('/src/services/product.service.ts')
const { mapBackendOrder } = await server.ssrLoadModule('/src/services/order.service.ts')
const { apiClient } = await server.ssrLoadModule('/src/services/api.ts')
const { buffLikeService } = await server.ssrLoadModule('/src/services/buff-like.service.ts')
const calls = []
apiClient.defaults.adapter = async config => {
  calls.push(config)
  return { data: { id: 'o1', order_code: 'BL001', total_amount: 18000, items: [] }, status: 200, statusText: 'OK', headers: {}, config }
}

test('maps buff_like config without treating metadata as customer fields', () => {
  const product = mapBackendProduct({ id: 'p1', name: '100 like', slug: '100-like', priceAmount: 10000, isActive: true,
    inputSchema: { productType: 'buff_like', likesPerItem: 100, required: ['targetName'] }, minQuantity: 1, maxQuantity: 100 })
  assert.equal(product.productType, 'buff_like')
  assert.equal(product.likesPerItem, 100)
  assert.equal(product.maxQuantity, 100)
  assert.deepEqual(product.inputSchema.map(f => f.name), ['targetName'])
})

test('preserves event-code mapping and group-chest metadata', () => {
  const base = { id: 'p1', name: 'Legacy', slug: 'legacy', priceAmount: 10000, isActive: true }
  const legacy = mapBackendProduct({ ...base, inputSchema: { accountId: { label: 'Code Sự kiện' }, requestsPerItem: 8 } })
  assert.equal(legacy.requestsPerItem, 8)
  assert.deepEqual(legacy.inputSchema.map(f => f.name), ['accountId'])
  const group = mapBackendProduct({ ...base, inputSchema: { productType: 'group_chest_open', required: ['accounts'], maxAccounts: 100 } })
  assert.equal(group.productType, 'group_chest_open')
  assert.deepEqual(group.inputSchema, [])
})

test('creates package-based shop order with targetName and a stable idempotency key', async () => {
  const data = { productId: 'p1', quantity: 2, targetName: 'Nhân vật', customerNote: 'Ghi chú' }
  const order = await buffLikeService.createOrder(data, 'stable-key')
  await buffLikeService.createOrder(data, 'stable-key')
  const config = calls.at(-1)
  assert.equal(config.url, '/orders')
  assert.equal(config.headers.get('Idempotency-Key'), 'stable-key')
  assert.equal(calls.at(-2).headers.get('Idempotency-Key'), 'stable-key')
  assert.deepEqual(JSON.parse(config.data), { items: [{ productId: 'p1', quantity: 2, customerInput: { targetName: 'Nhân vật' } }], customerNote: 'Ghi chú' })
  assert.equal(order.orderCode, 'BL001')
  assert.equal(order.finalAmount, 18000)
})

test('uses customer/admin queue APIs and confirmed generation for recovery', async () => {
  await buffLikeService.getJobs()
  assert.equal(calls.at(-1).url, '/buff-like/jobs')
  await buffLikeService.getJobs(true)
  assert.equal(calls.at(-1).url, '/admin/buff-like/jobs')
  await buffLikeService.recoverOrder({ order_id: 'o1', generation: 3 }, 20)
  assert.equal(calls.at(-1).url, '/admin/buff-like/o1/recover')
  const body = JSON.parse(calls.at(-1).data)
  assert.equal(body.generation, 3)
  assert.equal(body.confirmedDone, 20)
  assert.equal(body.oldEngineStopped, true)
})

test('maps engine feedback and delete eligibility without claiming completion', () => {
  const feedback = { state: 'needs_review', done: 20, requested: 100, engine_message: 'Cần kiểm tra' }
  const order = mapBackendOrder({ id: 'o1', status: 'processing', can_delete_buff_like: true, buff_like_feedback: feedback, items: [] })
  assert.deepEqual(order.buffLikeFeedback, feedback)
  assert.equal(order.canDeleteBuffLike, true)
  assert.equal(order.status, 'processing')
})

test('resolves Buff Like through one fenced request, not generic status + refund calls', async () => {
  for (const action of ['completed', 'refunded']) {
    const body = { action, generation: 3, confirmedDone: action === 'completed' ? 100 : 40,
      oldEngineStopped: true, reason: 'Admin checked engine stopped and delivered likes' }
    const before = calls.length
    await buffLikeService.resolveOrder('o1', body)
    assert.equal(calls.length, before + 1)
    assert.equal(calls.at(-1).url, '/admin/buff-like/o1/resolve')
    assert.deepEqual(JSON.parse(calls.at(-1).data), body)
  }
})

test('preserves generation for admin resolution', () => {
  const order = mapBackendOrder({ id: 'o1', status: 'processing', items: [],
    buff_like_feedback: { state: 'running', done: 20, requested: 100, generation: 4 } })
  assert.equal(order.buffLikeFeedback.generation, 4)
})

test('missing partner reconciliation sends explicit confirmation through the atomic admin endpoint', async () => {
  const body = { action: 'refunded', generation: 0, confirmedDone: 0, oldEngineStopped: true,
    partnerNotFoundConfirmed: true, reason: 'Checked correct partner account: order absent and no delivery' }
  await buffLikeService.resolveOrder('missing-order', body)
  assert.equal(calls.at(-1).url, '/admin/buff-like/missing-order/resolve')
  assert.deepEqual(JSON.parse(calls.at(-1).data), body)
  const source = await readFile(new URL('../src/pages/admin/AdminOrdersPage.vue', import.meta.url), 'utf8')
  assert.match(source, /v-model="buffPartnerNotFound"/)
  assert.match(source, /!canReconcileMissingPartner.value \|\| buffPartnerNotFound.value/)
  assert.match(source, /buffPartnerNotFound.value = false/)
  assert.match(source, /partnerNotFoundConfirmed: true/)
})

test('customer progress hides engine diagnostics while admin retains operational warnings', async () => {
  const source = await readFile(new URL('../src/pages/orders/BuffLikePage.vue', import.meta.url), 'utf8')
  const { descriptor } = parse(source)
  const render = compile(descriptor.template.content)
  const htmlFor = async isAdmin => {
    const app = createSSRApp({ render, setup: () => ({
      auth: { isAdmin, userTierDiscount: 0, userBalance: 0 },
      products: [], loadingProducts: false, productsError: '', productId: '', busy: false,
      targetName: '', quantity: 1, minimum: 1, maximum: 100, customerNote: '', selected: null,
      message: '', messageIsError: false, loadingJobs: false, loadedJobs: true, jobsError: '',
      actionJob: null, labels: { needs_review: 'Cần kiểm tra' }, orderLabels: {},
      scouting: false, scoutResult: null, scoutError: '',
      scoutTarget() {}, cancelJob() {},
      jobs: [{ order_id: 'synthetic', order_code: 'SYNTHETIC', target_name: 'Nhân vật',
        status: 'processing', state: 'needs_review', done: 20, requested: 100,
        engine_message: 'SYNTHETIC_INTERNAL_DIAGNOSTIC', engine_status: 'missing',
        recovery_reason: 'engine_order_missing' }],
      loadJobs() {}, submit() {}, recoverJob() {}, deleteJob() {}, jobPercent: () => 20,
    }) })
    app.component('RouterLink', { template: '<a><slot /></a>' })
    return renderToString(app)
  }
  const customer = await htmlFor(false)
  assert.match(customer, /20 \/ 100 like/)
  assert.match(customer, /Cần kiểm tra/)
  assert.match(customer, /liên hệ hỗ trợ, không đặt lại đơn/)
  assert.doesNotMatch(customer, /\bPC\b|engine|backend|SYNTHETIC_INTERNAL_DIAGNOSTIC|chạy bù/i)
  assert.doesNotMatch(customer, /Ví đối tác|Chiết khấu:/i)
  const admin = await htmlFor(true)
  assert.match(admin, /SYNTHETIC_INTERNAL_DIAGNOSTIC/)
  assert.match(admin, /Engine mất lịch sử đơn/)
  assert.match(admin, /Xác nhận &amp; chạy bù/)
  assert.doesNotMatch(admin, /Ví đối tác|Chiết khấu:/i)
})

test('ordering page neither displays nor requests internal partner finances for any role', async () => {
  const source = await readFile(new URL('../src/pages/orders/BuffLikePage.vue', import.meta.url), 'utf8')
  assert.doesNotMatch(source, /partnerWallet|partnerBalance|loadPartnerWallet|Ví đối tác|discountPercent|\/buff-hot\/balance/i)
  assert.equal('partnerBalance' in buffLikeService, false)
  // Customer wallet and tier pricing must remain unchanged.
  assert.match(source, /auth\.userBalance/)
  assert.match(source, /auth\.userTierDiscount/)
})

test('maps confirmed delivered likes for running orders without substituting profile totals', () => {
  const order = mapBackendOrder({ id: 'o1', status: 'processing', items: [],
    buff_like_feedback: { state: 'running', done: 372, requested: 19000 } })
  assert.equal(order.buffLikeFeedback.done, 372)
  assert.equal(order.buffLikeFeedback.requested, 19000)
  assert.equal(order.status, 'processing')
})

test('Buff Hot pages retain automatic progress refresh and show freshness/error information', async () => {
  const page = await readFile(new URL('../src/pages/orders/BuffLikePage.vue', import.meta.url), 'utf8')
  assert.match(page, /setInterval\(loadJobs, 5000\)/)
  assert.match(page, /job\.updated_at/)
  assert.match(page, /15–30 giây/)
  const detail = await readFile(new URL('../src/pages/orders/OrderDetailPage.vue', import.meta.url), 'utf8')
  assert.match(detail, /Làm mới tiến độ/)
  assert.match(detail, /order\.value = await orderService\.getOrderByCode\(orderCode\)/)
  assert.match(detail, /setInterval\(pollLiveProgress, 8_000\)/)
  assert.match(detail, /Số liệu đang hiển thị là lần cập nhật gần nhất/)
})

test('customer order pages show service progress instead of implementation descriptions', async () => {
  for (const file of ['GroupChestPage.vue', 'OrderListPage.vue', 'OrderDetailPage.vue']) {
    const source = await readFile(new URL(`../src/pages/orders/${file}`, import.meta.url), 'utf8')
    assert.doesNotMatch(source, /\bPC\b|engine_message|engine_status|Cần kiểm tra engine|mã hóa/)
  }
})

test('scout and cancellation go through authenticated shop APIs, never external URLs', async () => {
  await buffLikeService.scout('Nhân vật')
  assert.equal(calls.at(-1).url, '/buff-hot/scout')
  assert.deepEqual(JSON.parse(calls.at(-1).data), { targetName: 'Nhân vật' })
  await buffLikeService.cancelOrder('order-1')
  assert.equal(calls.at(-1).url, '/buff-hot/order-1/cancel')
  assert.equal(calls.at(-1).method, 'post')
  for (const config of calls) assert.doesNotMatch(`${config.url} ${config.data || ''}`, /VUA_PARTNER_|api_key|aovchungsuc\.site/)
})
