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
    wallTrim:    new THREE.MeshLambertMaterial({ color: 0x616161 }),
    towerBase:   new THREE.MeshLambertMaterial({ color: 0x78909c }),
    towerTop:    new THREE.MeshLambertMaterial({ color: 0xc62828 }),
    barracksB:   new THREE.MeshLambertMaterial({ color: 0xb71c1c }),
    barracksR:   new THREE.MeshLambertMaterial({ color: 0x455a64 }),
    houseWall:   new THREE.MeshLambertMaterial({ color: 0xfff3e0 }),
    houseDoor:   new THREE.MeshLambertMaterial({ color: 0x6d4c41 }),
    houseRoofs:  [
        new THREE.MeshLambertMaterial({ color: 0xe53935 }),
        new THREE.MeshLambertMaterial({ color: 0x1e88e5 }),
        new THREE.MeshLambertMaterial({ color: 0x43a047 }),
        new THREE.MeshLambertMaterial({ color: 0xfb8c00 })
    ],
    farmField:   new THREE.MeshLambertMaterial({ color: 0xfdd835 }),
    farmBarn:    new THREE.MeshLambertMaterial({ color: 0xd84315 }),
    windmillBl:  new THREE.MeshLambertMaterial({ color: 0xefebe9 }),
    marketFloor: new THREE.MeshLambertMaterial({ color: 0xb0bec5 }),
    marketRoof1: new THREE.MeshLambertMaterial({ color: 0xff8f00 }),
    marketRoof2: new THREE.MeshLambertMaterial({ color: 0x00897b }),
    sawmillB:    new THREE.MeshLambertMaterial({ color: 0x8d6e63 }),
    sawmillR:    new THREE.MeshLambertMaterial({ color: 0xd84315 }),
    sawBlade:    new THREE.MeshLambertMaterial({ color: 0xeceff1 }),
    quarryB:     new THREE.MeshLambertMaterial({ color: 0x90a4ae }),
    quarryC:     new THREE.MeshLambertMaterial({ color: 0xffb300 }),
    hallB:       new THREE.MeshLambertMaterial({ color: 0xffe082 }),
    hallT:       new THREE.MeshLambertMaterial({ color: 0x1e88e5 }),
    lairBase:    new THREE.MeshLambertMaterial({ color: 0x263238 }),
    lairCrystal: new THREE.MeshBasicMaterial({ color: 0xd500f9 }),
    monumentSt:  new THREE.MeshLambertMaterial({ color: 0xeceff1 }),
    monumentGd:  new THREE.MeshLambertMaterial({ color: 0xffd54f }),
    windowOn:    new THREE.MeshBasicMaterial({ color: 0xffeb3b })
};

const animatedParts = [];

export function updateProceduralAnimations(dt) {
    for (let i = animatedParts.length - 1; i >= 0; i--) {
        const item = animatedParts[i];
        if (!item.obj || !item.obj.parent) {
            animatedParts.splice(i, 1);
            continue;
        }
        if (item.building && item.building.isBroken) continue;

        if (item.axis === 'z') item.obj.rotation.z += item.speed * dt;
        else if (item.axis === 'x') item.obj.rotation.x += item.speed * dt;
        else item.obj.rotation.y += item.speed * dt;
    }
}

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
        { type: 'forest', cells: [[14, 15], [15, 15], [14, 16], [15, 16]] },
        { type: 'forest', cells: [[31, 30], [32, 30], [31, 31], [32, 31]] },
        { type: 'rock',   cells: [[15, 31], [16, 31], [15, 32]] },
        { type: 'rock',   cells: [[30, 14], [31, 14]] },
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

    animatedParts.push({ obj: crystal, axis: 'y', speed: 1.8 });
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
        animatedParts.push({ obj: ring, axis: 'z', speed: 0.8 });
    }
    if (stage >= 5) {
        const beacon = new THREE.Mesh(new THREE.OctahedronGeometry(0.9, 0), MAT.windowOn);
        beacon.position.y = 7.2;
        group.add(beacon);
        animatedParts.push({ obj: beacon, axis: 'y', speed: 2.2 });
    }
    return group;
}

