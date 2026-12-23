import { MAX_GRID, CELL_SIZE, INITIAL_UNLOCKED_RADIUS, BUILDING_CONFIG } from './config.js';

export const state = {
    unlockedRadius: INITIAL_UNLOCKED_RADIUS,
    resources: {
        gold: 350,
        wood: 250,
        stone: 120,
        wheat: 0,
        flour: 0,
        bread: 0,
        maxGrainStorage: 40,
        civilians: 0,
        maxHousing: 0,
        freeCivilians: 0,
        soldiers: 0,
        archers: 0,
        maxArmyQuota: 0,
        freeSoldiers: 0
    },
    autoRecruitEnabled: false,
    gridData: Array.from({ length: MAX_GRID }, () => Array(MAX_GRID).fill(null)),
    buildingsList: [],
    currentTool: { type: 'select', w: 1, h: 1 },
    selectedBuilding: null
};

export const totalWorldSize = MAX_GRID * CELL_SIZE;

export function worldToGrid(x, z) {
    return {
        gx: Math.floor((x + totalWorldSize / 2) / CELL_SIZE),
        gz: Math.floor((z + totalWorldSize / 2) / CELL_SIZE)
    };
}

export function gridToWorld(gx, gz, w, h) {
    const startX = -totalWorldSize / 2 + gx * CELL_SIZE;
    const startZ = -totalWorldSize / 2 + gz * CELL_SIZE;
    return {
        x: startX + (w * CELL_SIZE) / 2,
        z: startZ + (h * CELL_SIZE) / 2
    };
}

export function hasEnoughResources(cost) {
    return state.resources.gold >= cost.gold &&
           state.resources.wood >= cost.wood &&
           state.resources.stone >= cost.stone;
}

export function getUpgradeCost(building) {
    const base = BUILDING_CONFIG[building.type].cost;
    const factor = Math.pow(1.15, building.level - 1);
    return {
        gold: Math.ceil(base.gold * factor),
        wood: Math.ceil(base.wood * factor),
        stone: Math.ceil(base.stone * factor)
    };
}

export function getBuildingMaxHp(b) {
    const cfg = BUILDING_CONFIG[b.type];
    const mult = b.type === 'wall' ? (1 + (b.level - 1) * 0.35) : (1 + (b.level - 1) * 0.25);
    return Math.round(cfg.baseHp * mult);
}
