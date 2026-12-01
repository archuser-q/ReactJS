# Thợ Nhanh — App Thợ điện (thành viên B)

App cho thợ điện: đăng ký, hoàn thiện hồ sơ chờ duyệt, bật / tắt nhận đơn, nhận lời mời từ thuật toán ghép cặp,
làm đơn tại nhà khách (báo giá phát sinh trước khi sửa, kiểm tra an toàn điện, ảnh trước / sau, chat), xem thu nhập,
rút tiền, xem đánh giá.

**Expo SDK 58 · React Native 0.88 · React 19 · TypeScript** — chạy trên điện thoại bằng **Expo Go** (Android / iOS).

| Tài liệu | Nội dung |
|---|---|
| `docs/THIET_KE_APP_THO.md` | Thiết kế app: chức năng, màn hình, luồng |
| Backend `docs/SO_TAY_BAO_VE.md` | **Sổ tay bảo vệ**: mỗi chức năng → màn hình → API → file → bảng CSDL, câu hỏi thường gặp |
| Backend `docs/WORKER_API.md`, `docs/MATCHING.md` | API app thợ (`/api/worker`), thuật toán ghép cặp |

## Chạy

Cần: backend đang chạy (repo `nodejs`: `docker compose up -d --build`, cổng 3000), Node.js 22.13+ hoặc 24.3+ (SDK 58 không chạy với
bản lẻ 23, 25), điện thoại cài **Expo Go** bản hỗ trợ SDK 58, điện thoại và máy tính **cùng Wi-Fi**.

```bash
npm install
npx expo start
```

Android: mở Expo Go → **Scan QR code**. iPhone: mở app **Camera** quét QR. Lần đầu tải app mất khoảng 1 phút.

App tự gọi API ở `http://<IP máy đang chạy Expo>:3000/api`, nên chạy backend cùng máy là không cần cấu hình gì.
Backend ở máy khác: `copy .env.example .env` rồi đặt `EXPO_PUBLIC_API_URL=http://<IP máy backend>:3000/api`.
Máy có nhiều card mạng (Expo lấy nhầm IP): `set REACT_NATIVE_PACKAGER_HOSTNAME=<IP Wi-Fi>` trước `npx expo start`.

Tài khoản demo (mật khẩu `12345678`):

| Tài khoản | Dùng để |
|---|---|
| `tho@thonhanh.vn` | thợ đã duyệt, có sẵn 6 tuần lịch sử — demo chính |
| `tho2@thonhanh.vn` | thợ thứ 2 (demo 2 thợ cùng chờ đơn) |
| `tho.moi@thonhanh.vn` | thợ vừa gửi hồ sơ, đang chờ duyệt (vào app được, chưa bật nhận đơn được) |

**Tường lửa Windows** (điện thoại không vào được `http://<IP>:3000/api/health`): đặt mạng Wi-Fi là *Private*, rồi mở
PowerShell **Run as administrator**:

```powershell
New-NetFirewallRule -DisplayName "Tho Nhanh demo" -Direction Inbound -Protocol TCP -LocalPort 3000,8081 -Action Allow -Profile Private
```

## Kịch bản demo (không cần app khách)

Các lệnh `demo:customer` chạy trong thư mục backend (đóng vai khách, gọi đúng API app khách):

1. Đăng nhập `tho@thonhanh.vn`, cho phép vị trí, bật công tắc **Nhận đơn** ở Trang chủ.
2. `docker compose exec api npm run demo:customer -- order --near tho@thonhanh.vn` → lời mời hiện ngay (thực nhận, khoảng cách, đếm ngược) → **Nhận đơn**.
3. Vuốt *Bắt đầu di chuyển* → vuốt *Đã đến nơi*.
4. **Báo giá phát sinh** (nội dung + số tiền) → nút *Bắt đầu sửa* bị khoá tới khi khách trả lời;
   khách đồng ý: `docker compose exec api npm run demo:customer -- quote <mã đơn>`.
5. Tick đủ 4 mục **an toàn điện** → vuốt *Bắt đầu sửa* → chụp ảnh sau → vuốt *Hoàn thành*. Khách trả và đánh giá: `docker compose exec api npm run demo:customer -- pay <mã đơn>`,
   `docker compose exec api npm run demo:customer -- review <mã đơn> --stars 5`.
6. Tab **Thu nhập**: ví cộng 85 % tiền đơn; *Rút tiền* → thành công ngay (giả lập chuyển khoản); *Lịch sử ví* có 3 tab Toàn bộ / Tiền vào / Tiền rút.
7. Nhiều đơn cùng lúc: `docker compose exec api npm run bots` (thợ ảo) rồi `docker compose exec api npm run demo:customer -- rush --count 12`;
   `docker compose exec api npm run demo:customer -- show <mã đơn>` xem lời mời gửi cho ai, đứng thứ mấy, điểm bao nhiêu.

## Màn hình

