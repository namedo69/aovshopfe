<template>
  <div class="min-h-[80vh] flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8">
    <div class="max-w-md w-full space-y-8 bg-white p-8 rounded-2xl shadow-sm border border-sky-100">
      <div class="text-center">
        <div class="mx-auto w-12 h-12 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center mb-3">
          <LogIn class="w-6 h-6" />
        </div>
        <h2 class="text-2xl font-bold text-slate-900">{{ maintenance.enabled ? 'Đăng nhập quản trị' : 'Đăng Nhập Tài Khoản' }}</h2>
        <p v-if="maintenance.enabled" class="mt-2 text-sm text-amber-700">Website đang bảo trì. Chỉ tài khoản admin được truy cập.</p>
        <p v-else class="mt-2 text-sm text-slate-500">
          Chưa có tài khoản?
          <router-link to="/register" class="font-medium text-sky-600 hover:text-sky-500">
            Đăng ký ngay
          </router-link>
        </p>
      </div>

      <!-- Error alert -->
      <div v-if="errorMessage" class="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm flex items-center gap-2">
        <AlertCircle class="w-4 h-4 shrink-0" />
        <span>{{ errorMessage }}</span>
      </div>

      <form class="mt-8 space-y-5" @submit.prevent="handleLogin">
        <div>
          <label class="block text-sm font-medium text-slate-700 mb-1">Email / tài khoản TLT</label>
          <input
            v-model="email"
            type="text"
            autocomplete="username"
            autocapitalize="none"
            spellcheck="false"
            maxlength="255"
            required
            class="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:border-sky-500 focus:ring-2 focus:ring-sky-100 transition outline-none text-sm"
            placeholder="name@example.com"
          />
        </div>

        <div>
          <label class="block text-sm font-medium text-slate-700 mb-1">Mật khẩu</label>
          <input
            v-model="password"
            type="password"
            required
            class="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:border-sky-500 focus:ring-2 focus:ring-sky-100 transition outline-none text-sm"
            placeholder="••••••••"
          />
        </div>

        <button
          type="submit"
          :disabled="isLoading"
          class="w-full flex justify-center py-2.5 px-4 rounded-xl shadow-sm text-sm font-semibold text-white bg-sky-600 hover:bg-sky-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-sky-500 disabled:opacity-50 transition"
        >
          <span v-if="isLoading">Đang xử lý...</span>
          <span v-else>Đăng Nhập</span>
        </button>
      </form>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import { authService } from '@/services/auth.service'
import { LogIn, AlertCircle } from 'lucide-vue-next'
import { useMaintenanceStore } from '@/stores/maintenance'

const router = useRouter()
const route = useRoute()
const authStore = useAuthStore()
const maintenance = useMaintenanceStore()

const email = ref('')
const password = ref('')
const isLoading = ref(false)
const errorMessage = ref('')

const handleLogin = async () => {
  isLoading.value = true
  errorMessage.value = ''
  try {
    const res = await authService.login({
      email: email.value.trim(),
      password: password.value,
    })

    authStore.setUser(res.user, res.accessToken)

    const redirect = (route.query.redirect as string) || (maintenance.enabled && authStore.isAdmin ? '/admin' : '/')
    router.push(redirect)
  } catch (err: any) {
    const backendMsg = err.response?.data?.error?.message || err.response?.data?.message
    errorMessage.value = backendMsg || 'Đăng nhập không thành công. Vui lòng kiểm tra lại.'
  } finally {
    isLoading.value = false
  }
}
</script>
