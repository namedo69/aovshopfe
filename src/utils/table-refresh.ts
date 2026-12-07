/** Keep only the latest request and distinguish background polling from loading. */
export function createTableRefresh<T>(options: {
  fetch: () => Promise<T>
  apply: (data: T) => void
  onError: (error: unknown) => void
  onBusy: (busy: boolean, showLoading: boolean) => void
}) {
  let requestId = 0
  return {
    async run(silent = false) {
      const current = ++requestId
      options.onBusy(true, !silent)
      try {
        const data = await options.fetch()
        if (current === requestId) options.apply(data)
      } catch (error) {
        // Keep the last good table visible on a temporary polling failure.
        if (current === requestId && !silent) options.onError(error)
      } finally {
        if (current === requestId) options.onBusy(false, false)
      }
    },
    cancel() {
      requestId++
      options.onBusy(false, false)
    },
  }
}

/** Retain existing row objects; Vue updates cells without remounting keyed rows. */
export function reconcileTableRows<T extends { id: string }>(current: T[], incoming: T[]): T[] {
  const byId = new Map(current.map(row => [row.id, row]))
  const next = incoming.map(row => {
    const existing = byId.get(row.id)
    if (!existing) return row
    if (JSON.stringify(existing) !== JSON.stringify(row)) Object.assign(existing, row)
    return existing
  })
  return next.length === current.length && next.every((row, index) => row === current[index]) ? current : next
}
