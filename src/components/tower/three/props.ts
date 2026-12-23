import * as THREE from "three";
import { box, buildSmallModel, mesh, NAVY, RUBIK, starShape } from "@/components/common/three/models";
import { RubikCube } from "@/components/common/three/rubik";
import type { PropSpec } from "../types";

/** Đồ vật đặt trong các phòng. Kích thước tính theo phòng cao 7 đơn vị (bàn cao khoảng 1.3) */

export interface Prop {
    object: THREE.Object3D;
    /** time: số giây kể từ khi mở trang */
    update?: (time: number, delta: number) => void;
}

type Parts = (THREE.Object3D | Parts)[];

const WOOD = "#c98a55";
const DARK_WOOD = "#8a5534";
const PAPER = "#fbfaf4";
const METAL = "#c9d1e6";

const clay = (color: string, extra?: THREE.MeshStandardMaterialParameters) =>
    new THREE.MeshStandardMaterial({ color, roughness: 0.72, ...extra });

const metal = (color: string) => new THREE.MeshStandardMaterial({ color, metalness: 0.75, roughness: 0.28 });

const glow = (color: string, strength = 1) =>
    new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: strength, roughness: 0.6 });

const cylinder = (top: number, bottom: number, height: number, segments = 32) =>
    new THREE.CylinderGeometry(top, bottom, height, segments);

const group = (...parts: Parts) => {
    const g = new THREE.Group();
    ((parts as unknown[]).flat(Infinity) as THREE.Object3D[]).forEach((part) => g.add(part));
    return g;
};

const turned = <T extends THREE.Object3D>(object: T, x = 0, y = 0, z = 0) => {
    object.rotation.set(x, y, z);
    return object;
};

/** Thanh tròn nối hai điểm */
const rod = (from: [number, number, number], to: [number, number, number], radius: number, material: THREE.Material) => {
    const a = new THREE.Vector3(...from);
    const b = new THREE.Vector3(...to);
    const bar = new THREE.Mesh(cylinder(radius, radius, a.distanceTo(b), 14), material);
    bar.position.copy(a).add(b).multiplyScalar(0.5);
    bar.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.sub(a).normalize());
    return bar;
};

/* ---------- Chữ và ảnh ---------- */

let fontFamily = "sans-serif";
export const setPropFont = (family: string) => {
    fontFamily = family;
};

export const drawnTexture = (width: number, height: number, draw: (c: CanvasRenderingContext2D) => void) => {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (context) draw(context);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 8;
    return texture;
};

export const font = (weight: number, size: number) => `${weight} ${size}px ${fontFamily}`;

/** Chữ nằm giữa một tấm phẳng trong suốt */
const label = (text: string, width: number, height: number, color: string) => {
    const h = 160;
    const w = Math.round((h * width) / height);
    const texture = drawnTexture(w, h, (c) => {
        c.fillStyle = color;
        c.textAlign = "center";
        c.textBaseline = "middle";
        let size = h * 0.86;
        c.font = font(800, size);
        size *= Math.min(1, (w * 0.94) / c.measureText(text).width);
        c.font = font(800, size);
        c.fillText(text, w / 2, h * 0.54);
    });
    const plane = new THREE.Mesh(
        new THREE.PlaneGeometry(width, height),
        new THREE.MeshStandardMaterial({ map: texture, transparent: true, roughness: 0.8 })
    );
    plane.userData.flat = true;
    return plane;
};

const loader = new THREE.TextureLoader();

/** Ảnh phủ kín khung (cắt bớt phần thừa như object-fit: cover) */
const photo = (url: string, width: number, height: number) => {
    const material = new THREE.MeshStandardMaterial({ color: "#d7def2", roughness: 0.85 });
    loader.load(url, (texture) => {
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.anisotropy = 8;
        const image = texture.image as HTMLImageElement;
        const ratio = image.width / image.height / (width / height);
        if (ratio > 1) {
            texture.repeat.set(1 / ratio, 1);
            texture.offset.set((1 - 1 / ratio) / 2, 0);
        } else {
            texture.repeat.set(1, ratio);
            texture.offset.set(0, (1 - ratio) * 0.7);
        }
        material.map = texture;
        material.color.set("#ffffff");
        material.needsUpdate = true;
    });
    return new THREE.Mesh(new THREE.PlaneGeometry(width, height), material);
};

/* ---------- Mô hình toán học dùng lại ---------- */

const toy = ({ model = "blocks", color = "#ffffff", digit, height = 1.2 }: PropSpec): Prop => {
    const built = buildSmallModel(model, color, digit);
    built.update?.(0, 0);
    const holder = group(built.object);
    const bounds = new THREE.Box3().setFromObject(holder, true);
    const size = bounds.getSize(new THREE.Vector3());
    const center = bounds.getCenter(new THREE.Vector3());
    holder.position.set(-center.x, -bounds.min.y, -center.z);
    const spinner = group(holder);
    const object = group(spinner);
    object.scale.setScalar(height / size.y);
    const spins = !built.sway && model !== "blocks";
    return {
        object,
        update: (time, delta) => {
            built.update?.(time, delta);
            if (spins) spinner.rotation.y = time * 0.4;
        },
    };
};

/* ---------- Đồ đặt trên sàn ---------- */

const torch = (): Prop => {
    const flames = [
        mesh(new THREE.SphereGeometry(0.42, 24, 18), glow("#ff5a1f", 0.9)),
        mesh(new THREE.SphereGeometry(0.3, 24, 18), glow("#ff9d1f", 1), 0, 0.02, 0.16),
        mesh(new THREE.SphereGeometry(0.18, 20, 14), glow("#ffe45c", 1.2), 0, -0.02, 0.32),
    ];
    // Kéo nửa trên của quả cầu thành ngọn lửa nhọn
    flames.forEach((flame) => {
        const position = flame.geometry.getAttribute("position");
        for (let i = 0; i < position.count; i++) {
            const y = position.getY(i);
            if (y <= 0) continue;
            const radius = (flame.geometry as THREE.SphereGeometry).parameters.radius;
            const k = y / radius;
            position.setXYZ(i, position.getX(i) * (1 - k * 0.35), y * (1 + k * 1.3), position.getZ(i) * (1 - k * 0.35));
        }
        flame.geometry.computeVertexNormals();
    });
    const fire = group(flames);
    fire.position.y = 2.2;
    const stand = metal("#e8a32c");
    return {
        object: group(
            mesh(cylinder(0.42, 0.55, 0.16), stand, 0, 0.08),
            mesh(cylinder(0.09, 0.14, 1.5), stand, 0, 0.85),
            mesh(cylinder(0.56, 0.2, 0.46), stand, 0, 1.8),
            mesh(new THREE.TorusGeometry(0.56, 0.06, 12, 36), stand, 0, 2.03).rotateX(Math.PI / 2),
            fire
        ),
        update: (time) => {
            flames.forEach((flame, i) => {
                flame.scale.set(
                    1 + Math.sin(time * 7 + i * 2) * 0.05,
                    1 + Math.sin(time * 9 + i) * 0.1,
                    1 + Math.cos(time * 8 + i) * 0.05
                );
                flame.rotation.z = Math.sin(time * 5 + i) * 0.08;
            });
        },
    };
};

const lamp = (color: string) => {
    const paint = clay(color);
    const head = turned(mesh(cylinder(0.1, 0.27, 0.32), paint, 0.36, 1.02), 0, 0, 0.5);
    return group(
        mesh(cylinder(0.24, 0.26, 0.07), paint, 0, 0.035),
        rod([0, 0.05, 0], [-0.18, 0.58, 0], 0.03, paint),
        rod([-0.18, 0.58, 0], [0.3, 1.1, 0], 0.03, paint),
        head,
        mesh(new THREE.SphereGeometry(0.11, 16, 12), glow("#fff1b8", 1.4), 0.42, 0.9)
    );
};

const flatBook = (color: string, width = 0.95, depth = 0.68, thickness = 0.16) =>
    group(
        mesh(box(width, thickness, depth, 0.03), clay(color)),
        mesh(box(width - 0.04, thickness - 0.06, depth - 0.02, 0.01), clay(PAPER), 0.045, 0, 0.03)
    );

