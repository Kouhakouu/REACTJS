import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { RubikCube } from "./rubik";

/** Sáu màu mặt Rubik — bảng màu chung của mọi mô hình */
export const RUBIK = {
    red: "#e0202f",
    orange: "#ff7a14",
    yellow: "#ffd60a",
    white: "#f7f8fb",
    green: "#12a150",
    blue: "#1f6bff",
};
export const NAVY = "#0b1f6b";

/** Mô hình lớn ở đầu trang, bán kính khoảng 2.5 */
export type HeroModelKind = "orbit" | "trophy" | "abacus" | "pythagoras" | "surface" | "hanoi" | "mobius" | "map";

/** Mô hình nhỏ minh họa cho từng mục, bán kính khoảng 1.3 */
export type SmallModelKind =
    | "tetrahedron"
    | "icosahedron"
    | "heart"
    | "steps"
    | "digit"
    | "book"
    | "blocks"
    | "target"
    | "letter"
    | "phone"
    | "envelope";

export type ModelKind = HeroModelKind | SmallModelKind;

export interface Model {
    object: THREE.Object3D;
    /** true: chỉ lắc nhẹ để luôn thấy mặt trước; false: quay tròn đều */
    sway: boolean;
    /** time: số giây kể từ khi mô hình xuất hiện */
    update?: (time: number, delta: number) => void;
}

const glossy = (color: string, extra?: THREE.MeshPhysicalMaterialParameters) =>
    new THREE.MeshPhysicalMaterial({
        color,
        roughness: 0.34,
        clearcoat: 0.5,
        clearcoatRoughness: 0.2,
        ...extra,
    });

const gold = () => new THREE.MeshStandardMaterial({ color: "#ffc21a", metalness: 0.85, roughness: 0.24 });

export const mesh = (geometry: THREE.BufferGeometry, material: THREE.Material, x = 0, y = 0, z = 0) => {
    const m = new THREE.Mesh(geometry, material);
    m.position.set(x, y, z);
    return m;
};

export const box = (w: number, h: number, d: number, radius = 0.06) => new RoundedBoxGeometry(w, h, d, 3, radius);

const clamp01 = (v: number) => THREE.MathUtils.clamp(v, 0, 1);
const ease = (t: number) => t * t * (3 - 2 * t);

/* =========================================================
   Nét chữ dạng ống tròn: số 1–9 và chữ ă
   ========================================================= */

type Point = [number, number];

const line = (...points: Point[]) =>
    new THREE.CatmullRomCurve3(points.map(([x, y]) => new THREE.Vector3(x, y, 0)));

const arc = (cx: number, cy: number, r: number, fromDeg: number, toDeg: number) => {
    const closed = Math.abs(toDeg - fromDeg) === 360;
    const segments = 28;
    const points: Point[] = [];
    for (let i = 0; i < segments + (closed ? 0 : 1); i++) {
        const a = THREE.MathUtils.degToRad(fromDeg + ((toDeg - fromDeg) * i) / segments);
        points.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
    }
    const curve = line(...points);
    curve.closed = closed;
    return curve;
};

const sixStrokes = () => [
    arc(0, -0.38, 0.6, 0, 360),
    new THREE.CubicBezierCurve3(
        new THREE.Vector3(0.4, 0.98, 0),
        new THREE.Vector3(-0.25, 0.85, 0),
        new THREE.Vector3(-0.6, 0.2, 0),
        new THREE.Vector3(-0.6, -0.38, 0)
    ),
];

const DIGIT_STROKES: Record<number, () => THREE.Curve<THREE.Vector3>[]> = {
    1: () => [line([-0.32, 0.62], [0.1, 0.95]), line([0.1, 0.95], [0.1, -0.98])],
    2: () => [
        arc(0, 0.4, 0.55, 165, -35),
        line([0.45, 0.085], [-0.52, -0.95]),
        line([-0.52, -0.95], [0.55, -0.95]),
    ],
    3: () => [arc(0, 0.5, 0.45, 150, -90), arc(0, -0.45, 0.52, 90, -150)],
    4: () => [
        line([0.15, 0.95], [-0.58, -0.35]),
        line([-0.58, -0.35], [0.62, -0.35]),
        line([0.24, 0.3], [0.24, -0.98]),
    ],
    5: () => [
        line([0.5, 0.95], [-0.4, 0.95]),
        line([-0.4, 0.95], [-0.476, 0.078]),
        arc(0, -0.35, 0.64, 138, -140),
    ],
    6: sixStrokes,
    7: () => [line([-0.55, 0.95], [0.55, 0.95]), line([0.55, 0.95], [-0.15, -0.98])],
    8: () => [arc(0, 0.5, 0.46, 0, 360), arc(0, -0.45, 0.56, 0, 360)],
    9: sixStrokes,
};

