import { encryptGtsAccounts, parseGtsAccounts, type GtsJob } from '@/services/gts-draw.service'

type Envelope = Awaited<ReturnType<typeof encryptGtsAccounts>>
type Draft = { text: string; requested: number; binding?: string; envelope?: Envelope }

// Per-page RAM only. No browser storage, credentials in checkout, or cross-order reuse.
export function createGtsHandoff(
  encrypt = encryptGtsAccounts,
  send: (job: GtsJob, envelope: Envelope) => Promise<void>,
) {
  const drafts = new Map<string, Draft>()
  let active = false, disposed = false
  return {
    has: (id: string) => drafts.has(id),
    get size() { return drafts.size },
    stage(id: string, text: string, requested: number) {
      if (disposed || !id || drafts.has(id)) throw new Error('Không thể gắn danh sách vào đơn này.')
      if (parseGtsAccounts(text).length !== requested) throw new Error('Số tài khoản không khớp đơn đã thanh toán.')
      drafts.set(id, { text, requested })
    },
    async sync(jobs: GtsJob[]) {
      if (active || disposed) return []
      active = true
      const outcomes: { id: string; state: 'sent' | 'error'; message: string }[] = []
      try {
        for (const job of jobs) {
          if (disposed) break
          const draft = drafts.get(job.order_id)
          if (!draft) continue
          if (job.secret_submitted || ['running', 'completed'].includes(job.state)) {
            drafts.delete(job.order_id)
            outcomes.push({ id: job.order_id, state: 'sent', message: 'PC đã nhận danh sách mã hóa.' })
            continue
          }
          if (job.state === 'needs_review' || !['queued', 'processing'].includes(job.status)) {
            drafts.delete(job.order_id)
            outcomes.push({ id: job.order_id, state: 'error', message: 'Đơn cần kiểm tra; đã xóa danh sách chờ khỏi RAM, không tự gửi lại.' })
            continue
          }
          if (job.state !== 'claimed' || !job.public_key) continue
          try {
            if (job.requested !== draft.requested) throw new Error('Số tài khoản của đơn đã thay đổi; không tự gửi.')
            const binding = JSON.stringify([job.generation, job.public_key.kty, job.public_key.n, job.public_key.e])
            if (draft.binding && draft.binding !== binding) throw new Error('PC/thế hệ đã thay đổi; không tự chuyển danh sách sang PC khác.')
            draft.binding = binding
            draft.envelope ||= await encrypt(job, draft.text)
            draft.text = ''
            if (disposed) break
            await send(job, draft.envelope)
            drafts.delete(job.order_id)
            outcomes.push({ id: job.order_id, state: 'sent', message: 'Đã tự động gửi danh sách mã hóa cho PC.' })
          } catch {
            // Keep the exact envelope for an ambiguous response. Never log input/errors.
            outcomes.push({ id: job.order_id, state: 'error', message: 'Chưa xác nhận gửi tài khoản hoặc PC đã thay đổi. Giữ trang mở; hệ thống chỉ thử lại cùng bản mã cho đúng PC/thế hệ.' })
          }
        }
      } finally { active = false }
      return outcomes
    },
    dispose() { disposed = true; drafts.clear() },
  }
}
