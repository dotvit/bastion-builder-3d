import * as THREE from 'three';
import { scene, ground } from './scene.js';

const WEATHER_SEQUENCE = [
    { mode: 'clear',  duration: 60 },
    { mode: 'rain',   duration: 30 },
    { mode: 'clear',  duration: 60 },
    { mode: 'leaves', duration: 30 },
    { mode: 'clear',  duration: 60 },
    { mode: 'snow',   duration: 30 }
];
let weatherStepIdx = 0;
let weatherMode = WEATHER_SEQUENCE[0].mode;
let weatherTimer = WEATHER_SEQUENCE[0].duration;

const dummy = new THREE.Object3D();

const RAIN_COUNT = 320;
const rainGeo = new THREE.BufferGeometry();
const rainPositions = new Float32Array(RAIN_COUNT * 3);
for (let i = 0; i < RAIN_COUNT; i++) {
    rainPositions[i * 3] = (Math.random() - 0.5) * 70;
    rainPositions[i * 3 + 1] = Math.random() * 28;
    rainPositions[i * 3 + 2] = (Math.random() - 0.5) * 70;
}
rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPositions, 3));
const rainPoints = new THREE.Points(
    rainGeo,
    new THREE.PointsMaterial({ color: 0xb3e5fc, size: 0.25, transparent: true, opacity: 0.75 })
);
rainPoints.visible = false;
scene.add(rainPoints);

const SNOW_COUNT = 340;
const snowGeo = new THREE.BufferGeometry();
const snowPositions = new Float32Array(SNOW_COUNT * 3);
const snowDrifts = new Float32Array(SNOW_COUNT);
for (let i = 0; i < SNOW_COUNT; i++) {
    snowPositions[i * 3] = (Math.random() - 0.5) * 75;
    snowPositions[i * 3 + 1] = Math.random() * 28;
    snowPositions[i * 3 + 2] = (Math.random() - 0.5) * 75;
    snowDrifts[i] = Math.random() * Math.PI * 2;
}
snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPositions, 3));
const snowPoints = new THREE.Points(
    snowGeo,
    new THREE.PointsMaterial({ color: 0xffffff, size: 0.34, transparent: true, opacity: 0.9 })
);
snowPoints.visible = false;
scene.add(snowPoints);

const LEAF_COUNT = 60;
const leafGeo = new THREE.PlaneGeometry(0.24, 0.14);
const leafMat = new THREE.MeshBasicMaterial({ color: 0xffb300, side: THREE.DoubleSide });
const leavesInst = new THREE.InstancedMesh(leafGeo, leafMat, LEAF_COUNT);
const leavesData = [];
for (let i = 0; i < LEAF_COUNT; i++) {
    leavesData.push({
        x: (Math.random() - 0.5) * 65,
        y: 2 + Math.random() * 18,
        z: (Math.random() - 0.5) * 65,
        phase: Math.random() * Math.PI * 2,
        speed: 1.2 + Math.random() * 1.1
    });
}
leavesInst.visible = false;
scene.add(leavesInst);

function applyWeatherVisuals(mode) {
    rainPoints.visible = (mode === 'rain');
    leavesInst.visible = (mode === 'leaves');
    snowPoints.visible = (mode === 'snow');

    if (ground && ground.material) {
        if (mode === 'rain') {
            ground.material.roughness = 0.55;
            ground.material.color.setHex(0xc5e1a5);
        } else if (mode === 'snow') {
            ground.material.roughness = 0.85;
            ground.material.color.setHex(0xeef6f9);
        } else {
            ground.material.roughness = 0.92;
            ground.material.color.setHex(0xffffff);
        }
    }
}

export function updateWeather(dt) {
    weatherTimer -= dt;
    if (weatherTimer <= 0) {
        weatherStepIdx = (weatherStepIdx + 1) % WEATHER_SEQUENCE.length;
        const step = WEATHER_SEQUENCE[weatherStepIdx];
        weatherMode = step.mode;
        weatherTimer = step.duration;
        applyWeatherVisuals(weatherMode);
    }

    if (weatherMode === 'rain') {
        const pos = rainGeo.attributes.position.array;
        for (let i = 0; i < RAIN_COUNT; i++) {
            pos[i * 3 + 1] -= 26 * dt;
            pos[i * 3] -= 2.5 * dt;
            if (pos[i * 3 + 1] < 0) {
                pos[i * 3 + 1] = 26 + Math.random() * 4;
                pos[i * 3] = (Math.random() - 0.5) * 70;
            }
        }
        rainGeo.attributes.position.needsUpdate = true;
    } else if (weatherMode === 'snow') {
        const pos = snowGeo.attributes.position.array;
        for (let i = 0; i < SNOW_COUNT; i++) {
            snowDrifts[i] += dt * 1.6;
            pos[i * 3 + 1] -= 4.2 * dt;
            pos[i * 3] += Math.sin(snowDrifts[i]) * 1.1 * dt;
            if (pos[i * 3 + 1] < 0) {
                pos[i * 3 + 1] = 26 + Math.random() * 4;
                pos[i * 3] = (Math.random() - 0.5) * 75;
            }
        }
        snowGeo.attributes.position.needsUpdate = true;
    } else if (weatherMode === 'leaves') {
        for (let i = 0; i < LEAF_COUNT; i++) {
            const lf = leavesData[i];
            lf.y -= lf.speed * dt;
            lf.phase += dt * 2.5;
            lf.x += Math.sin(lf.phase) * 1.4 * dt + 0.8 * dt;
            if (lf.y < 0.1) {
                lf.y = 16 + Math.random() * 6;
                lf.x = (Math.random() - 0.5) * 65;
            }
            dummy.position.set(lf.x, lf.y, lf.z);
            dummy.rotation.set(lf.phase, lf.phase * 0.7, lf.phase * 0.4);
            dummy.scale.set(1, 1, 1);
            dummy.updateMatrix();
            leavesInst.setMatrixAt(i, dummy.matrix);
        }
        leavesInst.instanceMatrix.needsUpdate = true;
    }
}