const buildStrokes = (curves: THREE.Curve<THREE.Vector3>[], color: string, radius: number) => {
    const group = new THREE.Group();
    const material = glossy(color);
    const cap = new THREE.SphereGeometry(radius, 24, 16);
    curves.forEach((curve) => {
        const closed = curve instanceof THREE.CatmullRomCurve3 && curve.closed;
        group.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 72, radius, 20, closed), material));
        if (closed) return;
        [0, 1].forEach((t) => {
            const p = curve.getPoint(t);
            group.add(mesh(cap, material, p.x, p.y, p.z));
        });
    });
    return group;
};

const buildDigit = (digit: number, color: string): Model => {
    const strokes = buildStrokes((DIGIT_STROKES[digit] ?? DIGIT_STROKES[8])(), color, 0.25);
    // Số 9 là số 6 quay 180°
    if (digit === 9) strokes.rotation.z = Math.PI;
    return { object: strokes, sway: true };
};

const buildLetter = (color: string): Model => ({
    object: buildStrokes(
        [arc(-0.08, -0.4, 0.5, 0, 360), line([0.45, 0.12], [0.45, -0.92]), arc(0, 0.98, 0.36, 205, 335)],
        color,
        0.19
    ),
    sway: true,
});

/* =========================================================
   Mô hình nhỏ
   ========================================================= */

const buildHeart = (color: string): Model => {
    // Đường cong trái tim: x = 16sin³t, y = 13cos t − 5cos 2t − 2cos 3t − cos 4t
    const points: THREE.Vector2[] = [];
    for (let i = 0; i < 90; i++) {
        const t = (i / 90) * Math.PI * 2;
        points.push(
            new THREE.Vector2(
                16 * Math.pow(Math.sin(t), 3),
                13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)
            ).multiplyScalar(0.06)
        );
    }
    const geometry = new THREE.ExtrudeGeometry(new THREE.Shape(points), {
        depth: 0.22,
        bevelEnabled: true,
        bevelThickness: 0.2,
        bevelSize: 0.16,
        bevelSegments: 8,
    });
    geometry.center();
    return { object: new THREE.Mesh(geometry, glossy(color)), sway: true };
};

const buildIcosahedron = (color: string): Model => {
    const group = new THREE.Group();
    group.add(new THREE.Mesh(new THREE.IcosahedronGeometry(0.78), glossy(color, { flatShading: true })));
    const cage = new THREE.IcosahedronGeometry(1.28);
    const edges = new THREE.EdgesGeometry(cage);
    const position = edges.getAttribute("position");
    const barMaterial = glossy(NAVY);
    const up = new THREE.Vector3(0, 1, 0);
    for (let i = 0; i < position.count; i += 2) {
        const a = new THREE.Vector3().fromBufferAttribute(position, i);
        const b = new THREE.Vector3().fromBufferAttribute(position, i + 1);
        const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, a.distanceTo(b), 8), barMaterial);
        bar.position.copy(a).add(b).multiplyScalar(0.5);
        bar.quaternion.setFromUnitVectors(up, b.clone().sub(a).normalize());
        group.add(bar);
    }
    cage.dispose();
    edges.dispose();
    return { object: group, sway: false };
};

const buildSteps = (color: string): Model => {
    const group = new THREE.Group();
    [RUBIK.blue, RUBIK.green, RUBIK.red, color].forEach((c, i) => {
        const height = 0.55 + i * 0.5;
        group.add(mesh(box(0.44, height, 0.44, 0.05), glossy(c), (i - 1.5) * 0.54, height / 2 - 1.02));
    });
    return { object: group, sway: true };
};

const buildBook = (color: string): Model => {
    const group = new THREE.Group();
    const cover = glossy(color);
    const paper = glossy("#ffffff", { clearcoat: 0 });
    const ink = glossy("#b9c4e6", { clearcoat: 0 });
    [-1, 1].forEach((side) => {
        const half = new THREE.Group();
        half.add(mesh(box(1.14, 1.72, 0.08, 0.03), cover, side * 0.57, 0, -0.1));
        half.add(mesh(box(1.04, 1.58, 0.16, 0.03), paper, side * 0.54, 0, 0.02));
        [0.48, 0.2, -0.08, -0.36].forEach((y, i) => {
            const width = i === 3 ? 0.42 : 0.72;
            half.add(mesh(box(width, 0.07, 0.02, 0.01), ink, side * 0.55 - (0.72 - width) / 2, y, 0.105));
        });
        half.rotation.y = -side * 0.34;
        group.add(half);
    });
    group.rotation.x = -0.18;
    return { object: group, sway: true };
};

const buildBlocks = (color: string): Model => {
    const group = new THREE.Group();
    const cube = box(0.94, 0.94, 0.94, 0.1);
    const bottom = [color, RUBIK.yellow, RUBIK.blue];
    const angles = [90, 210, 330];
    bottom.forEach((c, i) => {
        const a = THREE.MathUtils.degToRad(angles[i]);
        const block = mesh(cube, glossy(c), Math.cos(a) * 0.68, -0.5, Math.sin(a) * 0.68);
        block.rotation.y = i * 0.5;
        group.add(block);
    });
    const top = mesh(cube, glossy(RUBIK.red), 0, 0.46, 0);
    top.rotation.y = 0.6;
    group.add(top);
    return { object: group, sway: false };
};

