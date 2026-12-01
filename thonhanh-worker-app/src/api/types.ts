// Kiểu dữ liệu khớp API backend Node.js (/api/worker/..., src/services/worker/*.js).
// Giờ trả về dạng ISO 8601 có múi giờ (VD "2026-10-19T02:56:16.139Z"); app tự đổi sang giờ Việt Nam để hiển thị.

export type Role = 'customer' | 'worker' | 'admin';

export type User = {
  id: number;
  phone: string | null;
  email: string | null;
  full_name: string;
  avatar_url: string | null;
  role: Role;
  status: string;
  created_at: string;
};

/** Danh sách phân trang theo quy ước chung của nhóm */
export type Paginated<T> = { items: T[]; total: number; page: number; pageSize: number };

export type LoginResult = { token: string; user: User; is_new?: boolean };

// ---------- Hồ sơ ----------

export type DocType = 'id_card_front' | 'id_card_back' | 'portrait' | 'certificate';
export type DocStatus = 'pending' | 'approved' | 'rejected';
export type VerificationStatus = 'pending' | 'approved' | 'rejected';
/** Trạng thái xét duyệt hồ sơ nhìn từ phía thợ: chưa gửi · chờ duyệt · bị từ chối / bỏ duyệt · đã duyệt */
export type ReviewState = 'not_submitted' | 'pending' | 'rejected' | 'approved';
export type Availability = 'online' | 'busy' | 'offline';

export type WorkerDocument = {
  id: number;
  doc_type: DocType;
  file_url: string;
  status: DocStatus;
  reject_reason: string | null;
  created_at: string;
  reviewed_at: string | null;
  /** Chỉ có khi vừa gửi: câu thông báo của máy chủ */
  message?: string;
};

/** Nhóm dịch vụ thợ nhận làm (chỉ được mời đơn thuộc các nhóm này) */
export type WorkerSkill = {
  category_id: number;
  category_name: string;
  service_count: number;
};

export type BankAccount = { bank_name: string; account_number: string; account_holder: string; updated_at: string };

export type Onboarding = {
  verification_status: VerificationStatus;
  submitted_at: string | null;
  has_phone: boolean;
  has_skills: boolean;
  documents: Record<DocType, DocStatus | null>;
  reject_reasons: string[];
  missing: string[];
  can_submit: boolean;
};

export type GeoPoint = { latitude: number; longitude: number; updated_at: string | null };

export type WorkerMe = {
  user: User;
  profile: {
    bio: string | null;
    experience_years: number;
    availability: Availability;
    verification_status: VerificationStatus;
    verification_note: string | null;
    review_state: ReviewState;
    submitted_at: string | null;
    rating_avg: number | null;
    rating_count: number;
    total_jobs: number;
    acceptance_rate: number;
    /** Tỷ lệ tự huỷ sau khi nhận, 30 ngày; null = chưa nhận đơn nào */
    cancel_rate: number | null;
    wallet_balance: number;
    location: GeoPoint | null;
  };
  skills: WorkerSkill[];
  documents: WorkerDocument[];
  bank_account: BankAccount | null;
  onboarding: Onboarding;
  settings: {
    commission_rate: number;
    min_withdrawal: number;
    location_max_age_minutes: number;
  };
};

// ---------- Đơn ----------

export type OrderStatus = 'pending' | 'matching' | 'accepted' | 'on_the_way' | 'arrived' | 'in_progress' | 'completed' | 'cancelled';

export type Offer = {
  id: number;
  order_id: number;
  code: string;
  status: string;
  offered_at: string;
  expires_at: string;
  expires_in_seconds: number;
  timeout_seconds: number;
  distance_km: number | null;
  service_id: number;
  service_name: string;
  category_name: string;
  description: string | null;
  image_urls: string[];
  address_text: string;
  latitude: number;
  longitude: number;
  estimated_price: number;
  estimated_earning: number;
  commission_rate: number;
  customer_name: string;
};

export type JobItem = {
  id: number;
  code: string;
  status: OrderStatus;
  service_id: number;
  service_name: string;
  category_name: string;
  address_text: string;
  latitude: number;
  longitude: number;
  created_at: string;
  accepted_at: string | null;
  started_at: string | null;
  completed_at: string | null;
  cancelled_at: string | null;
  estimated_price: number;
  extra_amount: number;
  final_price: number | null;
  total_amount: number;
  customer_id: number;
  customer_name: string;
  paid: boolean;
  payment_method: 'momo' | 'vnpay' | null;
  net_earning: number | null;
  unread_messages: number;
  /** Số sao khách đánh giá (đơn đã hoàn thành) */
  rating: number | null;
  /** Đơn đã huỷ: ai huỷ (nhìn từ phía thợ đang xem) và lý do */
  cancelled_by_role: 'worker' | 'customer' | 'admin' | 'system' | null;
  cancel_reason: string | null;
  /** Thợ đã "Hủy nhận việc" khi chưa tới, đơn đã chuyển cho thợ khác: chỉ để xem lại, không mở được chi tiết */
  handed_over: boolean;
};

export type JobPhoto = { id: number; kind: 'before' | 'after'; url: string; created_at: string };
export type JobQuote = {
  id: number;
  description: string;
  amount: number;
  status: 'pending' | 'approved' | 'rejected' | 'cancelled';
  created_at: string;
  responded_at: string | null;
};
export type JobPayment = {
  id: number;
  amount: number;
  method: 'momo' | 'vnpay';
  status: 'pending' | 'success' | 'failed' | 'refunded';
  transaction_code: string | null;
  created_at: string;
  paid_at: string | null;
};

