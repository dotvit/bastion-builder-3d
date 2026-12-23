import * as THREE from 'three';
import { MAX_GRID, CELL_SIZE, BUILDING_CONFIG } from './config.js';
import { state, worldToGrid, gridToWorld, hasEnoughResources } from './state.js';
import { scene, camera, ground } from './scene.js';
import { createBuildingMesh, createMonumentMesh, refreshRoadsAround } from './meshes.js';
import { updateResourceUI, openUpgradePanel, closeUpgradePanel } from './ui.js';
import { updateGoalBanner } from './combat.js';

const previewMat = new THREE.MeshBasicMaterial({ color: 0x00ff00, transparent: true, opacity: 0.5 });
const previewMesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), previewMat);
previewMesh.visible = false;
scene.add(previewMesh);

const rangeMat = new THREE.MeshBasicMaterial({ color: 0x00e5ff, transparent: true, opacity: 0.25, side: THREE.DoubleSide });
const rangeRing = new THREE.Mesh(new THREE.RingGeometry(BUILDING_CONFIG.tower.baseRange - 0.2, BUILDING_CONFIG.tower.baseRange, 48), rangeMat);
rangeRing.rotation.x = -Math.PI / 2;
rangeRing.visible = false;
scene.add(rangeRing);

const raycaster = new THREE.Raycaster();
const mouse = new THREE.Vector2();
let hoverGridPos = null;
let downPos = { x: 0, y: 0 };

const NO_ROAD_REQUIRED = new Set(['road', 'hall', 'tower', 'wall']);

function hasAdjacentRoad(gx, gz, w, h) {
    for (let x = gx - 1; x <= gx + w; x++) {
        for (let z = gz - 1; z <= gz + h; z++) {
            const isCorner = (x < gx || x >= gx + w) && (z < gz || z >= gz + h);
            if (isCorner) continue;

            if (x >= 0 && x < MAX_GRID && z >= 0 && z < MAX_GRID) {
                const cell = state.gridData[x][z];
                if (cell && cell.type === 'road') return true;
            }
        }
    }
    return false;
}

function hasAdjacentResource(gx, gz, w, h, resType) {
    for (let x = gx - 1; x <= gx + w; x++) {
        for (let z = gz - 1; z <= gz + h; z++) {
            if (x >= 0 && x < MAX_GRID && z >= 0 && z < MAX_GRID) {
                const cell = state.gridData[x][z];
                if (cell && cell.isResource && cell.type === resType) return true;
            }
        }
    }
    return false;
}

function canBuild(gx, gz, w, h, type) {
    if (type === 'monument' && state.monument) return false;

    const cfg = BUILDING_CONFIG[type];
    if (!cfg || !hasEnoughResources(cfg.cost)) return false;

    const minIdx = (MAX_GRID / 2) - state.unlockedRadius;
    const maxIdx = (MAX_GRID / 2) + state.unlockedRadius;

    for (let x = gx; x < gx + w; x++) {
        for (let z = gz; z < gz + h; z++) {
            if (x < minIdx || x >= maxIdx || z < minIdx || z >= maxIdx) return false;
            if (state.gridData[x][z] !== null) return false;
        }
    }

    if (!NO_ROAD_REQUIRED.has(type) && !hasAdjacentRoad(gx, gz, w, h)) return false;
    if (cfg.reqResource && !hasAdjacentResource(gx, gz, w, h, cfg.reqResource)) return false;
    return true;
}
export function updatePreviewGeometry() {
    if (state.currentTool.type === 'select') {
        previewMesh.visible = false;
        rangeRing.visible = false;
        return;
    }
    closeUpgradePanel();
    previewMesh.geometry.dispose();
    const width = state.currentTool.w * CELL_SIZE;
    const depth = state.currentTool.h * CELL_SIZE;
    let height = state.currentTool.w * 1.5;
    if (state.currentTool.type === 'road') height = 0.2;
    if (state.currentTool.type === 'wall') height = 1.8;
    if (state.currentTool.type === 'tower') height = 3.5;
    previewMesh.geometry = new THREE.BoxGeometry(width - 0.1, height, depth - 0.1);
}

export function resetToSelectTool() {
    state.currentTool = { type: 'select', w: 1, h: 1 };
    previewMesh.visible = false;
    rangeRing.visible = false;
    document.querySelectorAll('.build-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.type === 'select');
    });
}