const buildTarget = (color: string): Model => {
    const group = new THREE.Group();
    const rings: [number, string][] = [[1.2, color], [0.84, RUBIK.white], [0.48, color]];
    rings.forEach(([radius, c], i) => {
        const disc = mesh(new THREE.CylinderGeometry(radius, radius, 0.16, 64), glossy(c), 0, 0, i * 0.09);
        disc.rotation.x = Math.PI / 2;
        group.add(disc);
    });
    const dart = new THREE.Group();
    const shaft = mesh(new THREE.CylinderGeometry(0.055, 0.055, 1.1, 16), glossy(NAVY), 0, 0.75, 0);
    const tip = mesh(new THREE.ConeGeometry(0.11, 0.3, 20), glossy(RUBIK.yellow), 0, 0.15, 0);
    tip.rotation.x = Math.PI;
    const tail = mesh(new THREE.SphereGeometry(0.15, 20, 14), glossy(RUBIK.yellow), 0, 1.32, 0);
    dart.add(shaft, tip, tail);
    dart.position.z = 0.26;
    dart.rotation.set(1.05, 0, -0.62);
    group.add(dart);
    return { object: group, sway: true };
};

/** Ống nghe điện thoại cổ điển */
const buildPhone = (color: string): Model => {
    const group = new THREE.Group();
    const body = glossy(color);
    const handle = mesh(new THREE.TorusGeometry(1.25, 0.21, 20, 48, THREE.MathUtils.degToRad(110)), body, 0, -0.95);
    handle.rotation.z = THREE.MathUtils.degToRad(35);
    group.add(handle);
    [-1, 1].forEach((side) => {
        const cup = new THREE.Group();
        cup.add(mesh(new THREE.CylinderGeometry(0.4, 0.46, 0.42, 40), body));
        cup.add(mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.08, 40), glossy(NAVY), 0, -0.23));
        cup.position.set(side * 0.98, -0.42, 0);
        cup.rotation.z = side * 0.14;
        group.add(cup);
    });
    const holder = new THREE.Group();
    group.rotation.z = 0.62;
    holder.add(group);
    return {
        object: holder,
        sway: true,
        // Cứ ba giây lại rung lên như đang có cuộc gọi
        update: (time) => {
            const ring = time % 3;
            holder.rotation.z = ring < 0.8 ? Math.sin(ring * 45) * 0.09 * (1 - ring / 0.8) : 0;
        },
    };
};

const buildEnvelope = (color: string): Model => {
    const group = new THREE.Group();
    const paper = glossy("#ffffff");
    const edge = glossy(color);
    group.add(mesh(box(2.3, 1.56, 0.2, 0.08), paper));
    const fold = (from: Point, to: Point, z: number, radius: number) =>
        group.add(
            mesh(
                new THREE.TubeGeometry(
                    new THREE.LineCurve3(new THREE.Vector3(...from, z), new THREE.Vector3(...to, z)),
                    1,
                    radius,
                    12
                ),
                edge
            )
        );
    const flap = new THREE.Shape([[-1.08, 0.72], [1.08, 0.72], [0, -0.16]].map(([x, y]) => new THREE.Vector2(x, y)));
    group.add(mesh(new THREE.ExtrudeGeometry(flap, { depth: 0.05, bevelSize: 0.02, bevelThickness: 0.02 }), edge, 0, 0, 0.1));
    fold([-1.06, -0.7], [-0.3, 0], 0.1, 0.035);
    fold([1.06, -0.7], [0.3, 0], 0.1, 0.035);
    const seal = mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.1, 32), glossy(RUBIK.red), 0, -0.06, 0.2);
    seal.rotation.x = Math.PI / 2;
    group.add(seal);
    return { object: group, sway: true };
};

/* =========================================================
   Mô hình lớn
   ========================================================= */

/** Khối Rubik nhỏ ở giữa, năm khối màu (năm môn học) quay quanh */
const buildOrbit = (): Model => {
    const group = new THREE.Group();
    const cube = new RubikCube();
    cube.group.scale.setScalar(0.62);
    group.add(cube.group);

    const system = new THREE.Group();
    system.rotation.set(0.34, 0, -0.22);
    const radius = 2.3;
    const ring = new THREE.Mesh(
        new THREE.TorusGeometry(radius, 0.018, 8, 120),
        new THREE.MeshBasicMaterial({ color: "#a9c0ff" })
    );
    ring.rotation.x = Math.PI / 2;
    system.add(ring);

    const satellites = [
        new THREE.Mesh(new THREE.TetrahedronGeometry(0.46), glossy(RUBIK.yellow, { flatShading: true })),
        new THREE.Mesh(new THREE.SphereGeometry(0.32, 32, 20), glossy(RUBIK.red)),
        new THREE.Mesh(new THREE.OctahedronGeometry(0.42), glossy(RUBIK.green, { flatShading: true })),
        new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.12, 18, 36), glossy(RUBIK.white)),
        new THREE.Mesh(new THREE.DodecahedronGeometry(0.38), glossy(RUBIK.orange, { flatShading: true })),
    ];
    satellites.forEach((s) => system.add(s));
    group.add(system);

    let nextTurn = 1.5;
    return {
        object: group,
        sway: false,
        update: (time, delta) => {
            satellites.forEach((s, i) => {
                const a = time * 0.45 + (i / satellites.length) * Math.PI * 2;
                s.position.set(Math.cos(a) * radius, 0, Math.sin(a) * radius);
                s.rotation.set(time * 0.6 + i, time * 0.8, 0);
            });
            if (time > nextTurn) {
                cube.scramble(1, 0.55);
                nextTurn = time + 1.5;
            }
            cube.update(delta);
        },
    };
};

