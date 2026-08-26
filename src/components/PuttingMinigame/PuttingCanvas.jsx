import React, { useRef, useEffect, useState, useCallback } from "react";

/**
 * High-performance 2.5D Disc Golf Putting Canvas with Realistic Physics,
 * Dynamic Dragline Curvature (Hyzer/Anhyzer), Aerodynamic Wind, and Chain Collisions.
 */
export default function PuttingCanvas({
  wind = { speed: 4, angleDeg: 45, x: 2.8, z: 2.8 },
  distanceMeters = 8.0,
  resetKey = 0,
  onPuttResult, // callback ({ success: boolean, type: string, message: string })
  streak = 0,
  hasMadePutt = false,
  t = (k, d) => d || k
}) {
  const canvasRef = useRef(null);
  const windRef = useRef(wind);
  const distanceMetersRef = useRef(distanceMeters);

  useEffect(() => {
    windRef.current = wind;
  }, [wind]);

  useEffect(() => {
    distanceMetersRef.current = distanceMeters;
  }, [distanceMeters]);

  // Drag Gesture tracking state (in ref to avoid React render lag in 60fps loop)
  const dragRef = useRef({
    isDragging: false,
    trail: [], // array of { x, y, time }
    tiltDeg: 0, // calculated hyzer (-)/anhyzer (+)
    currentPos: null
  });

  // Physics Simulation state
  const physicsRef = useRef({
    state: "ready", // 'ready' | 'flying' | 'chains' | 'dropped' | 'missed'
    disc: {
      x: 0, // horizontal (m, center=0)
      y: 0.95, // height above ground (m)
      z: 0.0, // distance along fairway towards basket (m)
      vx: 0,
      vy: 0,
      vz: 0,
      tiltDeg: 0, // current bank/tilt angle
      spin: 0,
      roll: 0
    },
    basket: {
      z: distanceMeters,
      x: 0,
      bandY: 1.42,
      chainsTopY: 1.38,
      chainsBottomY: 0.85,
      trayTopY: 0.82,
      trayBottomY: 0.64,
      radius: 0.34
    },
    chainsHitAnimation: 0, // timer for chain shake
    windStreamers: []
  });

  const [tiltFeedback, setTiltFeedback] = useState(0);
  const [dragLinePoints, setDragLinePoints] = useState([]);
  const [flightStatus, setFlightStatus] = useState("ready"); // 'ready' | 'flying' | 'result'
  const [resultBanner, setResultBanner] = useState(null);

  // Initialize wind streamers for visual cues
  useEffect(() => {
    const streamers = [];
    for (let i = 0; i < 24; i++) {
      streamers.push({
        x: Math.random() * 800,
        y: 50 + Math.random() * 450,
        len: 20 + Math.random() * 35,
        speed: 0.7 + Math.random() * 0.8,
        opacity: 0.15 + Math.random() * 0.25
      });
    }
    physicsRef.current.windStreamers = streamers;
    physicsRef.current.basket.z = distanceMeters;
  }, [distanceMeters]);

  // Reset disc to ready position
  const resetDisc = useCallback(() => {
    physicsRef.current.state = "ready";
    physicsRef.current.disc = {
      x: 0,
      y: 0.95,
      z: 0.0,
      vx: 0,
      vy: 0,
      vz: 0,
      tiltDeg: 0,
      spin: 0,
      roll: 0
    };
    physicsRef.current.chainsHitAnimation = 0;
    setFlightStatus("ready");
    setResultBanner(null);
    setDragLinePoints([]);
    setTiltFeedback(0);
  }, []);

  // Update basket distance when prop changes
  useEffect(() => {
    resetDisc();
  }, [distanceMeters, resetDisc]);

  // Trigger reset whenever resetKey changes
  useEffect(() => {
    resetDisc();
  }, [resetKey, resetDisc]);

  // Main 60 FPS Canvas Render & Physics Loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    let animationFrameId;
    let lastTime = performance.now();

    const render = (now) => {
      const dtMs = Math.min(32, now - lastTime);
      const dt = dtMs / 1000;
      lastTime = now;

      // Handle canvas resolution
      const width = canvas.width;
      const height = canvas.height;
      ctx.clearRect(0, 0, width, height);

      // Coordinate Transform: 3D (x, y, z) -> 2D Canvas (px, py)
      // Perspective projection vanishing point
      const fov = 380;
      const originX = width / 2;
      const groundY = height * 0.82;

      const project3D = (x, y, z) => {
        const perspective = fov / (fov + z * 55);
        const px = originX + x * 220 * perspective;
        const py = groundY - y * 220 * perspective;
        return { px, py, scale: perspective };
      };

      // 1. Draw Background: Putting Green Fairway & Grass Grid
      drawEnvironment(ctx, width, height, groundY, project3D, physicsRef.current.basket.z);

      // 2. Draw Wind Streamers in background
      drawWindStreamers(ctx, width, height, wind, physicsRef.current.windStreamers, dt);

      // 3. Draw Disc Golf Basket (Post, Tray, Chains, Band)
      drawBasket(ctx, project3D, physicsRef.current.basket, physicsRef.current.chainsHitAnimation);

      // 4. Update Physics if in flight
      updatePhysics(dt, width, height, project3D);

      // 5. Draw The Putter Disc
      drawDisc(ctx, project3D, physicsRef.current.disc, physicsRef.current.state);

      // 6. Draw Live Dragline (if dragging)
      drawDragline(ctx, dragRef.current);

      animationFrameId = requestAnimationFrame(render);
    };

    animationFrameId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(animationFrameId);
  }, [wind, onPuttResult]);

  // Environment background
  const drawEnvironment = (ctx, width, height, groundY, project3D, targetDist) => {
    // Putting green ground plane gradient
    const groundGrad = ctx.createLinearGradient(0, height * 0.45, 0, height);
    groundGrad.addColorStop(0, "rgba(24, 38, 28, 0.95)");
    groundGrad.addColorStop(0.5, "rgba(18, 30, 22, 0.98)");
    groundGrad.addColorStop(1, "rgba(12, 20, 15, 1.0)");
    ctx.fillStyle = groundGrad;
    ctx.fillRect(0, groundY - 140, width, height);

    // Horizon line
    ctx.strokeStyle = "rgba(255, 255, 255, 0.06)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, groundY - 140);
    ctx.lineTo(width, groundY - 140);
    ctx.stroke();

    // Distance putting circles (5m, 8m, 10m, 12m)
    [4, 6, 8, 10, 12].forEach((dist) => {
      const pLeft = project3D(-1.8, 0, dist);
      const pRight = project3D(1.8, 0, dist);
      const pCenter = project3D(0, 0, dist);

      ctx.strokeStyle = dist === Math.round(targetDist) ? "rgba(249, 115, 22, 0.4)" : "rgba(255, 255, 255, 0.05)";
      ctx.lineWidth = dist === Math.round(targetDist) ? 2 : 1;
      ctx.setLineDash([4, 6]);
      ctx.beginPath();
      ctx.ellipse(pCenter.px, pCenter.py, (pRight.px - pLeft.px) / 2, (pRight.px - pLeft.px) * 0.18, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Distance tag
      ctx.fillStyle = dist === Math.round(targetDist) ? "var(--accent, #f97316)" : "rgba(255, 255, 255, 0.25)";
      ctx.font = "10px sans-serif";
      ctx.textAlign = "right";
      ctx.fillText(`${dist}m`, pRight.px + 24, pCenter.py + 3);
    });

    // Putting Line Guide from tee to basket
    const teeP = project3D(0, 0, 0.2);
    const basketGroundP = project3D(0, 0, targetDist);
    ctx.strokeStyle = "rgba(249, 115, 22, 0.15)";
    ctx.lineWidth = 1.5;
    ctx.setLineDash([3, 5]);
    ctx.beginPath();
    ctx.moveTo(teeP.px, teeP.py);
    ctx.lineTo(basketGroundP.px, basketGroundP.py);
    ctx.stroke();
    ctx.setLineDash([]);
  };

  // Wind visual particles
  const drawWindStreamers = (ctx, width, height, wind, streamers, dt) => {
    if (!wind || wind.speed === 0 || !streamers) return;
    const rad = (wind.angleDeg * Math.PI) / 180;
    const dx = Math.sin(rad) * wind.speed * 28 * dt;
    const dy = -Math.cos(rad) * wind.speed * 12 * dt;

    ctx.strokeStyle = "rgba(255, 255, 255, 0.18)";
    ctx.lineWidth = 1.2;
    ctx.lineCap = "round";

    streamers.forEach((s) => {
      s.x += dx * s.speed;
      s.y += dy * s.speed;

      if (s.x > width + 50) s.x = -50;
      if (s.x < -50) s.x = width + 50;
      if (s.y > height) s.y = 50;
      if (s.y < 30) s.y = height - 50;

      const tailX = s.x - Math.sin(rad) * s.len;
      const tailY = s.y + Math.cos(rad) * s.len * 0.4;

      ctx.strokeStyle = `rgba(220, 235, 255, ${s.opacity})`;
      ctx.beginPath();
      ctx.moveTo(tailX, tailY);
      ctx.lineTo(s.x, s.y);
      ctx.stroke();
    });
  };

  // Draw 2.5D Disc Golf Basket
  const drawBasket = (ctx, project3D, b, chainHitAnim) => {
    const z = b.z;
    const poleBase = project3D(0, 0, z);
    const trayBottom = project3D(0, b.trayBottomY, z);
    const trayTop = project3D(0, b.trayTopY, z);
    const chainsBottom = project3D(0, b.chainsBottomY, z);
    const chainsTop = project3D(0, b.chainsTopY, z);
    const bandTop = project3D(0, b.bandY, z);

    const scale = poleBase.scale;
    const radiusPx = b.radius * 220 * scale;

    // 1. Center Steel Pole
    ctx.fillStyle = "#8e9aaf";
    ctx.fillRect(poleBase.px - 3.5 * scale, bandTop.py, 7 * scale, poleBase.py - bandTop.py);

    // 2. Base Stand
    ctx.strokeStyle = "#6c757d";
    ctx.lineWidth = 3 * scale;
    ctx.beginPath();
    ctx.ellipse(poleBase.px, poleBase.py, radiusPx * 0.8, radiusPx * 0.22, 0, 0, Math.PI * 2);
    ctx.stroke();

    // 3. Basket Tray / Cage
    ctx.fillStyle = "rgba(35, 42, 54, 0.95)";
    ctx.strokeStyle = "#adb5bd";
    ctx.lineWidth = 2.5 * scale;

    // Tray Body
    ctx.beginPath();
    ctx.ellipse(trayTop.px, trayTop.py, radiusPx * 1.05, radiusPx * 0.28, 0, 0, Math.PI);
    ctx.lineTo(trayBottom.px - radiusPx * 0.75, trayBottom.py);
    ctx.ellipse(trayBottom.px, trayBottom.py, radiusPx * 0.75, radiusPx * 0.2, 0, Math.PI, 0, true);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Tray Wire Ribs
    for (let r = -4; r <= 4; r++) {
      const ribX = trayTop.px + (r / 4.5) * radiusPx * 0.95;
      const ribBottomX = trayBottom.px + (r / 4.5) * radiusPx * 0.65;
      ctx.strokeStyle = "rgba(255, 255, 255, 0.25)";
      ctx.lineWidth = 1.2 * scale;
      ctx.beginPath();
      ctx.moveTo(ribX, trayTop.py);
      ctx.lineTo(ribBottomX, trayBottom.py);
      ctx.stroke();
    }

    // 4. Chains Section (Double Layer with Shake Animation)
    const shakeOffset = chainHitAnim > 0 ? Math.sin(chainHitAnim * 20) * (chainHitAnim * 6) : 0;
    const chainLinks = 14;

    for (let i = 0; i < chainLinks; i++) {
      const angle = (i / chainLinks) * Math.PI * 2;
      const outerRad = radiusPx * 0.85;
      const cTopX = chainsTop.px + Math.cos(angle) * outerRad + (i % 2 === 0 ? shakeOffset : -shakeOffset);
      const cBottomX = chainsBottom.px + Math.cos(angle) * (outerRad * 0.35);

      // Inner chains layer
      ctx.strokeStyle = i % 2 === 0 ? "rgba(230, 230, 235, 0.85)" : "rgba(180, 185, 195, 0.75)";
      ctx.lineWidth = 1.8 * scale;
      ctx.beginPath();
      ctx.moveTo(cTopX, chainsTop.py);
      // Slight inward catenary curve
      const midY = (chainsTop.py + chainsBottom.py) / 2;
      const midX = (cTopX + cBottomX) / 2 + (cTopX > chainsTop.px ? -2 : 2) * scale;
      ctx.quadraticCurveTo(midX, midY, cBottomX, chainsBottom.py);
      ctx.stroke();
    }

    // 5. Top Deflector Yellow/High-Vis Band
    ctx.fillStyle = "#eab308"; // High-visibility disc golf yellow band
    ctx.strokeStyle = "#ca8a04";
    ctx.lineWidth = 2 * scale;
    ctx.beginPath();
    ctx.ellipse(bandTop.px, bandTop.py, radiusPx * 0.95, radiusPx * 0.24, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Top Band Rim Depth
    ctx.fillStyle = "#facc15";
    ctx.fillRect(bandTop.px - radiusPx * 0.95, bandTop.py, radiusPx * 1.9, 12 * scale);
    ctx.strokeRect(bandTop.px - radiusPx * 0.95, bandTop.py, radiusPx * 1.9, 12 * scale);

    // Top Cap
    ctx.fillStyle = "#eab308";
    ctx.beginPath();
    ctx.ellipse(bandTop.px, bandTop.py + 12 * scale, radiusPx * 0.95, radiusPx * 0.24, 0, 0, Math.PI);
    ctx.fill();
    ctx.stroke();
  };

  // Draw the Putter Disc
  const drawDisc = (ctx, project3D, disc, state) => {
    const p = project3D(disc.x, disc.y, disc.z);
    const discRadiusPx = Math.max(12, 42 * p.scale);

    ctx.save();
    ctx.translate(p.px, p.py);
    // Rotate canvas by disc tilt (hyzer / anhyzer bank)
    ctx.rotate((disc.tiltDeg * Math.PI) / 180);

    // Ground Shadow
    const groundP = project3D(disc.x, 0, disc.z);
    const shadowDistY = (groundP.py - p.py) / p.scale;

    // Disc Flight Plate (Vibrant tactile orange putter)
    ctx.fillStyle = "var(--accent, #f97316)";
    ctx.strokeStyle = "#ea580c";
    ctx.lineWidth = Math.max(1, 3 * p.scale);

    ctx.beginPath();
    ctx.ellipse(0, 0, discRadiusPx, discRadiusPx * 0.38, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Inner Rim ring
    ctx.strokeStyle = "rgba(255, 255, 255, 0.4)";
    ctx.lineWidth = Math.max(1, 1.5 * p.scale);
    ctx.beginPath();
    ctx.ellipse(0, 0, discRadiusPx * 0.75, discRadiusPx * 0.28, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Center Putter Stamp
    ctx.fillStyle = "rgba(255, 255, 255, 0.9)";
    ctx.font = `bold ${Math.max(8, 12 * p.scale)}px sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    if (p.scale > 0.45) {
      ctx.fillText("DISCIS", 0, 0);
    }

    ctx.restore();
  };

  // Draw the Real-Time Dragline showing gesture curvature
  const drawDragline = (ctx, drag) => {
    if (!drag.isDragging || drag.trail.length < 2) return;
    const pts = drag.trail;

    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    // Glow dragline
    ctx.strokeStyle = drag.tiltDeg < -6 ? "#38bdf8" : drag.tiltDeg > 6 ? "#f43f5e" : "var(--accent, #f97316)";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);

    for (let i = 1; i < pts.length; i++) {
      const xc = (pts[i - 1].x + pts[i].x) / 2;
      const yc = (pts[i - 1].y + pts[i].y) / 2;
      ctx.quadraticCurveTo(pts[i - 1].x, pts[i - 1].y, xc, yc);
    }
    ctx.lineTo(pts[pts.length - 1].x, pts[pts.length - 1].y);
    ctx.stroke();

    // Launch arrowhead / touch circle
    const head = pts[pts.length - 1];
    ctx.fillStyle = ctx.strokeStyle;
    ctx.beginPath();
    ctx.arc(head.x, head.y, 8, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  };

  // Update Flight Dynamics
  const updatePhysics = (dt, width, height, project3D) => {
    const p = physicsRef.current;
    if (p.state !== "flying" && p.state !== "chains") return;

    if (p.chainsHitAnimation > 0) {
      p.chainsHitAnimation -= dt * 2.2;
    }

    const d = p.disc;
    const b = p.basket;
    const curWind = windRef.current;

    if (p.state === "flying") {
      const absVz = Math.abs(d.vz);

      // 1. Dynamic Frisbee Tilt Evolution:
      // Powerful shots hold angle with high gyroscopic stability.
      // Low-power shots tilt more. Straight shots stay flat.
      const powerStability = Math.max(0.12, 1.45 - (d.power || 1.0) * 0.9);
      const maxTiltAllowed = Math.min(24.0, Math.abs(d.initialTiltDeg || 0) + 8.0 * powerStability);

      if (Math.abs(d.initialTiltDeg || 0) > 2.0) {
        const tiltRate = Math.sign(d.initialTiltDeg) * (4.5 + Math.abs(d.initialTiltDeg) * 0.25) * powerStability;
        d.tiltDeg += tiltRate * dt;
        if (Math.abs(d.tiltDeg) > maxTiltAllowed) {
          d.tiltDeg = Math.sign(d.tiltDeg) * maxTiltAllowed;
        }
      } else {
        if ((d.power || 1.0) < 0.9 && d.z > b.z * 0.75) {
          d.tiltDeg = Math.max(-3.5, d.tiltDeg - 3.0 * dt);
        } else {
          d.tiltDeg = 0;
        }
      }

      const rollRad = (d.tiltDeg * Math.PI) / 180;

      // 2. Aerodynamic Lift & Vertical Sine Arc:
      let liftAcc = 1.95 * Math.cos(rollRad) * Math.min(1.2, absVz / 4.2);
      if (curWind.z > 0) {
        liftAcc -= (curWind.z || 0) * 0.08;
      } else if (curWind.z < 0) {
        liftAcc += Math.abs(curWind.z || 0) * 0.08;
      }

      const gravAcc = -3.2;
      d.vy += (gravAcc + liftAcc) * dt;

      // 3. Lateral Curvature (More tilt = more movement):
      const curveForce = Math.sin(rollRad) * 2.2 * (absVz / 4.2);
      const windLateral = (curWind.x || 0) * 0.22;

      d.vx += (curveForce + windLateral) * dt;

      // 4. Drag
      d.vz -= d.vz * 0.025 * dt;

      // Update positions
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.z += d.vz * dt;

      // 4. Collision Detection with Basket (at depth z ~ b.z)
      if (d.z >= b.z - 0.35 && d.z <= b.z + 0.35) {
        const dx = Math.abs(d.x - b.x);
        const dy = d.y;

        // Condition A: Hit the Chains!
        if (dx <= b.radius * 0.95 && dy >= b.chainsBottomY - 0.1 && dy <= b.chainsTopY) {
          p.state = "chains";
          p.chainsHitAnimation = 1.0;
          d.vx = 0;
          d.vz = 0.1;
          d.vy = -0.9;
          handlePuttSuccess("CHAINS", t("chainsMadePutt", "Made (Chains)"));
          return;
        }

        // Condition B: Tray / Cage Hit (Ricochet Miss)
        if (dx <= b.radius && dy >= b.trayBottomY && dy <= b.trayTopY) {
          p.state = "missed";
          p.chainsHitAnimation = 0.3;
          d.vy = 0.9;
          d.vz *= -0.2;
          d.vx += d.x > 0 ? 1.2 : -1.2;
          handlePuttMiss("TRAY", t("trayClankMiss", "Miss: Tray"));
          return;
        }

        // Condition C: Top Deflector Band Hit (Ricochet)
        if (dx <= b.radius * 1.05 && dy > b.chainsTopY && dy <= b.bandY + 0.12) {
          p.state = "missed";
          p.chainsHitAnimation = 0.4;
          d.vy = 1.2;
          d.vz *= 0.1;
          d.vx += d.x > 0 ? 1.4 : -1.4;
          handlePuttMiss("BAND", t("bandClankMiss", "Miss (Top band)"));
          return;
        }
      }

      // Check Ground Hit / Air Ball
      if (d.y <= 0.04) {
        d.y = 0.04;
        p.state = "missed";
        if (d.z < 2.0) {
          handlePuttMiss("PLOP", t("plopMiss", "Miss (Low power)"));
        } else if (d.z < b.z - 0.6) {
          handlePuttMiss("SHORT", t("shortMiss", "Miss (Short)"));
        } else {
          handlePuttMiss("GROUND", t("groundMiss", "Miss (Ground)"));
        }
      } else if (d.z > b.z + 3.2) {
        p.state = "missed";
        handlePuttMiss("LONG", t("longMiss", "Miss (Long)"));
      }
    } else if (p.state === "chains") {
      // Settling in tray
      d.y += d.vy * dt;
      if (d.y <= b.trayBottomY + 0.08) {
        d.y = b.trayBottomY + 0.08;
        d.vx = 0;
        d.vy = 0;
        d.vz = 0;
        p.state = "dropped";
      }
    }
  };

  const handlePuttSuccess = (type, message) => {
    setFlightStatus("result");
    setResultBanner({ success: true, type, message });
    if (onPuttResult) {
      setTimeout(() => {
        onPuttResult({ success: true, type, message });
        resetDisc();
      }, 1100);
    }
  };

  const handlePuttMiss = (type, message) => {
    setFlightStatus("result");
    setResultBanner({ success: false, type, message });
    if (onPuttResult) {
      setTimeout(() => {
        onPuttResult({ success: false, type, message });
      }, 1200);
    }
  };

  // Pointer / Touch Gestures for Drag & Throw
  const handlePointerDown = (e) => {
    if (physicsRef.current.state !== "ready") return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = (e.clientX - rect.left) * (canvas.width / rect.width);
    const y = (e.clientY - rect.top) * (canvas.height / rect.height);

    dragRef.current = {
      isDragging: true,
      trail: [{ x, y, time: performance.now() }],
      tiltDeg: 0,
      currentPos: { x, y }
    };
    setDragLinePoints([{ x, y }]);
    setTiltFeedback(0);
  };

  const handlePointerMove = (e) => {
    if (!dragRef.current.isDragging) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = (e.clientX - rect.left) * (canvas.width / rect.width);
    const y = (e.clientY - rect.top) * (canvas.height / rect.height);
    const now = performance.now();

    const trail = dragRef.current.trail;
    trail.push({ x, y, time: now });

    // Limit trail history to last 20 points
    if (trail.length > 20) {
      trail.shift();
    }

    // Calculate Curvature / Hyzer Tilt in Real-Time
    if (trail.length >= 4) {
      const p0 = trail[0];
      const pN = trail[trail.length - 1];
      const dx = pN.x - p0.x;
      const dy = pN.y - p0.y;
      const lineLen = Math.sqrt(dx * dx + dy * dy);

      if (lineLen > 25) {
        // Measure perpendicular deviation of middle points
        let totalDev = 0;
        const midPoints = trail.slice(1, trail.length - 1);
        midPoints.forEach((pt) => {
          // Cross product perpendicular distance
          const dev = (dy * pt.x - dx * pt.y + pN.x * p0.y - pN.y * p0.x) / lineLen;
          totalDev += dev;
        });
        const avgDev = totalDev / midPoints.length;

        // Curvature to degrees: left curve = Hyzer (negative), right curve = Anhyzer (positive)
        const calcTilt = Math.max(-20, Math.min(20, avgDev * 0.95));
        dragRef.current.tiltDeg = calcTilt;
        setTiltFeedback(Math.round(calcTilt));
      }
    }

    dragRef.current.currentPos = { x, y };
    setDragLinePoints([...trail]);
  };

  const handlePointerUp = (e) => {
    if (!dragRef.current.isDragging) return;
    dragRef.current.isDragging = false;
    const trail = dragRef.current.trail;

    if (trail.length < 2) {
      resetDisc();
      return;
    }

    // Calculate release velocity from swipe
    const pFirst = trail[0];
    const pEnd = trail[trail.length - 1];
    const totalDy = pFirst.y - pEnd.y;
    const totalDx = pEnd.x - pFirst.x;

    const pStartRecent = trail[Math.max(0, trail.length - 5)];
    const dtRecent = Math.max(0.015, (pEnd.time - pStartRecent.time) / 1000);
    const dyRecent = pStartRecent.y - pEnd.y;
    const swipeSpeed = dyRecent / dtRecent;

    const finalTilt = dragRef.current.tiltDeg;

    // Minimum force check: weak swipe plops to the ground
    if (totalDy < 30 || swipeSpeed < 180) {
      physicsRef.current.disc = {
        x: 0,
        y: 0.95,
        z: 0.0,
        vx: totalDx * 0.005,
        vy: 0.25,
        vz: 1.2,
        tiltDeg: finalTilt,
        initialTiltDeg: finalTilt,
        power: 0.5,
        spin: 0,
        roll: 0
      };
      physicsRef.current.state = "flying";
      setFlightStatus("flying");
      return;
    }

    // Normal Throw:
    const basePower = Math.max(0.5, Math.min(1.4, (swipeSpeed / 550) * 0.8 + (totalDy / 240) * 0.4));
    const distScale = Math.sqrt(distanceMeters / 8.0);
    const forwardSpeedMps = (3.0 + basePower * 2.2) * distScale;
    const lateralAimRatio = Math.max(-0.6, Math.min(0.6, totalDx / Math.max(40, totalDy)));
    const lateralSpeedMps = lateralAimRatio * forwardSpeedMps * 0.55;
    const upwardSpeedMps = 0.95 + (1.0 - Math.min(1.2, basePower)) * 0.35;

    // Launch the disc!
    physicsRef.current.disc = {
      x: 0,
      y: 0.95,
      z: 0.0,
      vx: lateralSpeedMps,
      vy: upwardSpeedMps,
      vz: forwardSpeedMps,
      tiltDeg: finalTilt,
      initialTiltDeg: finalTilt,
      power: basePower,
      spin: 0,
      roll: 0
    };
    physicsRef.current.state = "flying";
    setFlightStatus("flying");
  };

  return (
    <div className="putting-canvas-container">
      {/* Interactive 60fps Canvas */}
      <canvas
        ref={canvasRef}
        width={720}
        height={560}
        className="putting-canvas"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={() => resetDisc()}
      />

      {/* Tilt / Flight Angle Live Indicator */}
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

      {/* Ready Drag Hint Prompt (Hidden after first successful putt) */}
      {!hasMadePutt && flightStatus === "ready" && !dragRef.current.isDragging && (
        <div className="putting-swipe-hint">
          <span className="swipe-arrow-anim">↑</span>
          <span>{t("swipeToPuttHint", "Swipe up to putt • Curve gesture for Hyzer / Anhyzer")}</span>
        </div>
      )}
    </div>
  );
}
