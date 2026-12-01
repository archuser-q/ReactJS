import { Space, Table, Tag, Typography } from 'antd'
import type { TableProps } from 'antd'
import type { Paginated } from '../../api/users'
import type { Withdrawal, WithdrawalListParams } from '../../api/withdrawals'
import { formatDateTime, formatMoney } from '../../constants/order'

type Props = {
  data?: Paginated<Withdrawal>
  loading: boolean
  params: WithdrawalListParams
  onPageChange: (next: Partial<WithdrawalListParams>) => void
}

export default function WithdrawalTable({ data, loading, params, onPageChange }: Props) {
  const columns: TableProps<Withdrawal>['columns'] = [
    { title: 'Mã', dataIndex: 'id', render: (v: number) => `#${v}` },
    {
      title: 'Thợ',
      dataIndex: 'worker_name',
      render: (_, w) => (
        <Space orientation="vertical" size={0}>
          <Typography.Text strong>{w.worker_name}</Typography.Text>
          <Typography.Text type="secondary">{w.worker_phone ?? '—'}</Typography.Text>
        </Space>
      ),
    },
    {
      title: 'Số tiền',
      dataIndex: 'amount',
      align: 'right',
      render: (v: number) => <Typography.Text strong>{formatMoney(v)}</Typography.Text>,
    },
    {
      title: 'Tài khoản nhận',
      key: 'bank',
      render: (_, w) => (
        <Space orientation="vertical" size={0}>
          <span>{w.bank_name}</span>
          <Typography.Text copyable={{ text: w.account_number }}>{w.account_number}</Typography.Text>
          <Typography.Text type="secondary">{w.account_holder}</Typography.Text>
        </Space>
      ),
    },
    { title: 'Thời gian', dataIndex: 'created_at', render: formatDateTime },
    {
      title: 'Kết quả',
      dataIndex: 'transaction_code',
      render: (code: string) => (
        <Space orientation="vertical" size={0}>
          <Tag color="success">Đã chuyển</Tag>
          <Typography.Text type="secondary">Mã GD: {code}</Typography.Text>
        </Space>
      ),
    },
  ]

  return (
    <Table
      rowKey="id"
      columns={columns}
      dataSource={data?.items}
      loading={loading}
      scroll={{ x: 'max-content' }}
      locale={{ emptyText: 'Chưa có lần rút tiền nào' }}
      pagination={{
        current: params.page,
        pageSize: params.pageSize,
        total: data?.total,
        showSizeChanger: true,
        showTotal: (total) => `Tổng ${total} lần rút`,
        onChange: (page, pageSize) => onPageChange({ page, pageSize }),
      }}
    />
  )
}
