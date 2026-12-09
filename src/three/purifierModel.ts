import * as THREE from 'three';
import { PURIFIER_SPECS } from '../simulation/roomLayout';
import {
  createContactShadowTexture,
  createPurifierFrontTexture,
  createPurifierGrilleTexture,
} from './textures';

export interface PurifierRig {
  group: THREE.Group;
  fanBlades: THREE.Group;
  ledRingMat: THREE.MeshStandardMaterial;
  centerDisplayMat: THREE.MeshStandardMaterial;
  clearanceRingMesh: THREE.Mesh;
  clearanceRingMat: THREE.MeshBasicMaterial;
  clearanceBorderMat: THREE.LineBasicMaterial;
  hitProxy: THREE.Mesh;
  dispose: () => void;
}

/**
 * Builds the Xiaomi Smart Air Purifier 4 Compact (AC-M18-SC) digital twin
 * as a multi-part composite THREE.Group grounded at bottom-center (y = 0).
 */
export function buildPurifierModel(maxAnisotropy: number): PurifierRig {
  const group = new THREE.Group();
  group.name = 'XiaomiAirPurifier4Compact';

  const scale = PURIFIER_SPECS.visualScale;
  const r = PURIFIER_SPECS.radiusM * scale; // ~0.1265m visual radius
  const h = PURIFIER_SPECS.heightM * scale; // ~0.408m visual height

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];

  // 1. Soft floor contact shadow
  const shadowTex = createContactShadowTexture();
  textures.push(shadowTex);
  const shadowGeo = new THREE.PlaneGeometry(r * 3.1, r * 3.1);
  shadowGeo.rotateX(-Math.PI / 2);
  geometries.push(shadowGeo);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.72,
  });
  materials.push(shadowMat);
  const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
  shadowMesh.position.y = 0.004;
  group.add(shadowMesh);

  // 2. Dark rubber base foot ring
  const footGeo = new THREE.CylinderGeometry(r * 0.94, r * 0.91, 0.012, 36);
  geometries.push(footGeo);
  const darkTrimMat = new THREE.MeshStandardMaterial({
    color: 0x2c2b29,
    roughness: 0.65,
    metalness: 0.1,
  });
  materials.push(darkTrimMat);
  const footMesh = new THREE.Mesh(footGeo, darkTrimMat);
  footMesh.position.y = 0.006;
  footMesh.castShadow = true;
  footMesh.receiveShadow = true;
  group.add(footMesh);

  // 3. Lower 360-degree perforated air intake section
  const grilleTex = createPurifierGrilleTexture(maxAnisotropy);
  textures.push(grilleTex);
  const intakeH = h * 0.43;
  const intakeGeo = new THREE.CylinderGeometry(r, r * 0.97, intakeH, 40, 1, false);
  geometries.push(intakeGeo);
  const intakeMat = new THREE.MeshStandardMaterial({
    map: grilleTex,
    roughness: 0.52,
    metalness: 0.05,
  });
  materials.push(intakeMat);
  const intakeMesh = new THREE.Mesh(intakeGeo, intakeMat);
  intakeMesh.position.y = 0.012 + intakeH / 2;
  intakeMesh.castShadow = true;
  intakeMesh.receiveShadow = true;
  group.add(intakeMesh);

  // 4. Upper matte white cylindrical body (LatheGeometry with smooth shoulder bevel)
  const upperStartY = 0.012 + intakeH;
  const upperProfile = [
    new THREE.Vector2(r * 0.995, upperStartY),
    new THREE.Vector2(r, upperStartY + 0.008),
    new THREE.Vector2(r, h - 0.022),
    new THREE.Vector2(r * 0.97, h - 0.006),
    new THREE.Vector2(r * 0.91, h),
    new THREE.Vector2(r * 0.85, h),
    new THREE.Vector2(r * 0.84, h - 0.026),
  ];
  const bodyGeo = new THREE.LatheGeometry(upperProfile, 44);
  geometries.push(bodyGeo);
  const bodyTex = createPurifierFrontTexture(maxAnisotropy);
  textures.push(bodyTex);
  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0xf7f5f1,
    roughness: 0.38,
    metalness: 0.04,
  });
  materials.push(bodyMat);
  const bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;
  group.add(bodyMesh);

  // Subtle front Xiaomi decal band on upper cylinder
  const decalGeo = new THREE.CylinderGeometry(r + 0.0008, r + 0.0008, 0.075, 24, 1, true, -0.5, 1.0);
  geometries.push(decalGeo);
  const decalMat = new THREE.MeshStandardMaterial({
    map: bodyTex,
    roughness: 0.4,
    metalness: 0.04,
  });
  materials.push(decalMat);
  const decalMesh = new THREE.Mesh(decalGeo, decalMat);
  decalMesh.position.y = upperStartY + 0.095;
  decalMesh.rotation.y = Math.PI * 0.25; // face isometric camera front
  group.add(decalMesh);

  // 5. Recessed dark fan well + spinning 7-blade axial fan
  const wellFloorGeo = new THREE.CylinderGeometry(r * 0.84, r * 0.84, 0.008, 36);
  geometries.push(wellFloorGeo);
  const wellMat = new THREE.MeshStandardMaterial({
    color: 0x1e1f22,
    roughness: 0.72,
    metalness: 0.15,
  });
  materials.push(wellMat);
  const wellMesh = new THREE.Mesh(wellFloorGeo, wellMat);
  wellMesh.position.y = h - 0.028;
  group.add(wellMesh);

  const fanBlades = new THREE.Group();
  fanBlades.position.y = h - 0.019;
  const hubGeo = new THREE.CylinderGeometry(r * 0.2, r * 0.22, 0.012, 20);
  geometries.push(hubGeo);
  const bladeGeo = new THREE.BoxGeometry(r * 0.54, 0.004, r * 0.16);
  geometries.push(bladeGeo);
  const fanMat = new THREE.MeshStandardMaterial({
    color: 0x393c42,
    roughness: 0.45,
    metalness: 0.22,
  });
  materials.push(fanMat);
  fanBlades.add(new THREE.Mesh(hubGeo, fanMat));

  for (let i = 0; i < 7; i++) {
    const angle = (i / 7) * Math.PI * 2;
    const pivot = new THREE.Group();
    pivot.rotation.y = angle;
    const blade = new THREE.Mesh(bladeGeo, fanMat);
    blade.position.x = r * 0.46;
    blade.rotation.x = 0.36;
    pivot.add(blade);
    fanBlades.add(pivot);
  }
  group.add(fanBlades);

  // 6. Top radial louver grille rings
  const ringRadii = [0.42, 0.58, 0.74];
  const grilleMat = new THREE.MeshStandardMaterial({
    color: 0xd9d6cf,
    roughness: 0.42,
    metalness: 0.08,
  });
  materials.push(grilleMat);
  for (const frac of ringRadii) {
    const louverGeo = new THREE.TorusGeometry(r * frac, 0.0032, 8, 36);
    louverGeo.rotateX(Math.PI / 2);
    geometries.push(louverGeo);
    const louver = new THREE.Mesh(louverGeo, grilleMat);
    louver.position.y = h - 0.004;
    group.add(louver);
  }

  // Radial struts
  const strutGeo = new THREE.BoxGeometry(r * 0.56, 0.004, 0.0045);
  geometries.push(strutGeo);
  for (let i = 0; i < 6; i++) {
    const strut = new THREE.Mesh(strutGeo, grilleMat);
    strut.position.y = h - 0.004;
    strut.rotation.y = (i / 6) * Math.PI * 2;
    strut.position.x = Math.cos(strut.rotation.y) * r * 0.55;
    strut.position.z = -Math.sin(strut.rotation.y) * r * 0.55;
    group.add(strut);
  }

  // 7. Top Central OLED / Touch Display Puck & Emissive Air Quality LED Ring
  const centerDiscGeo = new THREE.CylinderGeometry(r * 0.32, r * 0.32, 0.01, 32);
  geometries.push(centerDiscGeo);
  const centerDisplayMat = new THREE.MeshStandardMaterial({
    color: 0x16181c,
    emissive: 0x22c55e,
    emissiveIntensity: 0.2,
    roughness: 0.2,
    metalness: 0.25,
  });
  materials.push(centerDisplayMat);
  const centerDisc = new THREE.Mesh(centerDiscGeo, centerDisplayMat);
  centerDisc.position.y = h - 0.002;
  group.add(centerDisc);

  const ledRingGeo = new THREE.TorusGeometry(r * 0.25, 0.0048, 12, 40);
  ledRingGeo.rotateX(Math.PI / 2);
  geometries.push(ledRingGeo);
  const ledRingMat = new THREE.MeshStandardMaterial({
    color: 0x22c55e,
    emissive: 0x22c55e,
    emissiveIntensity: 2.2,
    roughness: 0.25,
    metalness: 0.0,
  });
  materials.push(ledRingMat);
  const ledRingMesh = new THREE.Mesh(ledRingGeo, ledRingMat);
  ledRingMesh.position.y = h + 0.0035;
  group.add(ledRingMesh);

  // Outer subtle rim ring at top edge
  const rimRingGeo = new THREE.TorusGeometry(r * 0.87, 0.005, 10, 44);
  rimRingGeo.rotateX(Math.PI / 2);
  geometries.push(rimRingGeo);
  const rimRing = new THREE.Mesh(rimRingGeo, bodyMat);
  rimRing.position.y = h - 0.001;
  group.add(rimRing);

  // 8. 20 cm Clearance Helper Ring on Floor (radius = physical radius + 0.20m)
  const clearanceOuterR = PURIFIER_SPECS.radiusM + PURIFIER_SPECS.minClearanceM; // 0.31m
  const clearanceInnerR = clearanceOuterR - 0.025;
  const clearanceGeo = new THREE.RingGeometry(clearanceInnerR, clearanceOuterR, 48);
  clearanceGeo.rotateX(-Math.PI / 2);
  geometries.push(clearanceGeo);

  const clearanceRingMat = new THREE.MeshBasicMaterial({
    color: 0x2f7d5b,
    transparent: true,
    opacity: 0.28,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  materials.push(clearanceRingMat);
  const clearanceRingMesh = new THREE.Mesh(clearanceGeo, clearanceRingMat);
  clearanceRingMesh.position.y = 0.018;
  group.add(clearanceRingMesh);

  // Soft filled floor disc inside clearance zone
  const discPts: THREE.Vector3[] = [];
  for (let i = 0; i <= 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    discPts.push(new THREE.Vector3(Math.cos(a) * clearanceOuterR, 0.019, Math.sin(a) * clearanceOuterR));
  }
  const borderGeo = new THREE.BufferGeometry().setFromPoints(discPts);
  geometries.push(borderGeo);
  const clearanceBorderMat = new THREE.LineBasicMaterial({
    color: 0x2f7d5b,
    transparent: true,
    opacity: 0.7,
  });
  materials.push(clearanceBorderMat);
  const borderLine = new THREE.LineLoop(borderGeo, clearanceBorderMat);
  clearanceRingMesh.add(borderLine);

  // 9. Invisible raycast hit proxy for effortless drag-and-drop
  const proxyGeo = new THREE.CylinderGeometry(r * 1.45, r * 1.45, h * 1.15, 16);
  geometries.push(proxyGeo);
  const proxyMat = new THREE.MeshBasicMaterial({ visible: false });
  materials.push(proxyMat);
  const hitProxy = new THREE.Mesh(proxyGeo, proxyMat);
  hitProxy.position.y = (h * 1.15) / 2;
  hitProxy.layers.set(1);
  hitProxy.userData.isPurifierHandle = true;
  group.add(hitProxy);

  return {
    group,
    fanBlades,
    ledRingMat,
    centerDisplayMat,
    clearanceRingMesh,
    clearanceRingMat,
    clearanceBorderMat,
    hitProxy,
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
    },
  };
}
