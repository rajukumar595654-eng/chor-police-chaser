import * as THREE from 'three';
import { CollectibleKind, WeaponKind } from '../types/game';
import { ProceduralTextureSet } from './textures';

export interface HumanRig {
  root: THREE.Group;
  hips: THREE.Group;
  spine: THREE.Group;
  headGroup: THREE.Group;
  leftShoulder: THREE.Group;
  leftElbow: THREE.Group;
  rightShoulder: THREE.Group;
  rightElbow: THREE.Group;
  leftHip: THREE.Group;
  leftKnee: THREE.Group;
  rightHip: THREE.Group;
  rightKnee: THREE.Group;
  heldBag: THREE.Group | null;
  handcuffs: THREE.Group | null;
  contactShadow: THREE.Mesh;
}

export type CharacterRole = 'boy' | 'girlfriend' | 'chor';

function createSneaker(shoeMat: THREE.Material, soleMat: THREE.Material, mirror = 1): THREE.Group {
  const foot = new THREE.Group();
  const sole = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.045, 0.27), soleMat);
  sole.position.set(0, 0.022, 0.03);
  sole.castShadow = true;
  foot.add(sole);

  const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.064, 0.12, 6, 12), shoeMat);
  upper.rotation.x = Math.PI / 2;
  upper.position.set(0, 0.068, 0.03);
  upper.castShadow = true;
  foot.add(upper);

  const stripe = new THREE.Mesh(
    new THREE.BoxGeometry(0.145, 0.025, 0.09),
    soleMat,
  );
  stripe.position.set(0.002 * mirror, 0.065, 0.02);
  foot.add(stripe);

  return foot;
}

function createRedBag(bagMat: THREE.Material, goldMat: THREE.Material): THREE.Group {
  const bag = new THREE.Group();
  const shape = new THREE.Shape();
  shape.moveTo(-0.15, 0);
  shape.lineTo(0.15, 0);
  shape.lineTo(0.17, 0.22);
  shape.lineTo(-0.17, 0.22);
  shape.closePath();

  const bodyGeo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.1,
    bevelEnabled: true,
    bevelSize: 0.02,
    bevelThickness: 0.02,
    bevelSegments: 3,
  });
  bodyGeo.center();
  const body = new THREE.Mesh(bodyGeo, bagMat);
  body.castShadow = true;
  bag.add(body);

  // Flap & golden clasp
  const flap = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.09, 0.145), bagMat);
  flap.position.set(0, 0.08, 0);
  bag.add(flap);

  const clasp = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.025, 12), goldMat);
  clasp.rotation.x = Math.PI / 2;
  clasp.position.set(0, 0.04, 0.075);
  bag.add(clasp);

  // Curved handle
  const handleCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.09, 0.12, 0),
    new THREE.Vector3(-0.06, 0.24, 0),
    new THREE.Vector3(0.06, 0.24, 0),
    new THREE.Vector3(0.09, 0.12, 0),
  ]);
  const handle = new THREE.Mesh(new THREE.TubeGeometry(handleCurve, 12, 0.016, 8, false), bagMat);
  bag.add(handle);

  return bag;
}

