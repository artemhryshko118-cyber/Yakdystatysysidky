import * as THREE from 'three';
import type { TexturePack } from './textures';

export interface ArtemRig {
  root: THREE.Group;
  body: THREE.Group;
  head: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  shadow: THREE.Mesh;
  animate: (t: number, speed: number, sneaking: boolean, hurtTimer: number, interactTimer: number) => void;
}

export interface NatashaRig {
  root: THREE.Group;
  body: THREE.Group;
  head: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  rollingPin: THREE.Group;
  brows: THREE.Group;
  scarfMat: THREE.MeshStandardMaterial;
  hairMat: THREE.MeshStandardMaterial;
  starsGroup: THREE.Group;
  shadow: THREE.Mesh;
  animate: (
    t: number,
    speed: number,
    angerRatio: number,
    mode: 'patrol' | 'alert' | 'confused' | 'prank',
    prankType: string | null,
    prankTimer: number,
    blueHair: boolean
  ) => void;
}

export function createArtemCharacter(textures: TexturePack): ArtemRig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  body.position.y = 0.0;
  root.add(body);

  // Soft contact shadow
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.15, 0.8),
    new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      depthWrite: false,
      opacity: 0.75,
    })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.025;
  root.add(shadow);

  // Materials (varied roughness for tactile read)
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xf4cab0, roughness: 0.62, metalness: 0.0 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: 0x6b7f8c, roughness: 0.86, metalness: 0.0 }); // slate-blue tee matching Artem's photo
  const jeansMat = new THREE.MeshStandardMaterial({ color: 0x354b6e, roughness: 0.9, metalness: 0.0 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x3a2618, roughness: 0.85, metalness: 0.02 }); // short brown hair
  const glassesFrameMat = new THREE.MeshStandardMaterial({ color: 0x1d1f24, roughness: 0.3, metalness: 0.25 });
  const glassLensMat = new THREE.MeshPhysicalMaterial({
    color: 0xdff6ff,
    roughness: 0.06,
    metalness: 0.0,
    transparent: true,
    opacity: 0.34,
    clearcoat: 1.0,
  });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0x2c3648, roughness: 0.65, metalness: 0.0 });
  const soleMat = new THREE.MeshStandardMaterial({ color: 0xf4f1ea, roughness: 0.8, metalness: 0.0 });

  // Legs (pivot at hip y = 0.68)
  const makeLeg = (xOff: number) => {
    const leg = new THREE.Group();
    leg.position.set(xOff, 0.68, 0);
    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.095, 0.54, 12), jeansMat);
    thigh.position.y = -0.27;
    thigh.castShadow = true;
    leg.add(thigh);

    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.13, 0.34), shoeMat);
    shoe.position.set(0, -0.585, 0.06);
    shoe.castShadow = true;
    leg.add(shoe);

    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.04, 0.355), soleMat);
    sole.position.set(0, -0.66, 0.06);
    leg.add(sole);
    return leg;
  };
  const leftLeg = makeLeg(-0.145);
  const rightLeg = makeLeg(0.145);
  body.add(leftLeg, rightLeg);

  // Pelvis / belt band
  const hips = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.23, 0.16, 14), jeansMat);
  hips.position.y = 0.72;
  hips.scale.set(1.06, 1, 0.82);
  hips.castShadow = true;
  body.add(hips);

  // Torso (slate-blue t-shirt)
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.245, 0.56, 16), shirtMat);
  torso.position.y = 1.04;
  torso.scale.set(1.08, 1, 0.76);
  torso.castShadow = true;
  body.add(torso);

  // Shirt collar trim
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.03, 8, 18), shirtMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.set(0, 1.32, 0.02);
  body.add(collar);

  // Neck
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.1, 0.16, 10), skinMat);
  neck.position.y = 1.37;
  body.add(neck);

  // Arms (pivot at shoulder y = 1.24)
  const makeArm = (xOff: number) => {
    const arm = new THREE.Group();
    arm.position.set(xOff, 1.24, 0);

    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.088, 0.24, 10), shirtMat);
    sleeve.position.y = -0.09;
    sleeve.castShadow = true;
    arm.add(sleeve);

    const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.06, 0.34, 10), skinMat);
    forearm.position.y = -0.34;
    forearm.castShadow = true;
    arm.add(forearm);

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.076, 10, 10), skinMat);
    hand.position.y = -0.52;
    hand.castShadow = true;
    arm.add(hand);

    return arm;
  };
  const leftArm = makeArm(-0.33);
  const rightArm = makeArm(0.33);
  body.add(leftArm, rightArm);

  // Head group (pivot at base of skull)
  const head = new THREE.Group();
  head.position.set(0, 1.44, 0.01);
  body.add(head);

  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.275, 18, 16), skinMat);
  cranium.position.y = 0.23;
  cranium.scale.set(0.96, 1.04, 0.94);
  cranium.castShadow = true;
  head.add(cranium);

  // Ears
  const earGeo = new THREE.SphereGeometry(0.055, 8, 8);
  const leftEar = new THREE.Mesh(earGeo, skinMat);
  leftEar.position.set(-0.265, 0.21, -0.02);
  leftEar.scale.set(0.55, 1.1, 0.8);
  const rightEar = leftEar.clone();
  rightEar.position.x = 0.265;
  head.add(leftEar, rightEar);

  // Short brown hair cap + bangs
  const hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.288, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.56),
    hairMat
  );
  hairCap.position.set(0, 0.255, -0.02);
  hairCap.scale.set(1.0, 1.04, 1.0);
  hairCap.rotation.x = -0.18;
  hairCap.castShadow = true;
  head.add(hairCap);

  // Textured bangs across forehead
  for (let i = -2; i <= 2; i++) {
    const tuft = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.085, 0.075), hairMat);
    tuft.position.set(i * 0.075, 0.39 - Math.abs(i) * 0.012, 0.205 - Math.abs(i) * 0.02);
    tuft.rotation.set(0.32, 0, i * -0.12);
    head.add(tuft);
  }

  // Nose
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.042, 10, 10), skinMat);
  nose.position.set(0, 0.20, 0.265);
  nose.scale.set(0.9, 0.85, 1.1);
  head.add(nose);

  // Rosy cheeks
  const cheekMat = new THREE.MeshBasicMaterial({ color: 0xe98d84, transparent: true, opacity: 0.32 });
  const cheekL = new THREE.Mesh(new THREE.CircleGeometry(0.052, 10), cheekMat);
  cheekL.position.set(-0.14, 0.16, 0.228);
  cheekL.rotation.y = -0.5;
  const cheekR = cheekL.clone();
  cheekR.position.x = 0.14;
  cheekR.rotation.y = 0.5;
  head.add(cheekL, cheekR);

  // Expressive eyes
  const eyeWhiteMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const pupilMat = new THREE.MeshBasicMaterial({ color: 0x1b1613 });
  [-0.095, 0.095].forEach((ex) => {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.042, 10, 10), eyeWhiteMat);
    eye.position.set(ex, 0.25, 0.235);
    eye.scale.set(1, 1.1, 0.45);
    head.add(eye);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), pupilMat);
    pupil.position.set(ex, 0.25, 0.252);
    head.add(pupil);
  });

  // Mischievous grin
  const smile = new THREE.Mesh(
    new THREE.TorusGeometry(0.055, 0.011, 6, 12, Math.PI),
    new THREE.MeshBasicMaterial({ color: 0x6b2f2c })
  );
  smile.position.set(0, 0.135, 0.238);
  smile.rotation.z = Math.PI;
  head.add(smile);

  // Iconic dark rectangular glasses (Artem's signature!)
  const glasses = new THREE.Group();
  glasses.position.set(0, 0.25, 0.258);
  [-0.1, 0.1].forEach((gx) => {
    const frameTop = new THREE.Mesh(new THREE.BoxGeometry(0.165, 0.024, 0.028), glassesFrameMat);
    frameTop.position.set(gx, 0.052, 0);
    const frameBot = frameTop.clone();
    frameBot.position.y = -0.052;
    const frameOut = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.125, 0.028), glassesFrameMat);
    frameOut.position.set(gx + (gx < 0 ? -0.072 : 0.072), 0, 0);
    const frameIn = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.125, 0.028), glassesFrameMat);
    frameIn.position.set(gx + (gx < 0 ? 0.072 : -0.072), 0, 0);
    const lens = new THREE.Mesh(new THREE.PlaneGeometry(0.135, 0.088), glassLensMat);
    lens.position.set(gx, 0, -0.002);
    glasses.add(frameTop, frameBot, frameOut, frameIn, lens);

    // Temple arm back to ear
    const temple = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.02, 0.26), glassesFrameMat);
    temple.position.set(gx < 0 ? -0.178 : 0.178, 0.028, -0.12);
    glasses.add(temple);
  });
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.024, 0.024), glassesFrameMat);
  bridge.position.set(0, 0.025, 0.002);
  glasses.add(bridge);
  head.add(glasses);

  const animate: ArtemRig['animate'] = (t, speed, sneaking, hurtTimer, interactTimer) => {
    const moving = speed > 0.15;
    const walkFreq = sneaking ? 7.5 : 11.0;
    const swing = moving ? Math.sin(t * walkFreq) * (sneaking ? 0.42 : 0.58) : 0;

    leftLeg.rotation.x = swing;
    rightLeg.rotation.x = -swing;

    if (interactTimer > 0) {
      rightArm.rotation.x = -1.25 + Math.sin(t * 22) * 0.35;
      leftArm.rotation.x = -0.85 + Math.cos(t * 22) * 0.25;
      body.rotation.x = 0.22;
    } else if (hurtTimer > 0) {
      rightArm.rotation.x = -2.2;
      leftArm.rotation.x = -2.2;
      body.rotation.x = -0.25;
      body.position.y = Math.abs(Math.sin(t * 28)) * 0.28;
      head.rotation.z = Math.sin(t * 32) * 0.25;
      return;
    } else {
      leftArm.rotation.x = -swing * 0.85;
      rightArm.rotation.x = swing * 0.85;
      body.rotation.x = sneaking ? 0.14 : moving ? 0.08 : 0;
    }

    const bob = moving ? Math.abs(Math.sin(t * walkFreq)) * 0.055 : Math.sin(t * 2.6) * 0.015;
    body.position.y = bob - (sneaking ? 0.08 : 0);
    head.rotation.z = moving ? Math.sin(t * walkFreq * 0.5) * 0.05 : Math.sin(t * 1.4) * 0.03;
    head.rotation.x = sneaking ? -0.1 : 0;
  };

  return { root, body, head, leftLeg, rightLeg, leftArm, rightArm, shadow, animate };
}

