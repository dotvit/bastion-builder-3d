import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

// --- НАСТРОЙКИ СЕТКИ И ЭКОНОМИКИ ---
const MAX_GRID = 40;
const CELL_SIZE = 2;
let unlockedRadius = 10;

const resources = {
    gold: 200,
    wood: 150,
    stone: 50,
    population: 0,
    maxPopulation: 0,
    freeWorkers: 0
};

const BUILDING_CONFIG = {
    road:    { name: 'Дорога',      cost: { gold: 5, wood: 0, stone: 0 },    income: {} },
    hall:    { name: 'Ратуша',      cost: { gold: 100, wood: 50, stone: 25 }, income: { gold: 5 }, baseHousing: 4, housingPerLvl: 2 },
    house:   { name: 'Жилой дом',   cost: { gold: 20, wood: 15, stone: 0 },  income: { gold: 2 }, baseHousing: 4, housingPerLvl: 2 },
    sawmill: { name: 'Лесопилка',   cost: { gold: 30, wood: 10, stone: 0 },  income: { wood: 3 }, reqResource: 'forest', baseWorkers: 2, workersPerLvl: 1 },
    quarry:  { name: 'Каменоломня', cost: { gold: 40, wood: 30, stone: 0 },  income: { stone: 2 }, reqResource: 'rock',   baseWorkers: 2, workersPerLvl: 1 }
};

const gridData = Array.from({ length: MAX_GRID }, () => Array(MAX_GRID).fill(null));
const buildingsList = [];
let currentTool = { type: 'select', w: 1, h: 1 };
let selectedBuilding = null;

function getBuildingHousing(b) {
    const cfg = BUILDING_CONFIG[b.type];
    if (!cfg.baseHousing) return 0;
    return cfg.baseHousing + (b.level - 1) * cfg.housingPerLvl;
}

function getBuildingRequiredWorkers(b) {
    const cfg = BUILDING_CONFIG[b.type];
    if (!cfg.baseWorkers) return 0;
    return cfg.baseWorkers + (b.level - 1) * cfg.workersPerLvl;
}

function recalculatePopulation() {
    let totalHousing = 0;
    buildingsList.forEach(b => {
        totalHousing += getBuildingHousing(b);
    });
    resources.maxPopulation = totalHousing;
    if (resources.population > resources.maxPopulation) {
        resources.population = resources.maxPopulation;
    }

    let remainingPeople = resources.population;
    buildingsList.forEach(b => {
        const needed = getBuildingRequiredWorkers(b);
        if (needed > 0) {
            const assigned = Math.min(remainingPeople, needed);
            b.assignedWorkers = assigned;
            remainingPeople -= assigned;
        } else {
            b.assignedWorkers = 0;
        }
    });
    resources.freeWorkers = remainingPeople;
}

function updateResourceUI() {
    recalculatePopulation();
    document.getElementById('res-gold').innerText = Math.floor(resources.gold);
    document.getElementById('res-wood').innerText = Math.floor(resources.wood);
    document.getElementById('res-stone').innerText = Math.floor(resources.stone);
    document.getElementById('res-free-pop').innerText = resources.freeWorkers;
    document.getElementById('res-pop').innerText = resources.population;
    document.getElementById('res-max-pop').innerText = resources.maxPopulation;
}
updateResourceUI();

// --- ИНИЦИАЛИЗАЦИЯ СЦЕНЫ И КАМЕРЫ ---
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x87ceeb);
scene.fog = new THREE.Fog(0x87ceeb, 40, 120);

const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 500);
camera.position.set(25, 30, 25);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
document.body.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);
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
dirLight.shadow.mapSize.set(2048, 2048);
scene.add(dirLight);

// --- СОЗДАНИЕ ЗЕМЛИ И СЕТКИ ---
const totalWorldSize = MAX_GRID * CELL_SIZE;

const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(totalWorldSize, totalWorldSize),
    new THREE.MeshLambertMaterial({ color: 0x7cb342 })
);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

const gridHelper = new THREE.GridHelper(totalWorldSize, MAX_GRID, 0x558b2f, 0x689f38);
gridHelper.position.y = 0.01;
scene.add(gridHelper);