export function createHumanCharacter(
  role: CharacterRole,
  textures: ProceduralTextureSet,
): HumanRig {
  const root = new THREE.Group();

  const skinColor = role === 'girlfriend' ? 0xd49664 : role === 'boy' ? 0xc6824e : 0xb97748;
  const skinMat = new THREE.MeshStandardMaterial({ color: skinColor, roughness: 0.68, metalness: 0.02 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.78, metalness: 0.05 });
  const eyeWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.25 });
  const irisMat = new THREE.MeshStandardMaterial({ color: 0x1e1b18, roughness: 0.15 });
  const lipMat = new THREE.MeshStandardMaterial({
    color: role === 'girlfriend' ? 0xc84b6b : 0x9b5446,
    roughness: 0.55,
  });

  const redShirtMat = new THREE.MeshStandardMaterial({ color: 0xe11d48, roughness: 0.62 });
  const blueJeansMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.76 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45 });
  const beltMat = new THREE.MeshStandardMaterial({ color: 0x27272a, roughness: 0.4, metalness: 0.25 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.25, metalness: 0.85 });

  // Girlfriend Indian dress materials
  const kurtiMat = new THREE.MeshStandardMaterial({ color: 0xdb2777, roughness: 0.55 });
  const dupattaMat = new THREE.MeshStandardMaterial({ color: 0x0d9488, roughness: 0.5 });
  const salwarMat = new THREE.MeshStandardMaterial({ color: 0xfde047, roughness: 0.65 });

  // Chor black outfit + mask
  const chorBlackMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.72 });
  const chorMaskMat = new THREE.MeshStandardMaterial({ color: 0x09090b, roughness: 0.82 });

  const redBagMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    roughness: 0.35,
    metalness: 0.12,
  });

  // Contact shadow disc grounded at y=0.02
  const contactShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.15, 1.15),
    new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      depthWrite: false,
      opacity: 0.6,
    }),
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.025;
  root.add(contactShadow);

  // Hips pivot at leg height (~0.92m)
  const hips = new THREE.Group();
  hips.position.y = 0.92;
  root.add(hips);

  const pelvisMesh = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.145, 0.1, 8, 16),
    role === 'boy' ? blueJeansMat : role === 'girlfriend' ? kurtiMat : chorBlackMat,
  );
  pelvisMesh.rotation.z = Math.PI / 2;
  pelvisMesh.scale.set(0.85, 1, 0.78);
  pelvisMesh.castShadow = true;
  hips.add(pelvisMesh);

  if (role === 'boy') {
    const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.158, 0.158, 0.045, 16), beltMat);
    belt.scale.set(1.06, 1, 0.82);
    belt.position.y = 0.06;
    hips.add(belt);
  }

  // Spine & Torso
  const spine = new THREE.Group();
  spine.position.y = 0.07;
  hips.add(spine);

  const torsoMat =
    role === 'boy' ? redShirtMat : role === 'girlfriend' ? kurtiMat : chorBlackMat;

  // Sculpted tapered torso via LatheGeometry (organic chest/waist silhouette)
  const torsoPts =
    role === 'girlfriend'
      ? [
          new THREE.Vector2(0.01, -0.34),
          new THREE.Vector2(0.24, -0.32),
          new THREE.Vector2(0.18, -0.08),
          new THREE.Vector2(0.14, 0.1),
          new THREE.Vector2(0.17, 0.3),
          new THREE.Vector2(0.14, 0.42),
          new THREE.Vector2(0.05, 0.46),
        ]
      : [
          new THREE.Vector2(0.01, 0),
          new THREE.Vector2(0.148, 0.02),
          new THREE.Vector2(0.145, 0.14),
          new THREE.Vector2(0.182, 0.34),
          new THREE.Vector2(0.165, 0.45),
          new THREE.Vector2(0.06, 0.48),
        ];
  const torsoGeo = new THREE.LatheGeometry(torsoPts, 18);
  torsoGeo.scale(1.08, 1, 0.72);
  const torso = new THREE.Mesh(torsoGeo, torsoMat);
  torso.castShadow = true;
  torso.receiveShadow = true;
  spine.add(torso);

  if (role === 'boy') {
    // White crew collar + sporty back/chest stripe
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.082, 0.018, 8, 18), whiteMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.set(0, 0.47, 0.01);
    spine.add(collar);

    const backStripe = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.34, 0.02), whiteMat);
    backStripe.position.set(0, 0.24, 0.125);
    spine.add(backStripe);
  } else if (role === 'girlfriend') {
    // Golden border at bottom of Anarkali skirt + draped Dupatta scarf
    const goldHem = new THREE.Mesh(new THREE.TorusGeometry(0.23, 0.018, 8, 24), goldMat);
    goldHem.rotation.x = Math.PI / 2;
    goldHem.scale.set(1.08, 0.72, 1);
    goldHem.position.y = -0.31;
    spine.add(goldHem);

    const dupattaCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.18, 0.44, -0.02),
      new THREE.Vector3(-0.08, 0.38, -0.13),
      new THREE.Vector3(0.12, 0.16, -0.13),
      new THREE.Vector3(0.21, 0.02, 0.04),
      new THREE.Vector3(0.14, 0.25, 0.14),
      new THREE.Vector3(-0.16, 0.42, 0.08),
    ]);
    const dupatta = new THREE.Mesh(
      new THREE.TubeGeometry(dupattaCurve, 22, 0.036, 8, false),
      dupattaMat,
    );
    dupatta.castShadow = true;
    spine.add(dupatta);
  } else {
    // Chor backpack strap / hoodie collar
    const hood = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.035, 8, 16), chorBlackMat);
    hood.rotation.x = Math.PI / 2 + 0.2;
    hood.position.set(0, 0.46, 0.03);
    spine.add(hood);
  }

  // Neck + Head Group
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.5, 0);
  spine.add(headGroup);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.068, 0.11, 12), skinMat);
  neck.position.y = 0.04;
  headGroup.add(neck);

  // Smooth sculpted head (slightly elongated oval, NOT a box)
  const headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.165, 22, 20), skinMat);
  headMesh.scale.set(0.92, 1.08, 0.96);
  headMesh.position.y = 0.22;
  headMesh.castShadow = true;
  headGroup.add(headMesh);

  // Ears
  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.036, 10, 10), skinMat);
    ear.scale.set(0.45, 0.95, 0.7);
    ear.position.set(side * 0.152, 0.21, 0.01);
    headGroup.add(ear);
    if (role === 'girlfriend') {
      const jhumka = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.045, 10), goldMat);
      jhumka.position.set(side * 0.158, 0.16, 0.01);
      headGroup.add(jhumka);
    }
  }

  // Note: Forward is -Z, so face features sit on the -Z side of the head!
  // Nose bridge
  const nose = new THREE.Mesh(new THREE.CapsuleGeometry(0.016, 0.032, 4, 8), skinMat);
  nose.rotation.x = -0.35;
  nose.position.set(0, 0.21, -0.158);
  headGroup.add(nose);

  // Real sculpted eyes + eyebrows
  for (const side of [-1, 1]) {
    const eyeWhite = new THREE.Mesh(new THREE.SphereGeometry(0.026, 12, 10), eyeWhiteMat);
    eyeWhite.scale.set(1.1, 0.85, 0.6);
    eyeWhite.position.set(side * 0.056, 0.245, -0.142);
    headGroup.add(eyeWhite);

    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.015, 10, 10), irisMat);
    pupil.position.set(side * 0.056, 0.245, -0.154);
    headGroup.add(pupil);

    const brow = new THREE.Mesh(new THREE.CapsuleGeometry(0.008, 0.04, 4, 6), hairMat);
    brow.rotation.z = Math.PI / 2 + (role === 'chor' ? side * 0.25 : side * 0.05);
    brow.position.set(side * 0.056, 0.285, -0.142);
    headGroup.add(brow);
  }

  if (role === 'chor') {
    // Black ski-mask covering lower face + skull cap, leaving eyes visible
    const lowerMask = new THREE.Mesh(
      new THREE.SphereGeometry(0.168, 20, 16, 0, Math.PI * 2, Math.PI * 0.46, Math.PI * 0.54),
      chorMaskMat,
    );
    lowerMask.scale.set(0.94, 1.09, 0.99);
    lowerMask.position.y = 0.22;
    headGroup.add(lowerMask);

    const topCap = new THREE.Mesh(
      new THREE.SphereGeometry(0.172, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.44),
      chorMaskMat,
    );
    topCap.scale.set(0.95, 1.08, 1.0);
    topCap.position.y = 0.225;
    headGroup.add(topCap);

    // Mask band wrapping sides
    const maskSide = new THREE.Mesh(new THREE.CylinderGeometry(0.162, 0.162, 0.12, 18), chorMaskMat);
    maskSide.scale.set(0.92, 1, 0.92);
    maskSide.position.set(0, 0.24, 0.03);
    headGroup.add(maskSide);
  } else {
    // Smile / lips
    const lips = new THREE.Mesh(new THREE.CapsuleGeometry(0.01, 0.042, 4, 8), lipMat);
    lips.rotation.z = Math.PI / 2;
    lips.position.set(0, 0.15, -0.145);
    headGroup.add(lips);

    if (role === 'girlfriend') {
      // Bindi
      const bindi = new THREE.Mesh(
        new THREE.SphereGeometry(0.012, 8, 8),
        new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.3 }),
      );
      bindi.position.set(0, 0.285, -0.155);
      headGroup.add(bindi);

      // Smooth Indian hair cap + long flowing braided hair down her back (+Z)
      const hairCap = new THREE.Mesh(
        new THREE.SphereGeometry(0.174, 20, 16, 0, Math.PI * 2, 0, Math.PI * 0.58),
        hairMat,
      );
      hairCap.scale.set(0.96, 1.08, 1.02);
      hairCap.rotation.x = 0.22;
      hairCap.position.set(0, 0.23, 0.015);
      hairCap.castShadow = true;
      headGroup.add(hairCap);

      const braidCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0.2, 0.15),
        new THREE.Vector3(0, 0.06, 0.18),
        new THREE.Vector3(0.02, -0.14, 0.16),
        new THREE.Vector3(-0.02, -0.34, 0.14),
      ]);
      const braid = new THREE.Mesh(new THREE.TubeGeometry(braidCurve, 16, 0.048, 10, false), hairMat);
      braid.castShadow = true;
      headGroup.add(braid);

      // White gajra flower band on hair
      const gajra = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.018, 8, 14), whiteMat);
      gajra.position.set(0, 0.16, 0.16);
      headGroup.add(gajra);
    } else {
      // Boy styled wavy hair (sculpted overlapping smooth hair puffs + back taper)
      const hairDome = new THREE.Mesh(
        new THREE.SphereGeometry(0.174, 20, 16, 0, Math.PI * 2, 0, Math.PI * 0.56),
        hairMat,
      );
      hairDome.scale.set(0.95, 1.08, 1.02);
      hairDome.rotation.x = 0.18;
      hairDome.position.set(0, 0.235, 0.012);
      hairDome.castShadow = true;
      headGroup.add(hairDome);

      const tuft1 = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.11, 6, 10), hairMat);
      tuft1.rotation.z = Math.PI / 2 - 0.15;
      tuft1.rotation.y = 0.2;
      tuft1.position.set(0, 0.365, -0.05);
      headGroup.add(tuft1);

      const backHair = new THREE.Mesh(new THREE.SphereGeometry(0.135, 16, 14), hairMat);
      backHair.scale.set(1.0, 0.95, 0.72);
      backHair.position.set(0, 0.22, 0.085);
      headGroup.add(backHair);
    }
  }

  // Arms (Left = -X, Right = +X)
  const buildArm = (side: -1 | 1) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.22, 0.42, 0);
    spine.add(shoulder);

    const sleeveMat =
      role === 'boy' ? redShirtMat : role === 'girlfriend' ? kurtiMat : chorBlackMat;
    const sleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.058, 0.09, 6, 10), sleeveMat);
    sleeve.position.y = -0.06;
    sleeve.castShadow = true;
    shoulder.add(sleeve);

    const upperArm = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.044, 0.18, 6, 10),
      role === 'chor' ? chorBlackMat : skinMat,
    );
    upperArm.position.y = -0.15;
    upperArm.castShadow = true;
    shoulder.add(upperArm);

    const elbow = new THREE.Group();
    elbow.position.y = -0.27;
    shoulder.add(elbow);

    const forearm = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.038, 0.18, 6, 10),
      role === 'chor' ? chorBlackMat : skinMat,
    );
    forearm.position.y = -0.12;
    forearm.castShadow = true;
    elbow.add(forearm);

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 10), skinMat);
    hand.position.y = -0.24;
    elbow.add(hand);

    return { shoulder, elbow, hand };
  };

  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);

  // Legs
  const pantMat =
    role === 'boy' ? blueJeansMat : role === 'girlfriend' ? salwarMat : chorBlackMat;
  const shoeMat =
    role === 'boy' ? redShirtMat : role === 'girlfriend' ? goldMat : chorBlackMat;

  const buildLeg = (side: -1 | 1) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.1, -0.02, 0);
    hips.add(hip);

    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.28, 8, 12), pantMat);
    thigh.position.y = -0.2;
    thigh.castShadow = true;
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.y = -0.4;
    hip.add(knee);

    const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.28, 8, 12), pantMat);
    shin.position.y = -0.2;
    shin.castShadow = true;
    knee.add(shin);

    const sneaker = createSneaker(shoeMat, whiteMat, side);
    sneaker.position.set(0, -0.44, -0.03);
    knee.add(sneaker);

    return { hip, knee };
  };

  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);

  // Red handbag attached to right hand for Girlfriend & Chor
  let heldBag: THREE.Group | null = null;
  if (role === 'girlfriend' || role === 'chor') {
    heldBag = createRedBag(redBagMat, goldMat);
    heldBag.position.set(0, -0.34, -0.04);
    heldBag.rotation.y = Math.PI / 2;
    if (role === 'chor') {
      heldBag.visible = false; // Becomes visible the moment Chor snatches it!
    }
    rightArm.elbow.add(heldBag);
  }

  // Police handcuffs attached to Chor's back/wrists (revealed when caught!)
  let handcuffs: THREE.Group | null = null;
  if (role === 'chor') {
    handcuffs = new THREE.Group();
    const steelMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.18,
      metalness: 0.92,
    });
    const leftCuff = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.016, 8, 16), steelMat);
    leftCuff.position.set(-0.085, 0, 0);
    const rightCuff = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.016, 8, 16), steelMat);
    rightCuff.position.set(0.085, 0, 0);
    const link1 = new THREE.Mesh(new THREE.TorusGeometry(0.025, 0.008, 6, 10), steelMat);
    link1.rotation.y = Math.PI / 2;
    link1.position.set(-0.015, 0, 0);
    const link2 = new THREE.Mesh(new THREE.TorusGeometry(0.025, 0.008, 6, 10), steelMat);
    link2.position.set(0.015, 0, 0);
    handcuffs.add(leftCuff, rightCuff, link1, link2);
    handcuffs.position.set(0, 0.04, 0.21);
    handcuffs.rotation.x = Math.PI / 2;
    handcuffs.visible = false;
    hips.add(handcuffs);
  }

  return {
    root,
    hips,
    spine,
    headGroup,
    leftShoulder: leftArm.shoulder,
    leftElbow: leftArm.elbow,
    rightShoulder: rightArm.shoulder,
    rightElbow: rightArm.elbow,
    leftHip: leftLeg.hip,
    leftKnee: leftLeg.knee,
    rightHip: rightLeg.hip,
    rightKnee: rightLeg.knee,
    heldBag,
    handcuffs,
    contactShadow,
  };
}

