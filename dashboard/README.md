# THỢ NHANH: Web quản trị

React 19 + Vite + TanStack Router + Ant Design 6. Gọi backend Node dùng chung của nhóm qua `/api/admin/...` (cookie httpOnly).

## Chạy

Cần backend chạy trước (repo nodejs: `docker compose up -d --build`, cổng 3000).

```bash
npm install
npm run dev          # http://localhost:5173, Vite proxy /api, /media sang http://localhost:3000
```

Đổi địa chỉ backend: tạo `.env` từ `.env.example`, sửa `VITE_PROXY_TARGET`.

Docker (nginx, cũng proxy `/api` sang backend):

```bash
docker compose up -d --build      # http://localhost:5173
# backend ở máy khác: API_UPSTREAM=http://192.168.1.10:3000 docker compose up -d --build
```

Đăng nhập: `admin@thonhanh.vn` / `12345678`.

Kiểm tra trước khi đẩy code: `npm run typecheck && npm run lint && npm run build`.

## Các trang

| Trang | Việc |
|---|---|
| Tổng quan | số liệu + **việc cần xử lý** (hồ sơ thợ chờ duyệt, đơn chờ lâu) |
| Bản đồ giám sát | đơn đang chạy + vị trí thợ (app thợ gửi lên), tự cập nhật 5 giây, bấm để xem chi tiết |
| Thợ | **hàng chờ duyệt** theo thời gian gửi hồ sơ; **duyệt / từ chối từng giấy tờ** kèm lý do. Hồ sơ thợ có tab **Đơn hàng** (đang làm + đã xong/huỷ), **Đánh giá** (toàn bộ, lọc theo sao, phân trang), **Ví** (số dư + giao dịch) |
| Đơn hàng | chi tiết đơn: diễn biến trạng thái, báo giá phát sinh, thanh toán, đánh giá, ảnh trước / sau của thợ |
| Tài chính | 3 tab: **Lịch sử rút tiền** (chỉ xem: thợ rút là thành công ngay, giả lập chuyển khoản, không cần duyệt), **Giao dịch ví thợ** (thu nhập đơn, rút tiền), **Thanh toán của khách** (MoMo / VNPay để đối soát; khách không có ví) |
| Dịch vụ | nhóm dịch vụ và dịch vụ (giá công cơ bản, đơn vị, bật / tắt) |
| Khách hàng | danh sách, khoá / mở khoá tài khoản |
| Thống kê | doanh thu, số đơn theo thời gian, theo nhóm dịch vụ, lý do huỷ, thợ làm nhiều nhất |

Chuông trên header: việc cần xử lý + thông báo gửi cho admin (VD thợ vừa gửi hồ sơ).

API bổ sung phía backend: `docs/ADMIN_API.md` trong repo nodejs.
