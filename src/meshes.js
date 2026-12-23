import * as THREE from 'three';
import { CELL_SIZE } from './config.js';
import { state, gridToWorld } from './state.js';
import { scene } from './scene.js';

const MAT = {
    trunk:       new THREE.MeshLambertMaterial({ color: 0x5d4037 }),
    crown:       new THREE.MeshLambertMaterial({ color: 0x2e7d32 }),
    rock:        new THREE.MeshLambertMaterial({ color: 0x757575 }),
    road:        new THREE.MeshLambertMaterial({ color: 0x78909c }),
    wall:        new THREE.MeshLambertMaterial({ color: 0x9e9e9e }),
    towerBase:   new THREE.MeshLambertMaterial({ color: 0x78909c }),
    towerTop:    new THREE.MeshLambertMaterial({ color: 0xc62828 }),
    barracksB:   new THREE.MeshLambertMaterial({ color: 0xb71c1c }),
    barracksR:   new THREE.MeshLambertMaterial({ color: 0x455a64 }),
    houseW:      new THREE.MeshLambertMaterial({ color: 0xfff3e0 }),
    houseR:      new THREE.MeshLambertMaterial({ color: 0xe53935 }),
    farmField:   new THREE.MeshLambertMaterial({ color: 0xfdd835 }),
    farmBarn:    new THREE.MeshLambertMaterial({ color: 0xd84315 }),
    marketRoof:  new THREE.MeshLambertMaterial({ color: 0xff8f00 }),
    marketTent:  new THREE.MeshLambertMaterial({ color: 0x00897b }),
    sawmillB:    new THREE.MeshLambertMaterial({ color: 0x8d6e63 }),
    sawmillR:    new THREE.MeshLambertMaterial({ color: 0xd84315 }),
    quarryB:     new THREE.MeshLambertMaterial({ color: 0x90a4ae }),
    quarryC:     new THREE.MeshLambertMaterial({ color: 0xffb300 }),
    hallB:       new THREE.MeshLambertMaterial({ color: 0xffe082 }),
    hallT:       new THREE.MeshLambertMaterial({ color: 0x1e88e5 }),
    lairBase:    new THREE.MeshLambertMaterial({ color: 0x263238 }),
    lairCrystal: new THREE.MeshBasicMaterial({ color: 0xd500f9 }),
    monumentSt:  new THREE.MeshLambertMaterial({ color: 0xeceff1 }),
    monumentGd:  new THREE.MeshLambertMaterial({ color: 0xffd54f }),
    windowOff:   new THREE.MeshBasicMaterial({ color: 0x37474f }),
    windowOn:    new THREE.MeshBasicMaterial({ color: 0xffeb3b })
};

export function createHealthBar(width = 1.6, yOffset = 2.5) {
    const group = new THREE.Group();
    group.position.y = yOffset;

    const bg = new THREE.Mesh(
        new THREE.PlaneGeometry(width, 0.22),
        new THREE.MeshBasicMaterial({ color: 0x212121, side: THREE.DoubleSide })
    );

    const fillGeo = new THREE.PlaneGeometry(width - 0.06, 0.14);
    fillGeo.translate((width - 0.06) / 2, 0, 0);
    const fill = new THREE.Mesh(
        fillGeo,
        new THREE.MeshBasicMaterial({ color: 0x00e676, side: THREE.DoubleSide })
    );
    fill.position.set(-(width - 0.06) / 2, 0, 0.01);

    group.add(bg, fill);
    group.userData = { fill, maxWidth: width - 0.06 };
    return group;
}

