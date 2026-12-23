import * as THREE from 'three';
import { CELL_SIZE, BUILDING_CONFIG, INITIAL_PEACE_SECONDS } from './config.js';
import { state, gridToWorld, totalWorldSize, getBuildingMaxHp } from './state.js';
import { scene, camera } from './scene.js';
import { createHealthBar, updateHealthBar, createLairMesh } from './meshes.js';
import { updateResourceUI, openUpgradePanel, closeUpgradePanel } from './ui.js';

const enemies = [];
const projectiles = [];
export const lairs = [];

let initialPeaceTimer = INITIAL_PEACE_SECONDS;

const ENEMY_TYPES = {
    raider:  { color: 0x6a1b9a, scale: 1.0,  hp: 65,  speed: 3.1, dmg: 16, gold: 12 },
    thief:   { color: 0xffb300, scale: 0.8,  hp: 40,  speed: 4.8, dmg: 12, gold: 16, preferLoot: true },
    crusher: { color: 0xc62828, scale: 1.45, hp: 195, speed: 1.9, dmg: 42, gold: 28, preferWalls: true }
};

const THIEF_FLEE_MAT = new THREE.MeshLambertMaterial({ color: 0xff6f00 });
const PROJ_MAT = new THREE.MeshBasicMaterial({ color: 0xffeb3b });
const ENEMY_GEO = new THREE.ConeGeometry(0.6, 1.5, 6);
const PROJ_GEO = new THREE.SphereGeometry(0.22, 6, 6);

export function updateGoalBanner() {
    const el = document.getElementById('goal-status');
    if (!el) return;
    const stage = state.monument ? state.monument.stage : 0;

    if (stage >= 5 && lairs.length === 0) {
        el.innerText = '🏆 ПОБЕДА! Земли освобождены, Монумент возведён!';
        el.style.background = '#fff9c4';
    } else if (initialPeaceTimer > 0) {
        const mins = Math.floor(initialPeaceTimer / 60);
        const secs = Math.ceil(initialPeaceTimer % 60).toString().padStart(2, '0');
        el.innerText = `🕊️ Мир: ${mins}:${secs} | 🏛️ ${stage}/5 | 💀 ${lairs.length}`;
    } else {
        el.innerText = `🏛️ Монумент: ${stage}/5 | 💀 Логова: ${lairs.length}`;
    }
}

export function generateEnemyLairs() {
    // Координаты для сетки 48x48 (стартовая зона 24x24 — индексы 12..35)
    const spots = [
        { gx: 12, gz: 12, hp: 600,  interval: 24 },
        { gx: 34, gz: 34, hp: 800,  interval: 22 },
        { gx: 4,  gz: 42, hp: 1400, interval: 20 },
        { gx: 42, gz: 4,  hp: 1800, interval: 18 }
    ];

    spots.forEach((spot, idx) => {
        const mesh = createLairMesh();
        const pos = gridToWorld(spot.gx, spot.gz, 2, 2);
        mesh.position.set(pos.x, 0, pos.z);

        const hpBar = createHealthBar(3.2, 3.8);
        mesh.add(hpBar);
        scene.add(mesh);

        const lairObj = {
            id: idx + 1,
            isLair: true,
            gx: spot.gx,
            gz: spot.gz,
            w: 2,
            h: 2,
            hp: spot.hp,
            maxHp: spot.hp,
            spawnTimer: 10 + idx * 5,
            spawnInterval: spot.interval,
            mesh,
            hpBar
        };
        lairs.push(lairObj);

        for (let x = spot.gx; x < spot.gx + 2; x++) {
            for (let z = spot.gz; z < spot.gz + 2; z++) {
                state.gridData[x][z] = lairObj;
            }
        }
    });
    updateGoalBanner();
}

export function setBuildingBrokenState(building, isBroken) {
    building.isBroken = isBroken;
    if (!isBroken && building.hpBar) {
        building.mesh.remove(building.hpBar);
        building.hpBar = null;
    }
    building.mesh.traverse(child => {
        if (child.isMesh && child.material && !child.userData.isWindow && !child.parent?.userData?.fill) {
            if (!child.userData.origColor) {
                child.userData.origColor = child.material.color.getHex();
            }
            const mat = child.material.clone();
            mat.color.setHex(isBroken ? 0x37474f : child.userData.origColor);
            child.material = mat;
        }
    });
}
function destroyFortification(building) {
    if (state.selectedBuilding === building) closeUpgradePanel();
    scene.remove(building.mesh);

    const idx = state.buildingsList.indexOf(building);
    if (idx > -1) state.buildingsList.splice(idx, 1);

    for (let x = building.gx; x < building.gx + building.w; x++) {
        for (let z = building.gz; z < building.gz + building.h; z++) {
            if (state.gridData[x][z] === building) state.gridData[x][z] = null;
        }
    }
    updateResourceUI();
}

