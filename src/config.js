export const SECTOR_SIZE = 12;
export const MAX_GRID = 48;
export const CELL_SIZE = 2;
export const INITIAL_UNLOCKED_RADIUS = 12;
export const RECRUIT_GOLD_COST = 15;
export const ARCHER_GOLD_COST = 20;
export const ARCHER_BREAD_COST = 5;
export const INITIAL_PEACE_SECONDS = 180;

export const BUILDING_CONFIG = {
    road: {
        name: 'Дорога (1×1)',
        cost: { gold: 5, wood: 0, stone: 0 },
        income: {},
        baseHp: 50
    },
    warehouse: {
        name: 'Склад (2×2)',
        cost: { gold: 40, wood: 30, stone: 15 },
        income: {},
        baseWorkers: 1,
        workersPerLvl: 1,
        baseHp: 450
    },
    hall: {
        name: 'Ратуша (3×3)',
        cost: { gold: 100, wood: 50, stone: 25 },
        income: { gold: 5 },
        baseHousing: 6,
        housingPerLvl: 3,
        baseHp: 1200
    },
    house: {
        name: 'Жилой дом (2×2)',
        cost: { gold: 20, wood: 15, stone: 0 },
        income: { gold: 2 },
        baseHousing: 4,
        housingPerLvl: 2,
        baseHp: 220
    },
    field: {
        name: 'Пшеничное поле (2×2)',
        cost: { gold: 15, wood: 10, stone: 0 },
        income: { wheat: 3 },
        baseWorkers: 1,
        workersPerLvl: 1,
        baseHp: 180
    },
    mill: {
        name: 'Мельница (2×2)',
        cost: { gold: 35, wood: 25, stone: 10 },
        income: { flour: 3 },
        baseWorkers: 2,
        workersPerLvl: 1,
        baseHp: 260
    },
    barn: {
        name: 'Амбар (2×2)',
        cost: { gold: 30, wood: 25, stone: 0 },
        income: {},
        baseStorage: 100,
        storagePerLvl: 50,
        baseWorkers: 1,
        workersPerLvl: 1,
        baseHp: 280
    },
    bakery: {
        name: 'Пекарня (2×2)',
        cost: { gold: 45, wood: 30, stone: 15 },
        income: { bread: 3 },
        baseWorkers: 2,
        workersPerLvl: 1,
        baseHp: 280
    },
    market: {
        name: 'Рынок (3×3)',
        cost: { gold: 60, wood: 40, stone: 15 },
        income: { gold: 8 },
        baseWorkers: 3,
        workersPerLvl: 1,
        baseHp: 350
    },
    sawmill: {
        name: 'Лесопилка (2×2)',
        cost: { gold: 30, wood: 10, stone: 0 },
        income: { wood: 3 },
        reqResource: 'forest',
        baseWorkers: 2,
        workersPerLvl: 1,
        baseHp: 250
    },
    quarry: {
        name: 'Каменоломня (2×2)',
        cost: { gold: 40, wood: 30, stone: 0 },
        income: { stone: 2 },
        reqResource: 'rock',
        baseWorkers: 2,
        workersPerLvl: 1,
        baseHp: 300
    },
    barracks: {
        name: 'Казарма (2×2)',
        cost: { gold: 50, wood: 40, stone: 20 },
        income: {},
        baseQuota: 5,
        quotaPerLvl: 3,
        baseHp: 500
    },
    wall: {
        name: 'Стена (1×1)',
        cost: { gold: 0, wood: 10, stone: 15 },
        income: {},
        baseHp: 600
    },
    tower: {
        name: 'Башня (1×1)',
        cost: { gold: 40, wood: 20, stone: 30 },
        income: {},
        baseGarrison: 1,
        garrisonStepLvl: 5,
        baseDamage: 15,
        baseRange: 10,
        baseHp: 400
    },
    monument: {
        name: 'Великий Монумент (3×3)',
        cost: { gold: 250, wood: 200, stone: 150 },
        income: {},
        baseHp: 5000
    }
};
