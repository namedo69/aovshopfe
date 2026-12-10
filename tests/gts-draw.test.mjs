import { after, test } from 'node:test'
import assert from 'node:assert/strict'
import { webcrypto } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { createServer } from 'vite'
import { createSSRApp, h } from 'vue'
import { renderToString } from 'vue/server-renderer'

const server = await createServer({ server: { middlewareMode: true, hmr: false }, appType: 'custom' })
after(() => server.close())
const { mapBackendProduct } = await server.ssrLoadModule('/src/services/product.service.ts')
const { parseGtsAccounts, encryptGtsAccounts, gtsDrawService } = await server.ssrLoadModule('/src/services/gts-draw.service.ts')
const { apiClient } = await server.ssrLoadModule('/src/services/api.ts')
const { createGtsHandoff } = await server.ssrLoadModule('/src/utils/gts-handoff.ts')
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
  for (const text of ['', 'user|', 'invalid', 'alpha|one\nALPHA|two', Array.from({ length: 10001 }, (_, i) => `u${i}|SYNTHETIC`).join('\n')]) assert.throws(() => parseGtsAccounts(text))
})
test('account input validation identifies original line without exposing credentials', () => {
  assert.throws(() => parseGtsAccounts('\nvalid|SYNTHETIC\nbroken'), /Dòng 3:/)
  assert.throws(() => parseGtsAccounts('alpha|SYNTHETIC\nALPHA|OTHER'), /Dòng 2:.*trùng/)
  for (const input of ['alpha|   ', 'alpha|SYNTHETIC|extra\tfield', 'alpha|' + 'x'.repeat(201), 'u'.repeat(101) + '|SYNTHETIC', 'alpha|SYNTHETIC|' + 'x'.repeat(12 * 1024 * 1024)]) assert.throws(() => parseGtsAccounts(input))
  assert.deepEqual(parseGtsAccounts(' alpha| pass |extra  '), [{ user: 'alpha', password: ' pass ' }])
})
test('one order accepts 10000 accounts and retains trailing input fields', () => {
  const text = Array.from({ length: 10000 }, (_, i) => `synthetic${i}|NOT_REAL|ghi chú ${i}  `).join('\r\n')
  const rows = parseGtsAccounts(text)
  assert.equal(rows.length, 10000)
  assert.equal(rows.at(-1).user, 'synthetic9999')
  assert.equal(rows.at(-1).password, 'NOT_REAL')
})
test('checkout rejects malformed lists and quantity mismatch before HTTP request', async () => {
  const before = calls.length
  for (const input of ['broken', 'alpha|SYNTHETIC', 'alpha|one\nALPHA|two']) {
    await assert.rejects(() => gtsDrawService.createOrder('p1', 2, false, 'invalid-list-key', input))
  }
  assert.equal(calls.length, before)
})
test('checkout keeps original input separate from ordinary order fields', async () => {
  const input = 'alpha|SYNTHETIC_A\nbeta|SYNTHETIC_B'
  const order = await gtsDrawService.createOrder('p1', 2, true, 'stable-gts-key', input)
  const config = calls.at(-1)
  assert.deepEqual(JSON.parse(config.data), { items: [{ productId: 'p1', quantity: 2, customerInput: { openChests: true } }], gtsExportInput: input })
  assert.equal(config.headers.get('Idempotency-Key'), 'stable-gts-key')
  assert.equal(order.finalAmount, 2400)
})
test('checkout refuses missing original input before making any request', async () => {
  const before = calls.length
  for (const input of [undefined, '', '  ']) await assert.rejects(() => gtsDrawService.createOrder('p1', 2, true, 'missing-input-key', input))
  assert.equal(calls.length, before)
})
test('new checkout archives original input separately; result download uses the authenticated blob endpoint', async () => {
  const input = 'alpha|SYNTHETIC_SECRET|extra\nbeta|SYNTHETIC_SECRET_B'
  await gtsDrawService.createOrder('p1', 2, true, 'stable-export-key', input)
  const payload = JSON.parse(calls.at(-1).data)
  assert.equal(payload.gtsExportInput, input)
  assert.deepEqual(payload.items[0].customerInput, { openChests: true })
  await gtsDrawService.exportResult({ order_id: 'saved-order' })
  assert.equal(calls.at(-1).url, '/gts-draw/saved-order/export')
  assert.equal(calls.at(-1).responseType, 'blob')
  await gtsDrawService.exportResult({ order_id: 'saved-order' }, true)
  assert.equal(calls.at(-1).url, '/admin/gts-draw/saved-order/export')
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
  assert.match(source, /Vẽ hết GTS có sẵn, không mua thêm giấy\. Tính phí theo tài khoản\./)
  assert.match(source, /Giữ trang mở đến khi gửi xong danh sách/)
  assert.match(source, /nhập lại tại đơn cũ; không đặt đơn mới/)
  assert.doesNotMatch(source, /\bPC\b|engine|backend|\bRAM\b|mã hóa|đối soát/i)
})

