import * as THREE from 'three';

const GOBLIN_SKIN  = new THREE.MeshLambertMaterial({ color: 0x558b2f });
const ORC_SKIN     = new THREE.MeshLambertMaterial({ color: 0x33691e });
const SHAMAN_ROBE  = new THREE.MeshLambertMaterial({ color: 0x4a148c });
const LEATHER_MAT  = new THREE.MeshLambertMaterial({ color: 0x4e342e });
const IRON_MAT     = new THREE.MeshLambertMaterial({ color: 0x90a4ae });
const WOOD_CLUB    = new THREE.MeshLambertMaterial({ color: 0x6d4c41 });
const BONE_MAT     = new THREE.MeshLambertMaterial({ color: 0xefebe9 });
const EYE_RED      = new THREE.MeshBasicMaterial({ color: 0xff1744 });
const MAGIC_ORB    = new THREE.MeshBasicMaterial({ color: 0xe040fb });

export function createEnemyMesh(wave = 1, roleOverride = null) {
    const group = new THREE.Group();
    const role = roleOverride || (wave >= 3 && Math.random() < 0.25 ? 'shaman' : (wave >= 2 && Math.random() < 0.35 ? 'brute' : 'raider'));

    const skinMat = role === 'brute' ? ORC_SKIN : GOBLIN_SKIN;
    const armorMat = role === 'shaman' ? SHAMAN_ROBE : LEATHER_MAT;

    // Ноги (для анимации бега)
    const legGeo = new THREE.BoxGeometry(0.11, 0.36, 0.12);
    const leftLeg = new THREE.Mesh(legGeo, LEATHER_MAT);
    leftLeg.position.set(-0.11, 0.18, 0);
    const rightLeg = new THREE.Mesh(legGeo, LEATHER_MAT);
    rightLeg.position.set(0.11, 0.18, 0);

    // Торс
    const torso = role === 'shaman'
        ? new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.26, 0.56, 8), SHAMAN_ROBE)
        : new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.48, 0.24), armorMat);
    torso.position.y = 0.56;
    torso.castShadow = true;

    // Голова, светящиеся глаза и головной убор
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 0.24), skinMat);
    head.position.y = 0.94;
    head.castShadow = true;

    const eyeGeo = new THREE.BoxGeometry(0.045, 0.035, 0.03);
    const eyeL = new THREE.Mesh(eyeGeo, EYE_RED);
    eyeL.position.set(-0.055, 0.96, 0.12);
    const eyeR = new THREE.Mesh(eyeGeo, EYE_RED);
    eyeR.position.set(0.055, 0.96, 0.12);
    group.add(eyeL, eyeR);

    if (role === 'brute') {
        const helm = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.14, 8), IRON_MAT);
        helm.position.y = 1.08;
        const hornGeo = new THREE.ConeGeometry(0.04, 0.22, 5);
        const hornL = new THREE.Mesh(hornGeo, BONE_MAT);
        hornL.position.set(-0.17, 1.12, 0);
        hornL.rotation.z = 0.65;
        const hornR = new THREE.Mesh(hornGeo, BONE_MAT);
        hornR.position.set(0.17, 1.12, 0);
        hornR.rotation.z = -0.65;
        const pauldronGeo = new THREE.SphereGeometry(0.12, 6, 6);
        const pL = new THREE.Mesh(pauldronGeo, IRON_MAT);
        pL.position.set(-0.24, 0.76, 0);
        const pR = new THREE.Mesh(pauldronGeo, IRON_MAT);
        pR.position.set(0.24, 0.76, 0);
        group.add(helm, hornL, hornR, pL, pR);
    } else if (role === 'shaman') {
        const hood = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.34, 7), SHAMAN_ROBE);
        hood.position.y = 1.14;
        group.add(hood);
    } else {
        const earGeo = new THREE.ConeGeometry(0.04, 0.16, 4);
        const earL = new THREE.Mesh(earGeo, skinMat);
        earL.position.set(-0.16, 0.96, 0);
        earL.rotation.z = 1.1;
        const earR = new THREE.Mesh(earGeo, skinMat);
        earR.position.set(0.16, 0.96, 0);
        earR.rotation.z = -1.1;
        group.add(earL, earR);
    }

    // Левая рука (со щитом у налётчика)
    const leftArmPivot = new THREE.Group();
    leftArmPivot.position.set(-0.24, 0.74, 0);
    const leftArm = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.36, 0.09), skinMat);
    leftArm.position.y = -0.15;
    leftArmPivot.add(leftArm);

    if (role === 'raider') {
        const shield = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.05, 8), WOOD_CLUB);
        shield.rotation.x = Math.PI / 2;
        shield.position.set(-0.04, -0.22, 0.14);
        const boss = new THREE.Mesh(new THREE.SphereGeometry(0.07, 6, 6), IRON_MAT);
        boss.position.set(-0.04, -0.22, 0.17);
        leftArmPivot.add(shield, boss);
    }

    // Правая рука (с оружием: кинжал / дубина / магический посох)
    const rightArmPivot = new THREE.Group();
    rightArmPivot.position.set(0.24, 0.74, 0);
    const rightArm = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.36, 0.09), skinMat);
    rightArm.position.y = -0.15;
    rightArmPivot.add(rightArm);

    let orb = null;
    if (role === 'brute') {
        const club = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.04, 0.72, 7), WOOD_CLUB);
        club.position.set(0, -0.28, 0.24);
        club.rotation.x = Math.PI / 2.3;
        const spike = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.08, 0.22), IRON_MAT);
        spike.position.set(0, -0.22, 0.46);
        rightArmPivot.add(club, spike);
    } else if (role === 'shaman') {
        const staff = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 1.15, 6), WOOD_CLUB);
        staff.position.set(0, -0.1, 0.18);
        orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), MAGIC_ORB);
        orb.position.set(0, 0.5, 0.18);
        rightArmPivot.add(staff, orb);
    } else {
        const blade = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.08, 0.42), IRON_MAT);
        blade.position.set(0, -0.28, 0.22);
        rightArmPivot.add(blade);
    }

    group.add(leftLeg, rightLeg, torso, head, leftArmPivot, rightArmPivot);

    const scale = role === 'brute' ? 1.32 : (role === 'shaman' ? 1.08 : 0.94);
    group.scale.set(scale, scale, scale);

    group.userData = {
        role,
        leftLeg,
        rightLeg,
        leftArmPivot,
        rightArmPivot,
        torso,
        orb,
        walkPhase: Math.random() * Math.PI * 2,
        attackPhase: 0,
        hitFlash: 0
    };

    return group;
}
export function animateEnemyMesh(mesh, dt, isAttacking) {
    if (!mesh || !mesh.userData) return;
    const u = mesh.userData;

    if (u.orb) {
        u.orb.rotation.y += dt * 3.5;
        const pulse = 1 + Math.sin(performance.now() * 0.008) * 0.22;
        u.orb.scale.set(pulse, pulse, pulse);
    }

    if (isAttacking) {
        // Анимация боевого замаха оружием по стене или зданию
        u.leftLeg.rotation.x = -0.2;
        u.rightLeg.rotation.x = 0.25;
        u.attackPhase += dt * (u.role === 'brute' ? 6.5 : 10.5);
        const swing = Math.sin(u.attackPhase);
        u.rightArmPivot.rotation.x = -0.9 + swing * 1.15;
        u.leftArmPivot.rotation.x = -0.35 - swing * 0.25;
        u.torso.rotation.x = 0.14 + Math.max(0, swing) * 0.18;
        mesh.position.y = Math.abs(Math.cos(u.attackPhase)) * 0.05;
    } else {
        // Анимация бега и размахивания руками
        const runRate = u.role === 'brute' ? 9 : 14;
        u.walkPhase += dt * runRate;
        const stride = Math.sin(u.walkPhase) * 0.65;
        u.leftLeg.rotation.x = stride;
        u.rightLeg.rotation.x = -stride;
        u.leftArmPivot.rotation.x = -stride * 0.65;
        u.rightArmPivot.rotation.x = stride * 0.65 - 0.25;
        u.torso.rotation.x = 0.12;
        mesh.position.y = Math.abs(Math.sin(u.walkPhase)) * 0.08;
    }
}
