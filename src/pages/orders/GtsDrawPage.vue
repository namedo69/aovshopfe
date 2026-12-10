<template>
  <div class="max-w-screen-2xl mx-auto px-4 sm:px-6 py-8 space-y-6">
    <header>
      <h1 class="text-3xl font-extrabold text-slate-900 mt-1">Vẽ GTS — Giấy Tuyệt Sắc</h1>
      <p class="text-sm text-slate-500 mt-2">Vẽ hết GTS có sẵn, không mua thêm giấy. Tính phí theo tài khoản.</p>
    </header>
    <p v-if="message" role="status" class="p-4 rounded-xl bg-slate-100 text-sm">{{ message }}</p>
    <div class="grid xl:grid-cols-[340px_minmax(0,1fr)] gap-6 items-start">
      <form @submit.prevent="submit" class="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
        <h2 class="font-bold">Nhập tài khoản & thanh toán</h2>
        <p v-if="loadingProducts" class="text-sm text-slate-500">Đang tải dịch vụ...</p>
        <p v-else-if="!products.length" class="text-sm text-amber-700">Dịch vụ hiện chưa mở. Vui lòng quay lại sau.</p>
        <label class="block text-sm">Dịch vụ
          <select v-model="productId" :disabled="checkoutLocked" required class="w-full border rounded-xl p-3 mt-1">
            <option v-for="product in products" :key="product.id" :value="product.id">{{ product.name }} — {{ formatVND(product.price) }} / tài khoản</option>
          </select>
        </label>
        <label class="block text-sm">Danh sách tài khoản — mỗi dòng user|pass
          <textarea v-model="checkoutText" :disabled="checkoutLocked" :aria-invalid="!!listError" aria-describedby="gts-list-error" required rows="7" autocomplete="off" autocapitalize="off" spellcheck="false" class="w-full border rounded-xl p-3 mt-1 font-mono text-sm" placeholder="user|pass" />
        </label>
        <p class="text-sm">Số tài khoản hợp lệ: <strong>{{ quantity }}</strong> · Dịch vụ nhận {{ minimum }}–{{ maximum }} tài khoản / đơn.</p>
        <p v-if="listError" id="gts-list-error" role="alert" class="text-sm text-rose-600">{{ listError }}</p>
        <label class="flex items-start gap-2 text-sm"><input v-model="openChests" :disabled="checkoutLocked" type="checkbox" class="mt-1" />Mở cả rương thường được cho phép (cũ và mới) sau khi vẽ hết GTS. Không mở rương hiếm.</label>
        <div class="p-3 bg-purple-50 rounded-xl text-sm space-y-1">
          <p>Giá niêm yết: <strong>{{ formatVND(subtotal) }}</strong> / {{ quantity }} tài khoản.</p>
          <p>Thanh toán dự kiến: <strong>{{ formatVND(estimate) }}</strong>.</p>
        </div>
        <p class="text-xs text-slate-500">Giữ trang mở đến khi gửi xong danh sách. Nếu đã thanh toán mà chưa gửi được, nhập lại tại đơn cũ; không đặt đơn mới.</p>
        <p v-if="awaitingHandoff" role="status" class="text-sm text-amber-700">Đã thanh toán. Đang gửi danh sách, vui lòng giữ trang mở.</p>
        <button :disabled="busy || !selected || !!listError || !quantity || awaitingHandoff" class="rounded-xl bg-purple-600 text-white px-5 py-3 font-bold disabled:opacity-50">{{ busy ? 'Đang thanh toán...' : uncertainCheckout ? 'Xác nhận lại cùng đơn thanh toán' : 'Đặt đơn & thanh toán ví' }}</button>
      </form>
      <section class="min-w-0 space-y-3">
        <div class="flex items-center justify-between"><h2 class="font-bold">Tiến độ & phần thưởng {{ auth.isAdmin ? '(toàn bộ đơn)' : '' }}</h2><button @click="loadJobs" class="text-sm text-purple-600">Làm mới</button></div>
        <p v-if="jobsError" role="alert" class="text-sm text-rose-600">{{ jobsError }}</p>
        <p v-if="!jobs.length" class="text-sm text-slate-500">Chưa có đơn GTS.</p>
        <article v-for="job in jobs" :key="job.order_id" class="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
          <div class="flex flex-wrap justify-between gap-2"><strong class="text-sm font-mono">{{ job.order_code }}</strong><span class="text-xs text-purple-700">{{ job.status === 'completed' && job.state === 'needs_review' ? 'Đã xử lý xong — có acc lỗi' : orderLabels[job.status] || labels[job.state] || 'Đang xử lý' }}</span></div>
          <GtsResultDownload :job="job" :busy="!!exportingId" :loading="exportingId === job.order_id" :error="exportError[job.order_id]" @download="exportResult(job)" />
          <p class="text-sm"><strong>{{ job.done }} / {{ job.requested }}</strong> tài khoản hoàn tất · {{ job.rewards.papers_used || 0 }} giấy đã vẽ</p>
          <p v-if="job.status === 'completed' && job.state === 'needs_review'" class="text-sm text-amber-700">Đã ghi nhận đủ {{ job.requested }} tài khoản: {{ job.done }} hoàn tất, {{ job.requested - job.done }} acc lỗi/cần kiểm tra. Đơn đã xử lý xong. Acc lỗi được giữ riêng, không tự chạy lại.</p>
          <div class="h-2 rounded-full bg-slate-100 overflow-hidden"><div class="h-full bg-purple-500" :style="{ width: `${job.done / job.requested * 100}%` }" /></div>
          <p class="text-sm">Huy hiệu đã ghi nhận: <strong>{{ job.rewards.badges_total || 0 }}</strong> · Phần thưởng hiếm đã ghi nhận: <strong>{{ job.rewards.jackpot_count || 0 }}</strong></p>
          <p v-if="job.rewards.outcome_unknown_accounts" class="text-sm text-amber-700">{{ job.rewards.outcome_unknown_accounts }} tài khoản bị gián đoạn, chưa xác định kết quả cuối. Tổng phần thưởng trên chỉ gồm dữ liệu đã ghi nhận, không tự chạy lại.</p>
          <GtsAccountRewards v-if="job.rewards.accounts?.length" :accounts="job.rewards.accounts" />
          <details v-if="job.rewards.observed_rewards?.length" class="text-xs"><summary class="cursor-pointer">Chi tiết vật phẩm từ vẽ</summary><p v-for="reward in job.rewards.observed_rewards" :key="reward.item_id" class="mt-1">{{ gtsRewardName(reward) }} × {{ reward.quantity }}</p></details>
          <p v-if="job.state === 'needs_review' && !orderLabels[job.status]" class="text-xs text-amber-700">Đơn cần kiểm tra. Vui lòng liên hệ hỗ trợ, không đặt lại đơn.</p>
          <p v-if="handoffStatus[job.order_id]" role="status" class="text-xs text-purple-700">{{ handoffStatus[job.order_id] }}</p>
          <button v-if="job.public_key && !job.secret_submitted && !hasDraft(job.order_id)" @click="openSecret(job)" class="text-sm font-bold text-purple-600">Gửi danh sách {{ job.requested }} tài khoản</button>
          <p v-else-if="job.state === 'claimed'" class="text-xs text-slate-500">{{ job.secret_submitted ? 'Đã nhận danh sách. Đang chờ xử lý.' : 'Đang chờ danh sách tài khoản.' }}</p>
        </article>
      </section>
    </div>
    <div v-if="secretJob" class="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
      <form @submit.prevent="sendAccounts" class="bg-white rounded-2xl p-6 w-full max-w-xl space-y-4">
        <h2 class="font-bold">{{ secretJob.order_code }} — Gửi đúng {{ secretJob.requested }} tài khoản</h2>
        <p class="text-xs text-slate-500">Mỗi dòng user|pass. Nhập đủ số tài khoản của đơn.</p>
        <textarea v-model="accountText" required rows="8" autocomplete="off" autocapitalize="off" spellcheck="false" :disabled="!!pendingSecret" class="w-full border rounded-xl p-3 font-mono text-sm" placeholder="user|pass" />
        <p v-if="secretError" class="text-sm text-rose-600">{{ secretError }}</p>
        <div class="flex gap-3"><button :disabled="secretBusy" class="px-4 py-2 bg-purple-600 text-white rounded-xl">{{ secretBusy ? 'Đang gửi...' : pendingSecret ? 'Thử gửi lại' : 'Gửi danh sách' }}</button><button type="button" :disabled="secretBusy" @click="closeSecret" class="px-4 py-2 border rounded-xl">Đóng</button></div>
      </form>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import GtsAccountRewards from '@/components/GtsAccountRewards.vue'