export function initInputEvents() {
    window.addEventListener('pointermove', (e) => {
        mouse.x = (e.clientX / window.innerWidth) * 2 - 1;
        mouse.y = -(e.clientY / window.innerHeight) * 2 + 1;

        raycaster.setFromCamera(mouse, camera);
        const intersects = raycaster.intersectObject(ground);

        if (intersects.length > 0) {
            const pt = intersects[0].point;
            const { gx, gz } = worldToGrid(pt.x, pt.z);
            hoverGridPos = { gx, gz };

            if (state.currentTool.type === 'select') {
                previewMesh.visible = false;
                rangeRing.visible = false;
                return;
            }

            const worldPos = gridToWorld(gx, gz, state.currentTool.w, state.currentTool.h);
            let height = state.currentTool.w * 1.5;
            if (state.currentTool.type === 'road') height = 0.2;
            if (state.currentTool.type === 'wall') height = 1.8;
            if (state.currentTool.type === 'tower') height = 3.5;

            previewMesh.visible = true;
            previewMesh.position.set(worldPos.x, height / 2, worldPos.z);

            rangeRing.visible = (state.currentTool.type === 'tower');
            if (rangeRing.visible) rangeRing.position.set(worldPos.x, 0.08, worldPos.z);

            if (state.currentTool.type === 'delete') {
                previewMat.color.setHex(0xff5252);
            } else {
                const valid = canBuild(gx, gz, state.currentTool.w, state.currentTool.h, state.currentTool.type);
                previewMat.color.setHex(valid ? 0x00e676 : 0xff1744);
            }
        } else {
            previewMesh.visible = false;
            rangeRing.visible = false;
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
            if (state.currentTool.type !== 'select') resetToSelectTool();
            else closeUpgradePanel();
            return;
        }

        if (e.button !== 0 || !hoverGridPos) return;
        const { gx, gz } = hoverGridPos;

        if (state.currentTool.type === 'select') {
            if (gx >= 0 && gx < MAX_GRID && gz >= 0 && gz < MAX_GRID) {
                const target = state.gridData[gx][gz];
                if (target && !target.isResource) openUpgradePanel(target);
                else closeUpgradePanel();
            }
            return;
        }

        if (state.currentTool.type === 'delete') {
            if (gx >= 0 && gx < MAX_GRID && gz >= 0 && gz < MAX_GRID) {
                const target = state.gridData[gx][gz];
                if (target && !target.isResource && !target.isMonument && !target.isLair) {
                    if (state.selectedBuilding === target) closeUpgradePanel();
                    scene.remove(target.mesh);
                    const idx = state.buildingsList.indexOf(target);
                    if (idx > -1) state.buildingsList.splice(idx, 1);

                    const wasRoad = target.type === 'road';
                    const cost = BUILDING_CONFIG[target.type].cost;
                    state.resources.gold += Math.floor(cost.gold * 0.5);
                    state.resources.wood += Math.floor(cost.wood * 0.5);
                    state.resources.stone += Math.floor(cost.stone * 0.5);
                    updateResourceUI();

                    for (let x = target.gx; x < target.gx + target.w; x++) {
                        for (let z = target.gz; z < target.gz + target.h; z++) {
                            state.gridData[x][z] = null;
                        }
                    }
                    if (wasRoad) refreshRoadsAround(target.gx, target.gz);
                }
            }
            return;
        }
        if (canBuild(gx, gz, state.currentTool.w, state.currentTool.h, state.currentTool.type)) {
            const buildType = state.currentTool.type;
            const cfg = BUILDING_CONFIG[buildType];
            state.resources.gold -= cfg.cost.gold;
            state.resources.wood -= cfg.cost.wood;
            state.resources.stone -= cfg.cost.stone;

            if (buildType === 'monument') {
                const mesh = createMonumentMesh(1);
                const worldPos = gridToWorld(gx, gz, 3, 3);
                mesh.position.set(worldPos.x, 0, worldPos.z);
                scene.add(mesh);

                const monumentObj = {
                    isMonument: true,
                    type: 'monument',
                    stage: 1,
                    gx, gz,
                    w: 3, h: 3,
                    mesh
                };
                state.monument = monumentObj;
                state.buildingsList.push(monumentObj);

                for (let x = gx; x < gx + 3; x++) {
                    for (let z = gz; z < gz + 3; z++) {
                        state.gridData[x][z] = monumentObj;
                    }
                }

                const monBtn = document.getElementById('btn-monument');
                if (monBtn) {
                    monBtn.disabled = true;
                    monBtn.innerText = '🏛️ Монумент заложен';
                }
                updateResourceUI();
                updateGoalBanner();
                resetToSelectTool();
                openUpgradePanel(monumentObj);
                return;
            }

            const mesh = createBuildingMesh(buildType, state.currentTool.w, state.currentTool.h, gx, gz);
            const worldPos = gridToWorld(gx, gz, state.currentTool.w, state.currentTool.h);
            mesh.position.set(worldPos.x, 0, worldPos.z);
            scene.add(mesh);

            const buildingObj = {
                type: buildType,
                level: 1,
                hp: cfg.baseHp,
                pendingCargo: 0,
                assignedWorkers: 0,
                assignedSoldiers: 0,
                guardMesh: mesh.userData ? mesh.userData.guardMesh : null,
                gx, gz,
                w: state.currentTool.w,
                h: state.currentTool.h,
                mesh
            };
            state.buildingsList.push(buildingObj);
            updateResourceUI();

            for (let x = gx; x < gx + state.currentTool.w; x++) {
                for (let z = gz; z < gz + state.currentTool.h; z++) {
                    state.gridData[x][z] = buildingObj;
                }
            }

            if (buildType === 'road') {
                refreshRoadsAround(gx, gz);
            }
        }
    });
}
