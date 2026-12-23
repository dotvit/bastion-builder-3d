import * as THREE from 'three';
import { MAX_GRID, CELL_SIZE } from './config.js';
import { state, gridToWorld } from './state.js';
import { scene } from './scene.js';

const MAT = {
    trunk:       new THREE.MeshLambertMaterial({ color: 0x5d4037 }),
    timber:      new THREE.MeshLambertMaterial({ color: 0x4e342e }),
    plank:       new THREE.MeshLambertMaterial({ color: 0xa1887f }),
    crown:       new THREE.MeshLambertMaterial({ color: 0x2e7d32 }),
    crownLight:  new THREE.MeshLambertMaterial({ color: 0x43a047 }),
    bush:        new THREE.MeshLambertMaterial({ color: 0x558b2f }),
    rock:        new THREE.MeshLambertMaterial({ color: 0x757575 }),
    stoneDark:   new THREE.MeshLambertMaterial({ color: 0x546e7a }),
    stoneLight:  new THREE.MeshLambertMaterial({ color: 0xb0bec5 }),
    dirtEdge:    new THREE.MeshLambertMaterial({ color: 0x6d5c4d }),
    wall:        new THREE.MeshLambertMaterial({ color: 0x90a4ae }),
    wallTrim:    new THREE.MeshLambertMaterial({ color: 0x455a64 }),
    towerBase:   new THREE.MeshLambertMaterial({ color: 0x78909c }),
    towerTop:    new THREE.MeshLambertMaterial({ color: 0xc62828 }),
    guardArmor:  new THREE.MeshLambertMaterial({ color: 0x1e88e5 }),
    guardHelm:   new THREE.MeshLambertMaterial({ color: 0xeceff1 }),
    barracksB:   new THREE.MeshLambertMaterial({ color: 0xb71c1c }),
    barracksR:   new THREE.MeshLambertMaterial({ color: 0x37474f }),
    houseWall:   new THREE.MeshLambertMaterial({ color: 0xfff8e1 }),
    houseDoor:   new THREE.MeshLambertMaterial({ color: 0x5d4037 }),
    houseRoofs:  [
        new THREE.MeshLambertMaterial({ color: 0xd32f2f }),
        new THREE.MeshLambertMaterial({ color: 0x1976d2 }),
        new THREE.MeshLambertMaterial({ color: 0x388e3c }),
        new THREE.MeshLambertMaterial({ color: 0xf57c00 })
    ],
    soil:        new THREE.MeshLambertMaterial({ color: 0x6d4c41 }),
    wheat:       new THREE.MeshLambertMaterial({ color: 0xfdd835 }),
    farmBarn:    new THREE.MeshLambertMaterial({ color: 0xc62828 }),
    windmillBl:  new THREE.MeshLambertMaterial({ color: 0xf5f5f5 }),
    marketFloor: new THREE.MeshLambertMaterial({ color: 0xcfd8dc }),
    marketRoof1: new THREE.MeshLambertMaterial({ color: 0xff8f00 }),
    marketRoof2: new THREE.MeshLambertMaterial({ color: 0x00897b }),
    water:       new THREE.MeshLambertMaterial({ color: 0x29b6f6 }),
    sawBlade:    new THREE.MeshLambertMaterial({ color: 0xeceff1 }),
    gold:        new THREE.MeshLambertMaterial({ color: 0xffca28 }),
    hallB:       new THREE.MeshLambertMaterial({ color: 0xffe082 }),
    hallT:       new THREE.MeshLambertMaterial({ color: 0x1565c0 }),
    lairBase:    new THREE.MeshLambertMaterial({ color: 0x263238 }),
    lairCrystal: new THREE.MeshBasicMaterial({ color: 0xd500f9 }),
    monumentSt:  new THREE.MeshLambertMaterial({ color: 0xeceff1 }),
    monumentGd:  new THREE.MeshLambertMaterial({ color: 0xffd54f }),
    windowOn:    new THREE.MeshBasicMaterial({ color: 0xffeb3b }),
    windowOff:   new THREE.MeshLambertMaterial({ color: 0x37474f }),
    smoke:       new THREE.MeshBasicMaterial({ color: 0xf5f5f5, transparent: true, opacity: 0.55 })
};

let cityIsNight = false;
const animatedParts = [];
const smokeEmitters = [];
const smokePuffs = [];
const smokeGeo = new THREE.DodecahedronGeometry(0.18, 0);

function getWindowMat() {
    return cityIsNight ? MAT.windowOn : MAT.windowOff;
}

export function setCityLightsLit(isNight) {
    if (cityIsNight === isNight) return;
    cityIsNight = isNight;
    const targetMat = getWindowMat();

    state.buildingsList.forEach(b => {
        if (b.isBroken || !b.mesh) return;
        b.mesh.traverse(child => {
            if (child.userData && child.userData.isWindow) {
                child.material = targetMat;
            }
        });
    });
}