export function animateHumanRun(
  rig: HumanRig,
  phase: number,
  speedRatio: number,
  isJumping: boolean,
  isSliding: boolean,
  kickTimer: number,
  staggerTimer: number,
) {
  if (isSliding) {
    // Low baseball/parkour slide pose
    rig.hips.position.y = 0.38;
    rig.hips.rotation.x = -0.85;
    rig.hips.rotation.z = 0;
    rig.spine.rotation.x = 0.25;
    rig.headGroup.rotation.x = 0.5;
    rig.leftHip.rotation.x = 1.25;
    rig.leftKnee.rotation.x = -0.15;
    rig.rightHip.rotation.x = 0.45;
    rig.rightKnee.rotation.x = -1.4;
    rig.leftShoulder.rotation.x = -0.9;
    rig.rightShoulder.rotation.x = 0.6;
    rig.leftElbow.rotation.x = 0.6;
    rig.rightElbow.rotation.x = 0.6;
    return;
  }

  if (isJumping) {
    rig.hips.position.y = 0.96;
    rig.hips.rotation.x = 0.08;
    rig.hips.rotation.z = 0;
    rig.spine.rotation.x = 0.14;
    rig.headGroup.rotation.x = -0.08;
    rig.leftHip.rotation.x = 0.78;
    rig.leftKnee.rotation.x = -1.1;
    rig.rightHip.rotation.x = -0.35;
    rig.rightKnee.rotation.x = -0.45;
    rig.leftShoulder.rotation.x = -0.7;
    rig.rightShoulder.rotation.x = 0.65;
    rig.leftElbow.rotation.x = 0.85;
    rig.rightElbow.rotation.x = 0.75;
    return;
  }

  // Standard smooth sprint cycle
  const swing = Math.sin(phase);
  const cosSwing = Math.cos(phase);
  const amp = 0.75 + Math.min(0.35, speedRatio * 0.25);

  const bob = Math.abs(cosSwing) * 0.085;
  rig.hips.position.y = 0.91 + bob;
  rig.hips.rotation.x = 0.06;
  rig.hips.rotation.y = swing * 0.08;
  rig.hips.rotation.z = staggerTimer > 0 ? Math.sin(phase * 1.9) * 0.22 : 0;

  rig.spine.rotation.x = 0.18 + (staggerTimer > 0 ? 0.18 : 0);
  rig.spine.rotation.y = -swing * 0.14;
  rig.headGroup.rotation.x = -0.12;
  rig.headGroup.rotation.y = staggerTimer > 0 ? Math.sin(phase * 1.5) * 0.28 : 0;

  // Legs
  rig.leftHip.rotation.x = swing * amp;
  rig.rightHip.rotation.x = -swing * amp;
  rig.leftKnee.rotation.x = -Math.max(0.15, -cosSwing * 1.15 + 0.35);
  rig.rightKnee.rotation.x = -Math.max(0.15, cosSwing * 1.15 + 0.35);

  // Kick override
  if (kickTimer > 0) {
    const k = Math.sin((kickTimer / 0.28) * Math.PI);
    rig.rightHip.rotation.x = k * 1.45;
    rig.rightKnee.rotation.x = -0.15 * (1 - k);
    rig.spine.rotation.x = -0.12 * k;
  }

  // Arms swing opposite to legs
  rig.leftShoulder.rotation.x = -swing * amp * 0.9;
  rig.rightShoulder.rotation.x = swing * amp * 0.9;
  rig.leftShoulder.rotation.z = -0.12;
  rig.rightShoulder.rotation.z = 0.12;
  rig.leftElbow.rotation.x = 1.15 + Math.max(0, -swing * 0.45);
  rig.rightElbow.rotation.x = 1.15 + Math.max(0, swing * 0.45);
}

