import type { GtsRewardItem, GtsRewardDetails } from '@/services/gts-draw.service'

// The PC owns the monthly catalog. Never infer names from IDs in the browser.
export function gtsRewardName(item: GtsRewardItem) {
  return item.item_name?.trim() || 'Chưa có tên vật phẩm'
}

// TXT uses the PC's frozen rare-reward names, not the jackpot counter or IDs.
export function gtsJackpotText(rewards: GtsRewardDetails) {
  const items = rewards.rare_rewards
  if (items !== undefined && (!Array.isArray(items) || items.some(item => !item || !Number.isSafeInteger(item.quantity) || item.quantity < 0) ||
    items.reduce((sum, item) => sum + item.quantity, 0) !== rewards.jackpot_count)) return 'Chưa có chi tiết phần thưởng'
  if (rewards.jackpot_count === 0) return 'Không có'
  if (!items?.length) return 'Chưa có chi tiết phần thưởng'
  return items.filter(item => item.quantity > 0).map(item => {
    const name = typeof item.item_name === 'string' ? item.item_name.trim() : ''
    const label = name && name.length <= 200 && !/[\x00-\x1f\x7f-\x9f]/.test(name) ? name : 'Chưa có tên vật phẩm'
    return `${label} × ${item.quantity}`
  }).join(' · ')
}
