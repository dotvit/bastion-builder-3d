import * as THREE from 'three';
import { CELL_SIZE, BUILDING_CONFIG } from './config.js';
import { state, gridToWorld, totalWorldSize, getBuildingMaxHp } from './state.js';
import { scene, camera, updateLightingMood } from './scene.js';
import { createHealthBar, updateHealthBar, setCityWindowsLit } from './meshes.js';
import { updateResourceUI, openUpgradePanel, closeUpgradePanel } from './ui.js';

const enemies = [];
const projectiles = [];
const PEACE_DURATION = 45;
const WARNING_THRESHOLD = 15;

let waveNumber = 1;
let waveTimer = PEACE_DURATION;
let waveInProgress = false;
let currentMood = 'day';

const ENEMY_TYPES = {
    raider:  { name: 'Рейдер',    color: 0x6a1b9a, scale: 1.0, hp: 60,  speed: 3.2, dmg: 18, gold: 10 },
    thief:   { name: 'Воришка',   color: 0xffb300, scale: 0.8, hp: 38,  speed: 5.0, dmg: 12, gold: 15, preferLoot: true },
    crusher: { name: 'Крушитель', color: 0xc62828, scale: 1.45, hp: 185, speed: 1.9, dmg: 45, gold: 25, preferWalls: true }
};

const THIEF_FLEE_MAT = new THREE.MeshLambertMaterial({ color: 0xff6f00 });
const PROJ_MAT = new THREE.MeshBasicMaterial({ color: 0xffeb3b });
const ENEMY_GEO = new THREE.ConeGeometry(0.6, 1.5, 6);
const PROJ_GEO = new THREE.SphereGeometry(0.22, 6, 6);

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

function findTargetForEnemy(enemy) {
    let best = null;
    let bestScore = Infinity;

    state.buildingsList.forEach(b => {
        if (b.type === 'road' || b.isBroken) return;
        const bPos = gridToWorld(b.gx, b.gz, b.w, b.h);
        let score = Math.hypot(bPos.x - enemy.mesh.position.x, bPos.z - enemy.mesh.position.z);

        // Воришки предпочитают мирные и ресурсные постройки, Крушители — стены и башни
        if (enemy.preferLoot && b.type !== 'wall' && b.type !== 'tower') score *= 0.45;
        if (enemy.preferWalls && (b.type === 'wall' || b.type === 'tower')) score *= 0.45;

        if (score < bestScore) {
            bestScore = score;
            best = b;
        }
    });
    return best;
}

function spawnEnemy(waveNum) {
    const halfWorld = (state.unlockedRadius * CELL_SIZE) + 4;
    const side = Math.floor(Math.random() * 4);
    const offset = (Math.random() * 2 - 1) * halfWorld;
    let x = 0;
    let z = 0;

    if (side === 0) { x = offset; z = -halfWorld; }
    else if (side === 1) { x = offset; z = halfWorld; }
    else if (side === 2) { x = -halfWorld; z = offset; }
    else { x = halfWorld; z = offset; }

    let typeKey = 'raider';
    const roll = Math.random();
    if (waveNum >= 3 && roll < 0.28) typeKey = 'crusher';
    else if (waveNum >= 2 && roll < 0.58) typeKey = 'thief';

    const cfg = ENEMY_TYPES[typeKey];
    const mesh = new THREE.Mesh(ENEMY_GEO, new THREE.MeshLambertMaterial({ color: cfg.color }));
    mesh.scale.set(cfg.scale, cfg.scale, cfg.scale);
    mesh.position.set(x, 0.75 * cfg.scale, z);
    mesh.castShadow = true;

    const hpBar = createHealthBar(1.3, 1.35);
    hpBar.visible = false;
    mesh.add(hpBar);
    scene.add(mesh);

    const hpMult = 1 + (waveNum - 1) * 0.35;
    const maxHp = Math.round(cfg.hp * hpMult);

    enemies.push({
        mesh,
        hpBar,
        hp: maxHp,
        maxHp,
        speed: cfg.speed + Math.min(waveNum * 0.08, 1.5),
        damage: Math.round(cfg.dmg * hpMult),
        rewardGold: cfg.gold + waveNum * 2,
        preferLoot: Boolean(cfg.preferLoot),
        preferWalls: Boolean(cfg.preferWalls),
        attackCooldown: 0,
        fleeing: false,
        fleeTarget: { x, z }
    });
}
function launchWave() {
    waveInProgress = true;
    const count = 4 + waveNumber * 2;
    for (let i = 0; i < count; i++) {
        setTimeout(() => spawnEnemy(waveNumber), i * 650);
    }
}