export function animateHumanWalk(rig: HumanRig, phase: number) {
  const swing = Math.sin(phase);
  rig.hips.position.y = 0.91 + Math.abs(Math.cos(phase)) * 0.035;
  rig.hips.rotation.set(0, swing * 0.05, 0);
  rig.spine.rotation.set(0.04, -swing * 0.06, 0);
  rig.headGroup.rotation.set(0, 0, 0);

  rig.leftHip.rotation.x = swing * 0.45;
  rig.rightHip.rotation.x = -swing * 0.45;
  rig.leftKnee.rotation.x = -Math.max(0.05, -Math.cos(phase) * 0.45 + 0.15);
  rig.rightKnee.rotation.x = -Math.max(0.05, Math.cos(phase) * 0.45 + 0.15);

  rig.leftShoulder.rotation.x = -swing * 0.35;
  rig.rightShoulder.rotation.x = swing * 0.35;
  rig.leftShoulder.rotation.z = -0.08;
  rig.rightShoulder.rotation.z = 0.08;
  rig.leftElbow.rotation.x = 0.35;
  rig.rightElbow.rotation.x = 0.35;
}

export function applyRagdollPose(rig: HumanRig, t: number, seed: number) {
  // Flopping multi-limb ragdoll pose while airborne/tumbling
  rig.hips.position.y = 0.24;
  rig.spine.rotation.x = 0.45 + Math.sin(t * 11 + seed) * 0.35;
  rig.spine.rotation.z = Math.cos(t * 9 + seed) * 0.3;
  rig.headGroup.rotation.x = Math.sin(t * 14 + seed) * 0.45;
  rig.headGroup.rotation.z = Math.cos(t * 12) * 0.35;

  rig.leftShoulder.rotation.x = Math.sin(t * 15 + seed) * 1.3;
  rig.leftShoulder.rotation.z = -0.8 - Math.abs(Math.cos(t * 10)) * 0.6;
  rig.rightShoulder.rotation.x = Math.cos(t * 14 + seed) * 1.3;
  rig.rightShoulder.rotation.z = 0.8 + Math.abs(Math.sin(t * 10)) * 0.6;
  rig.leftElbow.rotation.x = 0.4 + Math.abs(Math.sin(t * 12)) * 0.9;
  rig.rightElbow.rotation.x = 0.4 + Math.abs(Math.cos(t * 12)) * 0.9;

  rig.leftHip.rotation.x = Math.sin(t * 13 + seed) * 0.9;
  rig.rightHip.rotation.x = Math.cos(t * 13 + seed) * 0.9;
  rig.leftKnee.rotation.x = -0.4 - Math.abs(Math.sin(t * 16)) * 0.9;
  rig.rightKnee.rotation.x = -0.4 - Math.abs(Math.cos(t * 16)) * 0.9;
}

