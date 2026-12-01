import { api } from './client'
import type { Paginated } from './users'

/** 1 lần rút tiền của thợ: thành công ngay trên app thợ (giả lập chuyển khoản), web admin chỉ xem lịch sử */
export type Withdrawal = {
  id: number
  worker_id: number
  worker_name: string
  worker_phone: string | null
  amount: number
  bank_name: string
  account_number: string
  account_holder: string
  status: 'completed'
  transaction_code: string
  created_at: string
  processed_at: string
}

export type WithdrawalListParams = { page: number; pageSize: number }

// API của thành viên B (src/routes/admin/withdrawal.routes.js)
export const listWithdrawals = async (params: WithdrawalListParams) => {
  const { data } = await api.get<Paginated<Withdrawal>>('/admin/withdrawals', { params })
  return data
}
