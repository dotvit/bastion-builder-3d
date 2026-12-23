import * as THREE from 'three';
import { CELL_SIZE, BUILDING_CONFIG, RECRUIT_GOLD_COST, ARCHER_GOLD_COST, ARCHER_BREAD_COST, MAX_GRID } from './config.js';
import { state, gridToWorld, hasEnoughResources, getUpgradeCost, getBuildingMaxHp } from './state.js';
import { scene, updateUnlockedBorder } from './scene.js';
import { applyBuildingVisualTier, createMonumentMesh } from './meshes.js';
import { setBuildingBrokenState, lairs, updateGoalBanner, spawnPlayerArcher, startLairAssault, isAssaultActive } from './combat.js';
import { findRoadPathToHall } from './transport.js';
import {
    recalculatePopulation,
    getBuildingHousing,
    getBuildingRequiredWorkers,
    getBuildingQuota,
    getTowerRequiredGarrison,
    getBarnBonusMultiplier,
    recruitSoldier,
    recruitArcher
} from './economy.js';

let selectionBox = null;
let selectedRangeRing = null;
const MONUMENT_STAGES = [
    { gold: 250,  wood: 200,  stone: 150,  desc: 'Ярус 1: Каменное основание' },
    { gold: 600,  wood: 450,  stone: 350,  desc: 'Ярус 2: Золотая колоннада' },
    { gold: 1200, wood: 900,  stone: 750,  desc: 'Ярус 3: Небесный шпиль' },
    { gold: 2200, wood: 1600, stone: 1400, desc: 'Ярус 4: Солнечное кольцо' },
    { gold: 4000, wood: 3000, stone: 2500, desc: 'Ярус 5: Маяк Победы (нужно зачистить все логова!)', reqClearLairs: true }
];
function formatCostText(cost) {
    const parts = [];
    if (cost.gold > 0) parts.push(`${cost.gold}🪙`);
    if (cost.wood > 0) parts.push(`${cost.wood}🪵`);
    if (cost.stone > 0) parts.push(`${cost.stone}🪨`);
    return parts.join(' ');
}
function getRepairCost(building) {
    const base = BUILDING_CONFIG[building.type].cost;
    return {
        gold: Math.ceil(base.gold * 0.25),
        wood: Math.ceil(base.wood * 0.25),
        stone: Math.ceil(base.stone * 0.25)
    };
}
export function updateResourceUI() {
    recalculatePopulation();
    document.getElementById('res-gold').innerText = Math.floor(state.resources.gold);
    document.getElementById('res-wood').innerText = Math.floor(state.resources.wood);
    document.getElementById('res-stone').innerText = Math.floor(state.resources.stone);
    const wheatEl = document.getElementById('res-wheat');
    if (wheatEl) wheatEl.innerText = `${Math.floor(state.resources.wheat)}/${state.resources.maxGrainStorage}`;
    const flourEl = document.getElementById('res-flour');
    if (flourEl) flourEl.innerText = `${Math.floor(state.resources.flour)}/${state.resources.maxGrainStorage}`;
    const breadEl = document.getElementById('res-bread');
    if (breadEl) breadEl.innerText = Math.floor(state.resources.bread || 0);
    document.getElementById('res-free-pop').innerText = state.resources.freeCivilians;
    document.getElementById('res-pop').innerText = state.resources.civilians;
    document.getElementById('res-max-pop').innerText = state.resources.maxHousing;
    document.getElementById('res-soldiers').innerText = state.resources.soldiers;
    document.getElementById('res-archers').innerText = state.resources.archers || 0;
    document.getElementById('res-max-soldiers').innerText = state.resources.maxArmyQuota;
}
export function updateRecruitButtonState() {
    const totalArmy = state.resources.soldiers + (state.resources.archers || 0);
    const hasSpace = totalArmy < state.resources.maxArmyQuota && state.resources.freeCivilians >= 1;
    const btn = document.getElementById('btn-recruit');
    if (btn) btn.disabled = !(hasSpace && state.resources.gold >= RECRUIT_GOLD_COST);
    const archerBtn = document.getElementById('btn-recruit-archer');
    if (archerBtn) {
        const hasBread = (state.resources.bread || 0) >= ARCHER_BREAD_COST;
        archerBtn.disabled = !(hasSpace && state.resources.gold >= ARCHER_GOLD_COST && hasBread);
    }
    const attackBtn = document.getElementById('btn-attack-lair');
    if (attackBtn) {
        const archerCount = state.resources.archers || 0;
        if (isAssaultActive()) {
            attackBtn.innerText = `⚔️ Отряд в походе (🏹 ${archerCount})`;
            attackBtn.disabled = true;
        } else {
            attackBtn.innerText = `⚔️ Атаковать логово! (🏹 ${archerCount})`;
            attackBtn.disabled = archerCount === 0 || lairs.length === 0;
        }
    }
}
export function updateActionButtonState() {
    const b = state.selectedBuilding;
    const upgBtn = document.getElementById('btn-upgrade');
    if (!b || !upgBtn) return;
    if (b.isMonument) {
        if (b.stage >= 5) {
            upgBtn.classList.remove('repair-mode');
            upgBtn.innerText = '🏆 Монумент завершён!';
            upgBtn.disabled = true;
            return;
        }
        const nextStage = MONUMENT_STAGES[b.stage];
        const lockedByLairs = nextStage.reqClearLairs && lairs.length > 0;
        upgBtn.classList.remove('repair-mode');
        upgBtn.innerText = lockedByLairs
            ? `🔒 Осталось логов: ${lairs.length}`
            : `Построить ярус (${formatCostText(nextStage)})`;
        upgBtn.disabled = lockedByLairs || !hasEnoughResources(nextStage);
        return;
    }
    if (b.isBroken) {
        const repCost = getRepairCost(b);
        upgBtn.classList.add('repair-mode');
        upgBtn.innerText = `🔧 Починить (${formatCostText(repCost)})`;
        upgBtn.disabled = !hasEnoughResources(repCost);
    } else {
        const upgCost = getUpgradeCost(b);
        upgBtn.classList.remove('repair-mode');
        upgBtn.innerText = `Улучшить (${formatCostText(upgCost)})`;
        upgBtn.disabled = !hasEnoughResources(upgCost);
    }
}
export function closeUpgradePanel() {
    state.selectedBuilding = null;
    document.getElementById('upgrade-panel').classList.add('hidden');
    if (selectionBox) {
        scene.remove(selectionBox);
        selectionBox = null;
    }
    if (selectedRangeRing) {
        scene.remove(selectedRangeRing);
        selectedRangeRing = null;
    }
}
export function openUpgradePanel(building) {
    state.selectedBuilding = building;
    recalculatePopulation();
    document.getElementById('upgrade-panel').classList.remove('hidden');
    if (selectionBox) scene.remove(selectionBox);
    if (selectedRangeRing) {
        scene.remove(selectedRangeRing);
        selectedRangeRing = null;
    }
    const boxW = building.w * CELL_SIZE;
    const boxD = building.h * CELL_SIZE;
    const geo = new THREE.EdgesGeometry(new THREE.BoxGeometry(boxW, 0.3, boxD));
    selectionBox = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: building.isBroken ? 0xff9800 : 0x00e5ff }));
    const worldPos = gridToWorld(building.gx, building.gz, building.w, building.h);
    selectionBox.position.set(worldPos.x, 0.15, worldPos.z);
    scene.add(selectionBox);

    const workersEl = document.getElementById('upg-workers');
    const statEl = document.getElementById('upg-stat');
    const nextEl = document.getElementById('upg-next');

    if (building.isMonument) {
        document.getElementById('barracks-controls').classList.add('hidden');
        document.getElementById('upg-title').innerText = 'Великий Монумент';
        document.getElementById('upg-level').innerText = `${building.stage} / 5`;
        document.getElementById('upg-tier').innerText = 'Чудо Света';
        if (building.stage >= 5) {
            workersEl.innerText = '🏆 ВСЕ 5 ЯРУСОВ ПОСТРОЕНЫ!';
            workersEl.style.color = '#2e7d32';
            statEl.innerText = 'Земли полностью освобождены от врагов.';
            nextEl.innerText = 'Вы можете продолжать развивать город!';
        } else {
            const st = MONUMENT_STAGES[building.stage];
            workersEl.innerText = `Вражеских логов на карте: ${lairs.length}`;
            workersEl.style.color = lairs.length > 0 ? '#d32f2f' : '#2e7d32';
            statEl.innerText = st.desc;
            nextEl.innerText = st.reqClearLairs && lairs.length > 0
                ? 'Уничтожьте все логова для финала!'
                : 'Накопите ресурсы для следующего яруса';
        }
        updateActionButtonState();
        return;
    }

    const cfg = BUILDING_CONFIG[building.type];
    if (building.type === 'tower' && !building.isBroken) {
        const r = cfg.baseRange + building.level * 0.25;
        const rGeo = new THREE.RingGeometry(r - 0.2, r, 48);
        const rMat = new THREE.MeshBasicMaterial({ color: 0x00e5ff, transparent: true, opacity: 0.3, side: THREE.DoubleSide });
        selectedRangeRing = new THREE.Mesh(rGeo, rMat);
        selectedRangeRing.rotation.x = -Math.PI / 2;
        selectedRangeRing.position.set(worldPos.x, 0.08, worldPos.z);
        scene.add(selectedRangeRing);
    }

    const tier = Math.floor((building.level - 1) / 10) + 1;
    document.getElementById('upg-title').innerText = cfg.name;
    document.getElementById('upg-level').innerText = building.level;
    document.getElementById('upg-tier').innerText = `Эпоха ${tier}`;
    document.getElementById('barracks-controls').classList.toggle('hidden', building.type !== 'barracks');

    if (building.isBroken) {
        document.getElementById('barracks-controls').classList.add('hidden');
        workersEl.innerText = '🔥 ЗДАНИЕ ПОВРЕЖДЕНО ВРАГАМИ';
        workersEl.style.color = '#d32f2f';
        statEl.innerText = 'Работа остановлена до ремонта';
        nextEl.innerText = `Уровень (${building.level}) сохранится после починки`;
        updateActionButtonState();
        return;
    }

    const curMult = 1 + (building.level - 1) * 0.25;
    const nextMult = 1 + building.level * 0.25;
    if (building.type === 'barracks') {
        const curQ = getBuildingQuota(building);
        const totalArmy = state.resources.soldiers + (state.resources.archers || 0);
        workersEl.innerText = `Квоты армии: +${curQ} бойцов`;
        workersEl.style.color = '#1565c0';
        statEl.innerText = `Состав: 🛡️${state.resources.soldiers} страж. | 🏹${state.resources.archers || 0} лучн. (всего ${totalArmy}/${state.resources.maxArmyQuota})`;
        nextEl.innerText = `После апгрейда: +${curQ + cfg.quotaPerLvl} квот`;
        document.getElementById('chk-auto-recruit').checked = state.autoRecruitEnabled;
        updateRecruitButtonState();
    } else if (building.type === 'tower') {
        const reqS = getTowerRequiredGarrison(building);
        const curS = building.assignedSoldiers || 0;
        const eff = reqS > 0 ? (curS / reqS) : 1;
        workersEl.innerText = curS < reqS
            ? `⚠️ Гарнизон: ${curS}/${reqS} стражников (нужны защитники!)`
            : `🛡️ Гарнизон: ${curS}/${reqS} стражников`;
        workersEl.style.color = curS < reqS ? '#d32f2f' : '#2e7d32';
        statEl.innerText = `Урон: ${(cfg.baseDamage * curMult * eff).toFixed(1)} | Дальность: ${(cfg.baseRange + building.level * 0.25).toFixed(1)}`;
        nextEl.innerText = `Макс. урон на след. ур: ${(cfg.baseDamage * nextMult).toFixed(1)}`;
    } else if (building.type === 'wall') {
        workersEl.innerText = 'Фортификация (без персонала)';
        workersEl.style.color = '#555';
        statEl.innerText = `Прочность стены: ${getBuildingMaxHp(building)} HP`;
        nextEl.innerText = `После апгрейда: ${Math.round(cfg.baseHp * (1 + building.level * 0.35))} HP`;
    } else if (building.type === 'hall') {
        workersEl.innerText = `Ратуша города (+${getBuildingHousing(building)} мест)`;
        workersEl.style.color = '#2e7d32';
        statEl.innerText = `Налог: +${(cfg.income.gold * curMult).toFixed(1)} 🪙/сек`;
        nextEl.innerText = `После апгрейда: +${(cfg.income.gold * nextMult).toFixed(1)} 🪙/сек`;
    } else if (cfg.baseHousing) {
        const hasRoad = Boolean(findRoadPathToHall(building));
        const curCap = getBuildingHousing(building);
        workersEl.innerText = hasRoad
            ? `Жилых мест: ${curCap} чел. (след. ур: ${curCap + cfg.housingPerLvl})`
            : '⚠️ Нет дороги к городу (налоги не начисляются!)';
        workersEl.style.color = hasRoad ? '#2e7d32' : '#d32f2f';
        statEl.innerText = `Прямой налог: +${(cfg.income.gold * curMult).toFixed(1)} 🪙/сек`;
        nextEl.innerText = `После апгрейда: +${(cfg.income.gold * nextMult).toFixed(1)} 🪙/сек`;
    } else if (cfg.baseWorkers) {
        const hasRoad = Boolean(findRoadPathToHall(building));
        const reqW = getBuildingRequiredWorkers(building);
        const curW = building.assignedWorkers || 0;
        const eff = reqW > 0 ? (curW / reqW) : 1;
        if (!hasRoad && building.type !== 'warehouse') {
            workersEl.innerText = '⚠️ Нет дороги к Складу/городу!';
            workersEl.style.color = '#d32f2f';
        } else {
            workersEl.innerText = curW < reqW
                ? `⚠️ Рабочие: ${curW}/${reqW} (не хватает людей!)`
                : `👷 Рабочие: ${curW}/${reqW} (активно)`;
            workersEl.style.color = curW < reqW ? '#d32f2f' : '#2e7d32';
        }
        if (building.type === 'warehouse') {
            statEl.innerText = 'Принимает повозки: 🪵 брёвна, 🪨 камень, 🥖 хлеб, 🪙 товары';
            nextEl.innerText = `Прочность склада: ${getBuildingMaxHp(building)} HP`;
        } else if (building.type === 'barn') {
            const cap = cfg.baseStorage + (building.level - 1) * cfg.storagePerLvl;
            const bonusPct = Math.round((0.2 + (building.level - 1) * 0.05) * 100);
            statEl.innerText = `Мука в амбаре: ${Math.floor(building.localFlour || 0)} 🥡 | Бонус рядом: +${bonusPct}%`;
            nextEl.innerText = `Склад: +${cap} ед. (след. ур: +${cap + cfg.storagePerLvl})`;
        } else if (cfg.income.wheat) {
            const agroMult = getBarnBonusMultiplier(building);
            statEl.innerText = `Урожай: +${(cfg.income.wheat * curMult * eff * agroMult).toFixed(1)} 🌾/сек (везёт на Мельницу)`;
            nextEl.innerText = `Макс. на след. ур: +${(cfg.income.wheat * nextMult * agroMult).toFixed(1)} 🌾/сек`;
        } else if (cfg.income.flour) {
            const agroMult = getBarnBonusMultiplier(building);
            statEl.innerText = `Зерно: ${Math.floor(building.localWheat || 0)} 🌾 | Помол: +${(cfg.income.flour * curMult * eff * agroMult).toFixed(1)} 🥡/сек`;
            nextEl.innerText = `Макс. на след. ур: +${(cfg.income.flour * nextMult * agroMult).toFixed(1)} 🥡/сек`;
        } else if (building.type === 'bakery') {
            const agroMult = getBarnBonusMultiplier(building);
            statEl.innerText = `Мука: ${Math.floor(building.localFlour || 0)} 🥡 | Выпечка: +${(cfg.income.bread * curMult * eff * agroMult).toFixed(1)} 🥖/сек`;
            nextEl.innerText = `Макс. на след. ур: +${(cfg.income.bread * nextMult * agroMult).toFixed(1)} 🥖/сек`;
        } else if (cfg.income.wood) {
            statEl.innerText = `Добыча на Склад: +${(cfg.income.wood * curMult * eff).toFixed(1)} 🪵/сек`;
            nextEl.innerText = `Макс. на след. ур: +${(cfg.income.wood * nextMult).toFixed(1)} 🪵/сек`;
        } else if (cfg.income.stone) {
            statEl.innerText = `Добыча на Склад: +${(cfg.income.stone * curMult * eff).toFixed(1)} 🪨/сек`;
            nextEl.innerText = `Макс. на след. ур: +${(cfg.income.stone * nextMult).toFixed(1)} 🪨/сек`;
        } else if (cfg.income.gold) {
            statEl.innerText = `Торговля на Склад: +${(cfg.income.gold * curMult * eff).toFixed(1)} 🪙/сек`;
            nextEl.innerText = `Макс. на след. ур: +${(cfg.income.gold * nextMult).toFixed(1)} 🪙/сек`;
        }
    } else {
        workersEl.innerText = 'Двусторонняя дорожная сеть';
        workersEl.style.color = '#555';
        statEl.innerText = 'Соединяет производства, Амбар, Пекарню и Склад';
        nextEl.innerText = 'Повозки едут по правой полосе, люди — по обочине';
    }
    updateActionButtonState();
}
export function initUIEvents(onToolSelected, onToolReset) {
    document.getElementById('btn-close-upg').addEventListener('click', closeUpgradePanel);
    document.getElementById('btn-recruit').addEventListener('click', () => {
        if (recruitSoldier()) {
            updateResourceUI();
            if (state.selectedBuilding) openUpgradePanel(state.selectedBuilding);
        }
    });
    document.getElementById('btn-recruit-archer').addEventListener('click', () => {
        if (recruitArcher()) {
            spawnPlayerArcher();
            updateResourceUI();
            if (state.selectedBuilding) openUpgradePanel(state.selectedBuilding);
        }
    });
    document.getElementById('btn-attack-lair').addEventListener('click', () => {
        if (startLairAssault()) {
            updateRecruitButtonState();
        }
    });
    document.getElementById('chk-auto-recruit').addEventListener('change', (e) => {
        state.autoRecruitEnabled = e.target.checked;
    });
    document.getElementById('btn-upgrade').addEventListener('click', () => {
        const b = state.selectedBuilding;
        if (!b) return;
        if (b.isMonument) {
            if (b.stage >= 5) return;
            const st = MONUMENT_STAGES[b.stage];
            if (st.reqClearLairs && lairs.length > 0) return;
            if (!hasEnoughResources(st)) return;
            state.resources.gold -= st.gold;
            state.resources.wood -= st.wood;
            state.resources.stone -= st.stone;
            b.stage += 1;
            scene.remove(b.mesh);
            const newMesh = createMonumentMesh(b.stage);
            const pos = gridToWorld(b.gx, b.gz, b.w, b.h);
            newMesh.position.set(pos.x, 0, pos.z);
            scene.add(newMesh);
            b.mesh = newMesh;
            updateResourceUI();
            updateGoalBanner();
            openUpgradePanel(b);
            return;
        }
        if (b.isBroken) {
            const repCost = getRepairCost(b);
            if (!hasEnoughResources(repCost)) return;
            state.resources.gold -= repCost.gold;
            state.resources.wood -= repCost.wood;
            state.resources.stone -= repCost.stone;
            b.hp = getBuildingMaxHp(b);
            setBuildingBrokenState(b, false);
            updateResourceUI();
            openUpgradePanel(b);
            return;
        }
        const cost = getUpgradeCost(b);
        if (!hasEnoughResources(cost)) return;
        state.resources.gold -= cost.gold;
        state.resources.wood -= cost.wood;
        state.resources.stone -= cost.stone;
        b.level += 1;
        b.hp = getBuildingMaxHp(b);
        if (b.hpBar) {
            b.mesh.remove(b.hpBar);
            b.hpBar = null;
        }
        applyBuildingVisualTier(b);
        updateResourceUI();
        openUpgradePanel(b);
    });
    document.querySelectorAll('.build-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            if (btn.classList.contains('active') && btn.dataset.type !== 'select') {
                onToolReset();
                return;
            }
            document.querySelectorAll('.build-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            state.currentTool = {
                type: btn.dataset.type,
                w: parseInt(btn.dataset.w, 10),
                h: parseInt(btn.dataset.h, 10)
            };
            onToolSelected();
        });
    });
    document.getElementById('btn-expand').addEventListener('click', (e) => {
        if (state.unlockedRadius < MAX_GRID / 2 && state.resources.gold >= 150 && state.resources.wood >= 80) {
            state.resources.gold -= 150;
            state.resources.wood -= 80;
            updateResourceUI();
            state.unlockedRadius += 12;
            updateUnlockedBorder();
            if (state.unlockedRadius >= MAX_GRID / 2) {
                e.target.disabled = true;
                e.target.innerText = 'Открыта вся карта (48×48)';
            }
        }
    });
}
