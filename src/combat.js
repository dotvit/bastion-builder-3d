import * as THREE from 'three';
import { BUILDING_CONFIG, INITIAL_PEACE_SECONDS, MAX_GRID } from './config.js';
import { state, gridToWorld, getBuildingMaxHp } from './state.js';
import { scene, camera } from './scene.js';
import { createLairMesh, createHealthBar, updateHealthBar } from './meshes.js';
import { getTowerRequiredGarrison, recalculatePopulation } from './economy.js';
import { updateResourceUI } from './ui.js';
import { createEnemyMesh, animateEnemyMesh } from './enemies.js';

export const lairs = [];
const enemies = [];
const arrows = [];
const archers = [];
let activeAssaultLair = null;
let waveNumber = 0;
let waveTimer = INITIAL_PEACE_SECONDS;

export function isAssaultActive() {
    return activeAssaultLair !== null;
}
export function updateGoalBanner() {
    const el = document.getElementById('goal-status');
    if (!el) return;
    const stage = state.monument ? state.monument.stage : 0;
    if (stage >= 5 && lairs.length === 0) {
        el.innerText = '🏆 ПОБЕДА! Монумент 5/5 и 0 логов!';
        el.style.background = '#2e7d32';
        return;
    }
    const timerText = waveNumber === 0 ? ` | 🛡️ Мир: ${Math.ceil(waveTimer)}с` : ` | 🌊 Волна ${waveNumber}: ${Math.ceil(waveTimer)}с`;
    el.innerText = `🏛️ Монумент: ${stage}/5 | 💀 Логова: ${lairs.length}${timerText}`;
}
export function setBuildingBrokenState(b, broken) {
    if (b.isBroken === broken) return;
    b.isBroken = broken;
    b.mesh.traverse(child => {
        if (child.isMesh && child.material && child.parent !== b.hpBar) {
            if (broken) {
                child.userData.origColor = child.material.color.getHex();
                child.material = child.material.clone();
                child.material.color.setHex(0x3e2723);
            } else if (child.userData.origColor !== undefined) {
                child.material.color.setHex(child.userData.origColor);
            }
        }
    });
    if (!broken && b.hpBar) {
        b.mesh.remove(b.hpBar);
        b.hpBar = null;
    }
    recalculatePopulation();
    updateResourceUI();
}
export function generateEnemyLairs() {
    const coords = [[4, 4], [40, 4], [4, 40], [40, 40]];
    coords.forEach(([gx, gz]) => {
        const mesh = createLairMesh();
        const pos = gridToWorld(gx, gz, 3, 3);
        mesh.position.set(pos.x, 0, pos.z);
        const hpBar = createHealthBar(3.2, 4.2);
        mesh.add(hpBar);
        scene.add(mesh);
        const lairObj = {
            isLair: true,
            gx, gz,
            w: 3, h: 3,
            hp: 450,
            maxHp: 450,
            hpBar,
            mesh
        };
        lairs.push(lairObj);
        for (let x = gx; x < gx + 3; x++) {
            for (let z = gz; z < gz + 3; z++) {
                state.gridData[x][z] = lairObj;
            }
        }
    });
    updateGoalBanner();
}
function spawnEnemy(pos) {
    const mesh = createEnemyMesh(waveNumber);
    mesh.position.set(pos.x, 0, pos.z);
    const role = mesh.userData.role;
    const hpMult = role === 'brute' ? 1.8 : (role === 'shaman' ? 0.85 : 1.0);
    const dmgMult = role === 'brute' ? 1.6 : 1.0;
    const spdMult = role === 'brute' ? 0.78 : 1.05;
    const maxHp = Math.round((45 + waveNumber * 12) * hpMult);
    const hpBar = createHealthBar(role === 'brute' ? 1.3 : 0.95, role === 'brute' ? 1.85 : 1.45);
    mesh.add(hpBar);
    scene.add(mesh);
    enemies.push({
        mesh,
        hpBar,
        hp: maxHp,
        maxHp,
        speed: (2.8 + Math.min(waveNumber * 0.1, 1.2)) * spdMult,
        damage: Math.round((8 + waveNumber * 2) * dmgMult),
        attackCooldown: 0
    });
}
function spawnWave() {
    if (lairs.length === 0) return;
    waveNumber += 1;
    const lair = lairs[Math.floor(Math.random() * lairs.length)];
    const origin = gridToWorld(lair.gx, lair.gz, 3, 3);
    const count = 2 + waveNumber;
    for (let i = 0; i < count; i++) {
        const angle = (i / count) * Math.PI * 2;
        spawnEnemy({
            x: origin.x + Math.cos(angle) * 3.5,
            z: origin.z + Math.sin(angle) * 3.5
        });
    }
}
export function spawnPlayerArcher() {
    const barracks = state.buildingsList.find(b => b.type === 'barracks' && !b.isBroken);
    const origin = barracks ? gridToWorld(barracks.gx, barracks.gz, barracks.w, barracks.h) : { x: 0, z: 0 };
    const group = new THREE.Group();
    const body = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18, 0.22, 0.75, 6),
        new THREE.MeshLambertMaterial({ color: 0x2e7d32 })
    );
    body.position.y = 0.375;
    body.castShadow = true;
    const hood = new THREE.Mesh(
        new THREE.ConeGeometry(0.22, 0.35, 6),
        new THREE.MeshLambertMaterial({ color: 0x1b5e20 })
    );
    hood.position.y = 0.88;
    const bow = new THREE.Mesh(
        new THREE.TorusGeometry(0.26, 0.03, 5, 10, Math.PI),
        new THREE.MeshLambertMaterial({ color: 0x5d4037 })
    );
    bow.position.set(0.18, 0.48, 0.15);
    bow.rotation.y = Math.PI / 2;
    group.add(body, hood, bow);
    const offsetAngle = Math.random() * Math.PI * 2;
    const homeX = origin.x + Math.cos(offsetAngle) * 2.8;
    const homeZ = origin.z + Math.sin(offsetAngle) * 2.8;
    group.position.set(homeX, 0, homeZ);
    scene.add(group);
    archers.push({
        mesh: group,
        homePos: new THREE.Vector3(homeX, 0, homeZ),
        speed: 4.2,
        range: 9.5,
        damage: 14,
        cooldown: 0
    });
}
export function startLairAssault() {
    if (archers.length === 0 || lairs.length === 0 || activeAssaultLair) return false;
    const refPos = archers[0].mesh.position;
    let nearest = null;
    let bestDist = Infinity;
    lairs.forEach(l => {
        const lPos = gridToWorld(l.gx, l.gz, 3, 3);
        const d = Math.hypot(lPos.x - refPos.x, lPos.z - refPos.z);
        if (d < bestDist) {
            bestDist = d;
            nearest = l;
        }
    });
    if (!nearest) return false;
    activeAssaultLair = nearest;
    const lPos = gridToWorld(nearest.gx, nearest.gz, 3, 3);
    const defenders = 3 + waveNumber;
    for (let i = 0; i < defenders; i++) {
        const a = (i / defenders) * Math.PI * 2;
        spawnEnemy({
            x: lPos.x + Math.cos(a) * 3.8,
            z: lPos.z + Math.sin(a) * 3.8
        });
    }
    return true;
}
function fireArrow(startPos, targetObj, damage) {
    const arrowMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.04, 0.04, 0.7, 5),
        new THREE.MeshBasicMaterial({ color: 0xffeb3b })
    );
    arrowMesh.rotation.x = Math.PI / 2;
    arrowMesh.position.copy(startPos);
    scene.add(arrowMesh);
    arrows.push({ mesh: arrowMesh, target: targetObj, damage, speed: 24 });
}
function findNearestTargetForEnemy(enemyPos) {
    let bestTarget = null;
    let bestScore = Infinity;
    archers.forEach(a => {
        const d = Math.hypot(a.mesh.position.x - enemyPos.x, a.mesh.position.z - enemyPos.z);
        if (d < 12 && d < bestScore) {
            bestScore = d;
            bestTarget = { isArcher: true, ref: a, x: a.mesh.position.x, z: a.mesh.position.z, reach: 1.3 };
        }
    });
    if (bestTarget) return bestTarget;
    state.buildingsList.forEach(b => {
        if (b.isBroken || b.isMonument || b.isLair || b.type === 'road') return;
        const bPos = gridToWorld(b.gx, b.gz, b.w, b.h);
        const d = Math.hypot(bPos.x - enemyPos.x, bPos.z - enemyPos.z);
        const score = b.type === 'wall' ? d * 0.65 : d;
        if (score < bestScore) {
            bestScore = score;
            bestTarget = { isArcher: false, ref: b, x: bPos.x, z: bPos.z, reach: b.w * 1.1 + 0.9 };
        }
    });
    return bestTarget;
}
function destroyLair(lair) {
    const idx = lairs.indexOf(lair);
    if (idx > -1) lairs.splice(idx, 1);
    scene.remove(lair.mesh);
    for (let x = lair.gx; x < lair.gx + 3; x++) {
        for (let z = lair.gz; z < lair.gz + 3; z++) {
            if (x >= 0 && x < MAX_GRID && z >= 0 && z < MAX_GRID) {
                state.gridData[x][z] = null;
            }
        }
    }
    state.resources.gold += 120;
    state.resources.stone += 60;
    updateResourceUI();
    updateGoalBanner();
}
export function updateCombat(dt) {
    if (lairs.length > 0) {
        waveTimer -= dt;
        if (waveTimer <= 0) {
            spawnWave();
            waveTimer = 50;
        }
    }
    updateGoalBanner();
    if (activeAssaultLair && !lairs.includes(activeAssaultLair)) {
        activeAssaultLair = null;
    }
    while (archers.length > (state.resources.archers || 0)) {
        const rem = archers.pop();
        scene.remove(rem.mesh);
    }
    for (let i = enemies.length - 1; i >= 0; i--) {
        const e = enemies[i];
        updateHealthBar(e.hpBar, e.hp / e.maxHp, camera);
        const target = findNearestTargetForEnemy(e.mesh.position);
        if (!target) continue;
        const dx = target.x - e.mesh.position.x;
        const dz = target.z - e.mesh.position.z;
        const dist = Math.hypot(dx, dz);
        e.mesh.rotation.y = Math.atan2(dx, dz);
        if (dist <= target.reach) {
            animateEnemyMesh(e.mesh, dt, true);
            e.attackCooldown -= dt;
            if (e.attackCooldown <= 0) {
                e.attackCooldown = 1.2;
                if (target.isArcher) {
                    const aIdx = archers.indexOf(target.ref);
                    if (aIdx > -1) {
                        scene.remove(target.ref.mesh);
                        archers.splice(aIdx, 1);
                        state.resources.archers = Math.max(0, (state.resources.archers || 0) - 1);
                        updateResourceUI();
                    }
                } else {
                    const b = target.ref;
                    const maxHp = getBuildingMaxHp(b);
                    if (b.hp === undefined) b.hp = maxHp;
                    b.hp -= e.damage;
                    if (!b.hpBar) {
                        b.hpBar = createHealthBar(b.w * 1.6, b.w * 1.5 + 1.2);
                        b.mesh.add(b.hpBar);
                    }
                    updateHealthBar(b.hpBar, b.hp / maxHp, camera);
                    if (b.hp <= 0) {
                        b.hp = 0;
                        setBuildingBrokenState(b, true);
                    }
                }
            }
        } else {
            animateEnemyMesh(e.mesh, dt, false);
            e.mesh.position.x += (dx / dist) * e.speed * dt;
            e.mesh.position.z += (dz / dist) * e.speed * dt;
        }
    }
    archers.forEach(a => {
        a.cooldown = Math.max(0, a.cooldown - dt);
        let targetObj = null;
        let targetPos = null;
        let minDist = Infinity;
        enemies.forEach(e => {
            const d = Math.hypot(e.mesh.position.x - a.mesh.position.x, e.mesh.position.z - a.mesh.position.z);
            if (d < minDist) {
                minDist = d;
                targetObj = { isEnemy: true, ref: e };
                targetPos = e.mesh.position;
            }
        });
        if (!targetObj && activeAssaultLair) {
            const lPos = gridToWorld(activeAssaultLair.gx, activeAssaultLair.gz, 3, 3);
            minDist = Math.hypot(lPos.x - a.mesh.position.x, lPos.z - a.mesh.position.z);
            targetObj = { isLair: true, ref: activeAssaultLair };
            targetPos = new THREE.Vector3(lPos.x, 1.5, lPos.z);
        }
        if (targetObj && (minDist <= 16 || activeAssaultLair)) {
            const dx = targetPos.x - a.mesh.position.x;
            const dz = targetPos.z - a.mesh.position.z;
            a.mesh.rotation.y = Math.atan2(dx, dz);
            const stopRange = targetObj.isLair ? 6.5 : a.range;
            if (minDist > stopRange) {
                a.mesh.position.x += (dx / minDist) * a.speed * dt;
                a.mesh.position.z += (dz / minDist) * a.speed * dt;
            } else if (a.cooldown <= 0) {
                a.cooldown = 1.1;
                fireArrow(new THREE.Vector3(a.mesh.position.x, 0.9, a.mesh.position.z), targetObj, a.damage);
            }
        } else {
            const dx = a.homePos.x - a.mesh.position.x;
            const dz = a.homePos.z - a.mesh.position.z;
            const d = Math.hypot(dx, dz);
            if (d > 0.3) {
                a.mesh.position.x += (dx / d) * a.speed * dt;
                a.mesh.position.z += (dz / d) * a.speed * dt;
                a.mesh.rotation.y = Math.atan2(dx, dz);
            }
        }
    });
    state.buildingsList.forEach(b => {
        if (b.type !== 'tower' || b.isBroken) return;
        const reqS = getTowerRequiredGarrison(b);
        const curS = b.assignedSoldiers || 0;
        if (curS <= 0) return;
        const cfg = BUILDING_CONFIG.tower;
        const range = cfg.baseRange + b.level * 0.25;
        const dmg = cfg.baseDamage * (1 + (b.level - 1) * 0.25) * (curS / reqS);
        b.fireCooldown = Math.max(0, (b.fireCooldown || 0) - dt);
        if (b.fireCooldown > 0) return;
        const tPos = gridToWorld(b.gx, b.gz, 1, 1);
        const nearest = enemies.find(e => Math.hypot(e.mesh.position.x - tPos.x, e.mesh.position.z - tPos.z) <= range);
        if (nearest) {
            b.fireCooldown = 1.0;
            fireArrow(new THREE.Vector3(tPos.x, 3.8, tPos.z), { isEnemy: true, ref: nearest }, dmg);
        }
    });
    lairs.forEach(l => updateHealthBar(l.hpBar, l.hp / l.maxHp, camera));
    for (let i = arrows.length - 1; i >= 0; i--) {
        const ar = arrows[i];
        const tObj = ar.target;
        if (tObj.isEnemy && !enemies.includes(tObj.ref)) {
            scene.remove(ar.mesh);
            arrows.splice(i, 1);
            continue;
        }
        if (tObj.isLair && !lairs.includes(tObj.ref)) {
            scene.remove(ar.mesh);
            arrows.splice(i, 1);
            continue;
        }
        const dest = tObj.isEnemy
            ? new THREE.Vector3(tObj.ref.mesh.position.x, 0.8, tObj.ref.mesh.position.z)
            : new THREE.Vector3(gridToWorld(tObj.ref.gx, tObj.ref.gz, 3, 3).x, 1.5, gridToWorld(tObj.ref.gx, tObj.ref.gz, 3, 3).z);
        const dx = dest.x - ar.mesh.position.x;
        const dy = dest.y - ar.mesh.position.y;
        const dz = dest.z - ar.mesh.position.z;
        const dist = Math.hypot(dx, dy, dz);
        if (dist < 0.45) {
            if (tObj.isEnemy) {
                tObj.ref.hp -= ar.damage;
                if (tObj.ref.hp <= 0) {
                    const eIdx = enemies.indexOf(tObj.ref);
                    if (eIdx > -1) {
                        scene.remove(tObj.ref.mesh);
                        enemies.splice(eIdx, 1);
                        state.resources.gold += 8;
                        updateResourceUI();
                    }
                }
            } else if (tObj.isLair) {
                tObj.ref.hp -= ar.damage;
                if (tObj.ref.hp <= 0) {
                    destroyLair(tObj.ref);
                }
            }
            scene.remove(ar.mesh);
            arrows.splice(i, 1);
        } else {
            ar.mesh.position.x += (dx / dist) * ar.speed * dt;
            ar.mesh.position.y += (dy / dist) * ar.speed * dt;
            ar.mesh.position.z += (dz / dist) * ar.speed * dt;
            ar.mesh.lookAt(dest);
        }
    }
}