```
Đăng nhập ─ Đăng ký ─ Quên mật khẩu
Hoàn thiện hồ sơ   tự mở sau khi tạo tài khoản: thông tin → nhóm dịch vụ → giấy tờ → gửi hồ sơ
4 tab:
├─ Trang chủ   công tắc Nhận đơn, thẻ việc đang làm (kèm "Nhận đơn mới khi xong việc này"), thẻ hồ sơ khi chưa duyệt,
│              thu nhập hôm nay / tuần, chuông thông báo
├─ Công việc   Đang làm / Hoàn thành / Đã huỷ → Chi tiết đơn (bản đồ, an toàn điện, báo giá, ảnh) → Chat
├─ Thu nhập    số dư ví, Rút tiền, Lịch sử ví, thực nhận hôm nay / tuần / tháng có biểu đồ, thu nhập gần đây
└─ Hồ sơ       thẻ thợ (sao, đơn hoàn thành, tỷ lệ huỷ đơn), Thông tin cá nhân, Nhóm dịch vụ, Vị trí của tôi,
               Giấy tờ xác minh (3 ảnh + chứng chỉ), Đánh giá từ khách, Ngân hàng, Rút tiền, Đổi mật khẩu, Đăng xuất
Lời mời nhận đơn: hiện đè lên mọi màn (rung, đếm ngược 60 giây), Nhận / Bỏ qua.
```

Các nút ở Chi tiết đơn hiện / ẩn theo **cờ server trả về** (`next_status`, `can_quote`, `has_pending_quote`, `can_cancel`…),
nên luật nghiệp vụ chỉ nằm ở backend. Bản đồ trong app dùng MapLibre (WebView), nút Dẫn đường mở Google Maps.

## Cấu trúc

```
App.tsx                 Provider: SafeArea, React Query, Overlay (hộp thoại / toast), Auth, Navigation
src/
├─ api/                 client.ts (gọi API + token + lỗi, tải ảnh), index.ts (mọi endpoint), types.ts
├─ auth/                AuthContext (đăng nhập, lưu token bằng SecureStore)
├─ config/env.ts        địa chỉ API
├─ navigation/          RootNavigator (đăng nhập / 4 tab / màn con), types
├─ realtime/            useRealtime (Socket.IO: lời mời, trạng thái đơn, tin nhắn, thông báo)
├─ hooks/               useLocation (gửi vị trí 15 giây / lần khi nhận đơn hoặc đang làm đơn), useRefetchOnFocus
├─ components/          Button, Screen + Header, Form, Bits, Overlay, Photos, StateView, Icon, SwipeButton (nút vuốt),
│                       Toggle, Safety (an toàn điện), Charts (biểu đồ thu nhập), map/ (bản đồ), ZoomImage
├─ screens/             auth · onboarding · home (Trang chủ, Lời mời) · jobs · earnings · account · common (Thông báo)
├─ theme/               màu, bo góc, bóng đổ
└─ utils/               định dạng tiền / ngày giờ VN, trạng thái đơn, lưu token
```

**Dữ liệu**: TanStack Query + Socket.IO. Server đẩy `offer:new`, `offer:closed`, `order:updated`, `message:new`,
`notification:new` vào phòng riêng của thợ, app tải lại đúng phần liên quan; hỏi lại server định kỳ chỉ để dự phòng
khi mất kết nối. Quay lại màn hình hoặc kéo xuống cũng tải lại.

## Gỡ lỗi thường gặp

| Hiện tượng | Cách xử lý |
|---|---|
| "Không kết nối được máy chủ" | backend chưa chạy, khác Wi-Fi, hoặc tường lửa chặn cổng 3000: thử `http://<IP>:3000/api/health` trên trình duyệt điện thoại |
| Quét QR xong Expo Go báo *Failed to connect / timed out* | khác Wi-Fi hoặc tường lửa chặn cổng 8081 |
| Expo Go báo *Project is incompatible with this version of Expo Go* | Expo Go khác phiên bản SDK (app dùng SDK 58): cài đúng bản tại https://expo.dev/go |
| Bật nhận đơn bị báo "chưa gửi hồ sơ" / "đang chờ duyệt" | đúng thiết kế: thợ chưa được duyệt chưa nhận đơn được. Nộp ảnh ở Hồ sơ → Giấy tờ xác minh, chờ admin duyệt |
| Bản đồ trống | điện thoại cần Internet để tải bản đồ (OpenFreeMap / OpenStreetMap) |
| Bật nhận đơn nhưng không có lời mời | cho phép vị trí; vị trí phải mới hơn 10 phút; đơn phải đúng nhóm dịch vụ và cách ≤ 10 km |
| Đăng nhập báo sai mật khẩu với tài khoản demo | CSDL cũ: ở thư mục backend chạy `docker compose down -v` rồi `docker compose up -d --build` |
| Metro báo *Unable to resolve module …* sau khi cập nhật app | chạy lại `npm install`, rồi `npx expo start -c` |
