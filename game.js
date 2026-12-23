import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

// --- НАСТРОЙКИ СЕТКИ ---
const MAX_GRID = 40;          // Максимальный размер карты (40x40)
const CELL_SIZE = 2;          // Размер одной клетки в 3D-единицах
let unlockedRadius = 10;      // Открыто 10 клеток от центра в каждую сторону (итого 20x20)

// Двумерный массив состояния клеток: null (пусто) или объект здания
const gridData = Array.from({ length: MAX_GRID }, () => Array(MAX_GRID).fill(null));

// Текущий выбранный инструмент
let currentTool = { type: 'road', w: 1, h: 1 };

// --- ИНИЦИАЛИЗАЦИЯ СЦЕНЫ ---
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x87ceeb);
scene.fog = new THREE.Fog(0x87ceeb, 40, 120);

const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 500);
camera.position.set(25, 30, 25);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
document.body.appendChild(renderer.domElement);

// Камера (вращение и зум)
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.maxPolarAngle = Math.PI / 2.2; // Не даём камере уйти под землю
controls.minDistance = 10;
controls.maxDistance = 80;

// Освещение
const ambientLight = new THREE.AmbientLight(0xffffff, 0.6);
scene.add(ambientLight);

const dirLight = new THREE.DirectionalLight(0xffffff, 1.2);
dirLight.position.set(30, 50, 20);
dirLight.castShadow = true;
dirLight.shadow.mapSize.set(2048, 2048);
scene.add(dirLight);

// --- СОЗДАНИЕ ЗЕМЛИ И СЕТКИ ---
const totalWorldSize = MAX_GRID * CELL_SIZE;

// Общая зелёная поляна
const groundGeo = new THREE.PlaneGeometry(totalWorldSize, totalWorldSize);
const groundMat = new THREE.MeshLambertMaterial({ color: 0x7cb342 });
const ground = new THREE.Mesh(groundGeo, groundMat);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

// Линии сетки
const gridHelper = new THREE.GridHelper(totalWorldSize, MAX_GRID, 0x558b2f, 0x689f38);
gridHelper.position.y = 0.01;
scene.add(gridHelper);

// Рамка доступной зоны строительства
let borderLine;
function updateUnlockedBorder() {
    if (borderLine) scene.remove(borderLine);
    const size = unlockedRadius * 2 * CELL_SIZE;
    const geo = new THREE.EdgesGeometry(new THREE.BoxGeometry(size, 0.2, size));
    const mat = new THREE.LineBasicMaterial({ color: 0xffeb3b, linewidth: 2 });
    borderLine = new THREE.LineSegments(geo, mat);
    borderLine.position.y = 0.1;
    scene.add(borderLine);
    
    document.getElementById('zone-size').innerText = `${unlockedRadius * 2}x${unlockedRadius * 2}`;
}
updateUnlockedBorder();

// --- КУРСОР ПРЕДПРОСМОТРА (ПРИЗРАК) ---
const previewMat = new THREE.MeshBasicMaterial({ color: 0x00ff00, transparent: true, opacity: 0.5 });
const previewMesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), previewMat);
previewMesh.visible = false;
scene.add(previewMesh);

function updatePreviewGeometry() {
    previewMesh.geometry.dispose();
    const width = currentTool.w * CELL_SIZE;
    const depth = currentTool.h * CELL_SIZE;
    const height = currentTool.type === 'road' ? 0.2 : (currentTool.w * 1.5);
    previewMesh.geometry = new THREE.BoxGeometry(width - 0.1, height, depth - 0.1);
}
updatePreviewGeometry();

// --- ЛОГИКА КООРДИНАТ И ПРОВЕРОК ---
const raycaster = new THREE.Raycaster();
const mouse = new THREE.Vector2();
let hoverGridPos = null;

// Перевод мировых координат в индексы массива [0..39]
function worldToGrid(x, z) {
    const gx = Math.floor((x + totalWorldSize / 2) / CELL_SIZE);
    const gz = Math.floor((z + totalWorldSize / 2) / CELL_SIZE);
    return { gx, gz };
}

// Перевод индексов массива обратно в центр объекта в 3D-мире
function gridToWorld(gx, gz, w, h) {
    const startX = -totalWorldSize / 2 + gx * CELL_SIZE;
    const startZ = -totalWorldSize / 2 + gz * CELL_SIZE;
    return {
        x: startX + (w * CELL_SIZE) / 2,
        z: startZ + (h * CELL_SIZE) / 2
    };
}

// Проверка, можно ли строить в выбранных клетках
function canBuild(gx, gz, w, h) {
    const minIdx = (MAX_GRID / 2) - unlockedRadius;
    const maxIdx = (MAX_GRID / 2) + unlockedRadius;

    for (let x = gx; x < gx + w; x++) {
        for (let z = gz; z < gz + h; z++) {
            // Проверка выхода за пределы открытой территории
            if (x < minIdx || x >= maxIdx || z < minIdx || z >= maxIdx) return false;
            // Проверка, не занята ли клетка
            if (gridData[x][z] !== null) return false;
        }
    }
    return true;
}

