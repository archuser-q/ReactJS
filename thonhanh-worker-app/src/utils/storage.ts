import * as SecureStore from 'expo-secure-store';

/** Lưu token đăng nhập trong SecureStore của điện thoại (mã hoá bởi hệ điều hành). */

export async function getItem(key: string): Promise<string | null> {
  try {
    return await SecureStore.getItemAsync(key);
  } catch {
    return null;
  }
}

export async function setItem(key: string, value: string): Promise<void> {
  try {
    await SecureStore.setItemAsync(key, value);
  } catch {
    // bỏ qua: chỉ giữ trong bộ nhớ
  }
}

export async function removeItem(key: string): Promise<void> {
  try {
    await SecureStore.deleteItemAsync(key);
  } catch {
    // bỏ qua
  }
}

// "_v2": từ bản 2.0 app gọi backend Node.js (cổng 3000, /api)
export const KEYS = {
  token: 'thonhanh_worker_token_v2',
};
