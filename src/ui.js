import * as THREE from 'three';
import { CELL_SIZE, BUILDING_CONFIG, RECRUIT_GOLD_COST, MAX_GRID } from './config.js';
import { state, gridToWorld, hasEnoughResources, getUpgradeCost, getBuildingMaxHp } from './state.js';
import { scene, updateUnlockedBorder } from './scene.js';
import { applyBuildingVisualTier } from './meshes.js';
import { setBuildingBrokenState } from './combat.js';
import {
    recalculatePopulation,
    getBuildingHousing,
    getBuildingRequiredWorkers,
    getBuildingQuota,
    getTowerRequiredGarrison,
    recruitSoldier
} from './economy.js';

let selectionBox = null;
let selectedRangeRing = null;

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

    document.getElementById('res-free-pop').innerText = state.resources.freeCivilians;
    document.getElementById('res-pop').innerText = state.resources.civilians;
    document.getElementById('res-max-pop').innerText = state.resources.maxHousing;

    document.getElementById('res-free-soldiers').innerText = state.resources.freeSoldiers;
    document.getElementById('res-soldiers').innerText = state.resources.soldiers;
    document.getElementById('res-max-soldiers').innerText = state.resources.maxArmyQuota;
}

export function updateRecruitButtonState() {
    const btn = document.getElementById('btn-recruit');
    if (!btn) return;
    const canRecruit = state.resources.soldiers < state.resources.maxArmyQuota &&
                       state.resources.freeCivilians >= 1 &&
                       state.resources.gold >= RECRUIT_GOLD_COST;
    btn.disabled = !canRecruit;
}

export function updateActionButtonState() {
    const b = state.selectedBuilding;
    const upgBtn = document.getElementById('btn-upgrade');
    if (!b || !upgBtn) return;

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

    const cfg = BUILDING_CONFIG[building.type];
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

    const workersEl = document.getElementById('upg-workers');
    const statEl = document.getElementById('upg-stat');
    const nextEl = document.getElementById('upg-next');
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
        workersEl.innerText = `Квоты армии: +${curQ} бойцов`;
        workersEl.style.color = '#1565c0';
        statEl.innerText = `Общий лимит армии: ${state.resources.soldiers} / ${state.resources.maxArmyQuota}`;
        nextEl.innerText = `После апгрейда: +${curQ + cfg.quotaPerLvl} квот`;
        document.getElementById('chk-auto-recruit').checked = state.autoRecruitEnabled;
        updateRecruitButtonState();
    } else if (building.type === 'tower') {
        const reqS = getTowerRequiredGarrison(building);
        const curS = building.assignedSoldiers || 0;
        const eff = reqS > 0 ? (curS / reqS) : 1;
        workersEl.innerText = curS < reqS
            ? `⚠️ Гарнизон: ${curS}/${reqS} воинов (нужны бойцы!)`
            : `⚔️ Гарнизон: ${curS}/${reqS} воинов`;
        workersEl.style.color = curS < reqS ? '#d32f2f' : '#2e7d32';
        statEl.innerText = `Урон: ${(cfg.baseDamage * curMult * eff).toFixed(1)} | Дальность: ${(cfg.baseRange + building.level * 0.25).toFixed(1)}`;
        nextEl.innerText = `Макс. урон на след. ур: ${(cfg.baseDamage * nextMult).toFixed(1)}`;
    } else if (building.type === 'wall') {
        workersEl.innerText = 'Фортификация (без персонала)';
        workersEl.style.color = '#555';
        statEl.innerText = `Прочность стены: ${getBuildingMaxHp(building)} HP`;
        nextEl.innerText = `После апгрейда: ${Math.round(cfg.baseHp * (1 + building.level * 0.35))} HP`;
    } else if (cfg.baseHousing) {
        const curCap = getBuildingHousing(building);
        workersEl.innerText = `Жилых мест: ${curCap} чел. (след. ур: ${curCap + cfg.housingPerLvl})`;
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
        nextEl.innerText = `Прочность: ${getBuildingMaxHp(building)} HP`;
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

    document.getElementById('chk-auto-recruit').addEventListener('change', (e) => {
        state.autoRecruitEnabled = e.target.checked;
    });

    document.getElementById('btn-upgrade').addEventListener('click', () => {
        const b = state.selectedBuilding;
        if (!b) return;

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
        if (state.unlockedRadius < MAX_GRID / 2 && state.resources.gold >= 100 && state.resources.wood >= 50) {
            state.resources.gold -= 100;
            state.resources.wood -= 50;
            updateResourceUI();

            state.unlockedRadius += 5;
            updateUnlockedBorder();
            if (state.unlockedRadius >= MAX_GRID / 2) {
                e.target.disabled = true;
                e.target.innerText = 'Открыта вся карта';
            }
        }
    });
}
