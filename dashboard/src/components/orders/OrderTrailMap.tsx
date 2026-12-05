import { useCallback } from 'react'
import L from 'leaflet'
import { Card, Typography } from 'antd'
import type { OrderDetail } from '../../api/orders'
import LeafletMap from '../map/LeafletMap'

/** Vị trí đơn (địa chỉ khách) trên bản đồ. Vị trí hiện tại của thợ xem ở trang Giám sát. */
export default function OrderTrailMap({ data }: { data: OrderDetail }) {
  const { order } = data

  const onReady = useCallback(
    (map: L.Map) => {
      const dest: L.LatLngTuple = [order.lat, order.lng]
      L.circleMarker(dest, { radius: 9, color: '#d4380d', weight: 4, fillColor: '#fff', fillOpacity: 1 })
        .bindTooltip('Địa chỉ khách')
        .addTo(map)
      map.setView(dest, 15)
    },
    [order.lat, order.lng],
  )

  return (
    <Card size="small" title="Bản đồ vị trí đơn">
      <LeafletMap key={order.id} height={260} onReady={onReady} />
      <Typography.Text type="secondary">{order.address_text}</Typography.Text>
    </Card>
  )
}
