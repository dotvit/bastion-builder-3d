import { BUILDING_CONFIG } from './src/config.js';
import { state, gridToWorld } from './src/state.js';
import { scene, camera, renderer, controls, updateUnlockedBorder, updateClouds, updateDayNightCycle } from './src/scene.js';
import { generateMapResources, createBuildingMesh, updateProceduralAnimations, setCityLightsLit } from './src/meshes.js';
import { tickEconomy, tickPopulationGrowth } from './src/economy.js';
import { updateResourceUI, openUpgradePanel, updateActionButtonState, updateRecruitButtonState, initUIEvents } from './src/ui.js';
import { updatePreviewGeometry, resetToSelectTool, initInputEvents } from './src/input.js';
import { generateEnemyLairs, updateCombat, updateGoalBanner } from './src/combat.js';
import { updateTransport } from './src/transport.js';
import { initProceduralNature, updateAtmosphere } from './src/atmosphere.js';

function initStartingTownHall() {
    const gx = 22;
    const gz = 22;
    const mesh = createBuildingMesh('hall', 3, 3, gx, gz);
    const pos = gridToWorld(gx, gz, 3, 3);
    mesh.position.set(pos.x, 0, pos.z);
    scene.add(mesh);

    const hallObj = {
        type: 'hall',
        level: 1,
        hp: BUILDING_CONFIG.hall.baseHp,
        pendingCargo: 0,
        assignedWorkers: 0,
        assignedSoldiers: 0,
        gx, gz,
        w: 3, h: 3,
        mesh
    };
    state.buildingsList.push(hallObj);

    for (let x = gx; x < gx + 3; x++) {
        for (let z = gz; z < gz + 3; z++) {
            state.gridData[x][z] = hallObj;
        }
    }
}

updateUnlockedBorder();
initStartingTownHall();
generateMapResources();
initProceduralNature();
generateEnemyLairs();
updateResourceUI();
updateGoalBanner();

initUIEvents(updatePreviewGeometry, resetToSelectTool);
initInputEvents();

renderer.compile(scene, camera);

setInterval(() => {
    if (tickPopulationGrowth()) {
        updateResourceUI();
        if (state.selectedBuilding) openUpgradePanel(state.selectedBuilding);
    }
}, 3000);

setInterval(() => {
    if (tickEconomy()) {
        updateResourceUI();
    }
    if (state.selectedBuilding) {
        updateActionButtonState();
        updateRecruitButtonState();
    }
}, 1000);

let lastTime = performance.now();
let currentIsNight = false;

function animate(now) {
    requestAnimationFrame(animate);
    const dt = Math.min((now - lastTime) / 1000, 0.1);
    lastTime = now;

    updateDayNightCycle(dt, (isNight) => {
        currentIsNight = isNight;
        setCityLightsLit(isNight);
    });
    updateClouds(dt);
    updateAtmosphere(dt, currentIsNight);
    updateProceduralAnimations(dt);
    updateTransport(dt);
    updateCombat(dt);
    controls.update();
    renderer.render(scene, camera);
}
animate(performance.now());
