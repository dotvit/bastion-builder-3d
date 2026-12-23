import * as THREE from 'three';
import { MAX_GRID } from './config.js';
import { state, gridToWorld } from './state.js';
import { scene } from './scene.js';
import { updateResourceUI } from './ui.js';

const activeCarts = [];

const CART_BODY_MAT = new THREE.MeshLambertMaterial({ color: 0x6d4c41 });
const CARGO_MATS = {
    gold:  new THREE.MeshLambertMaterial({ color: 0xffd54f }),
    wood:  new THREE.MeshLambertMaterial({ color: 0x8d6e63 }),
    stone: new THREE.MeshLambertMaterial({ color: 0xb0bec5 })
};

const CART_GEO = new THREE.BoxGeometry(0.7, 0.35, 0.5);
const CARGO_GEO = new THREE.BoxGeometry(0.45, 0.3, 0.35);

function createCartMesh(resType) {
    const group = new THREE.Group();
    const body = new THREE.Mesh(CART_GEO, CART_BODY_MAT);
    body.position.y = 0.25;
    body.castShadow = true;

    const cargo = new THREE.Mesh(CARGO_GEO, CARGO_MATS[resType] || CARGO_MATS.gold);
    cargo.position.y = 0.5;
    cargo.castShadow = true;

    group.add(body, cargo);
    return group;
}

function getAdjacentRoadCells(building) {
    const roads = [];
    for (let x = building.gx - 1; x <= building.gx + building.w; x++) {
        for (let z = building.gz - 1; z <= building.gz + building.h; z++) {
            // Исключаем диагональные углы — дорога должна примыкать стороной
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

// Поиск кратчайшего маршрута по дорогам от здания до ближайшей работающей Ратуши
export function findRoadPathToHall(building) {
    const startRoads = getAdjacentRoadCells(building);
    if (startRoads.length === 0) return null;

    const halls = state.buildingsList.filter(b => b.type === 'hall' && !b.isBroken);
    if (halls.length === 0) return null;

    const goalSet = new Set();
    halls.forEach(hall => {
        getAdjacentRoadCells(hall).forEach(r => goalSet.add(`${r.gx},${r.gz}`));
    });
    if (goalSet.size === 0) return null;

    const queue = [];
    const cameFrom = new Map();

    startRoads.forEach(r => {
        const key = `${r.gx},${r.gz}`;
        queue.push(r);
        cameFrom.set(key, null);
    });

    const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    let foundKey = null;

    while (queue.length > 0) {
        const cur = queue.shift();
        const curKey = `${cur.gx},${cur.gz}`;

        if (goalSet.has(curKey)) {
            foundKey = curKey;
            break;
        }

        for (let i = 0; i < dirs.length; i++) {
            const nx = cur.gx + dirs[i][0];
            const nz = cur.gz + dirs[i][1];
            if (nx < 0 || nx >= MAX_GRID || nz < 0 || nz >= MAX_GRID) continue;

            const nKey = `${nx},${nz}`;
            if (cameFrom.has(nKey)) continue;

            const cell = state.gridData[nx][nz];
            if (cell && cell.type === 'road') {
                cameFrom.set(nKey, curKey);
                queue.push({ gx: nx, gz: nz });
            }
        }
    }

    if (!foundKey) return null;

    const waypoints = [];
    let stepKey = foundKey;
    while (stepKey) {
        const [gx, gz] = stepKey.split(',').map(Number);
        const pos = gridToWorld(gx, gz, 1, 1);
        waypoints.unshift(new THREE.Vector3(pos.x, 0.1, pos.z));
        stepKey = cameFrom.get(stepKey);
    }

    return waypoints;
}

export function spawnResourceCart(building, resType, amount) {
    const path = findRoadPathToHall(building);
    if (!path || path.length === 0) return false;

    const mesh = createCartMesh(resType);
    mesh.position.copy(path[0]);
    scene.add(mesh);

    activeCarts.push({
        mesh,
        path,
        targetIdx: 1,
        resType,
        amount,
        speed: 6.5
    });
    return true;
}

export function updateTransport(dt) {
    for (let i = activeCarts.length - 1; i >= 0; i--) {
        const cart = activeCarts[i];

        if (cart.targetIdx >= cart.path.length) {
            state.resources[cart.resType] += cart.amount;
            updateResourceUI();
            scene.remove(cart.mesh);
            activeCarts.splice(i, 1);
            continue;
        }

        const target = cart.path[cart.targetIdx];
        const dx = target.x - cart.mesh.position.x;
        const dz = target.z - cart.mesh.position.z;
        const dist = Math.hypot(dx, dz);

        if (dist < 0.25) {
            cart.mesh.position.copy(target);
            cart.targetIdx += 1;
        } else {
            cart.mesh.position.x += (dx / dist) * cart.speed * dt;
            cart.mesh.position.z += (dz / dist) * cart.speed * dt;
            cart.mesh.rotation.y = Math.atan2(dx, dz);
        }
    }
}
