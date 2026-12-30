<template>
  <div class="space-y-6">
    <div class="flex items-center justify-between">
      <div>
        <h1 class="text-2xl font-bold text-slate-800">Quản Lý Đơn Hàng</h1>
        <p class="text-sm text-slate-500">Toàn bộ đơn hàng khách đặt, xử lý duyệt hoàn thành hoặc báo lỗi hoàn tiền tự động</p>
      </div>

      <button
        @click="loadOrders()"
        :disabled="isRefreshing"
        class="flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-medium text-slate-600 hover:bg-slate-50 transition cursor-pointer"
      >
        <RotateCcw :class="['w-3.5 h-3.5', isRefreshing && 'animate-spin text-sky-600']" />
        <span>Làm mới</span>
      </button>
    </div>

    <!-- Alert notification -->
    <div v-if="alertMessage" :class="['p-4 rounded-xl text-sm flex items-center justify-between', alertType === 'error' ? 'bg-rose-50 text-rose-700 border border-rose-200' : 'bg-emerald-50 text-emerald-700 border border-emerald-200']">
      <span>{{ alertMessage }}</span>
      <button @click="alertMessage = ''" class="font-bold ml-4">✕</button>
    </div>

    <!-- Banner Cổng Đối Tác API Tự Động (Bật/Tắt & Số dư chi tiết) -->
    <div class="bg-gradient-to-r from-slate-900 via-sky-950 to-indigo-950 rounded-2xl p-5 text-white shadow-lg border border-sky-800/40 space-y-4">
      <div class="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div class="flex items-center gap-3.5">
          <div class="w-12 h-12 rounded-2xl bg-sky-500/20 border border-sky-400/30 flex items-center justify-center shrink-0 shadow-inner">
            <Zap class="w-6 h-6 text-sky-400" />
          </div>
          <div>
            <div class="flex items-center gap-2">
              <h2 class="font-bold text-base text-white tracking-wide">Cổng Đẩy Đơn Tự Động</h2>
              <span
                :class="[
                  'px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider',
                  csProvider?.isActive ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30' : 'bg-slate-700 text-slate-300 border border-slate-600'
                ]"
              >
                {{ csProvider?.isActive ? 'ĐANG BẬT' : 'ĐANG TẮT' }}
              </span>
            </div>
            <p class="text-xs text-sky-200/70 mt-0.5">
              {{ csProvider?.isActive ? '⚡ Tự động lọc mã và đẩy đơn trực tiếp sang hệ thống API đối tác' : '⏸ Đơn mới sẽ lưu hàng đợi và chờ duyệt thủ công' }}
            </p>
          </div>
        </div>

        <!-- Các nút thao tác nhanh -->
        <div class="flex items-center gap-2.5 w-full md:w-auto justify-end">
          <button
            @click="loadChungSucStatus()"
            :disabled="isLoadingCS"
            title="Làm mới số dư ví đối tác"
            class="px-3 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold text-slate-200 transition border border-white/10 flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <RotateCcw :class="['w-3.5 h-3.5', isLoadingCS && 'animate-spin text-sky-400']" />
            <span>Làm mới ví</span>
          </button>

          <button
            @click="toggleChungSuc"
            :disabled="isTogglingCS"
            :class="[
              'px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 shadow-sm cursor-pointer disabled:opacity-50',
              csProvider?.isActive
                ? 'bg-rose-600 hover:bg-rose-500 text-white'
                : 'bg-emerald-600 hover:bg-emerald-500 text-white'
            ]"
          >
            <Loader2 v-if="isTogglingCS" class="w-3.5 h-3.5 animate-spin" />
            <Power v-else class="w-3.5 h-3.5" />
            <span>{{ csProvider?.isActive ? 'Gạt TẮT Cổng' : 'Gạt BẬT Cổng' }}</span>
          </button>
        </div>
      </div>

      <!-- Thanh chuyển đổi 3 chế độ điều phối -->
      <div class="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-3 bg-black/40 border border-sky-500/20 rounded-xl p-3">
        <div class="flex items-center gap-2">
          <span class="text-xs font-bold text-sky-300 uppercase tracking-wider shrink-0">Chế độ điều phối:</span>
          <span class="text-xs text-slate-300">
            {{ dispatchModeDescriptions[currentDispatchMode] || '' }}
          </span>
        </div>

        <div class="inline-flex flex-wrap rounded-xl bg-slate-800/80 p-1 border border-slate-700/60 text-xs shrink-0">
          <button
            v-for="opt in modeOptions"
            :key="opt.value"
            @click="setDispatchMode(opt.value)"
            :disabled="isChangingMode"
            :class="[
              'px-3 py-1.5 rounded-lg font-semibold transition cursor-pointer flex items-center gap-1.5 disabled:opacity-50',
              currentDispatchMode === opt.value
                ? 'bg-sky-500 text-white shadow-sm'
                : 'text-slate-300 hover:text-white hover:bg-white/5'
            ]"
          >
            <span>{{ opt.icon }}</span>
            <span>{{ opt.label }}</span>
          </button>
        </div>
      </div>

      <!-- Thống kê thông số ví đối tác API (Cards) -->
      <div class="grid grid-cols-2 sm:grid-cols-5 gap-3 pt-3 border-t border-sky-800/40">
        <!-- Số dư ví Xu -->
        <div class="bg-black/30 border border-sky-500/20 rounded-xl p-3">
          <div class="flex items-center justify-between">
            <span class="text-slate-400 text-[11px] font-semibold uppercase tracking-wider">Số Dư Ví API</span>
            <Coins class="w-4 h-4 text-amber-400" />
          </div>
          <div class="font-mono font-extrabold text-lg text-emerald-400 mt-1">
            {{ csPartnerInfo?.user?.balance !== undefined ? formatVND(csPartnerInfo.user.balance).replace('₫', 'Xu') : '0 Xu' }}
          </div>
          <span class="text-[10px] text-slate-400">Trừ trực tiếp khi tạo đơn</span>
        </div>

        <!-- Giá vốn mỗi request -->
        <div class="bg-black/30 border border-sky-500/20 rounded-xl p-3">
          <div class="flex items-center justify-between">
            <span class="text-slate-400 text-[11px] font-semibold uppercase tracking-wider">Giá Vốn API</span>
            <Tag class="w-4 h-4 text-sky-400" />
          </div>
          <div class="font-mono font-extrabold text-lg text-sky-300 mt-1">
            {{ csPartnerInfo?.prices?.home_per_request !== undefined ? `${csPartnerInfo.prices.home_per_request} Xu` : '250 Xu' }}
          </div>
          <span class="text-[10px] text-slate-400">1 lượt (tương đương 38 vé)</span>
        </div>

        <!-- Khả dụng tạo đơn -->
        <div class="bg-black/30 border border-sky-500/20 rounded-xl p-3">
          <div class="flex items-center justify-between">
            <span class="text-slate-400 text-[11px] font-semibold uppercase tracking-wider">Tạo Đơn Tối Đa</span>
            <Activity class="w-4 h-4 text-indigo-400" />
          </div>
          <div class="font-mono font-extrabold text-lg text-indigo-300 mt-1">
            {{ csPartnerInfo?.user?.balance && csPartnerInfo?.prices?.home_per_request ? Math.floor(csPartnerInfo.user.balance / csPartnerInfo.prices.home_per_request) : 0 }} lượt
          </div>
          <span class="text-[10px] text-slate-400">Ước tính theo số dư hiện tại</span>
        </div>

        <!-- Trạng thái cổng mua từ đối tác -->
        <div class="bg-black/30 border border-sky-500/20 rounded-xl p-3">
          <div class="flex items-center justify-between">
            <span class="text-slate-400 text-[11px] font-semibold uppercase tracking-wider">Hệ Thống Đối Tác</span>
            <CheckCircle2 v-if="csPartnerInfo?.purchases_open" class="w-4 h-4 text-emerald-400" />
            <AlertTriangle v-else class="w-4 h-4 text-amber-400" />
          </div>
          <div :class="['font-bold text-sm mt-1.5', csPartnerInfo?.purchases_open ? 'text-emerald-400' : 'text-amber-400']">
            {{ csPartnerInfo?.purchases_open ? 'Sẵn sàng nhận đơn' : 'Đang tạm dừng / bảo trì' }}
          </div>
          <span class="text-[10px] text-slate-400">{{ csPartnerInfo?.purchases_open ? 'Hệ thống hoạt động bình thường' : 'Tạm bảo trì' }}</span>
        </div>

        <!-- Worker đang kết nối qua WebSocket -->
        <div class="bg-black/30 border border-sky-500/20 rounded-xl p-3">
          <div class="flex items-center justify-between">
            <span class="text-slate-400 text-[11px] font-semibold uppercase tracking-wider">Worker WS</span>
            <Activity v-if="csWorkersCount > 0" class="w-4 h-4 text-emerald-400" />
            <AlertTriangle v-else class="w-4 h-4 text-amber-400" />
          </div>
          <div :class="['font-mono font-extrabold text-lg mt-1', csWorkersCount > 0 ? 'text-emerald-400' : 'text-amber-400']">
            {{ csWorkersCount }} worker
          </div>
          <span class="text-[10px] text-slate-400">{{ csWorkersCount > 0 ? 'AutoChungSuc đang kết nối' : 'Chưa có worker nào' }}</span>
        </div>
      </div>
    </div>

    <!-- Thanh Tìm Kiếm & Bộ Lọc Trạng Thái -->
    <div class="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex flex-col md:flex-row items-center justify-between gap-4">
      <!-- Search Input -->
      <div class="relative w-full md:w-80">
        <input
          v-model="searchQuery"
          type="text"
          placeholder="Tìm theo mã đơn, Code Sự Kiện hoặc User ID..."
          class="w-full pl-9 pr-4 py-2 rounded-xl border border-slate-200 focus:border-sky-500 focus:ring-1 focus:ring-sky-500 text-xs outline-none bg-slate-50/50"
        />
        <Search class="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
      </div>

      <!-- Filter Buttons -->
      <div class="flex flex-wrap items-center gap-1.5 w-full md:w-auto">
        <button
          v-for="tab in filterTabs"
          :key="tab.value"
          @click="currentStatusFilter = tab.value"
          :class="[
            'px-3 py-1.5 rounded-xl text-xs font-medium transition cursor-pointer',
            currentStatusFilter === tab.value
              ? 'bg-sky-600 text-white shadow-xs'
              : 'bg-slate-100 hover:bg-slate-200 text-slate-600'
          ]"
        >
          {{ tab.label }}
        </button>
      </div>
    </div>

    <!-- Thanh Hành Động Hàng Loạt (Bulk Action Bar) khi có tick chọn -->
    <div
      v-if="selectedOrderIds.length > 0"
      class="bg-sky-50 border border-sky-200 rounded-2xl p-4 flex flex-col sm:flex-row items-center justify-between gap-3 animate-in fade-in slide-in-from-top-2 duration-150"
    >
      <div class="flex items-center gap-2 text-sm text-sky-900 font-medium">
        <CheckSquare class="w-5 h-5 text-sky-600" />
        <span>Đã chọn <strong class="text-sky-700 text-base font-bold">{{ selectedOrderIds.length }}</strong> đơn hàng</span>
      </div>

      <div class="flex items-center gap-2">
        <button
          @click="openBulkStatusModal('completed')"
          :disabled="isSubmitting"
          class="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-semibold shadow-xs transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
        >
          <CheckCircle class="w-4 h-4" />
          <span>Duyệt Hoàn Thành Tất Cả</span>
        </button>

        <button
          @click="openBulkStatusModal('refund')"
          :disabled="isSubmitting"
          class="px-3.5 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-semibold shadow-xs transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
        >
          <RotateCcw class="w-4 h-4" />
          <span>Báo Lỗi & Hoàn Tiền Hàng Loạt</span>
        </button>

        <button
          @click="clearSelection"
          class="px-3 py-2 bg-white hover:bg-slate-100 text-slate-600 rounded-xl text-xs font-medium border border-slate-200 transition cursor-pointer"
        >
          Bỏ chọn
        </button>
      </div>
    </div>

    <!-- Loading -->
    <div v-if="isLoading" class="p-12 text-center text-slate-400 bg-white rounded-2xl border border-slate-200">
      <Loader2 class="w-8 h-8 animate-spin mx-auto mb-2 text-sky-500" />
      <span>Đang tải danh sách đơn hàng toàn hệ thống...</span>
    </div>

    <!-- Orders Table -->
    <div v-else class="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
      <div v-if="ordersList.length === 0" class="p-12 text-center text-slate-400">
        <ShoppingCart class="w-12 h-12 mx-auto mb-3 text-slate-300 stroke-[1.2]" />
        <p class="font-medium text-slate-600">Không tìm thấy đơn hàng nào phù hợp</p>
        <p class="text-xs text-slate-400 mt-1">Thử thay đổi bộ lọc trạng thái hoặc từ khóa tìm kiếm</p>
      </div>

      <table v-else class="w-full text-left text-sm">
        <thead class="bg-slate-50 text-slate-500 text-xs border-b border-slate-100">
          <tr>
            <!-- Checkbox Chọn Tất Cả -->
            <th class="py-3.5 px-4 w-10 text-center">
              <input
                type="checkbox"
                :checked="isAllSelected"
                @change="toggleSelectAll"
                class="w-4 h-4 rounded border-slate-300 text-sky-600 focus:ring-sky-500 cursor-pointer"
                :title="`Chọn tất cả ${ordersList.length} đơn trên trang này`"
              />
            </th>
            <th class="py-3.5 px-4 font-semibold">Mã Đơn</th>
            <th class="py-3.5 px-4 font-semibold">Gói Dịch Vụ</th>
            <th class="py-3.5 px-4 font-semibold">Code Sự Kiện</th>
            <th class="py-3.5 px-4 font-semibold text-center">Tiến Độ Vé Tự Động</th>
            <th class="py-3.5 px-4 font-semibold">Thanh Toán</th>
            <th class="py-3.5 px-4 font-semibold">Thời Gian</th>
            <th class="py-3.5 px-4 font-semibold">Trạng Thái</th>
            <th class="py-3.5 px-6 font-semibold text-right">Thao Tác</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-slate-100 text-slate-700">
          <tr
            v-for="order in ordersList"
            :key="order.id"
            :class="[
              'transition',
              selectedOrderIds.includes(order.id) ? 'bg-sky-50/60' : 'hover:bg-slate-50/50'
            ]"
          >
            <!-- Checkbox từng dòng -->
            <td class="py-4 px-4 text-center">
              <input
                type="checkbox"
                :value="order.id"
                v-model="selectedOrderIds"
                class="w-4 h-4 rounded border-slate-300 text-sky-600 focus:ring-sky-500 cursor-pointer"
              />
            </td>
            <td class="py-4 px-4 font-mono font-medium text-slate-900">
              {{ order.orderCode }}
            </td>
            <td class="py-4 px-4 text-xs font-semibold text-slate-800">
              {{ order.items[0]?.productName || 'Gói Dịch Vụ' }}
            </td>
            <td class="py-4 px-4">
              <div v-if="getEventCode(order)" class="flex items-center gap-1.5">
                <span class="font-mono text-xs font-bold text-sky-800 bg-sky-50 border border-sky-200 px-2 py-0.5 rounded-lg select-all">
                  {{ getEventCode(order) }}
                </span>
                <button
                  @click="copyCode(getEventCode(order))"
                  title="Sao chép Code"
                  class="p-1 text-slate-400 hover:text-sky-600 rounded transition cursor-pointer"
                >
                  <Copy class="w-3.5 h-3.5" />
                </button>
              </div>
              <span v-else class="text-xs text-slate-400 italic">Không có code</span>
            </td>
            <!-- Cột Tiến Độ Vé Thời Gian Thực -->
            <td class="py-4 px-4 text-center">
              <div v-if="order.ticketsTarget && order.ticketsTarget > 0" class="min-w-[120px] max-w-[150px] mx-auto text-left">
                <div class="flex items-center justify-between text-[11px] font-mono mb-1">
                  <span class="font-bold text-sky-700">{{ order.ticketsConfirmed || 0 }}/{{ order.ticketsTarget }} vé</span>
                  <span class="font-semibold text-slate-500">{{ Math.min(100, Math.round(((order.ticketsConfirmed || 0) / order.ticketsTarget) * 100)) }}%</span>
                </div>
                <div class="w-full bg-slate-100 h-2 rounded-full overflow-hidden border border-slate-200">
                  <div
                    :class="[
                      'h-full rounded-full transition-all duration-300',
                      order.status === 'completed' ? 'bg-emerald-500' : 'bg-gradient-to-r from-sky-500 to-indigo-600'
                    ]"
                    :style="{ width: `${Math.min(100, Math.round(((order.ticketsConfirmed || 0) / order.ticketsTarget) * 100))}%` }"
                  ></div>
                </div>
              </div>
              <span v-else-if="order.status === 'completed'" class="text-xs text-emerald-600 font-semibold">
                ✓ 100%
              </span>
              <span v-else class="text-xs text-slate-400">
                —
              </span>
            </td>
            <td class="py-4 px-4 font-bold text-sky-600">
              {{ formatVND(order.finalAmount) }}
            </td>
            <td class="py-4 px-4 text-xs text-slate-400">
              {{ formatDate(order.createdAt) }}
            </td>
            <td class="py-4 px-4">
              <span
                :class="[
                  'px-2.5 py-0.5 rounded-full text-xs font-semibold inline-flex items-center gap-1.5',
                  statusStyles[order.status] || 'bg-slate-100 text-slate-600'
                ]"
              >
                <span class="w-1.5 h-1.5 rounded-full bg-current"></span>
                {{ statusLabels[order.status] || order.status }}
              </span>
            </td>
            <td class="py-4 px-6 text-right space-x-2">
              <!-- Duyệt hoàn thành khi đơn queued/sending/processing -->
              <button
                v-if="['queued', 'sending', 'processing'].includes(order.status) || ((order.buffLikeFeedback || order.gtsDrawFeedback) && order.status === 'failed')"
                @click="openStatusModal(order, 'completed')"
                class="px-2.5 py-1 text-xs font-semibold rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 transition cursor-pointer"
              >
                Hoàn Thành
              </button>

              <!-- Nút Báo Lỗi & Hoàn Tiền Gộp 1 Bước -->
              <button
                v-if="['queued', 'sending', 'processing', 'failed'].includes(order.status)"
                @click="openRefundDirectModal(order)"
                class="px-2.5 py-1 text-xs font-semibold rounded-lg bg-rose-50 text-rose-700 hover:bg-rose-100 transition cursor-pointer"
              >
                Lỗi & Hoàn Tiền
              </button>
              <button v-if="order.canDeleteGts" @click="deleteGtsOrder(order)" :disabled="isSubmitting" class="px-2.5 py-1 text-xs font-semibold rounded-lg bg-slate-100 text-slate-600 hover:bg-rose-100">Xóa GTS</button>
            </td>
          </tr>
        </tbody>
      </table>

      <!-- Thanh Phân Trang Đơn Hàng (server-side) -->
      <AdminPagination
        v-if="totalItems > 0"
        v-model:currentPage="currentPage"
        v-model:pageSize="pageSize"
        :totalItems="totalItems"
      />
    </div>

    <!-- Modal Cập nhật trạng thái đơn lẻ -->
    <div v-if="isModalOpen" class="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4">
      <div class="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden border border-slate-100 animate-in fade-in zoom-in-95 duration-150">
        <div class="p-6 border-b border-slate-100 flex items-center justify-between">
          <h3 class="text-lg font-bold text-slate-800">
            {{ modalAction === 'refund_direct' ? 'Báo Lỗi & Hoàn Tiền Ví Cho Khách' : 'Cập Nhật Trạng Thái Đơn' }}
          </h3>
          <button @click="isModalOpen = false" class="text-slate-400 hover:text-slate-600 font-bold text-lg cursor-pointer">✕</button>
        </div>

        <form @submit.prevent="handleConfirmAction" class="p-6 space-y-4">
          <div class="p-3 bg-slate-50 rounded-xl border border-slate-200 text-xs space-y-1">
            <div class="flex justify-between">
              <span class="text-slate-500">Mã đơn:</span>
              <span class="font-mono font-bold text-slate-800">{{ selectedOrder?.orderCode }}</span>
            </div>
            <div class="flex justify-between">
              <span class="text-slate-500">Tổng tiền đơn:</span>
              <span class="font-bold text-sky-600">{{ formatVND(selectedOrder?.finalAmount ?? 0) }}</span>
            </div>
            <div v-if="modalAction === 'refund_direct'" class="flex justify-between text-rose-600 font-bold pt-1 border-t border-slate-200/60">
              <span>Số tiền sẽ hoàn vào ví khách:</span>
              <span>+{{ formatVND(selectedOrder?.finalAmount ?? 0) }}</span>
            </div>
            <div v-else class="flex justify-between">
              <span class="text-slate-500">Chuyển sang:</span>
              <span class="font-bold text-slate-800 uppercase">{{ targetStatus }}</span>
            </div>
          </div>

          <div v-if="selectedOrder?.gtsDrawFeedback" class="p-3 rounded-xl border border-purple-200 bg-purple-50 text-xs text-purple-900 space-y-3">
            <p class="font-semibold">Đối soát đơn GTS</p>
            <p>Đã ghi nhận {{ selectedOrder.gtsDrawFeedback.done }}/{{ selectedOrder.gtsDrawFeedback.requested }} tài khoản · {{ selectedOrder.gtsDrawFeedback.papers_used }} giấy. PC báo: {{ selectedOrder.gtsDrawFeedback.engine_stopped ? 'đã dừng' : 'chưa xác nhận dừng' }}.</p>
            <p>Web không ra lệnh dừng game. Hãy dừng an toàn/đóng PC của đơn này và kiểm tra không còn lượt đang chạy trước khi xác nhận. Không ghi mật khẩu vào lý do.</p>
            <p v-if="modalAction === 'refund_direct'">Đóng đơn và hoàn <strong>toàn bộ tiền đơn</strong> vào ví khách, không chạy bù. Đơn 0đ sẽ hoàn 0đ. Sau khi đóng mới có thể xóa.</p>
            <p v-else>Chỉ hoàn thành khi đủ toàn bộ tài khoản, PC báo đã dừng và túi cuối sạch. Không tự sửa số tài khoản đã hoàn tất.</p>
            <label class="flex items-start gap-2"><input v-model="gtsEngineStopped" type="checkbox" required /><span>Tôi đã kiểm tra PC của đơn này đã dừng hoàn toàn, không còn lệnh đang chạy/chờ gửi.</span></label>
          </div>
          <div v-if="selectedOrder?.buffLikeFeedback" class="p-3 rounded-xl border border-amber-200 bg-amber-50 text-xs text-amber-900 space-y-3">
            <p class="font-semibold">Đối soát đơn Buff Like</p>
            <p v-if="selectedOrder.buffLikeFeedback.dispatch_provider === 'partner'">Đơn qua API: nếu đối tác đã nhận đơn, hãy hủy tại trang Buff Hot và xác nhận đã dừng trước khi hoàn tiền. Nếu đơn chưa từng được xác nhận, tiến độ 0 và không tồn tại bên đối tác, dùng xác nhận đối soát bên dưới.</p>
            <p v-else>Web không tự dừng engine. Hãy dừng đơn trong engine và kiểm tra kết quả trước khi xác nhận. Không dùng nút “Dừng nhận” để thay cho dừng engine.</p>
            <p>Tiến độ đã ghi nhận: {{ selectedOrder.buffLikeFeedback.done }}/{{ selectedOrder.buffLikeFeedback.requested }} like.</p>
            <label class="block">
              <span class="block mb-1 font-semibold">Số like thực tế đã đối soát</span>
              <input v-model.number="buffConfirmedDone" type="number" required step="1"
                :min="selectedOrder.buffLikeFeedback.done" :max="selectedOrder.buffLikeFeedback.requested"
                class="w-full px-3 py-2 rounded-lg border border-amber-200 bg-white outline-none" />
            </label>
            <p v-if="modalAction === 'refund_direct'">Hoàn <strong>toàn bộ tiền đơn</strong> vào ví khách, không phải hoàn theo số like còn thiếu. Đơn sẽ đóng, không chạy bù.</p>
            <p v-else>Chỉ hoàn thành khi đã đối soát đủ {{ selectedOrder.buffLikeFeedback.requested }} like.</p>
            <label class="flex items-start gap-2 cursor-pointer">
              <input v-model="buffEngineStopped" type="checkbox" required class="mt-0.5" />
              <span v-if="selectedOrder.buffLikeFeedback.dispatch_provider === 'partner'">Tôi đã kiểm tra đơn đã dừng hoặc không tồn tại bên đối tác, không còn lệnh đang chạy/chờ gửi, và xác nhận số like thực tế ở trên.</span>
              <span v-else>Tôi đã kiểm tra engine của đơn này đã dừng, không còn lệnh đang chạy/chờ gửi, và xác nhận số like thực tế ở trên.</span>
            </label>
            <label v-if="canReconcileMissingPartner" class="flex items-start gap-2 cursor-pointer">
              <input v-model="buffPartnerNotFound" type="checkbox" required class="mt-0.5" />
              <span>Tôi đã đối soát đúng tài khoản đối tác và xác nhận không có đơn này, chưa chạy hot. Backend sẽ kiểm tra lại trước khi hoàn toàn bộ tiền; lỗi mạng/API không được coi là đơn không tồn tại.</span>
            </label>
          </div>

          <div>
            <label class="block text-xs font-semibold text-slate-700 mb-1">Lý do thực hiện (tối thiểu 5 ký tự) *</label>
            <textarea
              v-model="actionReason"
              rows="3"
              required
              minlength="5"
              placeholder="Nhập lý do chuyển trạng thái hoặc lý do hoàn tiền..."
              class="w-full px-3.5 py-2 rounded-xl border border-slate-200 focus:border-sky-500 focus:ring-1 focus:ring-sky-500 text-sm outline-none"
            ></textarea>
          </div>

          <div class="pt-4 border-t border-slate-100 flex items-center justify-end gap-3">
            <button
              type="button"
              @click="isModalOpen = false"
              class="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 text-sm hover:bg-slate-50 transition cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="submit"
                :disabled="isSubmitting || actionReason.trim().length < 5 || !buffResolutionValid || !gtsResolutionValid"
              :class="[
                'px-5 py-2 rounded-xl text-white font-medium text-sm transition shadow-sm disabled:opacity-50 flex items-center gap-1.5 cursor-pointer',
                modalAction === 'refund_direct' ? 'bg-rose-600 hover:bg-rose-700' : 'bg-sky-600 hover:bg-sky-700'
              ]"
            >
              <Loader2 v-if="isSubmitting" class="w-4 h-4 animate-spin" />
              <span>{{ modalAction === 'refund_direct' ? 'Xác Nhận Hoàn Tiền Ngay' : 'Xác Nhận Thực Hiện' }}</span>
            </button>
          </div>
        </form>
      </div>
    </div>

    <!-- Modal Cập nhật hàng loạt (Bulk Update Modal) -->
    <div v-if="isBulkModalOpen" class="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4">
      <div class="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden border border-slate-100 animate-in fade-in zoom-in-95 duration-150">
        <div class="p-6 border-b border-slate-100 flex items-center justify-between">
          <h3 class="text-lg font-bold text-slate-800">
            {{ bulkTargetAction === 'refund' ? 'Báo Lỗi & Hoàn Tiền Hàng Loạt' : 'Duyệt Hoàn Thành Hàng Loạt' }}
          </h3>
          <button @click="isBulkModalOpen = false" class="text-slate-400 hover:text-slate-600 font-bold text-lg cursor-pointer">✕</button>
        </div>

        <form @submit.prevent="handleConfirmBulkAction" class="p-6 space-y-4">
          <div :class="['p-3 rounded-xl border text-xs space-y-1', bulkTargetAction === 'refund' ? 'bg-rose-50 border-rose-200 text-rose-900' : 'bg-sky-50 border-sky-200 text-sky-900']">
            <div>Số lượng đơn: <strong class="text-sm font-bold">{{ selectedOrderIds.length }}</strong> đơn</div>
            <div v-if="bulkTargetAction === 'refund'">
              Thao tác: <strong class="font-bold text-rose-600">Đánh dấu Lỗi & Tự động hoàn lại 100% tiền vào ví khách</strong>
            </div>
            <div v-else>
              Trạng thái mới: <strong class="uppercase text-emerald-700 font-bold">Hoàn Thành</strong>
            </div>
          </div>

          <div>
            <label class="block text-xs font-semibold text-slate-700 mb-1">Lý do (tối thiểu 5 ký tự) *</label>
            <textarea
              v-model="bulkActionReason"
              rows="3"
              required
              minlength="5"
              placeholder="VD: Code hết hạn sự kiện, hoàn lại tiền ví cho khách..."
              class="w-full px-3.5 py-2 rounded-xl border border-slate-200 focus:border-sky-500 focus:ring-1 focus:ring-sky-500 text-sm outline-none"
            ></textarea>
          </div>

          <div class="pt-4 border-t border-slate-100 flex items-center justify-end gap-3">
            <button
              type="button"
              @click="isBulkModalOpen = false"
              class="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 text-sm hover:bg-slate-50 transition cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="submit"
              :disabled="isSubmitting || bulkActionReason.trim().length < 5"
              :class="[
                'px-5 py-2 rounded-xl text-white font-medium text-sm transition shadow-sm disabled:opacity-50 flex items-center gap-1.5 cursor-pointer',
                bulkTargetAction === 'refund' ? 'bg-rose-600 hover:bg-rose-700' : 'bg-sky-600 hover:bg-sky-700'
              ]"
            >
              <Loader2 v-if="isSubmitting" class="w-4 h-4 animate-spin" />
              <span>Xác Nhận Cho {{ selectedOrderIds.length }} Đơn</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted, watch } from 'vue'
