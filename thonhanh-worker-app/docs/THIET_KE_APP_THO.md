# Thiết kế App Thợ — THỢ NHANH (thành viên B)

Bản chốt ngày 19/11/2026 theo góp ý của giảng viên: giữ nguyên giao diện bản gốc 15/11, chỉ bỏ các tính năng thừa /
khó giải thích và các dòng chú thích dài.
App chỉ chạy trên điện thoại (Expo Go), 4 tab: Trang chủ · Công việc · Thu nhập · Hồ sơ.
Tài liệu liên quan (gói backend): `docs/SO_TAY_BAO_VE.md` (sổ tay bảo vệ), `docs/MATCHING.md` (thuật toán ghép cặp),
`docs/WORKER_API.md` (API), `migrations/1792500000000_init-schema.sql` (CSDL).

## 1. Phạm vi: giữ gì, bỏ gì

| Giữ | Bỏ (lý do) |
|---|---|
| Đăng ký / đăng nhập email + mật khẩu, quên mật khẩu (mã 6 số qua email), đổi mật khẩu | Google / Facebook (cần đăng ký mã ứng dụng bên ngoài, không cần cho đồ án) |
| Hoàn thiện hồ sơ sau khi tạo tài khoản (thông tin → nhóm dịch vụ → giấy tờ → gửi); hồ sơ 3 ảnh + chứng chỉ (tối đa 5); đã duyệt vẫn gửi ảnh mới được | Hạng thợ, điểm tin cậy hiện trên app (chỉ dùng trong backend), màn Hiệu suất |
| Nhóm dịch vụ là màn riêng, mỗi nhóm có danh sách việc + giá công | Bán kính nhận việc riêng của từng thợ (dùng chung 10 km) |
| Bật / tắt nhận đơn, tự gửi vị trí, màn Vị trí của tôi | Đặt lịch hẹn, lịch hẹn sắp tới |
| Lời mời: đếm ngược, Nhận / Bỏ qua; "Nhận đơn mới khi xong việc này" | Lý do bỏ qua, điểm phù hợp trên màn lời mời |
| Làm đơn: đi → đến → báo giá phát sinh (nếu cần) → an toàn điện → sửa → ảnh sau → hoàn thành; chat / gọi khách; huỷ đơn | Bảng giá vật tư cố định khi báo giá, báo cáo sự cố, trung tâm trợ giúp, khiếu nại đánh giá |
| Thu nhập hôm nay / tuần / tháng có biểu đồ, ví, ngân hàng, rút tiền; trang Đánh giá, trang Thông báo; toast khi có tiền vào | Thông báo đẩy khi app tắt (cần development build), màn Máy chủ, bản web |

## 2. Tham khảo ứng dụng tương tự

| Ứng dụng | Học được | Áp dụng |
|---|---|---|
| Grab Driver / Be Driver | Lời mời toàn màn hình, đếm ngược, hiện thu nhập thực nhận | Màn lời mời có rung, đếm ngược, khoảng cách, thực nhận; 1 nút hành động to ở đáy Chi tiết đơn |
| bTaskee, Rada | Trang chủ là việc, không phải bản đồ | Trang chủ = công tắc nhận đơn + việc đang làm + số liệu hôm nay |
| Urban Company (app đối tác) | Ảnh trước / sau; **báo giá phát sinh phải được khách đồng ý trước khi làm** | Báo giá chỉ lúc đã đến, trước khi sửa; còn chờ khách thì chưa bắt đầu sửa được; ảnh sau bắt buộc |

Nguyên tắc giao diện: nút và chữ to, thao tác chính ở nửa dưới màn hình, 1 hành động chính mỗi màn; hiện tiền thợ
**thực nhận**; chưa nhận đơn thì không lộ số điện thoại khách; thao tác có hậu quả (huỷ, rút tiền) đều hỏi lại;
**không thêm đoạn chú thích giải thích** trên giao diện.

## 3. Luồng chính

### 3.1. Đăng ký → được nhận việc

```
Đăng ký (email, mật khẩu) -> màn Hoàn thiện hồ sơ (bỏ qua được, nhưng chưa bật nhận đơn được)
  -> Bước 1 thông tin: SĐT, số năm kinh nghiệm (tự khai, chỉ để tham khảo) -> Bước 2 nhóm dịch vụ -> Bước 3 giấy tờ: 3 ảnh (+ chứng chỉ) -> Gửi hồ sơ
  -> admin duyệt từng ảnh -> approved: bật nhận đơn được
                           -> rejected: xem lý do, chụp lại ảnh, gửi lại
Đã duyệt mà đổi giấy tờ: gửi ảnh mới -> chờ duyệt (ảnh cũ vẫn dùng) -> admin duyệt -> ảnh cũ tự xoá
```

### 3.2. Nhận đơn và làm việc

