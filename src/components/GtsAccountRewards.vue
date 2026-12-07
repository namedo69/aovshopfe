<template>
  <section class="rounded-xl border border-slate-200 p-3 space-y-2 text-xs text-slate-600">
    <p class="font-semibold text-slate-800">Tài khoản #{{ account.index }}: {{ labels[account.state] || account.state }} — {{ account.papers_used }} giấy</p>
    <template v-if="account.rewards">
      <p>Huy hiệu: <strong>{{ account.rewards.badges_total || 0 }}</strong> (từ vẽ {{ account.rewards.badges_from_draw || 0 }}, từ rương {{ account.rewards.badges_from_chests || 0 }}) · Phần thưởng hiếm: <strong>{{ account.rewards.jackpot_count || 0 }}</strong></p>
      <div v-for="group in groups" :key="group.key" class="space-y-1">
        <p class="font-medium">{{ group.label }}</p>
        <p v-for="reward in account.rewards[group.key] || []" :key="reward.item_id">Vật phẩm {{ reward.item_id }} × {{ reward.quantity }}</p>
        <p v-if="!account.rewards[group.key]?.length" class="text-slate-400">Chưa ghi nhận</p>
      </div>
    </template>
    <p v-else class="text-amber-700">Bản PC cũ chưa gửi chi tiết phần thưởng tài khoản này; không suy ra từ tổng đơn.</p>
  </section>
</template>

<script setup lang="ts">
import type { GtsAccountResult } from '@/services/gts-draw.service'
defineProps<{ account: GtsAccountResult }>()
const labels: Record<string, string> = { running: 'Đang xử lý', completed: 'Hoàn tất', needs_review: 'Cần đối soát' }
const groups = [
  { key: 'observed_rewards', label: 'Vật phẩm nhận từ vẽ' },
  { key: 'opened_chests', label: 'Rương đã mở' },
  { key: 'rare_rewards', label: 'Phần thưởng hiếm từ vẽ' },
] as const
</script>