test('GTS final order labels override historical review state without exposing raw status', async () => {
  const source = await readFile(new URL('../src/pages/orders/GtsDrawPage.vue', import.meta.url), 'utf8')
  assert.match(source, /orderLabels\[job.status\] \|\| labels\[job.state\] \|\| 'Đang xử lý'/)
  assert.match(source, /refunded: 'Đã hoàn tiền', cancelled: 'Đã hủy', failed: 'Thất bại'/)
  assert.match(source, /job.state === 'needs_review' && !orderLabels\[job.status\]/)
})

test('account rewards render in one compact scrollable table with legacy unknown details', async () => {
  const { default: Component } = await server.ssrLoadModule('/src/components/GtsAccountRewards.vue')
  const render = accounts => renderToString(createSSRApp({ render: () => h(Component, { accounts }) }))
  const detailed = { index: 2, state: 'completed', papers_used: 7, rewards: {
    badges_total: 39, badges_from_draw: 35, badges_from_chests: 4, jackpot_count: 1,
    observed_rewards: [{ item_id: 31012646, quantity: 35 }], opened_chests: [{ item_id: 31012685, quantity: 1 }],
    rare_rewards: [{ item_id: 31012677, quantity: 1 }] } }
  const html = await render([detailed, { index: 1, state: 'needs_review', papers_used: 3 }])
  for (const text of ['#2', 'Hoàn tất', '39', '35+4', 'Chưa có tên vật phẩm × 35', 'Chưa có tên vật phẩm × 1', 'Cần kiểm tra']) assert.ok(html.includes(text), text)
  assert.doesNotMatch(html, /31012646|31012685|31012677/)
  assert.doesNotMatch(html, /\bPC\b|engine|backend|mã hóa|đối soát/i)
  assert.equal((html.match(/<table\b/g) || []).length, 1)
  assert.equal((html.match(/<tbody[\s\S]*?<\/tbody>/g) || []).length, 1)
  const body = html.match(/<tbody[\s\S]*?<\/tbody>/)[0]
  assert.equal((body.match(/<tr\b/g) || []).length, 2)
  assert.match(html, /max-h-\[28rem\] overflow-auto/)
  assert.match(html, /sticky top-0/)
  assert.match(html, /scope="row"/)
  assert.match(html, /colspan="5"/)
  assert.match(html, /<details\b/)
  assert.doesNotMatch(html, /<details[^>]*\bopen(?:[\s=>])/)
  const legacy = await render([{ index: 1, state: 'completed', papers_used: 3 }])
  assert.match(legacy, /Chưa có chi tiết/)
  assert.doesNotMatch(legacy, /\bPC\b|engine|backend/i)
  assert.doesNotMatch(legacy, /<strong>0<\/strong>/)
  const page = await readFile(new URL('../src/pages/orders/GtsDrawPage.vue', import.meta.url), 'utf8')
  assert.match(page, /GtsAccountRewards v-if="job.rewards.accounts\?\.length" :accounts="job.rewards.accounts"/)
  assert.doesNotMatch(page, /GtsAccountRewards v-for/)
  const many = await render(Array.from({ length: 100 }, (_, i) => ({ ...detailed, index: i + 1 })))
  assert.equal((many.match(/<table\b/g) || []).length, 1)
  assert.equal((many.match(/scope="row"/g) || []).length, 100)
})

