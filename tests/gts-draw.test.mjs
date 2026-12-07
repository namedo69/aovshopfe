import { after, test } from 'node:test'
import assert from 'node:assert/strict'
import { webcrypto } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { createServer } from 'vite'

const server = await createServer({ server: { middlewareMode: true, hmr: false }, appType: 'custom' })
after(() => server.close())
const { mapBackendProduct } = await server.ssrLoadModule('/src/services/product.service.ts')
const { parseGtsAccounts, encryptGtsAccounts, gtsDrawService } = await server.ssrLoadModule('/src/services/gts-draw.service.ts')
const { apiClient } = await server.ssrLoadModule('/src/services/api.ts')
const calls = []
apiClient.defaults.adapter = async config => {
  calls.push(config)
  return { data: config.method === 'get' ? [] : { id: 'o1', order_code: 'GTS001', total_amount: 2400, items: [] },
    status: 200, statusText: 'OK', headers: {}, config }
}
test('GTS product has account billing metadata, no event code or paper quota field', () => {
  const product = mapBackendProduct({ id: 'p1', name: 'Vẽ hết GTS', slug: 'gts', priceAmount: 1200, isActive: true,
    inputSchema: { productType: 'gts_draw', billingUnit: 'account', drawMode: 'all_initial_papers' }, minQuantity: 1, maxQuantity: 100 })
  assert.equal(product.productType, 'gts_draw')
  assert.equal(product.price, 1200)
  assert.deepEqual(product.inputSchema, [])
})
test('account parser rejects duplicates, invalid rows and out-of-range counts', () => {
  assert.deepEqual(parseGtsAccounts('alpha|SYNTHETIC|ignored\nbeta|SYNTHETIC'), [{ user: 'alpha', password: 'SYNTHETIC' }, { user: 'beta', password: 'SYNTHETIC' }])
  for (const text of ['', 'user|', 'invalid', 'alpha|one\nALPHA|two', Array.from({ length: 101 }, (_, i) => `u${i}|SYNTHETIC`).join('\n')]) assert.throws(() => parseGtsAccounts(text))
})
test('checkout sends only account count/chest policy, never game credentials', async () => {
  const order = await gtsDrawService.createOrder('p1', 2, true, 'stable-gts-key')
  const config = calls.at(-1)
  assert.deepEqual(JSON.parse(config.data), { items: [{ productId: 'p1', quantity: 2, customerInput: { openChests: true } }] })
  assert.equal(config.headers.get('Idempotency-Key'), 'stable-gts-key')
  assert.equal(order.finalAmount, 2400)
})
test('browser crypto binds account list to order and generation; backend receives ciphertext only', async () => {
  const pair = await webcrypto.subtle.generateKey({ name: 'RSA-OAEP', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['encrypt', 'decrypt'])
  const job = { order_id: 'synthetic-order', generation: 3, requested: 2, public_key: await webcrypto.subtle.exportKey('jwk', pair.publicKey) }
  const envelope = await encryptGtsAccounts(job, 'alpha|SYNTHETIC_SECRET_A\nbeta|SYNTHETIC_SECRET_B')
  const context = new TextEncoder().encode('TLTTool.com:gts:synthetic-order:3')
  const keyBytes = await webcrypto.subtle.decrypt({ name: 'RSA-OAEP', label: context }, pair.privateKey, Buffer.from(envelope.wrappedKey, 'base64'))
  const key = await webcrypto.subtle.importKey('raw', keyBytes, 'AES-GCM', false, ['decrypt'])
  const clear = await webcrypto.subtle.decrypt({ name: 'AES-GCM', iv: Buffer.from(envelope.iv, 'base64'), additionalData: context }, key, Buffer.from(envelope.ciphertext, 'base64'))
  const payload = JSON.parse(new TextDecoder().decode(clear))
  assert.equal(payload.accounts.length, 2)
  assert.equal(payload.accounts[0].password, 'SYNTHETIC_SECRET_A')
  assert.equal(payload.generation, 3)
  await gtsDrawService.sendSecret(job, envelope)
  assert.equal(calls.at(-1).url, '/gts-draw/synthetic-order/secret')
  assert.doesNotMatch(calls.at(-1).data, /SYNTHETIC_SECRET|alpha|beta/)
  await assert.rejects(() => encryptGtsAccounts(job, 'only|SYNTHETIC'))
  await assert.rejects(() => webcrypto.subtle.decrypt({ name: 'RSA-OAEP', label: new TextEncoder().encode('different') }, pair.privateKey, Buffer.from(envelope.wrappedKey, 'base64')))
})
test('GTS page polls silently, labels accounts and never persists plaintext to browser storage', async () => {
  const source = await readFile(new URL('../src/pages/orders/GtsDrawPage.vue', import.meta.url), 'utf8')
  assert.match(source, /reconcileTableRows\(jobs.value, mapped\)/)
  assert.match(source, /job.done.*job.requested/)
  assert.match(source, /accountText.value = ''/)
  assert.doesNotMatch(source, /localStorage|sessionStorage|console\.log/)
  assert.match(source, /Vẽ GS chưa được hỗ trợ/)
})
