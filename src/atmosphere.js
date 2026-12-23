import * as THREE from 'three';
import { MAX_GRID, CELL_SIZE } from './config.js';
import { state, gridToWorld } from './state.js';
import { scene, ground } from './scene.js';

// --- 1. АККУРАТНАЯ ПРИРОДА (Нежные цветы и травинки куртинками) ---
const natureProps = [];
let flowersInst = null;
let grassTuftsInst = null;
const dummy = new THREE.Object3D();

export function initProceduralNature() {
    // Мягкие природные оттенки (белый, нежно-жёлтый, лавандовый, розовый)
    const flowerColors = [0xfffde7, 0xfff59d, 0xf8bbd0, 0xe1bee7];
    // Тонкий стебелёк с бутоном вместо круглого "булыжника"
    const flowerGeo = new THREE.ConeGeometry(0.06, 0.22, 5);
    const flowerMat = new THREE.MeshLambertMaterial({ color: 0xffffff });

    // Пучок травинок
    const grassGeo = new THREE.ConeGeometry(0.08, 0.26, 4);
    const grassMat = new THREE.MeshLambertMaterial({ color: 0x558b2f });

    for (let gx = 2; gx < MAX_GRID - 2; gx++) {
        for (let gz = 2; gz < MAX_GRID - 2; gz++) {
            if (state.gridData[gx][gz] !== null) continue;
            // Редкие, но выразительные куртинки (примерно на 14% клеток)
            if (Math.random() > 0.14) continue;

            const pos = gridToWorld(gx, gz, 1, 1);
            const clusterX = pos.x + (Math.random() - 0.5) * (CELL_SIZE * 0.45);
            const clusterZ = pos.z + (Math.random() - 0.5) * (CELL_SIZE * 0.45);

            // В каждой куртинке 2 пучка травы и 2–3 крошечных цветка рядом
            for (let t = 0; t < 2; t++) {
                natureProps.push({
                    gx, gz,
                    x: clusterX + (Math.random() - 0.5) * 0.28,
                    z: clusterZ + (Math.random() - 0.5) * 0.28,
                    isFlower: false,
                    scale: 0.75 + Math.random() * 0.4,
                    rot: Math.random() * Math.PI * 2,
                    hidden: false
                });
            }

            const flowerCount = 2 + Math.floor(Math.random() * 2);
            const clusterColor = flowerColors[Math.floor(Math.random() * flowerColors.length)];
            for (let f = 0; f < flowerCount; f++) {
                natureProps.push({
                    gx, gz,
                    x: clusterX + (Math.random() - 0.5) * 0.34,
                    z: clusterZ + (Math.random() - 0.5) * 0.34,
                    isFlower: true,
                    scale: 0.7 + Math.random() * 0.35,
                    rot: Math.random() * Math.PI * 2,
                    colorHex: clusterColor,
                    hidden: false
                });
            }
        }
    }

    const flowers = natureProps.filter(p => p.isFlower);
    const tufts = natureProps.filter(p => !p.isFlower);

    flowersInst = new THREE.InstancedMesh(flowerGeo, flowerMat, Math.max(1, flowers.length));
    flowers.forEach((f, idx) => {
        f.instIdx = idx;
        dummy.position.set(f.x, 0.1, f.z);
        dummy.rotation.set(0.12, f.rot, 0.08);
        dummy.scale.set(f.scale, f.scale, f.scale);
        dummy.updateMatrix();
        flowersInst.setMatrixAt(idx, dummy.matrix);
        flowersInst.setColorAt(idx, new THREE.Color(f.colorHex));
    });
    flowersInst.instanceMatrix.needsUpdate = true;
    if (flowersInst.instanceColor) flowersInst.instanceColor.needsUpdate = true;
    scene.add(flowersInst);

    grassTuftsInst = new THREE.InstancedMesh(grassGeo, grassMat, Math.max(1, tufts.length));
    tufts.forEach((p, idx) => {
        p.instIdx = idx;
        dummy.position.set(p.x, 0.11, p.z);
        dummy.rotation.set(0, p.rot, 0);
        dummy.scale.set(p.scale, p.scale, p.scale);
        dummy.updateMatrix();
        grassTuftsInst.setMatrixAt(idx, dummy.matrix);
    });
    grassTuftsInst.instanceMatrix.needsUpdate = true;
    scene.add(grassTuftsInst);
}

let natureCheckTimer = 0;
function updateNatureVisibility(dt) {
    natureCheckTimer -= dt;
    if (natureCheckTimer > 0) return;
    natureCheckTimer = 0.5;

    let flowersDirty = false;
    let tuftsDirty = false;

    for (let i = 0; i < natureProps.length; i++) {
        const p = natureProps[i];
        const shouldHide = state.gridData[p.gx][p.gz] !== null;
        if (shouldHide !== p.hidden) {
            p.hidden = shouldHide;
            dummy.position.set(p.x, shouldHide ? -5 : 0.1, p.z);
            dummy.rotation.set(0, p.rot, 0);
            const s = shouldHide ? 0.001 : p.scale;
            dummy.scale.set(s, s, s);
            dummy.updateMatrix();

            if (p.isFlower && flowersInst) {
                flowersInst.setMatrixAt(p.instIdx, dummy.matrix);
                flowersDirty = true;
            } else if (!p.isFlower && grassTuftsInst) {
                grassTuftsInst.setMatrixAt(p.instIdx, dummy.matrix);
                tuftsDirty = true;
            }
        }
    }

    if (flowersDirty && flowersInst) flowersInst.instanceMatrix.needsUpdate = true;
    if (tuftsDirty && grassTuftsInst) grassTuftsInst.instanceMatrix.needsUpdate = true;
}