// ==========================================
// OBSTACLES & PROPS (3–12 Part Composite)
// ==========================================

export type ObstacleKind = 'stone' | 'cart' | 'branch' | 'barricade' | 'dog';

export function createObstacleMesh(kind: ObstacleKind): THREE.Group {
  const g = new THREE.Group();

  if (kind === 'stone') {
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x78716c, roughness: 0.92, flatShading: true });
    const darkRockMat = new THREE.MeshStandardMaterial({ color: 0x57534e, roughness: 0.95, flatShading: true });
    const mossMat = new THREE.MeshStandardMaterial({ color: 0x4d7c0f, roughness: 0.88 });

    const mainRock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.68, 1), rockMat);
    mainRock.scale.set(1.25, 0.82, 0.95);
    mainRock.position.set(0, 0.46, 0);
    mainRock.castShadow = true;
    mainRock.receiveShadow = true;
    g.add(mainRock);

    const sideRock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.42, 0), darkRockMat);
    sideRock.position.set(-0.55, 0.3, 0.15);
    sideRock.castShadow = true;
    g.add(sideRock);

    const smallRock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.32, 0), darkRockMat);
    smallRock.position.set(0.54, 0.24, -0.1);
    smallRock.castShadow = true;
    g.add(smallRock);

    const moss = new THREE.Mesh(new THREE.SphereGeometry(0.35, 10, 8), mossMat);
    moss.scale.set(1.3, 0.35, 1.1);
    moss.position.set(0.1, 0.85, 0.05);
    g.add(moss);
  } else if (kind === 'cart') {
    // Indian wooden fruit/veggie handcart (thela)
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.85 });
    const darkWoodMat = new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.9 });
    const ironMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.7 });
    const fruitMat1 = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.5 });
    const fruitMat2 = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.55 });

    const bed = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.14, 1.15), woodMat);
    bed.position.y = 0.62;
    bed.castShadow = true;
    bed.receiveShadow = true;
    g.add(bed);

    const rail = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.22, 1.18), darkWoodMat);
    rail.position.y = 0.76;
    rail.castShadow = true;
    g.add(rail);

    // 4 spoked wheels
    for (const wx of [-0.68, 0.68]) {
      for (const wz of [-0.52, 0.52]) {
        const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.05, 8, 16), ironMat);
        wheel.rotation.y = Math.PI / 2;
        wheel.position.set(wx, 0.31, wz);
        wheel.castShadow = true;
        g.add(wheel);

        const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.1, 10), woodMat);
        hub.rotation.z = Math.PI / 2;
        hub.position.set(wx, 0.31, wz);
        g.add(hub);
      }
    }

    // Crates & fruits stacked on top (total height ~1.25m, jumpable!)
    for (let i = 0; i < 4; i++) {
      const melon = new THREE.Mesh(
        new THREE.SphereGeometry(0.18, 12, 10),
        i % 2 === 0 ? fruitMat1 : fruitMat2,
      );
      melon.position.set(-0.45 + i * 0.3, 0.98, (i % 2 === 0 ? 1 : -1) * 0.18);
      melon.castShadow = true;
      g.add(melon);
    }

    // Push handles
    for (const hx of [-0.5, 0.5]) {
      const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.6, 8), darkWoodMat);
      handle.rotation.x = Math.PI / 2 - 0.25;
      handle.position.set(hx, 0.78, 0.8);
      g.add(handle);
    }
  } else if (kind === 'branch') {
    // High overhanging tree branch / log gate — MUST SLIDE UNDER!
    const barkMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.9 });
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.72 });
    const vineMat = new THREE.MeshStandardMaterial({ color: 0x4d7c0f, roughness: 0.8 });

    // Side anchor post (to outer side) + horizontal thick gnarled branch at y = 1.45..2.05
    const branchCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-1.35, 1.85, 0),
      new THREE.Vector3(-0.45, 1.55, 0.08),
      new THREE.Vector3(0.45, 1.5, -0.05),
      new THREE.Vector3(1.35, 1.78, 0),
    ]);
    const branchMesh = new THREE.Mesh(new THREE.TubeGeometry(branchCurve, 14, 0.22, 10, false), barkMat);
    branchMesh.castShadow = true;
    g.add(branchMesh);

    // Side wooden pillars holding it up cleanly outside center clearance
    for (const px of [-1.25, 1.25]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 2.2, 10), barkMat);
      post.position.set(px, 1.1, 0);
      post.castShadow = true;
      g.add(post);
    }

    // Lush leaf clusters along top of branch
    for (let i = -2; i <= 2; i++) {
      const cluster = new THREE.Mesh(new THREE.DodecahedronGeometry(0.36, 1), leafMat);
      cluster.position.set(i * 0.45, 1.92 + Math.abs(i) * 0.06, (i % 2) * 0.15);
      cluster.castShadow = true;
      g.add(cluster);
    }

    // Hanging vines
    for (const vx of [-0.6, 0.2, 0.75]) {
      const vine = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.015, 0.45, 6), vineMat);
      vine.position.set(vx, 1.25, 0.05);
      g.add(vine);
    }
  } else if (kind === 'barricade') {
    // High yellow-black striped road/khandar archway barrier (SLIDE UNDER)
    const metalMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.4, metalness: 0.65 });
    const warnMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.45 });
    const stripeMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.6 });

    for (const px of [-1.08, 1.08]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.08, 2.25, 10), metalMat);
      post.position.set(px, 1.12, 0);
      post.castShadow = true;
      g.add(post);
    }
    const board = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.56, 0.16), warnMat);
    board.position.y = 1.65;
    board.castShadow = true;
    g.add(board);

    for (let s = -0.8; s <= 0.8; s += 0.4) {
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.57, 0.18), stripeMat);
      stripe.rotation.z = 0.35;
      stripe.position.set(s, 1.65, 0);
      g.add(stripe);
    }
  } else if (kind === 'dog') {
    // Multi-part Indian stray street dog (tan & white)
    const furMat = new THREE.MeshStandardMaterial({ color: 0xc27838, roughness: 0.8 });
    const bellyMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.85 });
    const collarMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.5 });
    const noseMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.3 });

    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 0.46, 6, 12), furMat);
    body.rotation.x = Math.PI / 2;
    body.position.set(0, 0.44, 0);
    body.castShadow = true;
    g.add(body);

    const chest = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 10), bellyMat);
    chest.position.set(0, 0.43, -0.2);
    g.add(chest);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 12), furMat);
    head.position.set(0, 0.62, -0.32);
    head.castShadow = true;
    g.add(head);

    const snout = new THREE.Mesh(new THREE.CapsuleGeometry(0.065, 0.12, 4, 8), bellyMat);
    snout.rotation.x = Math.PI / 2;
    snout.position.set(0, 0.57, -0.45);
    g.add(snout);

    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 8), noseMat);
    nose.position.set(0, 0.6, -0.53);
    g.add(nose);

    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.025, 6, 14), collarMat);
    collar.rotation.x = Math.PI / 2 + 0.3;
    collar.position.set(0, 0.53, -0.24);
    g.add(collar);

    for (const ex of [-0.11, 0.11]) {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.13, 6), furMat);
      ear.rotation.z = ex > 0 ? -0.35 : 0.35;
      ear.position.set(ex, 0.74, -0.3);
      g.add(ear);
    }

    const tail = new THREE.Mesh(new THREE.CapsuleGeometry(0.032, 0.22, 4, 8), furMat);
    tail.rotation.x = -0.8;
    tail.position.set(0, 0.56, 0.34);
    tail.name = 'tail';
    g.add(tail);

    for (const lx of [-0.11, 0.11]) {
      for (const lz of [-0.2, 0.2]) {
        const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.042, 0.24, 4, 8), furMat);
        leg.position.set(lx, 0.19, lz);
        leg.castShadow = true;
        leg.name = lz < 0 ? 'frontLeg' : 'backLeg';
        g.add(leg);
      }
    }
  }

  return g;
}