export const starShape = (outer: number, inner: number) => {
    const shape = new THREE.Shape();
    for (let i = 0; i < 10; i++) {
        const r = i % 2 ? inner : outer;
        const a = Math.PI / 2 + (i * Math.PI) / 5;
        if (i) shape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        else shape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    shape.closePath();
    return shape;
};

const buildTrophy = (): Model => {
    const group = new THREE.Group();
    const metal = gold();
    const profile = [
        [0, -1.02], [0.58, -1.02], [0.54, -0.88], [0.22, -0.68], [0.16, -0.34], [0.3, -0.12], [0.78, 0.22],
        [1.04, 0.8], [1.14, 1.5], [1.2, 1.6], [1.08, 1.6], [0.96, 0.84], [0.68, 0.34], [0, 0.12],
    ].map(([x, y]) => new THREE.Vector2(x, y));
    const cupMaterial = metal;
    cupMaterial.side = THREE.DoubleSide;
    group.add(new THREE.Mesh(new THREE.LatheGeometry(profile, 64), cupMaterial));

    [0, Math.PI].forEach((turn) => {
        const handle = new THREE.Group();
        const loop = mesh(new THREE.TorusGeometry(0.5, 0.09, 14, 40, Math.PI * 1.2), metal, 1.1, 0.92, 0);
        loop.rotation.z = -Math.PI * 0.6;
        handle.add(loop);
        handle.rotation.y = turn;
        group.add(handle);
    });

    group.add(mesh(box(1.5, 0.34, 1.5, 0.08), glossy(NAVY), 0, -1.2));
    group.add(mesh(box(1.86, 0.4, 1.86, 0.08), glossy(NAVY), 0, -1.56));
    group.add(mesh(box(0.8, 0.2, 0.04, 0.02), metal, 0, -1.56, 0.94));

    const star = new THREE.Mesh(
        new THREE.ExtrudeGeometry(starShape(0.4, 0.17), {
            depth: 0.08,
            bevelEnabled: true,
            bevelThickness: 0.03,
            bevelSize: 0.03,
            bevelSegments: 3,
        }),
        glossy(RUBIK.white)
    );
    star.position.set(0, 0.92, 1.07);
    star.rotation.x = 0.16;
    group.add(star);
    return { object: group, sway: true };
};

/** Cúp vàng giữa mưa giấy màu */
const buildTrophyScene = (): Model => {
    const trophy = buildTrophy();
    const group = new THREE.Group();
    group.add(trophy.object);

    const colors = Object.values(RUBIK);
    const paper = new THREE.PlaneGeometry(0.17, 0.24);
    const pieces = Array.from({ length: 48 }, (_, i) => {
        const piece = new THREE.Mesh(
            paper,
            new THREE.MeshStandardMaterial({ color: colors[i % 6], side: THREE.DoubleSide, roughness: 0.6 })
        );
        // Góc vàng rải đều các mảnh quanh cúp, chừa phần ngay trước mặt cúp
        const angle = i * 2.39996;
        const radius = 1.7 + ((i * 37) % 10) * 0.12;
        piece.position.set(Math.cos(angle) * radius, 0, Math.sin(angle) * radius);
        group.add(piece);
        return { piece, offset: ((i * 53) % 48) / 48, speed: 0.34 + ((i * 29) % 7) * 0.05 };
    });
    return {
        object: group,
        sway: true,
        update: (time) => {
            pieces.forEach(({ piece, offset, speed }, i) => {
                piece.position.y = 2.6 - ((time * speed + offset * 5.2) % 5.2);
                piece.rotation.set(time * 1.7 + i, time * 1.1 + i * 2, 0);
            });
        },
    };
};

/** Bàn tính: thỉnh thoảng một hàng gạt sang số mới */
const buildAbacus = (): Model => {
    const group = new THREE.Group();
    const frame = glossy(NAVY);
    const halfWidth = 2.1;
    const halfHeight = 1.7;
    [-1, 1].forEach((s) => {
        group.add(mesh(box(0.24, halfHeight * 2 + 0.24, 0.6, 0.08), frame, s * halfWidth, 0));
        group.add(mesh(box(halfWidth * 2 + 0.24, 0.24, 0.6, 0.08), frame, 0, s * halfHeight));
    });

    const colors = [RUBIK.red, RUBIK.orange, RUBIK.white, RUBIK.green, RUBIK.blue];
    const beadCount = 7;
    const beadWidth = 0.4;
    const beadGeometry = new THREE.SphereGeometry(0.3, 32, 20);
    const rodGeometry = new THREE.CylinderGeometry(0.045, 0.045, halfWidth * 2, 12);
    const rodMaterial = new THREE.MeshStandardMaterial({ color: "#d5dcf0", metalness: 0.7, roughness: 0.3 });
    const start = -halfWidth + 0.12 + beadWidth / 2;
    const end = halfWidth - 0.12 - beadWidth / 2;

    // Bên trái có `count` hạt, số còn lại nằm bên phải
    const slot = (bead: number, count: number) =>
        bead < count ? start + bead * beadWidth : end - (beadCount - 1 - bead) * beadWidth;

    const rows = colors.map((color, row) => {
        const y = 1.24 - row * 0.62;
        const rod = mesh(rodGeometry, rodMaterial, 0, y);
        rod.rotation.z = Math.PI / 2;
        group.add(rod);
        const material = glossy(color);
        const count = [3, 5, 2, 6, 4][row];
        const beads = Array.from({ length: beadCount }, (_, i) => {
            const bead = mesh(beadGeometry, material, slot(i, count), y);
            bead.scale.x = 0.64;
            group.add(bead);
            return bead;
        });
        return { beads, count };
    });

    let nextMove = 1;
    let step = 0;
    return {
        object: group,
        sway: true,
        update: (time, delta) => {
            if (time > nextMove) {
                const row = rows[(step * 2) % rows.length];
                row.count = (row.count + 2 + (step % 3)) % (beadCount + 1);
                step++;
                nextMove = time + 0.9;
            }
            rows.forEach(({ beads, count }) =>
                beads.forEach((bead, i) => {
                    bead.position.x = THREE.MathUtils.damp(bead.position.x, slot(i, count), 9, delta);
                })
            );
        },
    };
};

/** Pythagore 3-4-5: 9 ô và 16 ô của hai cạnh góc vuông bay sang lấp đầy 25 ô của cạnh huyền */
const buildPythagoras = (): Model => {
    const group = new THREE.Group();
    const u = 0.44;
    const center = new THREE.Vector2(2, 1.5);
    const at = (x: number, y: number, z = 0) => new THREE.Vector3((x - center.x) * u, (y - center.y) * u, z);

    const triangle = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(4 * u, 0), new THREE.Vector2(0, 3 * u)]);
    const triangleMesh = new THREE.Mesh(
        new THREE.ExtrudeGeometry(triangle, { depth: 0.3, bevelEnabled: false }),
        glossy(RUBIK.white)
    );
    triangleMesh.position.copy(at(0, 0, -0.15));
    group.add(triangleMesh);

    const tilt = -Math.atan2(3, 4);
    const tray = glossy("#0a4f2b", { clearcoat: 0, roughness: 0.7 });
    const addTray = (size: number, cx: number, cy: number, angle: number) => {
        const plate = new THREE.Mesh(box(size * u, size * u, 0.08, 0.02), tray);
        plate.position.copy(at(cx, cy, -0.12));
        plate.rotation.z = angle;
        group.add(plate);
    };
    addTray(3, -1.5, 1.5, 0);
    addTray(4, 2, -2, 0);
    addTray(5, 3.5, 3.5, tilt);

    const along = new THREE.Vector2(4, -3).divideScalar(5);
    const outward = new THREE.Vector2(3, 4).divideScalar(5);
    const tileGeometry = box(u * 0.9, u * 0.9, 0.26, 0.05);
    const small = glossy(RUBIK.yellow);
    const large = glossy(RUBIK.red);
    const tiles = Array.from({ length: 25 }, (_, i) => {
        const fromSmall = i < 9;
        const from = fromSmall
            ? at(-3 + (i % 3) + 0.5, Math.floor(i / 3) + 0.5, 0.06)
            : at(((i - 9) % 4) + 0.5, -4 + Math.floor((i - 9) / 4) + 0.5, 0.06);
        const a = (i % 5) + 0.5;
        const b = Math.floor(i / 5) + 0.5;
        const to = at(along.x * a + outward.x * b, 3 + along.y * a + outward.y * b, 0.06);
        const tile = new THREE.Mesh(tileGeometry, fromSmall ? small : large);
        tile.position.copy(from);
        group.add(tile);
        return { tile, from, to };
    });

    const cycle = 11;
    return {
        object: group,
        sway: true,
        update: (time) => {
            const t = time % cycle;
            tiles.forEach(({ tile, from, to }, i) => {
                const k = t < 5.5 ? clamp01((t - 1.2 - i * 0.07) / 0.9) : 1 - clamp01((t - 7 - i * 0.07) / 0.9);
                const e = ease(k);
                tile.position.lerpVectors(from, to, e);
                tile.position.z += Math.sin(Math.PI * e) * 1.3;
                tile.rotation.z = tilt * e;
            });
        },
    };
};

