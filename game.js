import { state, hasEnoughResources, getUpgradeCost } from './src/state.js';
import { scene, camera, renderer, controls, updateUnlockedBorder } from './src/scene.js';
import { generateMapResources } from './src/meshes.js';
import { tickEconomy, tickPopulationGrowth } from './src/economy.js';
import { updateResourceUI, openUpgradePanel, updateRecruitButtonState, initUIEvents } from './src/ui.js';
import { updatePreviewGeometry, resetToSelectTool, initInputEvents } from './src/input.js';

// Инициализация мира и интерфейса
updateUnlockedBorder();
generateMapResources();
updateResourceUI();

initUIEvents(updatePreviewGeometry, resetToSelectTool);
initInputEvents();

// Предварительная компиляция шейдеров (убирает первый фриз при стройке)
renderer.compile(scene, camera);

// Таймер роста населения в Ратуше и автонайма (раз в 3 сек)
setInterval(() => {
    if (tickPopulationGrowth()) {
        updateResourceUI();
        if (state.selectedBuilding) openUpgradePanel(state.selectedBuilding);
    }
}, 3000);

// Таймер экономики (раз в 1 сек)
setInterval(() => {
    if (tickEconomy()) {
        updateResourceUI();
        if (state.selectedBuilding) {
            const upgCost = getUpgradeCost(state.selectedBuilding);
            document.getElementById('btn-upgrade').disabled = !hasEnoughResources(upgCost);
            updateRecruitButtonState();
        }
    }
}, 1000);

// Главный цикл отрисовки
function animate() {
    requestAnimationFrame(animate);
    controls.update();
    renderer.render(scene, camera);
}
animate();
