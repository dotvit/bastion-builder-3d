import * as THREE from 'three';
import { MAX_GRID, CELL_SIZE } from './config.js';
import { state, gridToWorld } from './state.js';
import { scene } from './scene.js';
import { MAT, getWindowMat, isRoadAt } from './materials.js';

function createCobbleMaterial() {
    const size = 256;
    const cCanvas = document.createElement('canvas');
    cCanvas.width = size;
    cCanvas.height = size;
    const ctx = cCanvas.getContext('2d');

    const bCanvas = document.createElement('canvas');
    bCanvas.width = size;
    bCanvas.height = size;
    const bCtx = bCanvas.getContext('2d');

    ctx.fillStyle = '#6e6254';
    ctx.fillRect(0, 0, size, size);
    bCtx.fillStyle = '#252525';
    bCtx.fillRect(0, 0, size, size);

    const stoneColors = ['#b0b8c1', '#9aa5b1', '#c2b9ac', '#8b97a4', '#d1c7b8'];
    const rows = 6;
    const cols = 6;
    const cellW = size / cols;
    const cellH = size / rows;

    for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
            const jitterX = Math.sin(r * 7 + c * 13) * 3;
            const jitterY = Math.cos(r * 11 + c * 5) * 3;
            const offsetX = (r % 2) * (cellW * 0.48);
            const cx = ((c * cellW + offsetX) % size) + cellW * 0.1 + jitterX;
            const cy = r * cellH + cellH * 0.1 + jitterY;
            const w = cellW * 0.76;
            const h = cellH * 0.74;

            ctx.fillStyle = stoneColors[(r * 5 + c * 3) % stoneColors.length];
            ctx.beginPath();
            ctx.roundRect(cx, cy, w, h, 8);
            ctx.fill();

            bCtx.fillStyle = '#e5e5e5';
            bCtx.beginPath();
            bCtx.roundRect(cx, cy, w, h, 8);
            bCtx.fill();
        }
    }

    const map = new THREE.CanvasTexture(cCanvas);
    map.wrapS = THREE.RepeatWrapping;
    map.wrapT = THREE.RepeatWrapping;

    const bumpMap = new THREE.CanvasTexture(bCanvas);
    bumpMap.wrapS = THREE.RepeatWrapping;
    bumpMap.wrapT = THREE.RepeatWrapping;

    return new THREE.MeshStandardMaterial({
        map,
        bumpMap,
        bumpScale: 0.16,
        roughness: 0.82
    });
}

const COBBLE_MAT = createCobbleMaterial();
const PLAZA_TRIM_MAT = new THREE.MeshLambertMaterial({ color: 0x90a4ae });