let borderLine;
function updateUnlockedBorder() {
    if (borderLine) scene.remove(borderLine);
    const size = unlockedRadius * 2 * CELL_SIZE;
    const geo = new THREE.EdgesGeometry(new THREE.BoxGeometry(size, 0.2, size));
    const mat = new THREE.LineBasicMaterial({ color: 0xffeb3b });
    borderLine = new THREE.LineSegments(geo, mat);
    borderLine.position.y = 0.1;
    scene.add(borderLine);

    document.getElementById('zone-size').innerText = `${unlockedRadius * 2}x${unlockedRadius * 2}`;
}
updateUnlockedBorder();

function gridToWorld(gx, gz, w, h) {
    const startX = -totalWorldSize / 2 + gx * CELL_SIZE;
    const startZ = -totalWorldSize / 2 + gz * CELL_SIZE;
    return {
        x: startX + (w * CELL_SIZE) / 2,
        z: startZ + (h * CELL_SIZE) / 2
    };
}

// --- ГЕНЕРАЦИЯ ЗАЛЕЖЕЙ (ЛЕС И КАМНИ) ---
function createResourceMesh(resType) {
    const group = new THREE.Group();
    if (resType === 'forest') {
        const trunk = new THREE.Mesh(
            new THREE.CylinderGeometry(0.15, 0.2, 0.8),
            new THREE.MeshLambertMaterial({ color: 0x5d4037 })
        );
        trunk.position.y = 0.4;
        const crown = new THREE.Mesh(
            new THREE.ConeGeometry(0.75, 2.2, 6),
            new THREE.MeshLambertMaterial({ color: 0x2e7d32 })
        );
        crown.position.y = 1.7;
        crown.castShadow = true;
        group.add(trunk, crown);
    } else if (resType === 'rock') {
        const rock = new THREE.Mesh(
            new THREE.DodecahedronGeometry(0.85, 0),
            new THREE.MeshLambertMaterial({ color: 0x757575 })
        );
        rock.position.y = 0.55;
        rock.scale.set(1.1, 0.75, 1.0);
        rock.castShadow = true;
        group.add(rock);
    }
    return group;
}

function generateMapResources() {
    const clusters = [
        { type: 'forest', cells: [[12, 12], [13, 12], [12, 13], [13, 13]] },
        { type: 'forest', cells: [[26, 25], [27, 25], [26, 26], [27, 26]] },
        { type: 'rock',   cells: [[13, 25], [14, 25], [13, 26]] },
        { type: 'rock',   cells: [[25, 13], [26, 13]] },
        { type: 'forest', cells: [[5, 18], [6, 18], [5, 19], [6, 19], [7, 19]] },
        { type: 'rock',   cells: [[33, 20], [34, 20], [33, 21], [34, 21]] },
        { type: 'rock',   cells: [[19, 5], [20, 5], [21, 5], [20, 6]] },
        { type: 'forest', cells: [[18, 34], [19, 34], [20, 34], [19, 35]] }
    ];

    clusters.forEach(cluster => {
        cluster.cells.forEach(([gx, gz]) => {
            if (gridData[gx][gz] === null) {
                const mesh = createResourceMesh(cluster.type);
                const pos = gridToWorld(gx, gz, 1, 1);
                mesh.position.set(pos.x, 0, pos.z);
                scene.add(mesh);
                gridData[gx][gz] = { isResource: true, type: cluster.type, gx, gz, w: 1, h: 1, mesh };
            }
        });
    });
}
generateMapResources();
// --- РАМКА ВЫДЕЛЕНИЯ И КАРТОЧКА ПРОКАЧКИ ---
let selectionBox = null;

function getUpgradeCost(building) {
    const base = BUILDING_CONFIG[building.type].cost;
    const factor = Math.pow(1.15, building.level - 1);
    return {
        gold: Math.ceil(base.gold * factor),
        wood: Math.ceil(base.wood * factor),
        stone: Math.ceil(base.stone * factor)
    };
}

function formatCostText(cost) {
    const parts = [];
    if (cost.gold > 0) parts.push(`${cost.gold}🪙`);
    if (cost.wood > 0) parts.push(`${cost.wood}🪵`);
    if (cost.stone > 0) parts.push(`${cost.stone}🪨`);
    return parts.join(' ');
}

function closeUpgradePanel() {
    selectedBuilding = null;
    document.getElementById('upgrade-panel').classList.add('hidden');
    if (selectionBox) {
        scene.remove(selectionBox);
        selectionBox = null;
    }
}

