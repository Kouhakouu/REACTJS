import type { ReactNode } from "react";
import type { ModelKind } from "@/components/common/three/models";

/** Đồ vật trong phòng. Loại "toy" dùng lại các mô hình toán học trong common/three/models.ts */
export type PropKind =
    // Đặt trên sàn hoặc trên mặt bàn, gốc tọa độ ở đáy
    | "toy"
    | "torch"
    | "desk"
    | "flipchart"
    | "easel"
    | "rubik"
    | "megaphone"
    | "telescope"
    | "quill"
    | "plant"
    | "cactus"
    | "sofa"
    | "medal"
    | "cup"
    | "globe"
    | "gradcap"
    | "letterBlocks"
    | "geometryKit"
    | "bookStack"
    | "backpack"
    | "signpost"
    | "retroPhone"
    | "clock"
    | "notebook"
    | "newspaper"
    | "house"
    | "mailbox"
    | "laptop"
    | "television"
    | "smartphone"
    | "door"
    | "idCard"
    | "likeBadge"
    | "table"
    | "pedestal"
    | "rug"
    // Treo tường, gốc tọa độ ở giữa mặt lưng
    | "blackboard"
    | "picture"
    | "certificate"
    | "shelf"
    | "window"
    | "bunting";

export interface PropSpec {
    kind: PropKind;
    /** Vị trí trong phòng: x từ trái sang phải, y từ sàn lên, z từ tường sau (-3) ra phía người xem (3) */
    at: [number, number, number];
    /** Góc xoay quanh trục đứng, tính bằng độ */
    turn?: number;
    scale?: number;
    color?: string;
    digit?: number;
    text?: string;
    /** Ảnh cho "picture", "easel", "newspaper" */
    image?: string;
    /** Bề ngang của "shelf", "table", "rug", "picture" */
    width?: number;
    /** Chiều cao của "toy", "table", "pedestal" */
    height?: number;
    model?: ModelKind;
}

/** Một mục của trang: có đồ vật minh họa trong phòng, bấm vào thì hiện phần chi tiết */
export interface FloorItem {
    id: string;
    title: string;
    /** Bỏ trống thì mục chỉ có trong danh sách, không có đồ vật trong phòng */
    prop?: PropSpec;
    detail: ReactNode;
    /** Mục có đường dẫn riêng, ví dụ /courses/primary: chọn mục là sang đường dẫn đó */
    href?: string;
    /** Nới rộng cột thông tin, dùng cho bài viết dài */
    wide?: boolean;
    /** Mục là biểu mẫu: lăn chuột, kéo cảnh hay phím Esc không làm thoát ra, tránh mất nội dung đang nhập */
    form?: boolean;
}

export interface FloorGroup {
    title?: string;
    text?: string;
    items: FloorItem[];
}

export interface FloorLook {
    wall: string;
    /** Tường bên phải */
    accent: string;
    ground: string;
    /** Màu chữ số tầng trên tường */
    ink: string;
}

/** Một tầng của tòa nhà = một trang công khai */
export interface Floor {
    path: string;
    /** Tên ngắn viết trên tường và trên nút đổi tầng */
    name: string;
    headline: ReactNode;
    lead?: string;
    tags?: string[];
    actions?: ReactNode;
    look: FloorLook;
    /** Đồ trang trí, không bấm được */
    decor: PropSpec[];
    groups: FloorGroup[];
}