function destroyLair(lair) {
    scene.remove(lair.mesh);
    const idx = lairs.indexOf(lair);
    if (idx > -1) lairs.splice(idx, 1);

    for (let x = lair.gx; x < lair.gx + lair.w; x++) {
        for (let z = lair.gz; z < lair.gz + lair.h; z++) {
            if (state.gridData[x][z] === lair) state.gridData[x][z] = null;
        }
    }

    state.resources.gold += 150;
    state.resources.stone += 80;
    updateResourceUI();
    updateGoalBanner();
    if (state.selectedBuilding && state.selectedBuilding.isMonument) {
        openUpgradePanel(state.selectedBuilding);
    }
}

function findTargetForEnemy(enemy) {
    let best = null;
    let bestScore = Infinity;

    state.buildingsList.forEach(b => {
        if (b.type === 'road' || b.isBroken || b.isMonument) return;
        const bPos = gridToWorld(b.gx, b.gz, b.w, b.h);
        let score = Math.hypot(bPos.x - enemy.mesh.position.x, bPos.z - enemy.mesh.position.z);

        if (enemy.preferLoot && b.type !== 'wall' && b.type !== 'tower') score *= 0.45;
        if (enemy.preferWalls && (b.type === 'wall' || b.type === 'tower')) score *= 0.45;

        if (score < bestScore) {
            bestScore = score;
            best = b;
        }
    });
    return best;
}

function spawnEnemyFromLair(lair) {
    const lPos = gridToWorld(lair.gx, lair.gz, lair.w, lair.h);
    const cityLevel = state.buildingsList.reduce((acc, b) => acc + (b.level || 1), 1);
    const scaleFactor = 1 + Math.floor(cityLevel / 10) * 0.25;

    let typeKey = 'raider';
    const roll = Math.random();
    if (cityLevel >= 15 && roll < 0.28) typeKey = 'crusher';
    else if (cityLevel >= 6 && roll < 0.58) typeKey = 'thief';

    const cfg = ENEMY_TYPES[typeKey];
    const mesh = new THREE.Mesh(ENEMY_GEO, new THREE.MeshLambertMaterial({ color: cfg.color }));
    mesh.scale.set(cfg.scale, cfg.scale, cfg.scale);
    mesh.position.set(lPos.x, 0.75 * cfg.scale, lPos.z);
    mesh.castShadow = true;

    const hpBar = createHealthBar(1.3, 1.35);
    hpBar.visible = false;
    mesh.add(hpBar);
    scene.add(mesh);

    const maxHp = Math.round(cfg.hp * scaleFactor);
    enemies.push({
        mesh,
        hpBar,
        hp: maxHp,
        maxHp,
        speed: cfg.speed,
        damage: Math.round(cfg.dmg * scaleFactor),
        rewardGold: cfg.gold,
        preferLoot: Boolean(cfg.preferLoot),
        preferWalls: Boolean(cfg.preferWalls),
        attackCooldown: 0,
        fleeing: false,
        fleeTarget: { x: lPos.x, z: lPos.z }
    });
}