export type JobHistory = { from_status: OrderStatus | null; status: OrderStatus; note: string | null; created_at: string };

export type JobDetail = JobItem & {
  description: string | null;
  image_urls: string[];
  cancel_reason: string | null;
  customer: { id: number; full_name: string; phone: string | null; avatar_url: string | null };
  distance_km: number | null;
  history: JobHistory[];
  photos: JobPhoto[];
  extra_quotes: JobQuote[];
  payments: JobPayment[];
  review: { rating: number; comment: string | null; image_urls: string[]; created_at: string } | null;
  earning: { gross_amount: number; commission_amount: number; net_amount: number } | null;
  estimated_earning: number;
  next_status: OrderStatus | null;
  next_action: string | null;
  can_cancel: boolean;
  /** Huỷ khi chưa tới nơi: đơn quay lại tìm thợ khác */
  cancel_requeues: boolean;
  /** Báo giá phát sinh được: đã đến nơi, chưa có báo giá chờ khách và chưa có báo giá được duyệt */
  can_quote: boolean;
  can_add_photos: boolean;
  can_chat: boolean;
  needs_after_photo: boolean;
  /** Đã đến nơi: phải tick đủ các mục an toàn điện trước khi bắt đầu sửa */
  needs_safety_check: boolean;
  /** Lúc thợ xác nhận đã kiểm tra an toàn (khi bắt đầu sửa) */
  safety_checked_at: string | null;
  /** Còn báo giá chờ khách trả lời -> chưa bắt đầu sửa được */
  has_pending_quote: boolean;
  /** Đã xong việc, khách chưa thanh toán qua app (MoMo / VNPay) */
  awaiting_payment: boolean;
  amount_due: number | null;
};

export type JobGroup = 'active' | 'completed' | 'cancelled' | 'history';

export type IncomeStats = { completed: number; net_income: number; gross_income: number };

export type HomeData = {
  availability: Availability;
  verification_status: VerificationStatus;
  verification_note: string | null;
  review_state: ReviewState;
  can_go_online: boolean;
  /** Lý do chưa bật nhận đơn được, câu đầu là câu máy chủ báo khi bấm bật */
  blockers: string[];
  location_fresh: boolean;
  today: IncomeStats;
  week: IncomeStats;
  rating_avg: number | null;
  rating_count: number;
  wallet_balance: number;
  current_offer: Offer | null;
  active_job: JobItem | null;
  unread_notifications: number;
  location: GeoPoint | null;
};

// ---------- Thu nhập, ví ----------

export type Period = 'today' | 'week' | 'month';

export type EarningSummary = {
  period: Period;
  label: string;
  start: string;
  end: string;
  totals: {
    orders: number;
    gross: number;
    commission: number;
    net: number;
  };
  chart: { key: string; label: string; net: number; orders: number }[];
  unpaid_orders: number;
  unpaid_amount: number;
};

export type EarningItem = {
  order_id: number;
  code: string;
  service_name: string;
  gross_amount: number;
  commission_amount: number;
  net_amount: number;
  payment_method: string | null;
  created_at: string;
};

/** Loại biến động ví: thu nhập đơn · rút tiền · hoàn tiền lệnh rút bị từ chối */
export type WalletTxType = 'earning' | 'withdraw';

/** 3 tab của màn Lịch sử ví: Toàn bộ / Tiền vào / Tiền rút */
export type WalletTxKind = 'all' | 'in' | 'out';

export type WalletTx = {
  id: number;
  type: WalletTxType;
  amount: number;
  balance_after: number;
  note: string | null;
  order_id: number | null;
  withdrawal_id: number | null;
  /** Mã giao dịch của lần rút tiền (chỉ dòng rút tiền có) */
  transaction_code: string | null;
  created_at: string;
};

export type Wallet = {
  balance: number;
  available_for_withdrawal: number;
  min_withdrawal: number;
  bank_account: BankAccount | null;
};

/** Lần rút tiền: thành công ngay (giả lập chuyển khoản), mã giao dịch dạng SANDBOX-WD-... */
export type Withdrawal = {
  id: number;
  amount: number;
  bank_name: string;
  account_number: string;
  account_holder: string;
  status: 'completed';
  transaction_code: string;
  created_at: string;
  processed_at: string;
};

// ---------- Đánh giá ----------

export type Review = {
  id: number;
  order_id: number;
  code: string;
  rating: number;
  comment: string | null;
  image_urls: string[];
  customer_name: string;
  service_name: string;
  created_at: string;
};

export type ReviewsPage = Paginated<Review> & {
  summary: { rating_avg: number | null; rating_count: number; distribution: Record<string, number> };
};

// ---------- Khác ----------

export type CatalogCategory = {
  id: number;
  name: string;
  icon_url: string | null;
  description: string | null;
  sort_order: number;
  service_count: number;
};

export type CatalogService = {
  id: number;
  category_id: number;
  category_name: string;
  name: string;
  description: string | null;
  base_price: number;
  unit: string | null;
};

export type Message = {
  id: number;
  order_id: number;
  sender_id: number;
  is_mine: boolean;
  content: string | null;
  image_url: string | null;
  is_read: boolean;
  created_at: string;
};

export type AppNotification = {
  id: number;
  title: string;
  body: string | null;
  /** order | offer | quote | chat | payment | review | verification */
  type: string;
  data: { order_id?: number; offer_id?: number; quote_id?: number; withdrawal_id?: number; kind?: string } | null;
  is_read: boolean;
  created_at: string;
};
