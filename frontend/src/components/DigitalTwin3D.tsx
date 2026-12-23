import { useEffect, useRef, useState } from 'react';
import { Box, Pause, Play, RotateCcw } from 'lucide-react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { LiveSystemSnapshot } from '../types/api';

interface DigitalTwin3DProps {
  snapshot: LiveSystemSnapshot | null;
  tall?: boolean;
}

export function DigitalTwin3D({ snapshot, tall = false }: DigitalTwin3DProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const snapshotRef = useRef<LiveSystemSnapshot | null>(snapshot);
  const controlsRef = useRef<OrbitControls | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const autoRotateRef = useRef(true);
  const [autoRotate, setAutoRotate] = useState(true);
  const [webglError, setWebglError] = useState<string | null>(null);

  useEffect(() => {
    snapshotRef.current = snapshot;
  }, [snapshot]);

  useEffect(() => {
    autoRotateRef.current = autoRotate;
    if (controlsRef.current) {
      controlsRef.current.autoRotate = autoRotate;
    }
  }, [autoRotate]);

  const handleResetView = () => {
    if (cameraRef.current && controlsRef.current) {
      cameraRef.current.position.set(7.4, 5.4, 8.6);
      controlsRef.current.target.set(0.4, 2.2, 0);
      controlsRef.current.update();
    }
  };

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      setWebglError('WebGL is unavailable in this browser. View the Hardware Circuit Schematic instead.');
      return;
    }

    const width = container.clientWidth || 640;
    const height = container.clientHeight || 420;
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#061020');
    scene.fog = new THREE.Fog('#061020', 16, 32);

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 80);
    camera.position.set(7.4, 5.4, 8.6);
    cameraRef.current = camera;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0.4, 2.2, 0);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.autoRotate = autoRotateRef.current;
    controls.autoRotateSpeed = 0.85;
    controls.minDistance = 4.2;
    controls.maxDistance = 18;
    controls.maxPolarAngle = Math.PI * 0.49;
    controls.update();
    controlsRef.current = controls;

    // Studio Lighting
    const hemi = new THREE.HemisphereLight('#bae6fd', '#0c1e3a', 1.15);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight('#ffffff', 1.65);
    keyLight.position.set(8, 12, 7);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 28;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#22d3ee', 0.9);
    rimLight.position.set(-7, 6, -6);
    scene.add(rimLight);

    // Exhibition Floor & Grid
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(36, 36),
      new THREE.MeshStandardMaterial({ color: '#071326', roughness: 0.88, metalness: 0.12 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    const grid = new THREE.GridHelper(22, 22, '#0891b2', '#132c52');
    grid.position.y = 0.01;
    scene.add(grid);

    // Base concrete plinth
    const baseMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.72, metalness: 0.25 });
    const basePad = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.24, 4.4), baseMat);
    basePad.position.set(0.2, 0.12, 0);
    basePad.receiveShadow = true;
    basePad.castShadow = true;
    scene.add(basePad);

    // Elevated Tank Steel Tower (Right Side)
    const steelMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.4, metalness: 0.75 });
    const towerX = 2.0;
    const platformY = 2.1;
    const legOffsets = [
      [-1.05, -1.05],
      [1.05, -1.05],
      [-1.05, 1.05],
      [1.05, 1.05],
    ];
    for (const [lx, lz] of legOffsets) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.14, platformY - 0.12, 0.14), steelMat);
      leg.position.set(towerX + lx, 0.24 + (platformY - 0.12) / 2, lz);
      leg.castShadow = true;
      scene.add(leg);
    }

    const platform = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.16, 2.6), baseMat);
    platform.position.set(towerX, platformY + 0.08, 0);
    platform.castShadow = true;
    platform.receiveShadow = true;
    scene.add(platform);

    // Translucent Glass Overhead Tank
    const tankRadius = 1.05;
    const tankHeight = 2.85;
    const tankBaseY = platformY + 0.16;

    const tankGlass = new THREE.Mesh(
      new THREE.CylinderGeometry(tankRadius, tankRadius, tankHeight, 40, 1, true),
      new THREE.MeshPhysicalMaterial({
        color: '#e0f2fe',
        transparent: true,
        opacity: 0.22,
        roughness: 0.12,
        metalness: 0.05,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    tankGlass.position.set(towerX, tankBaseY + tankHeight / 2, 0);
    scene.add(tankGlass);

    const capMat = new THREE.MeshStandardMaterial({ color: '#0c1e3a', roughness: 0.35, metalness: 0.65 });
    const tankBottomCap = new THREE.Mesh(new THREE.CylinderGeometry(tankRadius + 0.04, tankRadius + 0.04, 0.1, 40), capMat);
    tankBottomCap.position.set(towerX, tankBaseY + 0.05, 0);
    scene.add(tankBottomCap);

    const tankTopRing = new THREE.Mesh(new THREE.TorusGeometry(tankRadius, 0.05, 16, 48), capMat);
    tankTopRing.rotation.x = Math.PI / 2;
    tankTopRing.position.set(towerX, tankBaseY + tankHeight, 0);
    scene.add(tankTopRing);

    // Animated Translucent Water Volume inside Overhead Tank
    const maxWaterH = tankHeight - 0.18;
    const waterGeo = new THREE.CylinderGeometry(tankRadius - 0.06, tankRadius - 0.06, maxWaterH, 36);
    const waterMat = new THREE.MeshPhysicalMaterial({
      color: '#06b6d4',
      emissive: '#0891b2',
      emissiveIntensity: 0.25,
      transparent: true,
      opacity: 0.78,
      roughness: 0.18,
      metalness: 0.02,
    });
    const waterMesh = new THREE.Mesh(waterGeo, waterMat);
    waterMesh.position.set(towerX, tankBaseY + 0.1 + maxWaterH / 2, 0);
    scene.add(waterMesh);

    // HC-SR04 Ultrasonic Sensor Cap on top of Tank
    const ultrasonicBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.68, 0.24, 0.38),
      new THREE.MeshStandardMaterial({ color: '#0e7490', roughness: 0.35, metalness: 0.5 })
    );
    ultrasonicBox.position.set(towerX, tankBaseY + tankHeight + 0.18, 0);
    scene.add(ultrasonicBox);
    const ultraLed = new THREE.Mesh(
      new THREE.SphereGeometry(0.06, 12, 12),
      new THREE.MeshStandardMaterial({ color: '#22d3ee', emissive: '#22d3ee', emissiveIntensity: 1.5 })
    );
    ultraLed.position.set(towerX + 0.22, tankBaseY + tankHeight + 0.31, 0);
    scene.add(ultraLed);

    // Ground Sump / Supply Reservoir (Left Side)
    const sump = new THREE.Mesh(
      new THREE.BoxGeometry(1.4, 0.9, 1.4),
      new THREE.MeshPhysicalMaterial({ color: '#38bdf8', transparent: true, opacity: 0.35, roughness: 0.2 })
    );
    sump.position.set(-2.9, 0.69, 0);
    scene.add(sump);
    const sumpWater = new THREE.Mesh(
      new THREE.BoxGeometry(1.26, 0.62, 1.26),
      new THREE.MeshStandardMaterial({ color: '#0284c7', emissive: '#0369a1', emissiveIntensity: 0.25 })
    );
    sumpWater.position.set(-2.9, 0.56, 0);
    scene.add(sumpWater);

    // Centrifugal Motor Pump Unit
    const pumpGroup = new THREE.Group();
    pumpGroup.position.set(-1.35, 0.72, 0);
    const pumpBody = new THREE.Mesh(
      new THREE.CylinderGeometry(0.46, 0.46, 0.95, 24),
      new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.35, metalness: 0.75 })
    );
    pumpBody.rotation.z = Math.PI / 2;
    pumpBody.castShadow = true;
    pumpGroup.add(pumpBody);

    const pumpRingMat = new THREE.MeshStandardMaterial({
      color: '#10b981',
      emissive: '#10b981',
      emissiveIntensity: 1.2,
    });
    const pumpRing = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.045, 16, 36), pumpRingMat);
    pumpRing.rotation.y = Math.PI / 2;
    pumpRing.position.x = 0.46;
    pumpGroup.add(pumpRing);

    // Spinning Impeller Blade Wheel
    const impellerGroup = new THREE.Group();
    impellerGroup.position.x = 0.5;
    for (let i = 0; i < 4; i++) {
      const blade = new THREE.Mesh(
        new THREE.BoxGeometry(0.05, 0.7, 0.1),
        new THREE.MeshStandardMaterial({ color: '#22d3ee', metalness: 0.6, roughness: 0.3 })
      );
      blade.rotation.x = (i * Math.PI) / 4;
      impellerGroup.add(blade);
    }
    pumpGroup.add(impellerGroup);
    scene.add(pumpGroup);

    // YF-S201 Flow Sensor Housing (mid-pipe)
    const flowSensor = new THREE.Mesh(
      new THREE.BoxGeometry(0.55, 0.38, 0.38),
      new THREE.MeshStandardMaterial({ color: '#047857', roughness: 0.35, metalness: 0.5 })
    );
    flowSensor.position.set(0.05, 0.72, 0);
    scene.add(flowSensor);

    // Pipe Path (Curve from Sump -> Pump -> Flow Sensor -> Tank Top Inlet)
    const pipeCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-2.3, 0.72, 0),
      new THREE.Vector3(-1.35, 0.72, 0),
      new THREE.Vector3(0.05, 0.72, 0),
      new THREE.Vector3(0.55, 0.72, 0),
      new THREE.Vector3(0.68, 2.7, 0),
      new THREE.Vector3(0.68, tankBaseY + tankHeight - 0.18, 0),
      new THREE.Vector3(towerX - 0.3, tankBaseY + tankHeight - 0.18, 0),
    ]);
    const pipeMesh = new THREE.Mesh(
      new THREE.TubeGeometry(pipeCurve, 64, 0.11, 16, false),
      new THREE.MeshPhysicalMaterial({
        color: '#93c5fd',
        transparent: true,
        opacity: 0.36,
        roughness: 0.18,
        metalness: 0.25,
      })
    );
    scene.add(pipeMesh);

    // Animated Water Flow Droplets Traveling Inside the Pipe
    const droplets: Array<{ mesh: THREE.Mesh; t: number }> = [];
    const dropletGeo = new THREE.SphereGeometry(0.075, 10, 10);
    const dropletMat = new THREE.MeshStandardMaterial({
      color: '#22d3ee',
      emissive: '#06b6d4',
      emissiveIntensity: 1.35,
    });
    for (let i = 0; i < 18; i++) {
      const m = new THREE.Mesh(dropletGeo, dropletMat);
      scene.add(m);
      droplets.push({ mesh: m, t: i / 18 });
    }

    // 3 Real-Life Leakage Sensor Pads & Animated Puddles
    const createLeakPad = (x: number, y: number, z: number) => {
      const pad = new THREE.Mesh(
        new THREE.BoxGeometry(0.42, 0.06, 0.42),
        new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.4, metalness: 0.6 })
      );
      pad.position.set(x, y, z);
      scene.add(pad);

      const ledMat = new THREE.MeshStandardMaterial({
        color: '#10b981',
        emissive: '#10b981',
        emissiveIntensity: 1.4,
      });
      const led = new THREE.Mesh(new THREE.SphereGeometry(0.065, 12, 12), ledMat);
      led.position.set(x, y + 0.09, z);
      scene.add(led);

      const puddleMat = new THREE.MeshStandardMaterial({
        color: '#f43f5e',
        emissive: '#e11d48',
        emissiveIntensity: 0.65,
        transparent: true,
        opacity: 0.0,
      });
      const puddle = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.72, 0.02, 24), puddleMat);
      puddle.position.set(x, y - 0.015, z);
      scene.add(puddle);

      return { ledMat, puddle, puddleMat };
    };

    const zonePipePad = createLeakPad(0.55, 0.27, 0.42);
    const zoneTankPad = createLeakPad(towerX - 0.85, tankBaseY + 0.03, 0.85);
    const zoneFloorPad = createLeakPad(-0.3, 0.27, -1.25);

    // ESP32 Enclosure Box on Tower Frame
    const mcuBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.56, 0.78, 0.2),
      new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.3, metalness: 0.7 })
    );
    mcuBox.position.set(towerX - 1.16, 1.35, 1.05);
    scene.add(mcuBox);
    const mcuLedMat = new THREE.MeshStandardMaterial({
      color: '#22d3ee',
      emissive: '#22d3ee',
      emissiveIntensity: 1.8,
    });
    const mcuLed = new THREE.Mesh(new THREE.SphereGeometry(0.055, 12, 12), mcuLedMat);
    mcuLed.position.set(towerX - 1.16, 1.56, 1.17);
    scene.add(mcuLed);

    // Resize Handling
    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || 640;
      const h = container.clientHeight || 420;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    const ro = new ResizeObserver(handleResize);
    ro.observe(container);

    // Real-Time Animation Loop
    let rafId = 0;
    const clock = new THREE.Clock();
    let displayLevel = snapshotRef.current?.tank.levelPercent ?? 50;

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(clock.getDelta(), 0.05);
      const elapsed = clock.elapsedTime;
      const snap = snapshotRef.current;

      const targetLevel = snap?.tank.levelPercent ?? 50;
      displayLevel += (targetLevel - displayLevel) * Math.min(1, dt * 3.5);
      const frac = Math.max(0.04, Math.min(1, displayLevel / 100));
      waterMesh.scale.y = frac;
      waterMesh.position.y = tankBaseY + 0.1 + (maxWaterH * frac) / 2;

      const tankColor =
        displayLevel <= 15 ? '#ef4444' : displayLevel <= 25 ? '#f59e0b' : displayLevel >= 90 ? '#0ea5e9' : '#06b6d4';
      waterMat.color.set(tankColor);
      waterMat.emissive.set(tankColor);
      waterMesh.position.y += snap?.tank.fillingState === 'FILLING' ? Math.sin(elapsed * 4) * 0.015 : 0;

      const motorOn = snap?.motor.state === 'ON';
      const faultLocked = snap?.motor.faultLocked ?? false;
      const flowRate = snap?.flow.flowRateLpm ?? 0;
      const flowDetected = snap?.flow.flowDetected ?? false;

      const pipeLeak = Boolean(snap?.leakageZones.find((z) => z.zone === 'PIPE' && z.status === 'LEAKAGE_DETECTED'));
      const tankLeak = Boolean(snap?.leakageZones.find((z) => z.zone === 'TANK_AREA' && z.status === 'LEAKAGE_DETECTED'));
      const floorLeak = Boolean(snap?.leakageZones.find((z) => z.zone === 'SURROUNDING' && z.status === 'LEAKAGE_DETECTED'));

      // Motor pump LED ring & spinning impeller
      if (faultLocked) {
        const pulse = 0.6 + Math.abs(Math.sin(elapsed * 7)) * 1.4;
        pumpRingMat.color.set('#f43f5e');
        pumpRingMat.emissive.set('#f43f5e');
        pumpRingMat.emissiveIntensity = pulse;
      } else if (motorOn) {
        pumpRingMat.color.set('#10b981');
        pumpRingMat.emissive.set('#10b981');
        pumpRingMat.emissiveIntensity = 1.4;
        impellerGroup.rotation.x += dt * 11;
      } else {
        pumpRingMat.color.set('#64748b');
        pumpRingMat.emissive.set('#334155');
        pumpRingMat.emissiveIntensity = 0.4;
      }

      // Animated pipe droplets synchronized to real flow rate
      const speed = flowDetected ? Math.max(0.12, flowRate / 28) : 0;
      dropletMat.color.set(pipeLeak || tankLeak ? '#f43f5e' : '#22d3ee');
      dropletMat.emissive.set(pipeLeak || tankLeak ? '#e11d48' : '#06b6d4');
      for (const d of droplets) {
        d.mesh.visible = flowDetected;
        if (flowDetected) {
          d.t = (d.t + dt * speed) % 1;
          d.mesh.position.copy(pipeCurve.getPointAt(d.t));
        }
      }

      // Update 3 leakage sensor pads & animated warning puddles
      const updatePad = (pad: ReturnType<typeof createLeakPad>, leaking: boolean) => {
        if (leaking) {
          pad.ledMat.color.set('#f43f5e');
          pad.ledMat.emissive.set('#f43f5e');
          pad.ledMat.emissiveIntensity = 1.0 + Math.abs(Math.sin(elapsed * 8)) * 1.6;
          pad.puddleMat.opacity = 0.55 + Math.sin(elapsed * 4) * 0.15;
          const s = 0.9 + Math.sin(elapsed * 3) * 0.14;
          pad.puddle.scale.set(s, 1, s);
        } else {
          pad.ledMat.color.set('#10b981');
          pad.ledMat.emissive.set('#10b981');
          pad.ledMat.emissiveIntensity = 1.1;
          pad.puddleMat.opacity = 0;
        }
      };
      updatePad(zonePipePad, pipeLeak);
      updatePad(zoneTankPad, tankLeak);
      updatePad(zoneFloorPad, floorLeak);

      // MCU telemetry heartbeat blink
      mcuLedMat.emissiveIntensity = 0.8 + Math.abs(Math.sin(elapsed * 3)) * 1.6;

      controls.update();
      renderer.render(scene, camera);
    };

    animate();

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      controls.dispose();
      renderer.dispose();
    };
  }, []);

  const heightClass = tall ? 'h-[520px]' : 'h-[430px]';

  return (
    <div className="flex flex-col h-full">
      {/* Header Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-navy-800 bg-navy-950 rounded-t-2xl">
        <div className="flex items-center gap-2 text-white">
          <Box className="w-4 h-4 text-aqua-400" />
          <span className="text-xs font-bold tracking-wide uppercase">
            Real-Life 3D Digital Twin
          </span>
          <span className="hidden sm:inline-block px-2 py-0.5 rounded-full text-[10px] font-semibold bg-aqua-500/15 text-aqua-300 border border-aqua-400/30">
            Drag to Orbit · Scroll to Zoom
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            onClick={() => setAutoRotate((v) => !v)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider bg-navy-900 text-slate-200 hover:text-white border border-navy-700"
          >
            {autoRotate ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
            {autoRotate ? 'Pause Spin' : 'Auto Orbit'}
          </button>
          <button
            onClick={handleResetView}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider bg-navy-900 text-slate-200 hover:text-white border border-navy-700"
          >
            <RotateCcw className="w-3 h-3" />
            Reset View
          </button>
        </div>
      </div>

      {/* 3D Viewport */}
      <div className={`relative w-full ${heightClass} bg-[#061020] rounded-b-2xl overflow-hidden border border-t-0 border-navy-800`}>
        {webglError ? (
          <div className="h-full flex items-center justify-center p-8 text-center text-sm text-slate-300">
            {webglError}
          </div>
        ) : (
          <div ref={containerRef} className="w-full h-full cursor-grab active:cursor-grabbing" />
        )}

        {/* Live Telemetry Corner Overlay */}
        <div className="pointer-events-none absolute top-3 left-3 flex flex-wrap gap-2">
          <span className="px-2.5 py-1 rounded-lg bg-navy-950/80 backdrop-blur border border-white/10 text-[11px] font-mono text-aqua-200">
            Tank: <strong>{(snapshot?.tank.levelPercent ?? 0).toFixed(1)}%</strong> ({snapshot?.tank.fillingState || 'IDLE'})
          </span>
          <span className="px-2.5 py-1 rounded-lg bg-navy-950/80 backdrop-blur border border-white/10 text-[11px] font-mono text-emerald-200">
            Flow: <strong>{(snapshot?.flow.flowRateLpm ?? 0).toFixed(2)} L/m</strong>
          </span>
          <span className="px-2.5 py-1 rounded-lg bg-navy-950/80 backdrop-blur border border-white/10 text-[11px] font-mono text-white">
            Pump: <strong>{snapshot?.motor.faultLocked ? 'FAULT LOCK' : snapshot?.motor.state || 'OFF'}</strong>
          </span>
        </div>

        {/* Bottom Legend Overlay */}
        <div className="pointer-events-none absolute bottom-3 left-3 right-3 flex flex-wrap items-center justify-between gap-2 text-[10px] font-medium text-slate-300">
          <div className="flex flex-wrap gap-3 bg-navy-950/75 backdrop-blur border border-white/10 rounded-lg px-3 py-1.5">
            <span className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-400" /> Normal / Pump ON
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-aqua-400" /> Water Flow
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-rose-500" /> Leakage / Fault Lock
            </span>
          </div>
          <span className="px-2.5 py-1 rounded-lg bg-navy-950/75 border border-white/10 text-amber-300 font-semibold">
            {snapshot?.dataSourceMode || 'DEMO'} SIMULATION
          </span>
        </div>
      </div>
    </div>
  );
}
