import * as THREE from "three";
import { mesh } from "@/components/common/three/models";
import { createEnvironment, disposeObject } from "@/components/common/three/stage";
import type { Floor, PropKind } from "../types";
import { buildProp, drawnTexture, font, Prop, setPropFont } from "./props";

/**
 * Tòa nhà 3D: mỗi trang công khai là một tầng, camera trượt theo khi đổi trang.
 *
 * Các phòng đi lên kiểu bậc thang: 0 ở cột 0, 1–2 ở cột 1, 3–4 ở cột 2...
 * Bên phải mỗi phòng luôn là thân đặc của cột kế tiếp (nơi gắn cầu thang), bên trái
 * luôn trống nên camera nhìn chếch từ trái sang không bao giờ bị che.
 */

const WIDTH = 9;
const HEIGHT = 7;
const DEPTH = 6;
const BOTTOM = -1.4;
const FOV = 24;
/** Phần bề ngang và chiều cao phải thấy được quanh một phòng */
const FRAME = { width: 13.4, height: 10.6 };
const VIEW = new THREE.Vector3(-0.36, 0.25, 1);

const BODY_COLOR = "#7486ff";
const STAIR_COLOR = "#a9b5ff";
const SYMBOLS = ["π", "√", "∑", "∞", "%", "÷", "≠", "×", "∫"];

const WALL_PROPS: PropKind[] = ["blackboard", "picture", "certificate"];

const columnOf = (floor: number) => Math.ceil(floor / 2);
const originOf = (floor: number) => new THREE.Vector3(columnOf(floor) * WIDTH, floor * HEIGHT, 0);
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const pad = (n: number) => String(n).padStart(2, "0");

export interface TowerOptions {
    canvas: HTMLCanvasElement;
    floors: Floor[];
    /** Phần tử chứa các chấm đánh dấu của tầng hiện tại, theo đúng thứ tự các mục có đồ vật */
    markers: HTMLElement;
    fontFamily: string;
    initialFloor: number;
    onPick: (itemId: string | null) => void;
    onHover: (itemId: string | null) => void;
    /** Kéo hoặc lăn chuột để lên (1) hay xuống (-1) một tầng */
    onStep: (direction: 1 | -1) => void;
}

export interface Tower {
    setFloor: (floor: number) => void;
    setSelected: (itemId: string | null) => void;
    setHovered: (itemId: string | null) => void;
    /** Cho đồ vật đang chọn nảy lên một lần */
    nudge: () => void;
    dispose: () => void;
}

interface RoomItem {
    id: string;
    prop: Prop;
    body: THREE.Group;
    hit: THREE.Mesh;
    /** Điểm đặt chấm đánh dấu, ngay trên đỉnh đồ vật */
    anchor: THREE.Vector3;
    center: THREE.Vector3;
    onWall: boolean;
    lift: number;
    /** Từ 0 đến 1 trong lúc đồ vật nảy lên khi được bấm; 1 là đứng yên */
    pop: number;
}

interface Room {
    group: THREE.Group;
    items: RoomItem[];
    updates: NonNullable<Prop["update"]>[];
}

const matte = (color: string) => new THREE.MeshStandardMaterial({ color, roughness: 0.85 });