import GtsResultDownload from '@/components/GtsResultDownload.vue'
import { onBeforeRouteLeave } from 'vue-router'
import { productService } from '@/services/product.service'
import { encryptGtsAccounts, parseGtsAccounts, gtsDrawService, GTS_MAX_ACCOUNTS, type GtsJob } from '@/services/gts-draw.service'
import { walletService } from '@/services/wallet.service'
import { useAuthStore } from '@/stores/auth'
import { formatVND } from '@/utils/format'
import { reconcileTableRows } from '@/utils/table-refresh'
import { createGtsHandoff } from '@/utils/gts-handoff'
import { gtsRewardName } from '@/utils/gts-rewards'
import { downloadGtsResultBlob } from '@/utils/gts-result-export'
import type { Product } from '@/types'

const auth = useAuthStore()
const exportingId = ref(''), exportError = ref<Record<string, string>>({})
async function exportResult(job: GtsJob) {
  if (exportingId.value) return
  exportingId.value = job.order_id
  exportError.value[job.order_id] = ''
  try { downloadGtsResultBlob(job, await gtsDrawService.exportResult(job, auth.isAdmin)) }
  catch { exportError.value[job.order_id] = 'Chưa tải được file. Kiểm tra đơn đã xử lý xong và thử lại.' }
  finally { exportingId.value = '' }
}
const products = ref<Product[]>([]), jobs = ref<GtsJob[]>([])
const productId = ref(''), checkoutText = ref(''), openChests = ref(false), busy = ref(false)
const parsedList = computed(() => {
  if (!checkoutText.value.trim()) return { count: 0, error: '' }
  try { return { count: parseGtsAccounts(checkoutText.value).length, error: '' } }
  catch (error: any) { return { count: 0, error: error.message as string } }
})
const quantity = computed(() => parsedList.value.count)
const listError = computed(() => {
  if (parsedList.value.error) return parsedList.value.error
  if (checkoutText.value.trim() && (quantity.value < minimum.value || quantity.value > maximum.value)) {
    return `Nhập số tài khoản từ ${minimum.value} đến ${maximum.value}.`
  }
  return ''
})
const uncertainCheckout = ref(false), awaitingHandoff = ref(false)
const checkoutLocked = computed(() => busy.value || uncertainCheckout.value || awaitingHandoff.value)
const handoffStatus = ref<Record<string, string>>({})
const handoff = createGtsHandoff(encryptGtsAccounts, (job, envelope) => gtsDrawService.sendSecret(job, envelope))
function hasDraft(id: string) { return !!handoffStatus.value[id] && handoff.has(id) }
const loadingProducts = ref(true), message = ref(''), jobsError = ref('')
const selected = computed(() => products.value.find(product => product.id === productId.value))
const minimum = computed(() => selected.value?.minQuantity ?? 1)
const maximum = computed(() => Math.min(selected.value?.maxQuantity ?? GTS_MAX_ACCOUNTS, GTS_MAX_ACCOUNTS))
const subtotal = computed(() => (selected.value?.price || 0) * (Number.isSafeInteger(quantity.value) ? quantity.value : 0))
const estimate = computed(() => auth.isAdmin ? 0 : Math.round((selected.value?.price || 0) * (100 - auth.userTierDiscount) / 100) * quantity.value)
const labels: Record<string, string> = { queued: 'Đang chờ', claimed: 'Đã tiếp nhận', running: 'Đang vẽ', completed: 'Hoàn tất', needs_review: 'Cần kiểm tra' }
const orderLabels: Record<string, string> = { completed: 'Hoàn tất', refunded: 'Đã hoàn tiền', cancelled: 'Đã hủy', failed: 'Thất bại' }
const secretJob = ref<GtsJob | null>(null), accountText = ref(''), secretBusy = ref(false), secretError = ref('')
const pendingSecret = ref<Awaited<ReturnType<typeof encryptGtsAccounts>> | null>(null)
let pending: { key: string; signature: string; text: string } | null = null
let timer: ReturnType<typeof setInterval> | undefined
let fetching = false, disposed = false
async function loadJobs() {
  if (fetching) return
  fetching = true
  try {
    const incoming = await gtsDrawService.getJobs(auth.isAdmin)
    // Admin lists intentionally omit public keys. Own jobs supply handoff keys.
    const own = auth.isAdmin ? await gtsDrawService.getJobs(false) : incoming
    const mapped = incoming.map(job => ({ ...job, public_key: own.find(row => row.order_id === job.order_id)?.public_key,
      secret_submitted: own.find(row => row.order_id === job.order_id)?.secret_submitted }))
    if (!disposed) {
      jobs.value = reconcileTableRows(jobs.value, mapped); jobsError.value = ''
      const outcomes = await handoff.sync(own)
      if (!disposed) {
        for (const result of outcomes) {
          handoffStatus.value[result.id] = result.message
          const row = jobs.value.find(job => job.order_id === result.id)
          if (row && result.state === 'sent') { row.secret_submitted = true; row.public_key = null }
        }
        awaitingHandoff.value = handoff.size > 0
      }
    }
  } catch { if (!disposed) jobsError.value = 'Không tải được đơn. Vui lòng thử lại sau.' }
  finally { fetching = false }
}
async function submit() {
  if (busy.value || !selected.value || awaitingHandoff.value) return
  if (listError.value) { message.value = listError.value; return }
  if (!Number.isSafeInteger(quantity.value) || quantity.value < minimum.value || quantity.value > maximum.value) { message.value = `Nhập số tài khoản từ ${minimum.value} đến ${maximum.value}.`; return }
  const signature = JSON.stringify([productId.value, quantity.value, openChests.value])
  if (pending && (pending.signature !== signature || pending.text !== checkoutText.value)) { message.value = 'Đơn trước chưa rõ kết quả. Giữ nguyên thông tin để thử lại, không tạo đơn mới.'; return }
  pending ||= { key: crypto.randomUUID(), signature, text: checkoutText.value }
  const draft = pending
  const count = quantity.value
  busy.value = true
  try {
    const order = await gtsDrawService.createOrder(productId.value, count, openChests.value, draft.key, draft.text)
    if (disposed) return
    handoff.stage(order.id, draft.text, count)
    pending = null
    uncertainCheckout.value = false
    checkoutText.value = ''
    awaitingHandoff.value = true
    handoffStatus.value[order.id] = 'Đang gửi danh sách. Vui lòng giữ trang mở.'
    message.value = `Đã tạo ${order.orderCode}: ${count} tài khoản. Đã thanh toán ${formatVND(order.finalAmount)}.`
    await Promise.all([loadJobs(), walletService.getWallet().then(wallet => auth.updateBalance(wallet.balance)).catch(() => {})])
  } catch (error: any) {
    const status = error.response?.status
    if (status >= 400 && status < 500 && ![408, 409].includes(status)) pending = null
    uncertainCheckout.value = !!pending
    message.value = error.response?.data?.error?.message || 'Chưa xác nhận tạo đơn. Thử lại cùng thông tin để tránh trùng.'
  } finally { busy.value = false }
}
function openSecret(job: GtsJob) { closeSecret(); secretJob.value = job }
function closeSecret() { secretJob.value = null; accountText.value = ''; pendingSecret.value = null; secretError.value = '' }
async function sendAccounts() {
  if (!secretJob.value || secretBusy.value) return
  secretBusy.value = true; secretError.value = ''
  try {
    pendingSecret.value ||= await encryptGtsAccounts(secretJob.value, accountText.value)
    accountText.value = ''
    await gtsDrawService.sendSecret(secretJob.value, pendingSecret.value)
    closeSecret(); message.value = 'Đã gửi danh sách tài khoản.'; await loadJobs()
  } catch (error: any) { secretError.value = error.response ? 'Chưa gửi được danh sách. Vui lòng thử lại tại đơn này.' : error.message || 'Danh sách tài khoản không hợp lệ.' }
  finally { secretBusy.value = false }
}
onMounted(async () => {
  window.addEventListener('beforeunload', warnBeforeLeave)
  try { products.value = (await productService.getProducts()).filter(product => product.productType === 'gts_draw' && product.status === 'active'); productId.value = products.value[0]?.id || '' }
  catch { message.value = 'Không tải được dịch vụ GTS.' }
  finally { loadingProducts.value = false }
  await loadJobs()
  if (!disposed) timer = setInterval(loadJobs, 5000)
})
function warnBeforeLeave(event: BeforeUnloadEvent) {
  if (hasUnsavedAccounts()) { event.preventDefault(); event.returnValue = '' }
}
function hasUnsavedAccounts() { return !!(busy.value || checkoutText.value || pending || awaitingHandoff.value || accountText.value || pendingSecret.value) }
onBeforeRouteLeave(() => !hasUnsavedAccounts() || window.confirm('Rời trang sẽ mất danh sách tài khoản chưa gửi. Nếu đã thanh toán, hãy quay lại đơn cũ để nhập lại, không thanh toán lần nữa. Vẫn rời trang?'))
onUnmounted(() => {
  disposed = true; if (timer) clearInterval(timer)
  window.removeEventListener('beforeunload', warnBeforeLeave)
  handoff.dispose(); pending = null; checkoutText.value = ''; closeSecret()
})
</script>
