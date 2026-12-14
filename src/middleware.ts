import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { decodeJwtPayload, isJwtExpired, ROLE_HOME } from "@/utils/jwt";

// Khu vực → vai trò được phép vào. /quiz chỉ cần đăng nhập (trợ giảng mới làm test nội quy).
const AREA_ROLES: { prefix: string; roles: string[] | null }[] = [
    { prefix: "/dashboard", roles: ["ADMIN"] },
    { prefix: "/assistant", roles: ["ASSISTANT"] },
    { prefix: "/teacher", roles: ["TEACHER"] },
    { prefix: "/manager", roles: ["MANAGER"] },
    { prefix: "/student", roles: ["STUDENT"] },
    { prefix: "/quiz", roles: null },
];

const redirectToLogin = (request: NextRequest) => {
    const res = NextResponse.redirect(new URL("/auth/login", request.url));
    res.cookies.delete("token"); // token hỏng/hết hạn thì xoá luôn để không lặp lại
    return res;
};

export function middleware(request: NextRequest) {
    const { pathname } = request.nextUrl;
    const area = AREA_ROLES.find(a => pathname === a.prefix || pathname.startsWith(a.prefix + "/"));
    if (!area) return NextResponse.next();

    const token = request.cookies.get("token")?.value;
    const payload = decodeJwtPayload(token);

    // Chưa đăng nhập, token hỏng hoặc đã hết hạn (JWT backend sống 2 giờ)
    if (!token || isJwtExpired(payload)) {
        return redirectToLogin(request);
    }

    // Sai vai trò → đưa về trang chủ của vai trò đó (backend vẫn chặn dữ liệu bằng requireRole)
    if (area.roles && !area.roles.includes(payload?.role ?? "")) {
        const home = ROLE_HOME[payload?.role ?? ""];
        return home ? NextResponse.redirect(new URL(home, request.url)) : redirectToLogin(request);
    }

    return NextResponse.next();
}

export const config = {
    matcher: [
        "/dashboard/:path*",
        "/assistant/:path*",
        "/teacher/:path*",
        "/manager/:path*",
        "/student/:path*",
        "/quiz",
    ],
};
