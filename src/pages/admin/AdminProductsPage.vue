<template>
  <div class="space-y-6">
    <div class="flex items-center justify-between">
      <div>
        <h1 class="text-2xl font-bold text-slate-800">Quản Lý Gói Dịch Vụ</h1>
        <p class="text-sm text-slate-500">Cấu hình danh sách sản phẩm và hiển thị trực tiếp lên hệ thống</p>
      </div>

      <button
        @click="openCreateModal"
        class="flex items-center gap-2 bg-sky-600 hover:bg-sky-700 text-white font-medium text-sm px-4 py-2.5 rounded-xl shadow-xs transition"
      >
        <Plus class="w-4 h-4" /> Thêm Gói Mới
      </button>
    </div>

    <!-- Error/Notice Alert -->
    <div v-if="alertMessage" :class="['p-4 rounded-xl text-sm flex items-center justify-between', alertType === 'error' ? 'bg-rose-50 text-rose-700 border border-rose-200' : 'bg-emerald-50 text-emerald-700 border border-emerald-200']">
      <span>{{ alertMessage }}</span>
      <button @click="alertMessage = ''" class="font-bold ml-4">✕</button>
    </div>

    <!-- Loading -->
    <div v-if="isLoading" class="p-12 text-center text-slate-400 bg-white rounded-2xl border border-slate-200">
      <Loader2 class="w-8 h-8 animate-spin mx-auto mb-2 text-sky-500" />
      <span>Đang tải danh sách gói từ Database...</span>
    </div>

    <!-- Product Table -->
    <div v-else class="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
      <div v-if="products.length === 0" class="p-12 text-center text-slate-400">
        <Package class="w-12 h-12 mx-auto mb-3 text-slate-300 stroke-[1.2]" />
        <p class="font-medium text-slate-600">Chưa có gói dịch vụ nào trong Database</p>
        <p class="text-xs text-slate-400 mt-1">Bấm nút "Thêm Gói Mới" ở trên để tạo dịch vụ đầu tiên!</p>
      </div>

      <table v-else class="w-full text-left text-sm">
        <thead class="bg-slate-50 text-slate-500 text-xs border-b border-slate-100">
          <tr>
            <th class="py-3 px-6 font-semibold">Tên Gói</th>
            <th class="py-3 px-6 font-semibold">Slug</th>
            <th class="py-3 px-6 font-semibold text-center">Loại / Cấu Hình</th>
            <th class="py-3 px-6 font-semibold">Giá Bán</th>
            <th class="py-3 px-6 font-semibold">Giá Gốc</th>
            <th class="py-3 px-6 font-semibold">Trạng Thái</th>
            <th class="py-3 px-6 font-semibold text-right">Thao Tác</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-slate-100 text-slate-700">
          <tr v-for="item in products" :key="item.id" class="hover:bg-slate-50/50 transition">
            <td class="py-4 px-6 font-medium text-slate-900">
              {{ item.name }}
              <span v-if="item.description" class="block text-xs text-slate-400 font-normal truncate max-w-xs">{{ item.description }}</span>
            </td>
            <td class="py-4 px-6 font-mono text-xs text-slate-500">{{ item.slug }}</td>
            <td class="py-4 px-6 text-center">
              <span v-if="item.productType === 'gts_draw'" class="inline-flex px-2.5 py-0.5 rounded-full text-xs font-bold bg-purple-50 text-purple-700 border border-purple-200">Vẽ hết GTS / tài khoản</span>
              <span v-else-if="item.productType === 'group_chest_open'" class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-purple-50 text-purple-700 border border-purple-200">
                🐉 Mở rương
              </span>
              <span v-else-if="item.productType === 'buff_like'" class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-orange-50 text-orange-700 border border-orange-200">
                ♥ {{ item.likesPerItem }} like / gói
              </span>
              <span v-else class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-sky-50 text-sky-700 border border-sky-200">
                ⚡ {{ item.requestsPerItem || 1 }} lượt
                <span class="text-[10px] text-slate-400 font-normal">({{ (item.requestsPerItem || 1) * 38 }} vé)</span>
              </span>
            </td>
            <td class="py-4 px-6 font-semibold text-sky-600">{{ formatVND(item.price) }}</td>
            <td class="py-4 px-6 text-xs text-slate-400">
              {{ item.originalPrice > item.price ? formatVND(item.originalPrice) : '-' }}
            </td>
            <td class="py-4 px-6">
              <span
                :class="[
                  'px-2.5 py-0.5 rounded-full text-xs font-semibold inline-flex items-center gap-1.5',
                  item.status === 'active' ? 'bg-emerald-50 text-emerald-600' : 'bg-slate-100 text-slate-500'
                ]"
              >
                <span :class="['w-1.5 h-1.5 rounded-full', item.status === 'active' ? 'bg-emerald-500' : 'bg-slate-400']"></span>
                {{ item.status === 'active' ? 'Hoạt động' : 'Tạm tắt' }}
              </span>
            </td>
            <td class="py-4 px-6 text-right space-x-3">
              <button @click="openEditModal(item)" class="text-xs text-sky-600 font-medium hover:underline">
                Sửa
              </button>
              <button
                v-if="item.status === 'active'"
                @click="toggleDeactivate(item)"
                class="text-xs text-rose-600 font-medium hover:underline"
              >
                Tắt
              </button>
              <button
                v-else
                @click="toggleActivate(item)"
                class="text-xs text-emerald-600 font-medium hover:underline"
              >
                Bật lại
              </button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- Create / Edit Modal -->
    <div v-if="isModalOpen" class="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4">
      <div class="bg-white rounded-2xl shadow-xl w-full max-w-lg overflow-hidden border border-slate-100 animate-in fade-in zoom-in-95 duration-150">
        <div class="p-6 border-b border-slate-100 flex items-center justify-between">
          <h3 class="text-lg font-bold text-slate-800">
            {{ isEditing ? 'Chỉnh Sửa Gói Dịch Vụ' : 'Thêm Gói Dịch Vụ Mới' }}
          </h3>
          <button @click="isModalOpen = false" class="text-slate-400 hover:text-slate-600 font-bold text-lg">✕</button>
        </div>

        <form @submit.prevent="handleSaveProduct" class="p-6 space-y-4 max-h-[75vh] overflow-y-auto">
          <div>
            <label class="block text-xs font-semibold text-slate-700 mb-1">Tên gói dịch vụ *</label>
            <input
              v-model="form.name"
              type="text"
              required
              @input="onNameChange"
              placeholder="VD: Gói Cơ Bản 100K"
              class="w-full px-3.5 py-2 rounded-xl border border-slate-200 focus:border-sky-500 focus:ring-1 focus:ring-sky-500 text-sm outline-none"
            />
          </div>

          <div>
            <label class="block text-xs font-semibold text-slate-700 mb-1">Slug (Đường dẫn tĩnh, không dấu) *</label>
            <input
              v-model="form.slug"
              type="text"
              required
              pattern="^[a-z0-9-]+$"
              placeholder="VD: csuc-co-ban-100k"
              class="w-full px-3.5 py-2 rounded-xl border border-slate-200 focus:border-sky-500 focus:ring-1 focus:ring-sky-500 text-sm outline-none font-mono"
            />
          </div>

          <div class="grid grid-cols-2 gap-4">
            <div>
              <label class="block text-xs font-semibold text-slate-700 mb-1">Giá bán (VNĐ) *</label>
              <input
                v-model.number="form.salePriceAmount"
                type="number"
                step="any"
                required
                placeholder="VD: 99000"
                class="w-full px-3.5 py-2 rounded-xl border border-slate-200 focus:border-sky-500 focus:ring-1 focus:ring-sky-500 text-sm outline-none"
              />
            </div>
            <div>
              <label class="block text-xs font-semibold text-slate-700 mb-1">Giá gốc (VNĐ) *</label>
              <input
                v-model.number="form.priceAmount"
                type="number"
                step="any"
                required
                placeholder="VD: 120000"
                class="w-full px-3.5 py-2 rounded-xl border border-slate-200 focus:border-sky-500 focus:ring-1 focus:ring-sky-500 text-sm outline-none"
              />
            </div>
          </div>

          <div>
            <label class="block text-xs font-semibold text-slate-700 mb-1">Loại dịch vụ *</label>
            <div class="grid grid-cols-2 gap-3">
              <label :class="['flex items-center gap-2 p-3 rounded-xl border cursor-pointer text-xs font-bold', selectedProductType === 'gts_draw' ? 'bg-purple-50 border-purple-400 text-purple-800' : 'border-slate-200 text-slate-600']">
                <input type="radio" value="gts_draw" v-model="selectedProductType" class="hidden" />Vẽ GTS (PC) · giá / tài khoản
              </label>
              <label :class="['flex items-center gap-2 p-3 rounded-xl border cursor-pointer text-xs font-bold transition', selectedProductType === 'buff_like' ? 'bg-orange-50 border-orange-400 text-orange-800' : 'bg-slate-50 border-slate-200 text-slate-600']">
                <input type="radio" value="buff_like" v-model="selectedProductType" class="hidden" />
                <span>♥ AutoBuff độ hot (PC)</span>
              </label>
              <label :class="['flex items-center gap-2 p-3 rounded-xl border cursor-pointer text-xs font-bold transition', selectedProductType === 'chungsuc' ? 'bg-sky-50 border-sky-400 text-sky-800' : 'bg-slate-50 border-slate-200 text-slate-600']">
                <input type="radio" value="chungsuc" v-model="selectedProductType" class="hidden" />
                <span>⚡ Chung Sức (Code sự kiện)</span>
              </label>
              <label :class="['flex items-center gap-2 p-3 rounded-xl border cursor-pointer text-xs font-bold transition', selectedProductType === 'group_chest_open' ? 'bg-purple-50 border-purple-400 text-purple-800' : 'bg-slate-50 border-slate-200 text-slate-600']">
                <input type="radio" value="group_chest_open" v-model="selectedProductType" class="hidden" />
                <span>🐉 Mở Rương (Tool PC)</span>
              </label>
            </div>
          </div>

          <!-- Cấu hình số request API gửi tự động cho Chung Sức -->
          <div v-if="selectedProductType === 'chungsuc'" class="p-3.5 bg-sky-50/70 border border-sky-100 rounded-xl space-y-1.5">
            <div class="flex items-center justify-between">
              <label class="block text-xs font-bold text-sky-900">
                ⚡ Số request API tự động cho gói này *
              </label>
              <span class="text-xs font-mono font-bold text-sky-700">
                = {{ requestsPerItemInput * 38 }} vé
              </span>
            </div>
            <input
              v-model.number="requestsPerItemInput"
              type="number"
              min="1"
              required
              class="w-full px-3.5 py-2 rounded-xl border border-sky-200 bg-white focus:border-sky-500 focus:ring-1 focus:ring-sky-500 text-sm outline-none font-bold text-slate-800"
            />
            <p class="text-[11px] text-slate-500">
              Không giới hạn số lượt (Mặc định là <strong>1</strong> = 38 vé. Nhập <strong>8</strong> = 304 vé, <strong>16</strong> = 608 vé...).
            </p>
          </div>

          <!-- Thông tin cho Mở rương -->
          <div v-else-if="selectedProductType === 'gts_draw'" class="p-3.5 bg-purple-50 border border-purple-100 rounded-xl space-y-2">
            <p class="text-sm font-bold">Giá gốc / giá bán ở trên là giá cho 1 tài khoản.</p>
            <p class="text-xs">PC vẽ hết GTS có sẵn đầu phiên. Không giới hạn giấy theo gói. GS chưa hỗ trợ.</p>
            <label class="block text-xs">Số tài khoản tối đa / đơn (1–100)<input v-model.number="maxGtsAccounts" type="number" min="1" max="100" step="1" required class="w-full border rounded-xl p-2 mt-1" /></label>
          </div>
          <div v-else-if="selectedProductType === 'buff_like'" class="p-3.5 bg-orange-50 border border-orange-100 rounded-xl space-y-2">
            <label for="likes-per-package" class="block text-xs font-bold text-orange-900">Số like mỗi gói</label>
            <input id="likes-per-package" v-model.number="likesPerItemInput" type="number" min="1" max="1000000" step="1" required class="w-full border border-orange-200 rounded-xl p-2 bg-white" />
            <label for="max-buff-packages" class="block text-xs font-bold text-orange-900">Số gói tối đa mỗi đơn</label>
            <input id="max-buff-packages" v-model.number="maxBuffPackages" type="number" min="1" :max="Math.min(10000, Math.floor(1000000 / (likesPerItemInput || 1)))" step="1" required class="w-full border border-orange-200 rounded-xl p-2 bg-white" />
            <p class="text-xs text-slate-600">Giá bán là giá một gói. Tổng like = số gói × like mỗi gói, tối đa 1.000.000 like / đơn. Khách nhập tên nhân vật tại /buff-like; backend chuyển đơn đến PC.</p>
          </div>
          <div v-else class="p-3.5 bg-purple-50/70 border border-purple-100 rounded-xl space-y-1.5">
            <div class="flex items-center justify-between">
              <label class="block text-xs font-bold text-purple-900">
                🐉 Mở rương tự động qua Tool PC
              </label>
            </div>
            <p class="text-[11px] text-slate-600">
              Khách hàng nhập danh sách tài khoản theo cú pháp <code class="bg-white px-1.5 py-0.5 rounded font-mono text-purple-700 border border-purple-200">user|pass</code> hoặc <code class="bg-white px-1.5 py-0.5 rounded font-mono text-purple-700 border border-purple-200">user:pass</code>. Hệ thống sẽ tự động dispatch tới Tool PC mở rương và cập nhật tiến độ trực tiếp.
            </p>
          </div>

          <div>
            <label class="block text-xs font-semibold text-slate-700 mb-1">Mô tả gói</label>
            <textarea
              v-model="form.description"
              rows="3"
              placeholder="Nhập thông tin giới thiệu gói..."
              class="w-full px-3.5 py-2 rounded-xl border border-slate-200 focus:border-sky-500 focus:ring-1 focus:ring-sky-500 text-sm outline-none"
            ></textarea>
          </div>

          <div class="flex items-center gap-2 pt-2">
            <input
              type="checkbox"
              id="isActive"
              v-model="form.isActive"
              class="rounded border-slate-300 text-sky-600 focus:ring-sky-500 w-4 h-4"
            />
            <label for="isActive" class="text-xs font-medium text-slate-700">Kích hoạt hiển thị cho khách mua ngay</label>
          </div>

          <div class="pt-4 border-t border-slate-100 flex items-center justify-end gap-3">
            <button
              type="button"
              @click="isModalOpen = false"
              class="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 text-sm hover:bg-slate-50 transition"
            >
              Hủy
            </button>
            <button
              type="submit"
              :disabled="isSubmitting"
              class="px-5 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-medium text-sm transition shadow-sm disabled:opacity-50 flex items-center gap-1.5"
            >
              <Loader2 v-if="isSubmitting" class="w-4 h-4 animate-spin" />
              <span>{{ isEditing ? 'Lưu Thay Đổi' : 'Tạo Gói Mới' }}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { formatVND } from '@/utils/format'
