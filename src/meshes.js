import * as THREE from 'three';
import { CELL_SIZE } from './config.js';
import { state, gridToWorld } from './state.js';
import { scene } from './scene.js';

// Кэш общих материалов (убирает микрофризы при строительстве)
const MAT = {
    trunk:      new THREE.MeshLambertMaterial({ color: 0x5d4037 }),
    crown:      new THREE.MeshLambertMaterial({ color: 0x2e7d32 }),
    rock:       new THREE.MeshLambertMaterial({ color: 0x757575 }),
    road:       new THREE.MeshLambertMaterial({ color: 0x78909c }),
    wall:       new THREE.MeshLambertMaterial({ color: 0x9e9e9e }),
    towerBase:  new THREE.MeshLambertMaterial({ color: 0x78909c }),
    towerTop:   new THREE.MeshLambertMaterial({ color: 0xc62828 }),
    barracksB:  new THREE.MeshLambertMaterial({ color: 0xb71c1c }),
    barracksR:  new THREE.MeshLambertMaterial({ color: 0x455a64 }),
    houseW:     new THREE.MeshLambertMaterial({ color: 0xfff3e0 }),
    houseR:     new THREE.MeshLambertMaterial({ color: 0xe53935 }),
    sawmillB:   new THREE.MeshLambertMaterial({ color: 0x8d6e63 }),
    sawmillR:   new THREE.MeshLambertMaterial({ color: 0xd84315 }),
    quarryB:    new THREE.MeshLambertMaterial({ color: 0x90a4ae }),
    quarryC:    new THREE.MeshLambertMaterial({ color: 0xffb300 }),
    hallB:      new THREE.MeshLambertMaterial({ color: 0xffe082 }),
    hallT:      new THREE.MeshLambertMaterial({ color: 0x1e88e5 })
};

export function createResourceMesh(resType) {
    const group = new THREE.Group();
    if (resType === 'forest') {
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.2, 0.8), MAT.trunk);
        trunk.position.y = 0.4;
        const crown = new THREE.Mesh(new THREE.ConeGeometry(0.75, 2.2, 6), MAT.crown);
        crown.position.y = 1.7;
        crown.castShadow = true;
        group.add(trunk, crown);
    } else if (resType === 'rock') {
        const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.85, 0), MAT.rock);
        rock.position.y = 0.55;
        rock.scale.set(1.1, 0.75, 1.0);
        rock.castShadow = true;
        group.add(rock);
    }
    return group;
}

export function generateMapResources() {
    const clusters = [
        { type: 'forest', cells: [[12, 12], [13, 12], [12, 13], [13, 13]] },
        { type: 'forest', cells: [[26, 25], [27, 25], [26, 26], [27, 26]] },
        { type: 'rock',   cells: [[13, 25], [14, 25], [13, 26]] },
        { type: 'rock',   cells: [[25, 13], [26, 13]] },
        { type: 'forest', cells: [[5, 18], [6, 18], [5, 19], [6, 19], [7, 19]] },
        { type: 'rock',   cells: [[33, 20], [34, 20], [33, 21], [34, 21]] },
        { type: 'rock',   cells: [[19, 5], [20, 5], [21, 5], [20, 6]] },
        { type: 'forest', cells: [[18, 34], [19, 34], [20, 34], [19, 35]] }
    ];

    clusters.forEach(cluster => {
        cluster.cells.forEach(([gx, gz]) => {
            if (state.gridData[gx][gz] === null) {
                const mesh = createResourceMesh(cluster.type);
                const pos = gridToWorld(gx, gz, 1, 1);
                mesh.position.set(pos.x, 0, pos.z);
                scene.add(mesh);
                state.gridData[gx][gz] = { isResource: true, type: cluster.type, gx, gz, w: 1, h: 1, mesh };
            }
        });
    });
}

