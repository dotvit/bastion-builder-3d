import { state } from './src/state.js';
import { scene, camera, renderer, controls, updateUnlockedBorder } from './src/scene.js';
import { generateMapResources } from './src/meshes.js';
import { tickEconomy, tickPopulationGrowth } from './src/economy.js';
import { updateResourceUI, openUpgradePanel, updateActionButtonState, updateRecruitButtonState, initUIEvents } from './src/ui.js';
import { updatePreviewGeometry, resetToSelectTool, initInputEvents } from './src/input.js';
import { updateCombat } from './src/combat.js';

// Инициализация мира и интерфейса
updateUnlockedBorder();
generateMapResources();
updateResourceUI();

initUIEvents(updatePreviewGeometry, resetToSelectTool);
initInputEvents();

// Предварительная компиляция шейдеров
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
            updateActionButtonState();
            updateRecruitButtonState();
        }
    }
}, 1000);

// Главный цикл отрисовки и боя
let lastTime = performance.now();

function animate(now) {
    requestAnimationFrame(animate);
    const dt = Math.min((now - lastTime) / 1000, 0.1);
    lastTime = now;

    updateCombat(dt);
    controls.update();
    renderer.render(scene, camera);
}
animate(performance.now());
