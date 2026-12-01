import { Alert, Flex } from 'antd'
import { usePagedList } from '../../hooks/usePagedList'
import { listWithdrawals } from '../../api/withdrawals'
import type { WithdrawalListParams } from '../../api/withdrawals'
import WithdrawalTable from '../withdrawals/WithdrawalTable'

/** Lịch sử rút tiền của thợ, chỉ xem (API của thành viên B) */
export default function WithdrawalsPanel() {
  const initial: WithdrawalListParams = { page: 1, pageSize: 10 }
  const { params, data, loading, updateParams } = usePagedList(listWithdrawals, initial)

  return (
    <Flex vertical gap={16}>
      <Alert
        type="info"
        showIcon
        title="Thợ rút tiền từ ví trên app thợ"
        description="Hệ thống kiểm tra tài khoản ngân hàng, mức rút tối thiểu và số dư, rồi trừ ví và báo thành công ngay. Việc chuyển khoản là giả lập (mã giao dịch SANDBOX-WD-...), giống thanh toán MoMo / VNPay giả lập của app khách, nên admin không cần duyệt; trang này chỉ để xem lịch sử."
      />
      <WithdrawalTable data={data} loading={loading} params={params} onPageChange={updateParams} />
    </Flex>
  )
}