// --- 2. ПОГОДА (Строгий цикл: Ясно 60с -> Дождь 30с -> Ясно 60с -> Листопад 30с -> Ясно 60с -> Снег 30с) ---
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

function updateWeather(dt) {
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

// --- 3. ЖИВЫЕ ГОРОЖАНЕ ПО ОБОЧИНАМ ДОРОГ ---
const citizens = [];
const CITIZEN_COLORS = [0x1e88e5, 0xe53935, 0x8e24aa, 0xfb8c00, 0x00897b, 0x6d4c41];
const BODY_GEO = new THREE.CylinderGeometry(0.085, 0.11, 0.34, 6);
const HEAD_GEO = new THREE.SphereGeometry(0.085, 8, 8);
const HEAD_MAT = new THREE.MeshLambertMaterial({ color: 0xffccbc });

function getRoadNeighbors(gx, gz) {
    const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    const res = [];
    for (let i = 0; i < dirs.length; i++) {
        const nx = gx + dirs[i][0];
        const nz = gz + dirs[i][1];
        if (nx >= 0 && nx < MAX_GRID && nz >= 0 && nz < MAX_GRID) {
            const cell = state.gridData[nx][nz];
            if (cell && cell.type === 'road') res.push({ gx: nx, gz: nz });
        }
    }
    return res;
}

function getSidewalkPoint(fromGx, fromGz, toGx, toGz) {
    const base = gridToWorld(toGx, toGz, 1, 1);
    const dirX = Math.sign(toGx - fromGx);
    const dirZ = Math.sign(toGz - fromGz);
    // Смещение на правый край мостовой (обочину), чтобы центр был свободен для повозок
    const sideX = -dirZ * 0.56;
    const sideZ = dirX * 0.56;
    return new THREE.Vector3(base.x + sideX, 0.04, base.z + sideZ);
}

function spawnCitizenOnRoad() {
    const roadCells = state.buildingsList.filter(b => b.type === 'road');
    if (roadCells.length < 2) return;

    const start = roadCells[Math.floor(Math.random() * roadCells.length)];
    const neighbors = getRoadNeighbors(start.gx, start.gz);
    if (neighbors.length === 0) return;

    const firstNext = neighbors[Math.floor(Math.random() * neighbors.length)];
    const startPt = getSidewalkPoint(start.gx, start.gz, start.gx, start.gz);
    const targetPt = getSidewalkPoint(start.gx, start.gz, firstNext.gx, firstNext.gz);

    const group = new THREE.Group();
    const tunicMat = new THREE.MeshLambertMaterial({
        color: CITIZEN_COLORS[Math.floor(Math.random() * CITIZEN_COLORS.length)]
    });
    const body = new THREE.Mesh(BODY_GEO, tunicMat);
    body.position.y = 0.21;
    body.castShadow = true;

    const head = new THREE.Mesh(HEAD_GEO, HEAD_MAT);
    head.position.y = 0.44;
    group.add(body, head);
    group.position.copy(startPt);
    scene.add(group);

    citizens.push({
        mesh: group,
        curGx: firstNext.gx,
        curGz: firstNext.gz,
        prevGx: start.gx,
        prevGz: start.gz,
        targetPos: targetPt,
        speed: 1.35 + Math.random() * 0.45,
        walkPhase: Math.random() * Math.PI * 2
    });
}

function updateCitizens(dt, isNight) {
    const desiredCount = isNight ? 0 : Math.min(20, Math.floor(state.resources.civilians * 0.8));

    while (citizens.length > desiredCount) {
        const rem = citizens.pop();
        scene.remove(rem.mesh);
    }

    if (citizens.length < desiredCount && Math.random() < 0.05) {
        spawnCitizenOnRoad();
    }

    for (let i = citizens.length - 1; i >= 0; i--) {
        const c = citizens[i];
        const cell = state.gridData[c.curGx]?.[c.curGz];
        if (!cell || cell.type !== 'road') {
            scene.remove(c.mesh);
            citizens.splice(i, 1);
            continue;
        }

        const dx = c.targetPos.x - c.mesh.position.x;
        const dz = c.targetPos.z - c.mesh.position.z;
        const dist = Math.hypot(dx, dz);

        if (dist < 0.12) {
            const neighbors = getRoadNeighbors(c.curGx, c.curGz);
            if (neighbors.length === 0) continue;

            const forward = neighbors.filter(n => !(n.gx === c.prevGx && n.gz === c.prevGz));
            const pool = forward.length > 0 ? forward : neighbors;
            const next = pool[Math.floor(Math.random() * pool.length)];

            c.targetPos.copy(getSidewalkPoint(c.curGx, c.curGz, next.gx, next.gz));
            c.prevGx = c.curGx;
            c.prevGz = c.curGz;
            c.curGx = next.gx;
            c.curGz = next.gz;
        } else {
            c.mesh.position.x += (dx / dist) * c.speed * dt;
            c.mesh.position.z += (dz / dist) * c.speed * dt;
            c.mesh.rotation.y = Math.atan2(dx, dz);

            c.walkPhase += dt * 13;
            c.mesh.position.y = 0.04 + Math.abs(Math.sin(c.walkPhase)) * 0.035;
        }
    }
}

export function updateAtmosphere(dt, isNight) {
    updateNatureVisibility(dt);
    updateWeather(dt);
    updateCitizens(dt, isNight);
}
