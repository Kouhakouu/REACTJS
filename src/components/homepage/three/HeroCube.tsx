'use client'
import React, { useEffect, useRef } from "react";
import * as THREE from "three";
import { Axis, RubikCube } from "@/components/common/three/rubik";
import { createStage } from "@/components/common/three/stage";

export interface HeroCubeApi {
    scramble: () => void;
    solve: () => void;
}

interface HeroCubeProps {
    /** Ô trống trong bố cục mà khối Rubik phải nằm vừa vào */
    stageRef: React.RefObject<HTMLElement>;
    className?: string;
    onReady: (api: HeroCubeApi) => void;
    onBusyChange: (busy: boolean) => void;
    onSolved: (byUser: boolean) => void;
}

// Đường chéo khối 3x3x3 là ~5.2
const CUBE_SPAN = 5.3;
/** Kéo quá chừng này pixel mới tính là xoay, để chạm nhẹ không làm lệch khối */
const DRAG_THRESHOLD = 5;
/** Quãng kéo (theo cạnh một ô) để lớp quay được 1 radian — càng nhỏ càng nhạy */
const UNITS_PER_RADIAN = 0.8;
/** Khối đứng yên bao lâu sau lần chạm cuối, để người chơi có thời gian nghĩ */
const IDLE_DELAY = 15000;

const WORLD_X = new THREE.Vector3(1, 0, 0);
const WORLD_Y = new THREE.Vector3(0, 1, 0);

interface Drag {
    id: number;
    startX: number;
    startY: number;
    lastX: number;
    lastY: number;
    mode: "pending" | "layer" | "orbit";
    /** Hướng trên màn hình (pixel / đơn vị) làm lớp quay theo chiều dương */
    direction: THREE.Vector2;
    angle: number;
    velocity: number;
    lastMoveAt: number;
}

const dominantAxis = (v: THREE.Vector3): Axis => {
    const x = Math.abs(v.x);
    const y = Math.abs(v.y);
    const z = Math.abs(v.z);
    if (x >= y && x >= z) return "x";
    return y >= z ? "y" : "z";
};

