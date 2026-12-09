import * as THREE from 'three';
import { PURIFIER_SPECS, ROOM_DIMENSIONS } from '../simulation/roomLayout';

// Pre-allocated scratch math helpers (zero per-frame GC)
const _dummyPos = new THREE.Vector3();
const _dummyTan = new THREE.Vector3();
const _dummyQuat = new THREE.Quaternion();
const _dummyScale = new THREE.Vector3();
const _dummyMat = new THREE.Matrix4();
const _upVec = new THREE.Vector3(0, 1, 0);

interface PollutantParticle {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  phase: number;
  size: number;
}

interface FlowRider {
  curveIndex: number;
  t: number; // 0..1 along CatmullRomCurve3
  speedMul: number;
}

export interface AirParticleSystem {
  group: THREE.Group;
  update: (params: {
    dt: number;
    elapsed: number;
    pm25: number;
    fanRpmRatio: number;
    power: boolean;
    windowOpen: boolean;
    showAirflowGuide: boolean;
    isClearanceViolated: boolean;
    purifierX: number;
    purifierZ: number;
  }) => void;
  dispose: () => void;
}

const MAX_POLLUTANTS = 300;
const INTAKE_BRANCHES = 8;
const EXHAUST_BRANCHES = 6;
const INTAKE_ARROW_COUNT = 40;
const INTAKE_STREAK_COUNT = 64;
const EXHAUST_ARROW_COUNT = 48;
const EXHAUST_STREAK_COUNT = 96;