const at = <T extends THREE.Object3D>(object: T, x: number, y: number, z = 0) => {
    object.position.set(x, y, z);
    return object;
};

const desk = ({ color = RUBIK.blue }: PropSpec): Prop => {
    const wood = clay(WOOD);
    const leg = clay(PAPER);
    const seat = clay(color);
    const chair = group(
        mesh(box(0.95, 0.14, 0.9), seat, 0, 0.85),
        mesh(box(0.95, 1.1, 0.14), seat, 0, 1.5, -0.42),
        mesh(cylinder(0.06, 0.06, 0.7), metal(METAL), 0, 0.45),
        mesh(cylinder(0.36, 0.42, 0.1), metal(METAL), 0, 0.08)
    );
    return {
        object: group(
            at(chair, 0.1, 0, -0.95),
            mesh(box(2.9, 0.14, 1.25), wood, 0, 1.3),
            [[-1.3, 0.48], [-1.3, -0.48], [1.3, 0.48], [1.3, -0.48]].map(([x, z]) => mesh(box(0.13, 1.24, 0.13, 0.03), leg, x, 0.62, z)),
            mesh(box(0.95, 0.74, 1.05), clay(color), 0.82, 0.86),
            mesh(box(0.3, 0.06, 0.06, 0.02), leg, 0.82, 1, 0.55),
            at(lamp(RUBIK.red), -1.12, 1.37),
            turned(at(flatBook(RUBIK.green), 0.85, 1.45), 0, 0.15),
            turned(at(flatBook(RUBIK.yellow, 0.85, 0.62), 0.85, 1.61), 0, -0.12),
            mesh(new THREE.SphereGeometry(0.15, 20, 16), clay(RUBIK.red), 0.85, 1.83),
            rod([0.85, 1.94, 0], [0.89, 2.06, 0], 0.018, clay(DARK_WOOD)),
            turned(mesh(box(0.72, 0.02, 0.5, 0.005), clay("#ffffff"), -0.2, 1.38, 0.22), 0, 0.2)
        ),
    };
};

const flipchart = ({ color = RUBIK.orange }: PropSpec): Prop => {
    const leg = clay(DARK_WOOD);
    const bars = [0.35, 0.6, 0.5, 0.95].map((height, i) => {
        const bar = mesh(
            box(0.24, 1, 0.07, 0.03),
            clay([RUBIK.blue, RUBIK.green, RUBIK.orange, RUBIK.red][i]),
            -0.52 + i * 0.35,
            0,
            0.1
        );
        return { bar, height, offset: i };
    });
    const sheet = group(
        mesh(box(1.8, 1.9, 0.1), clay(color)),
        mesh(box(1.62, 1.66, 0.04, 0.02), clay(PAPER), 0, -0.05, 0.05),
        mesh(box(0.7, 0.18, 0.14), metal(METAL), 0, 0.92, 0.04),
        mesh(box(1.36, 0.05, 0.05, 0.01), leg, 0, -0.62, 0.1),
        bars.map(({ bar }) => bar)
    );
    sheet.position.set(0, 1.95, 0.28);
    sheet.rotation.x = -0.1;
    const grow = (time: number) =>
        bars.forEach(({ bar, height, offset }) => {
            const h = height * (0.86 + 0.14 * Math.sin(time * 1.6 + offset));
            bar.scale.y = h;
            bar.position.y = -0.58 + h / 2;
        });
    grow(0);
    return {
        object: group(
            rod([-0.75, 0, 0.35], [-0.35, 2.9, -0.08], 0.05, leg),
            rod([0.75, 0, 0.35], [0.35, 2.9, -0.08], 0.05, leg),
            rod([0, 0, -0.7], [0, 2.8, -0.12], 0.05, leg),
            sheet
        ),
        update: grow,
    };
};

const easel = ({ image = "", color = RUBIK.yellow }: PropSpec): Prop => {
    const leg = clay(DARK_WOOD);
    const canvas = group(
        mesh(box(2, 1.6, 0.1), clay(color)),
        at(photo(image, 1.8, 1.4), 0, 0, 0.06)
    );
    canvas.position.set(0, 1.75, 0.08);
    canvas.rotation.x = -0.1;
    return {
        object: group(
            rod([-0.8, 0, 0.3], [-0.12, 2.95, -0.1], 0.05, leg),
            rod([0.8, 0, 0.3], [0.12, 2.95, -0.1], 0.05, leg),
            rod([0, 0, -0.8], [0, 2.85, -0.14], 0.05, leg),
            mesh(box(1.7, 0.1, 0.24, 0.03), leg, 0, 0.92, 0.18),
            canvas
        ),
    };
};

const rubik = (): Prop => {
    const cube = new RubikCube();
    cube.group.scale.setScalar(0.42);
    cube.group.position.y = 0.95;
    cube.group.rotation.set(0.3, 0.7, 0);
    let nextTurn = 1;
    return {
        object: group(cube.group),
        update: (time, delta) => {
            if (time > nextTurn) {
                cube.scramble(1, 0.5);
                nextTurn = time + 1.4;
            }
            cube.group.rotation.y = 0.7 + time * 0.25;
            cube.update(delta);
        },
    };
};

const megaphone = ({ color = RUBIK.red }: PropSpec): Prop => {
    const paint = clay(color, { side: THREE.DoubleSide });
    const white = clay(PAPER);
    const waves = [0.75, 1.05, 1.35].map((radius) =>
        mesh(new THREE.TorusGeometry(radius * 0.62, 0.035, 10, 30, Math.PI * 0.6), glow(RUBIK.yellow, 0.6), 0.75 + radius * 0.34, 0)
    );
    waves.forEach((wave) => (wave.rotation.z = -Math.PI * 0.3));
    const horn = group(
        mesh(new THREE.CylinderGeometry(0.62, 0.17, 1.05, 40, 1, true), paint, 0.3, 0).rotateZ(-Math.PI / 2),
        mesh(new THREE.TorusGeometry(0.62, 0.06, 14, 44), white, 0.83, 0).rotateY(Math.PI / 2),
        mesh(cylinder(0.24, 0.24, 0.42), white, -0.4, 0).rotateZ(Math.PI / 2),
        mesh(box(0.16, 0.5, 0.16), clay(NAVY), -0.28, -0.42),
        waves
    );
    horn.position.y = 0.72;
    horn.rotation.z = 0.24;
    return {
        object: group(horn),
        update: (time) => {
            const beat = time % 2.4;
            horn.position.y = 0.72 + (beat < 0.7 ? Math.abs(Math.sin(beat * 13)) * 0.05 : 0);
            waves.forEach((wave, i) => {
                const k = THREE.MathUtils.clamp(beat * 2.2 - i * 0.45, 0, 1);
                wave.scale.setScalar(beat > 1.7 ? 0.001 : Math.max(0.001, k));
            });
        },
    };
};

const telescope = ({ color = "#3aa0ff" }: PropSpec): Prop => {
    const leg = clay("#7f8fd0");
    const tube = group(
        mesh(cylinder(0.32, 0.32, 1.05), clay(color), 0, 0.45),
        mesh(cylinder(0.38, 0.38, 0.2), clay(PAPER), 0, 1),
        mesh(cylinder(0.31, 0.31, 0.02), clay("#101a4a"), 0, 1.11),
        mesh(cylinder(0.24, 0.24, 0.7), clay(color), 0, -0.4),
        mesh(cylinder(0.27, 0.2, 0.18), clay(RUBIK.orange), 0, -0.8)
    );
    tube.position.y = 2.15;
    return {
        object: group(
            rod([0, 1.95, 0], [-0.7, 0, 0.45], 0.055, leg),
            rod([0, 1.95, 0], [0.7, 0, 0.45], 0.055, leg),
            rod([0, 1.95, 0], [0, 0, -0.8], 0.055, leg),
            mesh(new THREE.SphereGeometry(0.17, 20, 14), clay(PAPER), 0, 1.97),
            tube
        ),
        update: (time) => tube.rotation.set(Math.sin(time * 0.4) * 0.12 - 0.25, 0, -0.95 + Math.sin(time * 0.5) * 0.08),
    };
};