import { formatVND, formatDate, copyToClipboard } from '@/utils/format'
import { ShoppingCart, RotateCcw, Loader2, Search, Copy, CheckSquare, CheckCircle, Zap, Power, Coins, Tag, Activity, CheckCircle2, AlertTriangle } from 'lucide-vue-next'
import AdminPagination from '@/components/common/AdminPagination.vue'
import { adminService } from '@/services/admin.service'
import { buffLikeService } from '@/services/buff-like.service'
import { gtsDrawService } from '@/services/gts-draw.service'
import { createTableRefresh, reconcileTableRows } from '@/utils/table-refresh'
import { useSocket } from '@/services/socket'
import type { Order, OrderStatus } from '@/types'

const ordersList = ref<Order[]>([])
const isLoading = ref(false)
const isRefreshing = ref(false)
const isSubmitting = ref(false)
const alertMessage = ref('')
const alertType = ref<'success' | 'error'>('success')

// Server-side pagination
const currentPage = ref(1)
const pageSize = ref(20)
const totalItems = ref(0)
const totalPages = ref(0)

// Selection (Checkbox hàng loạt)
const selectedOrderIds = ref<string[]>([])

// Filters (server-side)
const searchQuery = ref('')
const currentStatusFilter = ref<string>('all')

// Debounce search
let searchTimeout: ReturnType<typeof setTimeout> | null = null

