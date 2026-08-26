import React, { useRef, useEffect, useState, useCallback } from "react";
import * as THREE from "three";

/**
 * High-Performance WebGL 3D Disc Golf Putting Engine (Three.js)
 * Features:
 * - 5 Distinct Visual Biomes: Spring Meadow, Sakura Garden, Desert Dunes, Alpine Winter, Nordic Forest
 * - Rich 3D Procedural Environment Props: Trees, Rocks, Zen Lanterns, Cacti, Palms, Snow Caps
 * - Dynamic Weather Particle System: Sakura Petals, Snowflakes, Sand Sparkles, Pollen Spores
 * - Full 3D Perspective Camera with Realistic Atmospheric Lighting & Depth Fog
 * - 3D Disc Golf Basket with Top Band, Linked Chains, Tray, and Base Stand
 * - 3D Aerodynamic Disc Flight (Lift, Drag, Hyzer/Anhyzer Curvature & Realistic Ricochet Misses)
 * - Real-time gesture dragline showing stroke curvature
 */

export const BIOME_CONFIGS = {
  meadow: {
    id: "meadow",
    name: "Spring Meadow",
    skyColor: 0x142b20,
    fogColor: 0x142b20,
    fogDensity: 0.024,
    ambientColor: 0xffffff,
    ambientIntensity: 0.95,
    sunColor: 0xfffae8,
    sunIntensity: 2.0,
    sunPosition: [8, 15, 6],
    hemiSky: 0x86efac,
    hemiGround: 0x14532d,
    hemiIntensity: 0.7,
    groundColor: 0x24583b,
    fairwayLineColor: 0xfacc15,
    ringActiveColor: 0xfacc15,
    ringInactiveColor: 0x48bb78,
    particleType: "pollen",
    particleColor: 0xfef08a,
    particleCount: 24
  },
  sakura: {
    id: "sakura",
    name: "Sakura Garden",
    skyColor: 0x241223,
    fogColor: 0x241223,
    fogDensity: 0.026,
    ambientColor: 0xfff0f5,
    ambientIntensity: 0.9,
    sunColor: 0xffe4e6,
    sunIntensity: 1.85,
    sunPosition: [7, 14, 5],
    hemiSky: 0xf472b6,
    hemiGround: 0x3b0764,
    hemiIntensity: 0.75,
    groundColor: 0x2e1b29,
    fairwayLineColor: 0xf472b6,
    ringActiveColor: 0xf472b6,
    ringInactiveColor: 0xa855f7,
    particleType: "petals",
    particleColor: 0xfda4af,
    particleCount: 38
  },
  desert: {
    id: "desert",
    name: "Desert Dunes",
    skyColor: 0x2e190e,
    fogColor: 0x2e190e,
    fogDensity: 0.026,
    ambientColor: 0xffedd5,
    ambientIntensity: 0.9,
    sunColor: 0xffeed6,
    sunIntensity: 2.1,
    sunPosition: [9, 14, 7],
    hemiSky: 0xfbbf24,
    hemiGround: 0x78350f,
    hemiIntensity: 0.75,
    groundColor: 0xc2884a,
    fairwayLineColor: 0xea580c,
    ringActiveColor: 0xea580c,
    ringInactiveColor: 0xb45309,
    particleType: "dust",
    particleColor: 0xfde047,
    particleCount: 28
  },
  snow: {
    id: "snow",
    name: "Alpine Winter",
    skyColor: 0x0f172a,
    fogColor: 0x0f172a,
    fogDensity: 0.022,
    ambientColor: 0xf8fafc,
    ambientIntensity: 0.95,
    sunColor: 0xf0f9ff,
    sunIntensity: 2.2,
    sunPosition: [6, 16, 8],
    hemiSky: 0x93c5fd,
    hemiGround: 0x1e3a8a,
    hemiIntensity: 0.85,
    groundColor: 0xe2e8f0,
    fairwayLineColor: 0x0284c7,
    ringActiveColor: 0x0284c7,
    ringInactiveColor: 0x64748b,
    particleType: "snow",
    particleColor: 0xffffff,
    particleCount: 45
  },
  nordic: {
    id: "nordic",
    name: "Nordic Forest",
    skyColor: 0x0a1612,
    fogColor: 0x0a1612,
    fogDensity: 0.030,
    ambientColor: 0xdcfce7,
    ambientIntensity: 0.85,
    sunColor: 0xe6fff5,
    sunIntensity: 1.8,
    sunPosition: [5, 14, 8],
    hemiSky: 0x34d399,
    hemiGround: 0x064e3b,
    hemiIntensity: 0.7,
    groundColor: 0x142018,
    fairwayLineColor: 0xf97316,
    ringActiveColor: 0xf97316,
    ringInactiveColor: 0x3a4f40,
    particleType: "spores",
    particleColor: 0x6ee7b7,
    particleCount: 22
  }
};

