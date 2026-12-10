import { parseGtsAccounts, type GtsJob } from '@/services/gts-draw.service'
import { gtsJackpotText } from '@/utils/gts-rewards'

export function buildGtsResultTxt(job: GtsJob, input: string) {
  const lines = input.split(/\r?\n/).filter(line => line.trim())
  if (parseGtsAccounts(input).length !== job.requested) throw new Error(`Nhập đúng ${job.requested} dòng tài khoản theo thứ tự đã đặt đơn.`)
  const accounts = job.rewards.accounts ?? []
  if (accounts.length !== job.requested || new Set(accounts.map(account => account.index)).size !== job.requested) {
    throw new Error('Chưa có đủ kết quả từng tài khoản để xuất file.')
  }
  const results = new Map(accounts.map(account => [account.index, account]))
  return lines.map((line, offset) => {
    const account = results.get(offset + 1)
    const badges = account?.rewards?.badges_total, jackpot = account?.rewards?.jackpot_count
    if (account?.state === 'needs_review' && account.outcome_unknown) {
      return `${line} || Huy hiệu: Chưa xác định || Nổ hũ: Chưa xác định || Trạng thái: Lỗi — mất kết quả PC, không tự chạy lại`
    }
    if (!account || !['completed', 'needs_review'].includes(account.state) ||
      typeof badges !== 'number' || !Number.isSafeInteger(badges) || badges < 0 ||
      typeof jackpot !== 'number' || !Number.isSafeInteger(jackpot) || jackpot < 0) {
      throw new Error(`Tài khoản #${offset + 1} chưa có đủ kết quả để xuất file.`)
    }
    return `${line} || Huy hiệu: ${badges} || Nổ hũ: ${gtsJackpotText(account.rewards!)}${account.state === 'needs_review' ? ' || Trạng thái: Lỗi / Cần kiểm tra' : ''}`
  }).join('\r\n')
}

export function gtsResultFilename(orderCode: string) {
  return `ket-qua-${orderCode.replace(/[^a-zA-Z0-9_-]/g, '_')}.txt`
}

export function downloadGtsResult(job: GtsJob, input: string) {
  const text = buildGtsResultTxt(job, input)
  downloadGtsResultBlob(job, new Blob(['\uFEFF', text], { type: 'text/plain;charset=utf-8' }))
}

export function downloadGtsResultBlob(job: GtsJob, blob: Blob) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = gtsResultFilename(job.order_code)
  document.body.appendChild(link)
  try { link.click() }
  finally {
    link.remove()
    // Allow the browser to start reading the file before releasing the URL.
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
}
