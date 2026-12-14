// Đọc payload JWT phía client / middleware (KHÔNG xác thực chữ ký — chỉ dùng để điều hướng UI;
// quyền thật vẫn do backend kiểm tra bằng JWT_SECRET).
export interface JwtPayload {
    userId?: number;
    role?: string;
    exp?: number; // giây kể từ epoch
}

export const decodeJwtPayload = (token: string | undefined | null): JwtPayload | null => {
    if (!token) return null;
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    try {
        const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
        const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
        return JSON.parse(atob(padded));
    } catch {
        return null;
    }
};

// Token hết hạn (hoặc hỏng) → coi như chưa đăng nhập
export const isJwtExpired = (payload: JwtPayload | null, skewSeconds = 10): boolean => {
    if (!payload) return true;
    if (typeof payload.exp !== 'number') return false;
    return payload.exp * 1000 <= Date.now() + skewSeconds * 1000;
};

// Trang chủ theo vai trò (đồng bộ với điều hướng trong AuthContext.login)
export const ROLE_HOME: Record<string, string> = {
    ADMIN: '/dashboard',
    TEACHER: '/teacher',
    MANAGER: '/manager',
    ASSISTANT: '/assistant',
    STUDENT: '/student',
};
