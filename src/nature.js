import * as THREE from 'three';
import { MAX_GRID, CELL_SIZE } from './config.js';
import { state, gridToWorld } from './state.js';
import { scene } from './scene.js';

const natureProps = [];
let flowersInst = null;
let grassTuftsInst = null;
const dummy = new THREE.Object3D();

export function initProceduralNature() {
    const flowerColors = [0xfffde7, 0xfff59d, 0xf8bbd0, 0xe1bee7];
    const flowerGeo = new THREE.ConeGeometry(0.06, 0.22, 5);
    const flowerMat = new THREE.MeshLambertMaterial({ color: 0xffffff });

    const grassGeo = new THREE.ConeGeometry(0.08, 0.26, 4);
    const grassMat = new THREE.MeshLambertMaterial({ color: 0x558b2f });

    for (let gx = 2; gx < MAX_GRID - 2; gx++) {
        for (let gz = 2; gz < MAX_GRID - 2; gz++) {
            if (state.gridData[gx][gz] !== null) continue;
            if (Math.random() > 0.14) continue;

            const pos = gridToWorld(gx, gz, 1, 1);
            const clusterX = pos.x + (Math.random() - 0.5) * (CELL_SIZE * 0.45);
            const clusterZ = pos.z + (Math.random() - 0.5) * (CELL_SIZE * 0.45);

            for (let t = 0; t < 2; t++) {
                natureProps.push({
                    gx, gz,
                    x: clusterX + (Math.random() - 0.5) * 0.28,
                    z: clusterZ + (Math.random() - 0.5) * 0.28,
                    isFlower: false,
                    scale: 0.75 + Math.random() * 0.4,
                    rot: Math.random() * Math.PI * 2,
                    hidden: false
                });
            }

            const flowerCount = 2 + Math.floor(Math.random() * 2);
            const clusterColor = flowerColors[Math.floor(Math.random() * flowerColors.length)];
            for (let f = 0; f < flowerCount; f++) {
                natureProps.push({
                    gx, gz,
                    x: clusterX + (Math.random() - 0.5) * 0.34,
                    z: clusterZ + (Math.random() - 0.5) * 0.34,
                    isFlower: true,
                    scale: 0.7 + Math.random() * 0.35,
                    rot: Math.random() * Math.PI * 2,
                    colorHex: clusterColor,
                    hidden: false
                });
            }
        }
    }

    const flowers = natureProps.filter(p => p.isFlower);
    const tufts = natureProps.filter(p => !p.isFlower);

    flowersInst = new THREE.InstancedMesh(flowerGeo, flowerMat, Math.max(1, flowers.length));
    flowers.forEach((f, idx) => {
        f.instIdx = idx;
        dummy.position.set(f.x, 0.1, f.z);
        dummy.rotation.set(0.12, f.rot, 0.08);
        dummy.scale.set(f.scale, f.scale, f.scale);
        dummy.updateMatrix();
        flowersInst.setMatrixAt(idx, dummy.matrix);
        flowersInst.setColorAt(idx, new THREE.Color(f.colorHex));
    });
    flowersInst.instanceMatrix.needsUpdate = true;
    if (flowersInst.instanceColor) flowersInst.instanceColor.needsUpdate = true;
    scene.add(flowersInst);

    grassTuftsInst = new THREE.InstancedMesh(grassGeo, grassMat, Math.max(1, tufts.length));
    tufts.forEach((p, idx) => {
        p.instIdx = idx;
        dummy.position.set(p.x, 0.11, p.z);
        dummy.rotation.set(0, p.rot, 0);
        dummy.scale.set(p.scale, p.scale, p.scale);
        dummy.updateMatrix();
        grassTuftsInst.setMatrixAt(idx, dummy.matrix);
    });
    grassTuftsInst.instanceMatrix.needsUpdate = true;
    scene.add(grassTuftsInst);
}

let natureCheckTimer = 0;
export function updateNatureVisibility(dt) {
    natureCheckTimer -= dt;
    if (natureCheckTimer > 0) return;
    natureCheckTimer = 0.5;

    let flowersDirty = false;
    let tuftsDirty = false;

    for (let i = 0; i < natureProps.length; i++) {
        const p = natureProps[i];
        const shouldHide = state.gridData[p.gx][p.gz] !== null;
        if (shouldHide !== p.hidden) {
            p.hidden = shouldHide;
            dummy.position.set(p.x, shouldHide ? -5 : 0.1, p.z);
            dummy.rotation.set(0, p.rot, 0);
            const s = shouldHide ? 0.001 : p.scale;
            dummy.scale.set(s, s, s);
            dummy.updateMatrix();

            if (p.isFlower && flowersInst) {
                flowersInst.setMatrixAt(p.instIdx, dummy.matrix);
                flowersDirty = true;
            } else if (!p.isFlower && grassTuftsInst) {
                grassTuftsInst.setMatrixAt(p.instIdx, dummy.matrix);
                tuftsDirty = true;
            }
        }
    }

    if (flowersDirty && flowersInst) flowersInst.instanceMatrix.needsUpdate = true;
    if (tuftsDirty && grassTuftsInst) grassTuftsInst.instanceMatrix.needsUpdate = true;
}