export function createNatashaCharacter(textures: TexturePack): NatashaRig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  // Contact shadow
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.3, 0.88),
    new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      depthWrite: false,
      opacity: 0.78,
    })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.025;
  root.add(shadow);

  const skinMat = new THREE.MeshStandardMaterial({ color: 0xf2ccb5, roughness: 0.65, metalness: 0.0 });
  const cardiganMat = new THREE.MeshStandardMaterial({ color: 0x7b2d3b, roughness: 0.9, metalness: 0.0 });
  const skirtMat = new THREE.MeshStandardMaterial({ color: 0x3b3048, roughness: 0.92, metalness: 0.0 });
  const apronMat = new THREE.MeshStandardMaterial({ map: textures.apron, roughness: 0.85, metalness: 0.0 });
  const scarfMat = new THREE.MeshStandardMaterial({ map: textures.scarf, roughness: 0.82, metalness: 0.0 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0xd6d1ca, roughness: 0.88, metalness: 0.0 });
  const slipperMat = new THREE.MeshStandardMaterial({ color: 0xa13248, roughness: 0.92, metalness: 0.0 });
  const woodPinMat = new THREE.MeshStandardMaterial({ color: 0xc59259, roughness: 0.52, metalness: 0.0 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xd9b355, roughness: 0.25, metalness: 0.88 });

  // Legs + slippers
  const makeLeg = (xOff: number) => {
    const leg = new THREE.Group();
    leg.position.set(xOff, 0.48, 0);
    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.075, 0.36, 10), skinMat);
    shin.position.y = -0.18;
    leg.add(shin);
    const slipper = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.11, 0.34), slipperMat);
    slipper.position.set(0, -0.41, 0.06);
    slipper.castShadow = true;
    leg.add(slipper);
    return leg;
  };
  const leftLeg = makeLeg(-0.155);
  const rightLeg = makeLeg(0.155);
  body.add(leftLeg, rightLeg);

  // Full flared skirt
  const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.42, 0.62, 18), skirtMat);
  skirt.position.y = 0.62;
  skirt.castShadow = true;
  skirt.receiveShadow = true;
  body.add(skirt);

  // Apron front panel
  const apronFront = new THREE.Mesh(new THREE.CylinderGeometry(0.286, 0.426, 0.56, 14, 1, true, -Math.PI * 0.42, Math.PI * 0.84), apronMat);
  apronFront.position.y = 0.63;
  body.add(apronFront);

  // Torso (maroon cardigan)
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.31, 0.58, 16), cardiganMat);
  torso.position.y = 1.15;
  torso.scale.set(1.06, 1, 0.84);
  torso.castShadow = true;
  body.add(torso);

  // Apron bib
  const bib = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.34, 0.08), apronMat);
  bib.position.set(0, 1.15, 0.24);
  body.add(bib);

  // Arms
  const makeArm = (xOff: number) => {
    const arm = new THREE.Group();
    arm.position.set(xOff, 1.32, 0);
    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.085, 0.42, 10), cardiganMat);
    sleeve.position.y = -0.2;
    sleeve.castShadow = true;
    arm.add(sleeve);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.082, 10, 10), skinMat);
    hand.position.y = -0.45;
    hand.castShadow = true;
    arm.add(hand);
    return arm;
  };
  const leftArm = makeArm(-0.36);
  const rightArm = makeArm(0.36);
  body.add(leftArm, rightArm);

  // Rolling pin ("качалка") held in Natasha's right hand!
  const rollingPin = new THREE.Group();
  rollingPin.position.set(0, -0.45, 0.08);
  rollingPin.rotation.x = Math.PI / 2;
  const pinBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.42, 12), woodPinMat);
  pinBarrel.castShadow = true;
  const pinHandle1 = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.14, 8), woodPinMat);
  pinHandle1.position.y = 0.27;
  const pinHandle2 = pinHandle1.clone();
  pinHandle2.position.y = -0.27;
  rollingPin.add(pinBarrel, pinHandle1, pinHandle2);
  rightArm.add(rollingPin);

  // Head
  const head = new THREE.Group();
  head.position.set(0, 1.48, 0.02);
  body.add(head);

  const face = new THREE.Mesh(new THREE.SphereGeometry(0.27, 18, 16), skinMat);
  face.position.y = 0.23;
  face.scale.set(0.98, 1.02, 0.94);
  face.castShadow = true;
  head.add(face);

  // Grey hair puffs & bun (turns bright blue when hit by hair-dye prank!)
  const hairFront = new THREE.Mesh(new THREE.SphereGeometry(0.285, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.45), hairMat);
  hairFront.position.set(0, 0.255, 0.01);
  head.add(hairFront);

  const bun = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 12), hairMat);
  bun.position.set(0, 0.48, -0.14);
  bun.castShadow = true;
  head.add(bun);

  // Iconic patterned headscarf (хустка)
  const scarfWrap = new THREE.Mesh(
    new THREE.SphereGeometry(0.305, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.58),
    scarfMat
  );
  scarfWrap.position.set(0, 0.26, -0.045);
  scarfWrap.rotation.x = -0.45;
  scarfWrap.scale.set(1.03, 1.04, 1.02);
  scarfWrap.castShadow = true;
  head.add(scarfWrap);

  const scarfKnot = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.075, 0.09), scarfMat);
  scarfKnot.position.set(0, 0.02, 0.19);
  head.add(scarfKnot);

  // Big bulbous nose
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.056, 10, 10), new THREE.MeshStandardMaterial({ color: 0xe69f90, roughness: 0.6 }));
  nose.position.set(0, 0.21, 0.26);
  head.add(nose);

  // Gold-rimmed round spectacles
  [-0.095, 0.095].forEach((gx) => {
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.012, 8, 18), goldMat);
    rim.position.set(gx, 0.265, 0.245);
    head.add(rim);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.024, 8, 8), new THREE.MeshBasicMaterial({ color: 0x1b1613 }));
    eye.position.set(gx, 0.265, 0.248);
    head.add(eye);
  });

  // Animated eyebrows (angle steepens with anger!)
  const brows = new THREE.Group();
  const browMat = new THREE.MeshBasicMaterial({ color: 0x524c48 });
  const browL = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.026, 0.022), browMat);
  browL.position.set(-0.095, 0.35, 0.255);
  const browR = browL.clone();
  browR.position.x = 0.095;
  brows.add(browL, browR);
  head.add(brows);

  // Dizzy stars ring above head during prank reaction
  const starsGroup = new THREE.Group();
  starsGroup.position.set(0, 0.72, 0);
  starsGroup.visible = false;
  const starMat = new THREE.MeshBasicMaterial({ color: 0xffd54f });
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.08, 0), starMat);
    star.position.set(Math.cos(a) * 0.36, 0, Math.sin(a) * 0.36);
    starsGroup.add(star);
  }
  head.add(starsGroup);

  const animate: NatashaRig['animate'] = (t, speed, angerRatio, mode, prankType, prankTimer, blueHair) => {
    const targetHairHex = blueHair ? 0x2563eb : 0xd6d1ca;
    hairMat.color.setHex(targetHairHex);

    const moving = speed > 0.12;
    const walkFreq = mode === 'alert' ? 12.5 : 7.5;
    const swing = moving ? Math.sin(t * walkFreq) * 0.45 : 0;

    // Reset transient transforms
    body.rotation.set(0, 0, 0);
    body.position.set(0, 0, 0);
    head.rotation.set(0, 0, 0);
    starsGroup.visible = false;

    const angryTilt = mode === 'alert' || mode === 'prank' ? 0.45 : angerRatio * 0.32;
    browL.rotation.z = -angryTilt;
    browR.rotation.z = angryTilt;

    if (mode === 'prank' && prankTimer > 0) {
      starsGroup.visible = true;
      starsGroup.rotation.y = t * 5.2;
      if (prankType === 'slip') {
        body.rotation.z = Math.sin(t * 14) * 1.1;
        body.position.y = Math.abs(Math.sin(t * 6.5)) * 0.9;
        leftArm.rotation.x = -2.4 + Math.sin(t * 18) * 0.5;
        rightArm.rotation.x = -2.4 - Math.sin(t * 18) * 0.5;
      } else if (prankType === 'shock') {
        body.position.x = Math.sin(t * 58) * 0.08;
        body.position.y = Math.abs(Math.sin(t * 32)) * 0.18;
        leftArm.rotation.x = -1.6;
        rightArm.rotation.x = -1.6;
        leftArm.rotation.z = -0.7;
        rightArm.rotation.z = 0.7;
      } else if (prankType === 'stuck') {
        body.position.y = Math.abs(Math.sin(t * 12)) * 0.12;
        leftArm.rotation.x = -2.3 + Math.sin(t * 20) * 0.6;
        rightArm.rotation.x = -2.3 + Math.cos(t * 20) * 0.6;
        body.rotation.x = Math.sin(t * 14) * 0.28;
      } else {
        // sneeze / boom / toot / dye / flood / jump
        body.position.y = Math.abs(Math.sin(t * 10)) * 0.38;
        leftArm.rotation.x = -2.2 + Math.sin(t * 15) * 0.4;
        rightArm.rotation.x = -2.0 + Math.cos(t * 15) * 0.45;
        head.rotation.x = Math.sin(t * 18) * 0.35;
      }
      return;
    }

    leftLeg.rotation.x = swing;
    rightLeg.rotation.x = -swing;
    leftArm.rotation.z = 0;
    rightArm.rotation.z = 0;

    if (mode === 'alert') {
      // Waving rolling pin aggressively!
      rightArm.rotation.x = -1.8 + Math.sin(t * 16) * 0.85;
      leftArm.rotation.x = -0.9 + Math.cos(t * 16) * 0.4;
      body.position.y = Math.abs(Math.sin(t * walkFreq)) * 0.08;
      body.rotation.x = 0.12;
    } else if (mode === 'confused') {
      rightArm.rotation.x = -0.8;
      leftArm.rotation.x = -0.2;
      head.rotation.y = Math.sin(t * 5) * 0.55;
      body.position.y = Math.sin(t * 3) * 0.02;
    } else {
      leftArm.rotation.x = -swing * 0.65;
      rightArm.rotation.x = -0.35 + swing * 0.45; // holding rolling pin at the ready
      body.position.y = moving ? Math.abs(Math.sin(t * walkFreq)) * 0.045 : Math.sin(t * 2.1) * 0.015;
    }
  };

  return {
    root,
    body,
    head,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    rollingPin,
    brows,
    scarfMat,
    hairMat,
    starsGroup,
    shadow,
    animate,
  };
}