// Single Modal state
const isModalOpen = ref(false)
const modalAction = ref<'status' | 'refund_direct'>('status')
const selectedOrder = ref<Order | null>(null)
const targetStatus = ref<string>('completed')
const actionReason = ref('')
const buffConfirmedDone = ref(0)
const buffEngineStopped = ref(false)
const buffPartnerNotFound = ref(false)
const canReconcileMissingPartner = computed(() => {
  const feedback = selectedOrder.value?.buffLikeFeedback
  return modalAction.value === 'refund_direct' && selectedOrder.value?.status === 'queued' &&
    feedback?.dispatch_provider === 'partner' && feedback.engine_stopped === false &&
    feedback.state === 'needs_review' && feedback.done === 0
})
const gtsEngineStopped = ref(false)
const gtsResolutionValid = computed(() => {
  const feedback = selectedOrder.value?.gtsDrawFeedback
  return !feedback || (gtsEngineStopped.value && Number.isInteger(feedback.generation) && Number.isInteger(feedback.reward_seq) &&
    (modalAction.value === 'refund_direct' || (feedback.done === feedback.requested && feedback.engine_stopped && feedback.final_bag_clean)))
})
const buffResolutionValid = computed(() => {
  const feedback = selectedOrder.value?.buffLikeFeedback
  if (!feedback) return true
  return buffEngineStopped.value && (!canReconcileMissingPartner.value || buffPartnerNotFound.value) && Number.isInteger(feedback.generation) &&
    Number.isInteger(buffConfirmedDone.value) && buffConfirmedDone.value >= feedback.done &&
    buffConfirmedDone.value <= feedback.requested &&
    (modalAction.value === 'refund_direct' || buffConfirmedDone.value === feedback.requested)
})

