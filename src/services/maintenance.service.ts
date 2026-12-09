import { apiClient } from './api'

export interface MaintenanceSetting {
  enabled: boolean
  message: string
  updated_at: string | null
}

export const maintenanceService = {
  async getStatus(): Promise<MaintenanceSetting> {
    const { data } = await apiClient.get('/site/maintenance', { timeout: 10000 })
    return data
  },
  async update(setting: Pick<MaintenanceSetting, 'enabled' | 'message'>): Promise<MaintenanceSetting> {
    const { data } = await apiClient.put('/admin/maintenance', setting, { timeout: 15000 })
    return data
  },
}
