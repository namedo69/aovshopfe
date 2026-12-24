<template>
  <div class="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6">
    <div>
      <h1 class="text-3xl font-extrabold text-slate-900 mt-1">AutoBuff độ hot</h1>
      <p class="text-sm text-slate-500 mt-2">Buff like trang cá nhân bằng tên nhân vật. Không cần chia sẻ bài viết hoặc cung cấp mật khẩu.</p>
    </div>

    <div class="grid lg:grid-cols-2 gap-6 items-start">
      <form @submit.prevent="submit" class="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4 shadow-xs">
        <h2 class="text-base font-bold text-slate-900">Đặt đơn mới</h2>
        <p v-if="loadingProducts" role="status" class="text-sm text-slate-500">Đang tải gói dịch vụ...</p>
        <p v-else-if="productsError" role="alert" class="text-sm text-rose-600">{{ productsError }}</p>
        <p v-else-if="!products.length" class="text-sm text-amber-700">Dịch vụ hiện chưa mở. Vui lòng quay lại sau.</p>
        <label class="block text-sm font-medium text-slate-700">Gói dịch vụ
          <select v-model="productId" required :disabled="busy || loadingProducts" class="block w-full border border-slate-200 rounded-xl p-3 mt-1 bg-white">
            <option value="" disabled>Chọn gói buff like</option>
            <option v-for="p in products" :key="p.id" :value="p.id">{{ p.name }} — {{ p.likesPerItem }} like / gói — {{ formatVND(p.price) }}</option>
          </select>
        </label>
        <label class="block text-sm font-medium text-slate-700">Tên nhân vật hoặc UID
          <input v-model="targetName" required maxlength="100" :disabled="busy || scouting" placeholder="Nhập chính xác tên ingame hoặc UID" class="block w-full border border-slate-200 rounded-xl p-3 mt-1" />
        </label>
        <button type="button" @click="scoutTarget" :disabled="busy || scouting || !targetName.trim()" class="text-sm font-semibold text-orange-700 border border-orange-200 rounded-xl px-4 py-2 disabled:opacity-50 cursor-pointer">{{ scouting ? 'Đang quét hồ sơ...' : 'Quét hồ sơ & hạn mức (miễn phí)' }}</button>
        <p v-if="scoutError" role="alert" class="text-sm text-rose-600">{{ scoutError }}</p>
        <div v-if="scoutResult" role="status" class="rounded-xl bg-sky-50 border border-sky-200 p-3 text-sm space-y-1">
          <p class="font-semibold text-sky-800">Đã quét: {{ scoutResult.targetName || targetName }}<span v-if="scoutResult.uid"> · UID {{ scoutResult.uid }}</span></p>
          <p v-if="scoutResult.currentHot !== null">Độ hot hiện tại: {{ scoutResult.currentHot }}</p>
          <p v-if="scoutResult.dailyLimit !== null">Hạn mức ngày: {{ scoutResult.dailyLimit }}</p>
          <p v-if="scoutResult.remainingToday !== null">Còn có thể buff hôm nay: {{ scoutResult.remainingToday }}</p>
          <p class="text-xs text-sky-700">Hệ thống sẽ quét lại hạn mức trước khi thanh toán.</p>
        </div>
        <label class="block text-sm font-medium text-slate-700">Số gói
          <input v-model.number="quantity" type="number" step="1" :min="minimum" :max="maximum" required :disabled="busy" class="block w-full border border-slate-200 rounded-xl p-3 mt-1" />
          <span v-if="selected" class="block text-xs text-slate-400 mt-1">Từ {{ minimum }} đến {{ maximum }} gói / đơn</span>
        </label>
        <label class="block text-sm font-medium text-slate-700">Ghi chú (không bắt buộc)
          <textarea v-model="customerNote" maxlength="1000" rows="2" :disabled="busy" class="block w-full border border-slate-200 rounded-xl p-3 mt-1"></textarea>
        </label>
        <div v-if="selected" class="rounded-xl border border-orange-200 bg-orange-50 p-4 space-y-2 text-sm" aria-live="polite">
          <div class="flex justify-between"><span>Tổng like</span><strong>{{ totalLikes.toLocaleString('vi-VN') }} like</strong></div>
          <div class="flex justify-between"><span>Thành tiền ({{ safeQuantity }} gói)</span><strong>{{ formatVND(subtotal) }}</strong></div>
          <div v-if="auth.isAdmin" class="text-emerald-700">Admin miễn phí theo chính sách shop.</div>
          <div v-else-if="auth.userTierDiscount > 0" class="text-emerald-700">Chiết khấu cấp bậc: {{ auth.userTierDiscount }}%</div>
          <div class="flex justify-between border-t border-orange-200 pt-2 font-bold text-orange-700"><span>Thanh toán dự kiến</span><span>{{ formatVND(estimatedTotal) }}</span></div>
          <div class="flex justify-between text-slate-500"><span>Số dư ví</span><span>{{ formatVND(auth.userBalance) }}</span></div>
        </div>
        <button :disabled="busy || scouting || !selected || loadingProducts" class="w-full bg-orange-600 hover:bg-orange-700 text-white font-bold rounded-xl px-5 py-3 disabled:opacity-50 transition cursor-pointer">
          {{ busy ? 'Đang xác nhận đơn...' : 'Thanh toán & đặt đơn buff like' }}
        </button>
        <div v-if="message" :role="messageIsError ? 'alert' : 'status'" :class="['rounded-xl border p-3 text-sm', messageIsError ? 'border-rose-200 bg-rose-50 text-rose-700' : 'border-emerald-200 bg-emerald-50 text-emerald-700']">{{ message }}</div>
      </form>

      <section class="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4 shadow-xs">
        <div class="flex justify-between items-center gap-3">
          <h2 class="font-bold text-slate-900">{{ auth.isAdmin ? 'Tất cả đơn buff like' : 'Đơn buff like của bạn' }}</h2>
          <button type="button" @click="loadJobs" :disabled="loadingJobs" class="text-xs font-semibold text-orange-600 disabled:opacity-50 cursor-pointer">Làm mới</button>
        </div>
        <div v-if="auth.isAdmin" class="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs space-y-1">
          <template v-if="partnerWallet"><div>Ví đối tác: <strong>{{ formatVND(partnerWallet.balance) }}</strong> · Chiết khấu: <strong>{{ partnerWallet.discountPercent }}%</strong></div><p v-if="partnerWallet.balance <= 0 || !partnerWallet.active" class="text-amber-700">Dịch vụ chưa đủ điều kiện nhận đơn mới. Kiểm tra/nạp ví đối tác.</p></template>
          <p v-else>{{ partnerWalletError || 'Đang kiểm tra ví đối tác...' }}</p>
        </div>
        <p v-if="jobsError" role="alert" class="text-rose-600 text-sm">{{ jobsError }}</p>
        <p v-if="!loadedJobs && loadingJobs" role="status" class="text-sm text-slate-500">Đang tải tiến độ...</p>
        <p v-else-if="loadedJobs && !jobs.length" class="text-sm text-slate-500">Chưa có đơn buff like.</p>
        <article v-for="job in jobs" :key="job.order_id" class="border-t border-slate-100 pt-4 space-y-2 text-sm">
          <div class="flex justify-between gap-2">
            <router-link :to="`/orders/${job.order_code}`" class="font-semibold text-sky-700">{{ job.order_code }}</router-link>
            <span class="text-xs font-semibold text-slate-500">{{ orderLabels[job.status] || labels[job.state] || job.state }}</span>
          </div>
          <div class="font-bold text-slate-800 break-words">{{ job.target_name }}</div>
          <div class="flex justify-between text-xs text-slate-500"><span>{{ job.done.toLocaleString('vi-VN') }} / {{ job.requested.toLocaleString('vi-VN') }} like</span><span>{{ jobPercent(job) }}%</span></div>
          <progress :value="job.done" :max="job.requested || 1" :aria-label="`Tiến độ đơn ${job.order_code}`" class="w-full h-2 accent-orange-600"></progress>
          <div v-if="auth.isAdmin && job.engine_message" :class="['rounded-lg border p-3 whitespace-pre-wrap break-words text-xs', job.state === 'needs_review' ? 'border-rose-200 bg-rose-50 text-rose-700' : 'border-slate-200 bg-slate-50 text-slate-600']">
            <strong>Phản hồi engine{{ job.engine_status ? ` (${job.engine_status})` : '' }}:</strong> {{ job.engine_message }}
          </div>
          <p v-if="job.state === 'needs_review' && !orderLabels[job.status]" class="text-xs text-amber-700">Đơn cần kiểm tra. Vui lòng liên hệ hỗ trợ, không đặt lại đơn.</p>
          <p v-if="auth.isAdmin && job.recovery_reason === 'engine_order_missing'" class="text-xs text-rose-700">Engine mất lịch sử đơn. Cần xác nhận số like thực tế trước khi chạy bù.</p>
          <p v-if="job.dispatch_provider === 'partner' && job.engine_stopped && job.state === 'needs_review'" class="text-xs text-amber-700">Đơn đã dừng, đang đối soát tiến độ và tiền hoàn. Chưa tự động hoàn tiền.</p>
          <div class="flex flex-wrap gap-2">
            <button v-if="job.dispatch_provider === 'partner' && !job.engine_stopped && ['queued', 'sending', 'processing'].includes(job.status)" type="button" :disabled="!!actionJob" @click="cancelJob(job)" class="text-xs text-rose-700 border border-rose-200 rounded-lg px-3 py-2 disabled:opacity-50 cursor-pointer">Yêu cầu hủy đơn</button>
            <button v-if="auth.isAdmin && job.dispatch_provider !== 'partner' && job.state === 'needs_review' && job.status === 'processing'" type="button" :disabled="!!actionJob" @click="recoverJob(job)" class="text-xs text-orange-700 border border-orange-200 rounded-lg px-3 py-2 disabled:opacity-50 cursor-pointer">Xác nhận & chạy bù</button>
            <button v-if="auth.isAdmin && job.can_delete" type="button" :disabled="!!actionJob" @click="deleteJob(job)" class="text-xs text-rose-700 border border-rose-200 rounded-lg px-3 py-2 disabled:opacity-50 cursor-pointer">Xóa đơn</button>
          </div>
        </article>
      </section>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted, watch } from 'vue'