const block = (width: number, height: number, depth: number, color: string, x: number, y: number, z: number) => {
    const m = mesh(new THREE.BoxGeometry(width, height, depth), matte(color), x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    return m;
};

const wallText = (width: number, height: number, draw: (c: CanvasRenderingContext2D) => void) => {
    const texture = drawnTexture(Math.round(width * 200), Math.round(height * 200), draw);
    const plane = new THREE.Mesh(
        new THREE.PlaneGeometry(width, height),
        new THREE.MeshStandardMaterial({ map: texture, transparent: true, roughness: 0.9 })
    );
    plane.receiveShadow = true;
    return plane;
};

const buildSign = (floor: Floor, index: number) => {
    const sign = wallText(3.3, 2, (c) => {
        c.fillStyle = floor.look.ink;
        c.font = font(800, 236);
        c.fillText(pad(index + 1), 0, 200);
        let size = 74;
        c.font = font(600, size);
        size *= Math.min(1, 640 / c.measureText(floor.name).width);
        c.font = font(600, size);
        c.fillText(floor.name, 6, 300);
    });
    sign.position.set(-WIDTH / 2 + 2.05, 4.05, -DEPTH / 2 + 0.02);
    return sign;
};

const buildRoom = (floor: Floor, index: number): Room => {
    const group = new THREE.Group();
    group.position.copy(originOf(index));
    const { wall, accent, ground } = floor.look;
    group.add(
        block(WIDTH, 0.3, DEPTH, ground, 0, -0.15, 0),
        block(WIDTH, HEIGHT - 0.3, 0.3, wall, 0, (HEIGHT - 0.3) / 2, -DEPTH / 2 - 0.15),
        block(0.3, HEIGHT - 0.3, DEPTH + 0.14, accent, WIDTH / 2 - 0.15, (HEIGHT - 0.3) / 2, 0.07),
        buildSign(floor, index)
    );

    const updates: Room["updates"] = [];
    floor.decor.forEach((spec) => {
        const { object, update } = buildProp(spec);
        group.add(object);
        if (update) updates.push(update);
    });

    const items: RoomItem[] = [];
    floor.groups.flatMap((g) => g.items).forEach(({ id, prop: spec }) => {
        if (!spec) return;
        const { object, body, bounds, update } = buildProp(spec);
        const size = bounds.getSize(new THREE.Vector3());
        const center = bounds.getCenter(new THREE.Vector3());
        // Hộp vô hình rộng hơn đồ vật một chút để dễ bấm trúng
        const hit = mesh(
            new THREE.BoxGeometry(size.x + 0.15, size.y + 0.1, size.z + 0.1),
            new THREE.MeshBasicMaterial({ visible: false }),
            center.x,
            center.y,
            center.z
        );
        hit.userData.itemId = id;
        object.add(hit);
        group.add(object);
        if (update) updates.push(update);
        group.updateMatrixWorld(true);
        items.push({
            id,
            prop: { object, update },
            body,
            hit,
            anchor: object.localToWorld(new THREE.Vector3(center.x, bounds.max.y + 0.22, center.z)),
            center: object.localToWorld(center.clone()),
            onWall: WALL_PROPS.includes(spec.kind),
            lift: 0,
            pop: 1,
        });
    });
    return { group, items, updates };
};

/** Thân các cột, cầu thang nối các tầng và ký hiệu toán trên tường ngoài */
const buildShell = (count: number) => {
    const shell = new THREE.Group();
    const lastColumn = columnOf(count - 1);
    const backDepth = DEPTH + 0.3;

    shell.add(block(WIDTH, -BOTTOM - 0.3, backDepth, BODY_COLOR, 0, (BOTTOM - 0.3) / 2, -0.15));
    for (let column = 1; column <= lastColumn + 1; column++) {
        const top = Math.min((column * 2 - 1) * HEIGHT, count * HEIGHT) - 0.3;
        shell.add(block(WIDTH, top - BOTTOM, backDepth, BODY_COLOR, column * WIDTH, (top + BOTTOM) / 2, -0.15));
    }

    const lane = 1.3;
    const laneZ = DEPTH / 2 + lane / 2;
    const landing = 1.4;
    const steps: { x: number; y: number; width: number; height: number }[] = [];
    const flight = (fromX: number, fromY: number, toX: number, toY: number, stepCount: number) => {
        const run = (toX - fromX) / stepCount;
        const rise = (toY - fromY) / stepCount;
        for (let s = 0; s < stepCount; s++) {
            steps.push({ x: fromX + run * (s + 0.5), y: fromY + rise * (s + 1), width: Math.abs(run) + 0.02, height: rise + 0.42 });
        }
    };
    const platform = (x: number, y: number) => steps.push({ x, y, width: landing, height: 0.42 });

    platform(WIDTH / 2 - landing / 2, 0);
    for (let i = 0; i < count - 1; i++) {
        const start = (columnOf(i) + 0.5) * WIDTH;
        const y = i * HEIGHT;
        if (i % 2 === 0) {
            // Sang cột bên cạnh: một mạch thang dài
            const end = start + WIDTH - landing;
            flight(start, y, end, y + HEIGHT, 15);
            platform(end + landing / 2, y + HEIGHT);
        } else {
            // Lên phòng ngay phía trên: thang gấp khúc hai vế
            const turn = start + 5.4;
            flight(start, y, turn, y + HEIGHT / 2, 9);
            platform(turn + landing / 2, y + HEIGHT / 2);
            flight(turn, y + HEIGHT / 2, start, y + HEIGHT, 9);
            platform(start - landing / 2, y + HEIGHT);
        }
        const symbol = wallText(1.7, 1.7, (c) => {
            c.fillStyle = "#9dabff";
            c.font = font(800, 300);
            c.textAlign = "center";
            c.textBaseline = "middle";
            c.fillText(SYMBOLS[i % SYMBOLS.length], 170, 180);
        });
        symbol.position.set(start + (i % 2 ? 7.7 : 2), y + 5.2, DEPTH / 2 + 0.02);
        shell.add(symbol);
    }

    const stairs = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), matte(STAIR_COLOR), steps.length);
    const matrix = new THREE.Matrix4();
    steps.forEach((step, i) => {
        matrix.makeScale(step.width, step.height, lane);
        matrix.setPosition(step.x, step.y - step.height / 2, laneZ);
        stairs.setMatrixAt(i, matrix);
    });
    stairs.castShadow = true;
    stairs.receiveShadow = true;
    stairs.frustumCulled = false;
    shell.add(stairs);
    return shell;
};