import { Plus, Package, Loader2 } from 'lucide-vue-next'
import { adminService, type UpsertProductDTO } from '@/services/admin.service'
import type { Product } from '@/types'

const products = ref<Product[]>([])
const isLoading = ref(false)
const isSubmitting = ref(false)
const isModalOpen = ref(false)
const isEditing = ref(false)
const currentEditId = ref<string | null>(null)
const requestsPerItemInput = ref<number>(1)
const selectedProductType = ref<'chungsuc' | 'group_chest_open' | 'buff_like' | 'gts_draw'>('chungsuc')
const maxGtsAccounts = ref(100)
const likesPerItemInput = ref(100)
const maxBuffPackages = ref(10000)

const alertMessage = ref('')
const alertType = ref<'success' | 'error'>('success')

const form = ref<UpsertProductDTO>({
  name: '',
  slug: '',
  description: '',
  priceAmount: 100000,
  salePriceAmount: 90000,
  isActive: true,
  inputSchema: {
    accountId: { label: 'Code Sự kiện', type: 'text', required: true }
  }
})

const fetchProducts = async () => {
  isLoading.value = true
  try {
    products.value = await adminService.getProducts()
  } catch (err: any) {
    showAlert('Không thể tải danh sách sản phẩm từ backend: ' + (err.message || ''), 'error')
  } finally {
    isLoading.value = false
  }
}