// Bulk Modal state
const isBulkModalOpen = ref(false)
const bulkTargetAction = ref<'completed' | 'refund'>('completed')
const bulkActionReason = ref('')

const statusLabels: Record<OrderStatus, string> = {
  queued: 'Chờ xử lý',
  sending: 'Đang gửi đối tác',
  processing: 'Đang xử lý',
  completed: 'Hoàn thành',
  failed: 'Lỗi / Thất bại',
  refunded: 'Đã hoàn tiền',
  cancelled: 'Đã hủy',
}

const statusStyles: Record<OrderStatus, string> = {
  queued: 'bg-amber-50 text-amber-700',
  sending: 'bg-blue-50 text-blue-700',
  processing: 'bg-sky-50 text-sky-700',
  completed: 'bg-emerald-50 text-emerald-700',
  failed: 'bg-rose-50 text-rose-700',
  refunded: 'bg-purple-50 text-purple-700',
  cancelled: 'bg-slate-100 text-slate-600',
}

// Map filter tabs to server-side status params
const statusFilterMap: Record<string, string | undefined> = {
  all: undefined,
  pending_group: 'queued,sending,processing',
  completed: 'completed',
  refunded_group: 'refunded,failed',
}

const filterTabs = computed(() => [
  { label: 'Tất cả', value: 'all' },
  { label: 'Chờ xử lý', value: 'pending_group' },
  { label: 'Hoàn thành', value: 'completed' },
  { label: 'Đã hoàn tiền / Lỗi', value: 'refunded_group' },
])

