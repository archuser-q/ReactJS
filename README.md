# THỢ NHANH — Giao diện (3 app)

Nền tảng kết nối khách hàng với **thợ điện**. Repo này chứa 3 phần giao diện; cả 3 dùng chung **1 backend Node.js** (repo `nodejs`, cổng 3000) và 1 CSDL PostgreSQL/PostGIS.

| Thư mục | Phần | Công nghệ | API gọi tới | Phụ trách |
|---|---|---|---|---|
| `dashboard/` | Web quản trị | React 19 + Vite + TanStack Router + Ant Design | `/api/admin/...` (cookie) | thành viên nhóm |
| `thonhanh-customer-app/` | App khách hàng | Expo SDK 58 (React Native) | `/api/customer/...` (Bearer JWT) | thành viên nhóm |
| `thonhanh-worker-app/` | App thợ (+ thuật toán ghép cặp ở backend) | Expo SDK 58 (React Native) | `/api/worker/...` (Bearer JWT) | thành viên B |

```
 App khách ──┐                                   ┌── Socket.IO (cùng cổng 3000): lời mời, trạng thái đơn,
 App thợ   ──┼──> Backend Node.js :3000 ──> PostgreSQL + PostGIS     vị trí thợ, chat, thông báo — đẩy ngay
 Web admin ──┘    (repo nodejs)                                      tới app liên quan, không phải tải lại
```

Đọc code: mỗi thư mục có `README.md` riêng. Bản đồ toàn hệ thống (luồng nào đi qua file nào ở cả backend lẫn 3 app): `docs/KIEN_TRUC.md` trong repo `nodejs`. Quy tắc khi sửa code: `CLAUDE.md` trong repo `nodejs`.

## Chạy cả hệ thống trên 1 máy

1. **Backend** (repo `nodejs`): mở Docker Desktop, trong thư mục backend chạy `docker compose up -d --build` (chi tiết trong README của backend). Kiểm tra http://localhost:3000/api/health ra `{"status":"ok"}`.
2. **Web quản trị**: trong `dashboard/`, `npm install` rồi `npm run dev` → http://localhost:5173 (đăng nhập `admin@thonhanh.vn`).
3. **App thợ**: trong `thonhanh-worker-app/`, `npm install` rồi `npx expo start`, quét QR bằng Expo Go (đăng nhập `tho@thonhanh.vn`).
4. **App khách**: trong `thonhanh-customer-app/`, `npm install` rồi `npx expo start --port 8083`, quét QR bằng Expo Go (đăng nhập `khach@thonhanh.vn`). Cổng 8083 để không trùng cổng 8081 của app thợ.

Mật khẩu mọi tài khoản demo: `12345678`. Điện thoại và máy tính phải chung Wi-Fi; máy chạy backend mở cổng 3000 trong tường lửa (mạng *Private*) và đặt `PUBLIC_BASE_URL=http://<IP LAN>:3000` ở backend để ảnh hiện đúng.

## Kịch bản demo đủ 3 phần (khoảng 5 phút)

1. **App thợ**: đăng nhập `tho@thonhanh.vn`, cho phép vị trí, bật nhận đơn.
2. **App khách**: đăng nhập `khach@thonhanh.vn`, chọn dịch vụ, đặt đơn → app thợ hiện lời mời toàn màn hình (khoảng cách, tiền thực nhận, đếm ngược) → thợ bấm **Nhận đơn**.
3. Thợ vuốt *Bắt đầu di chuyển* → *Đã đến nơi* → (tuỳ chọn) *Báo giá phát sinh*, khách duyệt → tick 4 mục an toàn điện → vuốt *Bắt đầu sửa* → chụp ảnh sau → vuốt *Hoàn thành*.
4. **App khách** trả tiền (MoMo / VNPay sandbox) → tab Thu nhập của app thợ có thêm tiền → khách đánh giá.
5. **App thợ**: Thu nhập → Rút tiền → hiện ngay "Rút tiền thành công" (giả lập chuyển khoản) → Lịch sử ví, tab **Tiền rút** → **Web quản trị**: Tài chính → Lịch sử rút tiền.
6. **Web quản trị**: Bản đồ giám sát (đơn + vị trí thợ), Đơn hàng (lịch sử lời mời của bộ ghép cặp), Thợ (duyệt hồ sơ theo từng ảnh: đăng ký 1 thợ mới trên app thợ để thử).

Không có đủ người cầm máy: backend có thợ ảo (`docker compose exec api npm run bots`) và khách giả lập (`docker compose exec api npm run demo:customer -- order`), xem README của backend.

## Kiểm tra trước khi đẩy code

| Thư mục | Lệnh |
|---|---|
| `dashboard/` | `npm run typecheck && npm run lint && npm run build` |
| `thonhanh-worker-app/` | `npm run typecheck` |
| `thonhanh-customer-app/` | `npx tsc --noEmit` |

Backend: `npm test` (35 bài, cần PostgreSQL + PostGIS). Không đưa `node_modules`, `.env`, `dist/` lên git.
