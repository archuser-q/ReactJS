import type { TxnType } from '../api/finance'

export const TXN_TYPE: Record<TxnType, { label: string; color: string; help: string }> = {
  earning: { label: 'Thu nhập đơn', color: 'green', help: 'Khách trả online (MoMo/VNPay): cộng tiền đơn trừ hoa hồng vào ví thợ' },
  withdraw: { label: 'Rút tiền', color: 'purple', help: 'Thợ rút tiền về tài khoản ngân hàng (thành công ngay, giả lập chuyển khoản)' },
}

/** yyyy-mm-dd theo giờ máy (admin ở VN) cho bộ lọc ngày */
export const toDay = (d: { format: (f: string) => string } | null | undefined) => (d ? d.format('YYYY-MM-DD') : undefined)
