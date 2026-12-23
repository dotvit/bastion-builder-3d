import * as THREE from 'three';
import { MAX_GRID } from './config.js';
import { state } from './state.js';

export const MAT = {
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

export function getWindowMat() {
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

export function isRoadAt(gx, gz) {
    if (gx < 0 || gx >= MAX_GRID || gz < 0 || gz >= MAX_GRID) return false;
    const cell = state.gridData[gx][gz];
    return Boolean(cell && cell.type === 'road');
}

export function getRotationFacingRoad(gx, gz, w, h) {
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

export function createPitchedRoof(w, d, height, mat) {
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
