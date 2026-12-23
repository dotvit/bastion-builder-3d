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

    // Фундамент (всегда виден)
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

        const win = new THREE.Mesh(new THREE.BoxGeometry(width * 0.35, 0.6, depth + 0.06), MAT.windowOff);
        win.position.y = 1.1;
        win.userData.isWindow = true;
        group.add(walls, roof, win);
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

        const win = new THREE.Mesh(new THREE.BoxGeometry(width + 0.06, 0.9, depth * 0.5), MAT.windowOff);
        win.position.y = 1.9;
        win.userData.isWindow = true;
        group.add(base, tower, win);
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
