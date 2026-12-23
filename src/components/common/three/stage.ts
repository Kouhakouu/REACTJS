import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

/**
 * Cảnh 3D phủ kín phần đầu trang: nền sóng chấm + một mô hình nằm vừa trong ô "stage".
 * Dùng chung cho khối Rubik ở trang chủ và mô hình của các trang con.
 */

const FOV = 35;
const FLOOR_Y = -3.7;
/** Chiều cao navbar dính ở đầu trang */
const NAVBAR_HEIGHT = 64;

export interface WaveColors {
    low: string;
    high: string;
}

interface StageOptions {
    canvas: HTMLCanvasElement;
    /** Ô trống trong bố cục mà mô hình phải nằm vừa vào */
    stageElement: HTMLElement;
    /** Đường kính vùng nhìn thấy cần chừa cho mô hình */
    span: number;
    wave: WaveColors;
    /** scrolled: 0 khi ở đầu trang, 1 khi phần đầu trang đã cuộn hết */
    onFrame: (delta: number, now: number, scrolled: number) => void;
}

export interface Stage {
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    raycaster: THREE.Raycaster;
    reducedMotion: boolean;
    /** Số pixel ứng với một đơn vị độ dài tại tâm mô hình */
    pixelsPerUnit: () => number;
    /** Hướng raycaster theo tọa độ con trỏ */
    aim: (clientX: number, clientY: number) => void;
    /** Đổi điểm trong không gian ra pixel trên canvas */
    toScreen: (worldPoint: THREE.Vector3) => THREE.Vector2;
    /** Mặt sóng gợn lên tại vị trí con trỏ */
    ripple: (clientX: number, clientY: number) => void;
    stopRipple: () => void;
    dispose: () => void;
}

const waveVertexShader = /* glsl */ `
    uniform float uTime;
    uniform float uPixelRatio;
    uniform vec2 uPointer;
    uniform float uPointerStrength;
    varying float vHeight;
    varying float vFade;

    void main() {
        vec3 p = position;
        float h = sin(p.x * 0.42 + uTime * 0.7) * cos(p.z * 0.36 - uTime * 0.5) * 0.55
                + sin((p.x + p.z) * 0.19 + uTime * 0.35) * 0.45;
        float d = distance(p.xz, uPointer);
        h += sin(d * 1.9 - uTime * 4.5) * exp(-d * 0.42) * 0.75 * uPointerStrength;
        p.y += h;
        vHeight = h;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        vFade = smoothstep(52.0, 14.0, -mv.z) * smoothstep(5.0, 13.0, -mv.z);
        gl_PointSize = uPixelRatio * 58.0 / -mv.z;
        gl_Position = projectionMatrix * mv;
    }
`;

const waveFragmentShader = /* glsl */ `
    uniform vec3 uLow;
    uniform vec3 uHigh;
    varying float vHeight;
    varying float vFade;

    void main() {
        float r = length(gl_PointCoord - 0.5);
        if (r > 0.5) discard;
        vec3 color = mix(uLow, uHigh, smoothstep(0.15, 1.0, vHeight));
        gl_FragColor = vec4(color, vFade * smoothstep(0.5, 0.36, r) * 0.85);
    }
`;

// Shader ghi thẳng màu ra màn hình nên giữ nguyên giá trị sRGB, không đổi sang tuyến tính
const rawColor = (hex: string) => new THREE.Color().setStyle(hex, THREE.LinearSRGBColorSpace);

