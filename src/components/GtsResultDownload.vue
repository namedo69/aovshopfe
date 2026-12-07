<template>
  <div class="space-y-1">
    <button type="button" :disabled="busy || !ready" @click="$emit('download')" class="rounded-lg bg-purple-600 px-4 py-2 text-sm font-bold text-white disabled:bg-slate-100 disabled:text-slate-400">{{ loading ? 'Đang tải...' : 'Xuất kết quả (.txt)' }}</button>
    <p v-if="!job.export_available" class="text-xs text-slate-500">Đơn này không có input gốc đã lưu để xuất TXT.</p>
    <p v-else-if="!ready" class="text-xs text-slate-500">Có thể tải TXT khi đủ kết quả.</p>
    <p v-if="error" role="alert" class="text-xs text-rose-600">{{ error }}</p>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import type { GtsJob } from '@/services/gts-draw.service'

const props = defineProps<{ job: GtsJob; busy: boolean; loading: boolean; error?: string }>()
defineEmits<{ download: [] }>()
const ready = computed(() => {
  const accounts = props.job.rewards.accounts ?? []
  return !!props.job.export_available && props.job.engine_stopped === true && accounts.length === props.job.requested &&
    new Set(accounts.map(account => account.index)).size === props.job.requested && accounts.every(account =>
      Number.isInteger(account.index) && account.index >= 1 && account.index <= props.job.requested &&
      ['completed', 'needs_review'].includes(account.state) &&
      Number.isSafeInteger(account.rewards?.badges_total) && account.rewards!.badges_total! >= 0 &&
      Number.isSafeInteger(account.rewards?.jackpot_count) && account.rewards!.jackpot_count! >= 0)
})
</script>
