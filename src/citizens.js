import * as THREE from 'three';
import { MAX_GRID } from './config.js';
import { state, gridToWorld } from './state.js';
import { scene } from './scene.js';

const citizens = [];

const MALE_OUTFITS   = [0x1565c0, 0x2e7d32, 0x5d4037, 0x37474f, 0x6a1b9a];
const FEMALE_OUTFITS = [0xc62828, 0xd81b60, 0xef6c00, 0x00838f, 0x8e24aa];
const CHILD_OUTFITS  = [0xffb300, 0x43a047, 0x039be5, 0xf4511e];
const ELDER_OUTFITS  = [0x6d4c41, 0x546e7a, 0x78909c, 0x4e342e];

const SKIN_MAT   = new THREE.MeshLambertMaterial({ color: 0xffccbc });
const PANTS_MAT  = new THREE.MeshLambertMaterial({ color: 0x3e2723 });
const BELT_MAT   = new THREE.MeshLambertMaterial({ color: 0x212121 });
const APRON_MAT  = new THREE.MeshLambertMaterial({ color: 0xf5f5f5 });
const HAIR_DARK  = new THREE.MeshLambertMaterial({ color: 0x3e2723 });
const HAIR_BLOND = new THREE.MeshLambertMaterial({ color: 0xd7ccc8 });
const HAIR_GRAY  = new THREE.MeshLambertMaterial({ color: 0xeceff1 });
const CANE_MAT   = new THREE.MeshLambertMaterial({ color: 0x4e342e });

function createRealisticCitizenMesh() {
    const group = new THREE.Group();

    const rollAge = Math.random();
    const age = rollAge < 0.20 ? 'child' : (rollAge > 0.82 ? 'elder' : 'adult');
    const isFemale = Math.random() < 0.5;

    let palette = isFemale ? FEMALE_OUTFITS : MALE_OUTFITS;
    if (age === 'child') palette = CHILD_OUTFITS;
    if (age === 'elder') palette = ELDER_OUTFITS;

    const clothMat = new THREE.MeshLambertMaterial({
        color: palette[Math.floor(Math.random() * palette.length)]
    });

    // Ноги (для анимации шага)
    const legGeo = new THREE.BoxGeometry(0.045, 0.18, 0.05);
    const leftLeg = new THREE.Mesh(legGeo, isFemale ? SKIN_MAT : PANTS_MAT);
    leftLeg.position.set(-0.04, 0.09, 0);
    const rightLeg = new THREE.Mesh(legGeo, isFemale ? SKIN_MAT : PANTS_MAT);
    rightLeg.position.set(0.04, 0.09, 0);

    // Торс: платье с передником у женщин или кафтан с поясом у мужчин
    let torso;
    if (isFemale) {
        torso = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.115, 0.26, 8), clothMat);
        torso.position.y = 0.28;
        const apron = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.11, 0.22, 8, 1, false, -0.7, 1.4), APRON_MAT);
        apron.position.y = 0.27;
        group.add(apron);
    } else {
        torso = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.085, 0.25, 8), clothMat);
        torso.position.y = 0.28;
        const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.087, 0.087, 0.035, 8), BELT_MAT);
        belt.position.y = 0.21;
        group.add(belt);
    }
    torso.castShadow = true;

    // Руки
    const armGeo = new THREE.BoxGeometry(0.036, 0.18, 0.036);
    const leftArm = new THREE.Mesh(armGeo, clothMat);
    leftArm.position.set(-0.095, 0.29, 0);
    const rightArm = new THREE.Mesh(armGeo, clothMat);
    rightArm.position.set(0.095, 0.29, 0);

    // Голова и причёска / головной убор
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.068, 8, 8), SKIN_MAT);
    head.position.y = 0.47;

    const hairMat = age === 'elder' ? HAIR_GRAY : (Math.random() > 0.4 ? HAIR_DARK : HAIR_BLOND);
    const hairCap = new THREE.Mesh(new THREE.SphereGeometry(0.072, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.58), hairMat);
    hairCap.position.y = 0.475;
    group.add(hairCap);

    if (isFemale) {
        const bun = new THREE.Mesh(new THREE.SphereGeometry(0.036, 6, 6), hairMat);
        bun.position.set(0, 0.49, -0.068);
        group.add(bun);
    }

    // Пожилым горожанам добавляем трость
    if (age === 'elder') {
        const cane = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.26, 5), CANE_MAT);
        cane.position.set(0.11, 0.13, 0.05);
        group.add(cane);
    }

    group.add(leftLeg, rightLeg, torso, leftArm, rightArm, head);

    const scale = age === 'child' ? 0.68 : (age === 'elder' ? 0.93 : (isFemale ? 0.95 : 1.02));
    group.scale.set(scale, scale, scale);

    const baseSpeed = age === 'child' ? 1.85 : (age === 'elder' ? 0.95 : 1.38);
    group.userData = { leftLeg, rightLeg, leftArm, rightArm };

    return { mesh: group, speed: baseSpeed + Math.random() * 0.2 };
}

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
    const sideX = -dirZ * 0.68;
    const sideZ = dirX * 0.68;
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

    const built = createRealisticCitizenMesh();
    built.mesh.position.copy(startPt);
    scene.add(built.mesh);

    citizens.push({
        mesh: built.mesh,
        curGx: firstNext.gx,
        curGz: firstNext.gz,
        prevGx: start.gx,
        prevGz: start.gz,
        targetPos: targetPt,
        speed: built.speed,
        walkPhase: Math.random() * Math.PI * 2
    });
}

export function updateCitizens(dt, isNight) {
    const desiredCount = isNight ? 0 : Math.min(22, Math.floor(state.resources.civilians * 0.85));

    while (citizens.length > desiredCount) {
        const rem = citizens.pop();
        scene.remove(rem.mesh);
    }

    if (citizens.length < desiredCount && Math.random() < 0.06) {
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

            c.walkPhase += dt * (8 * c.speed);
            const swing = Math.sin(c.walkPhase) * 0.45;
            const { leftLeg, rightLeg, leftArm, rightArm } = c.mesh.userData;
            leftLeg.rotation.x = swing;
            rightLeg.rotation.x = -swing;
            leftArm.rotation.x = -swing * 0.7;
            rightArm.rotation.x = swing * 0.7;
        }
    }
}