// Quản lý checkbox Select All (theo trang hiện tại)
const isAllSelected = computed(() => {
  if (ordersList.value.length === 0) return false
  return ordersList.value.every(o => selectedOrderIds.value.includes(o.id))
})

const toggleSelectAll = (e: Event) => {
  const checked = (e.target as HTMLInputElement).checked
  if (checked) {
    const pageIds = ordersList.value.map(o => o.id)
    selectedOrderIds.value = Array.from(new Set([...selectedOrderIds.value, ...pageIds]))
  } else {
    const pageIds = ordersList.value.map(o => o.id)
    selectedOrderIds.value = selectedOrderIds.value.filter(id => !pageIds.includes(id))
  }
}

const clearSelection = () => {
  selectedOrderIds.value = []
}

const getEventCode = (order: Order): string => {
  if (!order.items || order.items.length === 0) return ''
  for (const item of order.items) {
    let inp = item.inputs || (item as any).customerInput || (item as any).customer_input
    if (typeof inp === 'string') {
      try {
        inp = JSON.parse(inp)
      } catch {}
    }
    if (inp && typeof inp === 'object') {
      if (inp.accountId) return String(inp.accountId)
      if (inp.code) return String(inp.code)
      if (inp.eventCode) return String(inp.eventCode)
      const firstVal = Object.values(inp)[0]
      if (firstVal && typeof firstVal !== 'object') return String(firstVal)
    } else if (typeof inp === 'string' && inp) {
      return inp
    }
  }
  return ''
}

