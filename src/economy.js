import { BUILDING_CONFIG, RECRUIT_GOLD_COST, ARCHER_GOLD_COST, SECTOR_SIZE } from './config.js';
import { state } from './state.js';
import { spawnResourceCart, findRoadPathToHall, getStorageBuildings } from './transport.js';

export function getBuildingHousing(b) {
    if (b.isBroken || b.isMonument) return 0;
    const cfg = BUILDING_CONFIG[b.type];
    return cfg && cfg.baseHousing ? cfg.baseHousing + (b.level - 1) * cfg.housingPerLvl : 0;
}

export function getBuildingRequiredWorkers(b) {
    if (b.isBroken || b.isMonument) return 0;
    const cfg = BUILDING_CONFIG[b.type];
    return cfg && cfg.baseWorkers ? cfg.baseWorkers + (b.level - 1) * cfg.workersPerLvl : 0;
}

export function getBuildingQuota(b) {
    if (b.isBroken || b.isMonument) return 0;
    const cfg = BUILDING_CONFIG[b.type];
    return cfg && cfg.baseQuota ? cfg.baseQuota + (b.level - 1) * cfg.quotaPerLvl : 0;
}

export function getTowerRequiredGarrison(b) {
    if (b.isBroken || b.isMonument) return 0;
    const cfg = BUILDING_CONFIG[b.type];
    return cfg && cfg.baseGarrison ? cfg.baseGarrison + Math.floor((b.level - 1) / cfg.garrisonStepLvl) : 0;
}

export function getBarnBonusMultiplier(b) {
    let bonus = 1.0;
    state.buildingsList.forEach(other => {
        if (other.type !== 'barn' || other.isBroken) return;
        const reqW = getBuildingRequiredWorkers(other);
        if ((other.assignedWorkers || 0) < reqW) return;

        const dist = Math.hypot(other.gx - b.gx, other.gz - b.gz);
        if (dist <= SECTOR_SIZE) {
            bonus += 0.2 + (other.level - 1) * 0.05;
        }
    });
    return bonus;
}
export function recalculatePopulation() {
    let totalHousing = 0;
    let totalQuota = 0;
    let grainCap = 40;
    let totalWheat = 0;
    let totalFlour = 0;

    state.buildingsList.forEach(b => {
        totalHousing += getBuildingHousing(b);
        totalQuota += getBuildingQuota(b);
        if (b.type === 'barn' && !b.isBroken) {
            const cfg = BUILDING_CONFIG.barn;
            grainCap += cfg.baseStorage + (b.level - 1) * cfg.storagePerLvl;
        }
        totalWheat += (b.localWheat || 0) + (b.type === 'field' ? (b.pendingCargo || 0) : 0);
        totalFlour += (b.localFlour || 0) + (b.type === 'mill' ? (b.pendingCargo || 0) : 0);
    });

    state.resources.maxHousing = totalHousing;
    state.resources.maxArmyQuota = totalQuota;
    state.resources.maxGrainStorage = grainCap;
    state.resources.wheat = totalWheat;
    state.resources.flour = totalFlour;

    if (state.resources.civilians > state.resources.maxHousing) {
        state.resources.civilians = state.resources.maxHousing;
    }

    let remCivilians = state.resources.civilians;
    state.buildingsList.forEach(b => {
        const needed = getBuildingRequiredWorkers(b);
        if (needed > 0) {
            const assigned = Math.min(remCivilians, needed);
            b.assignedWorkers = assigned;
            remCivilians -= assigned;
        } else {
            b.assignedWorkers = 0;
        }
    });
    state.resources.freeCivilians = remCivilians;

    let remSoldiers = state.resources.soldiers;
    state.buildingsList.forEach(b => {
        const needed = getTowerRequiredGarrison(b);
        if (needed > 0) {
            const assigned = Math.min(remSoldiers, needed);
            b.assignedSoldiers = assigned;
            remSoldiers -= assigned;
        } else {
            b.assignedSoldiers = 0;
        }
    });
    state.resources.freeSoldiers = remSoldiers;
}

export function recruitSoldier() {
    recalculatePopulation();
    const totalArmy = state.resources.soldiers + (state.resources.archers || 0);
    if (totalArmy >= state.resources.maxArmyQuota) return false;
    if (state.resources.freeCivilians < 1) return false;
    if (state.resources.gold < RECRUIT_GOLD_COST) return false;

    state.resources.gold -= RECRUIT_GOLD_COST;
    state.resources.civilians -= 1;
    state.resources.soldiers += 1;
    recalculatePopulation();
    return true;
}