export function createBuildingMesh(type, w, h) {
    const width = w * CELL_SIZE - 0.15;
    const depth = h * CELL_SIZE - 0.15;
    const group = new THREE.Group();

    if (type === 'road') {
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(w * CELL_SIZE, 0.1, h * CELL_SIZE), MAT.road);
        mesh.position.y = 0.05;
        return mesh;
    }

    if (type === 'wall') {
        const wall = new THREE.Mesh(new THREE.BoxGeometry(w * CELL_SIZE - 0.05, 1.8, h * CELL_SIZE - 0.05), MAT.wall);
        wall.position.y = 0.9;
        wall.castShadow = true;
        wall.receiveShadow = true;
        group.add(wall);
    } else if (type === 'tower') {
        const base = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.85, 3.2, 8), MAT.towerBase);
        base.position.y = 1.6;
        base.castShadow = true;
        const top = new THREE.Mesh(new THREE.ConeGeometry(0.95, 1.2, 8), MAT.towerTop);
        top.position.y = 3.8;
        top.castShadow = true;
        group.add(base, top);
    } else if (type === 'barracks') {
        const base = new THREE.Mesh(new THREE.BoxGeometry(width, 1.8, depth), MAT.barracksB);
        base.position.y = 0.9;
        base.castShadow = true;
        const roof = new THREE.Mesh(new THREE.BoxGeometry(width * 1.05, 0.5, depth * 1.05), MAT.barracksR);
        roof.position.y = 2.05;
        roof.castShadow = true;
        group.add(base, roof);
    } else if (type === 'house') {
        const walls = new THREE.Mesh(new THREE.BoxGeometry(width, 2, depth), MAT.houseW);
        walls.position.y = 1;
        walls.castShadow = true;
        const roof = new THREE.Mesh(new THREE.ConeGeometry(width * 0.75, 1.5, 4), MAT.houseR);
        roof.position.y = 2.75;
        roof.rotation.y = Math.PI / 4;
        roof.castShadow = true;
        group.add(walls, roof);
    } else if (type === 'sawmill') {
        const base = new THREE.Mesh(new THREE.BoxGeometry(width, 1.4, depth), MAT.sawmillB);
        base.position.y = 0.7;
        base.castShadow = true;
        const roof = new THREE.Mesh(new THREE.BoxGeometry(width * 1.05, 0.4, depth * 0.7), MAT.sawmillR);
        roof.position.y = 1.6;
        group.add(base, roof);
    } else if (type === 'quarry') {
        const base = new THREE.Mesh(new THREE.BoxGeometry(width, 1.2, depth), MAT.quarryB);
        base.position.y = 0.6;
        base.castShadow = true;
        const crane = new THREE.Mesh(new THREE.BoxGeometry(0.4, 2.5, 0.4), MAT.quarryC);
        crane.position.set(width * 0.25, 1.8, 0);
        group.add(base, crane);
    } else if (type === 'hall') {
        const base = new THREE.Mesh(new THREE.BoxGeometry(width, 3.5, depth), MAT.hallB);
        base.position.y = 1.75;
        base.castShadow = true;
        const tower = new THREE.Mesh(new THREE.BoxGeometry(width * 0.4, 3, depth * 0.4), MAT.hallT);
        tower.position.y = 4.5;
        tower.castShadow = true;
        group.add(base, tower);
    }
    return group;
}

export function applyBuildingVisualTier(building) {
    const tier = Math.floor((building.level - 1) / 10);
    const scaleBoost = 1 + Math.min(tier * 0.06, 0.35);
    building.mesh.scale.set(scaleBoost, scaleBoost, scaleBoost);

    const tierColors = [null, 0x90caf9, 0xce93d8, 0xffcc80, 0xfff59d];
    const tint = tierColors[Math.min(tier, tierColors.length - 1)];
    if (tint) {
        building.mesh.traverse(child => {
            if (child.isMesh && child.material) {
                const matClone = child.material.clone();
                matClone.emissive = new THREE.Color(tint);
                matClone.emissiveIntensity = 0.15;
                child.material = matClone;
            }
        });
    }
}