export function createMonkeyProp(): THREE.Group {
  const g = new THREE.Group();
  const furMat = new THREE.MeshStandardMaterial({ color: 0x7c4a2d, roughness: 0.85 });
  const faceMat = new THREE.MeshStandardMaterial({ color: 0xf1c27d, roughness: 0.72 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.2 });

  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 0.28, 6, 12), furMat);
  body.position.y = 0.34;
  body.castShadow = true;
  g.add(body);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.16, 14, 12), furMat);
  head.position.y = 0.64;
  head.castShadow = true;
  g.add(head);

  const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 10), faceMat);
  muzzle.scale.set(1.0, 0.85, 0.75);
  muzzle.position.set(0, 0.61, 0.11);
  g.add(muzzle);

  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), faceMat);
    ear.scale.set(0.45, 1, 0.8);
    ear.position.set(s * 0.16, 0.65, 0);
    g.add(ear);

    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 8), eyeMat);
    eye.position.set(s * 0.05, 0.66, 0.145);
    g.add(eye);

    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.04, 0.24, 4, 8), furMat);
    arm.position.set(s * 0.21, 0.42, 0.04);
    arm.rotation.z = s * 0.6;
    arm.name = s < 0 ? 'leftArm' : 'rightArm';
    g.add(arm);
  }

  const tailCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.22, -0.14),
    new THREE.Vector3(0, 0.42, -0.35),
    new THREE.Vector3(0.08, 0.68, -0.32),
  ]);
  const tail = new THREE.Mesh(new THREE.TubeGeometry(tailCurve, 12, 0.028, 6, false), furMat);
  g.add(tail);

  return g;
}

