import type { Product } from '@/types'

export const serviceCatalog = [
  {
    id: 'gts_draw', name: 'Vẽ GTS', eyebrow: 'GIẤY TUYỆT SẮC', icon: 'chest',
    description: 'Tính giá theo tài khoản. PC vẽ hết GTS có sẵn và báo số giấy, huy hiệu, phần thưởng về web. Vẽ GS chưa hỗ trợ.',
    detail: 'Đặt số tài khoản · Gửi mã hóa · Theo dõi thưởng',
    to: '/gts', action: 'Vào dịch vụ vẽ GTS', theme: 'purple',
  },
  {
    id: 'buff_like', name: 'Buff độ hot', eyebrow: 'LIKE TRANG CÁ NHÂN', icon: 'flame',
    description: 'Tăng like trang cá nhân bằng tên nhân vật. Chọn gói, đặt đơn và theo dõi tiến độ tại một nơi.',
    detail: 'Nhập tên nhân vật · Chọn số gói · Theo dõi like',
    to: '/buff-like', action: 'Vào buff độ hot', theme: 'orange',
  },
  {
    id: 'chungsuc', name: 'Chung Sức', eyebrow: 'CODE SỰ KIỆN', icon: 'zap',
    description: 'Dịch vụ hỗ trợ sự kiện Chung Sức. Chọn gói phù hợp rồi nhập code sự kiện để tạo đơn.',
    detail: 'Chọn gói · Nhập code sự kiện · Theo dõi đơn',
    to: '/products?service=chungsuc', action: 'Vào dịch vụ Chung Sức', theme: 'blue',
  },
  {
    id: 'group_chest_open', name: 'Mở rương', eyebrow: 'MỞ RƯƠNG NHÓM', icon: 'chest',
    description: 'Tạo yêu cầu mở rương cho danh sách tài khoản và theo dõi tiến độ xử lý của từng đơn.',
    detail: 'Chọn gói · Nhập danh sách · Theo dõi tiến độ',
    to: '/group-chest', action: 'Vào dịch vụ mở rương', theme: 'purple',
  },
] as const

export function matchesService(product: Pick<Product, 'productType'>, service: unknown) {
  if (!serviceCatalog.some(item => item.id === service)) return true
  if (service === 'chungsuc') return !product.productType || product.productType === 'chungsuc'
  return product.productType === service
}

export function findService(service: unknown) {
  return serviceCatalog.find(item => item.id === service)
}
