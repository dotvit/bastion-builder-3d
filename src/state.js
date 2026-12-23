import { MAX_GRID, CELL_SIZE, INITIAL_UNLOCKED_RADIUS, BUILDING_CONFIG } from './config.js';

export const state = {
    unlockedRadius: INITIAL_UNLOCKED_RADIUS,
    resources: {
        gold: 350,
        wood: 250,
        stone: 120,
        civilians: 0,
        maxHousing: 0,
        freeCivilians: 0,
        soldiers: 0,
        maxArmyQuota: 0,
        freeSoldiers: 0
    },
    autoRecruitEnabled: false,
    gridData: Array.from({ length: MAX_GRID }, () => Array(MAX_GRID).fill(null)),
    buildingsList: [],
    currentTool: { type: 'select', w: 1, h: 1 },
    selectedBuilding: null
};

export const totalWorldSize = MAX_GRID * CELL_SIZE;

export function worldToGrid(x, z) {
    return {
        gx: Math.floor((x + totalWorldSize / 2) / CELL_SIZE),
        gz: Math.floor((z + totalWorldSize / 2) / CELL_SIZE)
    };
}

export function gridToWorld(gx, gz, w, h) {
    const startX = -totalWorldSize / 2 + gx * CELL_SIZE;
    const startZ = -totalWorldSize / 2 + gz * CELL_SIZE;
    return {
        x: startX + (w * CELL_SIZE) / 2,
        z: startZ + (h * CELL_SIZE) / 2
    };
}

export function hasEnoughResources(cost) {
    return state.resources.gold >= cost.gold &&
           state.resources.wood >= cost.wood &&
           state.resources.stone >= cost.stone;
}

export function getUpgradeCost(building) {
    const base = BUILDING_CONFIG[building.type].cost;
    const factor = Math.pow(1.15, building.level - 1);
    return {
        gold: Math.ceil(base.gold * factor),
        wood: Math.ceil(base.wood * factor),
        stone: Math.ceil(base.stone * factor)
    };
}

export function getBuildingMaxHp(b) {
    const cfg = BUILDING_CONFIG[b.type];
    const mult = b.type === 'wall' ? (1 + (b.level - 1) * 0.35) : (1 + (b.level - 1) * 0.25);
    return Math.round(cfg.baseHp * mult);
}
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { MAX_GRID, SECTOR_SIZE, CELL_SIZE } from './config.js';
import { state, totalWorldSize } from './state.js';

export const scene = new THREE.Scene();
scene.background = new THREE.Color(0x87ceeb);
scene.fog = new THREE.Fog(0x87ceeb, 50, 150);

export const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 500);
camera.position.set(28, 34, 28);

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
controls.maxDistance = 90;
controls.mouseButtons = {
    LEFT: THREE.MOUSE.PAN,
    MIDDLE: THREE.MOUSE.DOLLY,
    RIGHT: THREE.MOUSE.ROTATE
};

renderer.domElement.addEventListener('contextmenu', (e) => e.preventDefault());

const ambientLight = new THREE.AmbientLight(0xffffff, 0.6);
scene.add(ambientLight);

const dirLight = new THREE.DirectionalLight(0xffffff, 1.2);
dirLight.position.set(35, 60, 25);
dirLight.castShadow = true;
dirLight.shadow.mapSize.set(1024, 1024);
scene.add(dirLight);

export const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(totalWorldSize, totalWorldSize),
    new THREE.MeshLambertMaterial({ color: 0x7cb342 })
);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

// Мелкая сетка отдельных клеток (48x48)
const cellGrid = new THREE.GridHelper(totalWorldSize, MAX_GRID, 0x689f38, 0x689f38);
cellGrid.position.y = 0.01;
scene.add(cellGrid);

// Крупная сетка кварталов 12x12 (4x4 сектора)
const sectorCount = MAX_GRID / SECTOR_SIZE;
const sectorGrid = new THREE.GridHelper(totalWorldSize, sectorCount, 0x33691e, 0x33691e);
sectorGrid.position.y = 0.025;
scene.add(sectorGrid);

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
import * as THREE from 'three';
import { CELL_SIZE } from './config.js';
import { state, gridToWorld } from './state.js';
import { scene } from './scene.js';

