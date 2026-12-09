import { defineStore } from 'pinia'
import { ref } from 'vue'
import { maintenanceService, type MaintenanceSetting } from '@/services/maintenance.service'

export const useMaintenanceStore = defineStore('maintenance', () => {
  const enabled = ref(false)
  const message = ref('Hệ thống đang bảo trì. Vui lòng quay lại sau.')
  const ready = ref(false)
  const error = ref('')
  let pending: Promise<void> | null = null

  function apply(setting: MaintenanceSetting) {
    enabled.value = setting.enabled
    message.value = setting.message
    ready.value = true
    error.value = ''
  }

  function refresh() {
    if (pending) return pending
    pending = maintenanceService.getStatus().then(apply).catch(() => {
      // Preserve a known maintenance state; never reopen the shop on a timeout.
      error.value = 'Không thể kiểm tra trạng thái hệ thống. Vui lòng thử lại.'
    }).finally(() => { pending = null })
    return pending
  }

  function receiveMaintenance(messageText: string) {
    apply({ enabled: true, message: messageText || message.value, updated_at: null })
  }

  return { enabled, message, ready, error, apply, refresh, receiveMaintenance }
})
