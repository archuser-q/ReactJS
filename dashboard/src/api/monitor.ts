import { api } from './client'
import type { OrderStatus } from './dashboard'

export type MapOrder = {
  id: string
  code: string
  status: OrderStatus
  address_text: string
  created_at: string
  accepted_at: string | null
  price: number
  lat: number
  lng: number
  service_name: string
  category_name: string
  customer_name: string
  worker_id: string | null
  worker_name: string | null
}

export type MapWorker = {
  id: string
  full_name: string
  phone: string | null
  avatar_url: string | null
  is_online: boolean
  is_busy: boolean
  lat: number
  lng: number
  location_updated_at: string | null
  rating_avg: number
  rating_count: number
  /** Vị trí cập nhật trong 10 phút gần đây */
  location_fresh: boolean
  current_order_code: string | null
  skills: string[]
}

export type MapData = { orders: MapOrder[]; workers: MapWorker[]; generated_at: string }

export const getMapData = async () => {
  const { data } = await api.get<MapData>('/admin/monitor/map')
  return data
}
