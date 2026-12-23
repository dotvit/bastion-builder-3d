export const MAX_GRID = 40;
export const CELL_SIZE = 2;
export const INITIAL_UNLOCKED_RADIUS = 10;
export const RECRUIT_GOLD_COST = 15;

export const BUILDING_CONFIG = {
    road: {
        name: 'Дорога',
        cost: { gold: 5, wood: 0, stone: 0 },
        income: {},
        baseHp: 50
    },
    hall: {
        name: 'Ратуша',
        cost: { gold: 100, wood: 50, stone: 25 },
        income: { gold: 5 },
        baseHousing: 4,
        housingPerLvl: 2,
        baseHp: 1000
    },
    house: {
        name: 'Жилой дом',
        cost: { gold: 20, wood: 15, stone: 0 },
        income: { gold: 2 },
        baseHousing: 4,
        housingPerLvl: 2,
        baseHp: 200
    },
    sawmill: {
        name: 'Лесопилка',
        cost: { gold: 30, wood: 10, stone: 0 },
        income: { wood: 3 },
        reqResource: 'forest',
        baseWorkers: 2,
        workersPerLvl: 1,
        baseHp: 250
    },
    quarry: {
        name: 'Каменоломня',
        cost: { gold: 40, wood: 30, stone: 0 },
        income: { stone: 2 },
        reqResource: 'rock',
        baseWorkers: 2,
        workersPerLvl: 1,
        baseHp: 300
    },
    barracks: {
        name: 'Казарма',
        cost: { gold: 50, wood: 40, stone: 20 },
        income: {},
        baseQuota: 5,
        quotaPerLvl: 3,
        baseHp: 500
    },
    wall: {
        name: 'Стена',
        cost: { gold: 0, wood: 10, stone: 15 },
        income: {},
        baseHp: 600
    },
    tower: {
        name: 'Башня',
        cost: { gold: 40, wood: 20, stone: 30 },
        income: {},
        baseGarrison: 1,
        garrisonStepLvl: 5,
        baseDamage: 15,
        baseRange: 10,
        baseHp: 400
    }
};
