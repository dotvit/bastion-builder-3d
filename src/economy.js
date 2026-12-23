import { BUILDING_CONFIG, RECRUIT_GOLD_COST } from './config.js';
import { state } from './state.js';

export function getBuildingHousing(b) {
    if (b.isBroken) return 0;
    const cfg = BUILDING_CONFIG[b.type];
    return cfg.baseHousing ? cfg.baseHousing + (b.level - 1) * cfg.housingPerLvl : 0;
}

export function getBuildingRequiredWorkers(b) {
    if (b.isBroken) return 0;
    const cfg = BUILDING_CONFIG[b.type];
    return cfg.baseWorkers ? cfg.baseWorkers + (b.level - 1) * cfg.workersPerLvl : 0;
}

export function getBuildingQuota(b) {
    if (b.isBroken) return 0;
    const cfg = BUILDING_CONFIG[b.type];
    return cfg.baseQuota ? cfg.baseQuota + (b.level - 1) * cfg.quotaPerLvl : 0;
}

export function getTowerRequiredGarrison(b) {
    if (b.isBroken) return 0;
    const cfg = BUILDING_CONFIG[b.type];
    return cfg.baseGarrison ? cfg.baseGarrison + Math.floor((b.level - 1) / cfg.garrisonStepLvl) : 0;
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
    if (state.resources.soldiers > state.resources.maxArmyQuota) {
        state.resources.soldiers = state.resources.maxArmyQuota;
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
    if (state.resources.soldiers >= state.resources.maxArmyQuota) return false;
    if (state.resources.freeCivilians < 1) return false;
    if (state.resources.gold < RECRUIT_GOLD_COST) return false;

    state.resources.gold -= RECRUIT_GOLD_COST;
    state.resources.civilians -= 1;
    state.resources.soldiers += 1;
    recalculatePopulation();
    return true;
}

export function tickEconomy() {
    recalculatePopulation();
    let changed = false;

    state.buildingsList.forEach(b => {
        if (b.isBroken) return;
        const cfg = BUILDING_CONFIG[b.type];
        const inc = cfg.income;
        const mult = 1 + (b.level - 1) * 0.25;

        const reqW = getBuildingRequiredWorkers(b);
        const eff = reqW > 0 ? ((b.assignedWorkers || 0) / reqW) : 1;

        if (eff > 0) {
            if (inc.gold) { state.resources.gold += inc.gold * mult * eff; changed = true; }
            if (inc.wood) { state.resources.wood += inc.wood * mult * eff; changed = true; }
            if (inc.stone) { state.resources.stone += inc.stone * mult * eff; changed = true; }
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