export function buildAirParticleSystem(): AirParticleSystem {
  const group = new THREE.Group();
  group.name = 'AirCirculationParticles';

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  // ---------------------------------------------------------------------------
  // 1. Floating PM2.5 Pollutant Motes (Room Volume)
  // ---------------------------------------------------------------------------
  const dustGeo = new THREE.SphereGeometry(0.015, 6, 6);
  geometries.push(dustGeo);
  const dustMat = new THREE.MeshStandardMaterial({
    color: 0xc2935b,
    emissive: 0x7c5832,
    emissiveIntensity: 0.35,
    roughness: 0.8,
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
  });
  materials.push(dustMat);
  const dustMesh = new THREE.InstancedMesh(dustGeo, dustMat, MAX_POLLUTANTS);
  dustMesh.frustumCulled = false;
  group.add(dustMesh);

  const pollutants: PollutantParticle[] = [];
  for (let i = 0; i < MAX_POLLUTANTS; i++) {
    pollutants.push({
      x: (Math.random() - 0.5) * (ROOM_DIMENSIONS.widthX - 0.3),
      y: 0.15 + Math.random() * 2.15,
      z: (Math.random() - 0.5) * (ROOM_DIMENSIONS.depthZ - 0.3),
      vx: (Math.random() - 0.5) * 0.08,
      vy: (Math.random() - 0.5) * 0.05,
      vz: (Math.random() - 0.5) * 0.08,
      phase: Math.random() * Math.PI * 2,
      size: 0.65 + Math.random() * 0.75,
    });
  }

  // ---------------------------------------------------------------------------
  // 2. Local Purifier Circulation Anchor Group (Moves smoothly with purifierPos)
  // ---------------------------------------------------------------------------
  const flowAnchor = new THREE.Group();
  group.add(flowAnchor);

  const purifierH = PURIFIER_SPECS.heightM * PURIFIER_SPECS.visualScale; // ~0.408m
  const purifierR = PURIFIER_SPECS.radiusM * PURIFIER_SPECS.visualScale; // ~0.1265m

  // Build 8 radial 360° Intake Curves (Warm Amber — Dirty/Room Air drawn INTO lower grille)
  const intakeCurves: THREE.CatmullRomCurve3[] = [];
  const intakeGuideMat = new THREE.MeshBasicMaterial({
    color: 0xd97706,
    transparent: true,
    opacity: 0.24,
    depthWrite: false,
  });
  materials.push(intakeGuideMat);

  for (let i = 0; i < INTAKE_BRANCHES; i++) {
    const baseAngle = (i / INTAKE_BRANCHES) * Math.PI * 2;
    const midAngle = baseAngle + 0.16;
    const endAngle = baseAngle + 0.26;
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(Math.cos(baseAngle) * 0.84, 0.32, Math.sin(baseAngle) * 0.84),
      new THREE.Vector3(Math.cos(midAngle) * 0.48, 0.16, Math.sin(midAngle) * 0.48),
      new THREE.Vector3(
        Math.cos(endAngle) * (purifierR + 0.012),
        0.105,
        Math.sin(endAngle) * (purifierR + 0.012),
      ),
    ]);
    intakeCurves.push(curve);

    const tubeGeo = new THREE.TubeGeometry(curve, 24, 0.0055, 6, false);
    geometries.push(tubeGeo);
    const tubeMesh = new THREE.Mesh(tubeGeo, intakeGuideMat);
    flowAnchor.add(tubeMesh);
  }

  // Build 6 Upward Clean Air Exhaust + Ceiling Convection Curves (Crisp Sky-Cyan — Purified Air)
  const exhaustCurves: THREE.CatmullRomCurve3[] = [];
  const exhaustGuideMat = new THREE.MeshBasicMaterial({
    color: 0x0284c7,
    transparent: true,
    opacity: 0.26,
    depthWrite: false,
  });
  materials.push(exhaustGuideMat);

  for (let i = 0; i < EXHAUST_BRANCHES; i++) {
    const angle = (i / EXHAUST_BRANCHES) * Math.PI * 2 + 0.25;
    const swirl = angle + 0.28;
    const rOut = 1.05;
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(Math.cos(angle) * 0.04, purifierH + 0.015, Math.sin(angle) * 0.04),
      new THREE.Vector3(Math.cos(angle) * 0.09, purifierH + 0.58, Math.sin(angle) * 0.09),
      new THREE.Vector3(Math.cos(swirl) * 0.34, 1.62, Math.sin(swirl) * 0.34),
      new THREE.Vector3(Math.cos(swirl) * 0.78, 2.08, Math.sin(swirl) * 0.78),
      new THREE.Vector3(Math.cos(swirl) * rOut, 1.72, Math.sin(swirl) * rOut),
      new THREE.Vector3(Math.cos(swirl) * (rOut + 0.14), 1.12, Math.sin(swirl) * (rOut + 0.14)),
    ]);
    exhaustCurves.push(curve);

    const tubeGeo = new THREE.TubeGeometry(curve, 36, 0.0065, 6, false);
    geometries.push(tubeGeo);
    const tubeMesh = new THREE.Mesh(tubeGeo, exhaustGuideMat);
    flowAnchor.add(tubeMesh);
  }

  // ---------------------------------------------------------------------------
  // 3. Instanced Directional Arrowheads (Cones) & Flow Streaks (Capsules)
  // ---------------------------------------------------------------------------
  const coneGeo = new THREE.ConeGeometry(0.022, 0.058, 8);
  geometries.push(coneGeo);
  const streakGeo = new THREE.CapsuleGeometry(0.0075, 0.052, 4, 6);
  geometries.push(streakGeo);

  const intakeArrowMat = new THREE.MeshBasicMaterial({
    color: 0xea580c,
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
  });
  const intakeStreakMat = new THREE.MeshBasicMaterial({
    color: 0xf59e0b,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
  });
  const exhaustArrowMat = new THREE.MeshBasicMaterial({
    color: 0x0284c7,
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
  });
  const exhaustStreakMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
  });
  materials.push(intakeArrowMat, intakeStreakMat, exhaustArrowMat, exhaustStreakMat);

  const intakeArrowMesh = new THREE.InstancedMesh(coneGeo, intakeArrowMat, INTAKE_ARROW_COUNT);
  const intakeStreakMesh = new THREE.InstancedMesh(streakGeo, intakeStreakMat, INTAKE_STREAK_COUNT);
  const exhaustArrowMesh = new THREE.InstancedMesh(coneGeo, exhaustArrowMat, EXHAUST_ARROW_COUNT);
  const exhaustStreakMesh = new THREE.InstancedMesh(streakGeo, exhaustStreakMat, EXHAUST_STREAK_COUNT);

  intakeArrowMesh.frustumCulled = false;
  intakeStreakMesh.frustumCulled = false;
  exhaustArrowMesh.frustumCulled = false;
  exhaustStreakMesh.frustumCulled = false;
  flowAnchor.add(intakeArrowMesh, intakeStreakMesh, exhaustArrowMesh, exhaustStreakMesh);

  const createRiders = (count: number, branches: number): FlowRider[] => {
    const arr: FlowRider[] = [];
    for (let i = 0; i < count; i++) {
      arr.push({
        curveIndex: i % branches,
        t: (Math.floor(i / branches) / Math.ceil(count / branches)) % 1,
        speedMul: 0.92 + ((i * 17) % 10) * 0.016,
      });
    }
    return arr;
  };

  const intakeArrows = createRiders(INTAKE_ARROW_COUNT, INTAKE_BRANCHES);
  const intakeStreaks = createRiders(INTAKE_STREAK_COUNT, INTAKE_BRANCHES);
  const exhaustArrows = createRiders(EXHAUST_ARROW_COUNT, EXHAUST_BRANCHES);
  const exhaustStreaks = createRiders(EXHAUST_STREAK_COUNT, EXHAUST_BRANCHES);

  // ---------------------------------------------------------------------------
  // 4. Animated Suction & Exhaust Jet Halo Rings at the Purifier Grilles
  // ---------------------------------------------------------------------------
  const suctionRingGeo = new THREE.TorusGeometry(purifierR * 1.15, 0.0055, 8, 40);
  suctionRingGeo.rotateX(Math.PI / 2);
  geometries.push(suctionRingGeo);
  const suctionRingMat = new THREE.MeshBasicMaterial({
    color: 0xea580c,
    transparent: true,
    opacity: 0.45,
    depthWrite: false,
  });
  materials.push(suctionRingMat);
  const suctionRing = new THREE.Mesh(suctionRingGeo, suctionRingMat);
  suctionRing.position.y = 0.11;
  flowAnchor.add(suctionRing);

  const exhaustRings: { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; phaseOffset: number }[] = [];
  const exhaustRingGeo = new THREE.TorusGeometry(purifierR * 0.72, 0.0055, 8, 36);
  exhaustRingGeo.rotateX(Math.PI / 2);
  geometries.push(exhaustRingGeo);
  for (let i = 0; i < 2; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: 0x0ea5e9,
      transparent: true,
      opacity: 0.5,
      depthWrite: false,
    });
    materials.push(mat);
    const mesh = new THREE.Mesh(exhaustRingGeo, mat);
    mesh.position.y = purifierH + 0.05;
    flowAnchor.add(mesh);
    exhaustRings.push({ mesh, mat, phaseOffset: i * 0.5 });
  }

  function stepRiders(
    riders: FlowRider[],
    curves: THREE.CatmullRomCurve3[],
    instMesh: THREE.InstancedMesh,
    speedDelta: number,
    baseScale: number,
  ) {
    for (let i = 0; i < riders.length; i++) {
      const r = riders[i];
      r.t += speedDelta * r.speedMul;
      if (r.t >= 1) r.t -= 1;

      const curve = curves[r.curveIndex];
      curve.getPointAt(r.t, _dummyPos);
      curve.getTangentAt(r.t, _dummyTan).normalize();
      _dummyQuat.setFromUnitVectors(_upVec, _dummyTan);

      const envelope = Math.sin(r.t * Math.PI);
      const s = baseScale * (0.35 + 0.85 * envelope);
      _dummyScale.set(s, s, s);
      _dummyMat.compose(_dummyPos, _dummyQuat, _dummyScale);
      instMesh.setMatrixAt(i, _dummyMat);
    }
    instMesh.instanceMatrix.needsUpdate = true;
  }

  return {
    group,
    update: ({
      dt,
      elapsed,
      pm25,
      fanRpmRatio,
      power,
      windowOpen,
      showAirflowGuide,
      isClearanceViolated,
      purifierX,
      purifierZ,
    }) => {
      // Move local airflow anchor to match purifier world position
      flowAnchor.position.set(purifierX, 0, purifierZ);

      // 1. Update Pollutant Motes
      const activeRatio = Math.min(1, Math.max(0.04, (pm25 - 4) / 180));
      const activeCount = Math.round(activeRatio * MAX_POLLUTANTS);

      if (pm25 <= 35) {
        dustMat.color.setHex(0xb8b2a6);
        dustMat.emissive.setHex(0x6b655c);
        dustMat.opacity = 0.42;
      } else if (pm25 <= 75) {
        dustMat.color.setHex(0xd4a448);
        dustMat.emissive.setHex(0x8c6419);
        dustMat.opacity = 0.62;
      } else if (pm25 <= 150) {
        dustMat.color.setHex(0xe07834);
        dustMat.emissive.setHex(0x9a4412);
        dustMat.opacity = 0.76;
      } else {
        dustMat.color.setHex(0xd94343);
        dustMat.emissive.setHex(0x8a1c1c);
        dustMat.opacity = 0.86;
      }

      const suctionStrength = power ? 0.14 + fanRpmRatio * 0.45 : 0;
      const breezeX = windowOpen ? 0.24 : 0;

      for (let i = 0; i < MAX_POLLUTANTS; i++) {
        const p = pollutants[i];
        if (i >= activeCount) {
          _dummyScale.set(0, 0, 0);
          _dummyMat.compose(_dummyPos.set(0, -10, 0), _dummyQuat.identity(), _dummyScale);
          dustMesh.setMatrixAt(i, _dummyMat);
          continue;
        }

        const dx = purifierX - p.x;
        const dz = purifierZ - p.z;
        const dist = Math.hypot(dx, dz);
        let pullX = 0;
        let pullZ = 0;
        if (power && dist < 1.45 && dist > 0.08 && p.y < 0.95) {
          const factor = (1 - dist / 1.45) * suctionStrength;
          pullX = (dx / dist) * factor;
          pullZ = (dz / dist) * factor;
        }

        p.x += (p.vx + breezeX + pullX + Math.sin(elapsed * 0.7 + p.phase) * 0.04) * dt;
        p.y += (p.vy + Math.cos(elapsed * 0.9 + p.phase) * 0.03) * dt;
        p.z += (p.vz + pullZ + Math.cos(elapsed * 0.6 + p.phase) * 0.04) * dt;

        if (
          (power && dist < purifierR + 0.04 && p.y < purifierH * 0.6) ||
          p.x > ROOM_DIMENSIONS.halfX - 0.12 ||
          p.x < -ROOM_DIMENSIONS.halfX + 0.12 ||
          p.z > ROOM_DIMENSIONS.halfZ - 0.12 ||
          p.z < -ROOM_DIMENSIONS.halfZ + 0.12 ||
          p.y < 0.08 ||
          p.y > 2.45
        ) {
          if (windowOpen && Math.random() < 0.45) {
            p.x = -ROOM_DIMENSIONS.halfX + 0.16;
            p.y = 1.05 + Math.random() * 0.95;
            p.z = -0.3 + Math.random() * 1.05;
          } else {
            p.x = (Math.random() - 0.5) * (ROOM_DIMENSIONS.widthX - 0.35);
            p.y = 0.25 + Math.random() * 2.0;
            p.z = (Math.random() - 0.5) * (ROOM_DIMENSIONS.depthZ - 0.35);
          }
        }

        const pulse = p.size * (0.85 + 0.2 * Math.sin(elapsed * 2.1 + p.phase));
        _dummyPos.set(p.x, p.y, p.z);
        _dummyScale.set(pulse, pulse, pulse);
        _dummyMat.compose(_dummyPos, _dummyQuat.identity(), _dummyScale);
        dustMesh.setMatrixAt(i, _dummyMat);
      }
      dustMesh.instanceMatrix.needsUpdate = true;

      // 2. Update 360° Intake & Upward Clean Exhaust Circulation Visuals
      const showFlow = power && fanRpmRatio > 0.01 && showAirflowGuide;
      flowAnchor.visible = showFlow;
      if (!showFlow) return;

      const intakeFactor = isClearanceViolated ? 0.65 : 1.0;
      const speedIntake = (0.35 + fanRpmRatio * 0.95) * intakeFactor * dt;
      const speedExhaust = (0.24 + fanRpmRatio * 0.72) * dt;

      intakeGuideMat.opacity = (0.14 + fanRpmRatio * 0.18) * intakeFactor;
      exhaustGuideMat.opacity = 0.16 + fanRpmRatio * 0.22;
      intakeArrowMat.opacity = (0.55 + fanRpmRatio * 0.4) * intakeFactor;
      exhaustArrowMat.opacity = 0.62 + fanRpmRatio * 0.35;
      intakeStreakMat.opacity = (0.45 + fanRpmRatio * 0.4) * intakeFactor;
      exhaustStreakMat.opacity = 0.52 + fanRpmRatio * 0.4;

      const arrowScale = 0.8 + fanRpmRatio * 0.35;
      const streakScale = 0.85 + fanRpmRatio * 0.4;

      stepRiders(intakeArrows, intakeCurves, intakeArrowMesh, speedIntake, arrowScale);
      stepRiders(intakeStreaks, intakeCurves, intakeStreakMesh, speedIntake * 1.15, streakScale);
      stepRiders(exhaustArrows, exhaustCurves, exhaustArrowMesh, speedExhaust, arrowScale);
      stepRiders(exhaustStreaks, exhaustCurves, exhaustStreakMesh, speedExhaust * 1.18, streakScale);

      // Contracting 360° suction pulse ring at lower grille
      const suctionPhase = (elapsed * (0.65 + fanRpmRatio * 1.1)) % 1;
      const suctionScale = THREE.MathUtils.lerp(2.7, 1.0, suctionPhase);
      suctionRing.scale.set(suctionScale, 1, suctionScale);
      suctionRing.position.y = THREE.MathUtils.lerp(0.22, 0.10, suctionPhase);
      suctionRingMat.opacity = Math.sin(suctionPhase * Math.PI) * (0.35 + fanRpmRatio * 0.35) * intakeFactor;

      // Rising clean air exhaust halo rings above top fan grille
      for (const ring of exhaustRings) {
        const p = (elapsed * (0.65 + fanRpmRatio * 1.15) + ring.phaseOffset) % 1;
        const sc = THREE.MathUtils.lerp(0.85, 2.35, p);
        ring.mesh.scale.set(sc, 1, sc);
        ring.mesh.position.y = purifierH + 0.03 + p * (0.62 + fanRpmRatio * 0.35);
        ring.mat.opacity = Math.sin(p * Math.PI) * (0.38 + fanRpmRatio * 0.38);
      }
    },
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}
