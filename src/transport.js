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
const MANE_MAT  = new THREE.MeshLambertMaterial({ color: 0x212121 });
const CART_WOOD = new THREE.MeshLambertMaterial({ color: 0x8d6e63 });
const CART_DARK = new THREE.MeshLambertMaterial({ color: 0x4e342e });
const WHEEL_MAT = new THREE.MeshLambertMaterial({ color: 0x3e2723 });
const GOLD_MAT  = new THREE.MeshLambertMaterial({ color: 0xffca28 });
const LOG_MAT   = new THREE.MeshLambertMaterial({ color: 0x5d4037 });
const STONE_MAT = new THREE.MeshLambertMaterial({ color: 0xb0bec5 });
const WHEAT_MAT = new THREE.MeshLambertMaterial({ color: 0xfdd835 });
const FLOUR_MAT = new THREE.MeshLambertMaterial({ color: 0xf5f5f5 });

function createHorseCartMesh(resType) {
    const group = new THREE.Group();

    const bed = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.12, 0.68), CART_WOOD);
    bed.position.set(0, 0.24, -0.34);
    bed.castShadow = true;

    const sideGeo = new THREE.BoxGeometry(0.05, 0.17, 0.68);
    const leftSide = new THREE.Mesh(sideGeo, CART_DARK);
    leftSide.position.set(-0.24, 0.35, -0.34);
    const rightSide = new THREE.Mesh(sideGeo, CART_DARK);
    rightSide.position.set(0.24, 0.35, -0.34);

    const backBoard = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.17, 0.05), CART_DARK);
    backBoard.position.set(0, 0.35, -0.66);

    const wheelGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.05, 12);
    wheelGeo.rotateZ(Math.PI / 2);
    const leftWheel = new THREE.Mesh(wheelGeo, WHEEL_MAT);
    leftWheel.position.set(-0.29, 0.18, -0.34);
    const rightWheel = new THREE.Mesh(wheelGeo, WHEEL_MAT);
    rightWheel.position.set(0.29, 0.18, -0.34);

    const shaftGeo = new THREE.BoxGeometry(0.035, 0.035, 0.6);
    const leftShaft = new THREE.Mesh(shaftGeo, CART_DARK);
    leftShaft.position.set(-0.16, 0.29, 0.2);
    const rightShaft = new THREE.Mesh(shaftGeo, CART_DARK);
    rightShaft.position.set(0.16, 0.29, 0.2);

    group.add(bed, leftSide, rightSide, backBoard, leftWheel, rightWheel, leftShaft, rightShaft);

    // Отдельная группа груза в кузове — скрывается на обратном пути
    const cargoGroup = new THREE.Group();
    if (resType === 'wood') {
        const logGeo = new THREE.CylinderGeometry(0.07, 0.07, 0.6, 7);
        logGeo.rotateX(Math.PI / 2);
        [[-0.09, 0.35], [0.09, 0.35], [0, 0.46]].forEach(([lx, ly]) => {
            const log = new THREE.Mesh(logGeo, LOG_MAT);
            log.position.set(lx, ly, -0.34);
            cargoGroup.add(log);
        });
    } else if (resType === 'stone') {
        const blockGeo = new THREE.BoxGeometry(0.2, 0.16, 0.24);
        [[-0.11, 0.37, -0.22], [0.11, 0.37, -0.22], [0, 0.37, -0.46], [0, 0.52, -0.32]].forEach(([bx, by, bz]) => {
            const blk = new THREE.Mesh(blockGeo, STONE_MAT);
            blk.position.set(bx, by, bz);
            cargoGroup.add(blk);
        });
    } else if (resType === 'wheat') {
        const sheafGeo = new THREE.CylinderGeometry(0.08, 0.09, 0.58, 7);
        sheafGeo.rotateX(Math.PI / 2);
        [[-0.1, 0.36], [0.1, 0.36], [0, 0.48]].forEach(([sx, sy]) => {
            const sheaf = new THREE.Mesh(sheafGeo, WHEAT_MAT);
            sheaf.position.set(sx, sy, -0.34);
            cargoGroup.add(sheaf);
        });
    } else if (resType === 'flour') {
        const sackGeo = new THREE.DodecahedronGeometry(0.13, 0);
        [[-0.1, 0.36, -0.22], [0.1, 0.36, -0.22], [-0.09, 0.36, -0.46], [0.09, 0.36, -0.46], [0, 0.49, -0.34]].forEach(([fx, fy, fz]) => {
            const sack = new THREE.Mesh(sackGeo, FLOUR_MAT);
            sack.position.set(fx, fy, fz);
            cargoGroup.add(sack);
        });
    } else if (resType === 'bread') {
        const basket = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.15, 0.46), CART_WOOD);
        basket.position.set(0, 0.34, -0.34);
        const loaf1 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.1, 0), GOLD_MAT);
        loaf1.position.set(-0.07, 0.43, -0.26);
        const loaf2 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.1, 0), GOLD_MAT);
        loaf2.position.set(0.08, 0.43, -0.4);
        cargoGroup.add(basket, loaf1, loaf2);
    } else {
        const chest = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.22, 0.4), GOLD_MAT);
        chest.position.set(0, 0.39, -0.34);
        cargoGroup.add(chest);
    }
    group.add(cargoGroup);

    const coatMat = HORSE_COATS[Math.floor(Math.random() * HORSE_COATS.length)];
    const horseBody = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.26, 0.54), coatMat);
    horseBody.position.set(0, 0.42, 0.38);
    horseBody.castShadow = true;

    const neck = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.32, 0.16), coatMat);
    neck.position.set(0, 0.61, 0.62);
    neck.rotation.x = 0.42;

    const head = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.15, 0.26), coatMat);
    head.position.set(0, 0.74, 0.74);
    head.rotation.x = 0.25;

    const mane = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.3, 0.07), MANE_MAT);
    mane.position.set(0, 0.65, 0.56);
    mane.rotation.x = 0.42;

    const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.045, 0.32, 6), MANE_MAT);
    tail.position.set(0, 0.36, 0.09);
    tail.rotation.x = -0.3;

    const legGeo = new THREE.BoxGeometry(0.06, 0.3, 0.06);
    const fl = new THREE.Mesh(legGeo, coatMat);
    fl.position.set(-0.08, 0.15, 0.57);
    const fr = new THREE.Mesh(legGeo, coatMat);
    fr.position.set(0.08, 0.15, 0.57);
    const bl = new THREE.Mesh(legGeo, coatMat);
    bl.position.set(-0.08, 0.15, 0.2);
    const br = new THREE.Mesh(legGeo, coatMat);
    br.position.set(0.08, 0.15, 0.2);

    group.add(horseBody, neck, head, mane, tail, fl, fr, bl, br);
    group.userData = { leftWheel, rightWheel, legs: [fl, br, fr, bl], cargoGroup };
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