test('web displays PC monthly names verbatim as escaped text, never translates IDs', async () => {
  const { default: Component } = await server.ssrLoadModule('/src/components/GtsAccountRewards.vue')
  const { gtsRewardName } = await server.ssrLoadModule('/src/utils/gts-rewards.ts')
  const render = item_name => renderToString(createSSRApp({ render: () => h(Component, { accounts: [{
    index: 1, state: 'completed', papers_used: 1,
    rewards: { observed_rewards: [{ item_id: 31012677, quantity: 2, item_name }] },
  }] }) }))
  assert.match(await render('Tên phần thưởng tháng 12'), /Tên phần thưởng tháng 12 × 2/)
  assert.match(await render('Tên phần thưởng tháng 1'), /Tên phần thưởng tháng 1 × 2/)
  assert.doesNotMatch(await render('Tên phần thưởng tháng 12'), /31012677|\bID\b/)
  const html = await render('<img src=x onerror=alert(1)>')
  assert.ok(html.includes('&lt;img'))
  assert.doesNotMatch(html, /<img/)
  assert.equal(gtsRewardName({ item_id: 31012677, quantity: 1 }), 'Chưa có tên vật phẩm')
  const helper = await readFile(new URL('../src/utils/gts-rewards.ts', import.meta.url), 'utf8')
  assert.doesNotMatch(helper, /310126|Murad|ITEM_LABELS/)
  const page = await readFile(new URL('../src/pages/orders/GtsDrawPage.vue', import.meta.url), 'utf8')
  assert.match(page, /gtsRewardName\(reward\)/)
  assert.doesNotMatch(page, /\{\{\s*reward\.item_id\s*\}\}/)
  assert.doesNotMatch(page, /v-html/)
})

const exportJob = (accounts, requested = 2) => ({ order_code: 'ORD-SYNTHETIC', requested, rewards: { accounts } })
const exportAccount = (index, badges_total, jackpot_count, state = 'completed') => ({
  index, state, papers_used: 5, rewards: { badges_total, jackpot_count,
    rare_rewards: jackpot_count > 0 ? [{ item_id: 123, item_name: 'Phần thưởng mô phỏng', quantity: jackpot_count }] : [] },
})

test('TXT export preserves exact input lines and pairs results by original account index', async () => {
  const { buildGtsResultTxt } = await server.ssrLoadModule('/src/utils/gts-result-export.ts')
  const job = exportJob([exportAccount(2, 0, 0), exportAccount(1, 39, 2)])
  const input = ' alpha|SYNTHETIC_A|ghi chú  \r\n\r\nbeta|SYNTHETIC_B'
  assert.equal(buildGtsResultTxt(job, input), ' alpha|SYNTHETIC_A|ghi chú   || Huy hiệu: 39 || Nổ hũ: Phần thưởng mô phỏng × 2\r\nbeta|SYNTHETIC_B || Huy hiệu: 0 || Nổ hũ: Không có')
  assert.equal(job.rewards.accounts[0].index, 2)
})

test('TXT export rejects wrong lists, missing details, unfinished results and invalid account indexes', async () => {
  const { buildGtsResultTxt } = await server.ssrLoadModule('/src/utils/gts-result-export.ts')
  const input = 'alpha|SYNTHETIC_A\nbeta|SYNTHETIC_B'
  const good = exportAccount(1, 39, 2)
  for (const accounts of [[], [good], [good, good], [good, exportAccount(3, 0, 0)],
    [good, { index: 2, state: 'completed', papers_used: 5 }],
    [good, exportAccount(2, undefined, 0)], [good, exportAccount(2, 0, undefined)],
    [good, exportAccount(2, -1, 0)], [good, exportAccount(2, 0, NaN)],
    [good, exportAccount(2, 0, 0, 'running')]]) {
    assert.throws(() => buildGtsResultTxt(exportJob(accounts), input))
  }
  const job = exportJob([good, exportAccount(2, 0, 0)])
  for (const invalid of ['alpha|SYNTHETIC', 'alpha|one\nALPHA|two', 'alpha|\nbeta|SYNTHETIC']) {
    assert.throws(() => buildGtsResultTxt(job, invalid))
  }
  assert.match(buildGtsResultTxt(exportJob([exportAccount(1, 3, 0, 'needs_review')], 1), 'alpha|SYNTHETIC'), /Huy hiệu: 3 \|\| Nổ hũ: Không có \|\| Trạng thái: Lỗi \/ Cần kiểm tra$/)
})

test('interrupted chunk results remain explicitly unknown in TXT and account table', async () => {
  const { buildGtsResultTxt } = await server.ssrLoadModule('/src/utils/gts-result-export.ts')
  const account = { ...exportAccount(1, 3, 0, 'needs_review'), outcome_unknown: true }
  const txt = buildGtsResultTxt(exportJob([account], 1), 'alpha|SYNTHETIC|original')
  assert.match(txt, /alpha\|SYNTHETIC\|original.*Huy hiệu: Chưa xác định.*Trạng thái: Lỗi/)
  const { default: Component } = await server.ssrLoadModule('/src/components/GtsAccountRewards.vue')
  const html = await renderToString(createSSRApp({ render: () => h(Component, { accounts: [account] }) }))
  assert.match(html, /Chưa xác định kết quả cuối/)
  assert.doesNotMatch(html, /<strong>3<\/strong>/)
})

