'use client'
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Layout } from "antd";
import { DownOutlined, UpOutlined } from "@ant-design/icons";
import NavbarComponent from "@/components/common/navbar";
import { lexend } from "@/components/common/publicPage/font";
import { TowerContext } from "./context";
import { findFloor, floors, itemsOf } from "./floors";
import styles from "./tower.module.css";

// Three.js chỉ chạy trên trình duyệt và khá nặng -> tải riêng, không chặn nội dung trang
const TowerCanvas = dynamic(() => import("./TowerCanvas"), { ssr: false });

const StepLink = ({ index, label, children }: { index: number; label: string; children: React.ReactNode }) => {
    const floor = floors[index];
    if (!floor) return <span className={styles.step} data-disabled>{children}</span>;
    return (
        <Link href={floor.path} className={styles.step} aria-label={`${label}: ${floor.name}`} title={floor.name}>
            {children}
        </Link>
    );
};

/**
 * Khung của các trang công khai: tòa nhà 3D bên trái, nội dung trang bên phải.
 * Layout được giữ nguyên khi chuyển trang nên camera bay liền mạch giữa các tầng.
 */
const TowerLayout = ({ children }: { children: React.ReactNode }) => {
    const pathname = usePathname();
    const router = useRouter();
    const { index, itemId } = findFloor(pathname);
    const floor = floors[index];

    // Lựa chọn chỉ có hiệu lực với trang đang mở; sang trang khác thì tự trở về mục ghi trên đường dẫn
    const [choice, setChoice] = useState<{ path: string; id: string | null } | null>(null);
    const [hoveredId, setHoveredId] = useState<string | null>(null);
    const [nudges, setNudges] = useState(0);
    const selectedId = choice?.path === pathname ? choice.id : itemId;
    const lastItemId = useRef(selectedId);
    const selected = itemsOf(floor).find((item) => item.id === selectedId) ?? null;

    const select = useCallback((id: string | null) => {
        setHoveredId(null);
        if (id === selectedId) return;
        const target = itemsOf(floor).find((item) => item.id === id);
        const path = target?.href ?? floor.path;
        if (path !== pathname) router.push(path);
        else setChoice({ path: pathname, id });
    }, [floor, pathname, router, selectedId]);

    const step = useCallback((direction: 1 | -1) => {
        const next = floors[index + direction];
        if (next) router.push(next.path);
    }, [index, router]);

    useEffect(() => {
        const onKeyDown = (event: KeyboardEvent) => {
            if (event.key === "Escape" && !selected?.form) select(null);
        };
        window.addEventListener("keydown", onKeyDown);
        return () => window.removeEventListener("keydown", onKeyDown);
    }, [select, selected]);

    const state = useMemo(() => ({
        floor,
        selected,
        hoveredId,
        select,
        hover: setHoveredId,
        nudge: () => setNudges((count) => count + 1),
        lastItemId,
    }), [floor, selected, hoveredId, select]);

    return (
        <TowerContext.Provider value={state}>
            <Layout>
                <NavbarComponent />
                <main className={`${lexend.className} ${styles.shell}`} data-wide={selected?.wide || undefined}>
                    <div className={styles.stage}>
                        <TowerCanvas
                            floorIndex={index}
                            selectedId={selectedId}
                            hoveredId={hoveredId}
                            nudges={nudges}
                            onPick={(id) => {
                                if (id || !selected?.form) select(id);
                            }}
                            onHover={setHoveredId}
                            onStep={(direction) => {
                                if (!selected?.form) step(direction);
                            }}
                        />
                        <nav className={styles.stepper} aria-label="Chuyển tầng">
                            <StepLink index={index - 1} label="Xuống tầng dưới"><DownOutlined /></StepLink>
                            <span className={styles.level}>Tầng {String(index + 1).padStart(2, "0")}</span>
                            <StepLink index={index + 1} label="Lên tầng trên"><UpOutlined /></StepLink>
                        </nav>
                    </div>
                    {children}
                </main>
            </Layout>
        </TowerContext.Provider>
    );
};

export default TowerLayout;