export function createBirdProp(): THREE.Group {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.55 });
  const wingMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.6 });
  const beakMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.35 });

  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.22, 6, 10), bodyMat);
  body.rotation.x = Math.PI / 2;
  g.add(body);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 10), bodyMat);
  head.position.set(0, 0.05, -0.16);
  g.add(head);

  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.1, 8), beakMat);
  beak.rotation.x = -Math.PI / 2;
  beak.position.set(0, 0.04, -0.27);
  g.add(beak);

  for (const s of [-1, 1]) {
    const wingPivot = new THREE.Group();
    wingPivot.position.set(s * 0.08, 0.04, 0);
    wingPivot.name = s < 0 ? 'leftWing' : 'rightWing';
    const wing = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.025, 0.16), wingMat);
    wing.position.x = s * 0.18;
    wingPivot.add(wing);
    g.add(wingPivot);
  }

  return g;
}

// ==========================================
// WEAPONS (Auto-Kick Projectiles)
// ==========================================

export function createWeaponMesh(kind: WeaponKind, textures: ProceduralTextureSet): THREE.Group {
  const g = new THREE.Group();

  // Bright golden-amber ground ring so player spots rare weapon easily
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.42, 0.56, 24),
    new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide, transparent: true, opacity: 0.85 }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.04;
  ring.name = 'haloRing';
  g.add(ring);

  const item = new THREE.Group();
  item.name = 'itemVisual';
  g.add(item);

  if (kind === 'football') {
    const ball = new THREE.Mesh(
      new THREE.SphereGeometry(0.34, 20, 16),
      new THREE.MeshStandardMaterial({ map: textures.football, roughness: 0.45 }),
    );
    ball.position.y = 0.36;
    ball.castShadow = true;
    item.add(ball);
  } else if (kind === 'ball') {
    // Red cricket ball with white seam
    const ball = new THREE.Mesh(
      new THREE.SphereGeometry(0.28, 18, 14),
      new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.35, metalness: 0.08 }),
    );
    ball.position.y = 0.32;
    ball.castShadow = true;
    item.add(ball);

    const seam = new THREE.Mesh(
      new THREE.TorusGeometry(0.28, 0.022, 6, 20),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5 }),
    );
    seam.position.y = 0.32;
    item.add(seam);
  } else if (kind === 'bottle') {
    const pts = [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(0.14, 0),
      new THREE.Vector2(0.14, 0.36),
      new THREE.Vector2(0.06, 0.48),
      new THREE.Vector2(0.055, 0.62),
      new THREE.Vector2(0.07, 0.64),
      new THREE.Vector2(0, 0.64),
    ];
    const bottleGeo = new THREE.LatheGeometry(pts, 16);
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0x10b981,
      roughness: 0.15,
      metalness: 0.15,
    });
    const bottle = new THREE.Mesh(bottleGeo, glassMat);
    bottle.position.y = 0.05;
    bottle.castShadow = true;
    item.add(bottle);

    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.065, 0.065, 0.06, 12),
      new THREE.MeshStandardMaterial({ color: 0xfef08a, roughness: 0.4 }),
    );
    cap.position.y = 0.7;
    item.add(cap);
  } else {
    // Lathi (bamboo wooden stick with grip bands)
    const stickMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.65 });
    const gripMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.8 });

    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.065, 1.35, 12), stickMat);
    stick.rotation.z = Math.PI / 2 - 0.35;
    stick.position.y = 0.4;
    stick.castShadow = true;
    item.add(stick);

    for (const offset of [-0.32, 0, 0.32]) {
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.066, 0.066, 0.07, 10), gripMat);
      band.rotation.z = Math.PI / 2 - 0.35;
      band.position.set(offset * 0.9, 0.4 - offset * 0.34, 0);
      item.add(band);
    }
  }

  return g;
}

// ==========================================
// COLLECTIBLES (Coin, Diamond Heera, Mango, Star, Gift)
// ==========================================