const copyCode = async (codeStr: string) => {
  if (!codeStr) return
  await copyToClipboard(codeStr)
  showAlert(`Đã sao chép Code Sự Kiện: ${codeStr}`)
}

const showAlert = (msg: string, type: 'success' | 'error' = 'success') => {
  alertMessage.value = msg
  alertType.value = type
  setTimeout(() => {
    if (alertMessage.value === msg) alertMessage.value = ''
  }, 4000)
}

const ordersRefresh = createTableRefresh({
  fetch: () => {
    const params: Record<string, any> = {
      page: currentPage.value,
      limit: pageSize.value,
    }
    const statusParam = statusFilterMap[currentStatusFilter.value]
    if (statusParam) params.status = statusParam
    if (searchQuery.value.trim()) params.search = searchQuery.value.trim()

    return adminService.getOrders(params)
  },
  apply: (result) => {
    ordersList.value = reconcileTableRows(ordersList.value, result.data)
    totalItems.value = result.pagination.total
    totalPages.value = result.pagination.totalPages
  },
  onError: (err: any) => {
    showAlert('Không thể tải danh sách đơn hàng: ' + (err.message || ''), 'error')
  },
  onBusy: (busy, showLoading) => {
    isRefreshing.value = busy
    isLoading.value = showLoading
  },
})

const loadOrders = (options: { silent?: boolean } = {}) => ordersRefresh.run(options.silent)

const refreshOrdersInBackground = () => {
  if (!isRefreshing.value && !isSubmitting.value) void loadOrders({ silent: true })
}

// Khi đổi filter hoặc page size -> reset về trang 1 và load lại
watch(currentStatusFilter, () => {
  currentPage.value = 1
  clearSelection()
  loadOrders()
})

watch(pageSize, () => {
  currentPage.value = 1
  loadOrders()
})

watch(currentPage, () => {
  loadOrders()
})

// Debounce search: đợi 400ms sau khi user ngừng gõ
watch(searchQuery, () => {
  if (searchTimeout) clearTimeout(searchTimeout)
  searchTimeout = setTimeout(() => {
    currentPage.value = 1
    loadOrders()
  }, 400)
})

