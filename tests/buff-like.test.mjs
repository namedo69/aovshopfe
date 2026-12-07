import { after, test } from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'vite'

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