export function updateProceduralAnimations(dt) {
    for (let i = animatedParts.length - 1; i >= 0; i--) {
        const item = animatedParts[i];
        if (!item.obj || !item.obj.parent) {
            animatedParts.splice(i, 1);
            continue;
        }
        if (item.building && item.building.isBroken) continue;

        if (item.bob) {
            item.phase = (item.phase || 0) + item.speed * dt;
            item.obj.position.y = item.baseY + Math.sin(item.phase) * item.bob;
        } else if (item.axis === 'z') {
            item.obj.rotation.z += item.speed * dt;
        } else if (item.axis === 'x') {
            item.obj.rotation.x += item.speed * dt;
        } else {
            item.obj.rotation.y += item.speed * dt;
        }
    }

    state.buildingsList.forEach(b => {
        if (b.type === 'tower' && b.guardMesh) {
            b.guardMesh.visible = !b.isBroken && (b.assignedSoldiers || 0) > 0;
        }
    });

    for (let i = smokeEmitters.length - 1; i >= 0; i--) {
        const em = smokeEmitters[i];
        if (!em.parent || !em.parent.parent) {
            smokeEmitters.splice(i, 1);
            continue;
        }
        em.timer -= dt;
        if (em.timer <= 0) {
            em.timer = 1.4 + Math.random() * 0.8;
            const worldPos = new THREE.Vector3();
            em.obj.getWorldPosition(worldPos);
            const puff = new THREE.Mesh(smokeGeo, MAT.smoke.clone());
            puff.position.copy(worldPos);
            scene.add(puff);
            smokePuffs.push({ mesh: puff, life: 0, maxLife: 2.4 });
        }
    }

    for (let i = smokePuffs.length - 1; i >= 0; i--) {
        const p = smokePuffs[i];
        p.life += dt;
        if (p.life >= p.maxLife) {
            scene.remove(p.mesh);
            p.mesh.material.dispose();
            smokePuffs.splice(i, 1);
        } else {
            const t = p.life / p.maxLife;
            p.mesh.position.y += 0.9 * dt;
            p.mesh.position.x += 0.35 * dt;
            const s = 0.7 + t * 1.6;
            p.mesh.scale.set(s, s, s);
            p.mesh.material.opacity = 0.55 * (1 - t);
        }
    }
}
function createCobbleMaterial() {
    const size = 256;
    const cCanvas = document.createElement('canvas');
    cCanvas.width = size;
    cCanvas.height = size;
    const ctx = cCanvas.getContext('2d');

    const bCanvas = document.createElement('canvas');
    bCanvas.width = size;
    bCanvas.height = size;
    const bCtx = bCanvas.getContext('2d');

    ctx.fillStyle = '#6e6254';
    ctx.fillRect(0, 0, size, size);
    bCtx.fillStyle = '#252525';
    bCtx.fillRect(0, 0, size, size);

    const stoneColors = ['#b0b8c1', '#9aa5b1', '#c2b9ac', '#8b97a4', '#d1c7b8'];
    const rows = 6;
    const cols = 6;
    const cellW = size / cols;
    const cellH = size / rows;

    for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
            const jitterX = Math.sin(r * 7 + c * 13) * 3;
            const jitterY = Math.cos(r * 11 + c * 5) * 3;
            const offsetX = (r % 2) * (cellW * 0.48);
            const cx = ((c * cellW + offsetX) % size) + cellW * 0.1 + jitterX;
            const cy = r * cellH + cellH * 0.1 + jitterY;
            const w = cellW * 0.76;
            const h = cellH * 0.74;

            ctx.fillStyle = stoneColors[(r * 5 + c * 3) % stoneColors.length];
            ctx.beginPath();
            ctx.roundRect(cx, cy, w, h, 8);
            ctx.fill();

            bCtx.fillStyle = '#e5e5e5';
            bCtx.beginPath();
            bCtx.roundRect(cx, cy, w, h, 8);
            bCtx.fill();
        }
    }

    const map = new THREE.CanvasTexture(cCanvas);
    map.wrapS = THREE.RepeatWrapping;
    map.wrapT = THREE.RepeatWrapping;

    const bumpMap = new THREE.CanvasTexture(bCanvas);
    bumpMap.wrapS = THREE.RepeatWrapping;
    bumpMap.wrapT = THREE.RepeatWrapping;

    return new THREE.MeshStandardMaterial({
        map,
        bumpMap,
        bumpScale: 0.16,
        roughness: 0.82
    });
}

const COBBLE_MAT = createCobbleMaterial();
const PLAZA_TRIM_MAT = new THREE.MeshLambertMaterial({ color: 0x90a4ae });

function isRoadAt(gx, gz) {
    if (gx < 0 || gx >= MAX_GRID || gz < 0 || gz >= MAX_GRID) return false;
    const cell = state.gridData[gx][gz];
    return Boolean(cell && cell.type === 'road');
}