function openUpgradePanel(building) {
    selectedBuilding = building;
    recalculatePopulation();

    const cfg = BUILDING_CONFIG[building.type];
    document.getElementById('upgrade-panel').classList.remove('hidden');

    if (selectionBox) scene.remove(selectionBox);
    const boxW = building.w * CELL_SIZE;
    const boxD = building.h * CELL_SIZE;
    const geo = new THREE.EdgesGeometry(new THREE.BoxGeometry(boxW, 0.3, boxD));
    selectionBox = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: 0x00e5ff }));
    const worldPos = gridToWorld(building.gx, building.gz, building.w, building.h);
    selectionBox.position.set(worldPos.x, 0.15, worldPos.z);
    scene.add(selectionBox);

    const tier = Math.floor((building.level - 1) / 10) + 1;
    document.getElementById('upg-title').innerText = cfg.name;
    document.getElementById('upg-level').innerText = building.level;
    document.getElementById('upg-tier').innerText = `Эпоха ${tier}`;

    const workersEl = document.getElementById('upg-workers');
    const statEl = document.getElementById('upg-stat');
    const nextEl = document.getElementById('upg-next');

    const curMult = 1 + (building.level - 1) * 0.25;
    const nextMult = 1 + building.level * 0.25;

    if (cfg.baseHousing) {
        const curCap = getBuildingHousing(building);
        const nextCap = curCap + cfg.housingPerLvl;
        workersEl.innerText = `Жилых мест: ${curCap} чел. (след. ур: ${nextCap})`;
        workersEl.style.color = '#2e7d32';
        statEl.innerText = `Налог: +${(cfg.income.gold * curMult).toFixed(1)} 🪙/сек`;
        nextEl.innerText = `После апгрейда: +${(cfg.income.gold * nextMult).toFixed(1)} 🪙/сек`;
    } else if (cfg.baseWorkers) {
        const reqW = getBuildingRequiredWorkers(building);
        const curW = building.assignedWorkers || 0;
        const eff = reqW > 0 ? (curW / reqW) : 1;
        workersEl.innerText = curW < reqW
            ? `⚠️ Рабочие: ${curW}/${reqW} (не хватает людей!)`
            : `👷 Рабочие: ${curW}/${reqW} (100% штат)`;
        workersEl.style.color = curW < reqW ? '#d32f2f' : '#2e7d32';

        if (cfg.income.wood) {
            statEl.innerText = `Добыча: +${(cfg.income.wood * curMult * eff).toFixed(1)} 🪵/сек`;
            nextEl.innerText = `Макс. на след. ур: +${(cfg.income.wood * nextMult).toFixed(1)} 🪵/сек`;
        } else if (cfg.income.stone) {
            statEl.innerText = `Добыча: +${(cfg.income.stone * curMult * eff).toFixed(1)} 🪨/сек`;
            nextEl.innerText = `Макс. на след. ур: +${(cfg.income.stone * nextMult).toFixed(1)} 🪨/сек`;
        }
    } else {
        workersEl.innerText = 'Рабочие не требуются';
        workersEl.style.color = '#555';
        statEl.innerText = 'Инфраструктура города';
        nextEl.innerText = `Прочность: +${building.level * 25}%`;
    }

    const upgCost = getUpgradeCost(building);
    const upgBtn = document.getElementById('btn-upgrade');
    upgBtn.innerText = `Улучшить (${formatCostText(upgCost)})`;
    upgBtn.disabled = !hasEnoughResources(upgCost);
}

function applyBuildingVisualTier(building) {
    const tier = Math.floor((building.level - 1) / 10);
    const scaleBoost = 1 + Math.min(tier * 0.06, 0.35);
    building.mesh.scale.set(scaleBoost, scaleBoost, scaleBoost);

    const tierColors = [null, 0x90caf9, 0xce93d8, 0xffcc80, 0xfff59d];
    const tint = tierColors[Math.min(tier, tierColors.length - 1)];
    if (tint) {
        building.mesh.traverse(child => {
            if (child.isMesh && child.material) {
                child.material.emissive = new THREE.Color(tint);
                child.material.emissiveIntensity = 0.15;
            }
        });
    }
}

