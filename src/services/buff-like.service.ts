import { apiClient } from './api'
import { mapBackendOrder } from './order.service'

export interface BuffLikeJob {
  order_id: string
  order_code: string
  target_name: string
  requested: number
  done: number
  state: string
  status: string
  generation: number
  recovery_reason?: string
  can_delete?: boolean
  engine_status?: string
  engine_message?: string
  dispatch_provider?: 'pc' | 'partner'
  engine_stopped?: boolean
}

export interface BuffHotScout {
  targetName: string | number | null
  uid: string | number | null
  currentHot: string | number | null
  dailyLimit: string | number | null
  remainingToday: string | number | null
  checked: boolean
}

export const buffLikeService = {
  async scout(targetName: string): Promise<BuffHotScout> {
    return (await apiClient.post<BuffHotScout>('/buff-hot/scout', { targetName })).data
  },

  async partnerBalance(): Promise<{ balance: number; discountPercent: number; active: boolean }> {
    return (await apiClient.get('/buff-hot/balance')).data
  },

  async cancelOrder(orderId: string): Promise<void> {
    await apiClient.post(`/buff-hot/${encodeURIComponent(orderId)}/cancel`)
  },

  async getJobs(admin = false): Promise<BuffLikeJob[]> {
    const res = await apiClient.get<BuffLikeJob[]>(admin ? '/admin/buff-like/jobs' : '/buff-like/jobs')
    return res.data
  },

  async createOrder(data: { productId: string; quantity: number; targetName: string; customerNote?: string }, key: string) {
    const res = await apiClient.post('/orders', {
      items: [{ productId: data.productId, quantity: data.quantity, customerInput: { targetName: data.targetName } }],
      customerNote: data.customerNote,
    }, { headers: { 'Idempotency-Key': key } })
    return mapBackendOrder(res.data)
  },

  async deleteOrder(orderId: string): Promise<void> {
    await apiClient.delete(`/admin/buff-like/${encodeURIComponent(orderId)}`)
  },

  async resolveOrder(orderId: string, data: { action: 'completed' | 'refunded'; generation: number;
    confirmedDone: number; oldEngineStopped: true; reason: string }): Promise<void> {
    await apiClient.post(`/admin/buff-like/${encodeURIComponent(orderId)}/resolve`, data)
  },

  async recoverOrder(job: BuffLikeJob, confirmedDone: number): Promise<void> {
    await apiClient.post(`/admin/buff-like/${encodeURIComponent(job.order_id)}/recover`, {
      generation: job.generation,
      confirmedDone,
      oldEngineStopped: true,
      reason: 'Admin xác nhận engine cũ đã dừng và số like thực tế để chạy bù',
    })
  },
}