/** Đồ thị z = f(x, y) biến đổi liên tục giữa vài hàm số */
const buildSurface = (axisColor = "#ffffff", axisRadius = 0.03): Model => {
    const group = new THREE.Group();
    const segments = 44;
    const size = 3.7;
    const geometry = new THREE.PlaneGeometry(size, size, segments, segments);
    geometry.rotateX(-Math.PI / 2);
    const position = geometry.getAttribute("position") as THREE.BufferAttribute;
    const colors = new THREE.BufferAttribute(new Float32Array(position.count * 3), 3);
    geometry.setAttribute("color", colors);
    group.add(
        new THREE.Mesh(
            geometry,
            new THREE.MeshPhysicalMaterial({
                vertexColors: true,
                side: THREE.DoubleSide,
                roughness: 0.38,
                clearcoat: 0.4,
                polygonOffset: true,
                polygonOffsetFactor: 1,
                polygonOffsetUnits: 1,
            })
        )
    );

    // Lưới tọa độ nằm trên mặt, dùng chung đỉnh với mặt nên tự biến đổi theo
    const gridIndex: number[] = [];
    const row = segments + 1;
    for (let line = 0; line <= segments; line += 4) {
        for (let i = 0; i < segments; i++) {
            gridIndex.push(line * row + i, line * row + i + 1, i * row + line, (i + 1) * row + line);
        }
    }
    const grid = new THREE.BufferGeometry();
    grid.setAttribute("position", position);
    grid.setIndex(gridIndex);
    const gridLines = new THREE.LineSegments(
        grid,
        new THREE.LineBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.55 })
    );
    gridLines.frustumCulled = false;
    group.add(gridLines);

    const axisMaterial = glossy(axisColor);
    const corner = new THREE.Vector3(-size / 2 - 0.1, -1.25, size / 2 + 0.1);
    const up = new THREE.Vector3(0, 1, 0);
    [new THREE.Vector3(1, 0, 0), up, new THREE.Vector3(0, 0, -1)].forEach((direction, i) => {
        const length = i === 1 ? 2.9 : size + 0.4;
        const axis = new THREE.Group();
        axis.add(mesh(new THREE.CylinderGeometry(axisRadius, axisRadius, length, 10), axisMaterial, 0, length / 2));
        axis.add(mesh(new THREE.ConeGeometry(axisRadius * 3.4, axisRadius * 9, 18), axisMaterial, 0, length));
        axis.position.copy(corner);
        axis.quaternion.setFromUnitVectors(up, direction);
        group.add(axis);
    });

    const functions: ((x: number, y: number) => number)[] = [
        (x, y) => Math.cos(2.4 * Math.hypot(x, y)) * Math.exp(-0.28 * (x * x + y * y)) * 1.1,
        (x, y) => 0.26 * (x * x - y * y),
        (x, y) => 0.62 * Math.sin(1.7 * x) * Math.cos(1.7 * y),
        (x, y) => 0.95 - 0.27 * (x * x + y * y),
    ];
    const ramp = [RUBIK.blue, "#18b6c9", RUBIK.green, RUBIK.yellow, RUBIK.orange, RUBIK.red].map(
        (c) => new THREE.Color(c)
    );
    const color = new THREE.Color();
    const hold = 2.6;
    const blend = 1.6;

    const setHeights = (time: number) => {
        const period = hold + blend;
        const index = Math.floor(time / period);
        const k = ease(clamp01(((time % period) - hold) / blend));
        const f = functions[index % functions.length];
        const g = functions[(index + 1) % functions.length];
        for (let i = 0; i < position.count; i++) {
            const x = position.getX(i);
            const z = position.getZ(i);
            const h = f(x, z) * (1 - k) + g(x, z) * k;
            position.setY(i, h);
            const c = clamp01((h + 0.95) / 1.95) * (ramp.length - 1);
            const low = Math.min(ramp.length - 2, Math.floor(c));
            color.lerpColors(ramp[low], ramp[low + 1], c - low);
            colors.setXYZ(i, color.r, color.g, color.b);
        }
        position.needsUpdate = true;
        colors.needsUpdate = true;
        geometry.computeVertexNormals();
    };
    setHeights(0);
    return { object: group, sway: false, update: setHeights };
};

