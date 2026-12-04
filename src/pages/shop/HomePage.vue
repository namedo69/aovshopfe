<template>
  <div class="home-hub">
    <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-9 space-y-6">
      <section class="home-welcome relative overflow-hidden rounded-3xl border p-6 sm:p-9">
        <div class="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-7">
          <div class="max-w-2xl">
            <span class="text-[11px] font-extrabold tracking-[0.18em] text-orange-700">TLTTOOL.COM · CỔNG DỊCH VỤ</span>
            <h1 class="mt-3 text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900">Bạn cần dịch vụ gì hôm nay?</h1>
            <p class="mt-3 text-sm sm:text-base leading-7 text-slate-600">Buff độ hot, Chung Sức và mở rương — chọn hạng mục bên dưới để bắt đầu. Một tài khoản, một ví và lịch sử đơn hàng tại cùng một nơi.</p>
            <div class="mt-5 flex flex-wrap gap-2 text-xs font-medium text-slate-600">
              <span class="inline-flex items-center gap-1.5 rounded-full border border-white bg-white/80 px-3 py-2"><Wallet class="w-3.5 h-3.5 text-orange-600" /> Thanh toán bằng ví</span>
              <span class="inline-flex items-center gap-1.5 rounded-full border border-white bg-white/80 px-3 py-2"><ListChecks class="w-3.5 h-3.5 text-orange-600" /> Theo dõi đơn trực tuyến</span>
            </div>
          </div>
          <img src="/assets/tlttool-brand.png" alt="TLT Tool" width="1035" height="389" class="hidden md:block w-52 lg:w-64 h-auto shrink-0 drop-shadow-sm" />
        </div>
      </section>

      <section class="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4" aria-label="Tài khoản và ví">
        <div class="flex items-center gap-3 min-w-0">
          <span class="w-11 h-11 rounded-2xl bg-orange-50 text-orange-700 flex items-center justify-center shrink-0"><UserRound class="w-5 h-5" /></span>
          <div class="min-w-0">
            <p class="text-xs text-slate-500">{{ auth.isAuthenticated ? 'Chào mừng trở lại' : 'Chào mừng đến với TLTTool.com' }}</p>
            <p class="font-bold text-slate-800 truncate mt-0.5">{{ auth.isAuthenticated ? (auth.user?.name || auth.user?.email) : 'Đăng nhập để đặt và theo dõi đơn' }}</p>
          </div>
        </div>
        <div class="flex flex-wrap items-center gap-3">
          <template v-if="auth.isAuthenticated">
            <router-link to="/wallet" class="text-sm text-slate-500 sm:mr-2">Số dư ví <strong class="block text-lg text-slate-900">{{ formatVND(auth.userBalance) }}</strong></router-link>
            <router-link to="/deposit" class="inline-flex items-center gap-2 rounded-xl bg-orange-600 hover:bg-orange-700 px-4 py-2.5 text-sm font-bold text-white transition"><PlusCircle class="w-4 h-4" /> Nạp tiền</router-link>
          </template>
          <template v-else>
            <router-link to="/login" class="rounded-xl bg-orange-600 hover:bg-orange-700 px-4 py-2.5 text-sm font-bold text-white transition">Đăng nhập</router-link>
            <router-link to="/register" class="rounded-xl border border-slate-200 hover:border-orange-300 px-4 py-2.5 text-sm font-semibold text-slate-700 transition">Tạo tài khoản</router-link>
          </template>
        </div>
      </section>

      <section id="dich-vu" aria-labelledby="services-title" class="scroll-mt-28 pt-2">
        <div class="mb-5 flex items-end justify-between gap-4">
          <div>
            <p class="text-[11px] font-bold tracking-[0.16em] text-orange-600 uppercase">Dịch vụ của chúng tôi</p>
            <h2 id="services-title" class="mt-1 text-2xl font-extrabold text-slate-900">Chọn hạng mục dịch vụ</h2>
            <p class="mt-2 text-sm text-slate-500">Xem hướng dẫn và chọn gói bên trong từng dịch vụ.</p>
          </div>
          <span class="hidden sm:inline text-xs text-slate-400">{{ serviceCatalog.length }} hạng mục</span>
        </div>
        <div class="grid grid-cols-1 md:grid-cols-3 gap-5">
          <router-link v-for="service in serviceCatalog" :key="service.id" :to="service.to"
            :class="['service-card group rounded-3xl border bg-white p-6 flex flex-col transition duration-200 hover:-translate-y-1 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-orange-500', `service-${service.theme}`]">
            <div class="flex items-center justify-between gap-3 mb-6">
              <span class="service-icon w-14 h-14 rounded-2xl inline-flex items-center justify-center"><component :is="icons[service.icon]" class="w-7 h-7" /></span>
              <span class="text-[10px] font-bold tracking-wider text-slate-400">{{ service.eyebrow }}</span>
            </div>
            <h3 class="text-2xl font-extrabold text-slate-900">{{ service.name }}</h3>
            <p class="mt-3 text-sm leading-6 text-slate-500 flex-1">{{ service.description }}</p>
            <p class="mt-5 text-xs leading-5 text-slate-400">{{ service.detail }}</p>
            <div class="service-action mt-5 pt-4 border-t border-slate-100 flex items-center justify-between gap-2 text-sm font-bold">
              <span>{{ service.action }}</span><ArrowRight class="w-4 h-4 transition-transform group-hover:translate-x-1" />
            </div>
          </router-link>
        </div>
      </section>

      <section class="grid sm:grid-cols-3 gap-3 pt-1" aria-label="Tiện ích">
        <router-link to="/orders" class="utility-link"><ClipboardList class="w-5 h-5 text-sky-600 shrink-0" /><span><strong>Lịch sử đơn hàng</strong><small>Tra cứu trạng thái và tiến độ</small></span><ArrowUpRight class="w-4 h-4 ml-auto text-slate-400 shrink-0" /></router-link>
        <router-link to="/deposit" class="utility-link"><QrCode class="w-5 h-5 text-orange-600 shrink-0" /><span><strong>Nạp tiền vào ví</strong><small>Tạo yêu cầu nạp qua VietQR</small></span><ArrowUpRight class="w-4 h-4 ml-auto text-slate-400 shrink-0" /></router-link>
        <a href="https://zalo.me/g/bvktim491" target="_blank" rel="noopener noreferrer" class="utility-link"><MessageCircle class="w-5 h-5 text-emerald-600 shrink-0" /><span><strong>Hỗ trợ khách hàng</strong><small>Liên hệ qua nhóm Zalo</small></span><ArrowUpRight class="w-4 h-4 ml-auto text-slate-400 shrink-0" /></a>
      </section>

      <aside class="rounded-2xl border border-amber-200 bg-amber-50/80 px-5 py-4 flex items-start gap-3 text-sm leading-6 text-amber-900">
        <Info class="w-5 h-5 mt-0.5 shrink-0" />
        <p><strong>Lưu ý trước khi đặt đơn:</strong> Kiểm tra kỹ thông tin và hướng dẫn của từng dịch vụ. Giá và giới hạn được hiển thị ở bước chọn gói; tiến độ xử lý được cập nhật trong đơn hàng.</p>
      </aside>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ArrowRight, ArrowUpRight, ClipboardList, Flame, Gift, Info, ListChecks, MessageCircle, PlusCircle, QrCode, UserRound, Wallet, Zap } from 'lucide-vue-next'