onMounted(() => {
  fetchProducts()
})

const showAlert = (msg: string, type: 'success' | 'error' = 'success') => {
  alertMessage.value = msg
  alertType.value = type
  setTimeout(() => {
    if (alertMessage.value === msg) alertMessage.value = ''
  }, 4000)
}

const onNameChange = () => {
  if (!isEditing.value) {
    // Tự sinh slug từ tên
    form.value.slug = form.value.name
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
  }
}

const openCreateModal = () => {
  isEditing.value = false
  currentEditId.value = null
  requestsPerItemInput.value = 1
  likesPerItemInput.value = 100
  maxBuffPackages.value = 10000
  selectedProductType.value = 'chungsuc'
  form.value = {
    name: '',
    slug: '',
    description: '',
    priceAmount: 100000,
    salePriceAmount: 90000,
    isActive: true,
    inputSchema: {
      accountId: { label: 'Code Sự kiện', type: 'text', required: true },
      requestsPerItem: 1,
    }
  }
  isModalOpen.value = true
}

const openEditModal = (item: Product) => {
  isEditing.value = true
  currentEditId.value = item.id
  requestsPerItemInput.value = item.requestsPerItem || 1
  selectedProductType.value = item.productType === 'gts_draw' ? 'gts_draw' : item.productType === 'buff_like' ? 'buff_like' : item.productType === 'group_chest_open' ? 'group_chest_open' : 'chungsuc'
  maxGtsAccounts.value = item.maxQuantity || 100
  likesPerItemInput.value = item.likesPerItem || 100
  maxBuffPackages.value = item.maxQuantity || 1
  form.value = {
    name: item.name,
    slug: item.slug,
    description: item.description || '',
    priceAmount: item.originalPrice,
    salePriceAmount: item.price,
    isActive: item.status === 'active',
    minQuantity: item.minQuantity,
    maxQuantity: item.maxQuantity,
    inputSchema: item.productType === 'group_chest_open'
      ? { productType: 'group_chest_open', required: ['accounts'], maxAccounts: 100 }
      : { accountId: { label: 'Code Sự kiện', type: 'text', required: true }, requestsPerItem: requestsPerItemInput.value }
  }
  isModalOpen.value = true
}