/** Tháp Hà Nội 4 đĩa tự giải trong 15 bước rồi đi ngược lại */
const buildHanoi = (): Model => {
    const group = new THREE.Group();
    const wood = glossy(NAVY);
    const pegX = [-1.62, 0, 1.62];
    const floor = -1.15;
    const diskHeight = 0.36;
    group.add(mesh(box(5, 0.28, 1.7, 0.1), wood, 0, floor - 0.14));
    pegX.forEach((x) => group.add(mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.1, 20), wood, x, floor + 1.05)));

    const disks = [RUBIK.red, RUBIK.yellow, RUBIK.green, RUBIK.blue].map((color, i) => {
        const radius = 0.42 + i * 0.12;
        const disk = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, diskHeight * 0.92, 48), glossy(color));
        group.add(disk);
        return disk;
    });

    const moves: [number, number][] = [];
    const solve = (n: number, from: number, to: number, spare: number) => {
        if (!n) return;
        solve(n - 1, from, spare, to);
        moves.push([from, to]);
        solve(n - 1, spare, to, from);
    };
    solve(disks.length, 0, 2, 1);
    const allMoves = [...moves, ...moves.map(([from, to]): [number, number] => [to, from]).reverse()];

    let pegs = [[3, 2, 1, 0], [], []] as number[][];
    let current = 0;
    const height = (level: number) => floor + diskHeight * (level + 0.5);
    const settle = () =>
        pegs.forEach((stack, peg) => stack.forEach((d, level) => disks[d].position.set(pegX[peg], height(level), 0)));
    settle();

    const stepTime = 0.95;
    const pause = 2;
    const cycle = allMoves.length * stepTime + pause * 2;
    const schedule = allMoves.map((_, i) => i * stepTime + (i < moves.length ? 0.6 : pause + 0.6));
    return {
        object: group,
        sway: true,
        update: (time) => {
            const t = time % cycle;
            if (current && t < schedule[0]) {
                current = 0;
                pegs = [[3, 2, 1, 0], [], []];
                settle();
            }
            while (current < allMoves.length && t >= schedule[current] + stepTime * 0.9) {
                const [from, to] = allMoves[current];
                pegs[to].push(pegs[from].pop()!);
                settle();
                current++;
            }
            if (current >= allMoves.length || t < schedule[current]) return;
            const [from, to] = allMoves[current];
            const stack = pegs[from];
            const disk = disks[stack[stack.length - 1]];
            const k = (t - schedule[current]) / (stepTime * 0.9);
            const lifted = 1.35;
            const startY = height(stack.length - 1);
            const endY = height(pegs[to].length);
            const across = ease(clamp01((k - 0.3) / 0.4));
            disk.position.x = THREE.MathUtils.lerp(pegX[from], pegX[to], across);
            disk.position.y =
                k < 0.5
                    ? THREE.MathUtils.lerp(startY, lifted, ease(clamp01(k / 0.32)))
                    : THREE.MathUtils.lerp(lifted, endY, ease(clamp01((k - 0.68) / 0.32)));
        },
    };
};