import { useRoute } from 'vue-router'
import { productService } from '@/services/product.service'
import { buffLikeService, type BuffLikeJob, type BuffHotScout } from '@/services/buff-like.service'
import { walletService } from '@/services/wallet.service'
import { useAuthStore } from '@/stores/auth'
import { formatVND } from '@/utils/format'
import type { Product } from '@/types'

const auth = useAuthStore()
const route = useRoute()
const products = ref<Product[]>([])
const productId = ref(''), targetName = ref(''), customerNote = ref('')
const quantity = ref(1), busy = ref(false), loadingProducts = ref(true)
const productsError = ref(''), message = ref(''), messageIsError = ref(false)
const jobs = ref<BuffLikeJob[]>([]), jobsError = ref(''), loadingJobs = ref(false), loadedJobs = ref(false)
const actionJob = ref<string | null>(null)
const scouting = ref(false), scoutResult = ref<BuffHotScout | null>(null), scoutError = ref('')
const partnerWallet = ref<Awaited<ReturnType<typeof buffLikeService.partnerBalance>> | null>(null), partnerWalletError = ref('')
const selected = computed(() => products.value.find(p => p.id === productId.value))
const minimum = computed(() => selected.value?.minQuantity ?? 1)
const maximum = computed(() => Math.min(selected.value?.maxQuantity ?? 1, 10000, Math.floor(1000000 / (selected.value?.likesPerItem || 1))))
const safeQuantity = computed(() => Number.isSafeInteger(quantity.value) && quantity.value > 0 ? quantity.value : 0)
const totalLikes = computed(() => (selected.value?.likesPerItem || 0) * safeQuantity.value)
const subtotal = computed(() => (selected.value?.price || 0) * safeQuantity.value)
const estimatedTotal = computed(() => auth.isAdmin ? 0 : Math.max(0, Math.round((selected.value?.price || 0) * (100 - auth.userTierDiscount) / 100)) * safeQuantity.value)
const labels: Record<string, string> = { queued: 'Đang chờ', claimed: 'Đã tiếp nhận', running: 'Đang xử lý', completed: 'Hoàn thành', needs_review: 'Cần kiểm tra' }
const orderLabels: Record<string, string> = { completed: 'Hoàn thành', refunded: 'Đã hoàn tiền', cancelled: 'Đã hủy', failed: 'Thất bại' }
const jobPercent = (job: BuffLikeJob) => job.requested > 0 ? Math.max(0, Math.min(100, Math.round(job.done / job.requested * 100))) : 0
let timer: ReturnType<typeof setInterval> | undefined
let pending: { key: string; body: string } | null = null
watch(productId, () => { quantity.value = selected.value?.minQuantity ?? 1 })
watch(targetName, () => { scoutResult.value = null; scoutError.value = '' })

