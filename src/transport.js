import * as THREE from 'three';
import { MAX_GRID } from './config.js';
import { state, gridToWorld } from './state.js';
import { scene } from './scene.js';
import { updateResourceUI } from './ui.js';

const carts = [];

const HORSE_COATS = [
    new THREE.MeshLambertMaterial({ color: 0x6d4c41 }),
    new THREE.MeshLambertMaterial({ color: 0x3e2723 }),
    new THREE.MeshLambertMaterial({ color: 0xf5f5f5 }),
    new THREE.MeshLambertMaterial({ color: 0xa1887f })
];
const MANE_MAT   = new THREE.MeshLambertMaterial({ color: 0x212121 });
const CART_WOOD  = new THREE.MeshLambertMaterial({ color: 0x8d6e63 }),
      CART_DARK  = new THREE.MeshLambertMaterial({ color: 0x4e342e }),
      WHEEL_MAT  = new THREE.MeshLambertMaterial({ color: 0x3e2723 }),
      GOLD_MAT   = new THREE.MeshLambertMaterial({ color: 0xffca28 }),
      LOG_MAT    = new THREE.MeshLambertMaterial({ color: 0x5d4037 }),
      STONE_MAT  = new THREE.MeshLambertMaterial({ color: 0xb0bec5 });

function createHorseCartMesh(resType) {
    const group = new THREE.Group();

    const bed = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.12, 0.72), CART_WOOD);
    bed.position.set(0, 0.24, -0.36);
    bed.castShadow = true;

    const sideGeo = new THREE.BoxGeometry(0.06, 0.18, 0.72);
    const leftSide = new THREE.Mesh(sideGeo, CART_DARK);
    leftSide.position.set(-0.25, 0.36, -0.36);
    const rightSide = new THREE.Mesh(sideGeo, CART_DARK);
    rightSide.position.set(0.25, 0.36, -0.36);

    const backBoard = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.18, 0.06), CART_DARK);
    backBoard.position.set(0, 0.36, -0.7);

    const wheelGeo = new THREE.CylinderGeometry(0.19, 0.19, 0.06, 12);
    wheelGeo.rotateZ(Math.PI / 2);
    const leftWheel = new THREE.Mesh(wheelGeo, WHEEL_MAT);
    leftWheel.position.set(-0.31, 0.19, -0.36);
    const rightWheel = new THREE.Mesh(wheelGeo, WHEEL_MAT);
    rightWheel.position.set(0.31, 0.19, -0.36);

    const shaftGeo = new THREE.BoxGeometry(0.04, 0.04, 0.65);
    const leftShaft = new THREE.Mesh(shaftGeo, CART_DARK);
    leftShaft.position.set(-0.18, 0.3, 0.22);
    const rightShaft = new THREE.Mesh(shaftGeo, CART_DARK);
    rightShaft.position.set(0.18, 0.3, 0.22);

    group.add(bed, leftSide, rightSide, backBoard, leftWheel, rightWheel, leftShaft, rightShaft);

    if (resType === 'wood') {
        const logGeo = new THREE.CylinderGeometry(0.075, 0.075, 0.64, 7);
        logGeo.rotateX(Math.PI / 2);
        [[-0.1, 0.36], [0.1, 0.36], [0, 0.48]].forEach(([lx, ly]) => {
            const log = new THREE.Mesh(logGeo, LOG_MAT);
            log.position.set(lx, ly, -0.36);
            log.castShadow = true;
            group.add(log);
        });
    } else if (resType === 'stone') {
        const blockGeo = new THREE.BoxGeometry(0.22, 0.18, 0.26);
        [[-0.12, 0.38, -0.24], [0.12, 0.38, -0.24], [0, 0.38, -0.5], [0, 0.54, -0.34]].forEach(([bx, by, bz]) => {
            const blk = new THREE.Mesh(blockGeo, STONE_MAT);
            blk.position.set(bx, by, bz);
            blk.castShadow = true;
            group.add(blk);
        });
    } else if (resType === 'bread') {
        const basket = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.16, 0.5), CART_WOOD);
        basket.position.set(0, 0.34, -0.36);
        const loaf1 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.11, 0), GOLD_MAT);
        loaf1.position.set(-0.08, 0.44, -0.28);
        const loaf2 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.11, 0), GOLD_MAT);
        loaf2.position.set(0.09, 0.44, -0.42);
        group.add(basket, loaf1, loaf2);
    } else {
        const chest = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.24, 0.44), GOLD_MAT);
        chest.position.set(0, 0.4, -0.36);
        chest.castShadow = true;
        group.add(chest);
    }

    const coatMat = HORSE_COATS[Math.floor(Math.random() * HORSE_COATS.length)];
    const horseBody = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.28, 0.58), coatMat);
    horseBody.position.set(0, 0.44, 0.42);
    horseBody.castShadow = true;

    const neck = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.34, 0.18), coatMat);
    neck.position.set(0, 0.64, 0.68);
    neck.rotation.x = 0.42;

    const head = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.16, 0.28), coatMat);
    head.position.set(0, 0.78, 0.8);
    head.rotation.x = 0.25;

    const mane = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.32, 0.08), MANE_MAT);
    mane.position.set(0, 0.68, 0.61);
    mane.rotation.x = 0.42;

    const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.05, 0.34, 6), MANE_MAT);
    tail.position.set(0, 0.38, 0.11);
    tail.rotation.x = -0.3;

    const legGeo = new THREE.BoxGeometry(0.065, 0.32, 0.065);
    const fl = new THREE.Mesh(legGeo, coatMat);
    fl.position.set(-0.09, 0.16, 0.62);
    const fr = new THREE.Mesh(legGeo, coatMat);
    fr.position.set(0.09, 0.16, 0.62);
    const bl = new THREE.Mesh(legGeo, coatMat);
    bl.position.set(-0.09, 0.16, 0.22);
    const br = new THREE.Mesh(legGeo, coatMat);
    br.position.set(0.09, 0.16, 0.22);

    group.add(horseBody, neck, head, mane, tail, fl, fr, bl, br);
    group.userData = { leftWheel, rightWheel, legs: [fl, br, fr, bl] };
    return group;
}
function getAdjacentRoads(building) {
    const roads = [];
    for (let x = building.gx - 1; x <= building.gx + building.w; x++) {
        for (let z = building.gz - 1; z <= building.gz + building.h; z++) {
            const isCorner = (x < building.gx || x >= building.gx + building.w) &&
                             (z < building.gz || z >= building.gz + building.h);
            if (isCorner) continue;

            if (x >= 0 && x < MAX_GRID && z >= 0 && z < MAX_GRID) {
                const cell = state.gridData[x][z];
                if (cell && cell.type === 'road') {
                    roads.push({ gx: x, gz: z });
                }
            }
        }
    }
    return roads;
}