export function createRoadMesh(gx, gz) {
    const group = new THREE.Group();
    const s = CELL_SIZE;

    const dirtBed = new THREE.Mesh(new THREE.BoxGeometry(s * 0.94, 0.04, s * 0.94), MAT.dirtEdge);
    dirtBed.position.y = 0.02;
    dirtBed.receiveShadow = true;
    group.add(dirtBed);

    const n = isRoadAt(gx, gz - 1);
    const south = isRoadAt(gx, gz + 1);
    const w = isRoadAt(gx - 1, gz);
    const e = isRoadAt(gx + 1, gz);
    const neighbors = (n ? 1 : 0) + (south ? 1 : 0) + (w ? 1 : 0) + (e ? 1 : 0);

    const roadW = s * 0.64;
    const armLen = s * 0.5;
    const hubRadius = neighbors >= 3 ? roadW * 0.68 : roadW * 0.5;
    const centerDisc = new THREE.Mesh(new THREE.CylinderGeometry(hubRadius, hubRadius * 1.05, 0.09, 20), COBBLE_MAT);
    centerDisc.position.y = 0.045;
    centerDisc.receiveShadow = true;
    group.add(centerDisc);

    if (n) {
        const arm = new THREE.Mesh(new THREE.BoxGeometry(roadW, 0.09, armLen), COBBLE_MAT);
        arm.position.set(0, 0.045, -armLen / 2);
        arm.receiveShadow = true;
        group.add(arm);
    }
    if (south) {
        const arm = new THREE.Mesh(new THREE.BoxGeometry(roadW, 0.09, armLen), COBBLE_MAT);
        arm.position.set(0, 0.045, armLen / 2);
        arm.receiveShadow = true;
        group.add(arm);
    }
    if (w) {
        const arm = new THREE.Mesh(new THREE.BoxGeometry(armLen, 0.09, roadW), COBBLE_MAT);
        arm.position.set(-armLen / 2, 0.045, 0);
        arm.receiveShadow = true;
        group.add(arm);
    }
    if (e) {
        const arm = new THREE.Mesh(new THREE.BoxGeometry(armLen, 0.09, roadW), COBBLE_MAT);
        arm.position.set(armLen / 2, 0.045, 0);
        arm.receiveShadow = true;
        group.add(arm);
    }

    if (neighbors === 4) {
        const ring = new THREE.Mesh(new THREE.RingGeometry(0.28, 0.42, 16), PLAZA_TRIM_MAT);
        ring.rotation.x = -Math.PI / 2;
        ring.position.y = 0.095;
        group.add(ring);
    }

    if (neighbors === 1) {
        const stepGeo = new THREE.CylinderGeometry(0.16, 0.19, 0.08, 10);
        const dirX = w ? 1 : (e ? -1 : 0);
        const dirZ = n ? 1 : (south ? -1 : 0);
        const stone = new THREE.Mesh(stepGeo, PLAZA_TRIM_MAT);
        stone.position.set(dirX * 0.52, 0.04, dirZ * 0.52);
        stone.receiveShadow = true;
        group.add(stone);
    }

    if (neighbors >= 3) {
        const fx = s * 0.38;
        const fz = s * 0.38;
        const base = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 0.25, 8), MAT.stoneDark);
        base.position.set(fx, 0.125, fz);
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.06, 1.35, 6), MAT.timber);
        pole.position.set(fx, 0.85, fz);
        const cap = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.16, 4), MAT.wallTrim);
        cap.position.set(fx, 1.65, fz);
        cap.rotation.y = Math.PI / 4;
        const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.24, 0.2), getWindowMat());
        lamp.position.set(fx, 1.48, fz);
        lamp.userData.isWindow = true;
        group.add(base, pole, cap, lamp);
    }

    return group;
}

export function refreshRoadsAround(gx, gz) {
    const coords = [
        [gx, gz], [gx, gz - 1], [gx, gz + 1], [gx - 1, gz], [gx + 1, gz]
    ];
    coords.forEach(([x, z]) => {
        if (x < 0 || x >= MAX_GRID || z < 0 || z >= MAX_GRID) return;
        const cell = state.gridData[x][z];
        if (cell && cell.type === 'road') {
            scene.remove(cell.mesh);
            const newMesh = createRoadMesh(x, z);
            const pos = gridToWorld(x, z, 1, 1);
            newMesh.position.set(pos.x, 0, pos.z);
            scene.add(newMesh);
            cell.mesh = newMesh;
        }
    });
}

export function createHealthBar(width = 1.6, yOffset = 2.5) {
    const group = new THREE.Group();
    group.position.y = yOffset;

    const bg = new THREE.Mesh(
        new THREE.PlaneGeometry(width, 0.22),
        new THREE.MeshBasicMaterial({ color: 0x212121, side: THREE.DoubleSide })
    );

    const fillGeo = new THREE.PlaneGeometry(width - 0.06, 0.14);
    fillGeo.translate((width - 0.06) / 2, 0, 0);
    const fill = new THREE.Mesh(
        fillGeo,
        new THREE.MeshBasicMaterial({ color: 0x00e676, side: THREE.DoubleSide })
    );
    fill.position.set(-(width - 0.06) / 2, 0, 0.01);

    group.add(bg, fill);
    group.userData = { fill, maxWidth: width - 0.06 };
    return group;
}

export function updateHealthBar(hpBar, ratio, camera) {
    if (!hpBar) return;
    const clamped = Math.max(0, Math.min(1, ratio));
    const { fill } = hpBar.userData;
    fill.scale.x = Math.max(0.001, clamped);

    if (clamped > 0.5) fill.material.color.setHex(0x00e676);
    else if (clamped > 0.25) fill.material.color.setHex(0xffca28);
    else fill.material.color.setHex(0xff1744);

    if (camera) hpBar.quaternion.copy(camera.quaternion);
}