export function findRoadPathToTargets(sourceBuilding, targetBuildings) {
    if (!targetBuildings || targetBuildings.length === 0) return null;
    const startRoads = getAdjacentRoads(sourceBuilding);
    if (startRoads.length === 0) return null;

    const goalMap = new Map();
    targetBuildings.forEach(tb => {
        getAdjacentRoads(tb).forEach(r => {
            const key = `${r.gx},${r.gz}`;
            if (!goalMap.has(key)) goalMap.set(key, tb);
        });
    });
    if (goalMap.size === 0) return null;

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

        if (goalMap.has(curKey)) {
            const path = [];
            let trace = curKey;
            while (trace) {
                const [px, pz] = trace.split(',').map(Number);
                path.unshift(gridToWorld(px, pz, 1, 1));
                trace = parent.get(trace);
            }
            return { path, targetBuilding: goalMap.get(curKey) };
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

export function getStorageBuildings() {
    const warehouses = state.buildingsList.filter(b => b.type === 'warehouse' && !b.isBroken);
    if (warehouses.length > 0) return warehouses;
    return state.buildingsList.filter(b => b.type === 'hall' && !b.isBroken);
}

export function findRoadPathToHall(sourceBuilding) {
    const res = findRoadPathToTargets(sourceBuilding, getStorageBuildings());
    return res ? res.path : null;
}
function getRightLanePos(path, idx) {
    const cur = path[idx];
    const refA = idx > 0 ? path[idx - 1] : cur;
    const refB = idx < path.length - 1 ? path[idx + 1] : cur;
    const dx = refB.x - refA.x;
    const dz = refB.z - refA.z;
    const len = Math.hypot(dx, dz);
    if (len < 0.01) return { x: cur.x, z: cur.z };

    const sideX = -(dz / len) * 0.30;
    const sideZ = (dx / len) * 0.30;
    return { x: cur.x + sideX, z: cur.z + sideZ };
}

export function spawnResourceCart(sourceBuilding, resType, amount, customTargets = null) {
    // Пока собственная упряжка здания в рейсе (туда или обратно) — новую не выпускаем, груз копится на дворе
    const hasBusyCart = carts.some(c => c.sourceId === sourceBuilding);
    if (hasBusyCart) return false;

    const targets = customTargets || getStorageBuildings();
    const route = findRoadPathToTargets(sourceBuilding, targets);
    if (!route || route.path.length === 0) return false;

    const mesh = createHorseCartMesh(resType);
    const startPt = getRightLanePos(route.path, 0);
    mesh.position.set(startPt.x, 0.05, startPt.z);
    scene.add(mesh);

    carts.push({
        mesh,
        sourceId: sourceBuilding,
        targetBuilding: route.targetBuilding,
        resType,
        amount,
        path: route.path,
        stepIdx: 1,
        returning: false,
        speed: 2.4,
        gaitPhase: Math.random() * Math.PI * 2
    });
    return true;
}

export function updateTransport(dt) {
    for (let i = carts.length - 1; i >= 0; i--) {
        const cart = carts[i];

        if (cart.stepIdx >= cart.path.length) {
            if (!cart.returning) {
                // Приехали на склад/получателю: выгружаем весь накопленный груз
                const tb = cart.targetBuilding;
                if (cart.resType === 'wheat' && tb && !tb.isBroken) {
                    tb.localWheat = (tb.localWheat || 0) + cart.amount;
                } else if (cart.resType === 'flour' && tb && !tb.isBroken) {
                    tb.localFlour = (tb.localFlour || 0) + cart.amount;
                } else {
                    const targetRes = cart.resType === 'bread' ? 'gold' : cart.resType;
                    state.resources[targetRes] += cart.amount;
                }
                updateResourceUI();

                // Разворачиваемся и едем пустыми обратно на родное производство
                cart.returning = true;
                cart.path = cart.path.slice().reverse();
                cart.stepIdx = 1;
                if (cart.mesh.userData.cargoGroup) {
                    cart.mesh.userData.cargoGroup.visible = false;
                }
                continue;
            }

            // Вернулись пустыми на родной двор — теперь можно брать следующую партию
            scene.remove(cart.mesh);
            carts.splice(i, 1);
            continue;
        }

        const target = getRightLanePos(cart.path, cart.stepIdx);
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

            cart.gaitPhase += dt * 8;
            const swing = Math.sin(cart.gaitPhase) * 0.42;
            legs[0].rotation.x = swing;
            legs[1].rotation.x = swing;
            legs[2].rotation.x = -swing;
            legs[3].rotation.x = -swing;
        }
    }
}