const createWave = (colors: WaveColors) => {
    const columns = 150;
    const rows = 74;
    const step = 0.62;
    const positions = new Float32Array(columns * rows * 3);
    let i = 0;
    for (let row = 0; row < rows; row++) {
        for (let column = 0; column < columns; column++) {
            positions[i++] = (column - (columns - 1) / 2) * step;
            positions[i++] = FLOOR_Y;
            positions[i++] = 14 - row * step;
        }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    const material = new THREE.ShaderMaterial({
        vertexShader: waveVertexShader,
        fragmentShader: waveFragmentShader,
        transparent: true,
        depthWrite: false,
        uniforms: {
            uTime: { value: 0 },
            uPixelRatio: { value: 1 },
            uPointer: { value: new THREE.Vector2(0, 0) },
            uPointerStrength: { value: 0 },
            uLow: { value: rawColor(colors.low) },
            uHigh: { value: rawColor(colors.high) },
        },
    });
    const points = new THREE.Points(geometry, material);
    points.frustumCulled = false;
    return { points, uniforms: material.uniforms };
};

export const createEnvironment = (renderer: THREE.WebGLRenderer) => {
    const pmrem = new THREE.PMREMGenerator(renderer);
    const room = new RoomEnvironment();
    const target = pmrem.fromScene(room, 0.04);
    room.dispose();
    pmrem.dispose();
    return target;
};

export const disposeObject = (root: THREE.Object3D) => {
    root.traverse((node) => {
        const { geometry, material } = node as Partial<THREE.Mesh>;
        geometry?.dispose();
        if (Array.isArray(material)) material.forEach((m) => m.dispose());
        else material?.dispose();
    });
};

/** Trả về null nếu máy không hỗ trợ WebGL — trang vẫn dùng được, chỉ là không có hình 3D */
export const createStage = ({ canvas, stageElement, span, wave: colors, onFrame }: StageOptions): Stage | null => {
    const host = canvas.parentElement;
    if (!host) return null;

    let renderer: THREE.WebGLRenderer;
    try {
        renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    } catch {
        return null;
    }
    renderer.toneMapping = THREE.NeutralToneMapping;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(FOV, 1, 0.5, 120);
    const cameraDirection = new THREE.Vector3(0, 0.2, 1).normalize();
    const environment = createEnvironment(renderer);
    scene.environment = environment.texture;
    scene.environmentIntensity = 0.4;

    const keyLight = new THREE.DirectionalLight("#ffffff", 1.9);
    keyLight.position.set(3, 4, 9);
    scene.add(keyLight);

    const wave = createWave(colors);
    scene.add(wave.points);

    /* ---------- Kích thước ---------- */
    let width = 1;
    let height = 1;
    let pixelsPerUnit = 1;
    const resize = () => {
        const hostRect = host.getBoundingClientRect();
        const stageRect = stageElement.getBoundingClientRect();
        width = Math.max(1, hostRect.width);
        height = Math.max(1, hostRect.height);
        const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
        renderer.setPixelRatio(pixelRatio);
        renderer.setSize(width, height, false);
        wave.uniforms.uPixelRatio.value = pixelRatio;

        const size = Math.max(120, Math.min(stageRect.width, stageRect.height));
        pixelsPerUnit = size / span;
        const distance = height / (pixelsPerUnit * 2 * Math.tan(THREE.MathUtils.degToRad(FOV / 2)));
        camera.aspect = width / height;
        camera.position.copy(cameraDirection).multiplyScalar(distance);
        camera.lookAt(0, 0, 0);
        const centerX = stageRect.left - hostRect.left + stageRect.width / 2;
        const centerY = stageRect.top - hostRect.top + stageRect.height / 2;
        // setViewOffset tự cập nhật ma trận chiếu
        camera.setViewOffset(width, height, width / 2 - centerX, height / 2 - centerY, width, height);
        camera.updateMatrixWorld();
    };

    /* ---------- Con trỏ ---------- */
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    const floor = new THREE.Plane(new THREE.Vector3(0, 1, 0), -FLOOR_Y);
    const floorHit = new THREE.Vector3();
    let rippleTarget = 0;

    const aim = (clientX: number, clientY: number) => {
        const rect = canvas.getBoundingClientRect();
        pointer.set(((clientX - rect.left) / rect.width) * 2 - 1, 1 - ((clientY - rect.top) / rect.height) * 2);
        raycaster.setFromCamera(pointer, camera);
    };
    const ripple = (clientX: number, clientY: number) => {
        aim(clientX, clientY);
        const hit = raycaster.ray.intersectPlane(floor, floorHit);
        if (hit) wave.uniforms.uPointer.value.set(hit.x, hit.z);
        rippleTarget = hit ? 1 : 0;
    };
    const stopRipple = () => {
        rippleTarget = 0;
    };

    /* ---------- Vòng lặp vẽ, chỉ chạy khi phần đầu trang còn trong khung nhìn ---------- */
    let frame = 0;
    let previous = 0;
    const render = (now: number) => {
        frame = requestAnimationFrame(render);
        const delta = Math.min(0.05, previous ? (now - previous) / 1000 : 0);
        previous = now;
        const rect = host.getBoundingClientRect();
        const scrolled = THREE.MathUtils.clamp((NAVBAR_HEIGHT - rect.top) / rect.height, 0, 1);
        if (!reducedMotion) {
            const strength = wave.uniforms.uPointerStrength;
            wave.uniforms.uTime.value += delta;
            strength.value = THREE.MathUtils.damp(strength.value, rippleTarget, 3, delta);
        }
        onFrame(delta, now, scrolled);
        renderer.render(scene, camera);
    };
    const stop = () => {
        cancelAnimationFrame(frame);
        frame = 0;
    };
    const visibility = new IntersectionObserver(([entry]) => {
        if (!entry.isIntersecting) stop();
        else if (!frame) {
            previous = 0;
            frame = requestAnimationFrame(render);
        }
    });

    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(host);
    resizeObserver.observe(stageElement);
    resize();
    visibility.observe(host);
    canvas.style.opacity = "1";

    return {
        scene,
        camera,
        raycaster,
        reducedMotion,
        pixelsPerUnit: () => pixelsPerUnit,
        aim,
        toScreen: (worldPoint) => {
            const p = worldPoint.clone().project(camera);
            return new THREE.Vector2(((p.x + 1) / 2) * width, ((1 - p.y) / 2) * height);
        },
        ripple,
        stopRipple,
        dispose: () => {
            stop();
            visibility.disconnect();
            resizeObserver.disconnect();
            disposeObject(scene);
            environment.dispose();
            renderer.dispose();
            // Trả WebGL context khi đã rời trang hẳn. Không làm ngay vì React StrictMode
            // gỡ rồi gắn lại trên cùng một canvas, context đã bỏ thì không lấy lại được
            window.setTimeout(() => {
                if (!canvas.isConnected) renderer.forceContextLoss();
            }, 0);
        },
    };
};
