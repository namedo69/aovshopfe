import { apiClient } from './api'
import type { Product, BackendProduct } from '@/types'

export interface ProductFilterParams {
  category?: string
  search?: string
}

// Hàm chuẩn hoá dữ liệu từ Backend schema sang Frontend Product model
export function mapBackendProduct(raw: BackendProduct | Product): Product {
  // Nếu đã được map sẵn
  if ('price' in raw && typeof raw.price === 'number') {
    return raw as Product
  }

  const b = raw as BackendProduct
  const price = b.salePriceAmount ?? b.priceAmount ?? 0
  const originalPrice = b.priceAmount ?? price

  // Chuẩn hoá inputSchema nếu BE trả về object key-value
  let inputSchemaList: any[] = []
  if (Array.isArray(b.inputSchema)) {
    inputSchemaList = b.inputSchema.map((item: any) => ({
      ...item,
      label: item.name === 'accountId' || item.label?.includes('Tài khoản') ? 'Code Sự kiện' : item.label,
      placeholder: item.name === 'accountId' ? 'Dán mã code sự kiện tại đây' : item.placeholder,
    }))
  } else if (b.inputSchema && typeof b.inputSchema === 'object') {
    inputSchemaList = Object.entries(b.inputSchema)
      .filter(([, val]) => typeof val === 'object' && val !== null && !Array.isArray(val))
      .map(([key, val]: [string, any]) => ({
        name: key,
        label: key === 'accountId' || val.label?.includes('Tài khoản') ? 'Code Sự kiện' : (val.label || key),
        type: val.type || 'text',
        required: val.required ?? true,
        placeholder: key === 'accountId' ? 'Dán mã code sự kiện tại đây' : (val.placeholder || ''),
        options: val.options || [],
        helpText: val.helpText || '',
      }))
  }

  const rawSchemaObj = (b.inputSchema && typeof b.inputSchema === 'object' && !Array.isArray(b.inputSchema)) ? b.inputSchema : {}
  const productType = typeof rawSchemaObj.productType === 'string' ? rawSchemaObj.productType : undefined
  if (productType === 'buff_like' && inputSchemaList.length === 0) {
    inputSchemaList = [{ name: 'targetName', label: 'Tên nhân vật', type: 'text', required: true }]
  }

  // Only legacy event-code products need the default code field.
  if (inputSchemaList.length === 0 && productType !== 'group_chest_open' && productType !== 'gts_draw') {
    inputSchemaList = [
      {
        name: 'accountId',
        label: 'Code Sự kiện',
        type: 'text',
        required: true,
        placeholder: 'Dán mã code sự kiện tại đây',
      },
    ]
  }

  const requestsPerItem = Number(rawSchemaObj.requestsPerItem || rawSchemaObj.providerQuantity) || 1

  return {
    id: b.id,
    name: b.name,
    slug: b.slug,
    category: b.categoryId || (productType === 'buff_like' ? 'AutoBuff độ hot' : 'Gói Dịch Vụ'),
    description: b.description || '',
    originalPrice,
    price,
    status: b.isActive ? 'active' : 'inactive',
    requestsPerItem,
    likesPerItem: Number(rawSchemaObj.likesPerItem) || undefined,
    inputSchema: inputSchemaList,
    imageUrl: b.imageUrl,
    minQuantity: b.minQuantity,
    maxQuantity: b.maxQuantity,
    createdAt: b.createdAt,
    productType,
  }
}

export const productService = {
  // Lấy danh sách sản phẩm từ BE
  async getProducts(params?: ProductFilterParams): Promise<Product[]> {
    const res = await apiClient.get<BackendProduct[]>('/products', { params })
    if (Array.isArray(res.data)) {
      return res.data.map(mapBackendProduct)
    }
    return []
  },

  // Chi tiết sản phẩm theo slug từ BE
  async getProductBySlug(slug: string): Promise<Product> {
    const res = await apiClient.get<BackendProduct>(`/products/${slug}`)
    return mapBackendProduct(res.data)
  },
}