async function scoutTarget() {
  if (scouting.value || busy.value || !targetName.value.trim()) return
  scouting.value = true; scoutError.value = ''; scoutResult.value = null
  try { scoutResult.value = await buffLikeService.scout(targetName.value.trim()) }
  catch (err: any) { scoutError.value = err.response?.data?.error?.message || 'Không quét được hồ sơ. Vui lòng thử lại.' }
  finally { scouting.value = false }
}

async function loadPartnerWallet() {
  if (!auth.isAdmin) return
  try { partnerWallet.value = await buffLikeService.partnerBalance(); partnerWalletError.value = '' }
  catch { partnerWalletError.value = 'Không tải được số dư đối tác.' }
}

async function loadJobs() {
  if (loadingJobs.value) return
  loadingJobs.value = true
  try { jobs.value = await buffLikeService.getJobs(auth.isAdmin); jobsError.value = ''; loadedJobs.value = true }
  catch { jobsError.value = 'Không tải được tiến độ. Vui lòng thử lại sau.'; }
  finally { loadingJobs.value = false }
}

async function submit() {
  if (busy.value || !selected.value) return
  const data = { productId: productId.value, quantity: quantity.value, targetName: targetName.value.trim(), customerNote: customerNote.value.trim() || undefined }
  const body = JSON.stringify(data)
  messageIsError.value = true
  if (!data.targetName || data.targetName.length > 100) { message.value = 'Nhập tên nhân vật từ 1 đến 100 ký tự.'; return }
  if (!Number.isSafeInteger(quantity.value) || quantity.value < minimum.value || quantity.value > maximum.value || !Number.isSafeInteger(totalLikes.value) || totalLikes.value < 1 || totalLikes.value > 1000000) {
    message.value = `Nhập số gói nguyên từ ${minimum.value} đến ${maximum.value}, tối đa 1.000.000 like / đơn.`; return
  }
  if (pending && pending.body !== body) { message.value = 'Yêu cầu trước chưa rõ kết quả. Giữ nguyên thông tin để thử lại hoặc kiểm tra lịch sử trước.'; return }
  pending ||= { key: crypto.randomUUID(), body }
  busy.value = true; message.value = ''
  try {
    const order = await buffLikeService.createOrder(data, pending.key)
    pending = null; messageIsError.value = false
    message.value = `Đã xếp hàng đơn ${order.orderCode}. Thanh toán thực tế: ${formatVND(order.finalAmount)}.`
    await Promise.all([loadJobs(), walletService.getWallet().then(w => auth.updateBalance(w.balance)).catch(() => {})])
  } catch (err: any) {
    const status = err.response?.status
    if ((status >= 400 && status < 500 && status !== 408 && status !== 409) || ['SCAN_UNAVAILABLE', 'BUFF_PARTNER_BALANCE', 'BUFF_PARTNER_UNAVAILABLE', 'BUFF_PARTNER_REJECTED', 'BUFF_DAILY_LIMIT'].includes(err.response?.data?.error?.code)) pending = null
    messageIsError.value = true
    message.value = err.response?.data?.error?.message || 'Chưa xác nhận tạo đơn. Thử lại cùng thông tin để tránh trùng đơn.'
  } finally { busy.value = false }
}