/** Dải Möbius: quả cầu lăn đủ hai vòng mới về chỗ cũ vì dải chỉ có một mặt */
const buildMobius = (): Model => {
    const group = new THREE.Group();
    const radius = 1.65;
    const halfWidth = 0.78;
    const around = 160;
    const across = 10;
    const colors = [RUBIK.red, RUBIK.orange, RUBIK.yellow, RUBIK.green, RUBIK.blue, RUBIK.red].map(
        (c) => new THREE.Color(c)
    );
    const color = new THREE.Color();

    const radial = new THREE.Vector3();
    const tangent = new THREE.Vector3();
    const side = new THREE.Vector3();
    const normal = new THREE.Vector3();
    const zAxis = new THREE.Vector3(0, 0, 1);
    const frameAt = (u: number) => {
        radial.set(Math.cos(u), Math.sin(u), 0);
        tangent.set(-Math.sin(u), Math.cos(u), 0);
        side.copy(radial).multiplyScalar(Math.cos(u / 2)).addScaledVector(zAxis, Math.sin(u / 2));
        normal.crossVectors(tangent, side);
    };

    const positions: number[] = [];
    const vertexColors: number[] = [];
    const index: number[] = [];
    for (let i = 0; i <= around; i++) {
        const u = (i / around) * Math.PI * 2;
        frameAt(u);
        const c = (i / around) * (colors.length - 1);
        const low = Math.min(colors.length - 2, Math.floor(c));
        color.lerpColors(colors[low], colors[low + 1], c - low);
        for (let j = 0; j <= across; j++) {
            const v = ((j / across) * 2 - 1) * halfWidth;
            positions.push(
                radial.x * radius + side.x * v,
                radial.y * radius + side.y * v,
                radial.z * radius + side.z * v
            );
            vertexColors.push(color.r, color.g, color.b);
            if (i < around && j < across) {
                const a = i * (across + 1) + j;
                const b = a + across + 1;
                index.push(a, b, a + 1, b, b + 1, a + 1);
            }
        }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute("color", new THREE.Float32BufferAttribute(vertexColors, 3));
    geometry.setIndex(index);
    geometry.computeVertexNormals();
    group.add(
        new THREE.Mesh(
            geometry,
            new THREE.MeshPhysicalMaterial({
                vertexColors: true,
                side: THREE.DoubleSide,
                roughness: 0.34,
                clearcoat: 0.5,
            })
        )
    );

    const ballRadius = 0.24;
    const ball = new THREE.Mesh(new THREE.SphereGeometry(ballRadius, 32, 20), glossy(NAVY));
    group.add(ball);
    const place = (time: number) => {
        frameAt(time * 0.9);
        ball.position.copy(radial).multiplyScalar(radius).addScaledVector(normal, ballRadius);
    };
    place(0);
    // Đặt dải nằm nghiêng để thấy rõ chỗ xoắn
    group.rotation.x = -1.05;
    const holder = new THREE.Group();
    holder.add(group);
    return { object: holder, sway: false, update: place };
};

/** Bản đồ: mặt Rubik làm các khu phố, bốn chiếc ghim ở bốn cơ sở lần lượt nhấc lên rồi cắm xuống */
const buildMap = (): Model => {
    const group = new THREE.Group();
    const spacing = 1.32;
    group.add(mesh(box(4.2, 0.34, 4.2, 0.14), glossy(NAVY), 0, -0.2));
    const blocks = ["yellow", "white", "green", "white", "orange", "yellow", "yellow", "blue", "white"] as const;
    blocks.forEach((name, i) =>
        group.add(
            mesh(box(1.18, 0.16, 1.18, 0.07), glossy(RUBIK[name]), ((i % 3) - 1) * spacing, 0.02, (Math.floor(i / 3) - 1) * spacing)
        )
    );

    // Thân ghim: giọt nước tròn xoay, đầu nhọn chạm mặt bản đồ
    const outline = [new THREE.Vector2(0, 0)];
    for (let i = 0; i <= 28; i++) {
        const angle = THREE.MathUtils.lerp(-0.42, Math.PI / 2, i / 28);
        outline.push(new THREE.Vector2(Math.max(Math.cos(angle) * 0.44, 0), 1.12 + Math.sin(angle) * 0.44));
    }
    const drop = new THREE.LatheGeometry(outline, 48);
    const spots: [string, number, number][] = [
        [RUBIK.red, -1, -1],
        [RUBIK.orange, 1, -1],
        [RUBIK.blue, -1, 1],
        [RUBIK.green, 1, 1],
    ];
    const ground = 0.1;
    const pins = spots.map(([color, column, row]) => {
        const pin = new THREE.Group();
        pin.add(new THREE.Mesh(drop, glossy(color, { side: THREE.DoubleSide })));
        pin.add(mesh(new THREE.SphereGeometry(0.2, 28, 20), glossy("#ffffff"), 0, 1.15, 0.27));
        pin.position.set(column * spacing, ground, row * spacing);
        group.add(pin);
        return pin;
    });

    group.rotation.x = 0.42;
    group.position.y = -0.55;
    const holder = new THREE.Group();
    holder.add(group);
    const turn = 1.1;
    return {
        object: holder,
        sway: true,
        update: (time) => {
            const t = time % (pins.length * turn);
            pins.forEach((pin, i) => {
                const k = clamp01((t - i * turn) / turn);
                pin.position.y = ground + Math.sin(k * Math.PI) * 0.75;
                pin.rotation.y = ease(k) * Math.PI * 2;
            });
        },
    };
};

export const buildModel = (kind: ModelKind, color: string, digit?: number): Model => {
    switch (kind) {
        case "tetrahedron":
            return {
                object: new THREE.Mesh(new THREE.TetrahedronGeometry(1.35), glossy(color, { flatShading: true })),
                sway: false,
            };
        case "icosahedron":
            return buildIcosahedron(color);
        case "heart":
            return buildHeart(color);
        case "steps":
            return buildSteps(color);
        case "digit":
            return buildDigit(digit ?? 8, color);
        case "book":
            return buildBook(color);
        case "blocks":
            return buildBlocks(color);
        case "target":
            return buildTarget(color);
        case "letter":
            return buildLetter(color);
        case "phone":
            return buildPhone(color);
        case "envelope":
            return buildEnvelope(color);
        case "orbit":
            return buildOrbit();
        case "trophy":
            return buildTrophyScene();
        case "abacus":
            return buildAbacus();
        case "pythagoras":
            return buildPythagoras();
        case "surface":
            return buildSurface();
        case "hanoi":
            return buildHanoi();
        case "mobius":
            return buildMobius();
        case "map":
            return buildMap();
    }
};

const HERO_KINDS: ModelKind[] = ["orbit", "trophy", "abacus", "pythagoras", "surface", "hanoi", "mobius", "map"];

/** Bản thu nhỏ của mô hình, vừa với ô vuông của MiniModel */
export const buildSmallModel = (kind: ModelKind, color: string, digit?: number): Model => {
    // Hình nhỏ nằm trên nền sáng nên trục tọa độ phải sẫm và dày hơn
    const model =
        kind === "trophy"
            ? buildTrophy()
            : kind === "surface"
              ? buildSurface("#071a5e", 0.06)
              : buildModel(kind, color, digit);
    if (HERO_KINDS.includes(kind)) model.object.scale.setScalar(kind === "trophy" ? 0.72 : kind === "surface" ? 0.46 : 0.56);
    return model;
};
