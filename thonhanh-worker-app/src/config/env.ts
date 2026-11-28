import { Platform } from 'react-native';
import Constants from 'expo-constants';

/**
 * Địa chỉ API backend (Node.js, cổng 3000, tiền tố /api):
 *  1. EXPO_PUBLIC_API_URL trong file .env (nếu có)
 *  2. Tự đoán: IP của máy đang chạy Expo (điện thoại quét QR bằng Expo Go), cổng 3000
 *     -> chạy backend cùng máy với Expo là app tự tìm được, không cần cấu hình
 */
const API_PORT = 3000;

function detectApiUrl(): string {
  const fromEnv = process.env.EXPO_PUBLIC_API_URL?.trim();
  if (fromEnv) return fromEnv.replace(/\/+$/, '').replace(/\/api$/, '') + '/api';
  const hostUri =
    Constants.expoConfig?.hostUri ?? (Constants as unknown as { expoGoConfig?: { debuggerHost?: string } }).expoGoConfig?.debuggerHost;
  const host = hostUri?.split(':')[0];
  if (host && host !== 'localhost' && host !== '127.0.0.1') return `http://${host}:${API_PORT}/api`;
  return Platform.OS === 'android' ? `http://10.0.2.2:${API_PORT}/api` : `http://localhost:${API_PORT}/api`;
}

const API_URL = detectApiUrl();

export const apiUrl = () => API_URL;

/** Gốc máy chủ (không có /api) — dùng cho Socket.IO và ảnh /media */
export const serverUrl = () => API_URL.replace(/\/api$/, '');

/**
 * Ảnh do backend lưu có dạng http://<máy chủ>/media/... ghi theo địa chỉ lúc tải lên (VD dữ liệu mẫu
 * "http://localhost:3000/media/..."). Điện thoại không mở được localhost, nên với địa chỉ nội bộ
 * thì đổi phần máy chủ sang máy chủ app đang dùng.
 */
const LOCAL_MEDIA = /^https?:\/\/(?:localhost|127\.0\.0\.1|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.\d+\.\d+\.\d+)(?::\d+)?(?=\/media\/)/i;

export function mediaUri(url: string): string;
export function mediaUri(url: string | null | undefined): string | undefined;
export function mediaUri(url: string | null | undefined): string | undefined {
  if (!url) return undefined;
  return url.replace(LOCAL_MEDIA, serverUrl());
}