export default function PuttingCanvas3D({
  wind = { speed: 4, angleDeg: 45, x: 2.8, z: 2.8 },
  distanceMeters = 8.0,
  resetKey = 0,
  onPuttResult,
  streak = 0,
  hasMadePutt = false,
  biome = "meadow",
  t = (k, d) => d || k
}) {
  const mountRef = useRef(null);
  const dragOverlayRef = useRef(null);
  const windRef = useRef(wind);
  const distanceMetersRef = useRef(distanceMeters);
  const biomeRef = useRef(biome);

  useEffect(() => {
    windRef.current = wind;
  }, [wind]);

  useEffect(() => {
    distanceMetersRef.current = distanceMeters;
  }, [distanceMeters]);

  useEffect(() => {
    biomeRef.current = biome;
  }, [biome]);

  // Drag Gesture tracking state
  const dragRef = useRef({
    isDragging: false,
    trail: [], // array of { x, y, time }
    tiltDeg: 0,
    currentPos: null
  });

  // 3D Engine Objects Ref
  const engineRef = useRef({
    scene: null,
    camera: null,
    renderer: null,
    basketGroup: null,
    discMesh: null,
    propsGroup: null,
    particlesGroup: null,
    windParticles: null,
    chainsMeshes: [],
    groundMesh: null,
    fairwayLine: null,
    distanceRings: [],
    lights: {
      ambient: null,
      sun: null,
      hemi: null
    },
    state: "ready", // 'ready' | 'flying' | 'chains' | 'dropped' | 'missed'
    physics: {
      pos: new THREE.Vector3(0, 0.72, 1.2),
      vel: new THREE.Vector3(0, 0, 0),
      rot: new THREE.Euler(0, 0, 0, "YXZ"),
      tiltDeg: 0,
      initialTiltDeg: 0,
      power: 1.0,
      spinRate: 0
    },
    basketPos: new THREE.Vector3(0, 0, -distanceMeters),
    chainShakeTime: 0
  });

  const [tiltFeedback, setTiltFeedback] = useState(0);
  const [flightStatus, setFlightStatus] = useState("ready");
  const [resultBanner, setResultBanner] = useState(null);

  const clearDraglineOverlay = useCallback(() => {
    const canvas = dragOverlayRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  }, []);

  // Reset Disc in 3D space
  const resetDiscToTee = useCallback(() => {
    const eng = engineRef.current;
    eng.state = "ready";
    eng.chainShakeTime = 0;
    eng.physics.pos.set(0, 0.72, 1.2);
    eng.physics.vel.set(0, 0, 0);
    eng.physics.rot.set(0, 0, 0);
    eng.physics.tiltDeg = 0;
    eng.physics.initialTiltDeg = 0;
    eng.physics.power = 1.0;
    eng.physics.spinRate = 0;

    if (eng.discMesh) {
      eng.discMesh.position.copy(eng.physics.pos);
      eng.discMesh.rotation.set(0, 0, 0);
      eng.discMesh.scale.set(1, 1, 1);
    }

    if (eng.chainsMeshes) {
      eng.chainsMeshes.forEach((cm) => {
        cm.rotation.set(0, 0, 0);
      });
    }

    dragRef.current = {
      isDragging: false,
      trail: [],
      tiltDeg: 0,
      currentPos: null
    };

    clearDraglineOverlay();
    setFlightStatus("ready");
    setResultBanner(null);
    setTiltFeedback(0);
  }, [clearDraglineOverlay]);

  // Update basket distance in 3D space
  useEffect(() => {
    const eng = engineRef.current;
    if (eng.basketGroup) {
      eng.basketPos.set(0, 0, -distanceMeters);
      eng.basketGroup.position.set(0, 0, -distanceMeters);
    }

    if (eng.distanceRings) {
      const activeBiomeCfg = BIOME_CONFIGS[biome] || BIOME_CONFIGS.meadow;
      eng.distanceRings.forEach(({ mesh, dist }) => {
        const isActive = dist === Math.round(distanceMeters);
        mesh.material.color.setHex(isActive ? activeBiomeCfg.ringActiveColor : activeBiomeCfg.ringInactiveColor);
        mesh.material.opacity = isActive ? 0.7 : 0.25;
      });
    }

    resetDiscToTee();
  }, [distanceMeters, biome, resetDiscToTee]);

  // Trigger reset whenever resetKey changes
  useEffect(() => {
    resetDiscToTee();
  }, [resetKey, resetDiscToTee]);

  // Dynamic Biome Environment Transition in 3D scene
  useEffect(() => {
    const eng = engineRef.current;
    if (!eng.scene) return;

    const cfg = BIOME_CONFIGS[biome] || BIOME_CONFIGS.meadow;

    // 1. Scene Fog & Background
    eng.scene.background.setHex(cfg.skyColor);
    eng.scene.fog.color.setHex(cfg.fogColor);
    eng.scene.fog.density = cfg.fogDensity;

    // 2. Dynamic Lighting
    if (eng.lights.ambient) {
      eng.lights.ambient.color.setHex(cfg.ambientColor);
      eng.lights.ambient.intensity = cfg.ambientIntensity;
    }
    if (eng.lights.sun) {
      eng.lights.sun.color.setHex(cfg.sunColor);
      eng.lights.sun.intensity = cfg.sunIntensity;
      eng.lights.sun.position.set(cfg.sunPosition[0], cfg.sunPosition[1], cfg.sunPosition[2]);
    }
    if (eng.lights.hemi) {
      eng.lights.hemi.color.setHex(cfg.hemiSky);
      eng.lights.hemi.groundColor.setHex(cfg.hemiGround);
      eng.lights.hemi.intensity = cfg.hemiIntensity;
    }

    // 3. Ground Fairway & Guide Lines
    if (eng.groundMesh) {
      eng.groundMesh.material.color.setHex(cfg.groundColor);
    }
    if (eng.fairwayLine) {
      eng.fairwayLine.material.color.setHex(cfg.fairwayLineColor);
    }
    if (eng.distanceRings) {
      eng.distanceRings.forEach(({ mesh, dist }) => {
        const isActive = dist === Math.round(distanceMetersRef.current);
        mesh.material.color.setHex(isActive ? cfg.ringActiveColor : cfg.ringInactiveColor);
        mesh.material.opacity = isActive ? 0.7 : 0.25;
      });
    }

    // 4. Rebuild 3D Props for the selected Biome
    if (eng.propsGroup) {
      eng.scene.remove(eng.propsGroup);
      disposeHierarchy(eng.propsGroup);
    }
    const newPropsGroup = buildBiomeProps3D(biome);
    eng.scene.add(newPropsGroup);
    eng.propsGroup = newPropsGroup;

    // 5. Rebuild Dynamic Weather / Atmospheric Particles
    if (eng.particlesGroup) {
      eng.scene.remove(eng.particlesGroup);
      disposeHierarchy(eng.particlesGroup);
    }
    const newParticlesGroup = buildBiomeParticles3D(biome);
    eng.scene.add(newParticlesGroup);
    eng.particlesGroup = newParticlesGroup;
  }, [biome]);

  // Main Three.js Scene Setup & Render Loop
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth || 640;
    const height = container.clientHeight || 560;
    const initialCfg = BIOME_CONFIGS[biomeRef.current] || BIOME_CONFIGS.meadow;

    // 1. Scene & Camera
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(initialCfg.skyColor);
    scene.fog = new THREE.FogExp2(initialCfg.fogColor, initialCfg.fogDensity);

    const camera = new THREE.PerspectiveCamera(48, width / height, 0.1, 80);
    camera.position.set(0, 1.38, 2.7);
    camera.lookAt(0, 1.15, -distanceMetersRef.current);

    // 2. WebGL Renderer
    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    // 3. Lighting
    const ambientLight = new THREE.AmbientLight(initialCfg.ambientColor, initialCfg.ambientIntensity);
    scene.add(ambientLight);

    const sunLight = new THREE.DirectionalLight(initialCfg.sunColor, initialCfg.sunIntensity);
    sunLight.position.set(initialCfg.sunPosition[0], initialCfg.sunPosition[1], initialCfg.sunPosition[2]);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.width = 1024;
    sunLight.shadow.mapSize.height = 1024;
    sunLight.shadow.camera.near = 0.5;
    sunLight.shadow.camera.far = 40;
    sunLight.shadow.camera.left = -9;
    sunLight.shadow.camera.right = 9;
    sunLight.shadow.camera.top = 8;
    sunLight.shadow.camera.bottom = -18;
    scene.add(sunLight);

    const hemiLight = new THREE.HemisphereLight(initialCfg.hemiSky, initialCfg.hemiGround, initialCfg.hemiIntensity);
    scene.add(hemiLight);

    // 4. Fairway Ground & Distance Rings
    const groundGeo = new THREE.PlaneGeometry(36, 48, 16, 16);
    const groundMat = new THREE.MeshStandardMaterial({
      color: initialCfg.groundColor,
      roughness: 0.92,
      metalness: 0.04
    });
    const groundMesh = new THREE.Mesh(groundGeo, groundMat);
    groundMesh.rotation.x = -Math.PI / 2;
    groundMesh.position.set(0, 0, -12);
    groundMesh.receiveShadow = true;
    scene.add(groundMesh);

    // Center Aiming Guide Line
    const lineGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, 0.005, 1.8),
      new THREE.Vector3(0, 0.005, -22)
    ]);
    const lineMat = new THREE.LineDashedMaterial({
      color: initialCfg.fairwayLineColor,
      dashSize: 0.4,
      gapSize: 0.4,
      opacity: 0.35,
      transparent: true
    });
    const fairwayLine = new THREE.Line(lineGeo, lineMat);
    fairwayLine.computeLineDistances();
    scene.add(fairwayLine);

    // Distance Rings (4m, 6m, 8m, 10m, 12m)
    const distanceRings = [];
    [4, 6, 8, 10, 12].forEach((dist) => {
      const ringGeo = new THREE.RingGeometry(1.6, 1.63, 48);
      const isActive = dist === Math.round(distanceMetersRef.current);
      const ringMat = new THREE.MeshBasicMaterial({
        color: isActive ? initialCfg.ringActiveColor : initialCfg.ringInactiveColor,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: isActive ? 0.7 : 0.25
      });
      const ringMesh = new THREE.Mesh(ringGeo, ringMat);
      ringMesh.rotation.x = -Math.PI / 2;
      ringMesh.position.set(0, 0.008, -dist);
      scene.add(ringMesh);
      distanceRings.push({ mesh: ringMesh, dist });
    });

    // 5. 3D Procedural Biome Props
    const propsGroup = buildBiomeProps3D(biomeRef.current);
    scene.add(propsGroup);

    // 6. 3D Weather / Atmospheric Particles
    const particlesGroup = buildBiomeParticles3D(biomeRef.current);
    scene.add(particlesGroup);

    // 7. Build 3D Disc Golf Basket
    const basketGroup = buildBasket3D();
    basketGroup.position.set(0, 0, -distanceMetersRef.current);
    scene.add(basketGroup);

    const chainsMeshes = [];
    basketGroup.traverse((child) => {
      if (child.name === "chainLink") {
        chainsMeshes.push(child);
      }
    });

    // 8. Build 3D Putter Disc
    const discMesh = buildDisc3D();
    discMesh.position.set(0, 0.72, 1.2);
    discMesh.rotation.set(0, 0, 0);
    scene.add(discMesh);

    // 9. 3D Wind Floating Streamers
    const windParticles = buildWindStreamers3D(scene);

    // Save references to Engine Ref
    engineRef.current = {
      scene,
      camera,
      renderer,
      basketGroup,
      discMesh,
      propsGroup,
      particlesGroup,
      windParticles,
      chainsMeshes,
      groundMesh,
      fairwayLine,
      distanceRings,
      lights: {
        ambient: ambientLight,
        sun: sunLight,
        hemi: hemiLight
      },
      state: "ready",
      physics: {
        pos: new THREE.Vector3(0, 0.72, 1.2),
        vel: new THREE.Vector3(0, 0, 0),
        rot: new THREE.Euler(0, 0, 0, "YXZ"),
        tiltDeg: 0,
        initialTiltDeg: 0,
        power: 1.0,
        spinRate: 0
      },
      basketPos: new THREE.Vector3(0, 0, -distanceMetersRef.current),
      chainShakeTime: 0
    };

    // Sync Dimensions
    const syncDimensions = () => {
      if (!container || !renderer || !camera) return;
      const rect = container.getBoundingClientRect();
      const w = rect.width || container.clientWidth || 640;
      const h = rect.height || container.clientHeight || 560;

      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);

      const overlay = dragOverlayRef.current;
      if (overlay) {
        const dpr = Math.min(window.devicePixelRatio || 1, 3);
        overlay.width = Math.round(w * dpr);
        overlay.height = Math.round(h * dpr);
      }
    };

    syncDimensions();

    const resizeObserver = new ResizeObserver(() => {
      syncDimensions();
    });
    resizeObserver.observe(container);
    window.addEventListener("resize", syncDimensions);

    // 10. Main 60 FPS Animation & Physics Loop
    let animationFrameId;
    let lastTime = performance.now();

    const animate = (now) => {
      const dtMs = Math.min(32, now - lastTime);
      const dt = dtMs / 1000;
      lastTime = now;

      const curWind = windRef.current;
      const curBiome = biomeRef.current;

      updateWindParticles3D(windParticles, curWind, dt);
      updateBiomeParticles3D(engineRef.current.particlesGroup, curWind, dt, curBiome);
      updatePhysics3D(dt, curWind);

      renderer.render(scene, camera);
      animationFrameId = requestAnimationFrame(animate);
    };

    animationFrameId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(animationFrameId);
      resizeObserver.disconnect();
      window.removeEventListener("resize", syncDimensions);
      if (renderer.domElement && renderer.domElement.parentNode) {
        renderer.domElement.parentNode.removeChild(renderer.domElement);
      }
      disposeHierarchy(scene);
      renderer.dispose();
    };
  }, []);

  // Helper: Deep Three.js Memory Cleanup
  const disposeHierarchy = (node) => {
    if (!node) return;
    node.traverse((child) => {
      if (child.geometry) child.geometry.dispose();
      if (child.material) {
        if (Array.isArray(child.material)) {
          child.material.forEach((m) => m.dispose());
        } else {
          child.material.dispose();
        }
      }
    });
  };

  // =========================================================================
  // 3D PROCEDURAL PROPS GENERATOR (BIOMES)
  // =========================================================================

  const buildBiomeProps3D = (biomeId) => {
    const group = new THREE.Group();

    // 1. SPRING MEADOW / LUSH FAIRWAY
    if (biomeId === "meadow") {
      const treeCoords = [
        [-3.8, -3.5, 1.0], [4.2, -4.2, 1.15],
        [-4.5, -8.0, 1.3], [3.9, -8.5, 1.1],
        [-5.2, -13.0, 1.4], [4.8, -13.5, 1.35],
        [-3.2, -18.0, 1.5], [3.5, -18.5, 1.45],
        [-1.8, -21.0, 1.6], [1.9, -21.5, 1.55], [0.0, -23.0, 1.7]
      ];
      treeCoords.forEach(([x, z, s], i) => {
        const isPine = i % 2 === 0;
        const tree = isPine
          ? createPineTree(s, 0x2d6a4f, 0x40916c)
          : createDeciduousTree(s, 0x3d2817, 0x52b788, 0x74c69d);
        tree.position.set(x + (Math.random() - 0.5) * 0.4, 0, z + (Math.random() - 0.5) * 0.4);
        group.add(tree);
      });

      const rockCoords = [
        [-2.7, -2.5, 0.45], [3.1, -3.0, 0.55],
        [-3.2, -6.5, 0.65], [2.8, -7.0, 0.5],
        [-3.5, -11.0, 0.8], [3.4, -12.0, 0.75],
        [-2.4, -15.5, 0.6], [2.5, -16.0, 0.65]
      ];
      rockCoords.forEach(([x, z, s]) => {
        const rock = createRock(s, 0x64748b, true, false);
        rock.position.set(x, 0, z);
        group.add(rock);
      });

      createGrassTufts(group, 24, 0x52b788, 0xfde047);
    }

    // 2. SAKURA GARDEN (CHERRY BLOSSOMS & ZEN LANTERNS)
    else if (biomeId === "sakura") {
      const sakuraCoords = [
        [-3.6, -3.0, 1.1], [4.0, -3.8, 1.2],
        [-4.2, -7.5, 1.35], [4.4, -8.0, 1.25],
        [-5.0, -12.5, 1.4], [4.6, -13.0, 1.4],
        [-3.0, -17.5, 1.5], [3.2, -18.0, 1.5],
        [-1.6, -21.0, 1.6], [1.7, -21.5, 1.55], [0.0, -22.5, 1.7]
      ];
      sakuraCoords.forEach(([x, z, s]) => {
        const tree = createSakuraTree(s);
        tree.position.set(x + (Math.random() - 0.5) * 0.3, 0, z + (Math.random() - 0.5) * 0.3);
        group.add(tree);
      });

      const lanternCoords = [
        [-2.5, -4.5], [2.7, -5.0],
        [-2.8, -10.5], [2.9, -11.0],
        [-2.4, -16.0], [2.5, -16.5]
      ];
      lanternCoords.forEach(([x, z]) => {
        const lantern = createStoneLantern();
        lantern.position.set(x, 0, z);
        group.add(lantern);
      });

      const rockCoords = [
        [-3.1, -2.0, 0.4], [3.3, -2.5, 0.5],
        [-3.5, -8.0, 0.65], [3.6, -8.5, 0.6],
        [-3.2, -14.0, 0.7], [3.0, -14.5, 0.75]
      ];
      rockCoords.forEach(([x, z, s]) => {
        const rock = createRock(s, 0x3f3f46, true, false);
        rock.position.set(x, 0, z);
        group.add(rock);
      });
    }

    // 3. DESERT DUNES (PALMS, CACTI & RED SANDSTONE MESAS)
    else if (biomeId === "desert") {
      const palmCoords = [
        [-4.2, -4.0, 1.1], [4.4, -4.5, 1.2],
        [-5.0, -9.0, 1.3], [4.8, -9.5, 1.25],
        [-3.8, -15.0, 1.45], [4.0, -15.5, 1.4],
        [-2.2, -21.0, 1.6], [2.4, -21.5, 1.55]
      ];
      palmCoords.forEach(([x, z, s]) => {
        const palm = createPalmTree(s);
        palm.position.set(x, 0, z);
        group.add(palm);
      });

      const cactiCoords = [
        [-2.8, -2.5, 0.9], [3.0, -3.0, 1.05],
        [-3.2, -6.5, 1.15], [3.4, -7.0, 1.0],
        [-3.0, -12.0, 1.25], [3.1, -12.5, 1.2],
        [-2.5, -17.5, 1.3], [2.6, -18.0, 1.35]
      ];
      cactiCoords.forEach(([x, z, s]) => {
        const cactus = createCactus(s);
        cactus.position.set(x, 0, z);
        group.add(cactus);
      });

      const sandRockCoords = [
        [-3.5, -1.8, 0.55], [3.6, -2.2, 0.6],
        [-4.0, -8.0, 0.9], [4.2, -8.5, 0.85],
        [-3.8, -13.5, 1.1], [3.9, -14.0, 1.05],
        [0.0, -22.5, 1.8]
      ];
      sandRockCoords.forEach(([x, z, s]) => {
        const rock = createRock(s, 0xa16207, false, false);
        rock.position.set(x, 0, z);
        group.add(rock);
      });
    }

    // 4. ALPINE WINTER (SNOWY FIRS & FROSTED BOULDERS)
    else if (biomeId === "snow") {
      const snowTreeCoords = [
        [-3.8, -3.5, 1.0], [4.2, -4.0, 1.15],
        [-4.6, -8.0, 1.3], [4.5, -8.5, 1.25],
        [-5.2, -13.0, 1.45], [4.8, -13.5, 1.4],
        [-3.2, -18.0, 1.55], [3.4, -18.5, 1.5],
        [-1.8, -21.0, 1.65], [1.9, -21.5, 1.6], [0.0, -23.0, 1.75]
      ];
      snowTreeCoords.forEach(([x, z, s]) => {
        const tree = createPineTree(s, 0x1e3a2f, 0x2d4a3e, true);
        tree.position.set(x, 0, z);
        group.add(tree);
      });

      const frostRocks = [
        [-2.7, -2.5, 0.5], [3.0, -3.0, 0.55],
        [-3.2, -6.5, 0.7], [3.3, -7.0, 0.65],
        [-3.6, -11.5, 0.85], [3.5, -12.0, 0.8],
        [-2.5, -16.0, 0.75], [2.6, -16.5, 0.8]
      ];
      frostRocks.forEach(([x, z, s]) => {
        const rock = createRock(s, 0x475569, false, true);
        rock.position.set(x, 0, z);
        group.add(rock);
      });

      const stakeCoords = [
        [-2.3, -4.0], [2.4, -4.0],
        [-2.4, -9.0], [2.5, -9.0],
        [-2.4, -14.0], [2.5, -14.0]
      ];
      stakeCoords.forEach(([x, z]) => {
        const stake = createSnowStake();
        stake.position.set(x, 0, z);
        group.add(stake);
      });
    }

    // 5. NORDIC FOREST (SCANDINAVIAN PINES & BIRCHES)
    else {
      const nordicTreeCoords = [
        [-3.9, -3.5, 1.05], [4.1, -4.0, 1.15],
        [-4.5, -8.0, 1.35], [4.6, -8.5, 1.3],
        [-5.3, -13.0, 1.5], [4.9, -13.5, 1.45],
        [-3.1, -18.0, 1.6], [3.3, -18.5, 1.55],
        [-1.7, -21.0, 1.7], [1.8, -21.5, 1.65], [0.0, -23.0, 1.8]
      ];
      nordicTreeCoords.forEach(([x, z, s], i) => {
        const isBirch = i % 3 === 1;
        const tree = isBirch
          ? createBirchTree(s)
          : createPineTree(s, 0x143625, 0x1d4d35, false);
        tree.position.set(x, 0, z);
        group.add(tree);
      });

      const nordicRocks = [
        [-2.8, -2.5, 0.45], [3.0, -3.0, 0.5],
        [-3.4, -6.5, 0.7], [3.2, -7.0, 0.65],
        [-3.6, -11.5, 0.85], [3.5, -12.0, 0.8],
        [-2.5, -16.0, 0.75], [2.6, -16.5, 0.8]
      ];
      nordicRocks.forEach(([x, z, s]) => {
        const rock = createRock(s, 0x334155, true, false);
        rock.position.set(x, 0, z);
        group.add(rock);
      });
    }

    return group;
  };

  // Helper: Create Stylized Pine / Conifer Tree
  const createPineTree = (scale = 1.0, baseColor = 0x2d6a4f, topColor = 0x40916c, snowTop = false) => {
    const treeGroup = new THREE.Group();
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x452b1e, roughness: 0.9 });
    const foliageMat1 = new THREE.MeshStandardMaterial({ color: baseColor, roughness: 0.8 });
    const foliageMat2 = new THREE.MeshStandardMaterial({ color: topColor, roughness: 0.8 });
    const snowMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5 });

    const trunkH = 0.9 * scale;
    const trunkGeo = new THREE.CylinderGeometry(0.06 * scale, 0.12 * scale, trunkH, 8);
    const trunkMesh = new THREE.Mesh(trunkGeo, trunkMat);
    trunkMesh.position.y = trunkH / 2;
    trunkMesh.castShadow = true;
    treeGroup.add(trunkMesh);

    const tiers = [
      { r: 0.75 * scale, h: 0.95 * scale, y: trunkH * 0.75, mat: foliageMat1 },
      { r: 0.60 * scale, h: 0.85 * scale, y: trunkH * 0.75 + 0.55 * scale, mat: foliageMat1 },
      { r: 0.42 * scale, h: 0.75 * scale, y: trunkH * 0.75 + 1.05 * scale, mat: foliageMat2 }
    ];

    tiers.forEach(({ r, h, y, mat }) => {
      const coneGeo = new THREE.ConeGeometry(r, h, 8);
      const coneMesh = new THREE.Mesh(coneGeo, mat);
      coneMesh.position.y = y + h / 2;
      coneMesh.castShadow = true;
      coneMesh.receiveShadow = true;
      treeGroup.add(coneMesh);

      if (snowTop) {
        const snowGeo = new THREE.ConeGeometry(r * 0.96, h * 0.35, 8);
        const snowMesh = new THREE.Mesh(snowGeo, snowMat);
        snowMesh.position.y = y + h * 0.72;
        snowMesh.castShadow = true;
        treeGroup.add(snowMesh);
      }
    });

    return treeGroup;
  };

  // Helper: Create Deciduous Tree (Meadow) - Lush broadleaf tree with sturdy branching boughs and layered foliage clouds
  const createDeciduousTree = (scale = 1.0, trunkCol = 0x3d2817, leaf1 = 0x2d6a4f, leaf2 = 0x52b788) => {
    const treeGroup = new THREE.Group();
    const trunkMat = new THREE.MeshStandardMaterial({ color: trunkCol, roughness: 0.92 });
    const leafDeepMat = new THREE.MeshStandardMaterial({ color: leaf1, roughness: 0.82 });
    const leafMidMat = new THREE.MeshStandardMaterial({ color: leaf2, roughness: 0.78 });
    const leafHighMat = new THREE.MeshStandardMaterial({ color: 0x74c69d, roughness: 0.74 });

    const trunkH = 1.25 * scale;
    const baseGeo = new THREE.CylinderGeometry(0.10 * scale, 0.18 * scale, 0.4 * scale, 8);
    const baseMesh = new THREE.Mesh(baseGeo, trunkMat);
    baseMesh.position.y = 0.2 * scale;
    baseMesh.castShadow = true;
    treeGroup.add(baseMesh);

    const trunkGeo = new THREE.CylinderGeometry(0.08 * scale, 0.12 * scale, trunkH, 8);
    const trunkMesh = new THREE.Mesh(trunkGeo, trunkMat);
    trunkMesh.position.y = trunkH / 2 + 0.15 * scale;
    trunkMesh.castShadow = true;
    treeGroup.add(trunkMesh);

    // Forking limbs
    const limbAGeo = new THREE.CylinderGeometry(0.045 * scale, 0.07 * scale, 0.65 * scale, 6);
    const limbAMesh = new THREE.Mesh(limbAGeo, trunkMat);
    limbAMesh.position.set(-0.22 * scale, trunkH * 0.85, 0.12 * scale);
    limbAMesh.rotation.set(0.35, 0.2, 0.65);
    limbAMesh.castShadow = true;
    treeGroup.add(limbAMesh);

    const limbBGeo = new THREE.CylinderGeometry(0.045 * scale, 0.07 * scale, 0.65 * scale, 6);
    const limbBMesh = new THREE.Mesh(limbBGeo, trunkMat);
    limbBMesh.position.set(0.24 * scale, trunkH * 0.88, -0.10 * scale);
    limbBMesh.rotation.set(-0.3, -0.2, -0.60);
    limbBMesh.castShadow = true;
    treeGroup.add(limbBMesh);

    // Layered, organic foliage canopy
    const leafClusters = [
      // Base / underside shadows
      { rx: 0.65, ry: 0.45, rz: 0.62, x: 0, y: trunkH * 0.90, z: 0, mat: leafDeepMat },
      { rx: 0.58, ry: 0.42, rz: 0.54, x: -0.45, y: trunkH * 0.98, z: 0.22, mat: leafDeepMat },
      { rx: 0.60, ry: 0.42, rz: 0.56, x: 0.48, y: trunkH * 1.02, z: -0.20, mat: leafDeepMat },

      // Mid lush body
      { rx: 0.72, ry: 0.52, rz: 0.68, x: 0.05, y: trunkH * 1.15, z: 0.02, mat: leafMidMat },
      { rx: 0.55, ry: 0.44, rz: 0.52, x: -0.38, y: trunkH * 1.22, z: 0.18, mat: leafMidMat },
      { rx: 0.56, ry: 0.44, rz: 0.54, x: 0.40, y: trunkH * 1.25, z: -0.15, mat: leafMidMat },
      { rx: 0.48, ry: 0.40, rz: 0.48, x: 0.02, y: trunkH * 1.20, z: 0.38, mat: leafMidMat },

      // Upper crown & sunlight highlights
      { rx: 0.60, ry: 0.46, rz: 0.58, x: 0.02, y: trunkH * 1.42, z: 0.00, mat: leafHighMat },
      { rx: 0.42, ry: 0.34, rz: 0.40, x: 0.04, y: trunkH * 1.62, z: -0.02, mat: leafHighMat }
    ];

    leafClusters.forEach(({ rx, ry, rz, x, y, z, mat }) => {
      const geo = new THREE.DodecahedronGeometry(1.0, 1);
      geo.scale(rx * scale, ry * scale, rz * scale);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(x * scale, y, z * scale);
      mesh.rotation.set(Math.random() * 0.5, Math.random() * Math.PI, Math.random() * 0.5);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      treeGroup.add(mesh);
    });

    return treeGroup;
  };

  // Helper: Create Japanese Sakura Tree (Sakura Garden) - Beautiful organic cherry blossom with sculpted canopy clouds & gnarled dark branches
  const createSakuraTree = (scale = 1.0) => {
    const treeGroup = new THREE.Group();

    // Dark cherry wood bark
    const barkMat = new THREE.MeshStandardMaterial({ color: 0x2e1814, roughness: 0.92 });
    const subBarkMat = new THREE.MeshStandardMaterial({ color: 0x3d231d, roughness: 0.9 });

    // Multi-tone lush cherry blossom palette (deep shadow, vibrant petal, soft bloom, sunlit highlight)
    const bloomDeep = new THREE.MeshStandardMaterial({ color: 0xdb2777, roughness: 0.72 });
    const bloomMid = new THREE.MeshStandardMaterial({ color: 0xf472b6, roughness: 0.68 });
    const bloomSoft = new THREE.MeshStandardMaterial({ color: 0xfbcfe8, roughness: 0.62 });
    const bloomLight = new THREE.MeshStandardMaterial({ color: 0xffe4e6, roughness: 0.58 });

    // 1. Root flare and leaning main trunk
    const baseGeo = new THREE.CylinderGeometry(0.12 * scale, 0.22 * scale, 0.45 * scale, 8);
    const baseMesh = new THREE.Mesh(baseGeo, barkMat);
    baseMesh.position.y = 0.22 * scale;
    baseMesh.castShadow = true;
    treeGroup.add(baseMesh);

    const trunkH = 1.35 * scale;
    const trunkGeo = new THREE.CylinderGeometry(0.09 * scale, 0.13 * scale, trunkH, 8);
    const trunkMesh = new THREE.Mesh(trunkGeo, barkMat);
    trunkMesh.position.set(0.06 * scale, trunkH / 2 + 0.25 * scale, 0.04 * scale);
    trunkMesh.rotation.z = 0.10;
    trunkMesh.rotation.x = -0.06;
    trunkMesh.castShadow = true;
    treeGroup.add(trunkMesh);

    // 2. Main arching boughs
    // Branch A (Left / Forward arch)
    const branchAGeo = new THREE.CylinderGeometry(0.05 * scale, 0.085 * scale, 0.85 * scale, 7);
    const branchAMesh = new THREE.Mesh(branchAGeo, subBarkMat);
    branchAMesh.position.set(-0.28 * scale, trunkH * 0.82, 0.20 * scale);
    branchAMesh.rotation.set(0.4, 0.2, 0.75);
    branchAMesh.castShadow = true;
    treeGroup.add(branchAMesh);

    // Sub-branch A2
    const subA2Geo = new THREE.CylinderGeometry(0.03 * scale, 0.05 * scale, 0.55 * scale, 6);
    const subA2Mesh = new THREE.Mesh(subA2Geo, subBarkMat);
    subA2Mesh.position.set(-0.62 * scale, trunkH * 0.95, 0.35 * scale);
    subA2Mesh.rotation.set(0.2, 0.5, 0.95);
    subA2Mesh.castShadow = true;
    treeGroup.add(subA2Mesh);

    // Branch B (Right / Back arch)
    const branchBGeo = new THREE.CylinderGeometry(0.05 * scale, 0.08 * scale, 0.90 * scale, 7);
    const branchBMesh = new THREE.Mesh(branchBGeo, subBarkMat);
    branchBMesh.position.set(0.35 * scale, trunkH * 0.88, -0.22 * scale);
    branchBMesh.rotation.set(-0.35, -0.3, -0.72);
    branchBMesh.castShadow = true;
    treeGroup.add(branchBMesh);

    // Sub-branch B2
    const subB2Geo = new THREE.CylinderGeometry(0.03 * scale, 0.05 * scale, 0.50 * scale, 6);
    const subB2Mesh = new THREE.Mesh(subB2Geo, subBarkMat);
    subB2Mesh.position.set(0.72 * scale, trunkH * 1.02, -0.36 * scale);
    subB2Mesh.rotation.set(-0.1, -0.6, -0.92);
    subB2Mesh.castShadow = true;
    treeGroup.add(subB2Mesh);

    // Branch C (Crown top)
    const branchCGeo = new THREE.CylinderGeometry(0.045 * scale, 0.075 * scale, 0.70 * scale, 7);
    const branchCMesh = new THREE.Mesh(branchCGeo, subBarkMat);
    branchCMesh.position.set(0.08 * scale, trunkH + 0.30 * scale, 0.02 * scale);
    branchCMesh.rotation.set(0.12, 0.15, -0.15);
    branchCMesh.castShadow = true;
    treeGroup.add(branchCMesh);

    // 3. Volumetric, layered cherry blossom cloud clusters (wide, flattened, soft cloud silhouettes)
    const blossomPuffs = [
      // Left/Front bough cloud canopy
      { rx: 0.62, ry: 0.38, rz: 0.58, x: -0.85, y: trunkH * 0.95, z: 0.45, mat: bloomDeep },
      { rx: 0.72, ry: 0.46, rz: 0.68, x: -0.75, y: trunkH * 1.08, z: 0.40, mat: bloomMid },
      { rx: 0.52, ry: 0.34, rz: 0.48, x: -0.65, y: trunkH * 1.25, z: 0.32, mat: bloomSoft },
      { rx: 0.38, ry: 0.28, rz: 0.36, x: -1.02, y: trunkH * 0.82, z: 0.50, mat: bloomMid }, // weeping droop

      // Right/Back bough cloud canopy
      { rx: 0.65, ry: 0.40, rz: 0.62, x: 0.90, y: trunkH * 1.00, z: -0.42, mat: bloomDeep },
      { rx: 0.76, ry: 0.48, rz: 0.70, x: 0.82, y: trunkH * 1.15, z: -0.38, mat: bloomMid },
      { rx: 0.56, ry: 0.36, rz: 0.52, x: 0.70, y: trunkH * 1.30, z: -0.28, mat: bloomSoft },
      { rx: 0.40, ry: 0.30, rz: 0.38, x: 1.10, y: trunkH * 0.90, z: -0.48, mat: bloomMid }, // weeping droop

      // Center & upper crowning canopy
      { rx: 0.75, ry: 0.48, rz: 0.72, x: 0.05, y: trunkH * 1.22, z: 0.05, mat: bloomDeep },
      { rx: 0.85, ry: 0.54, rz: 0.80, x: 0.08, y: trunkH * 1.38, z: 0.00, mat: bloomMid },
      { rx: 0.68, ry: 0.44, rz: 0.64, x: 0.12, y: trunkH * 1.55, z: -0.04, mat: bloomSoft },
      { rx: 0.48, ry: 0.32, rz: 0.44, x: 0.15, y: trunkH * 1.70, z: -0.02, mat: bloomLight },

      // Connecting bridge puffs for lush continuous canopy
      { rx: 0.50, ry: 0.36, rz: 0.48, x: -0.32, y: trunkH * 1.32, z: 0.15, mat: bloomSoft },
      { rx: 0.52, ry: 0.36, rz: 0.50, x: 0.42, y: trunkH * 1.36, z: -0.15, mat: bloomSoft }
    ];

    blossomPuffs.forEach(({ rx, ry, rz, x, y, z, mat }) => {
      const geo = new THREE.DodecahedronGeometry(1.0, 1);
      geo.scale(rx * scale, ry * scale, rz * scale);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(x * scale, y, z * scale);
      mesh.rotation.set(Math.random() * 0.4, Math.random() * Math.PI, Math.random() * 0.4);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      treeGroup.add(mesh);
    });

    return treeGroup;
  };

  // Helper: Create Desert Palm Tree - Curved segmented trunk, coconut crown, and arching drooping palm fronds
  const createPalmTree = (scale = 1.0) => {
    const palmGroup = new THREE.Group();
    const trunkMat1 = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.9 });
    const trunkMat2 = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.88 });
    const crownMat = new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.95 });
    const coconutMat = new THREE.MeshStandardMaterial({ color: 0x713f12, roughness: 0.85 });
    const frondMatDeep = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.75, side: THREE.DoubleSide });
    const frondMatMid = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.72, side: THREE.DoubleSide });

    // Curved segmented trunk (5 connecting curved sections)
    const segments = 5;
    const segH = (2.3 * scale) / segments;
    let currX = 0;
    let currY = 0;
    let currZ = 0;
    let curveAngle = 0.06;

    for (let s = 0; s < segments; s++) {
      const topR = (0.13 - s * 0.015) * scale;
      const botR = (0.15 - s * 0.015) * scale;
      const segGeo = new THREE.CylinderGeometry(topR, botR, segH, 8);
      const segMesh = new THREE.Mesh(segGeo, s % 2 === 0 ? trunkMat1 : trunkMat2);
      segMesh.position.set(currX, currY + segH / 2, currZ);
      segMesh.rotation.z = curveAngle * (s + 1);
      segMesh.castShadow = true;
      palmGroup.add(segMesh);

      currX += Math.sin(curveAngle * (s + 1)) * segH;
      currY += Math.cos(curveAngle * (s + 1)) * segH;
    }

    // Top crown bulb
    const crownGeo = new THREE.DodecahedronGeometry(0.20 * scale, 0);
    const crownMesh = new THREE.Mesh(crownGeo, crownMat);
    crownMesh.position.set(currX, currY, currZ);
    crownMesh.castShadow = true;
    palmGroup.add(crownMesh);

    // Hanging coconut cluster
    for (let c = 0; c < 3; c++) {
      const cAngle = (c / 3) * Math.PI * 2;
      const nutGeo = new THREE.SphereGeometry(0.08 * scale, 6, 6);
      const nutMesh = new THREE.Mesh(nutGeo, coconutMat);
      nutMesh.position.set(
        currX + Math.sin(cAngle) * 0.14 * scale,
        currY - 0.08 * scale,
        currZ + Math.cos(cAngle) * 0.14 * scale
      );
      nutMesh.castShadow = true;
      palmGroup.add(nutMesh);
    }

    // Arching, drooping palm fronds (8 radial fronds with layered curvature)
    const frondCount = 8;
    for (let i = 0; i < frondCount; i++) {
      const angle = (i / frondCount) * Math.PI * 2;
      const frondGroup = new THREE.Group();
      frondGroup.position.set(currX, currY, currZ);
      frondGroup.rotation.y = angle;

      // Frond spine & curved blade
      const spineGeo = new THREE.CylinderGeometry(0.015 * scale, 0.035 * scale, 1.35 * scale, 5);
      const spineMesh = new THREE.Mesh(spineGeo, frondMatDeep);
      spineMesh.position.set(0.45 * scale, 0.10 * scale, 0);
      spineMesh.rotation.z = -Math.PI / 3.2;
      spineMesh.castShadow = true;
      frondGroup.add(spineMesh);

      // Frond feather blade (curved flattened leaf geometry)
      const bladeGeo = new THREE.ConeGeometry(0.28 * scale, 1.25 * scale, 5);
      bladeGeo.scale(1, 0.15, 0.6);
      const bladeMesh = new THREE.Mesh(bladeGeo, i % 2 === 0 ? frondMatDeep : frondMatMid);
      bladeMesh.position.set(0.55 * scale, 0.08 * scale, 0);
      bladeMesh.rotation.z = -Math.PI / 3.2;
      bladeMesh.castShadow = true;
      frondGroup.add(bladeMesh);

      palmGroup.add(frondGroup);
    }

    return palmGroup;
  };

  // Helper: Create Saguaro Cactus (Desert) - Ribbed cactus stem with rounded caps & curving side arms
  const createCactus = (scale = 1.0) => {
    const cactusGroup = new THREE.Group();
    const cactusMat = new THREE.MeshStandardMaterial({ color: 0x166534, roughness: 0.85 });
    const cactusTipMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.8 });

    const trunkH = 1.45 * scale;
    const mainGeo = new THREE.CylinderGeometry(0.12 * scale, 0.13 * scale, trunkH, 10);
    const mainMesh = new THREE.Mesh(mainGeo, cactusMat);
    mainMesh.position.y = trunkH / 2;
    mainMesh.castShadow = true;
    cactusGroup.add(mainMesh);

    // Rounded top dome
    const capGeo = new THREE.SphereGeometry(0.12 * scale, 10, 8, 0, Math.PI * 2, 0, Math.PI / 2);
    const capMesh = new THREE.Mesh(capGeo, cactusTipMat);
    capMesh.position.y = trunkH;
    capMesh.castShadow = true;
    cactusGroup.add(capMesh);

    // Left Arm (lower)
    const armLHoriz = new THREE.CylinderGeometry(0.075 * scale, 0.075 * scale, 0.32 * scale, 8);
    const armLHorizMesh = new THREE.Mesh(armLHoriz, cactusMat);
    armLHorizMesh.position.set(-0.22 * scale, trunkH * 0.48, 0);
    armLHorizMesh.rotation.z = Math.PI / 2;
    armLHorizMesh.castShadow = true;
    cactusGroup.add(armLHorizMesh);

    const armLElbow = new THREE.SphereGeometry(0.075 * scale, 8, 8);
    const armLElbowMesh = new THREE.Mesh(armLElbow, cactusMat);
    armLElbowMesh.position.set(-0.38 * scale, trunkH * 0.48, 0);
    cactusGroup.add(armLElbowMesh);

    const armLVert = new THREE.CylinderGeometry(0.075 * scale, 0.075 * scale, 0.45 * scale, 8);
    const armLVertMesh = new THREE.Mesh(armLVert, cactusMat);
    armLVertMesh.position.set(-0.38 * scale, trunkH * 0.48 + 0.22 * scale, 0);
    armLVertMesh.castShadow = true;
    cactusGroup.add(armLVertMesh);

    const armLCap = new THREE.SphereGeometry(0.075 * scale, 8, 8, 0, Math.PI * 2, 0, Math.PI / 2);
    const armLCapMesh = new THREE.Mesh(armLCap, cactusTipMat);
    armLCapMesh.position.set(-0.38 * scale, trunkH * 0.48 + 0.44 * scale, 0);
    cactusGroup.add(armLCapMesh);

    // Right Arm (higher)
    const armRHoriz = new THREE.CylinderGeometry(0.07 * scale, 0.07 * scale, 0.28 * scale, 8);
    const armRHorizMesh = new THREE.Mesh(armRHoriz, cactusMat);
    armRHorizMesh.position.set(0.20 * scale, trunkH * 0.62, 0.05 * scale);
    armRHorizMesh.rotation.z = Math.PI / 2;
    armRHorizMesh.castShadow = true;
    cactusGroup.add(armRHorizMesh);

    const armRElbow = new THREE.SphereGeometry(0.07 * scale, 8, 8);
    const armRElbowMesh = new THREE.Mesh(armRElbow, cactusMat);
    armRElbowMesh.position.set(0.34 * scale, trunkH * 0.62, 0.05 * scale);
    cactusGroup.add(armRElbowMesh);

    const armRVert = new THREE.CylinderGeometry(0.07 * scale, 0.07 * scale, 0.38 * scale, 8);
    const armRVertMesh = new THREE.Mesh(armRVert, cactusMat);
    armRVertMesh.position.set(0.34 * scale, trunkH * 0.62 + 0.19 * scale, 0.05 * scale);
    armRVertMesh.castShadow = true;
    cactusGroup.add(armRVertMesh);

    const armRCap = new THREE.SphereGeometry(0.07 * scale, 8, 8, 0, Math.PI * 2, 0, Math.PI / 2);
    const armRCapMesh = new THREE.Mesh(armRCap, cactusTipMat);
    armRCapMesh.position.set(0.34 * scale, trunkH * 0.62 + 0.38 * scale, 0.05 * scale);
    cactusGroup.add(armRCapMesh);

    return cactusGroup;
  };

  // Helper: Create Nordic Birch Tree (Betula Pendula) - Slender white trunk with bark rings & airy, cascading lime foliage
  const createBirchTree = (scale = 1.0) => {
    const treeGroup = new THREE.Group();
    const trunkWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.65 });
    const barkMarkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.95 });
    const branchMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.9 });

    const leafDeepMat = new THREE.MeshStandardMaterial({ color: 0x65a30d, roughness: 0.8 });
    const leafMidMat = new THREE.MeshStandardMaterial({ color: 0x84cc16, roughness: 0.75 });
    const leafBrightMat = new THREE.MeshStandardMaterial({ color: 0xa3e635, roughness: 0.7 });

    const trunkH = 1.65 * scale;
    const trunkGeo = new THREE.CylinderGeometry(0.05 * scale, 0.09 * scale, trunkH, 8);
    const trunkMesh = new THREE.Mesh(trunkGeo, trunkWhiteMat);
    trunkMesh.position.set(0.04 * scale, trunkH / 2, 0.02 * scale);
    trunkMesh.rotation.z = 0.05;
    trunkMesh.castShadow = true;
    treeGroup.add(trunkMesh);

    // Dark bark rings / markings at base and trunk body
    const markHeights = [0.15, 0.35, 0.70, 1.05, 1.35];
    markHeights.forEach((hFraction) => {
      const ringGeo = new THREE.CylinderGeometry(
        0.054 * scale,
        0.058 * scale,
        0.04 * scale + Math.random() * 0.03 * scale,
        8
      );
      const ringMesh = new THREE.Mesh(ringGeo, barkMarkMat);
      ringMesh.position.set(0.04 * scale, trunkH * hFraction, 0.02 * scale);
      ringMesh.rotation.z = 0.05;
      treeGroup.add(ringMesh);
    });

    // Slender weeping boughs
    const branch1Geo = new THREE.CylinderGeometry(0.02 * scale, 0.04 * scale, 0.65 * scale, 6);
    const branch1 = new THREE.Mesh(branch1Geo, branchMat);
    branch1.position.set(-0.18 * scale, trunkH * 0.78, 0.10 * scale);
    branch1.rotation.set(0.3, 0.2, 0.7);
    branch1.castShadow = true;
    treeGroup.add(branch1);

    const branch2Geo = new THREE.CylinderGeometry(0.02 * scale, 0.04 * scale, 0.60 * scale, 6);
    const branch2 = new THREE.Mesh(branch2Geo, branchMat);
    branch2.position.set(0.18 * scale, trunkH * 0.84, -0.08 * scale);
    branch2.rotation.set(-0.25, -0.3, -0.65);
    branch2.castShadow = true;
    treeGroup.add(branch2);

    // Airy, delicate cascading birch foliage puffs
    const birchPuffs = [
      { rx: 0.38, ry: 0.32, rz: 0.38, x: -0.38, y: trunkH * 0.82, z: 0.18, mat: leafDeepMat },
      { rx: 0.42, ry: 0.35, rz: 0.40, x: -0.32, y: trunkH * 0.98, z: 0.14, mat: leafMidMat },

      { rx: 0.36, ry: 0.30, rz: 0.36, x: 0.36, y: trunkH * 0.88, z: -0.15, mat: leafDeepMat },
      { rx: 0.40, ry: 0.34, rz: 0.38, x: 0.30, y: trunkH * 1.04, z: -0.10, mat: leafMidMat },

      { rx: 0.48, ry: 0.40, rz: 0.46, x: 0.02, y: trunkH * 1.02, z: 0.02, mat: leafDeepMat },
      { rx: 0.52, ry: 0.44, rz: 0.50, x: 0.04, y: trunkH * 1.20, z: 0.00, mat: leafMidMat },
      { rx: 0.44, ry: 0.38, rz: 0.42, x: 0.05, y: trunkH * 1.38, z: -0.02, mat: leafBrightMat },
      { rx: 0.32, ry: 0.28, rz: 0.30, x: 0.06, y: trunkH * 1.54, z: -0.01, mat: leafBrightMat }
    ];

    birchPuffs.forEach(({ rx, ry, rz, x, y, z, mat }) => {
      const geo = new THREE.DodecahedronGeometry(1.0, 1);
      geo.scale(rx * scale, ry * scale, rz * scale);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(x * scale, y, z * scale);
      mesh.rotation.set(Math.random() * 0.4, Math.random() * Math.PI, Math.random() * 0.4);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      treeGroup.add(mesh);
    });

    return treeGroup;
  };

  // Helper: Create Natural Rock / Boulder
  const createRock = (scale = 0.5, color = 0x64748b, mossTop = false, snowTop = false) => {
    const rockGroup = new THREE.Group();
    const rockMat = new THREE.MeshStandardMaterial({ color, roughness: 0.88 });

    const rockGeo = new THREE.DodecahedronGeometry(scale, 1);
    const rockMesh = new THREE.Mesh(rockGeo, rockMat);
    rockMesh.scale.set(1.15, 0.65, 0.95);
    rockMesh.position.y = scale * 0.42;
    rockMesh.castShadow = true;
    rockMesh.receiveShadow = true;
    rockGroup.add(rockMesh);

    if (mossTop) {
      const mossMat = new THREE.MeshStandardMaterial({ color: 0x4d7c0f, roughness: 0.9 });
      const mossGeo = new THREE.DodecahedronGeometry(scale * 0.88, 1);
      const mossMesh = new THREE.Mesh(mossGeo, mossMat);
      mossMesh.scale.set(1.1, 0.25, 0.9);
      mossMesh.position.y = scale * 0.72;
      rockGroup.add(mossMesh);
    } else if (snowTop) {
      const snowMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5 });
      const snowGeo = new THREE.DodecahedronGeometry(scale * 0.92, 1);
      const snowMesh = new THREE.Mesh(snowGeo, snowMat);
      snowMesh.scale.set(1.1, 0.3, 0.9);
      snowMesh.position.y = scale * 0.75;
      rockGroup.add(snowMesh);
    }

    return rockGroup;
  };

  // Helper: Create Zen Garden Stone Lantern (Tōrō)
  const createStoneLantern = () => {
    const lantern = new THREE.Group();
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.9 });
    const lampMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xfbbf24,
      emissiveIntensity: 0.8
    });

    const baseGeo = new THREE.BoxGeometry(0.26, 0.08, 0.26);
    const baseMesh = new THREE.Mesh(baseGeo, stoneMat);
    baseMesh.position.y = 0.04;
    lantern.add(baseMesh);

    const postGeo = new THREE.CylinderGeometry(0.06, 0.08, 0.40, 8);
    const postMesh = new THREE.Mesh(postGeo, stoneMat);
    postMesh.position.y = 0.28;
    lantern.add(postMesh);

    const lampGeo = new THREE.BoxGeometry(0.18, 0.16, 0.18);
    const lampMesh = new THREE.Mesh(lampGeo, lampMat);
    lampMesh.position.y = 0.54;
    lantern.add(lampMesh);

    const roofGeo = new THREE.ConeGeometry(0.24, 0.14, 4);
    const roofMesh = new THREE.Mesh(roofGeo, stoneMat);
    roofMesh.position.y = 0.69;
    roofMesh.rotation.y = Math.PI / 4;
    roofMesh.castShadow = true;
    lantern.add(roofMesh);

    return lantern;
  };

  // Helper: Create Wooden Snow Boundary Stake
  const createSnowStake = () => {
    const stake = new THREE.Group();
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x713f12, roughness: 0.9 });
    const tipMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.4 });

    const postGeo = new THREE.CylinderGeometry(0.025, 0.025, 0.7, 6);
    const postMesh = new THREE.Mesh(postGeo, woodMat);
    postMesh.position.y = 0.35;
    postMesh.castShadow = true;
    stake.add(postMesh);

    const tipGeo = new THREE.CylinderGeometry(0.027, 0.027, 0.12, 6);
    const tipMesh = new THREE.Mesh(tipGeo, tipMat);
    tipMesh.position.y = 0.64;
    stake.add(tipMesh);

    return stake;
  };

  // Helper: Scatter Grass Tufts
  const createGrassTufts = (group, count, color1, color2) => {
    const grassMat = new THREE.MeshBasicMaterial({ color: color1 });
    const bladeGeo = new THREE.PlaneGeometry(0.05, 0.22);
    for (let i = 0; i < count; i++) {
      const x = (Math.random() > 0.5 ? 1 : -1) * (2.4 + Math.random() * 2.8);
      const z = 1.0 - Math.random() * 20.0;
      const blade = new THREE.Mesh(bladeGeo, grassMat);
      blade.position.set(x, 0.11, z);
      blade.rotation.y = Math.random() * Math.PI;
      group.add(blade);
    }
  };

  // =========================================================================
  // DYNAMIC ATMOSPHERIC WEATHER PARTICLES
  // =========================================================================

  const buildBiomeParticles3D = (biomeId) => {
    const group = new THREE.Group();
    const cfg = BIOME_CONFIGS[biomeId] || BIOME_CONFIGS.meadow;
    const count = cfg.particleCount || 28;
    const particles = [];

    if (cfg.particleType === "petals") {
      const petalGeo = new THREE.PlaneGeometry(0.045, 0.035);
      const petalMat = new THREE.MeshBasicMaterial({
        color: cfg.particleColor,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.75
      });

      for (let i = 0; i < count; i++) {
        const mesh = new THREE.Mesh(petalGeo, petalMat);
        mesh.position.set(
          (Math.random() - 0.5) * 12.0,
          0.3 + Math.random() * 4.2,
          2.0 - Math.random() * 22.0
        );
        mesh.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI);
        mesh.userData = {
          rotSpeed: (Math.random() - 0.5) * 2.5,
          fallSpeed: 0.35 + Math.random() * 0.45,
          swayPhase: Math.random() * Math.PI * 2
        };
        group.add(mesh);
        particles.push(mesh);
      }
    } else if (cfg.particleType === "snow") {
      const snowGeo = new THREE.SphereGeometry(0.02, 5, 5);
      const snowMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.8
      });

      for (let i = 0; i < count; i++) {
        const mesh = new THREE.Mesh(snowGeo, snowMat);
        mesh.position.set(
          (Math.random() - 0.5) * 12.0,
          0.3 + Math.random() * 4.2,
          2.0 - Math.random() * 22.0
        );
        mesh.userData = {
          fallSpeed: 0.75 + Math.random() * 0.65,
          swayPhase: Math.random() * Math.PI * 2
        };
        group.add(mesh);
        particles.push(mesh);
      }
    } else {
      const dotGeo = new THREE.SphereGeometry(0.016, 4, 4);
      const dotMat = new THREE.MeshBasicMaterial({
        color: cfg.particleColor,
        transparent: true,
        opacity: 0.6
      });

      for (let i = 0; i < count; i++) {
        const mesh = new THREE.Mesh(dotGeo, dotMat);
        mesh.position.set(
          (Math.random() - 0.5) * 12.0,
          0.4 + Math.random() * 3.5,
          2.0 - Math.random() * 22.0
        );
        mesh.userData = {
          fallSpeed: 0.15 + Math.random() * 0.25,
          swayPhase: Math.random() * Math.PI * 2
        };
        group.add(mesh);
        particles.push(mesh);
      }
    }

    group.userData = { particles, type: cfg.particleType };
    return group;
  };

  const updateBiomeParticles3D = (group, curWind, dt, biomeId) => {
    if (!group || !group.userData?.particles) return;
    const { particles, type } = group.userData;

    const rad = ((curWind.angleDeg || 0) * Math.PI) / 180;
    const dirX = Math.sin(rad);
    const dirZ = -Math.cos(rad);
    const speed = Math.max(1.0, curWind.speed || 3.0);
    const windPushX = dirX * speed * 0.45 * dt;
    const windPushZ = dirZ * speed * 0.45 * dt;

    particles.forEach((p) => {
      p.userData.swayPhase += dt * 2.5;
      const sway = Math.sin(p.userData.swayPhase) * 0.015;

      p.position.y -= (p.userData.fallSpeed || 0.4) * dt;
      p.position.x += windPushX + sway;
      p.position.z += windPushZ;

      if (type === "petals") {
        p.rotation.x += (p.userData.rotSpeed || 1.0) * dt;
        p.rotation.y += (p.userData.rotSpeed || 1.0) * dt * 0.8;
      }

      if (p.position.y < 0.05) {
        p.position.y = 3.8 + Math.random() * 0.8;
      }
      if (p.position.x > 7.0) p.position.x -= 14.0;
      else if (p.position.x < -7.0) p.position.x += 14.0;

      if (p.position.z < -24.0) p.position.z += 26.0;
      else if (p.position.z > 2.0) p.position.z -= 26.0;
    });
  };

  // Helper: Build High-Fidelity 3D Disc Golf Basket
  const buildBasket3D = () => {
    const group = new THREE.Group();

    const metalMat = new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      metalness: 0.82,
      roughness: 0.28
    });

    const bandMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      roughness: 0.32,
      metalness: 0.15
    });

    const cageMat = new THREE.MeshStandardMaterial({
      color: 0x64748b,
      metalness: 0.78,
      roughness: 0.32
    });

    const chainMat = new THREE.MeshStandardMaterial({
      color: 0xd8dee9,
      metalness: 0.88,
      roughness: 0.22
    });

    // 1. Center Pole
    const poleGeo = new THREE.CylinderGeometry(0.026, 0.026, 1.70, 20);
    const poleMesh = new THREE.Mesh(poleGeo, metalMat);
    poleMesh.position.y = 0.85;
    poleMesh.castShadow = true;
    group.add(poleMesh);

    const capGeo = new THREE.CylinderGeometry(0.030, 0.030, 0.035, 16);
    const capMesh = new THREE.Mesh(capGeo, metalMat);
    capMesh.position.y = 1.69;
    group.add(capMesh);

    // 2. Base Stand
    const baseHubGeo = new THREE.CylinderGeometry(0.042, 0.042, 0.035, 16);
    const baseHub = new THREE.Mesh(baseHubGeo, metalMat);
    baseHub.position.y = 0.018;
    group.add(baseHub);

    const baseRingGeo = new THREE.TorusGeometry(0.30, 0.010, 10, 32);
    const baseRing = new THREE.Mesh(baseRingGeo, metalMat);
    baseRing.rotation.x = Math.PI / 2;
    baseRing.position.y = 0.014;
    baseRing.receiveShadow = true;
    group.add(baseRing);

    for (let i = 0; i < 4; i++) {
      const spokeAngle = (i / 4) * Math.PI * 2;
      const spokeGeo = new THREE.CylinderGeometry(0.008, 0.008, 0.30, 8);
      const spokeMesh = new THREE.Mesh(spokeGeo, metalMat);
      spokeMesh.position.set(Math.sin(spokeAngle) * 0.15, 0.018, Math.cos(spokeAngle) * 0.15);
      spokeMesh.rotation.x = Math.PI / 2;
      spokeMesh.rotation.z = -spokeAngle;
      group.add(spokeMesh);
    }

    // 3. Basket Tray Assembly
    for (let i = 0; i < 4; i++) {
      const strutAngle = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const strutGeo = new THREE.CylinderGeometry(0.008, 0.008, 0.24, 8);
      const strutMesh = new THREE.Mesh(strutGeo, metalMat);
      const midR = 0.12;
      strutMesh.position.set(Math.sin(strutAngle) * midR, 0.66, Math.cos(strutAngle) * midR);
      strutMesh.lookAt(Math.sin(strutAngle) * 0.24, 0.72, Math.cos(strutAngle) * 0.24);
      strutMesh.rotateX(Math.PI / 2);
      group.add(strutMesh);
    }

    const trayBottomRingGeo = new THREE.TorusGeometry(0.30, 0.008, 10, 32);
    const trayBottomRing = new THREE.Mesh(trayBottomRingGeo, cageMat);
    trayBottomRing.rotation.x = Math.PI / 2;
    trayBottomRing.position.y = 0.72;
    group.add(trayBottomRing);

    for (let i = 0; i < 6; i++) {
      const rAngle = (i / 6) * Math.PI * 2;
      const bSpokeGeo = new THREE.CylinderGeometry(0.005, 0.005, 0.28, 6);
      const bSpoke = new THREE.Mesh(bSpokeGeo, cageMat);
      bSpoke.position.set(Math.sin(rAngle) * 0.15, 0.72, Math.cos(rAngle) * 0.15);
      bSpoke.rotation.x = Math.PI / 2;
      bSpoke.rotation.z = -rAngle;
      group.add(bSpoke);
    }

    const trayTopRimGeo = new THREE.TorusGeometry(0.40, 0.009, 10, 32);
    const trayTopRim = new THREE.Mesh(trayTopRimGeo, cageMat);
    trayTopRim.rotation.x = Math.PI / 2;
    trayTopRim.position.y = 0.93;
    group.add(trayTopRim);

    const trayMidRingGeo = new THREE.TorusGeometry(0.35, 0.006, 8, 32);
    const trayMidRing = new THREE.Mesh(trayMidRingGeo, cageMat);
    trayMidRing.rotation.x = Math.PI / 2;
    trayMidRing.position.y = 0.825;
    group.add(trayMidRing);

    const ribCount = 12;
    for (let i = 0; i < ribCount; i++) {
      const ribAngle = (i / ribCount) * Math.PI * 2;
      const pB = new THREE.Vector3(Math.sin(ribAngle) * 0.30, 0.72, Math.cos(ribAngle) * 0.30);
      const pT = new THREE.Vector3(Math.sin(ribAngle) * 0.40, 0.93, Math.cos(ribAngle) * 0.40);
      const ribLen = pB.distanceTo(pT);

      const ribGeo = new THREE.CylinderGeometry(0.005, 0.005, ribLen, 8);
      const ribMesh = new THREE.Mesh(ribGeo, cageMat);
      ribMesh.position.copy(pB).lerp(pT, 0.5);
      ribMesh.lookAt(pT);
      ribMesh.rotateX(Math.PI / 2);
      group.add(ribMesh);
    }

    // 4. Top Deflector Yellow Band & Crown
    const bandGeo = new THREE.CylinderGeometry(0.37, 0.37, 0.12, 32, 1, true);
    const bandMesh = new THREE.Mesh(bandGeo, bandMat);
    bandMesh.position.y = 1.60;
    bandMesh.castShadow = true;
    group.add(bandMesh);

    const bandTopRingGeo = new THREE.TorusGeometry(0.37, 0.008, 8, 32);
    const bandTopRing = new THREE.Mesh(bandTopRingGeo, bandMat);
    bandTopRing.rotation.x = Math.PI / 2;
    bandTopRing.position.y = 1.66;
    group.add(bandTopRing);

    const bandBotRingGeo = new THREE.TorusGeometry(0.37, 0.008, 8, 32);
    const bandBotRing = new THREE.Mesh(bandBotRingGeo, bandMat);
    bandBotRing.rotation.x = Math.PI / 2;
    bandBotRing.position.y = 1.54;
    group.add(bandBotRing);

    // 5. Chain Connection Hardware
    const topSpokeCount = 6;
    for (let i = 0; i < topSpokeCount; i++) {
      const sAngle = (i / topSpokeCount) * Math.PI * 2;
      const sGeo = new THREE.CylinderGeometry(0.006, 0.006, 0.36, 8);
      const sMesh = new THREE.Mesh(sGeo, metalMat);
      sMesh.position.set(Math.sin(sAngle) * 0.18, 1.54, Math.cos(sAngle) * 0.18);
      sMesh.rotation.x = Math.PI / 2;
      sMesh.rotation.z = -sAngle;
      group.add(sMesh);
    }

    const topOuterRingGeo = new THREE.TorusGeometry(0.30, 0.006, 8, 32);
    const topOuterRing = new THREE.Mesh(topOuterRingGeo, metalMat);
    topOuterRing.rotation.x = Math.PI / 2;
    topOuterRing.position.y = 1.54;
    group.add(topOuterRing);

    const topInnerRingGeo = new THREE.TorusGeometry(0.165, 0.005, 8, 24);
    const topInnerRing = new THREE.Mesh(topInnerRingGeo, metalMat);
    topInnerRing.rotation.x = Math.PI / 2;
    topInnerRing.position.y = 1.54;
    group.add(topInnerRing);

    const collarGeo = new THREE.CylinderGeometry(0.034, 0.034, 0.06, 16);
    const collarMesh = new THREE.Mesh(collarGeo, metalMat);
    collarMesh.position.y = 0.97;
    group.add(collarMesh);

    const botOuterRingGeo = new THREE.TorusGeometry(0.14, 0.0055, 8, 24);
    const botOuterRing = new THREE.Mesh(botOuterRingGeo, metalMat);
    botOuterRing.rotation.x = Math.PI / 2;
    botOuterRing.position.y = 0.97;
    group.add(botOuterRing);

    const botInnerRingGeo = new THREE.TorusGeometry(0.075, 0.0045, 8, 16);
    const botInnerRing = new THREE.Mesh(botInnerRingGeo, metalMat);
    botInnerRing.rotation.x = Math.PI / 2;
    botInnerRing.position.y = 0.99;
    group.add(botInnerRing);

    // 6. Linked Chain Strands
    const linkGeo = new THREE.TorusGeometry(0.015, 0.0045, 8, 16);

    const evalChainPoint = (t, rTop, yTop, rBot, yBot, isInner = false) => {
      const p0Y = yTop;
      const p1Y = yTop - (yTop - yBot) * 0.38;
      const p2Y = yBot + (yTop - yBot) * 0.12;
      const p3Y = yBot;

      const p0R = rTop;
      const p1R = rTop + (isInner ? 0.006 : 0.012);
      const p2R = rTop - (rTop - rBot) * 0.15;
      const p3R = rBot;

      const mt = 1 - t;
      const mt2 = mt * mt;
      const mt3 = mt2 * mt;
      const t2 = t * t;
      const t3 = t2 * t;

      const y = mt3 * p0Y + 3 * mt2 * t * p1Y + 3 * mt * t2 * p2Y + t3 * p3Y;
      const r = mt3 * p0R + 3 * mt2 * t * p1R + 3 * mt * t2 * p2R + t3 * p3R;
      return { r, y };
    };

    const createChainStrand = (angle, rTop, yTop, rBot, yBot, numLinks, isInner = false) => {
      const strandGroup = new THREE.Group();
      strandGroup.name = "chainLink";

      const xTop = Math.sin(angle) * rTop;
      const zTop = Math.cos(angle) * rTop;
      strandGroup.position.set(xTop, yTop, zTop);

      for (let k = 0; k < numLinks; k++) {
        const t = k / (numLinks - 1);
        const { r: curR, y: curY } = evalChainPoint(t, rTop, yTop, rBot, yBot, isInner);
        const curX = Math.sin(angle) * curR;
        const curZ = Math.cos(angle) * curR;

        const tNext = Math.min(1.0, (k + 0.5) / (numLinks - 1));
        const { r: nextR, y: nextY } = evalChainPoint(tNext, rTop, yTop, rBot, yBot, isInner);
        const nextX = Math.sin(angle) * nextR;
        const nextZ = Math.cos(angle) * nextR;

        const localPos = new THREE.Vector3(curX - xTop, curY - yTop, curZ - zTop);
        const localNext = new THREE.Vector3(nextX - xTop, nextY - yTop, nextZ - zTop);
        const dir = localNext.clone().sub(localPos).normalize();

        const linkMesh = new THREE.Mesh(linkGeo, chainMat);
        linkMesh.position.copy(localPos);

        if (dir.lengthSq() > 0.001) {
          linkMesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
        }

        if (k % 2 === 1) {
          linkMesh.rotateY(Math.PI / 2);
        }

        linkMesh.scale.set(0.72, 1.35, 0.72);
        linkMesh.castShadow = true;
        strandGroup.add(linkMesh);
      }

      return strandGroup;
    };

    // Outer Tier Chains (12 strands)
    for (let i = 0; i < 12; i++) {
      const angle = (i / 12) * Math.PI * 2;
      const strand = createChainStrand(angle, 0.30, 1.54, 0.14, 0.97, 11, false);
      group.add(strand);
    }

    // Inner Tier Chains (6 strands)
    for (let i = 0; i < 6; i++) {
      const angle = (i / 6) * Math.PI * 2 + Math.PI / 6;
      const strand = createChainStrand(angle, 0.165, 1.54, 0.075, 0.99, 9, true);
      group.add(strand);
    }

    return group;
  };

  // Helper: Create High-Definition Procedural Putter Disc Texture
  const createDiscTexture = () => {
    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext("2d");

    ctx.fillStyle = "#f97316";
    ctx.beginPath();
    ctx.arc(256, 256, 254, 0, Math.PI * 2);
    ctx.fill();

    const grad = ctx.createRadialGradient(256, 256, 20, 256, 256, 252);
    grad.addColorStop(0, "rgba(255, 255, 255, 0.24)");
    grad.addColorStop(0.6, "rgba(255, 255, 255, 0.04)");
    grad.addColorStop(0.88, "rgba(0, 0, 0, 0.08)");
    grad.addColorStop(1.0, "rgba(0, 0, 0, 0.35)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(256, 256, 254, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "rgba(255, 255, 255, 0.16)";
    ctx.lineWidth = 3;
    for (const r of [160, 180, 200, 220]) {
      ctx.beginPath();
      ctx.arc(256, 256, r, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.strokeStyle = "rgba(0, 0, 0, 0.28)";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(256, 256, 246, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = "rgba(255, 255, 255, 0.92)";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(256, 256, 120, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = "rgba(255, 255, 255, 0.95)";
    ctx.font = "bold 36px 'Segoe UI', system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("DISCIS", 256, 236);

    ctx.font = "bold 15px monospace";
    ctx.fillText("PUTT • 2 | 3 | 0 | 1", 256, 276);

    const texture = new THREE.CanvasTexture(canvas);
    texture.generateMipmaps = true;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    return texture;
  };

  // Helper: Build 3D Putter Disc
  const buildDisc3D = () => {
    const group = new THREE.Group();

    const discGeo = new THREE.CylinderGeometry(0.125, 0.128, 0.016, 64);
    const texture = createDiscTexture();

    const rimMat = new THREE.MeshStandardMaterial({
      color: 0xdd5000,
      roughness: 0.35,
      metalness: 0.12
    });

    const topMat = new THREE.MeshStandardMaterial({
      map: texture,
      roughness: 0.30,
      metalness: 0.14
    });

    const bottomMat = new THREE.MeshStandardMaterial({
      color: 0xc43e00,
      roughness: 0.45,
      metalness: 0.1
    });

    const discMesh = new THREE.Mesh(discGeo, [rimMat, topMat, bottomMat]);
    discMesh.castShadow = true;
    discMesh.receiveShadow = true;
    group.add(discMesh);

    const bevelMat = new THREE.MeshStandardMaterial({
      color: 0xee5800,
      roughness: 0.32,
      metalness: 0.12
    });

    const topBevelGeo = new THREE.TorusGeometry(0.1245, 0.0028, 16, 64);
    const topBevel = new THREE.Mesh(topBevelGeo, bevelMat);
    topBevel.rotation.x = Math.PI / 2;
    topBevel.position.y = 0.0062;
    topBevel.castShadow = true;
    group.add(topBevel);

    const bottomBevelGeo = new THREE.TorusGeometry(0.1265, 0.0024, 16, 64);
    const bottomBevel = new THREE.Mesh(bottomBevelGeo, bevelMat);
    bottomBevel.rotation.x = Math.PI / 2;
    bottomBevel.position.y = -0.0062;
    group.add(bottomBevel);

    return group;
  };

  // Helper: Build 3D Wind Floating Streamers
  const buildWindStreamers3D = (scene) => {
    const group = new THREE.Group();
    const count = 16;

    const geo = new THREE.CylinderGeometry(0.003, 0.012, 2.0, 6);
    geo.rotateX(-Math.PI / 2);

    const mat = new THREE.MeshBasicMaterial({
      color: 0xbae6fd,
      transparent: true,
      opacity: 0.20,
      depthWrite: false
    });

    const wisps = [];

    for (let i = 0; i < count; i++) {
      const mesh = new THREE.Mesh(geo, mat);
      const x = (Math.random() - 0.5) * 11;
      const y = 0.4 + Math.random() * 2.2;
      const z = 1.0 - Math.random() * 16;
      mesh.position.set(x, y, z);
      mesh.scale.set(1, 1, 0.8 + Math.random() * 0.5);
      group.add(mesh);
      wisps.push(mesh);
    }

    group.userData = { wisps };
    scene.add(group);
    return group;
  };

  // Helper: Update 3D Wind Streamers Position & Direction
  const updateWindParticles3D = (group, curWind, dt) => {
    if (!group || !curWind || !group.userData?.wisps) return;
    const wisps = group.userData.wisps;

    const rad = ((curWind.angleDeg || 0) * Math.PI) / 180;
    const dirX = Math.sin(rad);
    const dirZ = -Math.cos(rad);
    const yawAngle = Math.atan2(-dirX, -dirZ);

    const speed = Math.max(1.2, curWind.speed || 3.0);
    const moveX = dirX * speed * 0.7 * dt;
    const moveZ = dirZ * speed * 0.7 * dt;

    wisps.forEach((mesh) => {
      mesh.rotation.set(0, yawAngle, 0);
      mesh.position.x += moveX;
      mesh.position.z += moveZ;

      if (mesh.position.x > 6.5) mesh.position.x -= 13.0;
      else if (mesh.position.x < -6.5) mesh.position.x += 13.0;

      if (mesh.position.z < -16.5) mesh.position.z += 18.5;
      else if (mesh.position.z > 2.0) mesh.position.z -= 18.5;
    });
  };

  // 3D Aerodynamics & Flight Physics
  const updatePhysics3D = (dt, curWind = windRef.current) => {
    const eng = engineRef.current;
    if (!eng || (eng.state !== "flying" && eng.state !== "chains")) return;

    const p = eng.physics;
    const disc = eng.discMesh;
    const bPos = eng.basketPos;

    // Animate Chain vibration upon hit
    if (eng.chainShakeTime > 0) {
      eng.chainShakeTime -= dt * 2.2;
      const decay = Math.max(0, eng.chainShakeTime);
      const shakeAngle = Math.sin(decay * 26) * (decay * 0.16);
      eng.chainsMeshes.forEach((cm, i) => {
        const phase = i * 0.5;
        cm.rotation.z = Math.sin(decay * 24 + phase) * shakeAngle;
        cm.rotation.x = Math.cos(decay * 20 + phase) * (shakeAngle * 0.6);
      });
    } else if (eng.chainsMeshes) {
      eng.chainsMeshes.forEach((cm) => {
        if (cm.rotation.x !== 0 || cm.rotation.z !== 0) {
          cm.rotation.set(0, 0, 0);
        }
      });
    }

    if (eng.state === "flying") {
      const absVz = Math.abs(p.vel.z);

      // 1. Dynamic Frisbee Tilt Evolution
      const powerStability = Math.max(0.12, 1.45 - (p.power || 1.0) * 0.9);
      const maxTiltAllowed = Math.min(24.0, Math.abs(p.initialTiltDeg) + 8.0 * powerStability);

      if (Math.abs(p.initialTiltDeg) > 2.0) {
        const tiltRate = Math.sign(p.initialTiltDeg) * (4.5 + Math.abs(p.initialTiltDeg) * 0.25) * powerStability;
        p.tiltDeg += tiltRate * dt;
        if (Math.abs(p.tiltDeg) > maxTiltAllowed) {
          p.tiltDeg = Math.sign(p.tiltDeg) * maxTiltAllowed;
        }
      } else {
        if ((p.power || 1.0) < 0.9 && p.pos.z < bPos.z * 0.75) {
          p.tiltDeg = Math.max(-3.5, p.tiltDeg - 3.0 * dt);
        } else {
          p.tiltDeg = 0;
        }
      }

      const rollRad = (p.tiltDeg * Math.PI) / 180;

      // 2. Aerodynamic Lift & Vertical Sine Arc
      let liftAcc = 1.95 * Math.cos(rollRad) * Math.min(1.2, absVz / 4.2);
      if (curWind.z > 0) {
        liftAcc -= (curWind.z || 0) * 0.08;
      } else if (curWind.z < 0) {
        liftAcc += Math.abs(curWind.z || 0) * 0.08;
      }

      const gravAcc = -3.2;
      p.vel.y += (gravAcc + liftAcc) * dt;

      // 3. Lateral Curvature
      const curveForce = Math.sin(rollRad) * 2.2 * (absVz / 4.2);
      const windLateral = (curWind.x || 0) * 0.22;
      p.vel.x += (curveForce + windLateral) * dt;

      // 4. Forward Air Drag
      p.vel.z += -p.vel.z * 0.025 * dt;

      // Update 3D Position
      p.pos.x += p.vel.x * dt;
      p.pos.y += p.vel.y * dt;
      p.pos.z += p.vel.z * dt;

      disc.position.copy(p.pos);
      disc.rotation.set(0, 0, -rollRad);

      // 5. 3D Target Collision Detection (Basket Zone)
      const distToBasketZ = Math.abs(p.pos.z - bPos.z);
      if (distToBasketZ <= 0.45) {
        const dx = Math.abs(p.pos.x - bPos.x);
        const dy = p.pos.y;

        // Condition A: Chains Catch! (Center hit)
        if (dx <= 0.40 && dy >= 0.82 && dy <= 1.54) {
          eng.state = "chains";
          eng.chainShakeTime = 1.0;
          p.vel.set(0, -0.9, 0);
          handlePuttSuccess("CHAINS", t("chainsMadePutt", "Made (Chains)"));
          return;
        }

        // Condition B: Tray / Cage Hit (Ricochet Miss)
        if (dx <= 0.42 && dy >= 0.65 && dy < 0.82) {
          eng.state = "missed";
          eng.chainShakeTime = 0.3;
          p.vel.set(p.pos.x > 0 ? 1.2 : -1.2, 0.9, p.vel.z * -0.25);
          handlePuttMiss("TRAY", t("trayClankMiss", "Miss: Tray"));
          return;
        }

        // Condition C: Top Deflector Yellow Band Hit (Ricochet)
        if (dx <= 0.42 && dy > 1.54 && dy <= 1.68) {
          eng.state = "missed";
          eng.chainShakeTime = 0.4;
          p.vel.set(p.pos.x > 0 ? 1.4 : -1.4, 1.2, p.vel.z * -0.2);
          handlePuttMiss("BAND", t("bandClankMiss", "Miss (Top band)"));
          return;
        }
      }

      // Check Ground Hit / Miss Past Basket
      if (p.pos.y <= 0.04) {
        p.pos.y = 0.04;
        disc.position.y = 0.04;
        eng.state = "missed";
        if (p.pos.z > 0.0) {
          handlePuttMiss("PLOP", t("plopMiss", "Miss (Low power)"));
        } else if (p.pos.z > bPos.z + 0.6) {
          handlePuttMiss("SHORT", t("shortMiss", "Miss (Short)"));
        } else {
          handlePuttMiss("GROUND", t("groundMiss", "Miss (Ground)"));
        }
      } else if (p.pos.z < bPos.z - 3.2) {
        eng.state = "missed";
        handlePuttMiss("LONG", t("longMiss", "Miss (Long)"));
      }
    } else if (eng.state === "chains") {
      p.pos.y += p.vel.y * dt;
      if (p.pos.y <= 0.74) {
        p.pos.y = 0.74;
        p.vel.set(0, 0, 0);
        eng.state = "dropped";
      }
      disc.position.copy(p.pos);
    }
  };

  const handlePuttSuccess = (type, message) => {
    setFlightStatus("result");
    setResultBanner({ success: true, type, message });
    if (onPuttResult) {
      setTimeout(() => {
        onPuttResult({ success: true, type, message });
        resetDiscToTee();
      }, 1200);
    }
  };

  const handlePuttMiss = (type, message) => {
    setFlightStatus("result");
    setResultBanner({ success: false, type, message });
    if (onPuttResult) {
      setTimeout(() => {
        onPuttResult({ success: false, type, message });
      }, 1100);
    }
  };

  // Real-Time Gesture Drag & Curvature Tracking
  const handlePointerDown = (e) => {
    if (engineRef.current.state !== "ready") return;
    const overlay = dragOverlayRef.current;
    if (!overlay) return;

    try {
      e.target.setPointerCapture(e.pointerId);
    } catch (err) {}

    const rect = overlay.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    dragRef.current = {
      isDragging: true,
      trail: [{ x, y, time: performance.now() }],
      tiltDeg: 0,
      currentPos: { x, y }
    };
    setTiltFeedback(0);
    drawDraglineOnOverlay();
  };

  const handlePointerMove = (e) => {
    if (!dragRef.current.isDragging) return;
    const overlay = dragOverlayRef.current;
    if (!overlay) return;
    const rect = overlay.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const now = performance.now();

    const trail = dragRef.current.trail;
    trail.push({ x, y, time: now });

    if (trail.length > 24) {
      trail.shift();
    }

    if (trail.length >= 4) {
      const p0 = trail[0];
      const pN = trail[trail.length - 1];
      const dx = pN.x - p0.x;
      const dy = pN.y - p0.y;
      const lineLen = Math.sqrt(dx * dx + dy * dy);

      if (lineLen > 25) {
        let totalDev = 0;
        const midPoints = trail.slice(1, trail.length - 1);
        midPoints.forEach((pt) => {
          const dev = (dy * pt.x - dx * pt.y + pN.x * p0.y - pN.y * p0.x) / lineLen;
          totalDev += dev;
        });
        const avgDev = totalDev / midPoints.length;

        const calcTilt = Math.max(-20, Math.min(20, avgDev * 0.95));
        dragRef.current.tiltDeg = calcTilt;
        setTiltFeedback(Math.round(calcTilt));

        if (engineRef.current.discMesh) {
          const previewRoll = -(calcTilt * Math.PI) / 180;
          engineRef.current.discMesh.rotation.set(0, 0, previewRoll);
        }
      }
    }

    dragRef.current.currentPos = { x, y };
    drawDraglineOnOverlay();
  };

  const handlePointerUp = (e) => {
    if (!dragRef.current.isDragging) return;
    try {
      e.target.releasePointerCapture(e.pointerId);
    } catch (err) {}
    dragRef.current.isDragging = false;
    const trail = dragRef.current.trail;
    clearDraglineOverlay();

    if (trail.length < 2) {
      resetDiscToTee();
      return;
    }

    const pFirst = trail[0];
    const pEnd = trail[trail.length - 1];
    const totalDy = pFirst.y - pEnd.y;
    const totalDx = pEnd.x - pFirst.x;

    const pStartRecent = trail[Math.max(0, trail.length - 5)];
    const dtRecent = Math.max(0.015, (pEnd.time - pStartRecent.time) / 1000);
    const dyRecent = pStartRecent.y - pEnd.y;
    const swipeSpeed = dyRecent / dtRecent;

    const finalTilt = dragRef.current.tiltDeg;
    const eng = engineRef.current;

    // Minimum Force Threshold
    if (totalDy < 30 || swipeSpeed < 180) {
      eng.physics.pos.set(0, 0.72, 1.2);
      eng.physics.vel.set(totalDx * 0.005, 0.25, -1.2);
      eng.physics.tiltDeg = finalTilt;
      eng.physics.initialTiltDeg = finalTilt;
      eng.physics.power = 0.5;
      eng.physics.spinRate = 0;
      eng.state = "flying";
      setFlightStatus("flying");
      return;
    }

    // Normal Throw Power Scaling
    const basePower = Math.max(0.5, Math.min(1.4, (swipeSpeed / 550) * 0.8 + (totalDy / 240) * 0.4));
    const distScale = Math.sqrt(distanceMetersRef.current / 8.0);
    const forwardSpeedMps = (3.0 + basePower * 2.2) * distScale;
    const lateralAimRatio = Math.max(-0.6, Math.min(0.6, totalDx / Math.max(40, totalDy)));
    const lateralSpeedMps = lateralAimRatio * forwardSpeedMps * 0.55;
    const upwardSpeedMps = 0.95 + (1.0 - Math.min(1.2, basePower)) * 0.35;

    eng.physics.pos.set(0, 0.72, 1.2);
    eng.physics.vel.set(lateralSpeedMps, upwardSpeedMps, -forwardSpeedMps);
    eng.physics.tiltDeg = finalTilt;
    eng.physics.initialTiltDeg = finalTilt;
    eng.physics.power = basePower;
    eng.physics.spinRate = 0;

    eng.state = "flying";
    setFlightStatus("flying");
  };

  // Draw Glowing Spline Dragline
  const drawDraglineOnOverlay = () => {
    const canvas = dragOverlayRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const drag = dragRef.current;
    if (!drag.isDragging || drag.trail.length < 2) return;
    const pts = drag.trail;

    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    const strokeColor =
      drag.tiltDeg < -6 ? "#38bdf8" : drag.tiltDeg > 6 ? "#f43f5e" : "#f97316";

    ctx.shadowColor = strokeColor;
    ctx.shadowBlur = 8;
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);

    for (let i = 1; i < pts.length; i++) {
      const xc = (pts[i - 1].x + pts[i].x) / 2;
      const yc = (pts[i - 1].y + pts[i].y) / 2;
      ctx.quadraticCurveTo(pts[i - 1].x, pts[i - 1].y, xc, yc);
    }
    ctx.lineTo(pts[pts.length - 1].x, pts[pts.length - 1].y);
    ctx.stroke();

    ctx.fillStyle = "rgba(255, 255, 255, 0.7)";
    ctx.shadowBlur = 0;
    ctx.beginPath();
    ctx.arc(pts[0].x, pts[0].y, 3.5, 0, Math.PI * 2);
    ctx.fill();

    const head = pts[pts.length - 1];
    ctx.fillStyle = strokeColor;
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.arc(head.x, head.y, 6.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  };

  return (
    <div className="putting-canvas-container">
      {/* Three.js WebGL 3D Mount */}
      <div ref={mountRef} className="putting-three-mount" />

      {/* 2D Gesture & Dragline Overlay */}
      <canvas
        ref={dragOverlayRef}
        className="putting-drag-overlay"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={() => resetDiscToTee()}
      />

      {/* Tilt Angle Live Indicator */}
      {dragRef.current.isDragging && (
        <div className="putting-tilt-indicator">
          <span className={`tilt-badge ${tiltFeedback < -6 ? "hyzer" : tiltFeedback > 6 ? "anhyzer" : "flat"}`}>
            {tiltFeedback < -6
              ? `◨ ${t("hyzer", "Hyzer")} (${Math.abs(tiltFeedback)}°)`
              : tiltFeedback > 6
              ? `◧ ${t("anhyzer", "Anhyzer")} (${tiltFeedback}°)`
              : `▬ ${t("flatPutt", "Flat / Straight")}`}
          </span>
        </div>
      )}

      {/* Result Outcome Toast Banner */}
      {resultBanner && (
        <div className={`putting-result-banner ${resultBanner.success ? "success" : "miss"}`}>
          <span className="banner-title">
            {resultBanner.success ? `✓ ${resultBanner.message}` : `✕ ${resultBanner.message}`}
          </span>
        </div>
      )}

      {/* Ready Swipe Hint Prompt */}
      {!hasMadePutt && flightStatus === "ready" && !dragRef.current.isDragging && (
        <div className="putting-swipe-hint">
          <span className="swipe-arrow-anim">↑</span>
          <span>{t("swipeToPuttHint", "Swipe up to putt • Curve gesture for Hyzer / Anhyzer")}</span>
        </div>
      )}
    </div>
  );
}
