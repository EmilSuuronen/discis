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
    camera.position.set(0, 1.35, 2.7);
    camera.lookAt(0, 0.9, -distanceMeters);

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

    // Handle Resize
    const handleResize = () => {
      if (!container || !renderer || !camera) return;
      const w = container.clientWidth || 640;
      const h = container.clientHeight || 560;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener("resize", handleResize);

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
      window.removeEventListener("resize", handleResize);
      if (renderer.domElement && renderer.domElement.parentNode) {
        renderer.domElement.parentNode.removeChild(renderer.domElement);
      }
      renderer.dispose();
    };
  }, []);

  // Helper: Build Simple, Pretty 3D Disc Golf Basket
  const buildBasket3D = () => {
    const group = new THREE.Group();

    // Materials
    const metalMat = new THREE.MeshStandardMaterial({
      color: 0x8e9aaf,
      metalness: 0.8,
      roughness: 0.3
    });

    const bandMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15, // Disc golf high-vis yellow band
      roughness: 0.35,
      metalness: 0.15
    });

    const cageMat = new THREE.MeshStandardMaterial({
      color: 0x64748b,
      metalness: 0.7,
      roughness: 0.4
    });

    const chainMat = new THREE.MeshStandardMaterial({
      color: 0xd1d5db,
      metalness: 0.85,
      roughness: 0.25
    });

    // 1. Center Pole
    const poleGeo = new THREE.CylinderGeometry(0.022, 0.022, 1.45, 16);
    const poleMesh = new THREE.Mesh(poleGeo, metalMat);
    poleMesh.position.y = 0.725;
    poleMesh.castShadow = true;
    group.add(poleMesh);

    // 2. Base Stand
    const baseGeo = new THREE.CylinderGeometry(0.26, 0.26, 0.03, 24);
    const baseMesh = new THREE.Mesh(baseGeo, metalMat);
    baseMesh.position.y = 0.015;
    baseMesh.receiveShadow = true;
    group.add(baseMesh);

    // 3. Basket Tray / Cage (Target Zone)
    const trayHeight = 0.22;
    const trayGeo = new THREE.CylinderGeometry(0.35, 0.26, trayHeight, 24, 1, true);
    const trayMesh = new THREE.Mesh(trayGeo, cageMat);
    trayMesh.position.y = 0.73;
    trayMesh.castShadow = true;
    group.add(trayMesh);

    // Tray Bottom Grid
    const trayBottomGeo = new THREE.CircleGeometry(0.26, 24);
    const trayBottomMesh = new THREE.Mesh(trayBottomGeo, cageMat);
    trayBottomMesh.rotation.x = -Math.PI / 2;
    trayBottomMesh.position.y = 0.62;
    group.add(trayBottomMesh);

    // 4. Top Deflector Yellow Band
    const bandHeight = 0.11;
    const bandGeo = new THREE.CylinderGeometry(0.32, 0.32, bandHeight, 24, 1, false);
    const bandMesh = new THREE.Mesh(bandGeo, bandMat);
    bandMesh.position.y = 1.38;
    bandMesh.castShadow = true;
    group.add(bandMesh);

    // Top Cap
    const topCapGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.02, 24);
    const topCapMesh = new THREE.Mesh(topCapGeo, bandMat);
    topCapMesh.position.y = 1.435;
    group.add(topCapMesh);

    // 5. Hanging Chains (Outer and Inner Rings)
    const chainHeight = 0.48;
    const outerChainsCount = 12;
    const innerChainsCount = 6;

    // Outer Chain Ring
    for (let i = 0; i < outerChainsCount; i++) {
      const angle = (i / outerChainsCount) * Math.PI * 2;
      const rTop = 0.26;
      const rBottom = 0.12;

      const chainGeo = new THREE.CylinderGeometry(0.007, 0.007, chainHeight, 6);
      const chainMesh = new THREE.Mesh(chainGeo, chainMat);
      chainMesh.name = "chainLink";
      chainMesh.castShadow = true;

      // Position slanted inwards towards bottom
      const xTop = Math.sin(angle) * rTop;
      const zTop = Math.cos(angle) * rTop;
      const xBottom = Math.sin(angle) * rBottom;
      const zBottom = Math.cos(angle) * rBottom;

      chainMesh.position.set((xTop + xBottom) / 2, 1.08, (zTop + zBottom) / 2);
      chainMesh.lookAt(xBottom, 0.84, zBottom);
      chainMesh.rotateX(Math.PI / 2);
      group.add(chainMesh);
    }

    // Inner Chain Ring
    for (let i = 0; i < innerChainsCount; i++) {
      const angle = (i / innerChainsCount) * Math.PI * 2;
      const r = 0.14;

      const chainGeo = new THREE.CylinderGeometry(0.006, 0.006, chainHeight * 0.9, 6);
      const chainMesh = new THREE.Mesh(chainGeo, chainMat);
      chainMesh.name = "chainLink";
      chainMesh.castShadow = true;

      chainMesh.position.set(Math.sin(angle) * r, 1.09, Math.cos(angle) * r);
      group.add(chainMesh);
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

  // Helper: Build 3D Putter Disc with Realistic Rounded Bevel Profile & Flatter Aerodynamic Body
  const buildDisc3D = () => {
    const group = new THREE.Group();

    // 1. Cross-section profile for authentic rounded putter disc (revolved 360°)
    const points = [
      new THREE.Vector2(0.000, 0.0065),  // center dome top
      new THREE.Vector2(0.040, 0.0062),  // dome plate
      new THREE.Vector2(0.080, 0.0055),  // mid flight plate
      new THREE.Vector2(0.105, 0.0044),  // outer flight plate
      new THREE.Vector2(0.118, 0.0030),  // shoulder curve start
      new THREE.Vector2(0.126, 0.0016),  // upper rounded nose
      new THREE.Vector2(0.129, 0.0000),  // apex of rounded rim nose (smooth round edge)
      new THREE.Vector2(0.126, -0.0018), // lower rounded nose
      new THREE.Vector2(0.120, -0.0032), // bottom bead curve
      new THREE.Vector2(0.112, -0.0036), // bead bottom
      new THREE.Vector2(0.106, -0.0020), // inner rim corner
      new THREE.Vector2(0.104, 0.0022),  // under-flight-plate edge
      new THREE.Vector2(0.075, 0.0030),  // under plate
      new THREE.Vector2(0.035, 0.0034),
      new THREE.Vector2(0.000, 0.0036)   // center under dome
    ];

    const discGeo = new THREE.LatheGeometry(points, 64);

    // Planar top-down UV projection for crisp disc texture and foil stamp mapping
    const pos = discGeo.attributes.position;
    const uv = discGeo.attributes.uv;
    const maxRadius = 0.130;

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const u = x / (2 * maxRadius) + 0.5;
      const v = z / (2 * maxRadius) + 0.5;
      uv.setXY(i, u, v);
    }
    uv.needsUpdate = true;
    discGeo.computeVertexNormals();

    const texture = createDiscTexture();
    const discMat = new THREE.MeshStandardMaterial({
      map: texture,
      roughness: 0.32,
      metalness: 0.14
    });

    const discMesh = new THREE.Mesh(discGeo, discMat);
    discMesh.castShadow = true;
    discMesh.receiveShadow = true;
    group.add(discMesh);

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
      eng.chainShakeTime -= dt * 2.5;
      const shake = Math.sin(eng.chainShakeTime * 28) * (eng.chainShakeTime * 0.04);
      eng.chainsMeshes.forEach((cm, i) => {
        cm.position.x += (i % 2 === 0 ? shake : -shake) * 0.2;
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
      if (distToBasketZ <= 0.40) {
        const dx = Math.abs(p.pos.x - bPos.x);
        const dy = p.pos.y;

        // Condition A: Chains Catch! (Heart of the target)
        if (dx <= 0.36 && dy >= 0.72 && dy <= 1.36) {
          eng.state = "chains";
          eng.chainShakeTime = 1.0;
          p.vel.set(0, -0.9, 0);
          handlePuttSuccess("CHAINS", t("chainsMadePutt", "Made (Chains)"));
          return;
        }

        // Condition B: Direct Tray Drop
        if (dx <= 0.38 && dy >= 0.54 && dy < 0.72) {
          eng.state = "chains";
          eng.chainShakeTime = 0.5;
          p.vel.set(0, -0.6, 0);
          handlePuttSuccess("TRAY", t("trayMadePutt", "Made (Tray)"));
          return;
        }

        // Condition C: Top Deflector Yellow Band Hit (Ricochet)
        if (dx <= 0.38 && dy > 1.36 && dy <= 1.48) {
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
      if (p.pos.y <= 0.64) {
        p.pos.y = 0.64;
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
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const drag = dragRef.current;
    if (!drag.isDragging || drag.trail.length < 2) return;
    const pts = drag.trail;

    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    // Glow color based on curvature
    const strokeColor =
      drag.tiltDeg < -6 ? "#38bdf8" : drag.tiltDeg > 6 ? "#f43f5e" : "var(--accent, #f97316)";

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

    // Release pointer tip
    const head = pts[pts.length - 1];
    ctx.fillStyle = strokeColor;
    ctx.beginPath();
    ctx.arc(head.x, head.y, 7, 0, Math.PI * 2);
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
        width={720}
        height={560}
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
      {flightStatus === "ready" && !dragRef.current.isDragging && (
        <div className="putting-swipe-hint">
          <span className="swipe-arrow-anim">↑</span>
          <span>{t("swipeToPuttHint", "Swipe up to putt • Curve gesture for 3D Hyzer / Anhyzer")}</span>
        </div>
      )}
    </div>
  );
}
