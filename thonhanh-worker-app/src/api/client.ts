/**
 * HTTP client gọi backend Node.js của nhóm (THỢ NHANH API, /api/worker/...).
 * - Tự gắn token (Authorization: Bearer), timeout 15 giây
 * - Quy ước chung của nhóm: trả JSON trực tiếp, lỗi dạng { message } (đã là câu tiếng Việt),
 *   danh sách dạng { items, total, page, pageSize }
 */
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { apiUrl } from '../config/env';

const TIMEOUT_MS = 15000;
const UPLOAD_TIMEOUT_MS = 60000;
const UPLOAD_RETRIES = 2; // rớt kết nối khi gửi ảnh thì tự gửi lại tối đa 2 lần
const UPLOAD_RETRY_DELAY_MS = 1000; // chờ 1 giây trước mỗi lần gửi lại

let token: string | null = null;
let onUnauthorized: (() => void) | null = null;

export function setToken(t: string | null) {
  token = t;
}

export function getToken() {
  return token;
}

export function setOnUnauthorized(cb: (() => void) | null) {
  onUnauthorized = cb;
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

function errorMessage(body: unknown, status: number): string {
  const msg = (body as { message?: unknown } | null)?.message;
  if (typeof msg === 'string' && msg && msg !== 'Internal server error') {
    if (msg === 'Already exists') return 'Dữ liệu đã tồn tại';
    if (msg === 'API not found') return 'Máy chủ chưa hỗ trợ chức năng này (kiểm tra phiên bản backend)';
    return msg;
  }
  if (status === 413) return 'Ảnh quá lớn';
  if (status >= 500) return 'Máy chủ đang gặp sự cố, vui lòng thử lại sau';
  return `Lỗi ${status}`;
}

type Query = Record<string, string | number | boolean | null | undefined>;

async function request<T>(method: string, path: string, body?: unknown, query?: Query, timeout = TIMEOUT_MS, isForm = false): Promise<T> {
  const base = apiUrl();
  let url = base + path;
  if (query) {
    const qs = Object.entries(query)
      .filter(([, v]) => v !== undefined && v !== null && v !== '')
      .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`)
      .join('&');
    if (qs) url += `?${qs}`;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  let res: Response;
  try {
    res = await fetch(url, {
      method,
      headers: {
        Accept: 'application/json',
        ...(body !== undefined && !isForm ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body === undefined ? undefined : isForm ? (body as FormData) : JSON.stringify(body),
      signal: controller.signal,
      credentials: 'omit',
    });
  } catch {
    throw new ApiError(controller.signal.aborted ? 'Máy chủ phản hồi quá lâu, vui lòng thử lại.' : networkMessage(base), 0);
  } finally {
    clearTimeout(timer);
  }

  const json = await res.json().catch(() => null);
  if (!res.ok) {
    if (res.status === 401 && token && onUnauthorized) onUnauthorized();
    throw new ApiError(errorMessage(json, res.status), res.status);
  }
  return json as T;
}

export const http = {
  get: <T>(path: string, query?: Query) => request<T>('GET', path, undefined, query),
  post: <T>(path: string, body?: unknown) => request<T>('POST', path, body ?? {}),
  patch: <T>(path: string, body?: unknown) => request<T>('PATCH', path, body ?? {}),
  put: <T>(path: string, body?: unknown) => request<T>('PUT', path, body ?? {}),
  del: <T>(path: string) => request<T>('DELETE', path),
};

function networkMessage(base: string) {
  return `Không kết nối được máy chủ (${base}). Kiểm tra mạng / địa chỉ máy chủ.`;
}

/** Ảnh chọn từ máy (expo-image-picker) */
export type LocalImage = {
  uri: string;
  mimeType?: string | null;
  fileName?: string | null;
  file?: Blob | null;
  width?: number;
  height?: number;
};

/** Cạnh dài tối đa của ảnh gửi lên: đủ rõ để xem giấy tờ / hiện trạng, nhẹ (~300–600 KB) để gửi nhanh bằng 4G */
const MAX_SIDE = 1600;

/**
 * Thu nhỏ + nén ảnh trước khi gửi. Camera điện thoại bây giờ chụp 50–200 MP (5–15 MB/ảnh):
 * gửi nguyên ảnh vừa chậm, vừa vượt giới hạn 8 MB của máy chủ. Lỗi khi thu nhỏ thì gửi ảnh gốc.
 */
async function shrink(img: LocalImage): Promise<LocalImage> {
  try {
    const ctx = ImageManipulator.manipulate(img.uri);
    const w = img.width ?? 0;
    const h = img.height ?? 0;
    if (w && h && Math.max(w, h) > MAX_SIDE) ctx.resize(w >= h ? { width: MAX_SIDE } : { height: MAX_SIDE });
    const ref = await ctx.renderAsync();
    const out = await ref.saveAsync({ compress: 0.72, format: SaveFormat.JPEG });
    return { uri: out.uri, mimeType: 'image/jpeg', fileName: `photo-${Date.now()}.jpg`, file: null, width: out.width, height: out.height };
  } catch {
    return img;
  }
}

/**
 * Gửi multipart bằng XMLHttpRequest của React Native.
 * Từ Expo SDK 54, `fetch` toàn cục là `expo/fetch`: không gửi được tệp dạng { uri } trong FormData
 * (báo lỗi trước cả khi kết nối). XMLHttpRequest vẫn đọc tệp từ uri và gửi bằng mạng gốc của máy.
 */
function xhrPost(path: string, form: FormData, timeout: number): Promise<{ status: number; body: unknown }> {
  const base = apiUrl();
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', base + path);
    xhr.setRequestHeader('Accept', 'application/json');
    if (token) xhr.setRequestHeader('Authorization', `Bearer ${token}`);
    xhr.timeout = timeout;
    xhr.onload = () => {
      let body: unknown = null;
      try {
        body = JSON.parse(xhr.responseText);
      } catch {
        body = null;
      }
      resolve({ status: xhr.status, body });
    };
    // rớt kết nối giữa chừng: đánh dấu dropped để uploadImage biết mà gửi lại (hết giờ chờ thì không gửi lại)
    xhr.onerror = () => reject(Object.assign(new ApiError(networkMessage(base), 0), { dropped: true }));
    xhr.ontimeout = () => reject(new ApiError('Mạng chậm, gửi ảnh quá lâu. Thử lại hoặc chọn ảnh khác.', 0));
    xhr.send(form);
  });
}

/** Gửi ảnh lên POST /api/uploads; rớt kết nối thì chờ 1 giây rồi gửi lại, tối đa UPLOAD_RETRIES lần */
async function postImage(uri: string, name: string, type: string): Promise<{ status: number; body: unknown }> {
  for (let attempt = 0; ; attempt++) {
    const form = new FormData(); // tạo form mới cho mỗi lần gửi
    form.append('file', { uri, name, type } as unknown as Blob);
    try {
      return await xhrPost('/uploads', form, UPLOAD_TIMEOUT_MS);
    } catch (e) {
      const dropped = (e as { dropped?: boolean }).dropped === true;
      if (!dropped || attempt >= UPLOAD_RETRIES) throw e; // lỗi khác, hoặc đã gửi lại đủ số lần: báo lỗi như cũ
      await new Promise((r) => setTimeout(r, UPLOAD_RETRY_DELAY_MS));
    }
  }
}

/** Tải ảnh lên POST /api/uploads, trả về URL công khai */
export async function uploadImage(original: LocalImage): Promise<string> {
  const img = await shrink(original);
  const name = img.fileName || `photo-${Date.now()}.jpg`;
  const type = img.mimeType || 'image/jpeg';
  const { status, body } = await postImage(img.uri, name, type);
  if (status < 200 || status >= 300) {
    if (status === 401 && token && onUnauthorized) onUnauthorized();
    throw new ApiError(errorMessage(body, status), status);
  }
  return (body as { url: string }).url;
}

export function errMsg(e: unknown): string {
  if (e instanceof Error) return e.message;
  return 'Đã có lỗi xảy ra';
}
