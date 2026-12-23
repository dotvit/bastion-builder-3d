import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { MAX_GRID, SECTOR_SIZE, CELL_SIZE } from './config.js';
import { state, totalWorldSize } from './state.js';

export const scene = new THREE.Scene();
scene.background = new THREE.Color(0x87ceeb);
scene.fog = new THREE.Fog(0x87ceeb, 55, 160);

export const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 500);
camera.position.set(28, 34, 28);

export const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.appendChild(renderer.domElement);

export const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = false;
const FIXED_POLAR_ANGLE = Math.PI / 3.2;
controls.minPolarAngle = FIXED_POLAR_ANGLE;
controls.maxPolarAngle = FIXED_POLAR_ANGLE;
controls.minDistance = 12;
controls.maxDistance = 90;
controls.mouseButtons = {
    LEFT: THREE.MOUSE.PAN,
    MIDDLE: THREE.MOUSE.DOLLY,
    RIGHT: THREE.MOUSE.ROTATE
};

renderer.domElement.addEventListener('contextmenu', (e) => e.preventDefault());

const hemiLight = new THREE.HemisphereLight(0xfffde7, 0x558b2f, 0.75);
scene.add(hemiLight);

const dirLight = new THREE.DirectionalLight(0xfff8e1, 1.15);
dirLight.position.set(35, 65, 25);
dirLight.castShadow = true;
dirLight.shadow.mapSize.set(1024, 1024);
dirLight.shadow.bias = -0.0005;
scene.add(dirLight);

// Процедурная текстура травы и почвы (цвет + рельеф)
function createGroundTextures() {
    const size = 256;
    const colorCanvas = document.createElement('canvas');
    colorCanvas.width = size;
    colorCanvas.height = size;
    const ctx = colorCanvas.getContext('2d');

    const bumpCanvas = document.createElement('canvas');
    bumpCanvas.width = size;
    bumpCanvas.height = size;
    const bCtx = bumpCanvas.getContext('2d');

    // Базовый травяной фон
    ctx.fillStyle = '#74a83b';
    ctx.fillRect(0, 0, size, size);
    bCtx.fillStyle = '#808080';
    bCtx.fillRect(0, 0, size, size);

    // Пятна почвы и мягкие переходы зелёного
    const tones = ['#689933', '#82b545', '#6b7c38', '#796849'];
    for (let i = 0; i < 420; i++) {
        const x = Math.random() * size;
        const y = Math.random() * size;
        const r = 3 + Math.random() * 14;
        ctx.fillStyle = tones[Math.floor(Math.random() * tones.length)];
        ctx.globalAlpha = 0.22;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();

        bCtx.fillStyle = Math.random() > 0.5 ? '#969696' : '#686868';
        bCtx.globalAlpha = 0.25;
        bCtx.beginPath();
        bCtx.arc(x, y, r * 0.8, 0, Math.PI * 2);
        bCtx.fill();
    }

    // Мелкие травинки и песчинки
    ctx.globalAlpha = 0.45;
    bCtx.globalAlpha = 0.5;
    for (let i = 0; i < 900; i++) {
        const x = Math.random() * size;
        const y = Math.random() * size;
        ctx.fillStyle = Math.random() > 0.3 ? '#8bc34a' : '#5d4037';
        ctx.fillRect(x, y, 2, 4);
        bCtx.fillStyle = '#b5b5b5';
        bCtx.fillRect(x, y, 2, 3);
    }

    const colorTex = new THREE.CanvasTexture(colorCanvas);
    colorTex.wrapS = THREE.RepeatWrapping;
    colorTex.wrapT = THREE.RepeatWrapping;
    colorTex.repeat.set(MAX_GRID / 2, MAX_GRID / 2);

    const bumpTex = new THREE.CanvasTexture(bumpCanvas);
    bumpTex.wrapS = THREE.RepeatWrapping;
    bumpTex.wrapT = THREE.RepeatWrapping;
    bumpTex.repeat.set(MAX_GRID / 2, MAX_GRID / 2);

    return { colorTex, bumpTex };
}

const groundTex = createGroundTextures();

export const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(totalWorldSize, totalWorldSize),
    new THREE.MeshStandardMaterial({
        map: groundTex.colorTex,
        bumpMap: groundTex.bumpTex,
        bumpScale: 0.18,
        roughness: 0.92,
        metalness: 0.0
    })
);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

const cellGrid = new THREE.GridHelper(totalWorldSize, MAX_GRID, 0x558b2f, 0x558b2f);
cellGrid.material.transparent = true;
cellGrid.material.opacity = 0.22;
cellGrid.position.y = 0.01;
scene.add(cellGrid);

const sectorCount = MAX_GRID / SECTOR_SIZE;
const sectorGrid = new THREE.GridHelper(totalWorldSize, sectorCount, 0x33691e, 0x33691e);
sectorGrid.material.transparent = true;
sectorGrid.material.opacity = 0.45;
sectorGrid.position.y = 0.025;
scene.add(sectorGrid);

const clouds = [];
const cloudMat = new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: true, opacity: 0.75 });
const puffGeo = new THREE.DodecahedronGeometry(1.8, 1);

for (let i = 0; i < 8; i++) {
    const cloud = new THREE.Group();
    const p1 = new THREE.Mesh(puffGeo, cloudMat);
    const p2 = new THREE.Mesh(puffGeo, cloudMat);
    p2.position.set(1.6, -0.2, 0.4);
    p2.scale.set(0.8, 0.7, 0.8);
    const p3 = new THREE.Mesh(puffGeo, cloudMat);
    p3.position.set(-1.5, -0.3, -0.3);
    p3.scale.set(0.75, 0.65, 0.75);
    cloud.add(p1, p2, p3);

    cloud.position.set(
        (Math.random() - 0.5) * totalWorldSize,
        24 + Math.random() * 6,
        (Math.random() - 0.5) * totalWorldSize
    );
    scene.add(cloud);
    clouds.push(cloud);
}

export function updateClouds(dt) {
    const limit = totalWorldSize * 0.65;
    clouds.forEach(c => {
        c.position.x += 1.1 * dt;
        if (c.position.x > limit) c.position.x = -limit;
    });
}

let borderLine = null;
export function updateUnlockedBorder() {
    if (borderLine) scene.remove(borderLine);
    const size = state.unlockedRadius * 2 * CELL_SIZE;
    const geo = new THREE.EdgesGeometry(new THREE.BoxGeometry(size, 0.25, size));
    const mat = new THREE.LineBasicMaterial({ color: 0xffeb3b });
    borderLine = new THREE.LineSegments(geo, mat);
    borderLine.position.y = 0.12;
    scene.add(borderLine);

    const zoneEl = document.getElementById('zone-size');
    if (zoneEl) {
        zoneEl.innerText = `${state.unlockedRadius * 2}x${state.unlockedRadius * 2}`;
    }
}

window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
});