const disposeTextures = (root: THREE.Object3D) =>
    root.traverse((node) => {
        const material = (node as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
        material?.map?.dispose();
    });

/** Trả về null nếu máy không hỗ trợ WebGL — cột thông tin bên cạnh vẫn dùng được đầy đủ */
export const createTower = (options: TowerOptions): Tower | null => {
    const { canvas, floors, markers, onPick, onHover, onStep } = options;
    let renderer: THREE.WebGLRenderer;
    try {
        renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    } catch {
        return null;
    }
    setPropFont(options.fontFamily);
    renderer.toneMapping = THREE.NeutralToneMapping;
    renderer.shadowMap.enabled = true;
    // Bóng đổ tốn gần bằng một lượt vẽ nữa nên chỉ cập nhật cách vài khung hình (xem render)
    renderer.shadowMap.autoUpdate = false;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(FOV, 1, 1, 160);
    const environment = createEnvironment(renderer);
    scene.environment = environment.texture;
    scene.environmentIntensity = 0.45;
    scene.add(new THREE.HemisphereLight("#eef1ff", "#5a5fd0", 1.1));
    const sun = new THREE.DirectionalLight("#fff4e2", 2.3);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.bias = -0.0006;
    sun.shadow.normalBias = 0.03;
    sun.shadow.radius = 5;
    Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, near: 1, far: 60 });
    scene.add(sun, sun.target);
    scene.add(buildShell(floors.length));

    /* ---------- Phòng: dựng tầng đang xem trước, các tầng khác dựng dần mỗi khung hình một phòng ---------- */
    const rooms: (Room | undefined)[] = floors.map(() => undefined);
    const ensureRoom = (index: number) => {
        rooms[index] ??= buildRoom(floors[index], index);
        const room = rooms[index]!;
        if (!room.group.parent) scene.add(room.group);
        return room;
    };

    let current = options.initialFloor;
    let selected: string | null = null;
    let hovered: string | null = null;
    ensureRoom(current);

    /* ---------- Camera ---------- */
    interface Shot {
        target: THREE.Vector3;
        zoom: number;
    }
    const goalShot = (): Shot => {
        const target = originOf(current).add(new THREE.Vector3(1.1, 3.05, 0));
        const item = selected ? rooms[current]?.items.find(({ id }) => id === selected) : undefined;
        return item ? { target: target.lerp(item.center, 0.5), zoom: 0.72 } : { target, zoom: 1 };
    };
    let to = goalShot();
    let from: Shot = { target: to.target.clone(), zoom: to.zoom };
    const shot: Shot = { target: to.target.clone(), zoom: to.zoom };
    let progress = 1;
    let duration = 1;
    const fly = (seconds: number) => {
        from = { target: shot.target.clone(), zoom: shot.zoom };
        to = goalShot();
        duration = seconds;
        progress = reducedMotion ? 1 : 0;
    };

    let width = 1;
    let height = 1;
    let baseDistance = 1;
    let pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
    const resize = () => {
        width = Math.max(1, canvas.clientWidth);
        height = Math.max(1, canvas.clientHeight);
        renderer.setPixelRatio(pixelRatio);
        renderer.setSize(width, height, false);
        camera.aspect = width / height;
        camera.updateProjectionMatrix();
        const visible = Math.max(FRAME.height, FRAME.width / camera.aspect);
        baseDistance = visible / (2 * Math.tan(THREE.MathUtils.degToRad(FOV / 2)));
    };

    /* ---------- Con trỏ ---------- */
    const pointer = new THREE.Vector2();
    const sway = new THREE.Vector2();
    const raycaster = new THREE.Raycaster();
    const pick = (event: PointerEvent): string | null => {
        const rect = canvas.getBoundingClientRect();
        pointer.set(((event.clientX - rect.left) / rect.width) * 2 - 1, 1 - ((event.clientY - rect.top) / rect.height) * 2);
        raycaster.setFromCamera(pointer, camera);
        const hits = rooms[current]?.items.map(({ hit }) => hit) ?? [];
        return raycaster.intersectObjects(hits, false)[0]?.object.userData.itemId ?? null;
    };

    let drag: { id: number; x: number; y: number; moved: boolean } | null = null;
    const onPointerDown = (event: PointerEvent) => {
        if (drag || (event.pointerType === "mouse" && event.button !== 0)) return;
        drag = { id: event.pointerId, x: event.clientX, y: event.clientY, moved: false };
        canvas.setPointerCapture(event.pointerId);
    };
    const onPointerMove = (event: PointerEvent) => {
        if (!drag) {
            const id = pick(event);
            canvas.style.cursor = id ? "pointer" : "grab";
            if (id !== hovered) onHover(id);
            return;
        }
        if (event.pointerId !== drag.id) return;
        const dx = event.clientX - drag.x;
        const dy = event.clientY - drag.y;
        if (Math.hypot(dx, dy) > 8) {
            drag.moved = true;
            canvas.style.cursor = "grabbing";
        }
        if (Math.abs(dy) > 60 && Math.abs(dy) > Math.abs(dx)) {
            // Kéo tòa nhà xuống thì thấy tầng trên
            onStep(dy > 0 ? 1 : -1);
            drag = null;
            canvas.releasePointerCapture(event.pointerId);
        }
    };
    const onPointerUp = (event: PointerEvent) => {
        if (!drag || event.pointerId !== drag.id) return;
        const clicked = !drag.moved && event.type === "pointerup";
        drag = null;
        canvas.style.cursor = "grab";
        if (clicked) onPick(pick(event));
    };
    const onPointerLeave = () => {
        pointer.set(0, 0);
        onHover(null);
    };

    // Một lần lăn chỉ đi một tầng, kể cả khi bàn di chuột còn trôi theo quán tính
    let lastWheel = -Infinity;
    let lastStep = -Infinity;
    const onWheel = (event: WheelEvent) => {
        if (event.ctrlKey) return;
        event.preventDefault();
        const quiet = event.timeStamp - lastWheel > 180;
        lastWheel = event.timeStamp;
        if (Math.abs(event.deltaY) < 4 || event.timeStamp - lastStep < (quiet ? 500 : 1400)) return;
        lastStep = event.timeStamp;
        onStep(event.deltaY < 0 ? 1 : -1);
    };

    canvas.addEventListener("pointerdown", onPointerDown);
    canvas.addEventListener("pointermove", onPointerMove);
    canvas.addEventListener("pointerup", onPointerUp);
    canvas.addEventListener("pointercancel", onPointerUp);
    canvas.addEventListener("pointerleave", onPointerLeave);
    canvas.addEventListener("wheel", onWheel, { passive: false });

    /* ---------- Vòng lặp vẽ ---------- */
    const direction = new THREE.Vector3();
    const projected = new THREE.Vector3();
    let frame = 0;
    let previous = 0;
    let time = 0;

    let frameCount = 0;
    let slowFrames = 0;
    /** Máy vẽ không kịp (dưới khoảng 45 hình/giây trong nhiều khung liên tiếp) thì hạ dần độ nét */
    const adaptQuality = (delta: number) => {
        slowFrames = delta > 0.022 ? slowFrames + 1 : Math.max(0, slowFrames - 2);
        if (slowFrames < 50 || pixelRatio <= 1) return;
        slowFrames = 0;
        pixelRatio = Math.max(1, pixelRatio - 0.25);
        resize();
    };

    const animateItem = (item: RoomItem, delta: number) => {
        const active = item.id === hovered || item.id === selected;
        item.lift = reducedMotion ? Number(active) : THREE.MathUtils.damp(item.lift, active ? 1 : 0, 10, delta);
        item.pop = Math.min(1, item.pop + delta / 0.75);
        const jump = item.pop < 1 ? Math.sin(item.pop * Math.PI) : 0;
        item.body.scale.setScalar(1 + item.lift * 0.08 + (item.onWall ? jump * 0.1 : 0));
        if (item.onWall) {
            item.body.position.z = item.lift * 0.12;
        } else {
            item.body.position.y = item.lift * 0.1 + jump * 0.5;
            item.body.rotation.y = item.pop < 1 ? easeInOut(item.pop) * Math.PI * 2 : 0;
        }
    };

    const placeMarkers = (moving: boolean) => {
        markers.dataset.moving = String(moving);
        rooms[current]?.items.forEach((item, i) => {
            const marker = markers.children[i] as HTMLElement | undefined;
            if (!marker) return;
            projected.copy(item.anchor).project(camera);
            const x = ((projected.x + 1) / 2) * width;
            const y = ((1 - projected.y) / 2) * height;
            marker.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
        });
    };

    const placeCamera = () => {
        direction.set(VIEW.x - sway.x * 0.07, VIEW.y - sway.y * 0.03, VIEW.z).normalize();
        camera.position.copy(shot.target).addScaledVector(direction, baseDistance * shot.zoom);
        camera.lookAt(shot.target);
    };

    const render = (now: number) => {
        frame = requestAnimationFrame(render);
        const delta = Math.min(0.05, previous ? (now - previous) / 1000 : 0);
        previous = now;
        time += delta;

        const missing = floors
            .map((_, i) => i)
            .filter((i) => !rooms[i])
            .sort((a, b) => Math.abs(a - current) - Math.abs(b - current))[0];
        // Lúc camera đang bay thì chỉ dựng phòng sắp tới, tránh khựng hình
        if (missing !== undefined && (progress === 1 || Math.abs(missing - current) <= 1)) ensureRoom(missing);

        progress = Math.min(1, progress + delta / duration);
        const k = easeInOut(progress);
        shot.target.lerpVectors(from.target, to.target, k);
        shot.zoom = THREE.MathUtils.lerp(from.zoom, to.zoom, k);

        if (!reducedMotion) {
            sway.x = THREE.MathUtils.damp(sway.x, pointer.x, 3, delta);
            sway.y = THREE.MathUtils.damp(sway.y, pointer.y, 3, delta);
        }
        placeCamera();
        sun.target.position.copy(shot.target);
        sun.position.copy(shot.target).add(new THREE.Vector3(-9, 12, 19));

        const level = shot.target.y / HEIGHT;
        rooms.forEach((room, i) => {
            if (!room) return;
            room.group.visible = Math.abs(i + 0.4 - level) < 2;
            if (!room.group.visible) return;
            // Phòng chỉ ló một góc trên màn hình thì cho đồ vật đứng yên
            if (!reducedMotion && Math.abs(i + 0.4 - level) < 1.2) room.updates.forEach((update) => update(time, delta));
            room.items.forEach((item) => animateItem(item, delta));
        });
        adaptQuality(delta);
        renderer.shadowMap.needsUpdate = frameCount++ % (progress < 1 ? 2 : 3) === 0;
        camera.updateMatrixWorld();
        placeMarkers(progress < 0.85);
        renderer.render(scene, camera);
    };

    const resizeObserver = new ResizeObserver(() => {
        resize();
        // Đổi cỡ làm canvas trống đi, vẽ lại ngay để không nháy khi cột thông tin rộng ra hay hẹp lại
        placeCamera();
        renderer.render(scene, camera);
    });
    resizeObserver.observe(canvas);
    resize();
    frame = requestAnimationFrame(render);
    canvas.style.opacity = "1";
    canvas.style.cursor = "grab";

    return {
        setFloor: (floor) => {
            if (floor === current) return;
            const distance = Math.abs(floor - current);
            current = floor;
            ensureRoom(floor);
            fly(Math.min(2.2, 1.05 + distance * 0.13));
        },
        setSelected: (id) => {
            if (id === selected) return;
            selected = id;
            const item = rooms[current]?.items.find((entry) => entry.id === id);
            if (item && !reducedMotion) item.pop = 0;
            // Vừa đổi tầng vừa chọn mục thì giữ nguyên thời gian bay của lần đổi tầng
            fly(progress < 1 ? Math.max(0.8, duration * (1 - progress)) : 0.8);
        },
        setHovered: (id) => {
            hovered = id;
        },
        nudge: () => {
            const item = rooms[current]?.items.find(({ id }) => id === selected);
            if (item?.pop === 1 && !reducedMotion) item.pop = 0;
        },
        dispose: () => {
            cancelAnimationFrame(frame);
            resizeObserver.disconnect();
            canvas.removeEventListener("pointerdown", onPointerDown);
            canvas.removeEventListener("pointermove", onPointerMove);
            canvas.removeEventListener("pointerup", onPointerUp);
            canvas.removeEventListener("pointercancel", onPointerUp);
            canvas.removeEventListener("pointerleave", onPointerLeave);
            canvas.removeEventListener("wheel", onWheel);
            disposeTextures(scene);
            disposeObject(scene);
            environment.dispose();
            renderer.dispose();
            // Không trả context ngay vì React StrictMode gắn lại trên cùng một canvas (xem stage.ts)
            window.setTimeout(() => {
                if (!canvas.isConnected) renderer.forceContextLoss();
            }, 0);
        },
    };
};