```
Bật nhận đơn (gửi vị trí) -> hệ thống ghép (mỗi 2 giây, đơn đặt trước xét trước) -> lời mời 60 giây
  Bỏ qua / hết giờ -> hệ thống mời thợ khác
  Nhận -> Đang tới (dẫn đường bằng Google Maps, khách thấy vị trí) -> Đã đến
     -> có phát sinh? gửi báo giá (nội dung, số tiền) -> chờ khách
          đồng ý -> cộng vào đơn | từ chối -> báo giá lại / làm giá cơ bản / huỷ
     -> tick 4 mục an toàn điện -> Bắt đầu sửa (ảnh trước tuỳ chọn) -> Hoàn thành (bắt buộc ảnh sau)
  -> khách trả MoMo / VNPay -> 85% vào ví -> khách đánh giá
```

### 3.3. Ví

Khách trả xong → `recordPaidOrder()` ghi 1 dòng `earning` vào sổ ví (`worker_transactions`), số dư không âm.
Rút tiền: tối thiểu 50.000đ, trừ ví ngay, chờ admin duyệt; từ chối thì hoàn tiền (`refund`).

## 4. Máy trạng thái đơn

```mermaid
stateDiagram-v2
    [*] --> matching: Khách đặt đơn
    matching --> accepted: Thợ nhận lời mời
    matching --> cancelled: Khách huỷ / quá hạn chờ
    accepted --> on_the_way: Thợ bắt đầu đi
    on_the_way --> arrived: Thợ đã đến
    arrived --> in_progress: Bắt đầu sửa (không còn báo giá chờ khách)
    in_progress --> completed: Hoàn thành (có ảnh sau)
    accepted --> matching: Thợ huỷ trước khi đến -> tìm thợ khác
    on_the_way --> matching: Thợ huỷ trước khi đến -> tìm thợ khác
    arrived --> cancelled: Thợ huỷ khi đã đến
    accepted --> cancelled: Khách / admin huỷ
    completed --> [*]
    cancelled --> [*]
```

| Từ → sang | Điều kiện (backend kiểm, `services/worker/job.service.js`) |
|---|---|
| matching → accepted | lời mời còn hạn; ai bấm Nhận trước được (khoá dòng đơn) |
| arrived → in_progress | đã tick đủ 4 mục an toàn điện (`safety_confirmed`, lưu `safety_checked_at`); không còn báo giá phát sinh chờ khách trả lời |
| in_progress → completed | có ≥ 1 ảnh sau |
| accepted / on_the_way → matching | thợ huỷ: lời mời `cancelled`, đơn quay lại hàng đợi, không mời lại thợ này |

## 5. Ghép cặp (tóm tắt)

Mỗi 2 giây: **Lọc** (nhóm nghề, cách ≤ 10 km, đang nhận đơn, không bận, vị trí mới, chưa mời) →
**Chấm điểm phù hợp** 5 tiêu chí (Khoảng cách 35%, Tin cậy 30%, Kinh nghiệm 15%, Nhận đơn 10%, Đơn hôm nay 10%;
Tin cậy = 60% số sao làm mượt + 40% tỷ lệ làm trọn đơn, chỉ dùng trong backend; Kinh nghiệm = số đơn đã làm xong cùng
nhóm dịch vụ, không dùng số năm tự khai) →
**Chọn thợ**: đơn đặt trước xét trước, mỗi đơn mời thợ điểm cao nhất còn rảnh. Chi tiết: backend `docs/MATCHING.md`.

## 6. Kiến trúc app

```
App.tsx                 React Query, Overlay (hộp thoại / toast), Auth, Navigation
src/api/                client.ts (gọi API + token + lỗi, tải ảnh), index.ts (mọi endpoint), types.ts
src/auth/               AuthContext (token lưu bằng SecureStore)
src/hooks/useLocation   gửi vị trí 15 giây / lần khi đang nhận đơn hoặc đang làm đơn
src/realtime/           Socket.IO: offer:new, offer:closed, order:updated, message:new, notification:new
src/screens/            auth (Login, Register, ForgotPassword) · onboarding · home (Home, OfferCenter)
                        · jobs (Jobs, JobDetail, QuoteSheet, Chat) · earnings (Earnings, Wallet) · account · common (Notifications)
src/components/         Button, Screen, Form, Bits, Overlay, Photos, StateView, SwipeButton, Toggle, Safety, Charts, map/
```

Luật nghiệp vụ chỉ nằm ở backend: màn làm việc hiện / ẩn nút theo cờ server trả về (`next_status`, `can_quote`,
`has_pending_quote`, `can_cancel`, `needs_safety_check`, `needs_after_photo`).

## 7. Hạn chế và hướng phát triển

- Thanh toán, rút tiền là sandbox / mô phỏng.
- Chưa có thông báo đẩy khi app tắt (cần development build); lời mời đến qua Socket.IO khi app đang mở.
- App thợ không có phần bảo hành: khách gửi yêu cầu bảo hành ở app khách, admin xử lý ở trang Khiếu nại.
- Ghép cặp: chia theo khu vực khi rất nhiều đơn; ước lượng thời gian tới theo đường đi thật thay cho đường chim bay;
  học trọng số từ dữ liệu thật.
