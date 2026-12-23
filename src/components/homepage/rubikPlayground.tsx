'use client'
import React, { useCallback, useRef, useState } from "react";
import dynamic from "next/dynamic";
import type { HeroCubeApi } from "./three/HeroCube";
import styles from "./rubikPlayground.module.css";

const HeroCube = dynamic(() => import("./three/HeroCube"), { ssr: false });

/** Khối Rubik chơi được: kéo một ô màu để xoay lớp */
const RubikPlayground = () => {
    const stageRef = useRef<HTMLDivElement>(null);
    const [cube, setCube] = useState<HeroCubeApi | null>(null);
    const [busy, setBusy] = useState(false);
    const [solvedByUser, setSolvedByUser] = useState(false);

    const handleReady = useCallback((api: HeroCubeApi) => setCube(api), []);
    const handleBusyChange = useCallback((value: boolean) => {
        setBusy(value);
        if (value) setSolvedByUser(false);
    }, []);

    return (
        <div>
            <div className={styles.box}>
                <HeroCube
                    stageRef={stageRef}
                    className={styles.canvas}
                    onReady={handleReady}
                    onBusyChange={handleBusyChange}
                    onSolved={setSolvedByUser}
                />
                <div ref={stageRef} className={styles.stage} />
            </div>
            <div className={styles.buttons}>
                <button type="button" disabled={!cube || busy} onClick={() => cube?.scramble()}>Xáo trộn</button>
                <button type="button" disabled={!cube || busy} onClick={() => cube?.solve()}>Giải giúp em</button>
            </div>
            <p className={styles.hint} aria-live="polite">
                {solvedByUser
                    ? "Tuyệt vời, bạn đã tự giải xong khối Rubik!"
                    : "Kéo một ô màu để xoay lớp, kéo ra ngoài để xoay cả khối"}
            </p>
        </div>
    );
};

export default RubikPlayground;
