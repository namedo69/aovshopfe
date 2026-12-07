<template>
  <div class="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
    <form role="dialog" aria-modal="true" aria-labelledby="gts-export-title" @submit.prevent="exportResults" class="bg-white rounded-2xl p-6 w-full max-w-xl space-y-4">
      <h2 id="gts-export-title" class="font-bold">{{ job.order_code }} — Xuất kết quả TXT</h2>
      <label class="block text-sm">Dán lại {{ job.requested }} dòng tài khoản gốc, đúng thứ tự đã đặt đơn
        <textarea v-model="input" required rows="8" autocomplete="off" autocapitalize="off" spellcheck="false" class="w-full border rounded-xl p-3 mt-1 font-mono text-sm" placeholder="user|pass" />
      </label>
      <p class="text-xs text-slate-500">File giữ nguyên từng dòng đã nhập, kèm số huy hiệu và nổ hũ. Kiểm tra đúng danh sách của đơn trước khi tải.</p>
      <p v-if="error" role="alert" class="text-sm text-rose-600">{{ error }}</p>
      <div class="flex gap-3">
        <button type="submit" class="px-4 py-2 bg-purple-600 text-white rounded-xl">Tải file TXT</button>
        <button type="button" @click="emit('close')" class="px-4 py-2 border rounded-xl">Đóng</button>
      </div>
    </form>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import type { GtsJob } from '@/services/gts-draw.service'
import { downloadGtsResult } from '@/utils/gts-result-export'

const props = defineProps<{ job: GtsJob }>()
const emit = defineEmits<{ close: [] }>()
const input = ref(''), error = ref('')
function exportResults() {
  error.value = ''
  try {
    downloadGtsResult(props.job, input.value)
    input.value = ''
    emit('close')
  } catch (err) {
    error.value = err instanceof Error ? err.message : 'Chưa tải được file. Vui lòng thử lại.'
  }
}
</script>