// --- КУРСОР ПРЕДПРОСМОТРА И ПРОВЕРКИ ---
const previewMat = new THREE.MeshBasicMaterial({ color: 0x00ff00, transparent: true, opacity: 0.5 });
const previewMesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), previewMat);
previewMesh.visible = false;
scene.add(previewMesh);

function updatePreviewGeometry() {
    if (currentTool.type === 'select') {
        previewMesh.visible = false;
        return;
    }
    closeUpgradePanel();
    previewMesh.geometry.dispose();
    const width = currentTool.w * CELL_SIZE;
    const depth = currentTool.h * CELL_SIZE;
    const height = currentTool.type === 'road' ? 0.2 : (currentTool.w * 1.5);
    previewMesh.geometry = new THREE.BoxGeometry(width - 0.1, height, depth - 0.1);
}

function resetToSelectTool() {
    currentTool = { type: 'select', w: 1, h: 1 };
    previewMesh.visible = false;
    document.querySelectorAll('.build-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.type === 'select');
    });
}

const raycaster = new THREE.Raycaster();
const mouse = new THREE.Vector2();
let hoverGridPos = null;
let downPos = { x: 0, y: 0 };

function worldToGrid(x, z) {
    const gx = Math.floor((x + totalWorldSize / 2) / CELL_SIZE);
    const gz = Math.floor((z + totalWorldSize / 2) / CELL_SIZE);
    return { gx, gz };
}

function hasAdjacentResource(gx, gz, w, h, resType) {
    for (let x = gx - 1; x <= gx + w; x++) {
        for (let z = gz - 1; z <= gz + h; z++) {
            if (x >= 0 && x < MAX_GRID && z >= 0 && z < MAX_GRID) {
                const cell = gridData[x][z];
                if (cell && cell.isResource && cell.type === resType) return true;
            }
        }
    }
    return false;
}

function hasEnoughResources(cost) {
    return resources.gold >= cost.gold &&
           resources.wood >= cost.wood &&
           resources.stone >= cost.stone;
}

function canBuild(gx, gz, w, h, type) {
    const cfg = BUILDING_CONFIG[type];
    if (!cfg || !hasEnoughResources(cfg.cost)) return false;

    const minIdx = (MAX_GRID / 2) - unlockedRadius;
    const maxIdx = (MAX_GRID / 2) + unlockedRadius;

    for (let x = gx; x < gx + w; x++) {
        for (let z = gz; z < gz + h; z++) {
            if (x < minIdx || x >= maxIdx || z < minIdx || z >= maxIdx) return false;
            if (gridData[x][z] !== null) return false;
        }
    }
    if (cfg.reqResource && !hasAdjacentResource(gx, gz, w, h, cfg.reqResource)) return false;
    return true;
}

