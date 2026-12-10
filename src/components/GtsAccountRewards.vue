<template>
  <div class="space-y-2">
    <div role="region" aria-label="Kết quả vẽ từng tài khoản" tabindex="0" class="max-h-[28rem] overflow-auto rounded-lg border border-slate-200">
      <table class="w-full text-left text-xs text-slate-600">
        <caption class="sr-only">Kết quả vẽ theo thứ tự tài khoản trong danh sách đã gửi</caption>
        <thead class="sticky top-0 z-10 bg-slate-100 text-slate-700">
          <tr>
            <th scope="col" class="px-3 py-2 whitespace-nowrap">Tài khoản</th>
            <th scope="col" class="px-3 py-2 whitespace-nowrap">Trạng thái</th>
            <th scope="col" class="px-3 py-2 text-right whitespace-nowrap">Giấy</th>
            <th scope="col" class="px-3 py-2 text-right whitespace-nowrap">Huy hiệu</th>
            <th scope="col" class="px-3 py-2 text-right whitespace-nowrap">Hiếm</th>
            <th v-for="group in groups" :key="group.key" scope="col" class="px-3 py-2 whitespace-nowrap">{{ group.label }}</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-slate-100">
          <tr v-for="account in visibleAccounts" :key="account.index" class="align-top even:bg-slate-50 hover:bg-purple-50/50">
            <th scope="row" class="px-3 py-2 font-mono font-semibold text-slate-800 whitespace-nowrap">#{{ account.index }}</th>
            <td class="px-3 py-2 whitespace-nowrap"><span :class="account.state === 'completed' ? 'text-emerald-700' : account.state === 'needs_review' ? 'text-amber-700' : 'text-purple-700'">{{ labels[account.state] || account.state }}</span></td>
            <td class="px-3 py-2 text-right tabular-nums">{{ account.outcome_unknown ? `≥ ${account.papers_used}` : account.papers_used }}</td>
            <td v-if="account.outcome_unknown" colspan="5" class="px-3 py-2 text-amber-700">Chưa xác định kết quả cuối — gián đoạn xử lý, không tự chạy lại. Số giấy là phần đã ghi nhận.</td>
            <template v-else-if="account.rewards">
              <td class="px-3 py-2 text-right tabular-nums whitespace-nowrap" :title="`Từ vẽ: ${account.rewards.badges_from_draw || 0}; từ rương: ${account.rewards.badges_from_chests || 0}`">
                <strong>{{ account.rewards.badges_total || 0 }}</strong>
                <span class="text-slate-400"> ({{ account.rewards.badges_from_draw || 0 }}+{{ account.rewards.badges_from_chests || 0 }})</span>
              </td>
              <td class="px-3 py-2 text-right tabular-nums">{{ account.rewards.jackpot_count || 0 }}</td>
              <td v-for="group in groups" :key="group.key" class="px-3 py-2">
                <details v-if="account.rewards[group.key]?.length" class="min-w-32 max-w-56">
                  <summary class="cursor-pointer truncate" :aria-label="`${group.label} của tài khoản #${account.index}: ${itemSummary(account.rewards[group.key])}`">{{ itemSummary(account.rewards[group.key]) }}</summary>
                  <ul class="mt-2 space-y-1">
                    <li v-for="reward in account.rewards[group.key]" :key="reward.item_id" class="whitespace-nowrap">{{ gtsRewardName(reward) }} × {{ reward.quantity }}</li>
                  </ul>
                </details>
                <span v-else class="text-slate-400" aria-label="Chưa ghi nhận">—</span>
              </td>
            </template>
            <td v-else colspan="5" class="px-3 py-2 text-amber-700">Chưa có chi tiết</td>
          </tr>
        </tbody>
      </table>
    </div>
    <div v-if="accounts.length > pageSize" class="flex items-center gap-3 text-xs">
      <button type="button" :disabled="currentPage <= 1" @click="page = currentPage - 1" class="rounded border px-3 py-1 disabled:opacity-40">Trước</button>
      <span>Trang {{ currentPage }} / {{ totalPages }} · {{ accounts.length }} tài khoản</span>
      <button type="button" :disabled="currentPage >= totalPages" @click="page = currentPage + 1" class="rounded border px-3 py-1 disabled:opacity-40">Sau</button>
    </div>
    <p class="text-xs text-slate-500">Số # theo thứ tự danh sách tài khoản. Bấm phần thưởng để xem đầy đủ.</p>
  </div>
</template>

<script setup lang="ts">
import type { GtsAccountResult, GtsRewardItem } from '@/services/gts-draw.service'
import { computed, ref } from 'vue'
import { gtsRewardName } from '@/utils/gts-rewards'
const props = defineProps<{ accounts: GtsAccountResult[] }>()
const pageSize = 100, page = ref(1)
const totalPages = computed(() => Math.max(1, Math.ceil(props.accounts.length / pageSize)))
const currentPage = computed(() => Math.min(page.value, totalPages.value))
const visibleAccounts = computed(() => props.accounts.slice((currentPage.value - 1) * pageSize, currentPage.value * pageSize))
function itemSummary(items: GtsRewardItem[] = []) {
  return items.map(item => `${gtsRewardName(item)} × ${item.quantity}`).join(' · ')
}
const labels: Record<string, string> = { running: 'Đang xử lý', completed: 'Hoàn tất', needs_review: 'Lỗi / Cần kiểm tra' }
const groups = [
  { key: 'observed_rewards', label: 'Vật phẩm từ vẽ' },
  { key: 'opened_chests', label: 'Rương đã mở' },
  { key: 'rare_rewards', label: 'Vật phẩm hiếm' },
] as const
</script>
