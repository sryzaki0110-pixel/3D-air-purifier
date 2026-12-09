import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { computePurifierTelemetry, getAirQualityStatus } from '../simulation/airPhysics';
import { CameraPreset, useDigitalTwinStore } from '../store/useDigitalTwinStore';
import { buildAirParticleSystem } from './airParticles';
import { buildBedroomEnvironment } from './bedroomAssets';
import { buildPurifierModel } from './purifierModel';

const _rayPoint = new THREE.Vector3();
const _floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const _targetColor = new THREE.Color();

interface PresetTransform {
  position: THREE.Vector3;
  target: THREE.Vector3;
  zoom: number;
}

function getCameraPresetTransform(
  preset: CameraPreset,
  purifierPos: { x: number; z: number },
): PresetTransform {
  switch (preset) {
    case 'purifier':
      return {
        position: new THREE.Vector3(purifierPos.x + 3.6, 2.8, purifierPos.z + 3.6),
        target: new THREE.Vector3(purifierPos.x, 0.28, purifierPos.z),
        zoom: 1.95,
      };
    case 'top':
      return {
        position: new THREE.Vector3(0.4, 9.5, 0.4),
        target: new THREE.Vector3(0, 0, 0),
        zoom: 1.05,
      };
    case 'window':
      return {
        position: new THREE.Vector3(5.6, 3.9, 5.2),
        target: new THREE.Vector3(-0.7, 1.15, 0.15),
        zoom: 1.35,
      };
    case 'isometric':
    default:
      return {
        position: new THREE.Vector3(7.4, 5.9, 7.4),
        target: new THREE.Vector3(-0.05, 0.72, -0.05),
        zoom: 1.0,
      };
  }
}

