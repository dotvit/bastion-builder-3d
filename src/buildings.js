import * as THREE from 'three';
import { CELL_SIZE } from './config.js';
import { MAT, getWindowMat, getRotationFacingRoad, createPitchedRoof } from './materials.js';
import { createRoadMesh } from './roads.js';
import { registerAnimatedPart, registerSmokeEmitter } from './meshes.js';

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
    registerSmokeEmitter({ obj: chimTop, parent: group, timer: Math.random() * 1.5 });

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
    registerAnimatedPart({ obj: bladesPivot, axis: 'z', speed: 1.7 });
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
    registerSmokeEmitter({ obj: chimTop, parent: group, timer: 0.5 });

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
    registerAnimatedPart({ obj: sawPivot, axis: 'x', speed: 7.5 });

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
    registerAnimatedPart({ obj: hoistGroup, baseY: 1.05, bob: 0.24, speed: 2.0 });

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

function buildWarehouseDetailed(width, depth, gx, gz, cellW, cellH) {
    const group = new THREE.Group();
    const w = width * 0.86;
    const d = depth * 0.82;

    const platform = new THREE.Mesh(new THREE.BoxGeometry(w + 0.18, 0.24, d + 0.22), MAT.stoneDark);
    platform.position.y = 0.12;
    platform.receiveShadow = true;

    const hall = new THREE.Mesh(new THREE.BoxGeometry(w, 1.55, d * 0.78), MAT.plank);
    hall.position.set(0, 1.0, -d * 0.08);
    hall.castShadow = true;

    const roof = createPitchedRoof(w + 0.34, d * 0.84 + 0.25, 1.05, MAT.wallTrim);
    roof.position.set(0, 1.78, -d * 0.08);

    const crate1 = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.38, 0.42), MAT.gold);
    crate1.position.set(-w * 0.28, 0.42, d * 0.36);
    const crate2 = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.34, 0.38), MAT.timber);
    crate2.position.set(w * 0.28, 0.4, d * 0.36);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 0.46, 8), MAT.houseDoor);
    barrel.position.set(0, 0.46, d * 0.38);

    group.add(platform, hall, roof, crate1, crate2, barrel);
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
    registerAnimatedPart({ obj: hand, axis: 'z', speed: -0.6 });

    const spire = new THREE.Mesh(new THREE.ConeGeometry(w * 0.24, 1.45, 4), MAT.gold);
    spire.position.set(0, 6.72, -d * 0.05);
    spire.rotation.y = Math.PI / 4;
    spire.castShadow = true;

    const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.38, 1.1, 0.38), MAT.wallTrim);
    chimney.position.set(w * 0.38, 3.6, -d * 0.15);
    const chimTop = new THREE.Object3D();
    chimTop.position.set(w * 0.38, 4.2, -d * 0.15);
    group.add(chimTop);
    registerSmokeEmitter({ obj: chimTop, parent: group, timer: 0.8 });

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
    if (type === 'warehouse') return buildWarehouseDetailed(width, depth, gx, gz, w, h);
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