export function updateHealthBar(hpBar, ratio, camera) {
    if (!hpBar) return;
    const clamped = Math.max(0, Math.min(1, ratio));
    const { fill } = hpBar.userData;
    fill.scale.x = Math.max(0.001, clamped);

    if (clamped > 0.5) fill.material.color.setHex(0x00e676);
    else if (clamped > 0.25) fill.material.color.setHex(0xffca28);
    else fill.material.color.setHex(0xff1744);

    if (camera) hpBar.quaternion.copy(camera.quaternion);
}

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
        // В стартовых кварталах 24x24 (индексы 12..35)
        { type: 'forest', cells: [[14, 15], [15, 15], [14, 16], [15, 16]] },
        { type: 'forest', cells: [[31, 30], [32, 30], [31, 31], [32, 31]] },
        { type: 'rock',   cells: [[15, 31], [16, 31], [15, 32]] },
        { type: 'rock',   cells: [[30, 14], [31, 14]] },
        // Во внешних кварталах 48x48 (индексы 2..11 и 36..45)
        { type: 'forest', cells: [[5, 22], [6, 22], [5, 23], [6, 23], [7, 23]] },
        { type: 'rock',   cells: [[40, 24], [41, 24], [40, 25], [41, 25]] },
        { type: 'rock',   cells: [[23, 5], [24, 5], [25, 5], [24, 6]] },
        { type: 'forest', cells: [[22, 41], [23, 41], [24, 41], [23, 42]] }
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
export function createLairMesh() {
    const group = new THREE.Group();
    const base = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.8, 1.8, 6), MAT.lairBase);
    base.position.y = 0.9;
    base.castShadow = true;

    const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.85, 0), MAT.lairCrystal);
    crystal.position.y = 2.6;
    group.add(base, crystal);
    return group;
}

export function createMonumentMesh(stage = 0) {
    const group = new THREE.Group();
    const w = 3 * CELL_SIZE - 0.3;

    const plinth = new THREE.Mesh(new THREE.BoxGeometry(w, 0.8, w), MAT.monumentSt);
    plinth.position.y = 0.4;
    plinth.receiveShadow = true;
    plinth.castShadow = true;
    group.add(plinth);

    if (stage >= 1) {
        const tier1 = new THREE.Mesh(new THREE.BoxGeometry(w * 0.78, 1.4, w * 0.78), MAT.monumentSt);
        tier1.position.y = 1.5;
        tier1.castShadow = true;
        group.add(tier1);
    }
    if (stage >= 2) {
        const tier2 = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.32, w * 0.38, 2.0, 8), MAT.monumentGd);
        tier2.position.y = 3.2;
        tier2.castShadow = true;
        group.add(tier2);
    }
    if (stage >= 3) {
        const tier3 = new THREE.Mesh(new THREE.ConeGeometry(w * 0.35, 2.2, 8), MAT.monumentSt);
        tier3.position.y = 5.3;
        tier3.castShadow = true;
        group.add(tier3);
    }
    if (stage >= 4) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(w * 0.35, 0.18, 8, 24), MAT.monumentGd);
        ring.rotation.x = Math.PI / 2;
        ring.position.y = 4.6;
        group.add(ring);
    }
    if (stage >= 5) {
        const beacon = new THREE.Mesh(new THREE.OctahedronGeometry(0.9, 0), MAT.windowOn);
        beacon.position.y = 7.2;
        group.add(beacon);
    }
    return group;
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

    if (type === 'farm') {
        const field = new THREE.Mesh(new THREE.BoxGeometry(width, 0.25, depth), MAT.farmField);
        field.position.y = 0.125;
        field.receiveShadow = true;

        const barn = new THREE.Mesh(new THREE.BoxGeometry(width * 0.38, 1.5, depth * 0.45), MAT.farmBarn);
        barn.position.set(-width * 0.22, 0.9, -depth * 0.2);
        barn.castShadow = true;
        group.add(field, barn);
    } else if (type === 'market') {
        const floor = new THREE.Mesh(new THREE.BoxGeometry(width, 0.3, depth), MAT.road);
        floor.position.y = 0.15;

        const stall1 = new THREE.Mesh(new THREE.BoxGeometry(width * 0.4, 1.4, depth * 0.4), MAT.marketRoof);
        stall1.position.set(-width * 0.22, 0.95, -depth * 0.22);
        stall1.castShadow = true;

        const stall2 = new THREE.Mesh(new THREE.BoxGeometry(width * 0.4, 1.4, depth * 0.4), MAT.marketTent);
        stall2.position.set(width * 0.22, 0.95, depth * 0.22);
        stall2.castShadow = true;
        group.add(floor, stall1, stall2);
    } else if (type === 'wall') {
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
            if (child.isMesh && child.material && !child.userData.isWindow) {
                const matClone = child.material.clone();
                matClone.emissive = new THREE.Color(tint);
                matClone.emissiveIntensity = 0.15;
                child.material = matClone;
            }
        });
    }
}