// ChungSuc Provider State
const csProvider = ref<any>(null)
const csPartnerInfo = ref<any>(null)
const csWorkersCount = ref(0)
const currentDispatchMode = ref<'auto' | 'pc_only' | 'api_only'>('auto')
const isTogglingCS = ref(false)
const isLoadingCS = ref(false)
const isChangingMode = ref(false)

const modeOptions = [
  { value: 'auto' as const, label: 'Tự động (Ưu tiên PC)', icon: '⚡' },
  { value: 'pc_only' as const, label: 'Chỉ PC Worker', icon: '💻' },
  { value: 'api_only' as const, label: 'Chỉ API Đối Tác', icon: '🌐' },
]

const dispatchModeDescriptions: Record<string, string> = {
  auto: 'Ưu tiên gửi về PC Worker, nếu PC tắt tự động chuyển sang API bên thứ 3',
  pc_only: 'Chỉ gửi về tool PC (tiết kiệm Xu, đơn tự chờ khi PC chưa bật tool)',
  api_only: 'Chỉ gửi qua API đối tác (chungsuc.io.vn, trừ Xu trực tiếp)',
}

let isRefreshingCS = false
const loadChungSucStatus = async (options: { silent?: boolean } = {}) => {
  if (isRefreshingCS) return
  isRefreshingCS = true
  if (!options.silent) isLoadingCS.value = true
  try {
    const data = await adminService.getChungSucProvider()
    csProvider.value = data.provider
    csPartnerInfo.value = data.partnerInfo
    csWorkersCount.value = data.workers?.count ?? 0
    if (data.provider?.dispatchMode) {
      currentDispatchMode.value = data.provider.dispatchMode
    }
  } catch (err) {
    console.warn('Lỗi lấy thông tin ChungSuc:', err)
  } finally {
    isRefreshingCS = false
    isLoadingCS.value = false
  }
}

const toggleChungSuc = async () => {
  isTogglingCS.value = true
  try {
    const res = await adminService.toggleChungSucProvider()
    csProvider.value = res.provider
    showAlert(res.message, 'success')
    // Cập nhật lại số dư ví nếu vừa bật
    loadChungSucStatus()
  } catch (err: any) {
    showAlert('Không thể đổi trạng thái cổng Chung Sức: ' + (err.message || ''), 'error')
  } finally {
    isTogglingCS.value = false
  }
}

const setDispatchMode = async (mode: 'auto' | 'pc_only' | 'api_only') => {
  if (currentDispatchMode.value === mode) return
  isChangingMode.value = true
  try {
    const res = await adminService.updateChungSucMode(mode)
    currentDispatchMode.value = mode
    showAlert(res.message || 'Đã đổi chế độ điều phối thành công', 'success')
  } catch (err: any) {
    showAlert('Không thể đổi chế độ điều phối: ' + (err.message || ''), 'error')
  } finally {
    isChangingMode.value = false
  }
}

// WebSocket realtime order updates
const { subscribeAllOrders, onOrderProgress } = useSocket()

let adminOrdersPollTimer: any = null

onMounted(() => {
  loadOrders()
  loadChungSucStatus()
  subscribeAllOrders()

  // Realtime update order progress in table
  onOrderProgress((data) => {
    const targetOrder = ordersList.value.find(o => o.orderCode === data.orderCode)
    if (targetOrder) {
      targetOrder.status = data.status as OrderStatus
      targetOrder.ticketsTarget = data.ticketsTarget
      targetOrder.ticketsConfirmed = data.ticketsConfirmed
      targetOrder.completedRequests = data.completedRequests
    }
  })

  // Polling dự phòng mỗi 10 giây nếu có đơn đang chạy
  adminOrdersPollTimer = setInterval(() => {
    const hasRunning = ordersList.value.some(o => ['queued', 'sending', 'processing'].includes(o.status))
    if (hasRunning && !isSubmitting.value) {
      refreshOrdersInBackground()
      void loadChungSucStatus({ silent: true })
    }
  }, 10000)
})

onUnmounted(() => {
  if (adminOrdersPollTimer) clearInterval(adminOrdersPollTimer)
  if (searchTimeout) clearTimeout(searchTimeout)
  ordersRefresh.cancel()
})

const prepareOrderAction = async (order: Order): Promise<boolean> => {
  buffEngineStopped.value = false
  buffPartnerNotFound.value = false
  gtsEngineStopped.value = false
  try {
    // Refresh progress + fencing generation before operator reconciliation.
    selectedOrder.value = order.buffLikeFeedback || order.gtsDrawFeedback || order.items.some(item => ['buff_like','gts_draw'].includes(item.inputs?.productType))
      ? await adminService.getOrderById(order.id) : order
    buffConfirmedDone.value = selectedOrder.value.buffLikeFeedback?.done ?? 0
    if (selectedOrder.value.buffLikeFeedback && !Number.isInteger(selectedOrder.value.buffLikeFeedback.generation)) {
      throw new Error('Backend cần cập nhật chức năng đối soát Buff Like trước khi hoàn thành/hoàn tiền.')
    }
    if (order.items.some(item => item.inputs?.productType === 'gts_draw') && !selectedOrder.value.gtsDrawFeedback) throw new Error('Backend chưa có chức năng đối soát GTS; không dùng luồng xử lý chung.')
    return true
  } catch (err: any) {
    showAlert(err.message || 'Không tải được đơn để đối soát', 'error')
    return false
  }
}

const openStatusModal = async (order: Order, status: string) => {
  if (!await prepareOrderAction(order)) return
  modalAction.value = 'status'
  targetStatus.value = status
  actionReason.value = status === 'completed' ? 'Admin xác nhận đã hoàn tất dịch vụ' : 'Dịch vụ gặp sự cố không thể xử lý'
  isModalOpen.value = true
}

const openRefundDirectModal = async (order: Order) => {
  if (!await prepareOrderAction(order)) return
  modalAction.value = 'refund_direct'
  actionReason.value = selectedOrder.value?.gtsDrawFeedback
    ? 'Đã đối soát và dừng PC GTS, đóng đơn và hoàn toàn bộ tiền vào ví khách'
    : canReconcileMissingPartner.value
    ? 'Đã đối soát đúng tài khoản đối tác: không có đơn, chưa chạy hot; đóng đơn và hoàn toàn bộ tiền vào ví khách'
    : selectedOrder.value?.buffLikeFeedback?.dispatch_provider === 'partner'
    ? 'Đã đối soát và xác nhận đơn đối tác đã dừng, hoàn toàn bộ tiền vào ví khách'
    : selectedOrder.value?.buffLikeFeedback
    ? 'Đã đối soát và dừng engine Buff Like, hoàn toàn bộ tiền vào ví khách'
    : 'Code sự kiện không hợp lệ hoặc hết hạn, hoàn tiền vào ví'
  isModalOpen.value = true
}

