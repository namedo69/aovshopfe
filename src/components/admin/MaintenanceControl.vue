<template>
  <section class="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h2 class="font-bold text-lg text-slate-800">Bảo trì website khách hàng</h2>
        <p class="text-sm text-slate-500">Admin vẫn vào bình thường. Đơn đang chạy và PC xử lý đơn không bị dừng.</p>
      </div>
      <span :class="maintenance.enabled ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'" class="px-3 py-1 rounded-full text-sm font-semibold">
        {{ maintenance.enabled ? 'Đang bảo trì' : 'Đang mở website' }}
      </span>
    </div>
    <p v-if="feedback" role="status" class="text-sm" :class="failed ? 'text-rose-700' : 'text-emerald-700'">{{ feedback }}</p>
    <form @submit.prevent="save" class="space-y-4">
      <label class="flex items-center gap-3 text-sm font-semibold">
        <input v-model="enabled" type="checkbox" :disabled="busy || !maintenance.ready" class="w-4 h-4" />
        Đóng phía khách hàng để bảo trì
      </label>
      <label class="block text-sm font-medium">Thông báo cho khách
        <textarea v-model="message" required maxlength="1000" rows="3" :disabled="busy || !maintenance.ready" class="mt-2 w-full border border-slate-300 rounded-xl p-3" />
      </label>
      <div class="flex items-center gap-3">
        <button :disabled="busy || !maintenance.ready || !message.trim()" class="bg-sky-600 hover:bg-sky-700 text-white rounded-lg px-4 py-2 text-sm font-semibold disabled:opacity-50">{{ busy ? 'Đang lưu...' : 'Lưu cấu hình bảo trì' }}</button>
        <button type="button" @click="load" :disabled="busy" class="text-sm text-sky-700">Tải lại</button>
      </div>
    </form>
  </section>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { maintenanceService } from '@/services/maintenance.service'
import { useMaintenanceStore } from '@/stores/maintenance'

const maintenance = useMaintenanceStore()
const enabled = ref(false)
const message = ref('')
const busy = ref(false)
const failed = ref(false)
const feedback = ref('')

async function load() {
  busy.value = true
  await maintenance.refresh()
  enabled.value = maintenance.enabled
  message.value = maintenance.message
  failed.value = !!maintenance.error
  feedback.value = maintenance.error
  busy.value = false
}

async function save() {
  if (enabled.value !== maintenance.enabled && !window.confirm(enabled.value
    ? 'Bật bảo trì? Khách sẽ không thể sử dụng website hoặc tạo đơn mới. Admin và PC vẫn hoạt động.'
    : 'Tắt bảo trì và mở lại website cho khách?')) return
  busy.value = true
  feedback.value = ''
  try {
    const saved = await maintenanceService.update({ enabled: enabled.value, message: message.value.trim() })
    maintenance.apply(saved)
    enabled.value = saved.enabled
    message.value = saved.message
    failed.value = false
    feedback.value = saved.enabled ? 'Đã bật bảo trì phía khách hàng.' : 'Đã mở lại website cho khách hàng.'
  } catch (error: any) {
    failed.value = true
    feedback.value = error.response?.data?.error?.message || 'Chưa xác nhận lưu thành công. Hãy tải lại cấu hình trước khi thử lại.'
  } finally { busy.value = false }
}

onMounted(load)
</script>