test('TXT export creates a UTF-8 text download locally without sending or storing the pasted list', async () => {
  const { downloadGtsResult, gtsResultFilename } = await server.ssrLoadModule('/src/utils/gts-result-export.ts')
  assert.equal(gtsResultFilename('../ORD/test'), 'ket-qua-___ORD_test.txt')
  const originalDocument = globalThis.document, create = URL.createObjectURL, revoke = URL.revokeObjectURL
  const originalTimeout = globalThis.setTimeout
  let blob, release, clicked = false, removed = false, attached = false, revoked = false
  const link = { click() { clicked = true }, remove() { removed = true } }
  try {
    URL.createObjectURL = value => { blob = value; return 'blob:synthetic' }
    URL.revokeObjectURL = value => { assert.equal(value, 'blob:synthetic'); revoked = true }
    globalThis.setTimeout = callback => { release = callback }
    globalThis.document = { createElement: tag => { assert.equal(tag, 'a'); return link }, body: { appendChild: node => { assert.equal(node, link); attached = true } } }
    downloadGtsResult(exportJob([exportAccount(1, 39, 2)], 1), 'alpha|SYNTHETIC')
    assert.equal(blob.type, 'text/plain;charset=utf-8')
    const bytes = new Uint8Array(await blob.arrayBuffer())
    assert.deepEqual([...bytes.slice(0, 3)], [0xef, 0xbb, 0xbf])
    assert.equal(new TextDecoder().decode(bytes), 'alpha|SYNTHETIC || Huy hiệu: 39 || Nổ hũ: Phần thưởng mô phỏng × 2')
    assert.equal(link.download, 'ket-qua-ORD-SYNTHETIC.txt')
    assert.equal(link.href, 'blob:synthetic')
    assert.ok(clicked && removed && attached)
    assert.equal(revoked, false)
    release()
    assert.equal(revoked, true)
  } finally {
    if (originalDocument === undefined) delete globalThis.document
    else globalThis.document = originalDocument
    URL.createObjectURL = create; URL.revokeObjectURL = revoke; globalThis.setTimeout = originalTimeout
  }
  for (const path of ['../src/utils/gts-result-export.ts']) {
    const source = await readFile(new URL(path, import.meta.url), 'utf8')
    assert.doesNotMatch(source, /localStorage|sessionStorage|console\.|fetch\(|apiClient|\.post\(/)
  }
  const page = await readFile(new URL('../src/pages/orders/GtsDrawPage.vue', import.meta.url), 'utf8')
  assert.match(page, /GtsResultDownload :job="job"/)
  assert.ok(page.indexOf('<GtsResultDownload') < page.indexOf('<GtsAccountRewards'))
  assert.match(page, /gtsDrawService.exportResult\(job, auth.isAdmin\)/)
  assert.doesNotMatch(page, /GtsResultExport|Dán lại/)
})
test('jackpot export uses PC names and never fabricates legacy or unknown reward names', async () => {
  const { gtsJackpotText } = await server.ssrLoadModule('/src/utils/gts-rewards.ts')
  assert.equal(gtsJackpotText({ jackpot_count: 3, rare_rewards: [{ item_id: 11, item_name: 'Tên A', quantity: 1 }, { item_id: 22, item_name: 'Tên B', quantity: 2 }] }), 'Tên A × 1 · Tên B × 2')
  assert.equal(gtsJackpotText({ jackpot_count: 1, rare_rewards: [{ item_id: 123456, quantity: 1 }] }), 'Chưa có tên vật phẩm × 1')
  assert.equal(gtsJackpotText({ jackpot_count: 1 }), 'Chưa có chi tiết phần thưởng')
  assert.equal(gtsJackpotText({ jackpot_count: 0, rare_rewards: [] }), 'Không có')
})

test('download control stays visible and explains missing archives or incomplete results', async () => {
  const { default: Component } = await server.ssrLoadModule('/src/components/GtsResultDownload.vue')
  const job = { ...exportJob([exportAccount(1, 39, 2), exportAccount(2, 0, 0)]), export_available: true, engine_stopped: true }
  const render = (overrides = {}, extra = {}) => renderToString(createSSRApp({ render: () => h(Component, { job: { ...job, ...overrides }, busy: false, loading: false, ...extra }) }))
  const ready = await render()
  assert.match(ready, /Xuất kết quả \(\.txt\)/)
  assert.doesNotMatch(ready, /<button[^>]* disabled(?:[\s=>])/)
  const missing = await render({ export_available: false })
  assert.match(missing, /<button[^>]* disabled/)
  assert.match(missing, /không có input gốc đã lưu/)
  for (const overrides of [{ engine_stopped: false }, { rewards: { accounts: [] } },
    { rewards: { accounts: [exportAccount(1, 39, 2), exportAccount(1, 0, 0)] } },
    { rewards: { accounts: [exportAccount(1, 39, 2), exportAccount(2, undefined, 0)] } }]) {
    const html = await render(overrides)
    assert.match(html, /<button[^>]* disabled/)
    assert.match(html, /Có thể tải TXT khi đủ kết quả/)
  }
  assert.match(await render({}, { busy: true, loading: true }), /Đang tải/)
})

const draftText = 'alpha|SYNTHETIC_SECRET_A\nbeta|SYNTHETIC_SECRET_B'
const syntheticJob = (overrides = {}) => ({ order_id: 'paid-order', generation: 0, requested: 2,
  state: 'claimed', status: 'processing', secret_submitted: false,
  public_key: { kty: 'RSA', n: 'synthetic-modulus', e: 'AQAB' }, ...overrides })
const syntheticEnvelope = { algorithm: 'RSA-OAEP-256+A256GCM', wrappedKey: 'wrapped', iv: 'iv', ciphertext: 'encrypted' }

test('pre-payment list derives quantity, validates before payment and stays out of checkout body', async () => {
  const source = await readFile(new URL('../src/pages/orders/GtsDrawPage.vue', import.meta.url), 'utf8')
  assert.match(source, /textarea v-model="checkoutText"/)
  assert.doesNotMatch(source, /v-model.number="quantity"/)
  assert.match(source, /parseGtsAccounts\(checkoutText.value\).length/)
  assert.match(source, /quantity.value < minimum.value \|\| quantity.value > maximum.value/)
  assert.match(source, /pending.text !== checkoutText.value/)
  assert.match(source, /createOrder\(productId.value, count, openChests.value, draft.key, draft.text\)/)
  assert.match(source, /handoff.stage\(order.id, draft.text, count\)/)
  assert.match(source, /handoff.sync\(own\)/)
  assert.match(source, /uncertainCheckout.value = !!pending/)
  assert.match(source, /onBeforeRouteLeave/)
  assert.match(source, /handoff.dispose\(\); pending = null; checkoutText.value = ''/)
  const helper = await readFile(new URL('../src/utils/gts-handoff.ts', import.meta.url), 'utf8')
  assert.doesNotMatch(helper, /localStorage|sessionStorage|console\./)
})

test('RAM handoff waits for the exact paid order and PC key, then encrypts and automatically sends once', async () => {
  const encrypted = [], sent = []
  const handoff = createGtsHandoff(async (job, text) => { encrypted.push([job.order_id, text]); return syntheticEnvelope },
    async (job, envelope) => { sent.push([job.order_id, envelope]) })
  handoff.stage('paid-order', draftText, 2)
  await handoff.sync([syntheticJob({ order_id: 'other-order' }), syntheticJob({ state: 'queued', status: 'queued', public_key: null })])
  assert.equal(encrypted.length, 0)
  assert.equal(sent.length, 0)
  assert.equal(handoff.size, 1)
  const result = await handoff.sync([syntheticJob()])
  assert.equal(result[0].state, 'sent')
  assert.equal(result[0].message, 'Đã gửi danh sách tài khoản.')
  assert.deepEqual(encrypted, [['paid-order', draftText]])
  assert.deepEqual(sent, [['paid-order', syntheticEnvelope]])
  assert.equal(handoff.size, 0)
  await handoff.sync([syntheticJob()])
  assert.equal(sent.length, 1)
})

test('lost handoff response replays the exact same ciphertext without re-encryption', async () => {
  let encryptions = 0
  const sent = []
  const handoff = createGtsHandoff(async () => { encryptions++; return syntheticEnvelope }, async (_job, envelope) => {
    sent.push(envelope)
    if (sent.length === 1) throw new Error('lost response')
  })
  handoff.stage('paid-order', draftText, 2)
  const failure = (await handoff.sync([syntheticJob()]))[0]
  assert.equal(failure.state, 'error')
  assert.match(failure.message, /Giữ trang mở.*không đặt đơn mới/)
  assert.doesNotMatch(failure.message, /\bPC\b|engine|backend|bản mã|thế hệ/i)
  assert.equal(handoff.size, 1)
  assert.equal((await handoff.sync([syntheticJob()]))[0].state, 'sent')
  assert.equal(encryptions, 1)
  assert.equal(sent[0], sent[1])
})

test('server acknowledgement erases RAM draft after ambiguous send, without sending again', async () => {
  let sends = 0
  const handoff = createGtsHandoff(async () => syntheticEnvelope, async () => { sends++; throw new Error('lost response') })
  handoff.stage('paid-order', draftText, 2)
  await handoff.sync([syntheticJob()])
  await handoff.sync([syntheticJob({ secret_submitted: true, public_key: null })])
  assert.equal(sends, 1)
  assert.equal(handoff.size, 0)
})

test('changed PC key, generation or account count cannot receive a staged list', async () => {
  for (const changed of [{ generation: 1 }, { public_key: { kty: 'RSA', n: 'different', e: 'AQAB' } }, { requested: 3 }]) {
    let sends = 0
    const handoff = createGtsHandoff(async () => syntheticEnvelope, async () => { sends++; throw new Error('offline') })
    handoff.stage('paid-order', draftText, 2)
    await handoff.sync([syntheticJob()])
    assert.equal((await handoff.sync([syntheticJob(changed)]))[0].state, 'error')
    assert.equal(sends, 1)
    handoff.dispose()
  }
})

test('handoff rejects invalid prepayment lists and clears review/closed/disposed drafts', async () => {
  let sends = 0
  const handoff = createGtsHandoff(async () => syntheticEnvelope, async () => { sends++ })
  for (const [text, count] of [['user|', 1], [draftText, 1], ['alpha|x\nALPHA|y', 2]]) {
    assert.throws(() => handoff.stage('paid-order', text, count))
  }
  for (const changed of [{ state: 'needs_review' }, { status: 'cancelled' }]) {
    handoff.stage('paid-order', draftText, 2)
    await handoff.sync([syntheticJob(changed)])
    assert.equal(handoff.size, 0)
  }
  handoff.stage('paid-order', draftText, 2)
  handoff.dispose()
  await handoff.sync([syntheticJob()])
  assert.equal(handoff.size, 0)
  assert.equal(sends, 0)
})

test('overlapping refreshes cannot send twice; disposing during encryption prevents sending', async () => {
  let release, sends = 0
  const handoff = createGtsHandoff(() => new Promise(resolve => { release = resolve }), async () => { sends++ })
  handoff.stage('paid-order', draftText, 2)
  const first = handoff.sync([syntheticJob()])
  await handoff.sync([syntheticJob()])
  handoff.dispose()
  release(syntheticEnvelope)
  await first
  assert.equal(sends, 0)
  assert.equal(handoff.size, 0)
})

test('admin GTS resolution uses generation/report fencing and one atomic refund endpoint', async () => {
  const input = { action: 'refunded', generation: 3, rewardSeq: 12, oldEngineStopped: true, reason: 'Synthetic stopped PC' }
  await gtsDrawService.resolveOrder('order-1', input)
  assert.equal(calls.at(-1).url, '/admin/gts-draw/order-1/resolve')
  assert.deepEqual(JSON.parse(calls.at(-1).data), input)
  await gtsDrawService.deleteOrder('order-1')
  assert.equal(calls.at(-1).method, 'delete')
  assert.equal(calls.at(-1).url, '/admin/gts-draw/order-1')
  const { mapBackendOrder } = await server.ssrLoadModule('/src/services/order.service.ts')
  const feedback = { requested: 100, done: 0, generation: 0, reward_seq: 1, engine_stopped: true }
  const mapped = mapBackendOrder({ id: 'o1', gts_draw_feedback: feedback, can_delete_gts: true })
  assert.deepEqual(mapped.gtsDrawFeedback, feedback)
  assert.equal(mapped.canDeleteGts, true)
  const source = await readFile(new URL('../src/pages/admin/AdminOrdersPage.vue', import.meta.url), 'utf8')
  assert.match(source, /gtsDrawService.resolveOrder/)
  assert.match(source, /rewardSeq: selectedOrder.value.gtsDrawFeedback.reward_seq/)
  assert.match(source, /gtsEngineStopped.value/)
  assert.match(source, /order.canDeleteGts/)
  assert.match(source, /Đơn GTS cần đối soát riêng từng đơn/)
})
