<template>
  <main class="min-h-screen bg-slate-950 text-white flex items-center justify-center px-5 py-12">
    <section class="max-w-lg w-full text-center space-y-6" role="status" aria-live="polite">
      <Wrench class="w-14 h-14 mx-auto text-sky-400" aria-hidden="true" />
      <p class="text-sky-400 font-semibold tracking-widest text-sm">TLTTool.com</p>
      <h1 class="text-3xl font-bold">{{ unavailable ? 'Chưa thể kết nối hệ thống' : 'Hệ thống đang bảo trì' }}</h1>
      <p class="text-slate-300 whitespace-pre-line break-words">{{ message }}</p>
      <button type="button" @click="$emit('retry')" class="rounded-xl bg-sky-600 px-5 py-3 font-semibold hover:bg-sky-500">Kiểm tra lại</button>
      <p><button type="button" @click="adminLogin" class="text-sm text-slate-400 hover:text-white">Đăng nhập quản trị</button></p>
    </section>
  </main>
</template>

<script setup lang="ts">
import { Wrench } from 'lucide-vue-next'
import { useAuthStore } from '@/stores/auth'
import { useRouter } from 'vue-router'
defineProps<{ message: string; unavailable?: boolean }>()
defineEmits<{ retry: [] }>()
const auth = useAuthStore()
const router = useRouter()
async function adminLogin() {
  if (auth.isAuthenticated && !auth.isAdmin) await auth.logout()
  await router.push('/login?redirect=/admin')
}
</script>
