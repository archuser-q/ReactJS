import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api, qk, setOnUnauthorized, setToken, type LoginResult, type User } from '../api';
import { getItem, KEYS, removeItem, setItem } from '../utils/storage';
import { useRealtime } from '../realtime/useRealtime';

type Status = 'booting' | 'guest' | 'authed'; //3 trạng thái của app: đang mở app (booting), chưa đăng nhập (guest), đã đăng nhập (authed)

type AuthValue = { //danh sách những thứ AuthContext đưa cho các màn khác dùng
  status: Status; //app đang ở trạng thái nào trong 3 trạng thái trên
  user: User | null; //thông tin thợ đang đăng nhập (chưa đăng nhập thì null = trống)
  login: (identifier: string, password: string) => Promise<void>; //hàm đăng nhập, LoginScreen gọi
  register: (data: { full_name: string; email: string; password: string }) => Promise<void>; //hàm đăng ký, RegisterScreen gọi
  logout: () => Promise<void>; //hàm đăng xuất, màn Tài khoản gọi
  setUser: (u: User) => void; //hàm cập nhật lại thông tin thợ, màn Thông tin cá nhân gọi sau khi sửa tên, ảnh…
};

const AuthContext = createContext<AuthValue | null>(null); //tạo cái "hộp" chứa các thứ trên, để màn nào cũng lấy ra được

