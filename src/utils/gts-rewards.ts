import type { GtsRewardItem } from '@/services/gts-draw.service'

// The PC owns the monthly catalog. Never infer names from IDs in the browser.
export function gtsRewardName(item: GtsRewardItem) {
  return item.item_name?.trim() || 'Chưa có tên vật phẩm'
}