export function createCollectibleMesh(kind: CollectibleKind): THREE.Group {
  const g = new THREE.Group();

  if (kind === 'coin') {
    const coinMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      roughness: 0.22,
      metalness: 0.85,
      emissive: 0x713f12,
      emissiveIntensity: 0.25,
    });
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.065, 20), coinMat);
    disc.rotation.x = Math.PI / 2;
    disc.castShadow = true;
    g.add(disc);

    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.032, 8, 20), coinMat);
    g.add(rim);
  } else if (kind === 'diamond') {
    const gemMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      roughness: 0.08,
      metalness: 0.25,
      emissive: 0x0284c7,
      emissiveIntensity: 0.45,
    });
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), gemMat);
    gem.scale.set(0.95, 1.25, 0.95);
    gem.castShadow = true;
    g.add(gem);
  } else if (kind === 'mango') {
    const mangoPts = [
      new THREE.Vector2(0.01, -0.26),
      new THREE.Vector2(0.14, -0.2),
      new THREE.Vector2(0.22, -0.02),
      new THREE.Vector2(0.19, 0.16),
      new THREE.Vector2(0.08, 0.26),
      new THREE.Vector2(0.01, 0.28),
    ];
    const mangoMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      roughness: 0.35,
      emissive: 0x92400e,
      emissiveIntensity: 0.2,
    });
    const mango = new THREE.Mesh(new THREE.LatheGeometry(mangoPts, 16), mangoMat);
    mango.rotation.z = -0.3;
    mango.castShadow = true;
    g.add(mango);

    const leaf = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.03, 0.09),
      new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.6 }),
    );
    leaf.position.set(0.1, 0.26, 0);
    leaf.rotation.z = 0.45;
    g.add(leaf);
  } else if (kind === 'star') {
    const starShape = new THREE.Shape();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? 0.34 : 0.15;
      const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
      const sx = Math.cos(a) * r;
      const sy = Math.sin(a) * r;
      if (i === 0) starShape.moveTo(sx, sy);
      else starShape.lineTo(sx, sy);
    }
    starShape.closePath();
    const starGeo = new THREE.ExtrudeGeometry(starShape, {
      depth: 0.09,
      bevelEnabled: true,
      bevelSize: 0.02,
      bevelThickness: 0.02,
      bevelSegments: 2,
    });
    starGeo.center();
    const starMat = new THREE.MeshStandardMaterial({
      color: 0xfde047,
      roughness: 0.25,
      metalness: 0.7,
      emissive: 0xca8a04,
      emissiveIntensity: 0.35,
    });
    const star = new THREE.Mesh(starGeo, starMat);
    star.castShadow = true;
    g.add(star);
  } else {
    // Festive Gift Box
    const boxMat = new THREE.MeshStandardMaterial({ color: 0xec4899, roughness: 0.4 });
    const ribbonMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.3, metalness: 0.4 });

    const box = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.42, 0.46), boxMat);
    box.castShadow = true;
    g.add(box);

    const lid = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.1, 0.5), boxMat);
    lid.position.y = 0.2;
    g.add(lid);

    const rib1 = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.48, 0.09), ribbonMat);
    const rib2 = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.48, 0.52), ribbonMat);
    g.add(rib1, rib2);

    const bow = new THREE.Mesh(new THREE.TorusKnotGeometry(0.08, 0.025, 24, 6, 2, 3), ribbonMat);
    bow.position.y = 0.3;
    g.add(bow);
  }

  return g;
}

// ==========================================
// SCENERY BUILDERS (City, Bridge, Jungle, Khandar)
// ==========================================

export function createCityBuilding(colorHex: number, height: number): THREE.Group {
  const g = new THREE.Group();
  const wallMat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.8 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.7 });
  const awningMat = new THREE.MeshStandardMaterial({
    color: Math.random() > 0.5 ? 0xe11d48 : 0xf59e0b,
    roughness: 0.65,
  });
  const winMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.2, metalness: 0.4 });

  const body = new THREE.Mesh(new THREE.BoxGeometry(4.2, height, 4.6), wallMat);
  body.position.y = height / 2;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  const roof = new THREE.Mesh(new THREE.BoxGeometry(4.5, 0.35, 4.9), trimMat);
  roof.position.y = height + 0.15;
  g.add(roof);

  // Shop awning
  const awning = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.18, 1.3), awningMat);
  awning.rotation.x = 0.3;
  awning.position.set(0, 2.7, 2.4);
  g.add(awning);

  // Windows
  for (let wy = 4.0; wy < height - 0.8; wy += 2.1) {
    for (const wx of [-1.1, 1.1]) {
      const win = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.1, 0.15), winMat);
      win.position.set(wx, wy, 2.28);
      g.add(win);
    }
  }

  return g;
}

export function createJungleTree(scale = 1): THREE.Group {
  const g = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6b4226, roughness: 0.92 });
  const leafMat1 = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.75 });
  const leafMat2 = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.78 });

  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.45, 4.2, 10), trunkMat);
  trunk.position.y = 2.1;
  trunk.castShadow = true;
  g.add(trunk);

  const crown1 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.65, 1), leafMat1);
  crown1.position.set(0, 4.6, 0);
  crown1.castShadow = true;
  g.add(crown1);

  const crown2 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.25, 1), leafMat2);
  crown2.position.set(0.8, 3.9, 0.4);
  crown2.castShadow = true;
  g.add(crown2);

  const crown3 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.15, 1), leafMat2);
  crown3.position.set(-0.75, 4.1, -0.35);
  crown3.castShadow = true;
  g.add(crown3);

  g.scale.setScalar(scale);
  return g;
}

export function createKhandarRuin(isArch = false): THREE.Group {
  const g = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0xc29b6c, roughness: 0.88 });
  const darkStoneMat = new THREE.MeshStandardMaterial({ color: 0x9a754c, roughness: 0.92 });

  const base = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.55, 1.3), darkStoneMat);
  base.position.y = 0.275;
  base.castShadow = true;
  g.add(base);

  const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.5, 4.2, 8), stoneMat);
  pillar.position.y = 2.55;
  pillar.castShadow = true;
  g.add(pillar);

  const cap = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.45, 1.2), darkStoneMat);
  cap.position.y = 4.7;
  cap.castShadow = true;
  g.add(cap);

  if (isArch) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.65, 0.9), stoneMat);
    beam.position.set(1.1, 4.9, 0);
    beam.rotation.z = -0.08;
    beam.castShadow = true;
    g.add(beam);
  }

  return g;
}
