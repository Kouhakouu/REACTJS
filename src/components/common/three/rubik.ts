import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

export type Axis = "x" | "y" | "z";

/** Một nước xoay: xoay lớp `layer` (-1, 0, 1) quanh trục `axis`, `turns` lần 90° */
export interface Move {
    axis: Axis;
    layer: number;
    turns: number;
}

interface Cubie {
    object: THREE.Group;
    /** Vị trí trong lưới 3x3x3, luôn là số nguyên */
    grid: THREE.Vector3;
}

interface Animation {
    move: Move;
    from: number;
    to: number;
    elapsed: number;
    duration: number;
    record: boolean;
}

const AXES: Record<Axis, THREE.Vector3> = {
    x: new THREE.Vector3(1, 0, 0),
    y: new THREE.Vector3(0, 1, 0),
    z: new THREE.Vector3(0, 0, 1),
};

const QUARTER = Math.PI / 2;

const FACES: { normal: THREE.Vector3; color: string }[] = [
    { normal: new THREE.Vector3(1, 0, 0), color: "#e0202f" },
    { normal: new THREE.Vector3(-1, 0, 0), color: "#ff7a14" },
    { normal: new THREE.Vector3(0, 1, 0), color: "#ffd60a" },
    { normal: new THREE.Vector3(0, -1, 0), color: "#f7f8fb" },
    { normal: new THREE.Vector3(0, 0, 1), color: "#12a150" },
    { normal: new THREE.Vector3(0, 0, -1), color: "#1f6bff" },
];

const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

const createStickerGeometry = () => {
    const half = 0.39;
    const r = 0.13;
    const shape = new THREE.Shape();
    shape.moveTo(-half + r, -half);
    shape.lineTo(half - r, -half);
    shape.absarc(half - r, -half + r, r, -QUARTER, 0, false);
    shape.lineTo(half, half - r);
    shape.absarc(half - r, half - r, r, 0, QUARTER, false);
    shape.lineTo(-half + r, half);
    shape.absarc(-half + r, half - r, r, QUARTER, Math.PI, false);
    shape.lineTo(-half, -half + r);
    shape.absarc(-half + r, -half + r, r, Math.PI, Math.PI * 1.5, false);
    return new THREE.ExtrudeGeometry(shape, {
        depth: 0.012,
        bevelEnabled: true,
        bevelThickness: 0.014,
        bevelSize: 0.016,
        bevelSegments: 2,
        curveSegments: 6,
    });
};

export class RubikCube {
    readonly group = new THREE.Group();
    /** Các khối nhựa đen — dùng để dò con trỏ */
    readonly bodies: THREE.Mesh[] = [];
    /** Khoảng cách giữa các khối con: 1 = khít, > 1 = tách rời */
    spread = 1;
    /** Gọi khi khối vừa trở về trạng thái đã giải; byUser = người dùng tự xoay xong */
    onSolved?: (byUser: boolean) => void;
    onBusyChange?: (busy: boolean) => void;

    private cubies: Cubie[] = [];
    private pivot = new THREE.Group();
    private pivotCubies: Cubie[] = [];
    private queue: Omit<Animation, "elapsed" | "from" | "to">[] = [];
    private active: Animation | null = null;
    private held: { axis: Axis; layer: number; angle: number } | null = null;
    private history: Move[] = [];
    private wasBusy = false;

    constructor() {
        const bodyGeometry = new RoundedBoxGeometry(0.98, 0.98, 0.98, 4, 0.09);
        const bodyMaterial = new THREE.MeshStandardMaterial({ color: "#0b0d14", roughness: 0.45 });
        const stickerGeometry = createStickerGeometry();
        const stickerMaterials = FACES.map(
            ({ color }) =>
                new THREE.MeshPhysicalMaterial({
                    color,
                    roughness: 0.48,
                    clearcoat: 0.2,
                    specularIntensity: 0.5,
                    clearcoatRoughness: 0.25,
                })
        );

        const forward = new THREE.Vector3(0, 0, 1);
        for (let x = -1; x <= 1; x++) {
            for (let y = -1; y <= 1; y++) {
                for (let z = -1; z <= 1; z++) {
                    if (!x && !y && !z) continue;
                    const grid = new THREE.Vector3(x, y, z);
                    const object = new THREE.Group();
                    const body = new THREE.Mesh(bodyGeometry, bodyMaterial);
                    object.add(body);
                    this.bodies.push(body);

                    FACES.forEach(({ normal }, face) => {
                        if (grid.dot(normal) !== 1) return;
                        const sticker = new THREE.Mesh(stickerGeometry, stickerMaterials[face]);
                        sticker.position.copy(normal).multiplyScalar(0.484);
                        sticker.quaternion.setFromUnitVectors(forward, normal);
                        sticker.userData = { face, normal };
                        object.add(sticker);
                    });

                    this.group.add(object);
                    this.cubies.push({ object, grid });
                }
            }
        }
        this.group.add(this.pivot);
        this.layout();
    }

    get busy() {
        return this.active !== null || this.queue.length > 0;
    }

    /** Xáo khối. duration = 0 thì xáo ngay, không chạy hiệu ứng */
    scramble(count: number, duration: number) {
        if (this.busy || this.held) return;
        const axes: Axis[] = ["x", "y", "z"];
        let previous = "";
        for (let i = 0; i < count; i++) {
            let axis: Axis;
            let layer: number;
            do {
                axis = axes[Math.floor(Math.random() * 3)];
                layer = Math.random() < 0.5 ? -1 : 1;
            } while (axis + layer === previous);
            previous = axis + layer;
            this.enqueue({ axis, layer, turns: Math.random() < 0.5 ? -1 : 1 }, duration, true);
        }
    }

