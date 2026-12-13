import { Card, Col, Row, Statistic } from 'antd'
import type { Report } from '../../api/reports'

const percent = (part: number, total: number) => (total ? Math.round((part / total) * 1000) / 10 : 0)

export default function ReportSummary({ summary }: { summary: Report['summary'] }) {
  const items = [
    { title: 'Tổng đơn', value: summary.total_orders },
    {
      title: 'Tỉ lệ hoàn thành',
      value: percent(summary.completed_orders, summary.total_orders),
      suffix: '%',
    },
    { title: 'Doanh thu (GMV)', value: summary.revenue, suffix: '₫' },
    { title: 'Hoa hồng nền tảng', value: summary.commission, suffix: '₫' },
  ]

  return (
    <Row gutter={[16, 16]}>
      {items.map((item) => (
        <Col key={item.title} xs={24} sm={12} md={12} xl={6}>
          <Card size="small" style={{ height: '100%' }}>
            <Statistic
              title={item.title}
              value={item.value}
              suffix={item.suffix}
              groupSeparator="."
              decimalSeparator=","
            />
          </Card>
        </Col>
      ))}
    </Row>
  )
}