export function BedroomCanvas() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [contextLost, setContextLost] = useState(false);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    // Software WebGL probe (used strictly for rendering cost, never scene content)
    const isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    const aspect = width / height;
    const frustumSize = 5.4;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xf3efea);
    scene.fog = new THREE.FogExp2(0xf3efea, 0.018);

    const camera = new THREE.OrthographicCamera(
      (-frustumSize * aspect) / 2,
      (frustumSize * aspect) / 2,
      frustumSize / 2,
      -frustumSize / 2,
      0.1,
      60,
    );
    const initialPreset = getCameraPresetTransform('isometric', useDigitalTwinStore.getState().purifierPos);
    camera.position.copy(initialPreset.position);
    camera.zoom = initialPreset.zoom;
    camera.updateProjectionMatrix();

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    // Studio environment reflection map
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTexture = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTexture;
    pmremGenerator.dispose();

    // Lighting Rig: Warm window sunlight key + soft overhead fill + hemisphere bounce
    const hemiLight = new THREE.HemisphereLight(0xfffaf2, 0xcabaa8, 0.85);
    scene.add(hemiLight);

    const sunKeyLight = new THREE.DirectionalLight(0xfff2dc, 1.85);
    sunKeyLight.position.set(-5.2, 5.8, 1.8);
    sunKeyLight.target.position.set(0.2, 0.4, -0.2);
    scene.add(sunKeyLight.target);
    sunKeyLight.castShadow = !isSoftwareGl;
    sunKeyLight.shadow.mapSize.set(2048, 2048);
    sunKeyLight.shadow.camera.near = 0.5;
    sunKeyLight.shadow.camera.far = 18;
    sunKeyLight.shadow.camera.left = -3.4;
    sunKeyLight.shadow.camera.right = 3.4;
    sunKeyLight.shadow.camera.top = 3.4;
    sunKeyLight.shadow.camera.bottom = -3.4;
    sunKeyLight.shadow.bias = -0.0005;
    sunKeyLight.shadow.normalBias = 0.02;
    scene.add(sunKeyLight);

    const fillLight = new THREE.DirectionalLight(0xeef5ff, 0.58);
    fillLight.position.set(5.5, 6.5, 5.5);
    scene.add(fillLight);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();

    // Build Bedroom, Purifier, and Particle Systems
    const bedroom = buildBedroomEnvironment(maxAniso, isSoftwareGl);
    scene.add(bedroom.group);

    const purifier = buildPurifierModel(maxAniso);
    const startPos = useDigitalTwinStore.getState().purifierPos;
    purifier.group.position.set(startPos.x, 0, startPos.z);
    scene.add(purifier.group);

    const particles = buildAirParticleSystem();
    scene.add(particles.group);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // OrbitControls constrained to keep cutaway room interior facing viewer
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.copy(initialPreset.target);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.enablePan = true;
    controls.screenSpacePanning = true;
    controls.minZoom = 0.72;
    controls.maxZoom = 2.6;
    controls.minPolarAngle = 0.18;
    controls.maxPolarAngle = Math.PI * 0.44;
    controls.minAzimuthAngle = 0.06;
    controls.maxAzimuthAngle = Math.PI * 0.46;
    controls.update();

    // Camera transition state
    let transitionActive = false;
    let lastNonce = useDigitalTwinStore.getState().cameraRequestNonce;
    let targetPresetPos = initialPreset.position.clone();
    let targetPresetLook = initialPreset.target.clone();
    let targetPresetZoom = initialPreset.zoom;

    const onControlStart = () => {
      transitionActive = false;
    };
    controls.addEventListener('start', onControlStart);

    // Raycasting for Purifier Drag-and-Drop on Floor
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    let dragging = false;
    let hovered = false;
    let lastHoverCheck = 0;

    const updateNdc = (clientX: number, clientY: number) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    };

    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 0) return;
      updateNdc(e.clientX, e.clientY);
      raycaster.layers.set(1);
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObject(purifier.hitProxy, false);
      if (hits.length > 0) {
        dragging = true;
        controls.enabled = false;
        useDigitalTwinStore.getState().setDraggingPurifier(true);
        renderer.domElement.style.cursor = 'grabbing';
        renderer.domElement.setPointerCapture(e.pointerId);
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (dragging) {
        updateNdc(e.clientX, e.clientY);
        raycaster.setFromCamera(pointerNdc, camera);
        if (raycaster.ray.intersectPlane(_floorPlane, _rayPoint)) {
          useDigitalTwinStore.getState().setPurifierPosition(_rayPoint.x, _rayPoint.z);
        }
        return;
      }

      const now = performance.now();
      if (now - lastHoverCheck < 50) return;
      lastHoverCheck = now;

      updateNdc(e.clientX, e.clientY);
      raycaster.layers.set(1);
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObject(purifier.hitProxy, false);
      const nextHovered = hits.length > 0;
      if (nextHovered !== hovered) {
        hovered = nextHovered;
        renderer.domElement.style.cursor = hovered ? 'grab' : 'default';
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      if (!dragging) return;
      dragging = false;
      controls.enabled = true;
      useDigitalTwinStore.getState().setDraggingPurifier(false);
      renderer.domElement.style.cursor = hovered ? 'grab' : 'default';
      if (renderer.domElement.hasPointerCapture(e.pointerId)) {
        renderer.domElement.releasePointerCapture(e.pointerId);
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('pointercancel', onPointerUp);

    // WebGL Context Lost / Restored
    const onContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onContextRestored = () => {
      setContextLost(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    // Resize Observer
    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (w <= 0 || h <= 0) return;
      const asp = w / h;
      camera.left = (-frustumSize * asp) / 2;
      camera.right = (frustumSize * asp) / 2;
      camera.top = frustumSize / 2;
      camera.bottom = -frustumSize / 2;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    };
    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(container);

    // Animation & Simulation Loop
    let frameId = 0;
    let disposed = false;
    let lastTime = performance.now();
    let elapsed = 0;
    let windowOpenAnim = 0;
    let lampIntensityAnim = 1.35;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const status = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
        if (status === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function tick() {
      if (disposed) return;
      const now = performance.now();
      const rawDt = Math.min(0.1, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      elapsed += rawDt;

      const store = useDigitalTwinStore.getState();

      // Advance air quality physics simulation
      store.stepSimulation(rawDt);
      const state = useDigitalTwinStore.getState();

      // Detect camera preset button click
      if (state.cameraRequestNonce !== lastNonce) {
        lastNonce = state.cameraRequestNonce;
        const target = getCameraPresetTransform(state.cameraPreset, state.purifierPos);
        targetPresetPos.copy(target.position);
        targetPresetLook.copy(target.target);
        targetPresetZoom = target.zoom;
        transitionActive = true;
      }

      if (transitionActive) {
        camera.position.x = THREE.MathUtils.damp(camera.position.x, targetPresetPos.x, 7, rawDt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, targetPresetPos.y, 7, rawDt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, targetPresetPos.z, 7, rawDt);
        controls.target.x = THREE.MathUtils.damp(controls.target.x, targetPresetLook.x, 7, rawDt);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, targetPresetLook.y, 7, rawDt);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, targetPresetLook.z, 7, rawDt);
        camera.zoom = THREE.MathUtils.damp(camera.zoom, targetPresetZoom, 7, rawDt);
        camera.updateProjectionMatrix();

        if (
          camera.position.distanceToSquared(targetPresetPos) < 0.0005 &&
          Math.abs(camera.zoom - targetPresetZoom) < 0.005
        ) {
          transitionActive = false;
        }
      }

      controls.update();

      // Sync Purifier Position smoothly
      purifier.group.position.x = THREE.MathUtils.damp(
        purifier.group.position.x,
        state.purifierPos.x,
        24,
        rawDt,
      );
      purifier.group.position.z = THREE.MathUtils.damp(
        purifier.group.position.z,
        state.purifierPos.z,
        24,
        rawDt,
      );

      // Compute active fan telemetry
      const telemetry = computePurifierTelemetry({
        power: state.power,
        mode: state.mode,
        manualLevel: state.manualLevel,
        pm25: state.pm25,
        isClearanceViolated: state.clearance.isViolated,
      });

      // Spin internal axial fan
      if (state.power && telemetry.effectiveFanRpmRatio > 0) {
        purifier.fanBlades.rotation.y += rawDt * (5.5 + telemetry.effectiveFanRpmRatio * 22);
      }

      // Sync Emissive Top LED Quality Ring (PM2.5 threshold + Power + Brightness)
      const aq = getAirQualityStatus(state.pm25);
      _targetColor.setHex(aq.ringHex);
      purifier.ledRingMat.color.lerp(_targetColor, 0.2);
      purifier.ledRingMat.emissive.lerp(_targetColor, 0.2);
      purifier.centerDisplayMat.emissive.lerp(_targetColor, 0.2);

      let targetLedEmissive = 0;
      let targetCenterEmissive = 0;
      if (state.power) {
        if (state.brightness === 'bright') {
          targetLedEmissive = 2.4;
          targetCenterEmissive = 0.22;
        } else if (state.brightness === 'dim') {
          targetLedEmissive = 0.65;
          targetCenterEmissive = 0.07;
        }
      }
      purifier.ledRingMat.emissiveIntensity = THREE.MathUtils.damp(
        purifier.ledRingMat.emissiveIntensity,
        targetLedEmissive,
        10,
        rawDt,
      );
      purifier.centerDisplayMat.emissiveIntensity = THREE.MathUtils.damp(
        purifier.centerDisplayMat.emissiveIntensity,
        targetCenterEmissive,
        10,
        rawDt,
      );

      // Sync 20 cm Clearance Helper Ring
      const showRing = state.showClearanceRing || state.isDraggingPurifier || state.clearance.isViolated;
      purifier.clearanceRingMesh.visible = showRing;
      if (showRing) {
        if (state.clearance.isViolated) {
          purifier.clearanceRingMat.color.setHex(0xef4444);
          purifier.clearanceBorderMat.color.setHex(0xdc2626);
          purifier.clearanceRingMat.opacity = 0.42 + Math.sin(elapsed * 5.0) * 0.12;
        } else {
          purifier.clearanceRingMat.color.setHex(0x2f7d5b);
          purifier.clearanceBorderMat.color.setHex(0x2f7d5b);
          purifier.clearanceRingMat.opacity = state.isDraggingPurifier ? 0.34 : 0.18;
        }
      }

      // Sync Window Opening & Curtain Breeze
      windowOpenAnim = THREE.MathUtils.damp(windowOpenAnim, state.windowOpen ? 1 : 0, 7, rawDt);
      bedroom.leftWindowSash.rotation.y = windowOpenAnim * 1.05;
      bedroom.rightWindowSash.rotation.y = -windowOpenAnim * 1.05;

      const swayAmp = 0.015 + windowOpenAnim * 0.075;
      const swayFreq = 1.4 + windowOpenAnim * 1.8;
      bedroom.leftCurtain.rotation.z = Math.sin(elapsed * swayFreq) * swayAmp + windowOpenAnim * 0.05;
      bedroom.rightCurtain.rotation.z =
        Math.sin(elapsed * swayFreq + 0.9) * swayAmp + windowOpenAnim * 0.05;

      // Sync Nightstand Lamp
      lampIntensityAnim = THREE.MathUtils.damp(
        lampIntensityAnim,
        state.nightLampOn ? 1.35 : 0.0,
        10,
        rawDt,
      );
      bedroom.nightLampLight.intensity = lampIntensityAnim;
      bedroom.nightLampShadeMat.emissiveIntensity = state.nightLampOn ? 0.85 : 0.0;

      // Update Pollutant & Clean Air Circulation Particles
      particles.update({
        dt: rawDt,
        elapsed,
        pm25: state.pm25,
        fanRpmRatio: telemetry.effectiveFanRpmRatio,
        power: state.power,
        windowOpen: state.windowOpen,
        showAirflowGuide: state.showAirflowGuide,
        isClearanceViolated: state.clearance.isViolated,
        purifierX: purifier.group.position.x,
        purifierZ: purifier.group.position.z,
      });

      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      controls.removeEventListener('start', onControlStart);
      controls.dispose();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointercancel', onPointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);

      bedroom.dispose();
      purifier.dispose();
      particles.dispose();
      envTexture.dispose();
      renderer.dispose();

      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div className="relative w-full h-full">
      <div ref={mountRef} className="w-full h-full" />
      {contextLost && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#F3EFEA]/95 z-30">
          <div className="max-w-sm p-6 bg-white border border-stone-200 rounded-xl text-center">
            <p className="font-display font-semibold text-stone-900">
              3D Viewport Paused
            </p>
            <p className="mt-1.5 text-sm text-stone-600">
              WebGL context was temporarily interrupted. Restoring scene automatically.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