async function cancelJob(job: BuffLikeJob) {
  if (actionJob.value || !window.confirm(`Yêu cầu hủy đơn ${job.order_code}?\nĐơn chỉ dừng khi dịch vụ xác nhận. Tiền hoàn sẽ được hỗ trợ đối soát, không tự động hoàn toàn bộ.`)) return
  actionJob.value = job.order_id; jobsError.value = ''
  try { await buffLikeService.cancelOrder(job.order_id); await loadJobs() }
  catch (err: any) { jobsError.value = err.response?.data?.error?.message || 'Chưa xác nhận hủy. Làm mới tiến độ trước khi thử lại.' }
  finally { actionJob.value = null }
}

async function deleteJob(job: BuffLikeJob) {
  if (actionJob.value || !job.can_delete || !window.confirm(`Xóa đơn ${job.order_code} — ${job.target_name}?\nĐơn không chạy tiếp. Không tự hoàn tiền hoặc thay đổi số dư; lịch sử giao dịch vẫn giữ.`)) return
  actionJob.value = job.order_id
  try { await buffLikeService.deleteOrder(job.order_id); await loadJobs() }
  catch (err: any) { jobsError.value = err.response?.data?.error?.message || 'Không thể xóa đơn. Hãy kiểm tra trạng thái engine.' }
  finally { actionJob.value = null }
}