import { useAuthStore } from '@/stores/auth'
import { formatVND } from '@/utils/format'
import { serviceCatalog } from '@/utils/service-catalog'

const auth = useAuthStore()
const icons = { flame: Flame, zap: Zap, chest: Gift }
</script>

<style scoped>
.home-hub { background: radial-gradient(ellipse at 10% 0, #fff1f2 0, transparent 45%), radial-gradient(ellipse at 100% 20%, #fff7ed 0, transparent 45%); }
.home-welcome { border-color: #fed7aa; background: linear-gradient(115deg, #fff1f2, #ffedd5 65%, #fef3c7); }
.service-card { border-color: #e2e8f0; box-shadow: 0 2px 8px #0f172a03; }
.service-orange .service-icon { background: #fff1e6; color: #ea580c; }
.service-orange .service-action { color: #c2410c; }
.service-orange:hover { border-color: #fdba74; box-shadow: 0 12px 28px #ea580c0d; }
.service-blue .service-icon { background: #eff6ff; color: #2563eb; }
.service-blue .service-action { color: #1d4ed8; }
.service-blue:hover { border-color: #93c5fd; box-shadow: 0 12px 28px #2563eb0d; }
.service-purple .service-icon { background: #faf5ff; color: #9333ea; }
.service-purple .service-action { color: #7e22ce; }
.service-purple:hover { border-color: #d8b4fe; box-shadow: 0 12px 28px #9333ea0d; }
.utility-link { display: flex; align-items: center; gap: 12px; padding: 18px; border: 1px solid #e2e8f0; border-radius: 16px; background: #fff; transition: border-color .2s; }
.utility-link:hover { border-color: #fdba74; }
.utility-link strong { display: block; font-size: 13px; color: #334155; }
.utility-link small { display: block; margin-top: 4px; font-size: 11px; color: #64748b; }
</style>