const HeroCube = ({ stageRef, className, onReady, onBusyChange, onSolved }: HeroCubeProps) => {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    // Giữ callback mới nhất trong ref để cảnh 3D chỉ phải dựng một lần
    const callbacks = useRef({ onReady, onBusyChange, onSolved });
    useEffect(() => {
        callbacks.current = { onReady, onBusyChange, onSolved };
    });

    useEffect(() => {
        const canvas = canvasRef.current;
        const stageElement = stageRef.current;
        if (!canvas || !stageElement) return;

        const cube = new RubikCube();
        cube.group.rotation.set(0.42, -0.68, 0);
        cube.onBusyChange = (busy) => callbacks.current.onBusyChange(busy);
        cube.onSolved = (byUser) => callbacks.current.onSolved(byUser);

        const spin = new THREE.Quaternion();
        let drag: Drag | null = null;
        let hovering = false;
        let lastInteraction = -Infinity;

        const stage = createStage({
            canvas,
            stageElement,
            span: CUBE_SPAN,
            wave: { low: "#4d80ff", high: "#ffd41f" },
            onFrame: (delta, now, scrolled) => {
                if (stage && !stage.reducedMotion) {
                    // Cuộn xuống thì khối Rubik tách dần thành 26 mảnh
                    cube.spread = 1 + 1.3 * Math.pow(scrolled, 1.4);
                    if (!drag && !hovering && now - lastInteraction > IDLE_DELAY) {
                        // Quay quanh trục đứng của chính khối để độ nghiêng luôn giữ nguyên
                        spin.setFromAxisAngle(WORLD_Y, delta * 0.22);
                        cube.group.quaternion.multiply(spin).normalize();
                    }
                }
                cube.update(delta);
            },
        });
        if (!stage) return;
        stage.scene.add(cube.group);

        const pick = (clientX: number, clientY: number) => {
            stage.aim(clientX, clientY);
            return stage.raycaster.intersectObjects(cube.bodies, false)[0];
        };

        /** Từ điểm chạm và hướng kéo, chọn lớp sẽ xoay. Trả về false nếu không chạm vào khối */
        const startLayer = (d: Drag, dx: number, dy: number) => {
            // Khối đang tự xoay dở thì dừng lại nhường người chơi
            window.clearTimeout(introTimer);
            cube.interrupt();
            cube.group.updateMatrixWorld(true);
            const hit = pick(d.startX, d.startY);
            if (!hit) return false;

            // Xác định mặt theo vị trí điểm chạm, không theo pháp tuyến:
            // bấm vào khe giữa hai ô sẽ trúng cạnh vát có pháp tuyến lệch hướng
            const point = cube.group.worldToLocal(hit.point.clone());
            const face = dominantAxis(point);
            const grid = hit.object.parent!.position.clone().divideScalar(cube.spread).round();
            const project = (p: THREE.Vector3) => stage.toScreen(cube.group.localToWorld(p.clone()));
            const origin = project(point);

            let best = { score: -1, tangent: new THREE.Vector3(), direction: new THREE.Vector2() };
            for (const axis of ["x", "y", "z"] as Axis[]) {
                if (axis === face) continue;
                const tangent = new THREE.Vector3();
                tangent[axis] = 1;
                const direction = project(point.clone().add(tangent)).sub(origin);
                const score = Math.abs(direction.x * dx + direction.y * dy) / Math.max(1, direction.length());
                if (score > best.score) best = { score, tangent, direction };
            }

            const normal = new THREE.Vector3();
            normal[face] = Math.sign(point[face]);
            const rotation = normal.cross(best.tangent);
            const axis = dominantAxis(rotation);
            if (!cube.grab(axis, grid[axis])) return false;

            // Mặt nhìn nghiêng có hình chiếu rất ngắn -> chặn dưới để lớp không quay quá nhanh
            const length = Math.max(best.direction.length(), stage.pixelsPerUnit() * 0.6);
            d.direction = best.direction.normalize().multiplyScalar(Math.sign(rotation[axis]) / length);
            return true;
        };

        const onPointerDown = (event: PointerEvent) => {
            if (drag || (event.pointerType === "mouse" && event.button !== 0)) return;
            drag = {
                id: event.pointerId,
                startX: event.clientX,
                startY: event.clientY,
                lastX: event.clientX,
                lastY: event.clientY,
                mode: pick(event.clientX, event.clientY) ? "pending" : "orbit",
                direction: new THREE.Vector2(),
                angle: 0,
                velocity: 0,
                lastMoveAt: event.timeStamp,
            };
            canvas.setPointerCapture(event.pointerId);
            canvas.style.cursor = "grabbing";
        };

        const onPointerMove = (event: PointerEvent) => {
            if (!drag) {
                stage.ripple(event.clientX, event.clientY);
                hovering = event.pointerType === "mouse" && Boolean(pick(event.clientX, event.clientY));
                return;
            }
            if (event.pointerId !== drag.id) return;

            const dx = event.clientX - drag.startX;
            const dy = event.clientY - drag.startY;
            if (drag.mode === "pending" && Math.hypot(dx, dy) > DRAG_THRESHOLD) {
                drag.mode = startLayer(drag, dx, dy) ? "layer" : "orbit";
            }
            if (drag.mode === "layer") {
                const angle = (dx * drag.direction.x + dy * drag.direction.y) / UNITS_PER_RADIAN;
                const elapsed = Math.max(1, event.timeStamp - drag.lastMoveAt) / 1000;
                drag.velocity = THREE.MathUtils.lerp(drag.velocity, (angle - drag.angle) / elapsed, 0.6);
                drag.angle = angle;
                drag.lastMoveAt = event.timeStamp;
                cube.twist(angle);
            } else if (drag.mode === "orbit") {
                spin.setFromAxisAngle(WORLD_Y, (event.clientX - drag.lastX) * 0.01);
                cube.group.quaternion.premultiply(spin);
                spin.setFromAxisAngle(WORLD_X, (event.clientY - drag.lastY) * 0.01);
                cube.group.quaternion.premultiply(spin).normalize();
            }
            drag.lastX = event.clientX;
            drag.lastY = event.clientY;
        };

        const onPointerEnd = (event: PointerEvent) => {
            if (!drag || event.pointerId !== drag.id) return;
            // Dừng tay một lúc rồi mới thả thì không tính là hất
            const flicked = event.timeStamp - drag.lastMoveAt < 80;
            cube.release(flicked ? drag.velocity : 0);
            drag = null;
            hovering = false;
            lastInteraction = performance.now();
            canvas.style.cursor = "grab";
        };

        const onPointerLeave = () => {
            hovering = false;
            stage.stopRipple();
        };

        // Chạm trúng khối thì giữ ngón tay cho việc xoay (kể cả vuốt dọc);
        // chạm ra ngoài thì vuốt dọc vẫn cuộn trang như thường
        const onTouchStart = (event: TouchEvent) => {
            const touch = event.touches[0];
            if (event.touches.length === 1 && pick(touch.clientX, touch.clientY)) event.preventDefault();
        };

        canvas.addEventListener("pointerdown", onPointerDown);
        canvas.addEventListener("pointermove", onPointerMove);
        canvas.addEventListener("pointerup", onPointerEnd);
        canvas.addEventListener("pointercancel", onPointerEnd);
        canvas.addEventListener("pointerleave", onPointerLeave);
        canvas.addEventListener("touchstart", onTouchStart, { passive: false });

        // Mở trang: khối đang rối và tự giải
        let introTimer = 0;
        if (!stage.reducedMotion) {
            cube.scramble(13, 0);
            introTimer = window.setTimeout(() => cube.solve(5.2), 700);
        }
        callbacks.current.onReady({
            scramble: () => {
                window.clearTimeout(introTimer);
                lastInteraction = performance.now();
                cube.scramble(16, stage.reducedMotion ? 0 : 0.16);
            },
            solve: () => cube.solve(stage.reducedMotion ? 0 : 4),
        });

        return () => {
            window.clearTimeout(introTimer);
            canvas.removeEventListener("pointerdown", onPointerDown);
            canvas.removeEventListener("pointermove", onPointerMove);
            canvas.removeEventListener("pointerup", onPointerEnd);
            canvas.removeEventListener("pointercancel", onPointerEnd);
            canvas.removeEventListener("pointerleave", onPointerLeave);
            canvas.removeEventListener("touchstart", onTouchStart);
            stage.dispose();
        };
    }, [stageRef]);

    return <canvas ref={canvasRef} className={className} aria-hidden="true" />;
};

export default HeroCube;
