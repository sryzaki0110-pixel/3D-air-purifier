import * as THREE from 'three';
import { ROOM_DIMENSIONS } from '../simulation/roomLayout';
import {
  createGeometricRugTexture,
  createOutdoorGardenTexture,
  createWallArtTexture,
  createWoodParquetTexture,
} from './textures';

export interface BedroomRig {
  group: THREE.Group;
  leftWindowSash: THREE.Group;
  rightWindowSash: THREE.Group;
  leftCurtain: THREE.Mesh;
  rightCurtain: THREE.Mesh;
  nightLampLight: THREE.PointLight;
  nightLampShadeMat: THREE.MeshStandardMaterial;
  floorMesh: THREE.Mesh;
  dispose: () => void;
}

export function buildBedroomEnvironment(
  maxAnisotropy: number,
  isSoftwareGl: boolean,
): BedroomRig {
  const group = new THREE.Group();
  group.name = 'IsometricBedroom3x4m';

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  // Shared curated palette materials
  const slabMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd8d3cb,
      roughness: 0.85,
      metalness: 0.02,
    }),
  );
  const wallMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf4efe8,
      roughness: 0.88,
      metalness: 0.0,
    }),
  );
  const baseboardMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe6dfd5,
      roughness: 0.72,
      metalness: 0.02,
    }),
  );
  const oakMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xc59563,
      roughness: 0.62,
      metalness: 0.02,
    }),
  );
  const oakDarkMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xa97a4b,
      roughness: 0.68,
      metalness: 0.02,
    }),
  );
  const brushedSteelMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xc8c7c4,
      roughness: 0.28,
      metalness: 0.82,
    }),
  );
  const creamFabricMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf6f3ee,
      roughness: 0.88,
      metalness: 0.0,
    }),
  );
  const warmPillowMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xede7dc,
      roughness: 0.85,
      metalness: 0.0,
    }),
  );
  const mustardMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe7b64c,
      roughness: 0.82,
      metalness: 0.0,
    }),
  );

  // 1. Cutaway Diorama Slab + Wood Parquet Floor
  const { widthX, depthZ, heightY, halfX, halfZ } = ROOM_DIMENSIONS;
  const wallThick = 0.14;

  const baseSlab = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(widthX + wallThick * 2, 0.14, depthZ + wallThick * 2)),
    slabMat,
  );
  baseSlab.position.set(0, -0.075, 0);
  baseSlab.receiveShadow = true;
  group.add(baseSlab);

  const parquetTex = createWoodParquetTexture(maxAnisotropy);
  textures.push(parquetTex);
  const floorMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: parquetTex,
      roughness: 0.56,
      metalness: 0.04,
    }),
  );
  const floorMesh = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(widthX, depthZ)), floorMat);
  floorMesh.rotation.x = -Math.PI / 2;
  floorMesh.position.y = 0.002;
  floorMesh.receiveShadow = true;
  floorMesh.layers.enable(2); // floor drag raycast layer
  group.add(floorMesh);

  // 2. Cutaway Back-Right Wall (Z = -halfZ, along X)
  const backRightWall = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(widthX + wallThick, heightY, wallThick)),
    wallMat,
  );
  backRightWall.position.set(-wallThick / 2, heightY / 2, -halfZ - wallThick / 2);
  backRightWall.castShadow = true;
  backRightWall.receiveShadow = true;
  group.add(backRightWall);

  // Baseboard on back-right wall
  const bbRight = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(widthX, 0.08, 0.018)),
    baseboardMat,
  );
  bbRight.position.set(0, 0.04, -halfZ + 0.009);
  bbRight.receiveShadow = true;
  group.add(bbRight);

  // 3. Cutaway Back-Left Wall (X = -halfX, along Z) with real Window Cutout!
  // Shape coordinates: horizontal = Z (-halfZ-wallThick .. +halfZ+wallThick), vertical = Y (0 .. heightY)
  const wallShape = new THREE.Shape();
  const zMin = -halfZ - wallThick;
  const zMax = halfZ + wallThick;
  wallShape.moveTo(zMin, 0);
  wallShape.lineTo(zMax, 0);
  wallShape.lineTo(zMax, heightY);
  wallShape.lineTo(zMin, heightY);
  wallShape.closePath();

  const winZ1 = -0.35;
  const winZ2 = 0.80;
  const winY1 = 1.02;
  const winY2 = 2.15;
  const winHole = new THREE.Path();
  winHole.moveTo(winZ1, winY1);
  winHole.lineTo(winZ2, winY1);
  winHole.lineTo(winZ2, winY2);
  winHole.lineTo(winZ1, winY2);
  winHole.closePath();
  wallShape.holes.push(winHole);

  const leftWallGeo = trackGeo(
    new THREE.ExtrudeGeometry(wallShape, {
      depth: wallThick,
      bevelEnabled: false,
    }),
  );
  // Rotate so shape X maps to +Z and extrude depth maps to -X
  leftWallGeo.rotateY(-Math.PI / 2);
  const backLeftWall = new THREE.Mesh(leftWallGeo, wallMat);
  backLeftWall.position.set(-halfX, 0, 0);
  backLeftWall.castShadow = true;
  backLeftWall.receiveShadow = true;
  group.add(backLeftWall);

  // Baseboard on back-left wall
  const bbLeft = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.018, 0.08, depthZ)),
    baseboardMat,
  );
  bbLeft.position.set(-halfX + 0.009, 0.04, 0);
  bbLeft.receiveShadow = true;
  group.add(bbLeft);

  // 4. Window Frame, Movable Casement Sashes, Curtains & Outdoor Garden Backdrop
  const winCenterZ = (winZ1 + winZ2) / 2;
  const winW = winZ2 - winZ1;
  const winH = winY2 - winY1;

  // Outdoor garden view plane behind window
  const gardenTex = createOutdoorGardenTexture(maxAnisotropy);
  textures.push(gardenTex);
  const gardenPlane = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(winW + 0.4, winH + 0.4)),
    trackMat(
      new THREE.MeshBasicMaterial({
        map: gardenTex,
        side: THREE.DoubleSide,
      }),
    ),
  );
  gardenPlane.rotation.y = Math.PI / 2;
  gardenPlane.position.set(-halfX - wallThick - 0.14, (winY1 + winY2) / 2, winCenterZ);
  group.add(gardenPlane);

  // Outer wooden frame + sill
  const frameThick = 0.045;
  const frameDepth = wallThick + 0.025;
  const topFrame = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(frameDepth, frameThick, winW + 0.04)),
    oakMat,
  );
  topFrame.position.set(-halfX - wallThick / 2, winY2 - frameThick / 2, winCenterZ);
  group.add(topFrame);

  const sillFrame = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(frameDepth + 0.04, frameThick, winW + 0.08)),
    oakMat,
  );
  sillFrame.position.set(-halfX - wallThick / 2 + 0.015, winY1 + frameThick / 2, winCenterZ);
  sillFrame.castShadow = true;
  group.add(sillFrame);

  for (const zEdge of [winZ1 + frameThick / 2, winZ2 - frameThick / 2]) {
    const jamb = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(frameDepth, winH, frameThick)),
      oakMat,
    );
    jamb.position.set(-halfX - wallThick / 2, (winY1 + winY2) / 2, zEdge);
    group.add(jamb);
  }

  // Two hinged window sashes
  const sashW = (winW - frameThick * 2) / 2;
  const sashH = winH - frameThick * 2;
  const glassMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xeaf5fa,
      roughness: 0.08,
      metalness: 0.0,
      transparent: true,
      opacity: 0.28,
      transmission: isSoftwareGl ? 0 : 0.35,
    }),
  );

  const buildSash = (side: 'left' | 'right'): THREE.Group => {
    const pivot = new THREE.Group();
    const hingeZ = side === 'left' ? winZ1 + frameThick : winZ2 - frameThick;
    pivot.position.set(-halfX - wallThick / 2, winY1 + frameThick + sashH / 2, hingeZ);
    const dir = side === 'left' ? 1 : -1;

    const barT = 0.028;
    const hBarGeo = trackGeo(new THREE.BoxGeometry(0.025, barT, sashW));
    const vBarGeo = trackGeo(new THREE.BoxGeometry(0.025, sashH, barT));

    const topB = new THREE.Mesh(hBarGeo, oakDarkMat);
    topB.position.set(0, sashH / 2 - barT / 2, (dir * sashW) / 2);
    const midB = new THREE.Mesh(hBarGeo, oakDarkMat);
    midB.position.set(0, 0, (dir * sashW) / 2);
    const botB = new THREE.Mesh(hBarGeo, oakDarkMat);
    botB.position.set(0, -sashH / 2 + barT / 2, (dir * sashW) / 2);

    const outerV = new THREE.Mesh(vBarGeo, oakDarkMat);
    outerV.position.set(0, 0, dir * (barT / 2));
    const innerV = new THREE.Mesh(vBarGeo, oakDarkMat);
    innerV.position.set(0, 0, dir * (sashW - barT / 2));

    const glass = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.008, sashH - barT * 2, sashW - barT * 2)),
      glassMat,
    );
    glass.position.set(0, 0, (dir * sashW) / 2);

    pivot.add(topB, midB, botB, outerV, innerV, glass);
    return pivot;
  };

  const leftWindowSash = buildSash('left');
  const rightWindowSash = buildSash('right');
  group.add(leftWindowSash, rightWindowSash);

  // Curtain rod & sheer curtains
  const rod = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.012, 0.012, winW + 0.36, 14)),
    oakDarkMat,
  );
  rod.rotation.x = Math.PI / 2;
  rod.position.set(-halfX + 0.045, winY2 + 0.08, winCenterZ);
  group.add(rod);

  const curtainMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfbf9f5,
      roughness: 0.9,
      transparent: true,
      opacity: 0.78,
      side: THREE.DoubleSide,
    }),
  );
  const curtainGeo = trackGeo(new THREE.BoxGeometry(0.025, 1.48, 0.34));
  // Shift pivot to top of curtain for natural breeze sway
  curtainGeo.translate(0, -0.74, 0);

  const leftCurtain = new THREE.Mesh(curtainGeo, curtainMat);
  leftCurtain.position.set(-halfX + 0.05, winY2 + 0.07, winZ1 + 0.04);
  const rightCurtain = new THREE.Mesh(curtainGeo, curtainMat);
  rightCurtain.position.set(-halfX + 0.05, winY2 + 0.07, winZ2 - 0.04);
  group.add(leftCurtain, rightCurtain);

  // 5. Geometric Woven Rug (y = 0.016 so zero Z-fighting)
  const rugTex = createGeometricRugTexture(maxAnisotropy);
  textures.push(rugTex);
  const rugMesh = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(2.08, 0.014, 2.26)),
    trackMat(
      new THREE.MeshStandardMaterial({
        map: rugTex,
        roughness: 0.94,
        metalness: 0.0,
      }),
    ),
  );
  rugMesh.position.set(-0.38, 0.009, 0.24);
  rugMesh.receiveShadow = true;
  group.add(rugMesh);

  // 6. Wardrobe (X: -1.48..-0.84, Z: -1.98..-0.78)
  const wardrobe = new THREE.Group();
  wardrobe.position.set(-1.16, 0, -1.38);
  const wBody = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.60, 2.08, 1.16)), oakMat);
  wBody.position.y = 1.10;
  wBody.castShadow = true;
  wBody.receiveShadow = true;
  wardrobe.add(wBody);

  // Legs
  const legGeo = trackGeo(new THREE.BoxGeometry(0.05, 0.07, 0.05));
  for (const lx of [-0.25, 0.25]) {
    for (const lz of [-0.52, 0.52]) {
      const leg = new THREE.Mesh(legGeo, oakDarkMat);
      leg.position.set(lx, 0.035, lz);
      leg.castShadow = true;
      wardrobe.add(leg);
    }
  }
  // Door seam + 2 drawers + steel handles
  const doorLeft = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.02, 1.98, 0.55)), oakDarkMat);
  doorLeft.position.set(0.305, 1.10, -0.285);
  const doorRightTop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.02, 1.38, 0.55)), oakDarkMat);
  doorRightTop.position.set(0.305, 1.40, 0.285);
  const drawer1 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.02, 0.27, 0.55)), oakDarkMat);
  drawer1.position.set(0.305, 0.55, 0.285);
  const drawer2 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.02, 0.27, 0.55)), oakDarkMat);
  drawer2.position.set(0.305, 0.25, 0.285);
  wardrobe.add(doorLeft, doorRightTop, drawer1, drawer2);

  const handleV = trackGeo(new THREE.BoxGeometry(0.02, 0.14, 0.018));
  const handleH = trackGeo(new THREE.BoxGeometry(0.02, 0.018, 0.14));
  const h1 = new THREE.Mesh(handleV, brushedSteelMat);
  h1.position.set(0.322, 1.15, -0.05);
  const h2 = new THREE.Mesh(handleV, brushedSteelMat);
  h2.position.set(0.322, 1.15, 0.05);
  const h3 = new THREE.Mesh(handleH, brushedSteelMat);
  h3.position.set(0.322, 0.55, 0.285);
  const h4 = new THREE.Mesh(handleH, brushedSteelMat);
  h4.position.set(0.322, 0.25, 0.285);
  wardrobe.add(h1, h2, h3, h4);
  group.add(wardrobe);

  // 7. Bed (X: -1.48..0.48, Z: -0.52..0.94)
  const bed = new THREE.Group();
  bed.position.set(-0.50, 0, 0.21);
  // Headboard at X = -0.96 local (-1.46 world)
  const headboard = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.08, 0.95, 1.44)), oakMat);
  headboard.position.set(-0.92, 0.475, 0);
  headboard.castShadow = true;
  headboard.receiveShadow = true;
  bed.add(headboard);

  // Bed wooden base frame
  const bedFrame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.90, 0.18, 1.42)), oakMat);
  bedFrame.position.set(0, 0.20, 0);
  bedFrame.castShadow = true;
  bedFrame.receiveShadow = true;
  bed.add(bedFrame);

  // 4 wooden feet
  const bLegGeo = trackGeo(new THREE.CylinderGeometry(0.032, 0.025, 0.12, 10));
  for (const bx of [-0.88, 0.88]) {
    for (const bz of [-0.64, 0.64]) {
      const bLeg = new THREE.Mesh(bLegGeo, oakDarkMat);
      bLeg.position.set(bx, 0.06, bz);
      bed.add(bLeg);
    }
  }

  // Mattress & white duvet
  const mattress = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.82, 0.18, 1.34)), creamFabricMat);
  mattress.position.set(0.01, 0.37, 0);
  mattress.castShadow = true;
  mattress.receiveShadow = true;
  bed.add(mattress);

  const duvet = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.36, 0.09, 1.40)), creamFabricMat);
  duvet.position.set(0.24, 0.47, 0);
  duvet.castShadow = true;
  duvet.receiveShadow = true;
  bed.add(duvet);

  // Mustard yellow throw blanket draped across foot of bed
  const throwTop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.46, 0.045, 1.43)), mustardMat);
  throwTop.position.set(0.56, 0.51, 0);
  throwTop.castShadow = true;
  const throwSideL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.46, 0.26, 0.04)), mustardMat);
  throwSideL.position.set(0.56, 0.39, 0.71);
  const throwSideR = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.46, 0.26, 0.04)), mustardMat);
  throwSideR.position.set(0.56, 0.39, -0.71);
  bed.add(throwTop, throwSideL, throwSideR);

  // Pillows
  const pillowGeo = trackGeo(new THREE.BoxGeometry(0.32, 0.12, 0.52));
  const p1 = new THREE.Mesh(pillowGeo, warmPillowMat);
  p1.position.set(-0.68, 0.52, -0.34);
  p1.rotation.z = -0.22;
  p1.castShadow = true;
  const p2 = new THREE.Mesh(pillowGeo, warmPillowMat);
  p2.position.set(-0.68, 0.52, 0.34);
  p2.rotation.z = -0.22;
  p2.castShadow = true;
  const accentPillow = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.22, 0.11, 0.38)),
    mustardMat,
  );
  accentPillow.position.set(-0.49, 0.53, 0);
  accentPillow.rotation.z = -0.35;
  accentPillow.castShadow = true;
  bed.add(p1, p2, accentPillow);
  group.add(bed);

  // Cozy slippers on rug beside bed
  const slipperMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xd9cbb8, roughness: 0.9 }));
  const slipperGeo = trackGeo(new THREE.CapsuleGeometry(0.045, 0.10, 4, 8));
  slipperGeo.rotateZ(Math.PI / 2);
  slipperGeo.scale(1, 0.45, 0.72);
  const sl1 = new THREE.Mesh(slipperGeo, slipperMat);
  sl1.position.set(0.12, 0.032, 1.12);
  sl1.rotation.y = 0.2;
  const sl2 = new THREE.Mesh(slipperGeo, slipperMat);
  sl2.position.set(0.20, 0.032, 1.24);
  sl2.rotation.y = 0.1;
  group.add(sl1, sl2);

  // 8. Nightstand + Glowing Table Lamp (X: -1.48..-1.00, Z: 1.14..1.66)
  const nightstand = new THREE.Group();
  nightstand.position.set(-1.24, 0, 1.40);
  const nsTop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.46, 0.46, 0.48)), oakMat);
  nsTop.position.y = 0.28;
  nsTop.castShadow = true;
  nsTop.receiveShadow = true;
  nightstand.add(nsTop);

  for (const lx of [-0.18, 0.18]) {
    for (const lz of [-0.19, 0.19]) {
      const nl = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.04, 0.06, 0.04)), oakDarkMat);
      nl.position.set(lx, 0.03, lz);
      nightstand.add(nl);
    }
  }
  const nsDrawer = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.02, 0.16, 0.42)), oakDarkMat);
  nsDrawer.position.set(0.23, 0.39, 0);
  const nsKnob = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.015, 10, 10)), brushedSteelMat);
  nsKnob.position.set(0.25, 0.39, 0);
  nightstand.add(nsDrawer, nsKnob);

  // Table lamp on nightstand
  const lampBase = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.04, 0.065, 0.12, 16)),
    oakDarkMat,
  );
  lampBase.position.set(-0.02, 0.57, 0.04);
  const nightLampShadeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfbf4e6,
      emissive: 0xffd089,
      emissiveIntensity: 0.85,
      roughness: 0.7,
    }),
  );
  const lampShade = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.075, 0.115, 0.15, 18)),
    nightLampShadeMat,
  );
  lampShade.position.set(-0.02, 0.69, 0.04);
  lampShade.castShadow = true;
  const nightLampLight = new THREE.PointLight(0xffcf86, 1.35, 3.2, 2);
  nightLampLight.position.set(-0.02, 0.66, 0.04);
  nightstand.add(lampBase, lampShade, nightLampLight);
  group.add(nightstand);

  // 9. Study Desk + Chair + Laptop + Books + Desk Lamp (X: -0.58..0.78, Z: -1.98..-1.30)
  const desk = new THREE.Group();
  desk.position.set(0.10, 0, -1.64);
  const deskTop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.32, 0.045, 0.64)), oakMat);
  deskTop.position.y = 0.74;
  deskTop.castShadow = true;
  deskTop.receiveShadow = true;
  desk.add(deskTop);

  const deskApron = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.26, 0.11, 0.58)), oakDarkMat);
  deskApron.position.y = 0.66;
  deskApron.castShadow = true;
  desk.add(deskApron);

  const dLegGeo = trackGeo(new THREE.BoxGeometry(0.045, 0.72, 0.045));
  for (const dx of [-0.61, 0.61]) {
    for (const dz of [-0.27, 0.27]) {
      const dl = new THREE.Mesh(dLegGeo, oakMat);
      dl.position.set(dx, 0.36, dz);
      dl.castShadow = true;
      desk.add(dl);
    }
  }

  // Open Laptop on desk
  const laptopMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xc2c3c6, roughness: 0.32, metalness: 0.72 }));
  const screenMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x26323d,
      emissive: 0x456078,
      emissiveIntensity: 0.4,
      roughness: 0.25,
    }),
  );
  const laptopBase = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.32, 0.012, 0.22)), laptopMat);
  laptopBase.position.set(0.06, 0.768, 0.02);
  laptopBase.rotation.y = -0.18;
  const laptopScreen = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.32, 0.21, 0.01)), screenMat);
  laptopScreen.position.set(0.04, 0.865, -0.09);
  laptopScreen.rotation.y = -0.18;
  laptopScreen.rotation.x = -0.22;
  desk.add(laptopBase, laptopScreen);

  // Desk lamp
  const dlBase = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.055, 0.06, 0.018, 16)), brushedSteelMat);
  dlBase.position.set(-0.42, 0.77, -0.15);
  const dlArm1 = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.008, 0.008, 0.24, 8)), brushedSteelMat);
  dlArm1.position.set(-0.42, 0.88, -0.15);
  dlArm1.rotation.z = -0.25;
  const dlHead = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.055, 0.08, 14)), brushedSteelMat);
  dlHead.position.set(-0.35, 0.98, -0.12);
  dlHead.rotation.z = 0.7;
  desk.add(dlBase, dlArm1, dlHead);

  // Open book & stacked books on desk
  const bookPageMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf7f4ec, roughness: 0.9 }));
  const bookOpen = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.22, 0.016, 0.16)), bookPageMat);
  bookOpen.position.set(-0.26, 0.77, 0.08);
  bookOpen.rotation.y = 0.2;
  desk.add(bookOpen);

  const bookColors = [0x4c7c6d, 0xd47a57, 0x5c7391, 0xe2b14c];
  for (let i = 0; i < 4; i++) {
    const bk = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.036, 0.16 + (i % 2) * 0.025, 0.14)),
      trackMat(new THREE.MeshStandardMaterial({ color: bookColors[i], roughness: 0.75 })),
    );
    bk.position.set(0.42 + i * 0.04, 0.84, -0.14);
    bk.castShadow = true;
    desk.add(bk);
  }
  group.add(desk);

  // Desk Chair (X: 0.07, Z: -1.04)
  const chair = new THREE.Group();
  chair.position.set(0.07, 0, -1.04);
  chair.rotation.y = Math.PI - 0.15;
  const seat = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.42, 0.05, 0.40)), creamFabricMat);
  seat.position.y = 0.44;
  seat.castShadow = true;
  const backrest = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.40, 0.28, 0.045)), creamFabricMat);
  backrest.position.set(0, 0.66, -0.18);
  backrest.castShadow = true;
  chair.add(seat, backrest);
  for (const cx of [-0.17, 0.17]) {
    for (const cz of [-0.16, 0.16]) {
      const cLeg = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.016, 0.012, 0.43, 8)), oakMat);
      cLeg.position.set(cx, 0.215, cz);
      cLeg.castShadow = true;
      chair.add(cLeg);
    }
  }
  group.add(chair);

  // 10. Two Floating Wall Shelves + Books + Potted Succulents on Back-Right Wall
  for (const sy of [1.46, 1.84]) {
    const shelf = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.68, 0.032, 0.18)), oakMat);
    shelf.position.set(0.32, sy, -halfZ + 0.09);
    shelf.castShadow = true;
    shelf.receiveShadow = true;
    group.add(shelf);
  }
  // Books on lower shelf
  for (let i = 0; i < 4; i++) {
    const sb = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.038, 0.16, 0.12)),
      trackMat(new THREE.MeshStandardMaterial({ color: bookColors[i], roughness: 0.78 })),
    );
    sb.position.set(0.08 + i * 0.044, 1.555, -halfZ + 0.09);
    group.add(sb);
  }
  // 3 small succulent pots on upper shelf
  const leafMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x4e8c57, roughness: 0.72 }));
  const terracottaMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xb96844, roughness: 0.78 }));
  for (let i = 0; i < 3; i++) {
    const px = 0.10 + i * 0.21;
    const pot = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.042, 0.032, 0.07, 12)),
      i === 1 ? creamFabricMat : terracottaMat,
    );
    pot.position.set(px, 1.89, -halfZ + 0.09);
    const plantTop = new THREE.Mesh(
      trackGeo(new THREE.DodecahedronGeometry(0.052, 0)),
      leafMat,
    );
    plantTop.position.set(px, 1.95, -halfZ + 0.09);
    group.add(pot, plantTop);
  }

  // 11. Two Framed Geometric Art Prints
  const buildFrame = (tex: THREE.Texture, w: number, h: number): THREE.Group => {
    const fg = new THREE.Group();
    const border = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w + 0.04, h + 0.04, 0.022)), oakMat);
    const art = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(w, h)),
      trackMat(new THREE.MeshStandardMaterial({ map: tex, roughness: 0.82 })),
    );
    art.position.z = 0.012;
    fg.add(border, art);
    return fg;
  };

  const artSunTex = createWallArtTexture('sun', maxAnisotropy);
  const artHorizonTex = createWallArtTexture('horizon', maxAnisotropy);
  textures.push(artSunTex, artHorizonTex);

  const frame1 = buildFrame(artSunTex, 0.34, 0.42);
  frame1.rotation.y = Math.PI / 2;
  frame1.position.set(-halfX + 0.015, 1.62, 1.38);
  group.add(frame1);

  const frame2 = buildFrame(artHorizonTex, 0.28, 0.36);
  frame2.position.set(-0.34, 1.72, -halfZ + 0.015);
  group.add(frame2);

  // 12. Corner Terracotta Potted Plant (X: 1.15, Z: -1.63)
  const bigPlant = new THREE.Group();
  bigPlant.position.set(1.15, 0, -1.63);
  const bigPot = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.15, 0.11, 0.26, 16)),
    terracottaMat,
  );
  bigPot.position.y = 0.13;
  bigPot.castShadow = true;
  bigPot.receiveShadow = true;
  const soil = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.138, 0.138, 0.02, 14)),
    trackMat(new THREE.MeshStandardMaterial({ color: 0x4b382a, roughness: 0.95 })),
  );
  soil.position.y = 0.255;
  const stem = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.016, 0.022, 0.44, 8)),
    oakDarkMat,
  );
  stem.position.y = 0.46;
  bigPlant.add(bigPot, soil, stem);

  const leafGeo = trackGeo(new THREE.ConeGeometry(0.11, 0.22, 6));
  leafGeo.scale(1.1, 0.35, 1.4);
  for (let i = 0; i < 9; i++) {
    const angle = (i / 9) * Math.PI * 2;
    const height = 0.42 + (i % 3) * 0.11;
    const leaf = new THREE.Mesh(leafGeo, leafMat);
    leaf.position.set(Math.cos(angle) * 0.11, height, Math.sin(angle) * 0.11);
    leaf.rotation.y = -angle;
    leaf.rotation.z = -0.35;
    leaf.castShadow = true;
    bigPlant.add(leaf);
  }
  group.add(bigPlant);

  // 13. Hanging Faceted Pendant Lamp
  const pendant = new THREE.Group();
  pendant.position.set(-0.36, 2.15, -0.34);
  const cord = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.005, 0.005, 0.72, 6)),
    trackMat(new THREE.MeshStandardMaterial({ color: 0x2a2725, roughness: 0.6 })),
  );
  cord.position.y = 0.36;
  const shade = new THREE.Mesh(
    trackGeo(new THREE.ConeGeometry(0.18, 0.16, 7, 1, true)),
    trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xf4ece0,
        roughness: 0.72,
        side: THREE.DoubleSide,
      }),
    ),
  );
  shade.castShadow = true;
  pendant.add(cord, shade);
  group.add(pendant);

  return {
    group,
    leftWindowSash,
    rightWindowSash,
    leftCurtain,
    rightCurtain,
    nightLampLight,
    nightLampShadeMat,
    floorMesh,
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
    },
  };
}