function createBuildingMesh(type, w, h) {
    const width = w * CELL_SIZE - 0.15;
    const depth = h * CELL_SIZE - 0.15;
    const group = new THREE.Group();

    if (type === 'road') {
        const mesh = new THREE.Mesh(
            new THREE.BoxGeometry(w * CELL_SIZE, 0.1, h * CELL_SIZE),
            new THREE.MeshLambertMaterial({ color: 0x78909c })
        );
        mesh.position.y = 0.05;
        return mesh;
    }

    if (type === 'house') {
        const walls = new THREE.Mesh(
            new THREE.BoxGeometry(width, 2, depth),
            new THREE.MeshLambertMaterial({ color: 0xfff3e0 })
        );
        walls.position.y = 1;
        walls.castShadow = true;

        const roof = new THREE.Mesh(
            new THREE.ConeGeometry(width * 0.75, 1.5, 4),
            new THREE.MeshLambertMaterial({ color: 0xe53935 })
        );
        roof.position.y = 2.75;
        roof.rotation.y = Math.PI / 4;
        roof.castShadow = true;
        group.add(walls, roof);
    } else if (type === 'sawmill') {
        const base = new THREE.Mesh(
            new THREE.BoxGeometry(width, 1.4, depth),
            new THREE.MeshLambertMaterial({ color: 0x8d6e63 })
        );
        base.position.y = 0.7;
        base.castShadow = true;

        const roof = new THREE.Mesh(
            new THREE.BoxGeometry(width * 1.05, 0.4, depth * 0.7),
            new THREE.MeshLambertMaterial({ color: 0xd84315 })
        );
        roof.position.y = 1.6;
        group.add(base, roof);
    } else if (type === 'quarry') {
        const base = new THREE.Mesh(
            new THREE.BoxGeometry(width, 1.2, depth),
            new THREE.MeshLambertMaterial({ color: 0x90a4ae })
        );
        base.position.y = 0.6;
        base.castShadow = true;

        const crane = new THREE.Mesh(
            new THREE.BoxGeometry(0.4, 2.5, 0.4),
            new THREE.MeshLambertMaterial({ color: 0xffb300 })
        );
        crane.position.set(width * 0.25, 1.8, 0);
        group.add(base, crane);
    } else if (type === 'hall') {
        const base = new THREE.Mesh(
            new THREE.BoxGeometry(width, 3.5, depth),
            new THREE.MeshLambertMaterial({ color: 0xffe082 })
        );
        base.position.y = 1.75;
        base.castShadow = true;

        const tower = new THREE.Mesh(
            new THREE.BoxGeometry(width * 0.4, 3, depth * 0.4),
            new THREE.MeshLambertMaterial({ color: 0x1e88e5 })
        );
        tower.position.y = 4.5;
        tower.castShadow = true;
        group.add(base, tower);
    }
    return group;
}
// --- СОБЫТИЯ МЫШИ ---
window.addEventListener('pointermove', (e) => {
    mouse.x = (e.clientX / window.innerWidth) * 2 - 1;
    mouse.y = -(e.clientY / window.innerHeight) * 2 + 1;

    raycaster.setFromCamera(mouse, camera);
    const intersects = raycaster.intersectObject(ground);

    if (intersects.length > 0) {
        const pt = intersects[0].point;
        const { gx, gz } = worldToGrid(pt.x, pt.z);
        hoverGridPos = { gx, gz };

        if (currentTool.type === 'select') {
            previewMesh.visible = false;
            return;
        }

        const worldPos = gridToWorld(gx, gz, currentTool.w, currentTool.h);
        const height = currentTool.type === 'road' ? 0.2 : (currentTool.w * 1.5);

        previewMesh.visible = true;
        previewMesh.position.set(worldPos.x, height / 2, worldPos.z);

        if (currentTool.type === 'delete') {
            previewMat.color.setHex(0xff5252);
        } else {
            const valid = canBuild(gx, gz, currentTool.w, currentTool.h, currentTool.type);
            previewMat.color.setHex(valid ? 0x00e676 : 0xff1744);
        }
    } else {
        previewMesh.visible = false;
        hoverGridPos = null;
    }
});

window.addEventListener('pointerdown', (e) => {
    downPos = { x: e.clientX, y: e.clientY };
});

window.addEventListener('pointerup', (e) => {
    if (e.target.closest('#ui-top, #ui-bottom, #upgrade-panel')) return;

    const dist = Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y);
    if (dist > 5) return;

    if (e.button === 2) {
        if (currentTool.type !== 'select') resetToSelectTool();
        else closeUpgradePanel();
        return;
    }

    if (e.button !== 0 || !hoverGridPos) return;
    const { gx, gz } = hoverGridPos;

    if (currentTool.type === 'select') {
        if (gx >= 0 && gx < MAX_GRID && gz >= 0 && gz < MAX_GRID) {
            const target = gridData[gx][gz];
            if (target && !target.isResource) openUpgradePanel(target);
            else closeUpgradePanel();
        }
        return;
    }

    if (currentTool.type === 'delete') {
        if (gx >= 0 && gx < MAX_GRID && gz >= 0 && gz < MAX_GRID) {
            const target = gridData[gx][gz];
            if (target && !target.isResource) {
                if (selectedBuilding === target) closeUpgradePanel();
                scene.remove(target.mesh);
                const idx = buildingsList.indexOf(target);
                if (idx > -1) buildingsList.splice(idx, 1);

                const cost = BUILDING_CONFIG[target.type].cost;
                resources.gold += Math.floor(cost.gold * 0.5);
                resources.wood += Math.floor(cost.wood * 0.5);
                resources.stone += Math.floor(cost.stone * 0.5);
                updateResourceUI();

                for (let x = target.gx; x < target.gx + target.w; x++) {
                    for (let z = target.gz; z < target.gz + target.h; z++) {
                        gridData[x][z] = null;
                    }
                }
            }
        }
        return;
    }

    if (canBuild(gx, gz, currentTool.w, currentTool.h, currentTool.type)) {
        const cfg = BUILDING_CONFIG[currentTool.type];
        resources.gold -= cfg.cost.gold;
        resources.wood -= cfg.cost.wood;
        resources.stone -= cfg.cost.stone;

        const mesh = createBuildingMesh(currentTool.type, currentTool.w, currentTool.h);
        const worldPos = gridToWorld(gx, gz, currentTool.w, currentTool.h);
        mesh.position.set(worldPos.x, 0, worldPos.z);
        scene.add(mesh);

        const buildingObj = {
            type: currentTool.type,
            level: 1,
            assignedWorkers: 0,
            gx, gz,
            w: currentTool.w,
            h: currentTool.h,
            mesh
        };
        buildingsList.push(buildingObj);
        updateResourceUI();

        for (let x = gx; x < gx + currentTool.w; x++) {
            for (let z = gz; z < gz + currentTool.h; z++) {
                gridData[x][z] = buildingObj;
            }
        }
    }
});

