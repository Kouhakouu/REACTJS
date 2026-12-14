import axios from 'axios';
import Cookies from 'js-cookie';

const http = axios.create({
    baseURL: process.env.NEXT_PUBLIC_BACKEND_PORT,
    headers: {
        'Content-Type': 'application/json',
    },
});

// Tự gắn Bearer token (đăng nhập lưu trong cookie "token") cho mọi request
http.interceptors.request.use((config) => {
    const token = Cookies.get('token');
    if (token) {
        config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
});

// Token hết hạn/không hợp lệ → báo AuthProvider đăng xuất (trừ /auth/*: sai mật khẩu cũng là 401)
http.interceptors.response.use(
    (response) => response,
    (error) => {
        const url: string = error?.config?.url || '';
        if (error?.response?.status === 401 && !url.startsWith('/auth/') && typeof window !== 'undefined') {
            window.dispatchEvent(new Event('auth:expired'));
        }
        return Promise.reject(error);
    }
);

export default http;
