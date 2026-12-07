import { after, test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { createServer } from 'vite'

const server = await createServer({ server: { middlewareMode: true, hmr: false }, appType: 'custom' })
after(() => server.close())
const { createTableRefresh, reconcileTableRows } = await server.ssrLoadModule('/src/utils/table-refresh.ts')
const deferred = () => {
  let resolve, reject
  const promise = new Promise((yes, no) => { resolve = yes; reject = no })
  return { promise, resolve, reject }
}

test('silent polling updates data without enabling the full-table loading state', async () => {
  const busy = [], applied = []
  const refresh = createTableRefresh({ fetch: async () => ['updated'], apply: data => applied.push(data),
    onBusy: (...args) => busy.push(args), onError: () => assert.fail('unexpected error') })
  await refresh.run(true)
  assert.deepEqual(busy, [[true, false], [false, false]])
  assert.deepEqual(applied, [['updated']])
  busy.length = 0
  await refresh.run()
  assert.deepEqual(busy, [[true, true], [false, false]])
})

test('temporary polling errors preserve the table without flashing an error banner', async () => {
  const errors = [], applied = []
  const refresh = createTableRefresh({ fetch: async () => { throw new Error('offline') },
    apply: data => applied.push(data), onBusy: () => {}, onError: error => errors.push(error) })
  await refresh.run(true)
  assert.equal(applied.length, 0)
  assert.equal(errors.length, 0)
  await refresh.run()
  assert.equal(errors.length, 1)
})

test('a late poll cannot overwrite a newer filter/page request or hide its spinner', async () => {
  const old = deferred(), latest = deferred(), applied = [], busy = []
  let calls = 0
  const refresh = createTableRefresh({ fetch: () => (++calls === 1 ? old.promise : latest.promise),
    apply: data => applied.push(data), onBusy: (...args) => busy.push(args), onError: () => {} })
  const first = refresh.run(true)
  const second = refresh.run()
  old.resolve('old page')
  await first
  assert.deepEqual(applied, [])
  assert.deepEqual(busy, [[true, false], [true, true]])
  latest.resolve('new page')
  await second
  assert.deepEqual(applied, ['new page'])
  assert.deepEqual(busy.at(-1), [false, false])
})

test('unmount invalidates in-flight updates', async () => {
  const pending = deferred()
  const applied = []
  const refresh = createTableRefresh({ fetch: () => pending.promise, apply: data => applied.push(data),
    onBusy: () => {}, onError: () => {} })
  const running = refresh.run(true)
  refresh.cancel()
  pending.resolve('late')
  await running
  assert.deepEqual(applied, [])
})

test('keeps row and array identity while updating changed cells', () => {
  const rows = [{ id: 'a', done: 10 }, { id: 'b', done: 20 }]
  const result = reconcileTableRows(rows, [{ id: 'a', done: 15 }, { id: 'b', done: 20 }])
  assert.equal(result, rows)
  assert.equal(result[0], rows[0])
  assert.equal(result[0].done, 15)
  const reordered = reconcileTableRows(rows, [{ id: 'b', done: 20 }, { id: 'c', done: 0 }])
  assert.equal(reordered[0], rows[1])
  assert.deepEqual(reordered.map(row => row.id), ['b', 'c'])
})

test('admin polling and post-action refreshes use silent loading; rows stay keyed by id', async () => {
  const source = await readFile(new URL('../src/pages/admin/AdminOrdersPage.vue', import.meta.url), 'utf8')
  assert.match(source, /ordersRefresh\.run\(options\.silent\)/)
  assert.match(source, /loadOrders\(\{ silent: true \}\)/)
  assert.match(source, /reconcileTableRows\(ordersList\.value, result\.data\)/)
  assert.match(source, /:key="order.id"/)
  const poll = source.slice(source.indexOf('adminOrdersPollTimer = setInterval'), source.indexOf('onUnmounted(() =>'))
  assert.match(poll, /refreshOrdersInBackground\(\)/)
  assert.doesNotMatch(poll, /loadOrders\(\)/)
})