function buildHouseProcedural(width, depth) {
    const group = new THREE.Group();
    const roofMat = MAT.houseRoofs[Math.floor(Math.random() * MAT.houseRoofs.length)];

    const walls = new THREE.Mesh(new THREE.BoxGeometry(width * 0.88, 1.9, depth * 0.88), MAT.houseWall);
    walls.position.y = 0.95;
    walls.castShadow = true;
    walls.receiveShadow = true;

    const roof = new THREE.Mesh(new THREE.ConeGeometry(width * 0.72, 1.5, 4), roofMat);
    roof.position.y = 2.65;
    roof.rotation.y = Math.PI / 4;
    roof.castShadow = true;

    const door = new THREE.Mesh(new THREE.BoxGeometry(0.55, 1.1, 0.15), MAT.houseDoor);
    door.position.set(0, 0.55, depth * 0.44);

    // Светящиеся окна спереди и по бокам
    const winFront1 = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.5, 0.12), MAT.windowOn);
    winFront1.position.set(-width * 0.24, 1.05, depth * 0.44);
    winFront1.userData.isWindow = true;

    const winFront2 = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.5, 0.12), MAT.windowOn);
    winFront2.position.set(width * 0.24, 1.05, depth * 0.44);
    winFront2.userData.isWindow = true;

    const winSide = new THREE.Mesh(new THREE.BoxGeometry(width * 0.9, 0.45, 0.5), MAT.windowOn);
    winSide.position.set(0, 1.05, 0);
    winSide.userData.isWindow = true;

    // Дымоход на случайной стороне крыши
    const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.35, 1.1, 0.35), MAT.wallTrim);
    const sideSign = Math.random() > 0.5 ? 1 : -1;
    chimney.position.set(sideSign * width * 0.2, 2.8, -depth * 0.15);

    group.add(walls, roof, door, winFront1, winFront2, winSide, chimney);
    group.rotation.y = (Math.floor(Math.random() * 4) * Math.PI) / 2;
    return group;
}

