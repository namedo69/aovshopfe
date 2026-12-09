<template>
  <router-view v-if="route.meta.nativeTlt || auth.isAdmin" />
  <template v-else-if="route.path === '/login'">
    <LoginPage v-if="maintenance.enabled || !maintenance.ready" />
    <router-view v-else />
  </template>
  <MaintenanceScreen v-else-if="maintenance.enabled || maintenance.error" :message="maintenance.enabled ? maintenance.message : maintenance.error" :unavailable="!maintenance.enabled" @retry="maintenance.refresh()" />
  <router-view v-else-if="maintenance.ready" />
  <div v-else class="min-h-screen flex items-center justify-center bg-slate-50 text-slate-500" role="status">Đang kiểm tra hệ thống...</div>
</template>

<script setup lang="ts">
import { onMounted, onUnmounted, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import { useMaintenanceStore } from '@/stores/maintenance'
import { disconnectSocket } from '@/services/socket'
import LoginPage from '@/pages/auth/LoginPage.vue'
import MaintenanceScreen from '@/components/MaintenanceScreen.vue'

const router = useRouter()
const route = useRoute()
const auth = useAuthStore()
const maintenance = useMaintenanceStore()
let timer: ReturnType<typeof setInterval> | undefined

function refreshMaintenance() {
  // The separate native TLT engine has its own server/session, not shop JWTs.
  if (!route.meta.nativeTlt) void maintenance.refresh()
}
function onMaintenance(event: Event) {
  maintenance.receiveMaintenance((event as CustomEvent<string>).detail)
}
function onExpired() { void router.push({ path: '/login', query: { expired: '1' } }) }
watch(() => [maintenance.enabled, auth.isAdmin], () => {
  if (maintenance.enabled && !auth.isAdmin) disconnectSocket()
}, { flush: 'post' })
watch(() => route.fullPath, refreshMaintenance)

onMounted(() => {
  window.addEventListener('auth:expired', onExpired)
  window.addEventListener('site:maintenance', onMaintenance)
  window.addEventListener('focus', refreshMaintenance)
  refreshMaintenance()
  timer = setInterval(refreshMaintenance, 15000)
})
onUnmounted(() => {
  if (timer) clearInterval(timer)
  window.removeEventListener('auth:expired', onExpired)
  window.removeEventListener('site:maintenance', onMaintenance)
  window.removeEventListener('focus', refreshMaintenance)
})
</script>
