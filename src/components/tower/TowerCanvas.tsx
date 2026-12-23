'use client'
import React, { useEffect, useRef } from "react";
import { lexend } from "@/components/common/publicPage/font";
import { floors, itemsOf } from "./floors";
import { createTower, Tower } from "./three/engine";
import styles from "./tower.module.css";

interface TowerCanvasProps {
    floorIndex: number;
    selectedId: string | null;
    hoveredId: string | null;
    /** Tăng lên một thì đồ vật đang chọn nảy một lần */
    nudges: number;
    onPick: (itemId: string | null) => void;
    onHover: (itemId: string | null) => void;
    onStep: (direction: 1 | -1) => void;
}

/** Tòa nhà 3D và các chấm đánh dấu đồ vật bấm được. Cảnh chỉ dựng một lần, đổi trang thì camera bay sang tầng khác */
const TowerCanvas = (props: TowerCanvasProps) => {
    const { floorIndex, selectedId, hoveredId, nudges } = props;
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const markersRef = useRef<HTMLDivElement>(null);
    const towerRef = useRef<Tower | null>(null);
    const latest = useRef(props);
    useEffect(() => {
        latest.current = props;
    });

    useEffect(() => {
        const canvas = canvasRef.current;
        const markers = markersRef.current;
        if (!canvas || !markers) return;
        let cancelled = false;
        const { fontFamily } = lexend.style;
        const start = () => {
            if (cancelled) return;
            const tower = createTower({
                canvas,
                floors,
                markers,
                fontFamily,
                initialFloor: latest.current.floorIndex,
                onPick: (id) => latest.current.onPick(id),
                onHover: (id) => latest.current.onHover(id),
                onStep: (direction) => latest.current.onStep(direction),
            });
            tower?.setSelected(latest.current.selectedId);
            towerRef.current = tower;
        };
        // Chữ trên tường vẽ bằng canvas nên phải đợi phông tải xong
        Promise.all(["Tầng", "ẤđưỉớA1"].map((sample) => document.fonts.load(`700 40px ${fontFamily}`, sample))).then(start, start);
        return () => {
            cancelled = true;
            towerRef.current?.dispose();
            towerRef.current = null;
        };
    }, []);

    useEffect(() => {
        towerRef.current?.setFloor(floorIndex);
        towerRef.current?.setSelected(selectedId);
    }, [floorIndex, selectedId]);

    useEffect(() => {
        towerRef.current?.setHovered(hoveredId);
    }, [hoveredId]);

    useEffect(() => {
        if (nudges) towerRef.current?.nudge();
    }, [nudges]);

    const items = itemsOf(floors[floorIndex]).filter((item) => item.prop);

    return (
        <div aria-hidden="true">
            <canvas ref={canvasRef} className={styles.canvas} />
            <div ref={markersRef} className={styles.markers} data-moving="true">
                {items.map((item) => (
                    <div
                        key={`${floorIndex}-${item.id}`}
                        className={styles.marker}
                        data-active={item.id === hoveredId || item.id === selectedId || undefined}
                    >
                        <span>{item.title}</span>
                    </div>
                ))}
            </div>
        </div>
    );
};

export default TowerCanvas;
