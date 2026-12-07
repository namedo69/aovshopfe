<template>
  <div class="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6">
    <header>
      <p class="text-xs font-bold uppercase text-purple-600">Dịch vụ qua PC · TLTTool.com</p>
      <h1 class="text-3xl font-extrabold text-slate-900 mt-1">Vẽ GTS — Giấy Tuyệt Sắc</h1>
      <p class="text-sm text-slate-500 mt-2">Tính tiền theo tài khoản. PC vẽ hết GTS có sẵn đầu phiên, không mua thêm giấy. Vẽ GS chưa được hỗ trợ.</p>
    </header>
    <p v-if="message" role="status" class="p-4 rounded-xl bg-slate-100 text-sm">{{ message }}</p>
    <div class="grid lg:grid-cols-2 gap-6 items-start">
      <form @submit.prevent="submit" class="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
        <h2 class="font-bold">Đặt đơn vẽ theo số tài khoản</h2>
        <p v-if="loadingProducts" class="text-sm text-slate-500">Đang tải dịch vụ...</p>
        <p v-else-if="!products.length" class="text-sm text-amber-700">Chưa có dịch vụ GTS. Admin cần tạo gói “Vẽ GTS (PC)” và nhập giá / tài khoản.</p>
        <label class="block text-sm">Dịch vụ
          <select v-model="productId" required class="w-full border rounded-xl p-3 mt-1">
            <option v-for="product in products" :key="product.id" :value="product.id">{{ product.name }} — {{ formatVND(product.price) }} / tài khoản</option>
          </select>
        </label>
        <label class="block text-sm">Số tài khoản cần vẽ
          <input v-model.number="quantity" type="number" :min="minimum" :max="maximum" step="1" required class="w-full border rounded-xl p-3 mt-1" />
        </label>
        <label class="flex items-start gap-2 text-sm"><input v-model="openChests" type="checkbox" class="mt-1" />Mở cả rương thường được cho phép (cũ và mới) sau khi vẽ hết GTS. Không mở rương hiếm.</label>
        <div class="p-3 bg-purple-50 rounded-xl text-sm space-y-1">
          <p>Giá niêm yết: <strong>{{ formatVND(subtotal) }}</strong> / {{ quantity }} tài khoản.</p>
          <p>Ước tính theo hạng: <strong>{{ formatVND(estimate) }}</strong>. Backend chốt giá và trừ ví khi tạo đơn.</p>
        </div>
        <p class="text-xs text-slate-500">Sau khi PC nhận đơn, dùng nút “Gửi tài khoản” tại đơn bên cạnh. Danh sách user|pass được mã hóa ngay trong trình duyệt cho PC; không ghi vào ghi chú hay dữ liệu đơn. Giữ trang mở để gửi khi PC sẵn sàng.</p>
        <button :disabled="busy || !selected" class="rounded-xl bg-purple-600 text-white px-5 py-3 font-bold disabled:opacity-50">{{ busy ? 'Đang gửi...' : 'Đặt đơn & thanh toán ví' }}</button>
      </form>
      <section class="space-y-3">
        <div class="flex items-center justify-between"><h2 class="font-bold">Tiến độ & phần thưởng {{ auth.isAdmin ? '(toàn bộ đơn)' : '' }}</h2><button @click="loadJobs" class="text-sm text-purple-600">Làm mới</button></div>
        <p v-if="jobsError" role="alert" class="text-sm text-rose-600">{{ jobsError }}</p>
        <p v-if="!jobs.length" class="text-sm text-slate-500">Chưa có đơn GTS.</p>
        <article v-for="job in jobs" :key="job.order_id" class="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
          <div class="flex flex-wrap justify-between gap-2"><strong class="text-sm font-mono">{{ job.order_code }}</strong><span class="text-xs text-purple-700">{{ labels[job.state] || job.state }}</span></div>
          <p class="text-sm"><strong>{{ job.done }} / {{ job.requested }}</strong> tài khoản hoàn tất · {{ job.rewards.papers_used || 0 }} giấy đã vẽ</p>
          <div class="h-2 rounded-full bg-slate-100 overflow-hidden"><div class="h-full bg-purple-500" :style="{ width: `${job.done / job.requested * 100}%` }" /></div>
          <p class="text-sm">Huy hiệu nhận: <strong>{{ job.rewards.badges_total || 0 }}</strong> · Phần thưởng hiếm: <strong>{{ job.rewards.jackpot_count || 0 }}</strong></p>
          <div v-if="job.rewards.accounts?.length" class="text-xs text-slate-600 space-y-1"><p v-for="account in job.rewards.accounts" :key="account.index">Tài khoản #{{ account.index }}: {{ labels[account.state] || account.state }} — {{ account.papers_used }} giấy</p></div>
          <details v-if="job.rewards.observed_rewards?.length" class="text-xs"><summary class="cursor-pointer">Chi tiết vật phẩm từ vẽ</summary><p v-for="reward in job.rewards.observed_rewards" :key="reward.item_id" class="mt-1">Vật phẩm {{ reward.item_id }} × {{ reward.quantity }}</p></details>
          <p v-if="job.state === 'needs_review'" class="text-xs text-amber-700">Có tài khoản/lượt vẽ cần đối soát. PC không tự gửi lại, không tự hoàn tiền.</p>
          <button v-if="job.public_key && !job.secret_submitted" @click="openSecret(job)" class="text-sm font-bold text-purple-600">Gửi {{ job.requested }} tài khoản được mã hóa cho PC</button>
          <p v-else-if="job.state === 'claimed'" class="text-xs text-slate-500">{{ job.secret_submitted ? 'Đã gửi thông tin mã hóa. Chờ PC xử lý.' : 'PC đã nhận; danh sách của khách được gửi tại phiên đặt đơn.' }}</p>
        </article>
      </section>
    </div>
    <div v-if="secretJob" class="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
      <form @submit.prevent="sendAccounts" class="bg-white rounded-2xl p-6 w-full max-w-xl space-y-4">
        <h2 class="font-bold">{{ secretJob.order_code }} — Gửi đúng {{ secretJob.requested }} tài khoản</h2>
        <p class="text-xs text-slate-500">Mỗi dòng user|pass. Không lưu trình duyệt. Mật khẩu chỉ giải mã trên PC nhận đơn; đóng form sẽ xóa nội dung khỏi form.</p>
        <textarea v-model="accountText" required rows="8" autocomplete="off" autocapitalize="off" spellcheck="false" :disabled="!!pendingSecret" class="w-full border rounded-xl p-3 font-mono text-sm" placeholder="user|pass" />
        <p v-if="secretError" class="text-sm text-rose-600">{{ secretError }}</p>
        <div class="flex gap-3"><button :disabled="secretBusy" class="px-4 py-2 bg-purple-600 text-white rounded-xl">{{ secretBusy ? 'Đang mã hóa/gửi...' : pendingSecret ? 'Thử gửi lại cùng bản mã' : 'Mã hóa & gửi cho PC' }}</button><button type="button" :disabled="secretBusy" @click="closeSecret" class="px-4 py-2 border rounded-xl">Đóng</button></div>
      </form>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { productService } from '@/services/product.service'