// --- СОЗДАНИЕ 3D-МОДЕЛЕЙ ЗДАНИЙ (ЗАГЛУШКИ) ---
function createBuildingMesh(type, w, h) {
    const width = w * CELL_SIZE - 0.15;
    const depth = h * CELL_SIZE - 0.15;
    let mesh;

    if (type === 'road') {
        const geo = new THREE.BoxGeometry(w * CELL_SIZE, 0.1, h * CELL_SIZE);
        const mat = new THREE.MeshLambertMaterial({ color: 0x78909c });
        mesh = new THREE.Mesh(geo, mat);
        mesh.position.y = 0.05;
    } else if (type === 'house') {
        const group = new THREE.Group();
        const wallGeo = new THREE.BoxGeometry(width, 2, depth);
        const wallMat = new THREE.MeshLambertMaterial({ color: 0xfff3e0 });
        const walls = new THREE.Mesh(wallGeo, wallMat);
        walls.position.y = 1;
        walls.castShadow = true;
        
        const roofGeo = new THREE.ConeGeometry(width * 0.75, 1.5, 4);
        const roofMat = new THREE.MeshLambertMaterial({ color: 0xe53935 });
        const roof = new THREE.Mesh(roofGeo, roofMat);
        roof.position.y = 2.75;
        roof.rotation.y = Math.PI / 4;
        roof.castShadow = true;

        group.add(walls, roof);
        mesh = group;
    } else if (type === 'hall') {
        const group = new THREE.Group();
        const baseGeo = new THREE.BoxGeometry(width, 3.5, depth);
        const baseMat = new THREE.MeshLambertMaterial({ color: 0xffe082 });
        const base = new THREE.Mesh(baseGeo, baseMat);
        base.position.y = 1.75;
        base.castShadow = true;

        const towerGeo = new THREE.BoxGeometry(width * 0.4, 3, depth * 0.4);
        const towerMat = new THREE.MeshLambertMaterial({ color: 0x1e88e5 });
        const tower = new THREE.Mesh(towerGeo, towerMat);
        tower.position.y = 4.5;
        tower.castShadow = true;

        group.add(base, tower);
        mesh = group;
    }
    return mesh;
}

// --- СОБЫТИЯ МЫШИ ---
window.addEventListener('mousemove', (e) => {
    mouse.x = (e.clientX / window.innerWidth) * 2 - 1;
    mouse.y = -(e.clientY / window.innerHeight) * 2 + 1;

    raycaster.setFromCamera(mouse, camera);
    const intersects = raycaster.intersectObject(ground);

    if (intersects.length > 0) {
        const pt = intersects[0].point;
        const { gx, gz } = worldToGrid(pt.x, pt.z);
        hoverGridPos = { gx, gz };

        const worldPos = gridToWorld(gx, gz, currentTool.w, currentTool.h);
        const height = currentTool.type === 'road' ? 0.2 : (currentTool.w * 1.5);

        previewMesh.visible = true;
        previewMesh.position.set(worldPos.x, height / 2, worldPos.z);

        if (currentTool.type === 'delete') {
            previewMat.color.setHex(0xff5252);
        } else {
            const valid = canBuild(gx, gz, currentTool.w, currentTool.h);
            previewMat.color.setHex(valid ? 0x00e676 : 0xff1744);
        }
    } else {
        previewMesh.visible = false;
        hoverGridPos = null;
    }
});

window.addEventListener('mousedown', (e) => {
    // Игнорируем клики по интерфейсу или правой кнопке мыши
    if (e.button !== 0 || e.target.tagName === 'BUTTON' || !hoverGridPos) return;

    const { gx, gz } = hoverGridPos;

    // Режим сноса
    if (currentTool.type === 'delete') {
        if (gx >= 0 && gx < MAX_GRID && gz >= 0 && gz < MAX_GRID) {
            const target = gridData[gx][gz];
            if (target) {
                scene.remove(target.mesh);
                // Очищаем все клетки, которые занимало это здание
                for (let x = target.gx; x < target.gx + target.w; x++) {
                    for (let z = target.gz; z < target.gz + target.h; z++) {
                        gridData[x][z] = null;
                    }
                }
            }
        }
        return;
    }

    // Режим строительства
    if (canBuild(gx, gz, currentTool.w, currentTool.h)) {
        const mesh = createBuildingMesh(currentTool.type, currentTool.w, currentTool.h);
        const worldPos = gridToWorld(gx, gz, currentTool.w, currentTool.h);
        mesh.position.x = worldPos.x;
        mesh.position.z = worldPos.z;
        scene.add(mesh);

        const buildingObj = { type: currentTool.type, gx, gz, w: currentTool.w, h: currentTool.h, mesh };

        // Записываем ссылку на здание во все занятые им клетки
        for (let x = gx; x < gx + currentTool.w; x++) {
            for (let z = gz; z < gz + currentTool.h; z++) {
                gridData[x][z] = buildingObj;
            }
        }
    }
});

// --- УПРАВЛЕНИЕ ИНТЕРФЕЙСОМ ---
document.querySelectorAll('.build-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        document.querySelectorAll('.build-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        currentTool = {
            type: btn.dataset.type,
            w: parseInt(btn.dataset.w),
            h: parseInt(btn.dataset.h)
        };
        updatePreviewGeometry();
    });
});

document.getElementById('btn-expand').addEventListener('click', (e) => {
    if (unlockedRadius < MAX_GRID / 2) {
        unlockedRadius += 5; // Расширяем на 5 клеток в каждую сторону (+10 к ширине и высоте)
        updateUnlockedBorder();
        if (unlockedRadius >= MAX_GRID / 2) {
            e.target.disabled = true;
            e.target.innerText = 'Открыта вся карта';
        }
    }
});

// Адаптация под размер окна
window.addEventListener('resize', () => {
camera.aspect = window.innerWidth / window.innerHeight;
camera.updateProjectionMatrix();
renderer.setSize(window.innerWidth, window.innerHeight);
});
// --- ГЛАВНЫЙ ЦИКЛ РЕНДЕРА ---
function animate() {
requestAnimationFrame(animate);
controls.update();
renderer.render(scene, camera);
}
animate();