export function createRoadMesh(gx, gz) {
    const group = new THREE.Group();
    const s = CELL_SIZE;

    const dirtBed = new THREE.Mesh(new THREE.BoxGeometry(s * 0.94, 0.04, s * 0.94), MAT.dirtEdge);
    dirtBed.position.y = 0.02;
    dirtBed.receiveShadow = true;
    group.add(dirtBed);

    const n = isRoadAt(gx, gz - 1);
    const south = isRoadAt(gx, gz + 1);
    const w = isRoadAt(gx - 1, gz);
    const e = isRoadAt(gx + 1, gz);
    const neighbors = (n ? 1 : 0) + (south ? 1 : 0) + (w ? 1 : 0) + (e ? 1 : 0);

    const roadW = s * 0.64;
    const armLen = s * 0.5;

    const hubRadius = neighbors >= 3 ? roadW * 0.68 : roadW * 0.5;
    const centerDisc = new THREE.Mesh(new THREE.CylinderGeometry(hubRadius, hubRadius * 1.05, 0.09, 20), COBBLE_MAT);
    centerDisc.position.y = 0.045;
    centerDisc.receiveShadow = true;
    group.add(centerDisc);

    if (n) {
        const arm = new THREE.Mesh(new THREE.BoxGeometry(roadW, 0.09, armLen), COBBLE_MAT);
        arm.position.set(0, 0.045, -armLen / 2);
        arm.receiveShadow = true;
        group.add(arm);
    }
    if (south) {
        const arm = new THREE.Mesh(new THREE.BoxGeometry(roadW, 0.09, armLen), COBBLE_MAT);
        arm.position.set(0, 0.045, armLen / 2);
        arm.receiveShadow = true;
        group.add(arm);
    }
    if (w) {
        const arm = new THREE.Mesh(new THREE.BoxGeometry(armLen, 0.09, roadW), COBBLE_MAT);
        arm.position.set(-armLen / 2, 0.045, 0);
        arm.receiveShadow = true;
        group.add(arm);
    }
    if (e) {
        const arm = new THREE.Mesh(new THREE.BoxGeometry(armLen, 0.09, roadW), COBBLE_MAT);
        arm.position.set(armLen / 2, 0.045, 0);
        arm.receiveShadow = true;
        group.add(arm);
    }

    if (neighbors === 4) {
        const ring = new THREE.Mesh(new THREE.RingGeometry(0.28, 0.42, 16), PLAZA_TRIM_MAT);
        ring.rotation.x = -Math.PI / 2;
        ring.position.y = 0.095;
        group.add(ring);
    }

    if (neighbors === 1) {
        const stepGeo = new THREE.CylinderGeometry(0.16, 0.19, 0.08, 10);
        const dirX = w ? 1 : (e ? -1 : 0);
        const dirZ = n ? 1 : (south ? -1 : 0);
        const stone = new THREE.Mesh(stepGeo, PLAZA_TRIM_MAT);
        stone.position.set(dirX * 0.52, 0.04, dirZ * 0.52);
        stone.receiveShadow = true;
        group.add(stone);
    }

    if (neighbors >= 3) {
        const fx = s * 0.38;
        const fz = s * 0.38;
        const base = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 0.25, 8), MAT.stoneDark);
        base.position.set(fx, 0.125, fz);
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.06, 1.35, 6), MAT.timber);
        pole.position.set(fx, 0.85, fz);
        const cap = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.16, 4), MAT.wallTrim);
        cap.position.set(fx, 1.65, fz);
        cap.rotation.y = Math.PI / 4;
        const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.24, 0.2), getWindowMat());
        lamp.position.set(fx, 1.48, fz);
        lamp.userData.isWindow = true;
        group.add(base, pole, cap, lamp);
    }

    return group;
}

export function refreshRoadsAround(gx, gz) {
    const coords = [
        [gx, gz], [gx, gz - 1], [gx, gz + 1], [gx - 1, gz], [gx + 1, gz]
    ];
    coords.forEach(([x, z]) => {
        if (x < 0 || x >= MAX_GRID || z < 0 || z >= MAX_GRID) return;
        const cell = state.gridData[x][z];
        if (cell && cell.type === 'road') {
            scene.remove(cell.mesh);
            const newMesh = createRoadMesh(x, z);
            const pos = gridToWorld(x, z, 1, 1);
            newMesh.position.set(pos.x, 0, pos.z);
            scene.add(newMesh);
            cell.mesh = newMesh;
        }
    });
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
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.22, 0.9, 7), MAT.trunk);
        trunk.position.y = 0.45;
        const c1 = new THREE.Mesh(new THREE.ConeGeometry(0.82, 1.4, 7), MAT.crown);
        c1.position.y = 1.3;
        c1.castShadow = true;
        const c2 = new THREE.Mesh(new THREE.ConeGeometry(0.6, 1.3, 7), MAT.crownLight);
        c2.position.y = 2.05;
        c2.castShadow = true;
        group.add(trunk, c1, c2);
    } else if (resType === 'rock') {
        const r1 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.75, 0), MAT.rock);
        r1.position.set(-0.15, 0.5, 0);
        r1.scale.set(1.1, 0.75, 0.95);
        r1.castShadow = true;
        const r2 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.45, 0), MAT.stoneLight);
        r2.position.set(0.45, 0.35, 0.25);
        r2.castShadow = true;
        group.add(r1, r2);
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
    const base = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.9, 1.6, 6), MAT.lairBase);
    base.position.y = 0.8;
    base.castShadow = true;

    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.35, 0.14, 6, 12), MAT.wallTrim);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 1.6;

    const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.85, 0), MAT.lairCrystal);
    crystal.position.y = 2.7;
    group.add(base, ring, crystal);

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

function createPitchedRoof(w, d, height, mat) {
    const shape = new THREE.Shape();
    shape.moveTo(-w / 2, 0);
    shape.lineTo(w / 2, 0);
    shape.lineTo(0, height);
    shape.closePath();

    const geo = new THREE.ExtrudeGeometry(shape, { depth: d, bevelEnabled: false });
    geo.translate(0, 0, -d / 2);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = true;
    return mesh;
}