import { encryptGtsAccounts, gtsDrawService, type GtsJob } from '@/services/gts-draw.service'
import { walletService } from '@/services/wallet.service'
import { useAuthStore } from '@/stores/auth'
import { formatVND } from '@/utils/format'
import { reconcileTableRows } from '@/utils/table-refresh'
import type { Product } from '@/types'

const auth = useAuthStore()
const products = ref<Product[]>([]), jobs = ref<GtsJob[]>([])
const productId = ref(''), quantity = ref(1), openChests = ref(false), busy = ref(false)
const loadingProducts = ref(true), message = ref(''), jobsError = ref('')
const selected = computed(() => products.value.find(product => product.id === productId.value))
const minimum = computed(() => selected.value?.minQuantity ?? 1)
const maximum = computed(() => Math.min(selected.value?.maxQuantity ?? 100, 100))
const subtotal = computed(() => (selected.value?.price || 0) * (Number.isSafeInteger(quantity.value) ? quantity.value : 0))
const estimate = computed(() => auth.isAdmin ? 0 : Math.round((selected.value?.price || 0) * (100 - auth.userTierDiscount) / 100) * quantity.value)
const labels: Record<string, string> = { queued: 'Chờ PC nhận', claimed: 'Chờ gửi tài khoản / PC nhận', running: 'Đang vẽ', completed: 'Hoàn tất', needs_review: 'Cần đối soát' }
const secretJob = ref<GtsJob | null>(null), accountText = ref(''), secretBusy = ref(false), secretError = ref('')
const pendingSecret = ref<Awaited<ReturnType<typeof encryptGtsAccounts>> | null>(null)
let pending: { key: string; signature: string } | null = null
let timer: ReturnType<typeof setInterval> | undefined
let fetching = false, disposed = false
watch(productId, () => { quantity.value = minimum.value })
async function loadJobs() {
  if (fetching) return
  fetching = true
  try {
    const incoming = await gtsDrawService.getJobs(auth.isAdmin)
    // Admin lists intentionally omit public keys. Own jobs supply handoff keys.
    const own = auth.isAdmin ? await gtsDrawService.getJobs(false) : incoming
    const mapped = incoming.map(job => ({ ...job, public_key: own.find(row => row.order_id === job.order_id)?.public_key,
      secret_submitted: own.find(row => row.order_id === job.order_id)?.secret_submitted }))
    if (!disposed) { jobs.value = reconcileTableRows(jobs.value, mapped); jobsError.value = '' }
  } catch { if (!disposed) jobsError.value = 'Không tải được đơn GTS; kiểm tra backend đã được cập nhật.' }
  finally { fetching = false }
}
async function submit() {
  if (busy.value || !selected.value) return
  if (!Number.isSafeInteger(quantity.value) || quantity.value < minimum.value || quantity.value > maximum.value) { message.value = `Nhập số tài khoản từ ${minimum.value} đến ${maximum.value}.`; return }
  const signature = JSON.stringify([productId.value, quantity.value, openChests.value])
  if (pending && pending.signature !== signature) { message.value = 'Đơn trước chưa rõ kết quả. Giữ nguyên thông tin để thử lại, không tạo đơn mới.'; return }
  pending ||= { key: crypto.randomUUID(), signature }
  busy.value = true
  try {
    const order = await gtsDrawService.createOrder(productId.value, quantity.value, openChests.value, pending.key)
    pending = null
    message.value = `Đã tạo ${order.orderCode}: ${quantity.value} tài khoản. Thanh toán ${formatVND(order.finalAmount)}. Chờ PC nhận rồi gửi danh sách mã hóa.`
    await Promise.all([loadJobs(), walletService.getWallet().then(wallet => auth.updateBalance(wallet.balance)).catch(() => {})])
  } catch (error: any) {
    const status = error.response?.status
    if (status >= 400 && status < 500 && ![408, 409].includes(status)) pending = null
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
    closeSecret(); message.value = 'Đã gửi danh sách mã hóa cho PC. Không cần gửi lại.'; await loadJobs()
  } catch (error: any) { secretError.value = error.response?.data?.error?.message || error.message || 'Chưa xác nhận gửi. Thử lại cùng bản mã.' }
  finally { secretBusy.value = false }
}
onMounted(async () => {
  try { products.value = (await productService.getProducts()).filter(product => product.productType === 'gts_draw' && product.status === 'active'); productId.value = products.value[0]?.id || '' }
  catch { message.value = 'Không tải được dịch vụ GTS.' }
  finally { loadingProducts.value = false }
  await loadJobs()
  if (!disposed) timer = setInterval(loadJobs, 5000)
})
onUnmounted(() => { disposed = true; if (timer) clearInterval(timer); closeSecret() })
</script>
