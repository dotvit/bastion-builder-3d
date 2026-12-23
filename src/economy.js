import { BUILDING_CONFIG, RECRUIT_GOLD_COST, ARCHER_GOLD_COST } from './config.js';
import { state } from './state.js';
import { spawnResourceCart } from './transport.js';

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

export function recalculatePopulation() {
    let totalHousing = 0;
    let totalQuota = 0;

    state.buildingsList.forEach(b => {
        totalHousing += getBuildingHousing(b);
        totalQuota += getBuildingQuota(b);
    });

    state.resources.maxHousing = totalHousing;
    state.resources.maxArmyQuota = totalQuota;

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

    state.buildingsList.forEach(b => {
        if (b.isBroken || b.isMonument) return;
        const cfg = BUILDING_CONFIG[b.type];
        if (!cfg) return;

        const inc = cfg.income;
        const mult = 1 + (b.level - 1) * 0.25;

        const reqW = getBuildingRequiredWorkers(b);
        const eff = reqW > 0 ? ((b.assignedWorkers || 0) / reqW) : 1;
        if (eff <= 0) return;

        if (b.type === 'hall') {
            if (inc.gold) {
                state.resources.gold += inc.gold * mult;
                changed = true;
            }
            return;
        }

        let resType = null;
        let produced = 0;

        if (inc.gold) { resType = 'gold'; produced = inc.gold * mult * eff; }
        else if (inc.wood) { resType = 'wood'; produced = inc.wood * mult * eff; }
        else if (inc.stone) { resType = 'stone'; produced = inc.stone * mult * eff; }

        if (resType && produced > 0) {
            b.pendingCargo = (b.pendingCargo || 0) + produced;
            const batchSize = Math.max(4, Math.ceil(produced * 2));

            if (b.pendingCargo >= batchSize) {
                const sendAmount = Math.floor(b.pendingCargo);
                if (spawnResourceCart(b, resType, sendAmount)) {
                    b.pendingCargo -= sendAmount;
                }
            }
        }
    });

    return changed;
}

export function tickPopulationGrowth() {
    const hasWorkingHall = state.buildingsList.some(b => b.type === 'hall' && !b.isBroken);
    let changed = false;

    if (hasWorkingHall && state.resources.civilians < state.resources.maxHousing) {
        state.resources.civilians += 1;
        changed = true;
    }
    if (state.autoRecruitEnabled && recruitSoldier()) {
        changed = true;
    }
    if (changed) recalculatePopulation();
    return changed;
}