const handleConfirmAction = async () => {
  if (!selectedOrder.value || isSubmitting.value || !buffResolutionValid.value || !gtsResolutionValid.value) return
  isSubmitting.value = true
  try {
    if (selectedOrder.value.gtsDrawFeedback) {
      const action = modalAction.value === 'refund_direct' ? 'refunded' : 'completed'
      await gtsDrawService.resolveOrder(selectedOrder.value.id, { action, generation: selectedOrder.value.gtsDrawFeedback.generation,
        rewardSeq: selectedOrder.value.gtsDrawFeedback.reward_seq, oldEngineStopped: true, reason: actionReason.value.trim() })
      showAlert(action === 'refunded' ? `Đã đóng đơn GTS và hoàn ${formatVND(selectedOrder.value.finalAmount)} vào ví khách.` : 'Đã hoàn thành đơn GTS đủ tài khoản.')
    } else if (selectedOrder.value.buffLikeFeedback) {
      const action = modalAction.value === 'refund_direct' ? 'refunded' : 'completed'
      await buffLikeService.resolveOrder(selectedOrder.value.id, {
        action, generation: selectedOrder.value.buffLikeFeedback.generation!,
        confirmedDone: buffConfirmedDone.value, oldEngineStopped: true, reason: actionReason.value.trim(),
        ...(canReconcileMissingPartner.value && buffPartnerNotFound.value ? { partnerNotFoundConfirmed: true as const } : {}),
      })
      showAlert(action === 'refunded'
        ? `Đã đóng đơn và hoàn ${formatVND(selectedOrder.value.finalAmount)} vào ví khách!`
        : `Đã đối soát và hoàn thành đơn #${selectedOrder.value.orderCode}!`)
    } else if (modalAction.value === 'status') {
      await adminService.updateOrderStatus(selectedOrder.value.id, targetStatus.value, actionReason.value.trim())
      showAlert(`Đã cập nhật trạng thái đơn #${selectedOrder.value.orderCode} thành ${targetStatus.value}!`)
    } else if (modalAction.value === 'refund_direct') {
      // Báo lỗi và hoàn tiền luôn trong 1 quy trình:
      // Nếu đơn chưa là failed thì chuyển failed trước rồi refund ngay
      if (selectedOrder.value.status !== 'failed') {
        await adminService.updateOrderStatus(selectedOrder.value.id, 'failed', actionReason.value.trim())
      }
      await adminService.refundOrder(selectedOrder.value.id, actionReason.value.trim())
      showAlert(`Đã báo lỗi và hoàn ${formatVND(selectedOrder.value.finalAmount)} vào ví khách thành công!`)
    }
    isModalOpen.value = false
    await loadOrders({ silent: true })
  } catch (err: any) {
    const msg = err.response?.data?.error?.message || err.message || 'Lỗi xử lý đơn'
    showAlert(msg, 'error')
  } finally {
    isSubmitting.value = false
  }
}

// Bulk Action handlers
const deleteGtsOrder = async (order: Order) => {
  if (isSubmitting.value || !window.confirm(`Xóa đơn ${order.orderCode} đã đóng? Chỉ ẩn đơn, không hoàn tiền thêm và không xóa journal PC.`)) return
  isSubmitting.value = true
  try { await gtsDrawService.deleteOrder(order.id); showAlert('Đã xóa đơn GTS khỏi danh sách.'); await loadOrders({ silent: true }) }
  catch (error: any) { showAlert(error.response?.data?.error?.message || 'Không xóa được đơn GTS.', 'error') }
  finally { isSubmitting.value = false }
}
const openBulkStatusModal = (action: 'completed' | 'refund') => {
  if (selectedOrderIds.value.length === 0) return
  if (ordersList.value.some(order => selectedOrderIds.value.includes(order.id) && order.gtsDrawFeedback)) {
    showAlert('Đơn GTS cần đối soát riêng từng đơn; dùng nút trên từng dòng, không xử lý hàng loạt.', 'error')
    return
  }
  if (ordersList.value.some(order => selectedOrderIds.value.includes(order.id) && order.buffLikeFeedback)) {
    showAlert('Đơn Buff Like cần đối soát riêng từng đơn. Bỏ chọn đơn Buff Like và dùng nút Hoàn thành / Lỗi & Hoàn tiền trên từng dòng.', 'error')
    return
  }
  bulkTargetAction.value = action
  bulkActionReason.value = action === 'completed' ? 'Admin duyệt hoàn thành hàng loạt' : 'Code lỗi hoặc hết hạn, hoàn tiền hàng loạt'
  isBulkModalOpen.value = true
}

const handleConfirmBulkAction = async () => {
  isSubmitting.value = true
  const ids = [...selectedOrderIds.value]
  const reason = bulkActionReason.value.trim()

  try {
    if (bulkTargetAction.value === 'completed') {
      // 1 request duy nhất cập nhật hàng loạt thành completed
      const res = await adminService.updateBatchOrderStatus(ids, 'completed', reason)
      showAlert(`Đã duyệt hoàn thành siêu tốc ${res.updatedCount || ids.length} đơn hàng!`)
    } else if (bulkTargetAction.value === 'refund') {
      // Báo lỗi và hoàn tiền luôn cho các đơn đã chọn
      // Bước 1: Chuyển toàn bộ sang failed bằng 1 batch request
      await adminService.updateBatchOrderStatus(ids, 'failed', reason)

      // Bước 2: Hoàn tiền ví song song cho các đơn đó
      await Promise.allSettled(ids.map(id => adminService.refundOrder(id, reason)))
      showAlert(`Đã báo lỗi và tự động hoàn tiền ví cho tất cả ${ids.length} đơn hàng thành công!`)
    }

    isBulkModalOpen.value = false
    clearSelection()
    await loadOrders({ silent: true })
  } catch (err: any) {
    const msg = err.response?.data?.error?.message || err.message || 'Lỗi xử lý hàng loạt'
    showAlert(msg, 'error')
  } finally {
    isSubmitting.value = false
  }
}
</script>