function updateWaveBanner() {
    const statusEl = document.getElementById('wave-status');
    if (!statusEl) return;

    const hasBuildings = state.buildingsList.some(b => b.type !== 'road');
    if (!hasBuildings && !waveInProgress) {
        statusEl.className = 'stat';
        statusEl.innerText = '🕊️ Постройте здание для старта';
        return;
    }

    if (waveInProgress) {
        statusEl.className = 'stat combat';
        statusEl.innerText = `🌙 АТАКА! Волна ${waveNumber} (врагов: ${enemies.length})`;
    } else if (waveTimer <= WARNING_THRESHOLD) {
        statusEl.className = 'stat warning';
        statusEl.innerText = `⚠️ ТРЕВОГА! Волна ${waveNumber} через ${Math.ceil(waveTimer)}с!`;
    } else {
        statusEl.className = 'stat';
        statusEl.innerText = `☀️ Волна ${waveNumber} через ${Math.ceil(waveTimer)}с`;
    }
}

export function updateCombat(dt) {
    const hasBuildings = state.buildingsList.some(b => b.type !== 'road');

    // Определяем фазу суток и зажигаем окна ночью
    let targetMood = 'day';
    if (waveInProgress) targetMood = 'night';
    else if (hasBuildings && waveTimer <= WARNING_THRESHOLD) targetMood = 'warning';

    if (targetMood !== currentMood) {
        currentMood = targetMood;
        setCityWindowsLit(currentMood === 'night');
    }
    updateLightingMood(currentMood, dt);

    // Поворот HP-баров повреждённых зданий к камере
    state.buildingsList.forEach(b => {
        if (b.hpBar) b.hpBar.quaternion.copy(camera.quaternion);
    });

    if (!waveInProgress) {
        if (hasBuildings) {
            waveTimer -= dt;
            if (waveTimer <= 0) launchWave();
        }
        updateWaveBanner();
        return;
    }

    updateWaveBanner();

    // 1. Стрельба башен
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
        let targetEnemy = null;
        let minDist = range;

        enemies.forEach(en => {
            const d = Math.hypot(en.mesh.position.x - tPos.x, en.mesh.position.z - tPos.z);
            if (d <= minDist) {
                minDist = d;
                targetEnemy = en;
            }
        });

        if (targetEnemy) {
            const eff = curS / reqS;
            const dmg = cfg.baseDamage * (1 + (b.level - 1) * 0.25) * eff;
            b.fireCooldown = 1.0;

            const pMesh = new THREE.Mesh(PROJ_GEO, PROJ_MAT);
            pMesh.position.set(tPos.x, 3.8, tPos.z);
            scene.add(pMesh);
            projectiles.push({ mesh: pMesh, target: targetEnemy, damage: dmg, speed: 22 });
        }
    });

    // 2. Полёт снарядов
    for (let i = projectiles.length - 1; i >= 0; i--) {
        const p = projectiles[i];
        if (!enemies.includes(p.target)) {
            scene.remove(p.mesh);
            projectiles.splice(i, 1);
            continue;
        }
        const dx = p.target.mesh.position.x - p.mesh.position.x;
        const dz = p.target.mesh.position.z - p.mesh.position.z;
        const dist = Math.hypot(dx, dz);

        if (dist < 0.6) {
            p.target.hp -= p.damage;
            p.target.hpBar.visible = true;
            updateHealthBar(p.target.hpBar, p.target.hp / p.target.maxHp, camera);
            scene.remove(p.mesh);
            projectiles.splice(i, 1);
        } else {
            p.mesh.position.x += (dx / dist) * p.speed * dt;
            p.mesh.position.z += (dz / dist) * p.speed * dt;
        }
    }

    // 3. Движение и атаки врагов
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
            if (dist < 1.0 || Math.abs(en.mesh.position.x) > totalWorldSize / 2) {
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
            }
        }
    }

    // 4. Завершение волны
    if (waveInProgress && enemies.length === 0) {
        waveInProgress = false;
        state.resources.gold += 30 + waveNumber * 15;
        waveNumber += 1;
        waveTimer = PEACE_DURATION;
        updateResourceUI();
        updateWaveBanner();
    }
}