    /** Giải khối bằng cách đi ngược lại toàn bộ các nước đã xoay */
    solve(totalDuration: number) {
        if (this.busy || this.held || !this.history.length) return;
        const moves = this.history.reverse();
        this.history = [];
        const duration = Math.min(0.45, Math.max(0.09, totalDuration / moves.length));
        moves.forEach((m) => this.enqueue({ ...m, turns: -m.turns }, totalDuration ? duration : 0, false));
    }

    /**
     * Dừng ngay chuỗi nước đang tự chạy để nhường người chơi.
     * Nếu đang tự giải, phần chưa chạy được ghi lại để lần sau giải tiếp được.
     */
    interrupt() {
        if (!this.busy) return;
        const rest = this.queue;
        const current = this.active;
        this.queue = [];
        this.active = null;
        const replaying = rest.filter((step) => !step.record);
        if (replaying.length) {
            this.history = replaying.map(({ move }) => ({ ...move, turns: -move.turns })).reverse();
        }
        if (current) this.commit(current.move, current.record);
        this.layout();
        this.notifyBusy();
    }

    /** Bắt đầu giữ một lớp để xoay bằng tay */
    grab(axis: Axis, layer: number) {
        if (this.busy || this.held) return false;
        this.attach(axis, layer);
        this.held = { axis, layer, angle: 0 };
        return true;
    }

    twist(angle: number) {
        if (!this.held) return;
        this.held.angle = angle;
        this.pivot.quaternion.setFromAxisAngle(AXES[this.held.axis], angle);
    }

    /**
     * Thả tay: lớp tự khớp vào nấc 90°, chỉ cần quá khoảng 25° là sang nấc kế.
     * velocity (radian/giây): hất nhanh tay thì lớp đi tiếp theo đà.
     */
    release(velocity = 0) {
        if (!this.held) return;
        const { axis, layer, angle } = this.held;
        this.held = null;
        const momentum = THREE.MathUtils.clamp(velocity * 0.12, -QUARTER * 0.6, QUARTER * 0.6);
        const aimed = angle + momentum;
        const turns = Math.round(aimed / QUARTER + Math.sign(aimed) * 0.22);
        this.active = {
            move: { axis, layer, turns },
            from: angle,
            to: turns * QUARTER,
            elapsed: 0,
            duration: 0.18,
            record: true,
        };
    }

    update(delta: number) {
        if (!this.active && this.queue.length) {
            const next = this.queue.shift()!;
            this.attach(next.move.axis, next.move.layer);
            this.active = { ...next, from: 0, to: next.move.turns * QUARTER, elapsed: 0 };
        }
        if (this.active) {
            const a = this.active;
            a.elapsed += delta;
            const t = Math.min(1, a.elapsed / a.duration);
            const angle = a.from + (a.to - a.from) * easeInOut(t);
            this.pivot.quaternion.setFromAxisAngle(AXES[a.move.axis], angle);
            if (t >= 1) {
                this.active = null;
                this.commit(a.move, a.record);
            }
        }
        this.layout();
        this.notifyBusy();
    }

    private enqueue(move: Move, duration: number, record: boolean) {
        if (duration <= 0) {
            this.attach(move.axis, move.layer);
            this.commit(move, record);
            return;
        }
        this.queue.push({ move, duration, record });
    }

    private attach(axis: Axis, layer: number) {
        this.pivot.quaternion.identity();
        this.pivotCubies = this.cubies.filter((c) => c.grid[axis] === layer);
        this.pivotCubies.forEach((c) => this.pivot.add(c.object));
    }

    private commit(move: Move, record: boolean) {
        const rotation = new THREE.Quaternion().setFromAxisAngle(AXES[move.axis], move.turns * QUARTER);
        this.pivotCubies.forEach((c) => {
            c.grid.applyQuaternion(rotation).round();
            c.object.quaternion.premultiply(rotation).normalize();
            this.group.add(c.object);
        });
        this.pivotCubies = [];
        this.pivot.quaternion.identity();

        if (move.turns === 0) return;
        if (record) this.remember(move);
        const queueDone = this.queue.length === 0;
        if (queueDone && this.isSolved()) {
            this.history = [];
            this.onSolved?.(record);
        }
    }

    /** Gộp các nước liên tiếp trên cùng một lớp để đường giải không bị thừa */
    private remember(move: Move) {
        const last = this.history[this.history.length - 1];
        if (!last || last.axis !== move.axis || last.layer !== move.layer) {
            this.history.push({ ...move });
            return;
        }
        let turns = (((last.turns + move.turns) % 4) + 4) % 4;
        if (turns === 3) turns = -1;
        if (turns === 0) this.history.pop();
        else last.turns = turns;
    }

    private isSolved() {
        const seen = new Map<string, number>();
        const normal = new THREE.Vector3();
        return this.cubies.every(({ object }) =>
            object.children.every((child) => {
                if (child.userData.face === undefined) return true;
                normal.copy(child.userData.normal).applyQuaternion(object.quaternion).round();
                const key = `${normal.x + 0},${normal.y + 0},${normal.z + 0}`;
                if (!seen.has(key)) seen.set(key, child.userData.face);
                return seen.get(key) === child.userData.face;
            })
        );
    }

    private layout() {
        this.cubies.forEach((c) => c.object.position.copy(c.grid).multiplyScalar(this.spread));
    }

    private notifyBusy() {
        if (this.busy === this.wasBusy) return;
        this.wasBusy = this.busy;
        this.onBusyChange?.(this.busy);
    }
}