function getRotationFacingRoad(gx, gz, w, h) {
    for (let x = gx; x < gx + w; x++) {
        if (isRoadAt(x, gz + h)) return 0;
    }
    for (let x = gx; x < gx + w; x++) {
        if (isRoadAt(x, gz - 1)) return Math.PI;
    }
    for (let z = gz; z < gz + h; z++) {
        if (isRoadAt(gx + w, z)) return Math.PI / 2;
    }
    for (let z = gz; z < gz + h; z++) {
        if (isRoadAt(gx - 1, z)) return -Math.PI / 2;
    }
    return 0;
}

function buildHouseCozy(width, depth, gx, gz, cellW, cellH) {
    const group = new THREE.Group();
    const roofMat = MAT.houseRoofs[Math.floor(Math.random() * MAT.houseRoofs.length)];
    const w = width * 0.76;
    const d = depth * 0.72;

    const plinth = new THREE.Mesh(new THREE.BoxGeometry(w + 0.16, 0.35, d + 0.16), MAT.stoneDark);
    plinth.position.y = 0.175;
    plinth.receiveShadow = true;

    const walls = new THREE.Mesh(new THREE.BoxGeometry(w, 1.65, d), MAT.houseWall);
    walls.position.y = 1.175;
    walls.castShadow = true;
    walls.receiveShadow = true;

    const belt = new THREE.Mesh(new THREE.BoxGeometry(w + 0.08, 0.12, d + 0.08), MAT.timber);
    belt.position.y = 1.2;

    const roof = createPitchedRoof(w + 0.45, d + 0.45, 1.35, roofMat);
    roof.position.y = 2.0;

    const door = new THREE.Mesh(new THREE.BoxGeometry(0.52, 1.0, 0.12), MAT.houseDoor);
    door.position.set(-w * 0.18, 0.82, d / 2 + 0.04);
    const porch = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.1, 0.42), roofMat);
    porch.position.set(-w * 0.18, 1.4, d / 2 + 0.18);

    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.6, 0.1), MAT.timber);
    frame.position.set(w * 0.22, 1.15, d / 2 + 0.03);
    const winFront = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.46, 0.13), getWindowMat());
    winFront.position.set(w * 0.22, 1.15, d / 2 + 0.03);
    winFront.userData.isWindow = true;

    const winSide = new THREE.Mesh(new THREE.BoxGeometry(w + 0.08, 0.46, 0.46), getWindowMat());
    winSide.position.set(0, 1.15, 0);
    winSide.userData.isWindow = true;

    const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.34, 1.25, 0.34), MAT.wallTrim);
    chimney.position.set(-w * 0.25, 2.75, -d * 0.15);
    const chimTop = new THREE.Object3D();
    chimTop.position.set(-w * 0.25, 3.45, -d * 0.15);
    group.add(chimTop);
    smokeEmitters.push({ obj: chimTop, parent: group, timer: Math.random() * 1.5 });

    const bush1 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.32, 0), MAT.bush);
    bush1.position.set(w * 0.56, 0.28, d * 0.35);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.48, 8), MAT.plank);
    barrel.position.set(-w * 0.54, 0.24, d * 0.32);

    group.add(plinth, walls, belt, roof, door, porch, frame, winFront, winSide, chimney, bush1, barrel);
    group.rotation.y = getRotationFacingRoad(gx, gz, cellW, cellH);
    return group;
}
function buildFieldDetailed(width, depth) {
    const group = new THREE.Group();
    const soil = new THREE.Mesh(new THREE.BoxGeometry(width * 0.94, 0.12, depth * 0.94), MAT.soil);
    soil.position.y = 0.06;
    soil.receiveShadow = true;
    group.add(soil);

    const rowGeo = new THREE.BoxGeometry(width * 0.82, 0.24, depth * 0.14);
    for (let i = 0; i < 4; i++) {
        const zOff = -depth * 0.33 + i * (depth * 0.22);
        const row = new THREE.Mesh(rowGeo, MAT.wheat);
        row.position.set(0, 0.22, zOff);
        group.add(row);
    }

    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 1.15, 5), MAT.timber);
    post.position.set(width * 0.28, 0.62, depth * 0.28);
    const cross = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.05, 0.05), MAT.timber);
    cross.position.set(width * 0.28, 0.85, depth * 0.28);
    const shirt = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.45, 5), MAT.barracksB);
    shirt.position.set(width * 0.28, 0.72, depth * 0.28);
    const hat = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.18, 6), MAT.wheat);
    hat.position.set(width * 0.28, 1.15, depth * 0.28);

    group.add(post, cross, shirt, hat);
    return group;
}