export function AuthProvider({ children }: { children: ReactNode }) { //App.tsx đặt AuthProvider bọc ngoài cả app, nên màn nào cũng dùng được
  const qc = useQueryClient(); //bộ nhớ tạm dữ liệu lấy từ máy chủ (danh sách đơn, ví…)
  const [status, setStatus] = useState<Status>('booting'); //biến trạng thái, lúc mới mở app là 'booting' (đang mở app)
  const [user, setUser] = useState<User | null>(null); //biến thông tin thợ, lúc đầu trống
  const [sessionToken, setSessionToken] = useState<string | null>(null); //biến nhớ token, dùng cho dòng realtime ngay dưới
  // Realtime (Socket.IO) chỉ bật khi đã đăng nhập
  useRealtime(status === 'authed' ? sessionToken : null); //đã đăng nhập thì mở đường nhận tin ngay lập tức từ máy chủ (lời mời mới, đơn thay đổi, tin nhắn, thông báo)

  // ===== PHẦN 1: XOÁ PHIÊN ĐĂNG NHẬP/TOKEN (dùng khi đăng xuất hoặc token hết hạn) =====
  const clearSession = useCallback(async () => {
    setToken(null); //bỏ token ra khỏi bộ gửi yêu cầu lên máy chủ
    setSessionToken(null);
    await removeItem(KEYS.token); //xoá token đã cất trong điện thoại
    setUser(null); //xoá thông tin thợ
    setStatus('guest'); //đổi thành chưa đăng nhập -> RootNavigator mở màn Đăng nhập
    qc.clear(); //xoá dữ liệu tạm của tài khoản cũ
  }, [qc]);

  // ===== PHẦN 2: AuthContext dùng lúc mở app (Phần 2) để xem có token chưa =====
  // Mở app: đọc token đã lưu, kiểm tra token còn hạn
  useEffect(() => { //đoạn này chạy 1 lần lúc mở app
    setOnUnauthorized(() => void clearSession()); //dặn trước: sau này lần gọi máy chủ nào bị báo "token không hợp lệ" (lỗi 401) thì tự đăng xuất
    (async () => {
      const saved = await getItem(KEYS.token); //tìm token đã cất trong điện thoại
      if (!saved) { //không có token (người mới, hoặc đã đăng xuất)
        setStatus('guest'); //thì là chưa đăng nhập -> RootNavigator mở màn Đăng nhập
        return;
      }
      setToken(saved); //có token thì gắn vào bộ gửi yêu cầu
      setSessionToken(saved);
      try {
        const me = await api.me(); //hỏi máy chủ token này là của ai (GET /api/worker/auth/me). Token hết hạn (quá 30 ngày) thì máy chủ báo lỗi
        if (me.role !== 'worker') throw new Error('not worker'); //không phải tài khoản thợ thì coi như lỗi
        setUser(me); //cất thông tin thợ
        setStatus('authed'); //đổi thành đã đăng nhập -> RootNavigator mở Trang chủ (thợ chưa gửi hồ sơ thì mở Hoàn thiện hồ sơ)
      } catch {
        await clearSession(); //token hết hạn hoặc sai thì xoá đi, quay về chưa đăng nhập (Phần 1)
      }
    })();
    return () => setOnUnauthorized(null);
  }, [clearSession]);

  // ===== PHẦN 3: CẤT TOKEN SAU KHI ĐĂNG NHẬP / ĐĂNG KÝ THÀNH CÔNG (Phần E trong luồng) =====
  const loginWithResult = useCallback(
    async (res: LoginResult) => { //res là cái máy chủ gửi về: token + thông tin thợ
      if (res.user.role !== 'worker') throw new Error('Đây không phải tài khoản thợ'); //tài khoản khách hoặc admin thì không cho vào app thợ
      setToken(res.token); //gắn token vào bộ gửi yêu cầu, các lần gọi máy chủ sau tự kèm token
      setSessionToken(res.token);
      await setItem(KEYS.token, res.token); //cất token vào điện thoại (SecureStore, có mã hoá), lần sau mở app khỏi đăng nhập lại
      qc.clear(); //xoá dữ liệu tạm của tài khoản trước (nếu có)
      setUser(res.user); //cất thông tin thợ
      setStatus('authed'); //đổi thành đã đăng nhập -> RootNavigator tự chuyển màn
    },
    [qc],
  );

  // ===== PHẦN 4: ĐĂNG NHẬP, ĐĂNG KÝ =====
  const login = useCallback( //LoginScreen gọi hàm này
    async (identifier: string, password: string) => loginWithResult(await api.login(identifier, password)), //gửi email + mật khẩu lên máy chủ (qua api/index.ts), có kết quả thì đưa cho loginWithResult cất token (Phần 3)
    [loginWithResult],
  );

  const register = useCallback( //RegisterScreen gọi hàm này
    async (data: { full_name: string; email: string; password: string }) => {
      // Đăng ký xong backend trả luôn token (giống app khách) -> vào app ngay
      await loginWithResult(await api.register(data)); //gửi họ tên, email, mật khẩu lên máy chủ (qua api/index.ts), có kết quả thì đưa cho loginWithResult cất token (Phần 3)
    },
    [loginWithResult],
  );

  // ===== PHẦN 5: ĐĂNG XUẤT =====
  const logout = useCallback(async () => { //màn Tài khoản gọi hàm này khi bấm Đăng xuất
    // Tắt nhận đơn trước khi thoát để hệ thống không gửi đơn cho máy đã đăng xuất
    try {
      await api.setAvailability(false); //báo máy chủ tắt nhận đơn
    } catch {
      // bỏ qua
    }
    await clearSession(); //rồi xoá phiên đăng nhập (Phần 1)
  }, [clearSession]);

  // ===== PHẦN 6: ĐƯA CÁC THỨ TRÊN CHO CÁC MÀN DÙNG =====
  const value = useMemo( //gói trạng thái, thông tin thợ và các hàm lại thành 1 gói
    () => ({ status, user, login, register, logout, setUser }),
    [status, user, login, register, logout],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>; //đưa gói đó cho toàn bộ app (children = mọi màn nằm bên trong)
}

export function useAuth(): AuthValue { //các màn gọi useAuth() để lấy gói trên, VD LoginScreen: const { login } = useAuth();
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth phải nằm trong <AuthProvider>'); //chỉ báo lỗi khi lập trình sai, bỏ qua
  return ctx;
}

/** Hồ sơ thợ đầy đủ (dùng chung cache cho mọi màn) */
export function useWorkerMe(opts: { poll?: number } = {}) { //lấy hồ sơ thợ đầy đủ từ máy chủ (GET /api/worker/me): kỹ năng, giấy tờ, trạng thái duyệt… RootNavigator dùng để biết thợ đã gửi hồ sơ chưa
  const { status } = useAuth();
  return useQuery({
    queryKey: qk.me,
    queryFn: api.workerMe,
    enabled: status === 'authed', //chỉ lấy khi đã đăng nhập
    refetchInterval: opts.poll,
  });
}

/*
TÓM TẮT FILE AuthContext:
File AuthContext hiểu đơn giản là: lúc mới mở app lên, nếu chưa có token, hoặc token đã quá hạn 30 ngày, hoặc token sai (ví dụ tài khoản đã bị xoá), thì RootNavigator sẽ dẫn người dùng vào trang Đăng nhập. Còn nếu token vẫn dùng được thì RootNavigator cho vào thẳng Trang chủ, riêng thợ chưa gửi hồ sơ thì vào trang Hoàn thiện hồ sơ.
Ngoài ra, tạo xong tài khoản hoặc đăng nhập xong thì máy chủ sẽ cấp token. AuthContext cất token vào điện thoại user và cập nhật trạng thái thành đã đăng nhập, RootNavigator tự chuyển màn.
Đăng xuất thì AuthContext sẽ tắt nhận đơn trước, rồi mới xoá phiên đăng nhập (bao gồm cả token).
*/