export function recruitArcher() {
    recalculatePopulation();
    const totalArmy = state.resources.soldiers + (state.resources.archers || 0);
    if (totalArmy >= state.resources.maxArmyQuota) return false;
    if (state.resources.freeCivilians < 1) return false;
    if (state.resources.gold < ARCHER_GOLD_COST) return false;

    state.resources.gold -= ARCHER_GOLD_COST;
    state.resources.civilians -= 1;
    state.resources.archers = (state.resources.archers || 0) + 1;
    recalculatePopulation();
    return true;
}
export function tickEconomy() {
    recalculatePopulation();
    let changed = false;

    const mills = state.buildingsList.filter(b => b.type === 'mill' && !b.isBroken);
    const barns = state.buildingsList.filter(b => b.type === 'barn' && !b.isBroken);
    const bakeries = state.buildingsList.filter(b => b.type === 'bakery' && !b.isBroken);
    const storages = getStorageBuildings();

    state.buildingsList.forEach(b => {
        if (b.isBroken || b.isMonument || b.type === 'warehouse') return;
        const cfg = BUILDING_CONFIG[b.type];
        if (!cfg) return;

        const inc = cfg.income;
        const mult = 1 + (b.level - 1) * 0.25;
        const reqW = getBuildingRequiredWorkers(b);
        const eff = reqW > 0 ? ((b.assignedWorkers || 0) / reqW) : 1;
        if (eff <= 0) return;

        // Прямые налоги с Ратуши и Жилых домов (без повозок)
        if (b.type === 'hall') {
            state.resources.gold += inc.gold * mult;
            changed = true;
            return;
        }
        if (b.type === 'house') {
            if (findRoadPathToHall(b)) {
                state.resources.gold += inc.gold * mult;
                changed = true;
            }
            return;
        }

        // 1. Поле -> везёт снопы пшеницы на Мельницу
        if (b.type === 'field') {
            const agroMult = getBarnBonusMultiplier(b);
            b.pendingCargo = (b.pendingCargo || 0) + inc.wheat * mult * eff * agroMult;
            changed = true;

            if (b.pendingCargo >= 6 && mills.length > 0) {
                const sendAmount = Math.floor(b.pendingCargo);
                if (spawnResourceCart(b, 'wheat', sendAmount, mills)) {
                    b.pendingCargo -= sendAmount;
                }
            }
            return;
        }

        // 2. Мельница -> перемалывает привезённую пшеницу в муку и везёт в Амбар (или в Пекарню)
        if (b.type === 'mill') {
            const agroMult = getBarnBonusMultiplier(b);
            const rate = inc.flour * mult * eff * agroMult;
            const avail = b.localWheat || 0;
            const milled = Math.min(avail, rate);
            if (milled > 0) {
                b.localWheat -= milled;
                b.pendingCargo = (b.pendingCargo || 0) + milled;
                changed = true;
            }

            const flourTargets = barns.length > 0 ? barns : bakeries;
            if ((b.pendingCargo || 0) >= 6 && flourTargets.length > 0) {
                const sendAmount = Math.floor(b.pendingCargo);
                if (spawnResourceCart(b, 'flour', sendAmount, flourTargets)) {
                    b.pendingCargo -= sendAmount;
                }
            }
            return;
        }

        // 3. Амбар -> развозит мешки муки по Пекарням
        if (b.type === 'barn') {
            if ((b.localFlour || 0) >= 6 && bakeries.length > 0) {
                const sortedBakeries = [...bakeries].sort((a, c) => (a.localFlour || 0) - (c.localFlour || 0));
                const sendAmount = Math.min(12, Math.floor(b.localFlour));
                if (spawnResourceCart(b, 'flour', sendAmount, [sortedBakeries[0]])) {
                    b.localFlour -= sendAmount;
                    changed = true;
                }
            }
            return;
        }

        // 4. Пекарня -> выпекает хлеб из доставленной муки и везёт на Склад
        if (b.type === 'bakery') {
            const agroMult = getBarnBonusMultiplier(b);
            const flourNeeded = 2.0 * mult * eff;
            if ((b.localFlour || 0) >= flourNeeded) {
                b.localFlour -= flourNeeded;
                const goldProduced = inc.gold * mult * eff * agroMult;
                b.pendingCargo = (b.pendingCargo || 0) + goldProduced;
                changed = true;
            }

            const batchSize = Math.max(10, Math.ceil(inc.gold * mult * 2));
            if ((b.pendingCargo || 0) >= batchSize && storages.length > 0) {
                const sendAmount = Math.floor(b.pendingCargo);
                if (spawnResourceCart(b, 'bread', sendAmount, storages)) {
                    b.pendingCargo -= sendAmount;
                }
            }
            return;
        }

        // 5. Лесопилка, Каменоломня, Рынок -> везут конечные ресурсы на Склад
        let resType = null;
        let produced = 0;
        if (inc.gold) { resType = 'gold'; produced = inc.gold * mult * eff; }
        else if (inc.wood) { resType = 'wood'; produced = inc.wood * mult * eff; }
        else if (inc.stone) { resType = 'stone'; produced = inc.stone * mult * eff; }

        if (resType && produced > 0 && storages.length > 0) {
            b.pendingCargo = (b.pendingCargo || 0) + produced;
            const batchSize = Math.max(5, Math.ceil(produced * 2));
            if (b.pendingCargo >= batchSize) {
                const sendAmount = Math.floor(b.pendingCargo);
                if (spawnResourceCart(b, resType, sendAmount, storages)) {
                    b.pendingCargo -= sendAmount;
                }
            }
        }
    });

    return changed;
}

export function tickPopulationGrowth() {
    const hasWorkingHall = state.buildingsList.some(b => b.type === 'hall' && !b.isBroken);
    const hasWorkingBarn = state.buildingsList.some(b => b.type === 'barn' && !b.isBroken);
    let changed = false;

    if (hasWorkingHall && state.resources.civilians < state.resources.maxHousing) {
        const bonusCitizen = (hasWorkingBarn && state.resources.flour >= 5) ? 1 : 0;
        state.resources.civilians = Math.min(state.resources.maxHousing, state.resources.civilians + 1 + bonusCitizen);
        changed = true;
    }
    if (state.autoRecruitEnabled && recruitSoldier()) {
        changed = true;
    }
    if (changed) recalculatePopulation();
    return changed;
}