async function recoverJob(job: BuffLikeJob) {
  if (actionJob.value) return
  const value = window.prompt(`Đơn ${job.order_code}: nhập số like THỰC TẾ đã chạy (${job.done}–${job.requested}).`, String(job.done))
  if (value === null) return
  const done = Number(value)
  if (!value.trim() || !Number.isSafeInteger(done) || done < job.done || done > job.requested) { jobsError.value = `Số like phải là số nguyên từ ${job.done} đến ${job.requested}.`; return }
  if (!window.confirm(`Xác nhận đơn cũ đã DỪNG trên mọi engine?\nSẽ gửi bù ${job.requested - done} like. Không xác nhận nếu chưa chắc kết quả, vì có thể buff dư.`)) return
  actionJob.value = job.order_id
  try { await buffLikeService.recoverOrder(job, done); await loadJobs() }
  catch (err: any) { jobsError.value = err.response?.data?.error?.message || 'Chưa xác nhận khôi phục. Làm mới trước khi thử lại.' }
  finally { actionJob.value = null }
}

onMounted(async () => {
  try {
    products.value = (await productService.getProducts()).filter(p => p.productType === 'buff_like' && p.status === 'active')
    productId.value = products.value.find(p => p.id === route.query.product)?.id || products.value[0]?.id || ''
  } catch { productsError.value = 'Không tải được gói dịch vụ. Vui lòng thử lại sau.' }
  finally { loadingProducts.value = false }
  await Promise.all([loadJobs(), loadPartnerWallet()])
  timer = setInterval(loadJobs, 5000)
})
onUnmounted(() => { if (timer) clearInterval(timer) })
</script>