/** Quyển sách mở và bút lông */
const quill = ({ color = "#e65385" }: PropSpec): Prop => {
    const feather = new THREE.Shape();
    feather.moveTo(0, 0);
    feather.quadraticCurveTo(0.3, 0.55, 0.06, 1.35);
    feather.quadraticCurveTo(-0.24, 0.7, 0, 0);
    const pen = group(
        mesh(new THREE.ExtrudeGeometry(feather, { depth: 0.03, bevelSize: 0.015, bevelThickness: 0.015 }), clay("#ffffff"), 0, 0.12),
        rod([0, -0.1, 0.015], [0.04, 1.2, 0.015], 0.018, clay(RUBIK.yellow))
    );
    pen.position.set(0.95, 0.42, 0);
    const pages = [-1, 1].map((side) =>
        group(
            at(turned(mesh(box(0.72, 0.09, 0.95, 0.03), clay(PAPER)), 0, 0, side * 0.12), side * 0.34, 0.12),
            [0.24, 0.04, -0.16].map((z) =>
                at(turned(mesh(box(0.46, 0.012, 0.045, 0.005), clay("#9aa6cc")), 0, 0, side * 0.12), side * 0.35, 0.175, z)
            )
        )
    );
    return {
        object: group(
            mesh(box(1.52, 0.06, 1.05, 0.03), clay(color), 0, 0.03),
            pages,
            mesh(cylinder(0.17, 0.25, 0.34), clay(NAVY), 0.95, 0.17),
            mesh(cylinder(0.14, 0.14, 0.08), clay(NAVY), 0.95, 0.38),
            pen
        ),
        update: (time) => pen.rotation.set(0, 0, -0.18 + Math.sin(time * 1.3) * 0.07),
    };
};

const pot = (color: string) => [
    mesh(cylinder(0.48, 0.34, 0.68), clay(color), 0, 0.34),
    mesh(cylinder(0.53, 0.53, 0.16), clay(color), 0, 0.68),
    mesh(cylinder(0.45, 0.45, 0.04), clay("#6b4630"), 0, 0.76),
];

const plant = ({ color = RUBIK.orange }: PropSpec): Prop => {
    const leafShape = new THREE.SphereGeometry(0.42, 20, 14);
    leafShape.scale(1, 0.16, 0.5);
    leafShape.translate(0.42, 0, 0);
    const greens = [clay("#1fa866"), clay("#3cc57f")];
    const leaves = Array.from({ length: 9 }, (_, i) => {
        const leaf = mesh(leafShape, greens[i % 2], 0, 1.05 + i * 0.19);
        leaf.rotation.set(0, i * 2.4, 0.5);
        leaf.scale.setScalar(1.12 - i * 0.07);
        return leaf;
    });
    return {
        object: group(pot(color), rod([0, 0.7, 0], [0, 2.75, 0], 0.05, clay("#2c8a57")), leaves),
        update: (time) => leaves.forEach((leaf, i) => (leaf.rotation.z = 0.5 + Math.sin(time * 1.2 + i) * 0.07)),
    };
};

const cactus = ({ color = "#e65385" }: PropSpec): Prop => {
    const green = clay("#27b3a2");
    const arm = (side: number, y: number, height: number) => [
        rod([0, y, 0], [side * 0.55, y, 0], 0.16, green),
        mesh(new THREE.CapsuleGeometry(0.17, height, 8, 20), green, side * 0.55, y + height / 2),
    ];
    return {
        object: group(
            pot(color),
            mesh(new THREE.CapsuleGeometry(0.3, 1.5, 10, 24), green, 0, 1.75),
            arm(1, 1.6, 0.6),
            arm(-1, 1.95, 0.5),
            mesh(new THREE.SphereGeometry(0.12, 16, 12), clay(RUBIK.yellow), 0, 2.82)
        ),
    };
};

const sofa = ({ color = "#ffa51f" }: PropSpec): Prop => {
    const fabric = clay(color);
    return {
        object: group(
            mesh(box(2.9, 0.55, 1.25, 0.14), fabric, 0, 0.5),
            mesh(box(2.9, 1.25, 0.42, 0.16), fabric, 0, 1.05, -0.5),
            [-1, 1].map((side) => mesh(box(0.42, 0.85, 1.3, 0.16), fabric, side * 1.42, 0.68)),
            [-1, 1].map((side) => mesh(box(1.14, 0.26, 0.92, 0.1), clay(color, { roughness: 0.9 }), side * 0.59, 0.84, 0.1)),
            turned(mesh(box(0.7, 0.7, 0.24, 0.11), clay("#3aa0ff"), -0.72, 1.24, -0.12), -0.25, 0.15, 0.1),
            turned(mesh(box(0.7, 0.7, 0.24, 0.11), clay("#ff5f57"), 0.75, 1.22, -0.12), -0.25, -0.2, -0.16),
            [[-1.35, 0.45], [1.35, 0.45], [-1.35, -0.45], [1.35, -0.45]].map(([x, z]) => mesh(cylinder(0.07, 0.05, 0.24), clay(DARK_WOOD), x, 0.12, z))
        ),
    };
};

/** Huy chương đeo trên giá gỗ */
const medal = ({ color = "#ffc21a", text = "1" }: PropSpec): Prop => {
    const wood = clay(DARK_WOOD);
    const coin = group(
        mesh(cylinder(0.5, 0.5, 0.12, 48), metal(color)).rotateX(Math.PI / 2),
        mesh(new THREE.TorusGeometry(0.46, 0.05, 12, 48), metal(color), 0, 0, 0.06),
        at(label(text, 0.6, 0.6, NAVY), 0, 0, 0.07),
        turned(at(label(text, 0.6, 0.6, NAVY), 0, 0, -0.07), 0, Math.PI)
    );
    coin.position.y = -1.02;
    const swing = group(
        turned(mesh(box(0.2, 0.75, 0.04, 0.01), clay(RUBIK.red), -0.14, -0.32), 0, 0, 0.36),
        turned(mesh(box(0.2, 0.75, 0.04, 0.01), clay(RUBIK.blue), 0.14, -0.32, 0.02), 0, 0, -0.36),
        coin
    );
    swing.position.set(0, 2.02, 0.1);
    return {
        object: group(
            mesh(box(1.5, 0.16, 0.85), wood, 0, 0.08),
            rod([-0.62, 0.1, 0], [-0.62, 2.05, 0], 0.06, wood),
            rod([0.62, 0.1, 0], [0.62, 2.05, 0], 0.06, wood),
            rod([-0.74, 2.05, 0], [0.74, 2.05, 0], 0.07, wood),
            swing
        ),
        update: (time) => {
            swing.rotation.z = Math.sin(time * 1.4) * 0.06;
            coin.rotation.y = Math.sin(time * 0.9) * 0.5;
        },
    };
};

