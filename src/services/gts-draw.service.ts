import { apiClient } from './api'
import { mapBackendOrder } from './order.service'

export interface GtsRewardItem {
  item_id: number; quantity: number; item_name?: string
}
export interface GtsRewardDetails {
  papers_used?: number; badges_from_draw?: number; badges_from_chests?: number; badges_total?: number; jackpot_count?: number
  observed_rewards?: GtsRewardItem[]
  opened_chests?: GtsRewardItem[]
  rare_rewards?: GtsRewardItem[]
}
export interface GtsAccountResult {
  index: number; state: string; papers_used: number; rewards?: GtsRewardDetails; outcome_unknown?: boolean
}
export interface GtsJob {
  id: string
  order_id: string; order_code: string; requested: number; done: number; state: string; status: string
  generation: number; open_chests: boolean; secret_submitted?: boolean; public_key?: JsonWebKey | null
  rewards: GtsRewardDetails & { accounts?: GtsAccountResult[]; outcome_unknown_accounts?: number }
  export_available?: boolean
  engine_stopped?: boolean
}

export const GTS_MAX_ACCOUNTS = 10000
export function parseGtsAccounts(text: string) {
  if (new TextEncoder().encode(text).length > 12 * 1024 * 1024) throw new Error('Danh sách tài khoản quá dài (tối đa 12 MiB).')
  const users = new Set<string>()
  const rows = text.split(/\r?\n/).flatMap((line, index) => {
    if (!line.trim()) return []
    const [rawUser = '', password = ''] = line.split('|', 3)
    const user = rawUser.trim()
    if (!user || !password.trim() || user.length > 100 || password.length > 200 || /[\x00-\x1f:]/.test(user) || /[\x00-\x1f]/.test(line)) {
      throw new Error(`Dòng ${index + 1}: cần user|pass hợp lệ; tối đa 100 ký tự tài khoản / 200 ký tự mật khẩu.`)
    }
    if (users.has(user.toLowerCase())) throw new Error(`Dòng ${index + 1}: tài khoản bị trùng. Hãy bỏ dòng trùng trước khi đặt đơn.`)
    users.add(user.toLowerCase())
    return [{ user, password }]
  })
  if (!rows.length || rows.length > GTS_MAX_ACCOUNTS) throw new Error('Mỗi đơn từ 1 đến 10.000 tài khoản.')
  return rows
}

const base64 = (data: ArrayBuffer) => {
  const bytes = new Uint8Array(data), chunks: string[] = []
  for (let offset = 0; offset < bytes.length; offset += 0x8000) {
    chunks.push(String.fromCharCode(...bytes.subarray(offset, offset + 0x8000)))
  }
  return btoa(chunks.join(''))
}
export async function encryptGtsAccounts(job: GtsJob, text: string) {
  if (!job.public_key) throw new Error('Đơn chưa sẵn sàng nhận danh sách. Vui lòng thử lại sau.')
  const accounts = parseGtsAccounts(text)
  if (accounts.length !== job.requested) throw new Error(`Cần đúng ${job.requested} tài khoản cho đơn này.`)
  const context = new TextEncoder().encode(`TLTTool.com:gts:${job.order_id}:${job.generation}`)
  const publicKey = await crypto.subtle.importKey('jwk', job.public_key, { name: 'RSA-OAEP', hash: 'SHA-256' }, false, ['encrypt'])
  const key = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt'])
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const ciphertext = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: context }, key,
    new TextEncoder().encode(JSON.stringify({ orderId: job.order_id, generation: job.generation, accounts })))
  const wrappedKey = await crypto.subtle.encrypt({ name: 'RSA-OAEP', label: context }, publicKey, await crypto.subtle.exportKey('raw', key))
  return { algorithm: 'RSA-OAEP-256+A256GCM' as const, wrappedKey: base64(wrappedKey), iv: base64(iv.buffer), ciphertext: base64(ciphertext) }
}

export const gtsDrawService = {
  async resolveOrder(orderId: string, input: { action: 'completed' | 'refunded'; generation: number; rewardSeq: number; oldEngineStopped: true; reason: string }) {
    await apiClient.post(`/admin/gts-draw/${encodeURIComponent(orderId)}/resolve`, input)
  },
  async deleteOrder(orderId: string) {
    await apiClient.delete(`/admin/gts-draw/${encodeURIComponent(orderId)}`)
  },
  async getJobs(admin = false): Promise<GtsJob[]> {
    return (await apiClient.get<GtsJob[]>(admin ? '/admin/gts-draw/jobs' : '/gts-draw/jobs')).data.map(job => ({ ...job, id: job.order_id }))
  },
  async createOrder(productId: string, quantity: number, openChests: boolean, key: string, gtsExportInput: string) {
    if (!gtsExportInput?.trim()) throw new Error('Nhập danh sách tài khoản trước khi đặt đơn.')
    if (parseGtsAccounts(gtsExportInput).length !== quantity) throw new Error('Số tài khoản không khớp danh sách đã nhập.')
    return mapBackendOrder((await apiClient.post('/orders', {
      items: [{ productId, quantity, customerInput: { openChests } }],
      gtsExportInput,
    }, { headers: { 'Idempotency-Key': key } })).data)
  },
  async exportResult(job: GtsJob, admin = false): Promise<Blob> {
    return (await apiClient.get<Blob>(`${admin ? '/admin' : ''}/gts-draw/${encodeURIComponent(job.order_id)}/export`, { responseType: 'blob' })).data
  },
  async sendSecret(job: GtsJob, envelope: Awaited<ReturnType<typeof encryptGtsAccounts>>) {
    await apiClient.post(`/gts-draw/${encodeURIComponent(job.order_id)}/secret`, { generation: job.generation, envelope })
  },
}
