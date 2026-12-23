import { state, gridToWorld } from './src/state.js';
import { scene, camera, renderer, controls, updateUnlockedBorder, updateClouds, updateDayNightCycle } from './src/scene.js';
import { generateMapResources, createMonumentMesh, updateProceduralAnimations, setCityLightsLit } from './src/meshes.js';
import { tickEconomy, tickPopulationGrowth } from './src/economy.js';
import { updateResourceUI, openUpgradePanel, updateActionButtonState, updateRecruitButtonState, initUIEvents } from './src/ui.js';
import { updatePreviewGeometry, resetToSelectTool, initInputEvents } from './src/input.js';
import { generateEnemyLairs, updateCombat, updateGoalBanner } from './src/combat.js';
import { updateTransport } from './src/transport.js';
import { initProceduralNature, updateAtmosphere } from './src/atmosphere.js';

function initGreatMonument() {
    const gx = 22;
    const gz = 22;
    const mesh = createMonumentMesh(0);
    const pos = gridToWorld(gx, gz, 3, 3);
    mesh.position.set(pos.x, 0, pos.z);
    scene.add(mesh);

    const monumentObj = {
        isMonument: true,
        type: 'monument',
        stage: 0,
        gx, gz,
        w: 3, h: 3,
        mesh
    };
    state.monument = monumentObj;
    state.buildingsList.push(monumentObj);

    for (let x = gx; x < gx + 3; x++) {
        for (let z = gz; z < gz + 3; z++) {
            state.gridData[x][z] = monumentObj;
        }
    }
}

updateUnlockedBorder();
initGreatMonument();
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