// --- КНОПКИ КАРТОЧКИ ПРОКАЧКИ И ПАНЕЛЕЙ ---
document.getElementById('btn-close-upg').addEventListener('click', closeUpgradePanel);

document.getElementById('btn-upgrade').addEventListener('click', () => {
    if (!selectedBuilding) return;
    const cost = getUpgradeCost(selectedBuilding);
    if (!hasEnoughResources(cost)) return;

    resources.gold -= cost.gold;
    resources.wood -= cost.wood;
    resources.stone -= cost.stone;

    selectedBuilding.level += 1;
    applyBuildingVisualTier(selectedBuilding);
    updateResourceUI();
    openUpgradePanel(selectedBuilding);
});

document.querySelectorAll('.build-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        if (btn.classList.contains('active') && btn.dataset.type !== 'select') {
            resetToSelectTool();
            return;
        }
        document.querySelectorAll('.build-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        currentTool = {
            type: btn.dataset.type,
            w: parseInt(btn.dataset.w, 10),
            h: parseInt(btn.dataset.h, 10)
        };
        updatePreviewGeometry();
    });
});

document.getElementById('btn-expand').addEventListener('click', (e) => {
    if (unlockedRadius < MAX_GRID / 2 && resources.gold >= 100 && resources.wood >= 50) {
        resources.gold -= 100;
        resources.wood -= 50;
        updateResourceUI();

        unlockedRadius += 5;
        updateUnlockedBorder();
        if (unlockedRadius >= MAX_GRID / 2) {
            e.target.disabled = true;
            e.target.innerText = 'Открыта вся карта';
        }
    }
});

// --- РОЖДЕНИЕ ЖИТЕЛЕЙ В РАТУШЕ (РАЗ В 3 СЕКУНДЫ) ---
setInterval(() => {
    const hasHall = buildingsList.some(b => b.type === 'hall');
    if (hasHall && resources.population < resources.maxPopulation) {
        resources.population += 1;
        updateResourceUI();
        if (selectedBuilding) openUpgradePanel(selectedBuilding);
    }
}, 3000);

// --- ЭКОНОМИЧЕСКИЙ ТИК (РАЗ В СЕКУНДУ) ---
setInterval(() => {
    recalculatePopulation();
    let changed = false;

    buildingsList.forEach(b => {
        const cfg = BUILDING_CONFIG[b.type];
        const inc = cfg.income;
        const mult = 1 + (b.level - 1) * 0.25;

        // Если зданию нужны рабочие, эффективность зависит от укомплектованности штата
        const reqW = getBuildingRequiredWorkers(b);
        const eff = reqW > 0 ? ((b.assignedWorkers || 0) / reqW) : 1;

        if (eff > 0) {
            if (inc.gold) { resources.gold += inc.gold * mult * eff; changed = true; }
            if (inc.wood) { resources.wood += inc.wood * mult * eff; changed = true; }
            if (inc.stone) { resources.stone += inc.stone * mult * eff; changed = true; }
        }
    });

    if (changed) {
        updateResourceUI();
        if (selectedBuilding) {
            const upgCost = getUpgradeCost(selectedBuilding);
            document.getElementById('btn-upgrade').disabled = !hasEnoughResources(upgCost);
        }
    }
}, 1000);

window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
});

function animate() {
    requestAnimationFrame(animate);
    controls.update();
    renderer.render(scene, camera);
}
animate();
