import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { MAX_GRID, CELL_SIZE } from './config.js';
import { state, totalWorldSize } from './state.js';

export const scene = new THREE.Scene();
scene.background = new THREE.Color(0x87ceeb);
scene.fog = new THREE.Fog(0x87ceeb, 40, 120);

export const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 500);
camera.position.set(25, 30, 25);

export const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
document.body.appendChild(renderer.domElement);

export const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = false;
const FIXED_POLAR_ANGLE = Math.PI / 3.2;
controls.minPolarAngle = FIXED_POLAR_ANGLE;
controls.maxPolarAngle = FIXED_POLAR_ANGLE;
controls.minDistance = 12;
controls.maxDistance = 75;
controls.mouseButtons = {
    LEFT: THREE.MOUSE.PAN,
    MIDDLE: THREE.MOUSE.DOLLY,
    RIGHT: THREE.MOUSE.ROTATE
};

renderer.domElement.addEventListener('contextmenu', (e) => e.preventDefault());

const ambientLight = new THREE.AmbientLight(0xffffff, 0.6);
scene.add(ambientLight);

const dirLight = new THREE.DirectionalLight(0xffffff, 1.2);
dirLight.position.set(30, 50, 20);
dirLight.castShadow = true;
dirLight.shadow.mapSize.set(1024, 1024);
scene.add(dirLight);

// Цвета для плавной смены времени суток ('day', 'warning', 'night')
const SKY_COLORS = {
    day:     { sky: new THREE.Color(0x87ceeb), sun: new THREE.Color(0xffffff), amb: 0.6, dir: 1.2 },
    warning: { sky: new THREE.Color(0xd87a56), sun: new THREE.Color(0xffb74d), amb: 0.45, dir: 0.85 },
    night:   { sky: new THREE.Color(0x1a233a), sun: new THREE.Color(0x7986cb), amb: 0.3, dir: 0.55 }
};

export function updateLightingMood(mood, dt) {
    const target = SKY_COLORS[mood] || SKY_COLORS.day;
    const speed = Math.min(dt * 2.0, 1);

    scene.background.lerp(target.sky, speed);
    scene.fog.color.lerp(target.sky, speed);
    dirLight.color.lerp(target.sun, speed);
    ambientLight.intensity += (target.amb - ambientLight.intensity) * speed;
    dirLight.intensity += (target.dir - dirLight.intensity) * speed;
}

export const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(totalWorldSize, totalWorldSize),
    new THREE.MeshLambertMaterial({ color: 0x7cb342 })
);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

const gridHelper = new THREE.GridHelper(totalWorldSize, MAX_GRID, 0x558b2f, 0x689f38);
gridHelper.position.y = 0.01;
scene.add(gridHelper);

let borderLine = null;
export function updateUnlockedBorder() {
    if (borderLine) scene.remove(borderLine);
    const size = state.unlockedRadius * 2 * CELL_SIZE;
    const geo = new THREE.EdgesGeometry(new THREE.BoxGeometry(size, 0.2, size));
    const mat = new THREE.LineBasicMaterial({ color: 0xffeb3b });
    borderLine = new THREE.LineSegments(geo, mat);
    borderLine.position.y = 0.1;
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
