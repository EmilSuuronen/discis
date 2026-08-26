import React, { useRef, useEffect, useState, useCallback } from "react";
import * as THREE from "three";

/**
 * High-Performance WebGL 3D Disc Golf Putting Engine (Three.js)
 * Features:
 * - Full 3D perspective camera with realistic depth and lighting
 * - 3D Disc Golf Basket with Top Band, Double Chains, Tray, and Stand
 * - 3D Aerodynamic Disc Flight (Lift, Drag, Hyzer/Anhyzer Curvature & Fade)
 * - 3D Dynamic Wind particles & wind vector simulation
 * - Real-time gesture dragline showing stroke curvature
 * - Chain rattle & collision detection in 3D space
 */
export default function PuttingCanvas3D({
  wind = { speed: 4, angleDeg: 45, x: 2.8, z: 2.8 },
  distanceMeters = 8.0,
  resetKey = 0,
  onPuttResult,
  streak = 0,
  hasMadePutt = false,
  t = (k, d) => d || k
}) {
  const mountRef = useRef(null);
  const dragOverlayRef = useRef(null);
  const windRef = useRef(wind);
  const distanceMetersRef = useRef(distanceMeters);

  useEffect(() => {
    windRef.current = wind;
  }, [wind]);

  useEffect(() => {
    distanceMetersRef.current = distanceMeters;
  }, [distanceMeters]);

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
    windParticles: null,
    chainsMeshes: [],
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
      eng.discMesh.rotation.set(0, 0, 0); // Completely flat horizontal (no forward nose tilt)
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
    resetDiscToTee();
  }, [distanceMeters, resetDiscToTee]);

  // Trigger reset whenever resetKey changes
  useEffect(() => {
    resetDiscToTee();
  }, [resetKey, resetDiscToTee]);

  // Main Three.js Scene Setup & Render Loop
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth || 640;
    const height = container.clientHeight || 560;

    // 1. Scene & Camera
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0e1713);
    scene.fog = new THREE.FogExp2(0x0e1713, 0.035);

    const camera = new THREE.PerspectiveCamera(48, width / height, 0.1, 80);
    // Position camera behind and above the disc looking down the fairway
    camera.position.set(0, 1.38, 2.7);
    camera.lookAt(0, 1.15, -distanceMeters);

    // 2. WebGL Renderer
    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    // 3. Lighting
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.85);
    scene.add(ambientLight);

    const sunLight = new THREE.DirectionalLight(0xfffaed, 1.8);
    sunLight.position.set(6, 14, 8);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.width = 1024;
    sunLight.shadow.mapSize.height = 1024;
    sunLight.shadow.camera.near = 0.5;
    sunLight.shadow.camera.far = 35;
    sunLight.shadow.camera.left = -6;
    sunLight.shadow.camera.right = 6;
    sunLight.shadow.camera.top = 6;
    sunLight.shadow.camera.bottom = -15;
    scene.add(sunLight);

    const hemiLight = new THREE.HemisphereLight(0x708595, 0x16241a, 0.6);
    scene.add(hemiLight);

    // 4. Fairway Ground & Distance Circles
    const groundGeo = new THREE.PlaneGeometry(24, 40);
    const groundMat = new THREE.MeshStandardMaterial({
      color: 0x142018,
      roughness: 0.9,
      metalness: 0.05
    });
    const groundMesh = new THREE.Mesh(groundGeo, groundMat);
    groundMesh.rotation.x = -Math.PI / 2;
    groundMesh.position.set(0, 0, -10);
    groundMesh.receiveShadow = true;
    scene.add(groundMesh);

    // Center Aiming Guide Line
    const lineGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, 0.005, 1.8),
      new THREE.Vector3(0, 0.005, -20)
    ]);
    const lineMat = new THREE.LineDashedMaterial({
      color: 0xf97316,
      dashSize: 0.4,
      gapSize: 0.4,
      opacity: 0.25,
      transparent: true
    });
    const fairwayLine = new THREE.Line(lineGeo, lineMat);
    fairwayLine.computeLineDistances();
    scene.add(fairwayLine);

    // Distance Rings (4m, 6m, 8m, 10m, 12m)
    [4, 6, 8, 10, 12].forEach((dist) => {
      const ringGeo = new THREE.RingGeometry(1.6, 1.63, 48);
      const ringMat = new THREE.MeshBasicMaterial({
        color: dist === Math.round(distanceMeters) ? 0xf97316 : 0x3a4f40,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: dist === Math.round(distanceMeters) ? 0.65 : 0.25
      });
      const ringMesh = new THREE.Mesh(ringGeo, ringMat);
      ringMesh.rotation.x = -Math.PI / 2;
      ringMesh.position.set(0, 0.008, -dist);
      scene.add(ringMesh);
    });

    // 5. Build 3D Disc Golf Basket
    const basketGroup = buildBasket3D();
    basketGroup.position.set(0, 0, -distanceMeters);
    scene.add(basketGroup);

    // Collect chain meshes for hit vibration
    const chainsMeshes = [];
    basketGroup.traverse((child) => {
      if (child.name === "chainLink") {
        chainsMeshes.push(child);
      }
    });

    // 6. Build 3D Putter Disc
    const discMesh = buildDisc3D();
    discMesh.position.set(0, 0.72, 1.2);
    discMesh.rotation.set(0.12, 0, 0);
    scene.add(discMesh);

    // 7. 3D Wind Floating Streamers / Particles
    const windParticles = buildWindStreamers3D(scene);

    // Save references
    engineRef.current = {
      scene,
      camera,
      renderer,
      basketGroup,
      discMesh,
      windParticles,
      chainsMeshes,
      state: "ready",
      physics: {
        pos: new THREE.Vector3(0, 0.72, 1.2),
        vel: new THREE.Vector3(0, 0, 0),
        rot: new THREE.Euler(0, 0, 0, "YXZ"),
        tiltDeg: 0,
        spinRate: 0
      },
      basketPos: new THREE.Vector3(0, 0, -distanceMeters),
      chainShakeTime: 0
    };

    // Sync Canvas & Renderer Dimensions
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

    // 8. Main 60 FPS Animation & Physics Loop
    let animationFrameId;
    let lastTime = performance.now();

    const animate = (now) => {
      const dtMs = Math.min(32, now - lastTime);
      const dt = dtMs / 1000;
      lastTime = now;

      const curWind = windRef.current;

      // Update 3D Wind Particles
      updateWindParticles3D(windParticles, curWind, dt);

      // Update 3D Disc Physics
      updatePhysics3D(dt, curWind);

      // Render 3D Scene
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
      renderer.dispose();
    };
  }, []);

  // Helper: Build High-Fidelity 3D Disc Golf Basket with Linked Chains & Physical Hardware Connections
  const buildBasket3D = () => {
    const group = new THREE.Group();

    // Materials
    const metalMat = new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      metalness: 0.82,
      roughness: 0.28
    });

    const bandMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15, // High-visibility tournament yellow band
      roughness: 0.32,
      metalness: 0.15
    });

    const cageMat = new THREE.MeshStandardMaterial({
      color: 0x64748b,
      metalness: 0.78,
      roughness: 0.32
    });

    const chainMat = new THREE.MeshStandardMaterial({
      color: 0xd8dee9, // Galvanized stainless steel chains
      metalness: 0.88,
      roughness: 0.22
    });

    // 1. Center Pole (Solid structural spine)
    const poleGeo = new THREE.CylinderGeometry(0.026, 0.026, 1.70, 20);
    const poleMesh = new THREE.Mesh(poleGeo, metalMat);
    poleMesh.position.y = 0.85;
    poleMesh.castShadow = true;
    group.add(poleMesh);

    // Pole Top Cap
    const capGeo = new THREE.CylinderGeometry(0.030, 0.030, 0.035, 16);
    const capMesh = new THREE.Mesh(capGeo, metalMat);
    capMesh.position.y = 1.69;
    group.add(capMesh);

    // 2. Base Stand (Weighted Ground Ring & 4 Welded Base Spokes)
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

    // 3. Basket Tray / Cage Assembly (Target Zone with Ribs & Gusset Struts)
    // 3a. Under-Tray Diagonal Support Gusset Struts (Connecting pole at y=0.60 to tray base at y=0.72)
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

    // 3b. Tray Bottom Ring & Bottom Radial Wire Grid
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

    // 3c. Tray Top Outer Rim Ring & Middle Reinforcement Ring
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

    // 3d. Tray Vertical Cage Wire Ribs (12 sturdy connecting ribs from bottom ring to top rim)
    const ribCount = 12;
    for (let i = 0; i < ribCount; i++) {
      const ribAngle = (i / ribCount) * Math.PI * 2;
      const rBot = 0.30;
      const rTop = 0.40;
      const yBot = 0.72;
      const yTop = 0.93;

      const pB = new THREE.Vector3(Math.sin(ribAngle) * rBot, yBot, Math.cos(ribAngle) * rBot);
      const pT = new THREE.Vector3(Math.sin(ribAngle) * rTop, yTop, Math.cos(ribAngle) * rTop);
      const ribLen = pB.distanceTo(pT);

      const ribGeo = new THREE.CylinderGeometry(0.005, 0.005, ribLen, 8);
      const ribMesh = new THREE.Mesh(ribGeo, cageMat);
      ribMesh.position.copy(pB).lerp(pT, 0.5);
      ribMesh.lookAt(pT);
      ribMesh.rotateX(Math.PI / 2);
      group.add(ribMesh);
    }

    // 4. Top Deflector Yellow Band & Crown Assembly
    const bandHeight = 0.12;
    const bandGeo = new THREE.CylinderGeometry(0.37, 0.37, bandHeight, 32, 1, true);
    const bandMesh = new THREE.Mesh(bandGeo, bandMat);
    bandMesh.position.y = 1.60;
    bandMesh.castShadow = true;
    group.add(bandMesh);

    // Top Crown Rim Rings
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

    // 5. Chain Connection Hardware (Spokes, Hanging Rings & Bottom Collector Collar)
    // 5a. Top Structural Spokes (Connecting Pole to Top Chain Rings and Deflector Band)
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

    // 5b. Top Chain Support Rings (Anchoring top of outer and inner chain tiers)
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

    // 5c. Bottom Chain Collector Assembly (Collar, Collector Rings & Spokes on Pole)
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

    for (let i = 0; i < 4; i++) {
      const cAngle = (i / 4) * Math.PI * 2;
      const cSpokeGeo = new THREE.CylinderGeometry(0.005, 0.005, 0.13, 6);
      const cSpoke = new THREE.Mesh(cSpokeGeo, metalMat);
      cSpoke.position.set(Math.sin(cAngle) * 0.07, 0.97, Math.cos(cAngle) * 0.07);
      cSpoke.rotation.x = Math.PI / 2;
      cSpoke.rotation.z = -cAngle;
      group.add(cSpoke);
    }

    // 6. Linked Chain Strands (Interlocking Torus Links with Authentic J-Curve & Rounded Base)
    const linkGeo = new THREE.TorusGeometry(0.015, 0.0045, 8, 16);

    // J-Curve profile helper: vertical upper hang with slight outward belly, swooping smoothly into rounded bottom
    const evalChainPoint = (t, rTop, yTop, rBot, yBot, isInner = false) => {
      const p0Y = yTop;
      const p1Y = yTop - (yTop - yBot) * 0.38;
      const p2Y = yBot + (yTop - yBot) * 0.12;
      const p3Y = yBot;

      const p0R = rTop;
      const p1R = rTop + (isInner ? 0.006 : 0.012); // Natural slight outward fullness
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

        // Alternating 90° interlocking links
        if (k % 2 === 1) {
          linkMesh.rotateY(Math.PI / 2);
        }

        linkMesh.scale.set(0.72, 1.35, 0.72);
        linkMesh.castShadow = true;
        strandGroup.add(linkMesh);
      }

      return strandGroup;
    };

    // 6a. Outer Tier Chains (12 interlocking strands)
    const outerCount = 12;
    for (let i = 0; i < outerCount; i++) {
      const angle = (i / outerCount) * Math.PI * 2;
      const strand = createChainStrand(angle, 0.30, 1.54, 0.14, 0.97, 11, false);
      group.add(strand);
    }

    // 6b. Inner Tier Chains (6 interlocking strands)
    const innerCount = 6;
    for (let i = 0; i < innerCount; i++) {
      const angle = (i / innerCount) * Math.PI * 2 + Math.PI / innerCount;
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

    // Base: Vibrant tournament disc golf orange
    ctx.fillStyle = "#f97316";
    ctx.beginPath();
    ctx.arc(256, 256, 254, 0, Math.PI * 2);
    ctx.fill();

    // Subtle radial light gradient
    const grad = ctx.createRadialGradient(256, 256, 20, 256, 256, 252);
    grad.addColorStop(0, "rgba(255, 255, 255, 0.24)");
    grad.addColorStop(0.6, "rgba(255, 255, 255, 0.04)");
    grad.addColorStop(0.88, "rgba(0, 0, 0, 0.08)");
    grad.addColorStop(1.0, "rgba(0, 0, 0, 0.35)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(256, 256, 254, 0, Math.PI * 2);
    ctx.fill();

    // Concentric tactile flight grip rings
    ctx.strokeStyle = "rgba(255, 255, 255, 0.16)";
    ctx.lineWidth = 3;
    for (const r of [160, 180, 200, 220]) {
      ctx.beginPath();
      ctx.arc(256, 256, r, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Outer Beveled Rim Accent
    ctx.strokeStyle = "rgba(0, 0, 0, 0.28)";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(256, 256, 246, 0, Math.PI * 2);
    ctx.stroke();

    // Metallic Foil Stamp Ring
    ctx.strokeStyle = "rgba(255, 255, 255, 0.92)";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(256, 256, 120, 0, Math.PI * 2);
    ctx.stroke();

    // Foil Stamp Logo & Text
    ctx.fillStyle = "rgba(255, 255, 255, 0.95)";
    ctx.font = "bold 36px 'Segoe UI', system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("DISCIS", 256, 236);

    ctx.font = "bold 15px monospace";
    ctx.letterSpacing = "2px";
    ctx.fillText("PUTT • 2 | 3 | 0 | 1", 256, 276);

    const texture = new THREE.CanvasTexture(canvas);
    texture.generateMipmaps = true;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    return texture;
  };

  // Helper: Build 3D Putter Disc with Realistic Rounded Bevels & Flatter Aerodynamic Body
  const buildDisc3D = () => {
    const group = new THREE.Group();

    // 1. Core Disc Body: Slightly flatter putter height (1.6cm) with subtle aerodynamic bevel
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

    // 2. Smooth Rounded Rim Bevels (Torus): Blends top/bottom edges into smooth curved contours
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

  // Helper: Build 3D Wind Floating Wisps (Sleek, Streamlined Air Streaks)
  const buildWindStreamers3D = (scene) => {
    const group = new THREE.Group();
    const count = 16;

    // Slender tapered air streak: 2.0m long, sleek
    const geo = new THREE.CylinderGeometry(0.003, 0.012, 2.0, 6);
    // Rotate -90deg so leading tip (0.003) points along -Z (into fairway) and tail is at +Z
    geo.rotateX(-Math.PI / 2);

    const mat = new THREE.MeshBasicMaterial({
      color: 0xbae6fd, // Clean sky blue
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

  // Helper: Update 3D Wind Streamers Position & Dynamic Direction
  const updateWindParticles3D = (group, curWind, dt) => {
    if (!group || !curWind || !group.userData?.wisps) return;
    const wisps = group.userData.wisps;

    // In 3D coordinate system:
    // angleDeg: 0° = Tailwind (along -Z, towards basket)
    // 90° = Crosswind Right (along +X)
    // 180° = Headwind (along +Z, towards player)
    // 270° = Crosswind Left (along -X)
    const rad = ((curWind.angleDeg || 0) * Math.PI) / 180;
    const dirX = Math.sin(rad);
    const dirZ = -Math.cos(rad);

    // Yaw angle: rotates baseline forward vector (0, 0, -1) to (dirX, 0, dirZ)
    const yawAngle = Math.atan2(-dirX, -dirZ);

    const speed = Math.max(1.2, curWind.speed || 3.0);
    const moveX = dirX * speed * 0.7 * dt;
    const moveZ = dirZ * speed * 0.7 * dt;

    wisps.forEach((mesh) => {
      mesh.rotation.set(0, yawAngle, 0);
      mesh.position.x += moveX;
      mesh.position.z += moveZ;

      // Wrap around bounds seamlessly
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

      // 1. Dynamic Frisbee Tilt Evolution:
      // Powerful shots hold their line with high gyroscopic stability.
      // Low-power shots tilt more. Straight shots stay flat.
      const powerStability = Math.max(0.12, 1.45 - (p.power || 1.0) * 0.9);
      const maxTiltAllowed = Math.min(24.0, Math.abs(p.initialTiltDeg) + 8.0 * powerStability);

      if (Math.abs(p.initialTiltDeg) > 2.0) {
        // Controlled tilt evolution proportional to power stability
        const tiltRate = Math.sign(p.initialTiltDeg) * (4.5 + Math.abs(p.initialTiltDeg) * 0.25) * powerStability;
        p.tiltDeg += tiltRate * dt;
        if (Math.abs(p.tiltDeg) > maxTiltAllowed) {
          p.tiltDeg = Math.sign(p.tiltDeg) * maxTiltAllowed;
        }
      } else {
        // Straight shot: Powerful shots stay 0.0° (laser flat). Low power shots have tiny subtle fade near basket
        if ((p.power || 1.0) < 0.9 && p.pos.z < bPos.z * 0.75) {
          p.tiltDeg = Math.max(-3.5, p.tiltDeg - 3.0 * dt);
        } else {
          p.tiltDeg = 0;
        }
      }

      const rollRad = (p.tiltDeg * Math.PI) / 180;

      // 2. Aerodynamic Lift & Vertical Sine Arc:
      let liftAcc = 1.95 * Math.cos(rollRad) * Math.min(1.2, absVz / 4.2);

      // Headwind increases lift; Tailwind reduces lift
      if (curWind.z > 0) {
        liftAcc -= (curWind.z || 0) * 0.08; // Tailwind pushes disc down
      } else if (curWind.z < 0) {
        liftAcc += Math.abs(curWind.z || 0) * 0.08; // Headwind lifts disc
      }

      const gravAcc = -3.2; // Controlled gravity
      // Net vertical acceleration is always negative, guaranteeing ground return
      p.vel.y += (gravAcc + liftAcc) * dt;

      // 3. Lateral Curvature (More tilt = more movement to the direction of it):
      const curveForce = Math.sin(rollRad) * 2.2 * (absVz / 4.2);

      // Sideways wind force
      const windLateral = (curWind.x || 0) * 0.22;

      p.vel.x += (curveForce + windLateral) * dt;

      // 4. Forward Air Drag
      p.vel.z += -p.vel.z * 0.025 * dt;

      // Update 3D Position
      p.pos.x += p.vel.x * dt;
      p.pos.y += p.vel.y * dt;
      p.pos.z += p.vel.z * dt;

      // Update 3D Disc Mesh: Pure left/right bank tilt (no forward pitch)
      disc.position.copy(p.pos);
      disc.rotation.set(0, 0, -rollRad);

      // 5. 3D Target Collision Detection (Basket Target Zone)
      const distToBasketZ = Math.abs(p.pos.z - bPos.z);
      if (distToBasketZ <= 0.45) {
        const dx = Math.abs(p.pos.x - bPos.x);
        const dy = p.pos.y;

        // Condition A: Chains Catch! (Heart of the target)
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
          // Plopped right in front of the tee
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
      // Sinking gently into the basket tray bottom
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
    } catch (err) {
      // safe fallback
    }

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

    // Measure Gesture Curvature: Deviation from straight chord line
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
          // Perpendicular deviation
          const dev = (dy * pt.x - dx * pt.y + pN.x * p0.y - pN.y * p0.x) / lineLen;
          totalDev += dev;
        });
        const avgDev = totalDev / midPoints.length;

        // Curvature to degrees: left curve = Hyzer (negative), right curve = Anhyzer (positive)
        const calcTilt = Math.max(-20, Math.min(20, avgDev * 0.95));
        dragRef.current.tiltDeg = calcTilt;
        setTiltFeedback(Math.round(calcTilt));

        // Tilt the 3D disc smoothly in real time during drag (left/right roll only)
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
    } catch (err) {
      // safe fallback
    }
    dragRef.current.isDragging = false;
    const trail = dragRef.current.trail;
    clearDraglineOverlay();

    if (trail.length < 2) {
      resetDiscToTee();
      return;
    }

    // Calculate release velocity vector
    const pFirst = trail[0];
    const pEnd = trail[trail.length - 1];
    const totalDy = pFirst.y - pEnd.y; // Upward swipe distance
    const totalDx = pEnd.x - pFirst.x; // Lateral swipe deviation

    const pStartRecent = trail[Math.max(0, trail.length - 5)];
    const dtRecent = Math.max(0.015, (pEnd.time - pStartRecent.time) / 1000);
    const dyRecent = pStartRecent.y - pEnd.y;
    const swipeSpeed = dyRecent / dtRecent;

    const finalTilt = dragRef.current.tiltDeg;
    const eng = engineRef.current;

    // 1. Minimum Force Threshold: Very slow or tiny swipe plops to the ground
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

    // 2. Normal Throw Power Scaling:
    // Power factor normalized: 0.6 = soft touch, 1.0 = standard, 1.4 = firm
    const basePower = Math.max(0.5, Math.min(1.4, (swipeSpeed / 550) * 0.8 + (totalDy / 240) * 0.4));

    // Calculate forward speed scaled for the current distance
    const distScale = Math.sqrt(distanceMeters / 8.0);
    const forwardSpeedMps = (3.0 + basePower * 2.2) * distScale;

    // Lateral velocity from swipe aim angle
    const lateralAimRatio = Math.max(-0.6, Math.min(0.6, totalDx / Math.max(40, totalDy)));
    const lateralSpeedMps = lateralAimRatio * forwardSpeedMps * 0.55;

    // Vertical loft: Inverse to power (more force = flatter laser sine, soft touch = higher loft arc)
    const upwardSpeedMps = 0.95 + (1.0 - Math.min(1.2, basePower)) * 0.35;

    // Launch 3D Physics!
    eng.physics.pos.set(0, 0.72, 1.2);
    // vel.z is negative in Three.js (forward towards basket)
    eng.physics.vel.set(lateralSpeedMps, upwardSpeedMps, -forwardSpeedMps);
    eng.physics.tiltDeg = finalTilt;
    eng.physics.initialTiltDeg = finalTilt;
    eng.physics.power = basePower;
    eng.physics.spinRate = 0;

    eng.state = "flying";
    setFlightStatus("flying");
  };

  // Draw Glowing Spline Dragline on 2D Overlay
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

    // Glow color based on curvature
    const strokeColor =
      drag.tiltDeg < -6 ? "#38bdf8" : drag.tiltDeg > 6 ? "#f43f5e" : "#f97316";

    // Shadow glow
    ctx.shadowColor = strokeColor;
    ctx.shadowBlur = 8;

    // Draw smooth trailing curve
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

    // Start anchor dot
    ctx.fillStyle = "rgba(255, 255, 255, 0.7)";
    ctx.shadowBlur = 0;
    ctx.beginPath();
    ctx.arc(pts[0].x, pts[0].y, 3.5, 0, Math.PI * 2);
    ctx.fill();

    // Release pointer tip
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

      {/* Ready Swipe Hint Prompt (Hidden after first successful putt) */}
      {!hasMadePutt && flightStatus === "ready" && !dragRef.current.isDragging && (
        <div className="putting-swipe-hint">
          <span className="swipe-arrow-anim">↑</span>
          <span>{t("swipeToPuttHint", "Swipe up to putt • Curve gesture for Hyzer / Anhyzer")}</span>
        </div>
      )}
    </div>
  );
}
