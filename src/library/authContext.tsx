"use client";
import { createContext, useState, useEffect, ReactNode } from "react";
import { useRouter } from "next/navigation";
import Cookies from "js-cookie";
import { decodeJwtPayload, isJwtExpired } from "@/utils/jwt";

// Cookie token sống đúng bằng JWT (backend cấp 2 giờ) thay vì cố định 1 ngày,
// để middleware không cho vào trang khi mọi API đều trả 401.
const tokenCookieOptions = (token: string): Cookies.CookieAttributes => {
    const exp = decodeJwtPayload(token)?.exp;
    return {
        expires: typeof exp === "number" ? new Date(exp * 1000) : 1,
        sameSite: "strict",
        secure: typeof window !== "undefined" && window.location.protocol === "https:",
    };
};

// Request tới backend (trừ /auth/* — đăng nhập sai mật khẩu cũng trả 401) có token mà bị 401
// → phiên đã hết hạn/không hợp lệ
const isBackendSessionExpired = (url: string, status: number) => {
    const base = process.env.NEXT_PUBLIC_BACKEND_PORT;
    return status === 401 && !!base && url.startsWith(base) && !url.startsWith(`${base}/auth/`);
};

interface User {
    id: number;
    email: string;
    role: string;
    fullName: string;
    gradeLevel?: string;    // chuỗi "6,7,8,9" – các khối quản lý phụ trách
    gradeLevels?: string[]; // cũng dữ liệu đó dưới dạng mảng
    status?: number; // chỉ áp dụng cho trợ giảng: 0 = chưa kích hoạt, 1 = đã kích hoạt
}

interface AuthContextType {
    user: User | null;
    token: string | null;
    initialized: boolean; // đã đọc xong user/token từ localStorage chưa
    login: (userData: { user: User, token: string }) => void;
    logout: () => void;
    updateUser: (updated: User) => void;
}

export const AuthContext = createContext<AuthContextType>({
    user: null,
    token: null,
    initialized: false,
    login: () => { },
    logout: () => { },
    updateUser: () => { },
});

export const AuthProvider = ({ children }: { children: ReactNode }) => {
    const [user, setUser] = useState<User | null>(null);
    const [token, setToken] = useState<string | null>(null);
    const [initialized, setInitialized] = useState(false);
    const router = useRouter();

    useEffect(() => {
        const storedUser = localStorage.getItem("user");
        const storedToken = Cookies.get("token");

        let parsedUser: User | null = null;
        try {
            parsedUser = storedUser ? JSON.parse(storedUser) : null;
        } catch {
            localStorage.removeItem("user"); // dữ liệu hỏng thì bỏ, tránh sập toàn app
        }

        if (parsedUser && storedToken && !isJwtExpired(decodeJwtPayload(storedToken))) {
            setUser(parsedUser);
            setToken(storedToken);
        } else if (storedToken || parsedUser) {
            // Thiếu 1 trong 2 hoặc token đã hết hạn → dọn sạch để trạng thái nhất quán
            localStorage.removeItem("user");
            Cookies.remove("token");
        }
        setInitialized(true);
    }, []);

    // Bắt 401 toàn cục: fetch (đa số component) + axios (customAxios) → đăng xuất về trang login
    useEffect(() => {
        const handleExpired = () => {
            if (!Cookies.get("token") && !localStorage.getItem("user")) return; // đã xử lý rồi
            setUser(null);
            setToken(null);
            localStorage.removeItem("user");
            Cookies.remove("token");
            router.replace("/auth/login");
        };

        const originalFetch = window.fetch;
        window.fetch = async (...args: Parameters<typeof fetch>) => {
            const res = await originalFetch(...args);
            const input = args[0];
            const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
            if (isBackendSessionExpired(url, res.status)) handleExpired();
            return res;
        };
        window.addEventListener("auth:expired", handleExpired);
        return () => {
            window.fetch = originalFetch;
            window.removeEventListener("auth:expired", handleExpired);
        };
    }, [router]);


    const login = ({ user, token }: { user: User, token: string }) => {
        setUser(user);
        setToken(token);
        localStorage.setItem("user", JSON.stringify(user));
        Cookies.set("token", token, tokenCookieOptions(token));

        // Điều hướng dựa trên vai trò
        if (user.role === "ADMIN") {
            router.push("/dashboard");
        } else if (user.role === "TEACHER") {
            router.push("/teacher");
        } else if (user.role === "MANAGER") {
            router.push("/manager");
        } else if (user.role === "ASSISTANT") {
            // Chưa kích hoạt (status !== 1) -> phải làm test + nhập mã ở /quiz
            if (user.status === 1) {
                router.push("/assistant");
            } else {
                router.push("/quiz");
            }
        } else if (user.role === "STUDENT") {
            router.push("/student");
        }

    };


    const updateUser = (updated: User) => {
        setUser(updated);
        localStorage.setItem("user", JSON.stringify(updated));
    };

    const logout = () => {
        setUser(null);
        setToken(null);
        localStorage.removeItem("user");
        Cookies.remove("token");
        router.replace("/auth/login");
    };

    return (
        <AuthContext.Provider value={{ user, token, initialized, login, logout, updateUser }}>
            {children}
        </AuthContext.Provider>
    );
};
