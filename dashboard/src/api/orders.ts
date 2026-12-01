import { api } from './client'
import type { OrderStatus } from './dashboard'
import type { Paginated } from './users'

export type OrderRow = {
  id: string
  code: string
  status: OrderStatus
  created_at: string
  scheduled_at: string | null
  address_text: string
  price: number
  customer_name: string
  customer_phone: string | null
  worker_name: string | null
  service_name: string
  category_name: string
}

export type OrderListParams = {
  search?: string
  status?: OrderStatus
  from?: string
  to?: string
  page: number
  pageSize: number
}

export type OrderDetail = {
  order: {
    id: string
    code: string
    status: OrderStatus
    address_text: string
    description: string | null
    image_urls: string[]
    scheduled_at: string | null
    created_at: string
    accepted_at: string | null
    started_at: string | null
    completed_at: string | null
    cancelled_at: string | null
    cancel_reason: string | null
    warranty_until: string | null
    safety_checked_at: string | null
    estimated_price: number
    extra_amount: number
    final_price: number | null
    commission_amount: number | null
    lat: number
    lng: number
    service_name: string
    category_name: string
    customer_id: string
    customer_name: string
    customer_phone: string | null
    worker_id: string | null
    worker_name: string | null
    worker_phone: string | null
    cancelled_by_name: string | null
  }
  history: {
    id: string
    from_status: OrderStatus | null
    to_status: OrderStatus
    note: string | null
    created_at: string
    changed_by_name: string | null
  }[]
  quotes: { id: string; description: string; amount: number; status: QuoteStatus; created_at: string }[]
  payments: {
    id: string
    method: 'cash' | 'momo' | 'vnpay'
    amount: number
    status: 'pending' | 'success' | 'failed' | 'refunded'
    provider_txn_id: string | null
    paid_at: string | null
    created_at: string
  }[]
  review: { id: string; rating: number; comment: string | null; is_flagged: boolean; created_at: string } | null
  /** Ảnh thợ chụp trên app thợ: trước khi sửa / sau khi sửa */
  photos: { id: string; kind: 'before' | 'after'; url: string; created_at: string }[]
  /** Các lời mời bộ điều phối đã gửi cho thợ */
  offers: OrderOffer[]
}

export type QuoteStatus = 'pending' | 'approved' | 'rejected' | 'cancelled'
export type OfferStatus = 'offered' | 'accepted' | 'rejected' | 'expired' | 'closed' | 'cancelled'

/** 1 lời mời bộ điều phối gửi cho thợ (bảng order_offers, phần ghép cặp của thành viên B) */
export type OrderOffer = {
  id: string
  worker_id: string
  worker_name: string
  /** Hạng của thợ trong danh sách ứng viên của đơn (1 = điểm cao nhất) */
  rank_position: number | null
  score: number
  distance_km: number | null
  status: OfferStatus
  /** Lý do khi thợ đã nhận rồi huỷ (status = cancelled) */
  cancel_reason: string | null
  offered_at: string
  expires_at: string
  responded_at: string | null
}

export const listOrders = async (params: OrderListParams) => {
  const { data } = await api.get<Paginated<OrderRow>>('/admin/orders', { params })
  return data
}

export const getOrderDetail = async (id: string) => {
  const { data } = await api.get<OrderDetail>(`/admin/orders/${id}`)
  return data
}

export const cancelOrder = async (id: string, reason: string) => {
  const { data } = await api.post<{ message: string }>(`/admin/orders/${id}/cancel`, { reason })
  return data
}