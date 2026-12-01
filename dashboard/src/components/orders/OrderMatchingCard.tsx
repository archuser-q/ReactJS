import { Card, Empty, Table, Tag, Typography } from 'antd'
import type { OrderDetail, OrderOffer } from '../../api/orders'
import { OFFER_STATUS, formatDateTime } from '../../constants/order'

/** Lịch sử ghép cặp của đơn: bộ điều phối đã mời những thợ nào (hạng, khoảng cách, điểm phù hợp), thợ trả lời ra sao */
export default function OrderMatchingCard({ data }: { data: OrderDetail }) {
  const { offers } = data

  return (
    <Card size="small" title={`Ghép cặp (${offers.length} lời mời)`}>
      {offers.length === 0 ? (
        <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Chưa gửi lời mời cho thợ nào" />
      ) : (
        <Table<OrderOffer>
          rowKey="id"
          size="small"
          pagination={false}
          dataSource={offers}
          scroll={{ x: 'max-content' }}
          columns={[
            { title: 'Hạng', dataIndex: 'rank_position', render: (v: number | null) => (v ? `#${v}` : '—') },
            { title: 'Thợ', dataIndex: 'worker_name' },
            { title: 'Cách', dataIndex: 'distance_km', align: 'right', render: (v: number | null) => (v == null ? '—' : `${v.toFixed(1)} km`) },
            { title: 'Điểm', dataIndex: 'score', align: 'right', render: (v: number) => v.toFixed(3) },
            {
              title: 'Kết quả',
              dataIndex: 'status',
              render: (s: OrderOffer['status'], f) => (
                <>
                  <Tag color={OFFER_STATUS[s]?.color}>{OFFER_STATUS[s]?.label ?? s}</Tag>
                  {f.cancel_reason && <Typography.Text type="secondary">{f.cancel_reason}</Typography.Text>}
                </>
              ),
            },
            { title: 'Mời lúc', dataIndex: 'offered_at', render: formatDateTime },
            { title: 'Trả lời lúc', dataIndex: 'responded_at', render: formatDateTime },
          ]}
        />
      )}
    </Card>
  )
}