function buildFarmProcedural(width, depth) {
    const group = new THREE.Group();
    const field = new THREE.Mesh(new THREE.BoxGeometry(width, 0.22, depth), MAT.farmField);
    field.position.y = 0.11;
    field.receiveShadow = true;

    // Мельница с крутящимися лопастями
    const millBody = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.95, 2.8, 8), MAT.houseWall);
    millBody.position.set(-width * 0.24, 1.4, -depth * 0.24);
    millBody.castShadow = true;

    const millRoof = new THREE.Mesh(new THREE.ConeGeometry(0.85, 1.0, 8), MAT.farmBarn);
    millRoof.position.set(-width * 0.24, 3.3, -depth * 0.24);

    const bladesPivot = new THREE.Group();
    bladesPivot.position.set(-width * 0.24, 2.4, -depth * 0.24 + 0.85);
    const blade1 = new THREE.Mesh(new THREE.BoxGeometry(0.28, 2.6, 0.08), MAT.windmillBl);
    const blade2 = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.28, 0.08), MAT.windmillBl);
    bladesPivot.add(blade1, blade2);

    group.add(field, millBody, millRoof, bladesPivot);
    animatedParts.push({ obj: bladesPivot, axis: 'z', speed: 1.4 });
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

    if (type === 'house') return buildHouseProcedural(width, depth);
    if (type === 'farm') return buildFarmProcedural(width, depth);

    if (type === 'market') {
        const floor = new THREE.Mesh(new THREE.BoxGeometry(width, 0.25, depth), MAT.marketFloor);
        floor.position.y = 0.125;
        const stall1 = new THREE.Mesh(new THREE.BoxGeometry(width * 0.38, 1.4, depth * 0.38), MAT.marketRoof1);
        stall1.position.set(-width * 0.22, 0.9, -depth * 0.22);
        stall1.castShadow = true;
        const stall2 = new THREE.Mesh(new THREE.BoxGeometry(width * 0.38, 1.4, depth * 0.38), MAT.marketRoof2);
        stall2.position.set(width * 0.22, 0.9, depth * 0.22);
        stall2.castShadow = true;
        const fountain = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.85, 0.7, 12), MAT.hallT);
        fountain.position.y = 0.55;
        group.add(floor, stall1, stall2, fountain);
    } else if (type === 'wall') {
        const wall = new THREE.Mesh(new THREE.BoxGeometry(w * CELL_SIZE - 0.05, 1.7, h * CELL_SIZE - 0.05), MAT.wall);
        wall.position.y = 0.85;
        wall.castShadow = true;
        wall.receiveShadow = true;
        const battlement = new THREE.Mesh(new THREE.BoxGeometry(w * CELL_SIZE - 0.25, 0.35, h * CELL_SIZE - 0.25), MAT.wallTrim);
        battlement.position.y = 1.85;
        group.add(wall, battlement);
    } else if (type === 'tower') {
        const base = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.88, 3.2, 8), MAT.towerBase);
        base.position.y = 1.6;
        base.castShadow = true;
        const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 0.85, 0.4, 8), MAT.wallTrim);
        crown.position.y = 3.25;
        const top = new THREE.Mesh(new THREE.ConeGeometry(0.95, 1.2, 8), MAT.towerTop);
        top.position.y = 4.0;
        top.castShadow = true;
        group.add(base, crown, top);
    } else if (type === 'barracks') {
        const base = new THREE.Mesh(new THREE.BoxGeometry(width, 1.8, depth), MAT.barracksB);
        base.position.y = 0.9;
        base.castShadow = true;
        const roof = new THREE.Mesh(new THREE.BoxGeometry(width * 1.05, 0.5, depth * 1.05), MAT.barracksR);
        roof.position.y = 2.05;
        roof.castShadow = true;
        group.add(base, roof);
    } else if (type === 'sawmill') {
        const base = new THREE.Mesh(new THREE.BoxGeometry(width * 0.75, 1.4, depth * 0.8), MAT.sawmillB);
        base.position.set(-width * 0.08, 0.7, 0);
        base.castShadow = true;
        const roof = new THREE.Mesh(new THREE.BoxGeometry(width * 0.85, 0.35, depth * 0.85), MAT.sawmillR);
        roof.position.set(-width * 0.08, 1.55, 0);

        // Крутящаяся циркулярная пила и стопка брёвен
        const saw = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.08, 16), MAT.sawBlade);
        saw.rotation.z = Math.PI / 2;
        saw.position.set(width * 0.34, 0.75, 0);
        animatedParts.push({ obj: saw, axis: 'x', speed: 6.0 });

        const log1 = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 1.6, 8), MAT.trunk);
        log1.rotation.x = Math.PI / 2;
        log1.position.set(width * 0.34, 0.22, -0.6);
        group.add(base, roof, saw, log1);
    } else if (type === 'quarry') {
        const base = new THREE.Mesh(new THREE.BoxGeometry(width, 1.2, depth), MAT.quarryB);
        base.position.y = 0.6;
        base.castShadow = true;
        const crane = new THREE.Mesh(new THREE.BoxGeometry(0.35, 2.6, 0.35), MAT.quarryC);
        crane.position.set(width * 0.25, 1.8, 0);
        group.add(base, crane);
    } else if (type === 'hall') {
        const base = new THREE.Mesh(new THREE.BoxGeometry(width, 3.4, depth), MAT.hallB);
        base.position.y = 1.7;
        base.castShadow = true;
        const win = new THREE.Mesh(new THREE.BoxGeometry(width + 0.08, 0.8, depth * 0.55), MAT.windowOn);
        win.position.y = 1.8;
        win.userData.isWindow = true;
        const tower = new THREE.Mesh(new THREE.BoxGeometry(width * 0.38, 3.0, depth * 0.38), MAT.hallT);
        tower.position.y = 4.4;
        tower.castShadow = true;
        group.add(base, win, tower);
    }
    return group;
}

export function applyBuildingVisualTier(building) {
    const tier = Math.floor((building.level - 1) / 10);
    const scaleBoost = 1 + Math.min(tier * 0.05, 0.3);
    building.mesh.scale.set(scaleBoost, scaleBoost, scaleBoost);

    // Процедурная достройка верхнего яруса на 10-м и 20-м уровнях
    if (tier >= 1 && !building.hasTier1Addon && building.type !== 'road' && building.type !== 'wall') {
        building.hasTier1Addon = true;
        const addon = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.9, 1.1), MAT.monumentSt);
        addon.position.y = 2.8;
        addon.castShadow = true;
        building.mesh.add(addon);
    }
    if (tier >= 2 && !building.hasTier2Addon && building.type !== 'road' && building.type !== 'wall') {
        building.hasTier2Addon = true;
        const spire = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.3, 6), MAT.monumentGd);
        spire.position.y = 3.9;
        spire.castShadow = true;
        building.mesh.add(spire);
    }
}