const cup = (spec: PropSpec): Prop => {
    const built = toy({ ...spec, model: "trophy", height: spec.height ?? 1.9 });
    if (spec.color) {
        built.object.traverse((node) => {
            const material = (node as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
            if (material && material.metalness > 0.5) material.color.set(spec.color!);
        });
    }
    return built;
};

/** Quả địa cầu cắm cờ Việt Nam */
const globe = (): Prop => {
    const seas = drawnTexture(512, 256, (c) => {
        c.fillStyle = "#2f8fef";
        c.fillRect(0, 0, 512, 256);
        c.fillStyle = "#46c37b";
        // Vài mảng lục địa cách điệu
        [[90, 80, 52, 34], [120, 165, 26, 44], [262, 92, 34, 26], [275, 158, 30, 46], [372, 84, 74, 38], [430, 180, 30, 18], [20, 60, 26, 14]].forEach(
            ([x, y, rx, ry]) => {
                c.beginPath();
                c.ellipse(x, y, rx, ry, 0.3, 0, Math.PI * 2);
                c.fill();
            }
        );
    });
    const flag = drawnTexture(192, 128, (c) => {
        c.fillStyle = "#da251d";
        c.fillRect(0, 0, 192, 128);
        c.fillStyle = "#ffff00";
        c.beginPath();
        for (let i = 0; i < 10; i++) {
            const r = i % 2 ? 15 : 38;
            const a = -Math.PI / 2 + (i * Math.PI) / 5;
            c.lineTo(96 + Math.cos(a) * r, 64 + Math.sin(a) * r);
        }
        c.fill();
    });
    const ball = mesh(new THREE.SphereGeometry(0.8, 40, 28), clay("#ffffff", { map: seas }), 0, 1.4);
    const cloth = new THREE.Mesh(
        new THREE.PlaneGeometry(0.72, 0.48, 12, 1),
        new THREE.MeshStandardMaterial({ map: flag, side: THREE.DoubleSide, roughness: 0.8 })
    );
    cloth.position.set(0.36, 2.86, 0);
    const position = cloth.geometry.getAttribute("position");
    return {
        object: group(
            mesh(cylinder(0.5, 0.6, 0.14), clay(DARK_WOOD), 0, 0.07),
            mesh(cylinder(0.07, 0.1, 0.5), metal("#ffc21a"), 0, 0.36),
            turned(mesh(new THREE.TorusGeometry(0.94, 0.045, 12, 60, Math.PI), metal("#ffc21a"), 0, 1.4), 0, 0, -Math.PI / 2 - 0.3),
            ball,
            rod([0, 2.15, 0], [0, 3.1, 0], 0.025, metal(METAL)),
            cloth
        ),
        update: (time) => {
            ball.rotation.y = time * 0.35;
            for (let i = 0; i < position.count; i++) {
                const x = position.getX(i) + 0.36;
                position.setZ(i, Math.sin(x * 9 - time * 6) * 0.07 * x);
            }
            position.needsUpdate = true;
        },
    };
};

const gradcap = ({ color = NAVY, text }: PropSpec): Prop => {
    const cloth = clay(color);
    const tassel = group(
        rod([0, 0, 0], [0, -0.55, 0], 0.022, clay(RUBIK.yellow)),
        mesh(cylinder(0.05, 0.09, 0.24), clay(RUBIK.yellow), 0, -0.62)
    );
    tassel.position.set(0.72, 1.62, 0.52);
    const cap = group(
        mesh(cylinder(0.52, 0.56, 0.42, 40), cloth, 0, 1.32),
        turned(mesh(box(1.55, 0.09, 1.55, 0.02), cloth, 0, 1.58), 0, Math.PI / 4),
        mesh(cylinder(0.07, 0.07, 0.07), clay(RUBIK.yellow), 0, 1.65),
        rod([0, 1.66, 0], [0.72, 1.64, 0.52], 0.02, clay(RUBIK.yellow)),
        tassel
    );
    const books = [RUBIK.red, RUBIK.green, RUBIK.blue].map((c, i) =>
        turned(at(flatBook(c, 1.7 - i * 0.12, 1.1, 0.36), 0, 0.18 + i * 0.36), 0, [0.08, -0.1, 0.05][i])
    );
    return {
        object: group(books, cap, text ? at(label(text, 0.95, 0.32, NAVY), 0, 0.18, 0.56) : []),
        update: (time) => {
            cap.position.y = Math.abs(Math.sin(time * 1.1)) * 0.08;
            tassel.rotation.z = Math.sin(time * 2.2) * 0.14;
        },
    };
};

const letterBlocks = ({ text = "ABC" }: PropSpec): Prop => {
    const colors = [RUBIK.red, RUBIK.blue, RUBIK.green, RUBIK.orange];
    const spots: [number, number, number][] = [[-0.5, 0.45, -0.18], [0.5, 0.45, 0.12], [0, 1.35, 0]];
    const blocks = Array.from(text)
        .slice(0, 3)
        .map((letter, i) =>
            turned(
                at(
                    group(
                        mesh(box(0.88, 0.88, 0.88, 0.1), clay(colors[i])),
                        at(label(letter, 0.7, 0.7, "#ffffff"), 0, 0, 0.446)
                    ),
                    ...spots[i]
                ),
                0,
                [0.22, -0.16, 0.1][i]
            )
        );
    return { object: group(blocks), update: (time) => (blocks[2] && (blocks[2].rotation.y = 0.1 + Math.sin(time) * 0.3)) };
};

/** Ê ke, thước đo góc và compa đang quay */
const geometryKit = (): Prop => {
    const triangle = new THREE.Shape([[-0.8, 0], [0.8, 0], [-0.8, 1.7]].map(([x, y]) => new THREE.Vector2(x, y)));
    triangle.holes.push(new THREE.Path([[-0.52, 0.28], [0.1, 0.28], [-0.52, 0.95]].map(([x, y]) => new THREE.Vector2(x, y))));
    const extrude = { depth: 0.08, bevelSize: 0.015, bevelThickness: 0.015 };
    const steel = metal(METAL);
    const compass = group(
        rod([0, 1.5, 0], [-0.3, 0.02, 0], 0.045, steel),
        rod([0, 1.5, 0], [0.32, 0.3, 0], 0.045, steel),
        rod([0.32, 0.3, 0], [0.38, 0.02, 0], 0.05, clay(RUBIK.red)),
        mesh(new THREE.SphereGeometry(0.11, 20, 14), clay(RUBIK.yellow), 0, 1.52),
        rod([0, 1.55, 0], [0, 1.8, 0], 0.035, steel)
    );
    compass.position.set(0.3, 0, 0);
    const pivot = group(compass);
    pivot.position.set(0.75, 0, 0.35);
    return {
        object: group(
            turned(at(new THREE.Mesh(new THREE.ExtrudeGeometry(triangle, extrude), clay(RUBIK.green)), -0.5, 0, -0.35), -0.12, 0.15),
            pivot,
            turned(mesh(new THREE.TorusGeometry(0.68, 0.02, 8, 60), clay(RUBIK.blue), 0.75, 0.02, 0.35), Math.PI / 2)
        ),
        update: (time) => (pivot.rotation.y = time * 0.8),
    };
};

const bookStack = (): Prop => {
    const colors = [RUBIK.blue, RUBIK.yellow, RUBIK.red, RUBIK.green, RUBIK.orange];
    const books = colors.map((color, i) =>
        turned(at(flatBook(color, 1.35 - (i % 2) * 0.12, 0.95, 0.26), 0, 0.13 + i * 0.26), 0, [0.1, -0.14, 0.05, 0.22, -0.08][i])
    );
    return { object: group(books, at(lamp(RUBIK.yellow), 0, 1.3)) };
};

const backpack = ({ color = RUBIK.blue }: PropSpec): Prop => {
    const cloth = clay(color);
    const trim = clay(RUBIK.yellow);
    return {
        object: group(
            mesh(box(1.4, 1.75, 0.8, 0.28), cloth, 0, 0.9),
            mesh(box(1.1, 0.8, 0.34, 0.14), clay(color, { roughness: 0.95 }), 0, 0.58, 0.44),
            mesh(box(0.8, 0.06, 0.05, 0.02), trim, 0, 0.8, 0.62),
            mesh(box(1.12, 0.06, 0.05, 0.02), trim, 0, 1.3, 0.41),
            mesh(new THREE.TorusGeometry(0.2, 0.05, 12, 28, Math.PI), trim, 0, 1.76),
            [-1, 1].map((side) => mesh(box(0.2, 0.62, 0.5, 0.09), trim, side * 0.72, 0.5)),
            turned(mesh(cylinder(0.05, 0.05, 0.85), clay(RUBIK.red), 0.42, 1.85, -0.05), 0, 0, -0.14),
            turned(mesh(new THREE.ConeGeometry(0.05, 0.16, 14), clay(PAPER), 0.485, 2.35, -0.05), 0, 0, -0.14),
            turned(mesh(box(0.2, 0.95, 0.05, 0.01), clay(RUBIK.orange), -0.4, 1.9, -0.05), 0, 0, 0.1)
        ),
    };
};

/** Cột chỉ đường ba nhánh */
const signpost = (): Prop => {
    const arrow = new THREE.Shape(
        [[-0.75, -0.2], [0.55, -0.2], [0.85, 0], [0.55, 0.2], [-0.75, 0.2]].map(([x, y]) => new THREE.Vector2(x, y))
    );
    const geometry = new THREE.ExtrudeGeometry(arrow, { depth: 0.1, bevelSize: 0.025, bevelThickness: 0.02 });
    const arrows = [RUBIK.green, RUBIK.blue, RUBIK.red].map((color, i) => {
        const sign = group(at(new THREE.Mesh(geometry, clay(color)), i === 1 ? 0.3 : 0.25, 0, 0.06), at(label(String(i + 1), 0.4, 0.34, "#ffffff"), 0.2, 0, 0.2));
        sign.position.y = 2.6 - i * 0.55;
        return sign;
    });
    return {
        object: group(
            mesh(cylinder(0.5, 0.6, 0.18), clay("#7ac27a"), 0, 0.09),
            mesh(cylinder(0.08, 0.1, 3), clay(DARK_WOOD), 0, 1.55),
            mesh(new THREE.SphereGeometry(0.14, 20, 14), clay(RUBIK.yellow), 0, 3.08),
            arrows
        ),
        update: (time) => arrows.forEach((sign, i) => (sign.rotation.y = [0.25, -0.35, 0.05][i] + Math.sin(time * 1.1 + i * 2) * 0.08)),
    };
};

/** Điện thoại bàn cổ, thỉnh thoảng ống nghe rung lên */
const retroPhone = ({ color = RUBIK.green }: PropSpec): Prop => {
    const paint = clay(color);
    const handset = group(
        mesh(new THREE.CapsuleGeometry(0.1, 0.95, 8, 18), paint).rotateZ(Math.PI / 2),
        [-1, 1].map((side) => mesh(cylinder(0.17, 0.22, 0.24), paint, side * 0.54, -0.1))
    );
    handset.position.y = 0.95;
    return {
        object: group(
            mesh(cylinder(0.42, 0.72, 0.66, 4), paint, 0, 0.36).rotateY(Math.PI / 4),
            mesh(box(1.25, 0.14, 1.15), paint, 0, 0.07),
            [-1, 1].map((side) => mesh(box(0.1, 0.26, 0.3), paint, side * 0.26, 0.78)),
            at(
                turned(
                    group(
                        mesh(cylinder(0.31, 0.31, 0.06, 40), clay(PAPER)),
                        mesh(cylinder(0.12, 0.12, 0.08), clay(NAVY)),
                        Array.from({ length: 8 }, (_, i) => {
                            const a = (i / 8) * Math.PI * 2;
                            return mesh(cylinder(0.045, 0.045, 0.075, 14), clay(NAVY), Math.cos(a) * 0.21, 0, Math.sin(a) * 0.21);
                        })
                    ),
                    1.05
                ),
                0,
                0.42,
                0.43
            ),
            handset
        ),
        update: (time) => {
            const ring = time % 3.2;
            const k = ring < 0.9 ? 1 - ring / 0.9 : 0;
            handset.rotation.z = Math.sin(ring * 42) * 0.1 * k;
            handset.position.y = 0.95 + Math.abs(Math.sin(ring * 21)) * 0.1 * k;
        },
    };
};

/** Đồng hồ báo thức chạy theo giờ thật */
const clock = ({ color = RUBIK.red }: PropSpec): Prop => {
    const paint = clay(color);
    const hand = (length: number, width: number, tint: string) =>
        group(mesh(box(width, length, 0.03, 0.01), clay(tint), 0, length / 2 - 0.05));
    const hands = [hand(0.42, 0.075, NAVY), hand(0.6, 0.055, NAVY), hand(0.62, 0.025, RUBIK.red)];
    hands.forEach((h, i) => h.position.set(0, 1.05, 0.24 + i * 0.03));
    return {
        object: group(
            mesh(cylinder(0.86, 0.86, 0.4, 56), paint, 0, 1.05).rotateX(Math.PI / 2),
            mesh(cylinder(0.74, 0.74, 0.02, 56), clay(PAPER), 0, 1.05, 0.21).rotateX(Math.PI / 2),
            Array.from({ length: 12 }, (_, i) => {
                const a = (i / 12) * Math.PI * 2;
                return turned(mesh(box(0.04, i % 3 ? 0.08 : 0.15, 0.02, 0.005), clay(NAVY), Math.sin(a) * 0.62, 1.05 + Math.cos(a) * 0.62, 0.225), 0, 0, -a);
            }),
            [-1, 1].map((side) => [
                turned(mesh(new THREE.SphereGeometry(0.3, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), metal("#ffc21a"), side * 0.5, 1.82), 0, 0, -side * 0.5),
                rod([side * 0.45, 0.35, 0], [side * 0.66, 0, 0], 0.07, paint),
            ]),
            hands
        ),
        update: () => {
            const now = new Date();
            const seconds = now.getSeconds() + now.getMilliseconds() / 1000;
            const minutes = now.getMinutes() + seconds / 60;
            hands[0].rotation.z = -((now.getHours() % 12) + minutes / 60) * (Math.PI / 6);
            hands[1].rotation.z = -minutes * (Math.PI / 30);
            hands[2].rotation.z = -Math.floor(seconds) * (Math.PI / 30);
        },
    };
};

/** Vở ghi phép tính và cây bút chì đang viết */
const notebook = ({ color = RUBIK.green }: PropSpec): Prop => {
    const page = drawnTexture(384, 288, (c) => {
        c.fillStyle = PAPER;
        c.fillRect(0, 0, 384, 288);
        c.strokeStyle = "#c8d5f5";
        c.lineWidth = 2;
        for (let i = 1; i < 12; i++) {
            c.beginPath();
            c.moveTo(i * 32, 0);
            c.lineTo(i * 32, 288);
            c.moveTo(0, i * 32);
            c.lineTo(384, i * 32);
            c.stroke();
        }
        c.fillStyle = NAVY;
        c.font = font(700, 66);
        c.fillText("7 × 8 = 56", 28, 98);
        c.fillStyle = RUBIK.red;
        c.fillText("9 + 6 = ?", 28, 196);
    });
    const pencil = group(
        mesh(cylinder(0.07, 0.07, 1, 6), clay(RUBIK.yellow), 0, 0.72),
        mesh(new THREE.ConeGeometry(0.07, 0.2, 6), clay("#f2cfa0"), 0, 0.12).rotateX(Math.PI),
        mesh(cylinder(0.075, 0.075, 0.12), clay("#ff8fb0"), 0, 1.27)
    );
    const board = group(
        mesh(box(1.9, 0.12, 1.45, 0.04), clay(color), 0, 0.06),
        turned(at(new THREE.Mesh(new THREE.PlaneGeometry(1.76, 1.32), clay("#ffffff", { map: page })), 0, 0.13), -Math.PI / 2),
        pencil
    );
    // Dựng nghiêng về phía người xem cho dễ đọc
    board.rotation.x = 0.62;
    board.position.y = 0.42;
    return {
        object: group(board),
        update: (time) => {
            pencil.position.set(0.5 + Math.sin(time * 3) * 0.12, 0.1, 0.12 + Math.sin(time * 6) * 0.05);
            pencil.rotation.set(0.35, 0, -0.45);
        },
    };
};

const newspaper = ({ image, color = RUBIK.blue }: PropSpec): Prop => {
    const sheet = drawnTexture(384, 512, (c) => {
        c.fillStyle = PAPER;
        c.fillRect(0, 0, 384, 512);
        c.fillStyle = NAVY;
        c.font = font(800, 62);
        c.textAlign = "center";
        c.fillText("TIN TỨC", 192, 82);
        c.fillRect(24, 104, 336, 6);
        c.fillStyle = "#aab4d4";
        for (let i = 0; i < 7; i++) {
            c.fillRect(24, 356 + i * 20, 156, 9);
            c.fillRect(204, 356 + i * 20, i === 6 ? 90 : 156, 9);
        }
    });
    const paper = group(
        mesh(box(1.42, 1.88, 0.08, 0.02), clay(color)),
        at(new THREE.Mesh(new THREE.PlaneGeometry(1.35, 1.8), clay("#ffffff", { map: sheet })), 0, 0, 0.045),
        image ? at(photo(image, 1.18, 0.74), 0, 0.12, 0.05) : []
    );
    paper.position.set(0, 1.55, 0.05);
    paper.rotation.x = -0.16;
    const leg = clay(DARK_WOOD);
    return {
        object: group(
            rod([-0.55, 0, 0.32], [-0.3, 1.9, -0.1], 0.05, leg),
            rod([0.55, 0, 0.32], [0.3, 1.9, -0.1], 0.05, leg),
            rod([0, 0, -0.6], [0, 1.9, -0.14], 0.05, leg),
            mesh(box(1.4, 0.09, 0.26, 0.03), leg, 0, 0.6, 0.24),
            paper
        ),
    };
};

/** Ngôi nhà mang số cơ sở */
const house = ({ color = RUBIK.red, digit = 1 }: PropSpec): Prop => {
    const roof = new THREE.Shape([[-1.08, 0], [1.08, 0], [0, 0.88]].map(([x, y]) => new THREE.Vector2(x, y)));
    const roofGeometry = new THREE.ExtrudeGeometry(roof, { depth: 1.5, bevelSize: 0.03, bevelThickness: 0.03 });
    roofGeometry.translate(0, 0, -0.75);
    const light = glow("#ffe9a3", 0.7);
    const wall = clay(PAPER);
    return {
        object: group(
            mesh(box(2.1, 0.14, 1.75), clay("#7ac27a"), 0, 0.07),
            mesh(box(1.7, 1.4, 1.25, 0.05), wall, 0, 0.82),
            mesh(roofGeometry, clay(color), 0, 1.5),
            mesh(box(0.24, 0.6, 0.24, 0.03), clay(color), 0.6, 2.2, -0.2),
            mesh(box(0.4, 0.72, 0.06, 0.02), clay(DARK_WOOD), -0.42, 0.5, 0.63),
            mesh(new THREE.SphereGeometry(0.035, 10, 8), clay(RUBIK.yellow), -0.29, 0.5, 0.68),
            mesh(box(0.52, 0.42, 0.05, 0.02), light, 0.36, 0.72, 0.63),
            mesh(box(0.05, 0.42, 0.07, 0.01), wall, 0.36, 0.72, 0.64),
            mesh(cylinder(0.31, 0.31, 0.06, 36), clay("#ffffff"), 0, 1.82, 0.8).rotateX(Math.PI / 2),
            at(label(String(digit), 0.44, 0.44, color), 0, 1.82, 0.84)
        ),
    };
};

const mailbox = ({ color = RUBIK.blue }: PropSpec): Prop => {
    const profile = new THREE.Shape();
    profile.moveTo(-0.45, 0);
    profile.lineTo(0.45, 0);
    profile.lineTo(0.45, 0.5);
    profile.absarc(0, 0.5, 0.45, 0, Math.PI, false);
    const body = new THREE.ExtrudeGeometry(profile, { depth: 1.35, bevelSize: 0.03, bevelThickness: 0.03 });
    body.translate(0, 0, -0.67);
    const flag = group(mesh(box(0.05, 0.6, 0.08, 0.02), clay(RUBIK.red), 0, 0.3), mesh(box(0.05, 0.22, 0.34, 0.02), clay(RUBIK.red), 0, 0.5, 0.12));
    flag.position.set(0.5, 1.75, 0);
    const letter = group(
        mesh(box(0.72, 0.46, 0.04, 0.01), clay("#ffffff")),
        rod([-0.34, 0.2, 0.03], [0, -0.03, 0.03], 0.015, clay(RUBIK.red)),
        rod([0.34, 0.2, 0.03], [0, -0.03, 0.03], 0.015, clay(RUBIK.red))
    );
    return {
        object: group(
            mesh(cylinder(0.42, 0.5, 0.14), clay("#7ac27a"), 0, 0.07),
            mesh(box(0.2, 1.45, 0.2, 0.03), clay(DARK_WOOD), 0, 0.75),
            mesh(body, clay(color), 0, 1.4),
            mesh(box(0.6, 0.08, 0.03, 0.01), clay(NAVY), 0, 1.95, 0.72),
            flag,
            letter
        ),
        update: (time) => {
            flag.rotation.x = Math.sin(time * 1.5) * 0.12;
            // Lá thư trượt dần vào khe rồi lặp lại
            const k = (time % 4) / 4;
            letter.position.set(0, 1.95 + Math.sin(time * 2) * 0.03, 1.5 - Math.min(1, k * 1.5) * 1.1);
            letter.rotation.x = Math.PI / 2.4;
        },
    };
};

const screenOf = (width: number, height: number, draw: (c: CanvasRenderingContext2D, w: number, h: number) => void) => {
    const w = 512;
    const h = Math.round((w * height) / width);
    const map = drawnTexture(w, h, (c) => draw(c, w, h));
    return new THREE.Mesh(
        new THREE.PlaneGeometry(width, height),
        new THREE.MeshStandardMaterial({ map, emissiveMap: map, emissive: "#ffffff", emissiveIntensity: 0.55, roughness: 0.5 })
    );
};

const laptop = ({ text = "cmath.edu.vn" }: PropSpec): Prop => {
    const shell = clay("#aeb9dc");
    const lid = group(
        mesh(box(1.75, 1.15, 0.07, 0.04), shell, 0, 0.58),
        at(
            screenOf(1.6, 1, (c, w, h) => {
                c.fillStyle = "#0b35d8";
                c.fillRect(0, 0, w, h);
                c.fillStyle = "#ffffff";
                c.fillRect(0, 0, w, 44);
                [RUBIK.red, RUBIK.yellow, RUBIK.green].forEach((color, i) => {
                    c.fillStyle = color;
                    c.beginPath();
                    c.arc(26 + i * 28, 22, 9, 0, Math.PI * 2);
                    c.fill();
                });
                c.fillStyle = RUBIK.yellow;
                c.textAlign = "center";
                c.font = font(800, 92);
                c.fillText("CMATH", w / 2, h / 2 + 34);
                c.fillStyle = "#ffffff";
                c.font = font(500, 38);
                c.fillText(text, w / 2, h / 2 + 96);
            }),
            0,
            0.59,
            0.04
        )
    );
    lid.position.set(0, 0.08, -0.52);
    lid.rotation.x = -0.24;
    return {
        object: group(mesh(box(1.75, 0.09, 1.12, 0.04), shell, 0, 0.05), mesh(box(1.5, 0.02, 0.55, 0.01), clay(NAVY), 0, 0.1, -0.16), mesh(box(0.5, 0.015, 0.28, 0.005), clay("#8d99c2"), 0, 0.1, 0.34), lid),
    };
};

/** Ti vi cổ đang phát video */
const television = ({ color = RUBIK.red }: PropSpec): Prop => {
    const play = new THREE.Shape([[-0.16, -0.22], [0.24, 0], [-0.16, 0.22]].map(([x, y]) => new THREE.Vector2(x, y)));
    const button = group(
        mesh(box(0.86, 0.6, 0.06, 0.03), clay(RUBIK.red)),
        mesh(new THREE.ExtrudeGeometry(play, { depth: 0.03, bevelEnabled: false }), clay("#ffffff"), 0, 0, 0.03)
    );
    button.position.set(-0.16, 1.02, 0.52);
    return {
        object: group(
            mesh(box(1.95, 1.4, 0.95, 0.16), clay(color), 0, 1),
            mesh(box(1.38, 1.08, 0.06, 0.03), glow("#e9f1ff", 0.35), -0.16, 1.02, 0.47),
            [1.32, 1.02].map((y) => mesh(cylinder(0.1, 0.1, 0.1), clay(PAPER), 0.76, y, 0.48).rotateX(Math.PI / 2)),
            [0.72, 0.62, 0.52].map((y) => mesh(box(0.24, 0.04, 0.04, 0.01), clay(NAVY), 0.76, y, 0.48)),
            rod([0, 1.65, 0], [-0.5, 2.4, 0], 0.03, metal(METAL)),
            rod([0, 1.65, 0], [0.5, 2.4, 0], 0.03, metal(METAL)),
            [-0.7, 0.7].map((x) => rod([x * 0.8, 0.4, 0], [x, 0, 0.15], 0.06, clay(DARK_WOOD))),
            button
        ),
        update: (time) => button.scale.setScalar(1 + Math.sin(time * 3) * 0.05),
    };
};

/** Điện thoại phát nhạc, các nốt nhạc bay lên */
const smartphone = (): Prop => {
    const note = (color: string) =>
        group(
            turned(mesh(new THREE.SphereGeometry(0.15, 18, 12), clay(color)), 0, 0, 0.4),
            rod([0.13, 0.02, 0], [0.13, 0.62, 0], 0.03, clay(color)),
            turned(mesh(box(0.3, 0.09, 0.05, 0.02), clay(color), 0.26, 0.56), 0, 0, -0.4)
        );
    const notes = ["#25d9d2", "#ff3560", "#ffffff"].map(note);
    const body = group(
        mesh(box(0.95, 1.8, 0.12, 0.09), clay("#14162a"), 0, 0.95),
        at(
            screenOf(0.84, 1.62, (c, w, h) => {
                const g = c.createLinearGradient(0, 0, w, h);
                g.addColorStop(0, "#1b1f3f");
                g.addColorStop(1, "#3b1d5c");
                c.fillStyle = g;
                c.fillRect(0, 0, w, h);
                [["#25d9d2", -12], ["#ff3560", 12], ["#ffffff", 0]].forEach(([color, shift]) => {
                    c.fillStyle = color as string;
                    c.font = `900 480px ${fontFamily}`;
                    c.textAlign = "center";
                    c.fillText("♪", w / 2 + (shift as number), h / 2 + 150 + (shift as number) / 2);
                });
            }),
            0,
            0.95,
            0.065
        )
    );
    body.rotation.x = -0.14;
    return {
        object: group(mesh(box(0.8, 0.14, 0.7), clay(RUBIK.yellow), 0, 0.07), body, notes),
        update: (time) =>
            notes.forEach((n, i) => {
                const k = (time * 0.32 + i / 3) % 1;
                n.position.set(0.62 + Math.sin(time * 2 + i * 2) * 0.14, 0.9 + k * 1.5, 0.1);
                n.scale.setScalar(Math.max(0.001, Math.sin(k * Math.PI)) * 0.85);
            }),
    };
};

/** Khối chữ f của Facebook với ngôi sao tim bay quanh */
const likeBadge = ({ color = "#1f6bff", text = "f" }: PropSpec): Prop => {
    const cube = group(
        mesh(box(1.3, 1.3, 0.6, 0.2), clay(color)),
        at(label(text, 1.1, 1.1, "#ffffff"), 0, 0, 0.31),
        turned(at(label(text, 1.1, 1.1, "#ffffff"), 0, 0, -0.31), 0, Math.PI)
    );
    cube.position.y = 0.85;
    return {
        object: group(mesh(cylinder(0.5, 0.58, 0.16), clay(NAVY), 0, 0.08), cube),
        update: (time) => {
            cube.rotation.y = Math.sin(time * 0.9) * 0.45;
            cube.position.y = 0.9 + Math.sin(time * 1.6) * 0.05;
        },
    };
};

/* ---------- Đồ nền ---------- */

const table = ({ color = PAPER, width = 1.6, height = 0.9 }: PropSpec): Prop => ({
    object: group(
        mesh(cylinder(width / 2, width / 2, 0.12, 48), clay(color), 0, height - 0.06),
        mesh(cylinder(0.09, 0.13, height - 0.1), clay(color), 0, height / 2),
        mesh(cylinder(width * 0.24, width * 0.3, 0.08), clay(color), 0, 0.04)
    ),
});

const pedestal = ({ color = PAPER, width = 1.2, height = 1 }: PropSpec): Prop => ({
    object: group(
        mesh(box(width, height, width, 0.06), clay(color), 0, height / 2),
        mesh(box(width + 0.14, 0.12, width + 0.14, 0.04), clay(color), 0, height - 0.06)
    ),
});

const rug = ({ color = RUBIK.yellow, width = 5 }: PropSpec): Prop => {
    const ring = (radius: number, y: number, tint: string) => mesh(cylinder(radius, radius, 0.03, 64), clay(tint, { roughness: 1 }), 0, y);
    const object = group(ring(1, 0.015, color), ring(0.78, 0.025, PAPER), ring(0.7, 0.035, color));
    object.scale.set(width / 2, 1, width / 3.1);
    return { object };
};

const shelf = ({ color = WOOD, width = 4 }: PropSpec): Prop => ({
    object: group(
        mesh(box(width, 0.14, 0.95, 0.04), clay(color), 0, -0.07, 0.48),
        [-1, 1].map((side) => mesh(box(0.12, 0.4, 0.6, 0.03), clay(color), side * (width / 2 - 0.4), -0.32, 0.3))
    ),
});

/* ---------- Đồ treo tường ---------- */

const blackboard = (): Prop => {
    const chalk = drawnTexture(768, 448, (c) => {
        c.fillStyle = "#1d6b4f";
        c.fillRect(0, 0, 768, 448);
        c.strokeStyle = "#ffffff";
        c.lineWidth = 6;
        c.lineJoin = "round";
        c.beginPath();
        c.moveTo(70, 350);
        c.lineTo(300, 350);
        c.lineTo(70, 130);
        c.closePath();
        c.moveTo(70, 318);
        c.lineTo(102, 318);
        c.lineTo(102, 350);
        c.stroke();
        c.fillStyle = "#ffe26a";
        c.font = font(600, 46);
        c.fillText("a", 26, 256);
        c.fillText("b", 172, 402);
        c.fillText("c", 204, 226);
        c.fillStyle = "#ffffff";
        c.font = font(600, 58);
        c.fillText("a² + b² = c²", 364, 152);
        c.fillStyle = "#9be7ff";
        c.fillText("Cách 1  ✓", 364, 262);
        c.fillStyle = "#ffb3c7";
        c.fillText("Cách 2  ✓", 364, 346);
    });
    return {
        object: group(
            mesh(box(3.1, 1.9, 0.12), clay(WOOD), 0, 0, 0.06),
            at(new THREE.Mesh(new THREE.PlaneGeometry(2.86, 1.67), clay("#ffffff", { map: chalk, roughness: 0.95 })), 0, 0, 0.13),
            mesh(box(2.6, 0.08, 0.24, 0.03), clay(WOOD), 0, -0.97, 0.18),
            mesh(box(0.26, 0.07, 0.07, 0.02), clay("#ffffff"), -0.5, -0.89, 0.2),
            mesh(box(0.42, 0.12, 0.14, 0.03), clay(RUBIK.blue), 0.6, -0.87, 0.2)
        ),
    };
};

const picture = ({ image = "", color = RUBIK.yellow, width = 2.2 }: PropSpec): Prop => {
    const height = width * 0.66;
    return {
        object: group(
            mesh(box(width + 0.24, height + 0.24, 0.12), clay(color), 0, 0, 0.06),
            at(photo(image, width, height), 0, 0, 0.13)
        ),
    };
};

const certificate = ({ color = "#ffc21a" }: PropSpec): Prop => {
    const sheet = drawnTexture(512, 360, (c) => {
        c.fillStyle = PAPER;
        c.fillRect(0, 0, 512, 360);
        c.strokeStyle = "#d9a21b";
        c.lineWidth = 8;
        c.strokeRect(20, 20, 472, 320);
        c.textAlign = "center";
        c.fillStyle = RUBIK.red;
        c.font = font(800, 52);
        c.fillText("GIẤY KHEN", 256, 110);
        c.fillStyle = "#aab4d4";
        [[110, 150, 292], [140, 180, 232], [160, 210, 192]].forEach(([x, y, w]) => c.fillRect(x, y, w, 10));
    });
    const star = new THREE.ExtrudeGeometry(starShape(0.2, 0.085), { depth: 0.04, bevelSize: 0.01, bevelThickness: 0.01 });
    const seal = group(
        turned(mesh(box(0.13, 0.42, 0.03, 0.01), clay(RUBIK.red), -0.08, -0.28), 0, 0, -0.16),
        turned(mesh(box(0.13, 0.42, 0.03, 0.01), clay(RUBIK.red), 0.08, -0.28), 0, 0, 0.16),
        mesh(cylinder(0.27, 0.27, 0.06, 20), clay(RUBIK.red), 0, 0, 0.03).rotateX(Math.PI / 2),
        mesh(star, metal("#ffc21a"), 0, 0, 0.06)
    );
    seal.position.set(0.68, -0.44, 0.15);
    return {
        object: group(
            mesh(box(2.1, 1.5, 0.12), metal(color), 0, 0, 0.06),
            at(new THREE.Mesh(new THREE.PlaneGeometry(1.88, 1.3), clay("#ffffff", { map: sheet })), 0, 0, 0.13),
            seal
        ),
        update: (time) => (seal.rotation.z = Math.sin(time * 1.3) * 0.07),
    };
};

const windowProp = ({ width = 1.6, height = 2.2, color = "#ffffff" }: PropSpec): Prop => {
    const frame = clay(color);
    const sky = drawnTexture(64, 128, (c) => {
        const g = c.createLinearGradient(0, 0, 0, 128);
        g.addColorStop(0, "#5fb4ff");
        g.addColorStop(1, "#d6f0ff");
        c.fillStyle = g;
        c.fillRect(0, 0, 64, 128);
    });
    return {
        object: group(
            at(new THREE.Mesh(new THREE.PlaneGeometry(width, height), new THREE.MeshBasicMaterial({ map: sky })), 0, 0, 0.03),
            [-1, 0, 1].map((side) => mesh(box(0.12, height + 0.12, 0.16, 0.03), frame, (side * width) / 2, 0, 0.06)),
            [-1, 0.15, 1].map((side) => mesh(box(width + 0.12, 0.12, 0.16, 0.03), frame, 0, (side * height) / 2, 0.06)),
            mesh(box(width + 0.4, 0.1, 0.36, 0.03), frame, 0, -height / 2 - 0.08, 0.16)
        ),
    };
};

/** Dây cờ tam giác */
const bunting = ({ width = 5 }: PropSpec): Prop => {
    const colors = Object.values(RUBIK);
    const count = Math.round(width / 0.55);
    const flag = new THREE.ShapeGeometry(new THREE.Shape([[-0.2, 0], [0.2, 0], [0, -0.46]].map(([x, y]) => new THREE.Vector2(x, y))));
    const flags = Array.from({ length: count }, (_, i) => {
        const k = (i + 0.5) / count;
        return mesh(flag, clay(colors[i % 6], { side: THREE.DoubleSide }), (k - 0.5) * width, -Math.sin(k * Math.PI) * 0.45, 0.12);
    });
    const curve = new THREE.CatmullRomCurve3(
        Array.from({ length: 13 }, (_, i) => new THREE.Vector3((i / 12 - 0.5) * width, -Math.sin((i / 12) * Math.PI) * 0.45, 0.1))
    );
    return {
        object: group(new THREE.Mesh(new THREE.TubeGeometry(curve, 40, 0.02, 6), clay(PAPER)), flags),
        update: (time) => flags.forEach((f, i) => (f.rotation.x = Math.sin(time * 1.6 + i * 0.7) * 0.18)),
    };
};

/** Cánh cửa hé mở, có ánh sáng hắt ra và chìa khóa cắm sẵn */
const door = ({ color = RUBIK.red }: PropSpec): Prop => {
    const frame = clay(PAPER);
    const gold = metal("#e8a32c");
    const panel = clay(color);
    const inset = clay(new THREE.Color(color).multiplyScalar(0.82).getStyle());
    const leaf = group(
        mesh(box(1.6, 3, 0.14), panel, 0.8, 1.5),
        [0.88, 2.2].map((y) => mesh(box(1.14, y > 1 ? 1.06 : 1.2, 0.06, 0.02), inset, 0.8, y, 0.06)),
        mesh(new THREE.SphereGeometry(0.11, 20, 16), gold, 1.42, 1.62, 0.18),
        mesh(box(0.2, 0.44, 0.04, 0.02), gold, 1.42, 1.5, 0.08),
        // Chìa khóa cắm dưới tay nắm
        rod([1.42, 1.38, 0.08], [1.42, 1.38, 0.3], 0.03, gold),
        mesh(new THREE.TorusGeometry(0.12, 0.035, 10, 26), gold, 1.42, 1.38, 0.41).rotateY(Math.PI / 2)
    );
    leaf.position.set(-0.8, 0.12, 0.06);
    const swing = (time: number) => {
        leaf.rotation.y = -0.42 - Math.sin(time * 0.9) * 0.1;
    };
    swing(0);
    return {
        object: group(
            [-0.92, 0.92].map((x) => mesh(box(0.22, 3.4, 0.36), frame, x, 1.7)),
            mesh(box(2.3, 0.26, 0.42), frame, 0, 3.4),
            mesh(box(2.3, 0.12, 0.62), clay(METAL), 0, 0.06, 0.08),
            mesh(new THREE.PlaneGeometry(1.64, 3.1), glow("#ffe9a3", 0.75), 0, 1.68, -0.06),
            leaf
        ),
        update: swing,
    };
};

/** Thẻ học sinh treo trên giá */
const idCard = ({ color = RUBIK.green, text = "HỌC SINH" }: PropSpec): Prop => {
    const stand = clay(WOOD);
    const strap = clay(color);
    const skin = clay("#ffcfa8");
    const line = clay("#c3cce6");
    const face = group(
        mesh(box(0.72, 0.86, 0.04, 0.02), clay("#cfe6ff"), 0, 0),
        mesh(new THREE.SphereGeometry(0.19, 24, 18), skin, 0, 0.08, 0.06),
        mesh(new THREE.SphereGeometry(0.2, 24, 18, 0, Math.PI * 2, 0, Math.PI / 2.1), clay("#3a2a25"), 0, 0.11, 0.05),
        mesh(box(0.5, 0.26, 0.14, 0.06), clay(RUBIK.red), 0, -0.28, 0.05)
    );
    const card = group(
        mesh(box(2.1, 1.44, 0.09), clay("#ffffff")),
        mesh(box(2.1, 0.4, 0.05, 0.02), strap, 0, 0.52, 0.04),
        at(label(text, 1.5, 0.27, "#ffffff"), 0, 0.51, 0.075),
        at(face, -0.58, -0.2, 0.05),
        [[0.42, 0.06, 0.92], [0.34, -0.2, 0.76], [0.26, -0.46, 0.6]].map(([x, y, w]) => mesh(box(w, 0.11, 0.03, 0.01), line, x, y, 0.05)),
        mesh(box(0.3, 0.12, 0.08, 0.03), metal(METAL), 0, 0.78)
    );
    card.position.y = -1.62;
    const hanger = group(
        rod([-0.32, 0, 0], [0, -0.86, 0], 0.045, strap),
        rod([0.32, 0, 0], [0, -0.86, 0], 0.045, strap),
        card
    );
    hanger.position.y = 2.72;
    return {
        object: group(
            [-1.3, 1.3].map((x) => [
                mesh(box(0.14, 2.8, 0.14, 0.04), stand, x, 1.4),
                mesh(box(0.2, 0.14, 0.9, 0.04), stand, x, 0.07),
            ]),
            mesh(box(2.86, 0.14, 0.16, 0.04), stand, 0, 2.76),
            hanger
        ),
        update: (time) => {
            hanger.rotation.z = Math.sin(time * 1.3) * 0.035;
        },
    };
};

const builders: Record<PropSpec["kind"], (spec: PropSpec) => Prop> = {
    toy,
    torch,
    desk,
    flipchart,
    easel,
    rubik,
    megaphone,
    telescope,
    quill,
    plant,
    cactus,
    sofa,
    medal,
    cup,
    globe,
    gradcap,
    letterBlocks,
    geometryKit,
    bookStack,
    backpack,
    signpost,
    retroPhone,
    clock,
    notebook,
    newspaper,
    house,
    mailbox,
    laptop,
    television,
    smartphone,
    likeBadge,
    door,
    idCard,
    table,
    pedestal,
    rug,
    blackboard,
    picture,
    certificate,
    shelf,
    window: windowProp,
    bunting,
};

/** Dựng đồ vật và đặt vào phòng. Lớp ngoài cùng giữ vị trí, lớp trong dành cho hiệu ứng khi rê chuột và bấm */
export const buildProp = (spec: PropSpec): Prop & { body: THREE.Group; bounds: THREE.Box3 } => {
    const built = builders[spec.kind](spec);
    built.update?.(0, 0);
    built.object.traverse((node) => {
        if (!(node as THREE.Mesh).isMesh) return;
        node.castShadow = !node.userData.flat;
        node.receiveShadow = true;
    });
    const bounds = new THREE.Box3().setFromObject(built.object, true);
    const body = group(built.object);
    const object = group(body);
    object.position.set(...spec.at);
    object.rotation.y = THREE.MathUtils.degToRad(spec.turn ?? 0);
    object.scale.setScalar(spec.scale ?? 1);
    return { object, body, bounds, update: built.update };
};