const handleSaveProduct = async () => {
  if (isSubmitting.value) return
  if (selectedProductType.value === 'gts_draw') {
    if (!Number.isSafeInteger(maxGtsAccounts.value) || maxGtsAccounts.value < 1 || maxGtsAccounts.value > 100) {
      showAlert('Giới hạn từ 1 đến 100 tài khoản / đơn.', 'error'); return
    }
    form.value.inputSchema = { productType: 'gts_draw', billingUnit: 'account', drawMode: 'all_initial_papers' }
    form.value.minQuantity = 1
    form.value.maxQuantity = maxGtsAccounts.value
  } else if (selectedProductType.value === 'buff_like') {
    const maxPackages = Math.min(10000, Math.floor(1000000 / likesPerItemInput.value))
    if (!Number.isSafeInteger(likesPerItemInput.value) || likesPerItemInput.value < 1 || likesPerItemInput.value > 1000000 || !Number.isSafeInteger(maxBuffPackages.value) || maxBuffPackages.value < 1 || maxBuffPackages.value > maxPackages) {
      showAlert('Nhập số like / gói và số gói tối đa là số nguyên dương, không quá 1.000.000 like / đơn.', 'error')
      return
    }
    form.value.inputSchema = { productType: 'buff_like', likesPerItem: likesPerItemInput.value, required: ['targetName'] }
    form.value.minQuantity = 1
    form.value.maxQuantity = maxBuffPackages.value
  } else if (selectedProductType.value === 'group_chest_open') {
    form.value.inputSchema = {
      productType: 'group_chest_open',
      required: ['accounts'],
      maxAccounts: 100,
    }
  } else {
    form.value.inputSchema = {
      productType: 'chungsuc',
      accountId: { label: 'Code Sự kiện', type: 'text', required: true },
      requestsPerItem: Math.max(1, Math.floor(requestsPerItemInput.value || 1)),
    }
  }

  isSubmitting.value = true
  try {
    if (isEditing.value && currentEditId.value) {
      await adminService.updateProduct(currentEditId.value, form.value)
      showAlert('Cập nhật gói dịch vụ thành công!')
    } else {
      await adminService.createProduct(form.value)
      showAlert('Tạo gói dịch vụ mới thành công!')
    }
    isModalOpen.value = false
    await fetchProducts()
  } catch (err: any) {
    const msg = err.response?.data?.error?.message || err.message || 'Thao tác thất bại'
    showAlert(msg, 'error')
  } finally {
    isSubmitting.value = false
  }
}

const toggleDeactivate = async (item: Product) => {
  if (!confirm(`Bạn có chắc muốn tắt gói "${item.name}"?`)) return
  try {
    await adminService.deleteProduct(item.id)
    showAlert(`Đã tắt gói "${item.name}" thành công!`)
    await fetchProducts()
  } catch (err: any) {
    showAlert('Không thể tắt gói: ' + (err.message || ''), 'error')
  }
}

const toggleActivate = async (item: Product) => {
  try {
    await adminService.updateProduct(item.id, { isActive: true })
    showAlert(`Đã kích hoạt lại gói "${item.name}"!`)
    await fetchProducts()
  } catch (err: any) {
    showAlert('Không thể kích hoạt gói: ' + (err.message || ''), 'error')
  }
}
</script>
