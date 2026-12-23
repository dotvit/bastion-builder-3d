import * as THREE from 'three';
import { CELL_SIZE } from './config.js';
import { state, gridToWorld } from './state.js';
import { scene } from './scene.js';
import { MAT } from './materials.js';

export { setCityLightsLit } from './materials.js';
export { createRoadMesh, refreshRoadsAround, createHealthBar, updateHealthBar } from './roads.js';
export { createBuildingMesh, applyBuildingVisualTier } from './buildings.js';

const animatedParts = [];
const smokeEmitters = [];
const smokePuffs = [];
const smokeGeo = new THREE.DodecahedronGeometry(0.18, 0);

export function registerAnimatedPart(item) {
    animatedParts.push(item);
}

export function registerSmokeEmitter(emitter) {
    smokeEmitters.push(emitter);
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

    registerAnimatedPart({ obj: crystal, axis: 'y', speed: 1.8 });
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
        registerAnimatedPart({ obj: ring, axis: 'z', speed: 0.8 });
    }
    if (stage >= 5) {
        const beacon = new THREE.Mesh(new THREE.OctahedronGeometry(0.9, 0), MAT.windowOn);
        beacon.position.y = 7.2;
        group.add(beacon);
        registerAnimatedPart({ obj: beacon, axis: 'y', speed: 2.2 });
    }
    return group;
}
