"use client";
import React from "react";
import { ConfigProvider, theme } from "antd";
import { lexend } from "@/components/common/publicPage/font";
import { useTower } from "@/components/tower/context";
import styles from "./authPage.module.css";

/** Biểu mẫu antd theo tông nền tối của tòa nhà */
const formTheme = {
    algorithm: theme.darkAlgorithm,
    token: {
        colorPrimary: "#ffd60a",
        colorInfo: "#ffd60a",
        colorLink: "#ffd60a",
        colorText: "#ffffff",
        colorTextPlaceholder: "#8f9bcb",
        colorBgContainer: "#141d52",
        colorBgElevated: "#18225c",
        colorBorder: "#4a589f",
        colorSplit: "rgba(185, 196, 238, 0.26)",
        colorError: "#ff8087",
        borderRadius: 12,
        controlHeight: 44,
        controlHeightLG: 48,
        fontSize: 15,
        fontFamily: lexend.style.fontFamily,
    },
    components: {
        // Ghi thẳng màu vì thuật toán nền tối làm nút vàng bị xỉn
        Button: {
            colorPrimary: "#ffd60a",
            colorPrimaryHover: "#ffe45c",
            colorPrimaryActive: "#e6c000",
            primaryColor: "#071a5e",
            fontWeight: 600,
            primaryShadow: "none",
        },
    },
};

/** Khung của biểu mẫu đăng nhập và đăng ký: đồ vật trong phòng nảy lên mỗi khi chuyển ô nhập */
const AuthPage = ({ children }: { children: React.ReactNode }) => {
    const { nudge } = useTower();
    return (
        <ConfigProvider theme={formTheme}>
            <div className={styles.form} onFocusCapture={nudge}>{children}</div>
        </ConfigProvider>
    );
};

export default AuthPage;
