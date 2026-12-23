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

// Мягкое полусферическое освещение (тёплое небо + зелёный отсвет от травы)
const hemiLight = new THREE.HemisphereLight(0xfffde7, 0x558b2f, 0.75);
scene.add(hemiLight);

const dirLight = new THREE.DirectionalLight(0xfff8e1, 1.15);
dirLight.position.set(35, 65, 25);
dirLight.castShadow = true;
dirLight.shadow.mapSize.set(1024, 1024);
dirLight.shadow.bias = -0.0005;
scene.add(dirLight);

export const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(totalWorldSize, totalWorldSize),
    new THREE.MeshLambertMaterial({ color: 0x7cb342 })
);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

const cellGrid = new THREE.GridHelper(totalWorldSize, MAX_GRID, 0x689f38, 0x689f38);
cellGrid.position.y = 0.01;
scene.add(cellGrid);

const sectorCount = MAX_GRID / SECTOR_SIZE;
const sectorGrid = new THREE.GridHelper(totalWorldSize, sectorCount, 0x33691e, 0x33691e);
sectorGrid.position.y = 0.025;
scene.add(sectorGrid);

// Плывущие декоративные облака на высоте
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