const MAT = {
    trunk:       new THREE.MeshLambertMaterial({ color: 0x5d4037 }),
    crown:       new THREE.MeshLambertMaterial({ color: 0x2e7d32 }),
    rock:        new THREE.MeshLambertMaterial({ color: 0x757575 }),
    road:        new THREE.MeshLambertMaterial({ color: 0x78909c }),
    wall:        new THREE.MeshLambertMaterial({ color: 0x9e9e9e }),
    towerBase:   new THREE.MeshLambertMaterial({ color: 0x78909c }),
    towerTop:    new THREE.MeshLambertMaterial({ color: 0xc62828 }),
    barracksB:   new THREE.MeshLambertMaterial({ color: 0xb71c1c }),
    barracksR:   new THREE.MeshLambertMaterial({ color: 0x455a64 }),
    houseW:      new THREE.MeshLambertMaterial({ color: 0xfff3e0 }),
    houseR:      new THREE.MeshLambertMaterial({ color: 0xe53935 }),
    farmField:   new THREE.MeshLambertMaterial({ color: 0xfdd835 }),
    farmBarn:    new THREE.MeshLambertMaterial({ color: 0xd84315 }),
    marketRoof:  new THREE.MeshLambertMaterial({ color: 0xff8f00 }),
    marketTent:  new THREE.MeshLambertMaterial({ color: 0x00897b }),
    sawmillB:    new THREE.MeshLambertMaterial({ color: 0x8d6e63 }),
    sawmillR:    new THREE.MeshLambertMaterial({ color: 0xd84315 }),
    quarryB:     new THREE.MeshLambertMaterial({ color: 0x90a4ae }),
    quarryC:     new THREE.MeshLambertMaterial({ color: 0xffb300 }),
    hallB:       new THREE.MeshLambertMaterial({ color: 0xffe082 }),
    hallT:       new THREE.MeshLambertMaterial({ color: 0x1e88e5 }),
    lairBase:    new THREE.MeshLambertMaterial({ color: 0x263238 }),
    lairCrystal: new THREE.MeshBasicMaterial({ color: 0xd500f9 }),
    monumentSt:  new THREE.MeshLambertMaterial({ color: 0xeceff1 }),
    monumentGd:  new THREE.MeshLambertMaterial({ color: 0xffd54f }),
    windowOff:   new THREE.MeshBasicMaterial({ color: 0x37474f }),
    windowOn:    new THREE.MeshBasicMaterial({ color: 0xffeb3b })
};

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

export function createResourceMesh(resType) {
    const group = new THREE.Group();
    if (resType === 'forest') {
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.2, 0.8), MAT.trunk);
        trunk.position.y = 0.4;
        const crown = new THREE.Mesh(new THREE.ConeGeometry(0.75, 2.2, 6), MAT.crown);
        crown.position.y = 1.7;
        crown.castShadow = true;
        group.add(trunk, crown);
    } else if (resType === 'rock') {
        const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.85, 0), MAT.rock);
        rock.position.y = 0.55;
        rock.scale.set(1.1, 0.75, 1.0);
        rock.castShadow = true;
        group.add(rock);
    }
    return group;
}

export function generateMapResources() {
    const clusters = [
        // В стартовых кварталах 24x24 (индексы 12..35)
        { type: 'forest', cells: [[14, 15], [15, 15], [14, 16], [15, 16]] },
        { type: 'forest', cells: [[31, 30], [32, 30], [31, 31], [32, 31]] },
        { type: 'rock',   cells: [[15, 31], [16, 31], [15, 32]] },
        { type: 'rock',   cells: [[30, 14], [31, 14]] },
        // Во внешних кварталах 48x48 (индексы 2..11 и 36..45)
        { type: 'forest', cells: [[5, 22], [6, 22], [5, 23], [6, 23], [7, 23]] },
        { type: 'rock',   cells: [[40, 24], [41, 24], [40, 25], [41, 25]] },
        { type: 'rock',   cells: [[23, 5], [24, 5], [25, 5], [24, 6]] },
        { type: 'forest', cells: [[22, 41], [23, 41], [24, 41], [23, 42]] }
    ];

    clusters.forEach(cluster => {
        cluster.cells.forEach(([gx, gz]) => {
            if (state.gridData[gx][gz] === null) {
                const mesh = createResourceMesh(cluster.type);
                const pos = gridToWorld(gx, gz, 1, 1);
                mesh.position.set(pos.x, 0, pos.z);
                scene.add(mesh);
                state.gridData[gx][gz] = { isResource: true, type: cluster.type, gx, gz, w: 1, h: 1, mesh };
            }
        });
    });
}