function buildMillDetailed(width, depth, gx, gz, cellW, cellH) {
    const group = new THREE.Group();
    const base = new THREE.Mesh(new THREE.CylinderGeometry(width * 0.32, width * 0.38, 1.1, 8), MAT.stoneDark);
    base.position.y = 0.55;
    base.castShadow = true;

    const body = new THREE.Mesh(new THREE.CylinderGeometry(width * 0.24, width * 0.32, 2.0, 8), MAT.houseWall);
    body.position.y = 2.1;
    body.castShadow = true;

    const roof = new THREE.Mesh(new THREE.ConeGeometry(width * 0.31, 0.95, 8), MAT.farmBarn);
    roof.position.y = 3.55;
    roof.castShadow = true;

    const bladesPivot = new THREE.Group();
    bladesPivot.position.set(0, 2.55, width * 0.29);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.22, 8), MAT.timber);
    hub.rotation.x = Math.PI / 2;
    bladesPivot.add(hub);

    for (let a = 0; a < 4; a++) {
        const arm = new THREE.Group();
        arm.rotation.z = (a * Math.PI) / 2;
        const spar = new THREE.Mesh(new THREE.BoxGeometry(0.07, 1.35, 0.07), MAT.timber);
        spar.position.y = 0.68;
        const sail = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.95, 0.04), MAT.windmillBl);
        sail.position.set(0.13, 0.8, 0.02);
        arm.add(spar, sail);
        bladesPivot.add(arm);
    }

    const sack1 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.22, 0), MAT.windmillBl);
    sack1.position.set(-0.45, 0.2, width * 0.34);
    const sack2 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.2, 0), MAT.windmillBl);
    sack2.position.set(0.45, 0.18, width * 0.34);

    group.add(base, body, roof, bladesPivot, sack1, sack2);
    animatedParts.push({ obj: bladesPivot, axis: 'z', speed: 1.7 });
    group.rotation.y = getRotationFacingRoad(gx, gz, cellW, cellH);
    return group;
}

function buildBarnDetailed(width, depth, gx, gz, cellW, cellH) {
    const group = new THREE.Group();
    const w = width * 0.82;
    const d = depth * 0.78;

    const plinth = new THREE.Mesh(new THREE.BoxGeometry(w + 0.14, 0.25, d + 0.14), MAT.stoneDark);
    plinth.position.y = 0.125;

    const body = new THREE.Mesh(new THREE.BoxGeometry(w, 1.65, d), MAT.farmBarn);
    body.position.y = 1.075;
    body.castShadow = true;

    const roof = createPitchedRoof(w + 0.38, d + 0.38, 1.15, MAT.timber);
    roof.position.y = 1.9;

    const gate = new THREE.Mesh(new THREE.BoxGeometry(0.85, 1.1, 0.1), MAT.windmillBl);
    gate.position.set(0, 0.8, d / 2 + 0.04);
    const loft = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.42, 0.12), MAT.wheat);
    loft.position.set(0, 2.25, d / 2 + 0.16);

    const hay = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 0.55, 8), MAT.wheat);
    hay.position.set(w * 0.54, 0.28, -d * 0.2);

    group.add(plinth, body, roof, gate, loft, hay);
    group.rotation.y = getRotationFacingRoad(gx, gz, cellW, cellH);
    return group;
}

function buildBakeryDetailed(width, depth, gx, gz, cellW, cellH) {
    const group = new THREE.Group();
    const w = width * 0.76;
    const d = depth * 0.72;

    const plinth = new THREE.Mesh(new THREE.BoxGeometry(w + 0.14, 0.28, d + 0.14), MAT.stoneDark);
    plinth.position.y = 0.14;

    const walls = new THREE.Mesh(new THREE.BoxGeometry(w, 1.55, d), MAT.houseWall);
    walls.position.y = 1.05;
    walls.castShadow = true;

    const roof = createPitchedRoof(w + 0.4, d + 0.4, 1.2, MAT.marketRoof1);
    roof.position.y = 1.82;

    const oven = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.95, 0.75), MAT.rock);
    oven.position.set(w * 0.46, 0.62, -d * 0.1);
    oven.castShadow = true;

    const fire = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.32, 0.1), MAT.windowOn);
    fire.position.set(w * 0.46, 0.55, -d * 0.1 + 0.38);

    const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.32, 1.5, 0.32), MAT.wallTrim);
    chimney.position.set(w * 0.46, 1.85, -d * 0.1);
    const chimTop = new THREE.Object3D();
    chimTop.position.set(w * 0.46, 2.65, -d * 0.1);
    group.add(chimTop);
    smokeEmitters.push({ obj: chimTop, parent: group, timer: 0.5 });

    const counter = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.45, 0.35), MAT.plank);
    counter.position.set(-w * 0.12, 0.35, d / 2 + 0.22);
    const bread = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.14, 0.22), MAT.gold);
    bread.position.set(-w * 0.12, 0.62, d / 2 + 0.22);

    group.add(plinth, walls, roof, oven, fire, chimney, counter, bread);
    group.rotation.y = getRotationFacingRoad(gx, gz, cellW, cellH);
    return group;
}
function buildSawmillCozy(width, depth) {
    const group = new THREE.Group();
    const deck = new THREE.Mesh(new THREE.BoxGeometry(width, 0.18, depth), MAT.plank);
    deck.position.y = 0.09;
    deck.receiveShadow = true;

    const shedW = width * 0.56;
    const shedD = depth * 0.76;
    const postGeo = new THREE.BoxGeometry(0.18, 1.6, 0.18);
    [[-shedW / 2, -shedD / 2], [shedW / 2, -shedD / 2], [-shedW / 2, shedD / 2], [shedW / 2, shedD / 2]].forEach(([px, pz]) => {
        const p = new THREE.Mesh(postGeo, MAT.timber);
        p.position.set(px - width * 0.12, 0.9, pz);
        group.add(p);
    });

    const roof = new THREE.Mesh(new THREE.BoxGeometry(shedW + 0.35, 0.25, shedD + 0.35), MAT.farmBarn);
    roof.position.set(-width * 0.12, 1.8, 0);
    roof.rotation.z = -0.12;
    roof.castShadow = true;

    const bench = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.65, shedD * 0.8), MAT.timber);
    bench.position.set(width * 0.12, 0.45, 0);

    const sawPivot = new THREE.Group();
    sawPivot.position.set(width * 0.12, 0.88, 0);
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.52, 0.06, 16), MAT.sawBlade);
    disc.rotation.z = Math.PI / 2;
    const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.14, 8), MAT.timber);
    axle.rotation.z = Math.PI / 2;
    sawPivot.add(disc, axle);

    for (let t = 0; t < 8; t++) {
        const angle = (t * Math.PI) / 4;
        const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.18, 0.18), MAT.stoneDark);
        tooth.position.set(0, Math.cos(angle) * 0.52, Math.sin(angle) * 0.52);
        tooth.rotation.x = angle;
        sawPivot.add(tooth);
    }
    animatedParts.push({ obj: sawPivot, axis: 'x', speed: 7.5 });

    const logGeo = new THREE.CylinderGeometry(0.2, 0.2, 1.5, 8);
    [[0.34, 0.32, -0.35], [0.34, 0.32, 0.1], [0.34, 0.66, -0.12]].forEach(([lx, ly, lz]) => {
        const log = new THREE.Mesh(logGeo, MAT.trunk);
        log.rotation.x = Math.PI / 2;
        log.position.set(width * lx, ly, lz);
        group.add(log);
    });

    group.add(deck, roof, bench, sawPivot);
    return group;
}