export function updateCombat(dt) {
    const playerBuildings = state.buildingsList.filter(b => b.type !== 'road' && !b.isMonument);

    state.buildingsList.forEach(b => {
        if (b.hpBar) b.hpBar.quaternion.copy(camera.quaternion);
    });

    if (initialPeaceTimer > 0) {
        initialPeaceTimer = Math.max(0, initialPeaceTimer - dt);
        updateGoalBanner();
    }

    // 1. Спавн разбойников только после окончания 3-минутной мирной паузы
    lairs.forEach(lair => {
        updateHealthBar(lair.hpBar, lair.hp / lair.maxHp, camera);
        if (initialPeaceTimer > 0 || playerBuildings.length === 0) return;

        lair.spawnTimer -= dt;
        if (lair.spawnTimer <= 0) {
            lair.spawnTimer = lair.spawnInterval;
            if (enemies.length < 18) spawnEnemyFromLair(lair);
        }
    });

    // 2. Стрельба башен (даже во время мирной паузы башни могут атаковать логова)
    state.buildingsList.forEach(b => {
        if (b.type !== 'tower' || b.isBroken) return;
        const cfg = BUILDING_CONFIG.tower;
        const reqS = cfg.baseGarrison + Math.floor((b.level - 1) / cfg.garrisonStepLvl);
        const curS = b.assignedSoldiers || 0;
        if (curS <= 0) return;

        b.fireCooldown = (b.fireCooldown || 0) - dt;
        if (b.fireCooldown > 0) return;

        const tPos = gridToWorld(b.gx, b.gz, b.w, b.h);
        const range = cfg.baseRange + b.level * 0.25;
        let targetObj = null;
        let isTargetLair = false;
        let minDist = range;

        enemies.forEach(en => {
            const d = Math.hypot(en.mesh.position.x - tPos.x, en.mesh.position.z - tPos.z);
            if (d <= minDist) {
                minDist = d;
                targetObj = en;
                isTargetLair = false;
            }
        });

        if (!targetObj) {
            lairs.forEach(lair => {
                const lPos = gridToWorld(lair.gx, lair.gz, lair.w, lair.h);
                const d = Math.hypot(lPos.x - tPos.x, lPos.z - tPos.z);
                if (d <= minDist) {
                    minDist = d;
                    targetObj = lair;
                    isTargetLair = true;
                }
            });
        }

        if (targetObj) {
            const eff = curS / reqS;
            const dmg = cfg.baseDamage * (1 + (b.level - 1) * 0.25) * eff;
            b.fireCooldown = 1.0;

            const pMesh = new THREE.Mesh(PROJ_GEO, PROJ_MAT);
            pMesh.position.set(tPos.x, 3.8, tPos.z);
            scene.add(pMesh);
            projectiles.push({ mesh: pMesh, target: targetObj, isLair: isTargetLair, damage: dmg, speed: 22 });
        }
    });

    // 3. Полёт снарядов
    for (let i = projectiles.length - 1; i >= 0; i--) {
        const p = projectiles[i];
        const stillExists = p.isLair ? lairs.includes(p.target) : enemies.includes(p.target);
        if (!stillExists) {
            scene.remove(p.mesh);
            projectiles.splice(i, 1);
            continue;
        }

        const targetPos = p.isLair
            ? gridToWorld(p.target.gx, p.target.gz, p.target.w, p.target.h)
            : { x: p.target.mesh.position.x, z: p.target.mesh.position.z };

        const dx = targetPos.x - p.mesh.position.x;
        const dz = targetPos.z - p.mesh.position.z;
        const dist = Math.hypot(dx, dz);

        if (dist < 0.7) {
            p.target.hp -= p.damage;
            if (p.isLair) {
                updateHealthBar(p.target.hpBar, p.target.hp / p.target.maxHp, camera);
                if (p.target.hp <= 0) destroyLair(p.target);
            } else {
                p.target.hpBar.visible = true;
                updateHealthBar(p.target.hpBar, p.target.hp / p.target.maxHp, camera);
            }
            scene.remove(p.mesh);
            projectiles.splice(i, 1);
        } else {
            p.mesh.position.x += (dx / dist) * p.speed * dt;
            p.mesh.position.z += (dz / dist) * p.speed * dt;
        }
    }

    // 4. Движение и атаки врагов
    for (let i = enemies.length - 1; i >= 0; i--) {
        const en = enemies[i];
        if (en.hpBar.visible) en.hpBar.quaternion.copy(camera.quaternion);

        if (en.hp <= 0) {
            if (!en.fleeing) {
                state.resources.gold += en.rewardGold;
                updateResourceUI();
            }
            scene.remove(en.mesh);
            enemies.splice(i, 1);
            continue;
        }

        if (en.fleeing) {
            const dx = en.fleeTarget.x - en.mesh.position.x;
            const dz = en.fleeTarget.z - en.mesh.position.z;
            const dist = Math.hypot(dx, dz);
            if (dist < 1.2 || Math.abs(en.mesh.position.x) > totalWorldSize / 2) {
                scene.remove(en.mesh);
                enemies.splice(i, 1);
            } else {
                en.mesh.position.x += (dx / dist) * (en.speed * 1.15) * dt;
                en.mesh.position.z += (dz / dist) * (en.speed * 1.15) * dt;
            }
            continue;
        }

        const target = findTargetForEnemy(en);
        if (!target) {
            en.fleeing = true;
            continue;
        }

        const tPos = gridToWorld(target.gx, target.gz, target.w, target.h);
        const dx = tPos.x - en.mesh.position.x;
        const dz = tPos.z - en.mesh.position.z;
        const dist = Math.hypot(dx, dz);
        const hitRadius = (Math.max(target.w, target.h) * CELL_SIZE) * 0.55 + 0.6;

        if (dist > hitRadius) {
            en.mesh.position.x += (dx / dist) * en.speed * dt;
            en.mesh.position.z += (dz / dist) * en.speed * dt;
        } else {
            en.attackCooldown -= dt;
            if (en.attackCooldown <= 0) {
                en.attackCooldown = 1.0;
                const maxHp = getBuildingMaxHp(target);
                target.hp = (target.hp ?? maxHp) - en.damage;

                if (!target.hpBar) {
                    target.hpBar = createHealthBar(target.w * CELL_SIZE * 0.9, target.type === 'wall' ? 2.4 : 4.2);
                    target.mesh.add(target.hpBar);
                }
                updateHealthBar(target.hpBar, target.hp / maxHp, camera);

                if (target.hp <= 0) {
                    if (target.type === 'wall' || target.type === 'tower') {
                        destroyFortification(target);
                    } else {
                        target.hp = 0;
                        setBuildingBrokenState(target, true);
                        state.resources.gold = Math.floor(state.resources.gold * 0.9);
                        state.resources.wood = Math.floor(state.resources.wood * 0.9);
                        state.resources.stone = Math.floor(state.resources.stone * 0.9);
                        updateResourceUI();
                        if (state.selectedBuilding === target) openUpgradePanel(target);

                        en.fleeing = true;
                        en.mesh.material = THIEF_FLEE_MAT;
                    }
                }