export function findRoadPathToHall(sourceBuilding) {
    const startRoads = getAdjacentRoads(sourceBuilding);
    if (startRoads.length === 0) return null;

    const halls = state.buildingsList.filter(b => b.type === 'hall' && !b.isBroken);
    if (halls.length === 0) return null;

    const goalKeys = new Set();
    halls.forEach(hall => {
        getAdjacentRoads(hall).forEach(r => goalKeys.add(`${r.gx},${r.gz}`));
    });
    if (goalKeys.size === 0) return null;

    const queue = [];
    const parent = new Map();

    startRoads.forEach(r => {
        const key = `${r.gx},${r.gz}`;
        if (!parent.has(key)) {
            parent.set(key, null);
            queue.push(r);
        }
    });

    const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];

    while (queue.length > 0) {
        const cur = queue.shift();
        const curKey = `${cur.gx},${cur.gz}`;

        if (goalKeys.has(curKey)) {
            const path = [];
            let trace = curKey;
            while (trace) {
                const [px, pz] = trace.split(',').map(Number);
                path.unshift(gridToWorld(px, pz, 1, 1));
                trace = parent.get(trace);
            }
            return path;
        }

        for (let i = 0; i < dirs.length; i++) {
            const nx = cur.gx + dirs[i][0];
            const nz = cur.gz + dirs[i][1];
            if (nx < 0 || nx >= MAX_GRID || nz < 0 || nz >= MAX_GRID) continue;

            const cell = state.gridData[nx][nz];
            if (cell && cell.type === 'road') {
                const nKey = `${nx},${nz}`;
                if (!parent.has(nKey)) {
                    parent.set(nKey, curKey);
                    queue.push({ gx: nx, gz: nz });
                }
            }
        }
    }
    return null;
}

export function spawnResourceCart(sourceBuilding, resType, amount) {
    const path = findRoadPathToHall(sourceBuilding);
    if (!path || path.length === 0) return false;

    const activeFromThis = carts.filter(c => c.sourceId === sourceBuilding).length;
    if (activeFromThis >= 2) return false;

    const mesh = createHorseCartMesh(resType);
    mesh.position.set(path[0].x, 0.05, path[0].z);
    scene.add(mesh);

    carts.push({
        mesh,
        sourceId: sourceBuilding,
        resType,
        amount,
        path,
        stepIdx: 1,
        speed: 4.8,
        gaitPhase: Math.random() * Math.PI * 2
    });
    return true;
}

export function updateTransport(dt) {
    for (let i = carts.length - 1; i >= 0; i--) {
        const cart = carts[i];

        if (cart.stepIdx >= cart.path.length) {
            const targetRes = cart.resType === 'bread' ? 'gold' : cart.resType;
            state.resources[targetRes] += cart.amount;
            updateResourceUI();
            scene.remove(cart.mesh);
            carts.splice(i, 1);
            continue;
        }

        const target = cart.path[cart.stepIdx];
        const dx = target.x - cart.mesh.position.x;
        const dz = target.z - cart.mesh.position.z;
        const dist = Math.hypot(dx, dz);

        if (dist < 0.15) {
            cart.stepIdx += 1;
        } else {
            const move = Math.min(dist, cart.speed * dt);
            cart.mesh.position.x += (dx / dist) * move;
            cart.mesh.position.z += (dz / dist) * move;
            cart.mesh.rotation.y = Math.atan2(dx, dz);

            const { leftWheel, rightWheel, legs } = cart.mesh.userData;
            leftWheel.rotation.x += move * 4.5;
            rightWheel.rotation.x += move * 4.5;

            cart.gaitPhase += dt * 14;
            const swing = Math.sin(cart.gaitPhase) * 0.42;
            legs[0].rotation.x = swing;
            legs[1].rotation.x = swing;
            legs[2].rotation.x = -swing;
            legs[3].rotation.x = -swing;
        }
    }
}