function buildTowerCozy() {
    const group = new THREE.Group();
    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.05, 0.5, 8), MAT.stoneDark);
    plinth.position.y = 0.25;
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.9, 2.8, 8), MAT.towerBase);
    base.position.y = 1.85;
    base.castShadow = true;
    const gallery = new THREE.Mesh(new THREE.CylinderGeometry(0.96, 0.85, 0.4, 8), MAT.timber);
    gallery.position.y = 3.45;
    const top = new THREE.Mesh(new THREE.ConeGeometry(0.92, 1.15, 8), MAT.towerTop);
    top.position.y = 4.65;
    top.castShadow = true;

    const guard = new THREE.Group();
    guard.position.set(0, 3.65, 0.65);
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 0.42, 6), MAT.guardArmor);
    body.position.y = 0.21;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 8), MAT.guardHelm);
    head.position.y = 0.5;
    const spear = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.85, 4), MAT.timber);
    spear.position.set(0.16, 0.42, 0);
    guard.add(body, head, spear);
    guard.visible = false;

    group.add(plinth, base, gallery, top, guard);
    group.userData.guardMesh = guard;
    return group;
}
function buildQuarryDetailed(width, depth, gx, gz, cellW, cellH) {
    const group = new THREE.Group();
    const yard = new THREE.Mesh(new THREE.BoxGeometry(width * 0.94, 0.12, depth * 0.94), MAT.stoneDark);
    yard.position.y = 0.06;
    yard.receiveShadow = true;

    const shedX = -width * 0.22;
    const shedZ = 0.05;
    const shedW = width * 0.42;
    const shedD = depth * 0.68;

    const postGeo = new THREE.BoxGeometry(0.14, 1.55, 0.14);
    [[-shedW / 2, -shedD / 2], [shedW / 2, -shedD / 2], [-shedW / 2, shedD / 2], [shedW / 2, shedD / 2]].forEach(([px, pz]) => {
        const post = new THREE.Mesh(postGeo, MAT.timber);
        post.position.set(shedX + px, 0.85, shedZ + pz);
        group.add(post);
    });

    const shedRoof = createPitchedRoof(shedW + 0.35, shedD + 0.3, 0.75, MAT.farmBarn);
    shedRoof.position.set(shedX, 1.62, shedZ);

    const workbench = new THREE.Mesh(new THREE.BoxGeometry(shedW * 0.65, 0.52, shedD * 0.55), MAT.plank);
    workbench.position.set(shedX, 0.36, shedZ);
    const workBlock = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.34, 0.42), MAT.stoneLight);
    workBlock.position.set(shedX, 0.78, shedZ);

    const rockMain = new THREE.Mesh(new THREE.DodecahedronGeometry(0.75, 0), MAT.rock);
    rockMain.position.set(width * 0.24, 0.52, -depth * 0.22);
    rockMain.scale.set(1.05, 0.85, 0.95);
    rockMain.castShadow = true;

    const rockSide = new THREE.Mesh(new THREE.DodecahedronGeometry(0.45, 0), MAT.stoneLight);
    rockSide.position.set(width * 0.06, 0.34, -depth * 0.32);

    const craneX = width * 0.22;
    const craneZ = depth * 0.08;
    const legGeo = new THREE.CylinderGeometry(0.08, 0.1, 2.15, 6);

    const leg1 = new THREE.Mesh(legGeo, MAT.timber);
    leg1.position.set(craneX - 0.35, 1.05, craneZ - 0.35);
    leg1.rotation.set(0.22, 0, -0.22);
    const leg2 = new THREE.Mesh(legGeo, MAT.timber);
    leg2.position.set(craneX + 0.35, 1.05, craneZ - 0.35);
    leg2.rotation.set(0.22, 0, 0.22);
    const leg3 = new THREE.Mesh(legGeo, MAT.timber);
    leg3.position.set(craneX, 1.05, craneZ + 0.42);
    leg3.rotation.set(-0.26, 0, 0);

    const hoistGroup = new THREE.Group();
    hoistGroup.position.set(craneX, 1.15, craneZ);
    const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.85, 4), MAT.wallTrim);
    rope.position.y = 0.42;
    const liftedStone = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.32, 0.42), MAT.stoneLight);
    hoistGroup.add(rope, liftedStone);
    animatedParts.push({ obj: hoistGroup, baseY: 1.05, bob: 0.24, speed: 2.0 });

    const cart = new THREE.Group();
    cart.position.set(width * 0.16, 0.28, depth * 0.34);
    const cartBed = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.18, 0.46), MAT.plank);
    const cargo1 = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.24, 0.34), MAT.stoneLight);
    cargo1.position.set(-0.15, 0.2, 0);
    const cargo2 = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.22, 0.32), MAT.rock);
    cargo2.position.set(0.15, 0.19, 0);

    const wheelGeo = new THREE.CylinderGeometry(0.16, 0.16, 0.07, 10);
    wheelGeo.rotateX(Math.PI / 2);
    [[-0.22, -0.25], [0.22, -0.25], [-0.22, 0.25], [0.22, 0.25]].forEach(([wx, wz]) => {
        const wheel = new THREE.Mesh(wheelGeo, MAT.timber);
        wheel.position.set(wx, -0.08, wz);
        cart.add(wheel);
    });
    cart.add(cartBed, cargo1, cargo2);

    group.add(yard, shedRoof, workbench, workBlock, rockMain, rockSide, leg1, leg2, leg3, hoistGroup, cart);
    group.rotation.y = getRotationFacingRoad(gx, gz, cellW, cellH);
    return group;
}
function buildHallDetailed(width, depth, gx, gz, cellW, cellH) {
    const group = new THREE.Group();
    const w = width * 0.88;
    const d = depth * 0.82;

    const step1 = new THREE.Mesh(new THREE.BoxGeometry(w + 0.45, 0.26, d + 0.55), MAT.stoneDark);
    step1.position.y = 0.13;
    step1.receiveShadow = true;
    const step2 = new THREE.Mesh(new THREE.BoxGeometry(w + 0.2, 0.24, d + 0.25), MAT.stoneLight);
    step2.position.y = 0.38;
    step2.receiveShadow = true;

    const mainBody = new THREE.Mesh(new THREE.BoxGeometry(w * 0.62, 2.8, d * 0.86), MAT.hallB);
    mainBody.position.y = 1.9;
    mainBody.castShadow = true;
    mainBody.receiveShadow = true;

    const leftWing = new THREE.Mesh(new THREE.BoxGeometry(w * 0.24, 2.2, d * 0.72), MAT.houseWall);
    leftWing.position.set(-w * 0.38, 1.6, 0);
    leftWing.castShadow = true;

    const rightWing = new THREE.Mesh(new THREE.BoxGeometry(w * 0.24, 2.2, d * 0.72), MAT.houseWall);
    rightWing.position.set(w * 0.38, 1.6, 0);
    rightWing.castShadow = true;

    const mainRoof = createPitchedRoof(w * 0.68, d * 0.94, 1.35, MAT.farmBarn);
    mainRoof.position.y = 3.3;

    const wingRoofGeo = createPitchedRoof(w * 0.28, d * 0.78, 0.9, MAT.hallT);
    const leftRoof = wingRoofGeo.clone();
    leftRoof.position.set(-w * 0.38, 2.7, 0);
    const rightRoof = wingRoofGeo.clone();
    rightRoof.position.set(w * 0.38, 2.7, 0);

    const porticoRoof = createPitchedRoof(w * 0.48, 0.85, 0.65, MAT.farmBarn);
    porticoRoof.position.set(0, 2.35, d * 0.44);

    const colGeo = new THREE.CylinderGeometry(0.11, 0.13, 1.85, 8);
    [-w * 0.19, -w * 0.07, w * 0.07, w * 0.19].forEach(cx => {
        const col = new THREE.Mesh(colGeo, MAT.monumentSt);
        col.position.set(cx, 1.42, d * 0.52);
        group.add(col);
    });

    const door = new THREE.Mesh(new THREE.BoxGeometry(0.75, 1.35, 0.14), MAT.houseDoor);
    door.position.set(0, 1.18, d * 0.43);

    [-w * 0.38, w * 0.38].forEach(wx => {
        const win = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.85, d * 0.76), getWindowMat());
        win.position.set(wx, 1.65, 0);
        win.userData.isWindow = true;
        group.add(win);
    });

    const upperWin = new THREE.Mesh(new THREE.BoxGeometry(w * 0.44, 0.55, d * 0.9), getWindowMat());
    upperWin.position.set(0, 2.75, 0);
    upperWin.userData.isWindow = true;

    const tower = new THREE.Mesh(new THREE.BoxGeometry(w * 0.28, 2.7, d * 0.32), MAT.hallT);
    tower.position.set(0, 4.65, -d * 0.05);
    tower.castShadow = true;

    const clockRim = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.52, 0.12, 16), MAT.gold);
    clockRim.rotation.x = Math.PI / 2;
    clockRim.position.set(0, 5.15, d * 0.12);

    const clockFace = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.14, 16), getWindowMat());
    clockFace.rotation.x = Math.PI / 2;
    clockFace.position.set(0, 5.15, d * 0.12);
    clockFace.userData.isWindow = true;

    const hand = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.32, 0.04), MAT.timber);
    hand.position.set(0, 5.15, d * 0.2);
    animatedParts.push({ obj: hand, axis: 'z', speed: -0.6 });

    const spire = new THREE.Mesh(new THREE.ConeGeometry(w * 0.24, 1.45, 4), MAT.gold);
    spire.position.set(0, 6.72, -d * 0.05);
    spire.rotation.y = Math.PI / 4;
    spire.castShadow = true;

    const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.38, 1.1, 0.38), MAT.wallTrim);
    chimney.position.set(w * 0.38, 3.6, -d * 0.15);
    const chimTop = new THREE.Object3D();
    chimTop.position.set(w * 0.38, 4.2, -d * 0.15);
    group.add(chimTop);
    smokeEmitters.push({ obj: chimTop, parent: group, timer: 0.8 });

    group.add(
        step1, step2, mainBody, leftWing, rightWing,
        mainRoof, leftRoof, rightRoof, porticoRoof,
        door, upperWin, tower, clockRim, clockFace, hand, spire, chimney
    );
    group.rotation.y = getRotationFacingRoad(gx, gz, cellW, cellH);
    return group;
}
export function createBuildingMesh(type, w, h, gx = 0, gz = 0) {
    const width = w * CELL_SIZE - 0.15;
    const depth = h * CELL_SIZE - 0.15;
    const group = new THREE.Group();

    if (type === 'road') return createRoadMesh(gx, gz);
    if (type === 'house') return buildHouseCozy(width, depth, gx, gz, w, h);
    if (type === 'field') return buildFieldDetailed(width, depth);
    if (type === 'mill') return buildMillDetailed(width, depth, gx, gz, w, h);
    if (type === 'barn') return buildBarnDetailed(width, depth, gx, gz, w, h);
    if (type === 'bakery') return buildBakeryDetailed(width, depth, gx, gz, w, h);
    if (type === 'sawmill') return buildSawmillCozy(width, depth);
    if (type === 'tower') return buildTowerCozy();
    if (type === 'quarry') return buildQuarryDetailed(width, depth, gx, gz, w, h);
    if (type === 'hall') return buildHallDetailed(width, depth, gx, gz, w, h);

    if (type === 'market') {
        const floor = new THREE.Mesh(new THREE.BoxGeometry(width, 0.25, depth), MAT.marketFloor);
        floor.position.y = 0.125;
        floor.receiveShadow = true;
        const stalls = [
            [-width * 0.24, -depth * 0.24, MAT.marketRoof1],
            [width * 0.24, -depth * 0.24, MAT.marketRoof2],
            [-width * 0.24, depth * 0.24, MAT.marketRoof2],
            [width * 0.24, depth * 0.24, MAT.marketRoof1]
        ];
        stalls.forEach(([sx, sz, rMat]) => {
            const counter = new THREE.Mesh(new THREE.BoxGeometry(width * 0.32, 0.65, depth * 0.32), MAT.plank);
            counter.position.set(sx, 0.55, sz);
            const canopy = new THREE.Mesh(new THREE.ConeGeometry(width * 0.25, 0.75, 4), rMat);
            canopy.position.set(sx, 1.45, sz);
            canopy.rotation.y = Math.PI / 4;
            canopy.castShadow = true;
            group.add(counter, canopy);
        });
        const fountain = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.9, 0.55, 12), MAT.stoneLight);
        fountain.position.y = 0.5;
        const water = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.6, 12), MAT.water);
        water.position.y = 0.52;
        group.add(floor, fountain, water);
    } else if (type === 'wall') {
        const base = new THREE.Mesh(new THREE.BoxGeometry(w * CELL_SIZE - 0.02, 0.35, h * CELL_SIZE - 0.02), MAT.stoneDark);
        base.position.y = 0.175;
        const wall = new THREE.Mesh(new THREE.BoxGeometry(w * CELL_SIZE - 0.1, 1.45, h * CELL_SIZE - 0.1), MAT.wall);
        wall.position.y = 1.05;
        wall.castShadow = true;
        wall.receiveShadow = true;
        const merlonGeo = new THREE.BoxGeometry(0.45, 0.35, 0.45);
        [[-0.55, -0.55], [0.55, -0.55], [-0.55, 0.55], [0.55, 0.55]].forEach(([mx, mz]) => {
            const m = new THREE.Mesh(merlonGeo, MAT.wallTrim);
            m.position.set(mx, 1.95, mz);
            group.add(m);
        });
        group.add(base, wall);
    } else if (type === 'barracks') {
        const base = new THREE.Mesh(new THREE.BoxGeometry(width * 0.9, 1.75, depth * 0.85), MAT.barracksB);
        base.position.y = 0.88;
        base.castShadow = true;
        const roof = new THREE.Mesh(new THREE.BoxGeometry(width * 0.96, 0.45, depth * 0.92), MAT.barracksR);
        roof.position.y = 1.95;
        roof.castShadow = true;
        const flagPole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.6, 6), MAT.timber);
        flagPole.position.set(width * 0.35, 2.8, depth * 0.3);
        const flag = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.4, 0.06), MAT.gold);
        flag.position.set(width * 0.35 + 0.32, 3.35, depth * 0.3);
        group.add(base, roof, flagPole, flag);
    }
    return group;
}

export function applyBuildingVisualTier(building) {
    const tier = Math.floor((building.level - 1) / 10);
    const scaleBoost = 1 + Math.min(tier * 0.05, 0.3);
    building.mesh.scale.set(scaleBoost, scaleBoost, scaleBoost);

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
