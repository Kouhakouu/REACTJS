/** Thông tin liên hệ của câu lạc bộ, dùng chung cho chân trang, trang Liên hệ và các trang tuyển sinh */

export const HOTLINE = "1900 368 662";
export const HOTLINE_HREF = `tel:${HOTLINE.replace(/\s/g, "")}`;

export const EMAIL = "info@cskh.cmath.edu.vn";

/** mapName: tên địa điểm của cơ sở trên Google Maps */
export const BRANCHES = [
    { address: "NTT12, Thống Nhất Complex, 82 Nguyễn Tuân, Thanh Xuân, Hà Nội", mapName: "CMath Thanh Xuân CS1" },
    { address: "02, Liền kề 1, 90 Nguyễn Tuân, Thanh Xuân, Hà Nội", mapName: "CMath Thanh Xuân CS2" },
    { address: "12A Lô C, KDT A10, Nam Trung Yên, Trung Hòa, Cầu Giấy, Hà Nội", mapName: "CMath Cầu Giấy" },
    { address: "15, Liền kề 4, 90 Nguyễn Tuân, Thanh Xuân, Hà Nội", mapName: "CMath Thanh Xuân CS4" },
];

export const ONLINE_CHANNELS = [
    { name: "Website", address: "cmath.edu.vn" },
    { name: "Facebook", address: "fb.com/clbtoanhocmuonmau" },
    { name: "Youtube", address: "youtube.com/@cmatheducation1800" },
    { name: "Tiktok", address: "tiktok.com/@toanthaycan" },
] as const;
