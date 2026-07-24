import { useEffect, useRef } from "react";
import * as THREE from "three";
import { changeKeyFor, cssColor } from "../utils/tokenVisuals.js";

function marketCapToScale(marketCap, minCap, maxCap) {
  if (!marketCap || !maxCap || maxCap <= minCap) return 1;
  const logMin = Math.log10(Math.max(minCap, 1));
  const logMax = Math.log10(Math.max(maxCap, 10));
  const logVal = Math.log10(Math.max(marketCap, 1));
  const t = (logVal - logMin) / (logMax - logMin);
  return 0.55 + Math.max(0, Math.min(1, t)) * 2.2;
}

function fibonacci3D(i, n, r) {
  const phi = Math.acos(1 - (2 * (i + 0.5)) / n);
  const theta = Math.PI * (1 + Math.sqrt(5)) * i;
  return new THREE.Vector3(r * Math.sin(phi) * Math.cos(theta), r * Math.sin(phi) * Math.sin(theta), r * Math.cos(phi));
}

function getTokenPlatform(token) {
  if (token.platforms && typeof token.platforms === "object") {
    const platforms = Object.keys(token.platforms);
    if (platforms.length > 0) {
      const p = platforms[0].toLowerCase();
      if (p.includes("bitcoin")) return "Bitcoin";
      if (p.includes("ethereum")) return "Ethereum";
      if (p.includes("solana")) return "Solana";
      if (p.includes("binance-smart-chain") || p.includes("bsc")) return "BNB Chain";
      if (p.includes("avalanche")) return "Avalanche";
      if (p.includes("polygon-pos")) return "Polygon";
      return p.charAt(0).toUpperCase() + p.slice(1);
    }
  }
  if (token.categories && Array.isArray(token.categories)) {
    const cats = token.categories.map((c) => c.toLowerCase());
    if (cats.some((c) => c.includes("bitcoin"))) return "Bitcoin";
    if (cats.some((c) => c.includes("ethereum"))) return "Ethereum";
    if (cats.some((c) => c.includes("solana"))) return "Solana";
    if (cats.some((c) => c.includes("binance"))) return "BNB Chain";
    if (cats.some((c) => c.includes("avalanche"))) return "Avalanche";
    if (cats.some((c) => c.includes("polygon"))) return "Polygon";
  }
  return "Other";
}

function getPlatformColor(platform) {
  const colors = {
    Bitcoin: "#f7931a",
    Ethereum: "#8a2be2",
    Solana: "#14f195",
    "BNB Chain": "#f0b90b",
    Avalanche: "#e84142",
    Polygon: "#8247e5",
    Other: "#4488ff",
  };
  return colors[platform] || "#4488ff";
}

function makeSharedGlowTexture() {
  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  const cx = size / 2,
    cy = size / 2;
  const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, cx);
  grad.addColorStop(0.0, "rgba(255,255,255,1.0)");
  grad.addColorStop(0.15, "rgba(255,255,255,0.85)");
  grad.addColorStop(0.4, "rgba(255,255,255,0.35)");
  grad.addColorStop(0.7, "rgba(255,255,255,0.08)");
  grad.addColorStop(1.0, "rgba(255,255,255,0.0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

function makeSharedSpikeTexture() {
  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  function drawSpike(angle) {
    ctx.save();
    ctx.translate(size / 2, size / 2);
    ctx.rotate(angle);
    const spikeGrad = ctx.createLinearGradient(-size / 2, 0, size / 2, 0);
    spikeGrad.addColorStop(0.0, "rgba(255,255,255,0)");
    spikeGrad.addColorStop(0.45, "rgba(255,255,255,0.55)");
    spikeGrad.addColorStop(0.5, "rgba(255,255,255,1)");
    spikeGrad.addColorStop(0.55, "rgba(255,255,255,0.55)");
    spikeGrad.addColorStop(1.0, "rgba(255,255,255,0)");
    ctx.fillStyle = spikeGrad;
    ctx.fillRect(-size / 2, -1, size, 2);
    ctx.restore();
  }
  drawSpike(0);
  drawSpike(Math.PI / 2);
  drawSpike(Math.PI / 4);
  drawSpike(-Math.PI / 4);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

// Owns the WebGL scene (nucleus, orbiting rings, token "stars", HTML labels
// projected over the canvas) and the news-driven probe animation. Kept as a
// single hook — rather than split further — because every piece here shares
// one THREE.Scene/renderer instance via sceneRef and has to stay in lockstep
// with the same animation loop.
export function useThreeScene({ mountRef, labelsRef, tokens, tokenSetKey, timeframe, favorites, marketCapRange, events, onSelectToken, onOpenRadialMenu, onImpactFlash }) {
  const sceneRef = useRef({});
  const prevEvLen = useRef(0);

  // ---------- SCENE INIT ----------
  useEffect(() => {
    const mount = mountRef.current;
    const labelsEl = labelsRef.current;
    if (!mount || !labelsEl) return;

    const W = mount.clientWidth,
      H = mount.clientHeight;
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(W, H);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.4;
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x000510, 0.014);
    const camera = new THREE.PerspectiveCamera(55, W / H, 0.1, 300);
    camera.position.set(0, 2.5, 13);
    camera.lookAt(0, 0, 0);

    scene.add(new THREE.AmbientLight(0x001133, 5));
    const coreLight = new THREE.PointLight(0x0077ff, 8, 35);
    scene.add(coreLight);
    const rimA = new THREE.DirectionalLight(0x00ffcc, 1.1);
    rimA.position.set(-8, 6, -4);
    scene.add(rimA);
    const rimB = new THREE.DirectionalLight(0xff0066, 0.3);
    rimB.position.set(8, -5, 5);
    scene.add(rimB);

    const bgCount = 1500;
    const bgPos = new Float32Array(bgCount * 3);
    for (let i = 0; i < bgCount; i++) {
      bgPos[i * 3] = (Math.random() - 0.5) * 160;
      bgPos[i * 3 + 1] = (Math.random() - 0.5) * 160;
      bgPos[i * 3 + 2] = (Math.random() - 0.5) * 160;
    }
    const bgGeo = new THREE.BufferGeometry();
    bgGeo.setAttribute("position", new THREE.BufferAttribute(bgPos, 3));
    const bgStars = new THREE.Points(bgGeo, new THREE.PointsMaterial({ color: 0x8899ff, size: 0.07, transparent: true, opacity: 0.25 }));
    scene.add(bgStars);

    const grid = new THREE.Mesh(
      new THREE.PlaneGeometry(80, 80, 48, 48),
      new THREE.MeshBasicMaterial({ color: 0x001133, wireframe: true, transparent: true, opacity: 0.1 })
    );
    grid.rotation.x = -Math.PI / 2;
    grid.position.y = -8;
    scene.add(grid);

    const nucleusGroup = new THREE.Group();
    const coreMesh = new THREE.Mesh(
      new THREE.SphereGeometry(1.0, 128, 128),
      new THREE.MeshPhongMaterial({ color: 0x000820, emissive: 0x0033bb, emissiveIntensity: 1.4, shininess: 600, specular: 0x00ddff })
    );
    nucleusGroup.add(coreMesh);

    const plasmaShell = new THREE.Mesh(
      new THREE.SphereGeometry(1.01, 64, 64),
      new THREE.MeshPhongMaterial({ color: 0x0000ff, emissive: 0x0055ff, emissiveIntensity: 0.6, transparent: true, opacity: 0.18, side: THREE.FrontSide, depthWrite: false })
    );
    nucleusGroup.add(plasmaShell);

    nucleusGroup.add(new THREE.Mesh(new THREE.IcosahedronGeometry(1.05, 3), new THREE.MeshBasicMaterial({ color: 0x0088ff, wireframe: true, transparent: true, opacity: 0.22 })));
    nucleusGroup.add(new THREE.Mesh(new THREE.SphereGeometry(1.09, 24, 14), new THREE.MeshBasicMaterial({ color: 0x004dff, wireframe: true, transparent: true, opacity: 0.12 })));

    const haloData = [
      { r: 1.4, op: 0.07 },
      { r: 1.75, op: 0.045 },
      { r: 2.15, op: 0.025 },
      { r: 2.7, op: 0.012 },
    ];
    haloData.forEach(({ r, op }) => {
      nucleusGroup.add(new THREE.Mesh(new THREE.SphereGeometry(r, 16, 16), new THREE.MeshBasicMaterial({ color: 0x0055ff, transparent: true, opacity: op, side: THREE.BackSide, depthWrite: false })));
    });

    const nucleusRings = [];
    const ringDefs = [
      { r: 1.48, thick: 0.018, col: 0x00ffff, op: 0.9, spd: 0.5 },
      { r: 1.68, thick: 0.011, col: 0x0099ff, op: 0.65, spd: 0.32 },
      { r: 1.86, thick: 0.007, col: 0x0055cc, op: 0.4, spd: 0.55 },
      { r: 2.05, thick: 0.005, col: 0x003399, op: 0.22, spd: 0.18 },
      { r: 2.28, thick: 0.003, col: 0x001166, op: 0.15, spd: 0.38 },
    ];
    ringDefs.forEach((d, i) => {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(d.r, d.thick, 8, 160), new THREE.MeshBasicMaterial({ color: d.col, transparent: true, opacity: d.op }));
      ring.rotation.x = Math.PI / 3 + i * (Math.PI / 5.5);
      ring.rotation.y = i * (Math.PI / 3.8);
      ring.userData.ringSpeed = d.spd;
      nucleusGroup.add(ring);
      nucleusRings.push(ring);
    });

    const bandMesh = new THREE.Mesh(new THREE.TorusGeometry(1.25, 0.035, 4, 180), new THREE.MeshBasicMaterial({ color: 0x00eeff, transparent: true, opacity: 0.55 }));
    nucleusGroup.add(bandMesh);

    const nucleusInnerLight = new THREE.PointLight(0x003fff, 4, 6);
    nucleusGroup.add(nucleusInnerLight);
    scene.add(nucleusGroup);

    [
      [4.0, 0],
      [5.8, 1],
      [7.2, 2],
    ].forEach(([r, i]) => {
      const orb = new THREE.Mesh(new THREE.TorusGeometry(r, 0.007, 4, 240), new THREE.MeshBasicMaterial({ color: 0x001a44, transparent: true, opacity: 0.14 - i * 0.04 }));
      orb.rotation.x = Math.PI / 2 + i * 0.35;
      orb.rotation.z = i * 0.55;
      scene.add(orb);
    });

    sceneRef.current.scene = scene;
    sceneRef.current.camera = camera;
    sceneRef.current.labelsEl = labelsEl;
    sceneRef.current.starMeshes = [];
    sceneRef.current.starSprites = [];
    sceneRef.current.starSpikes = [];
    sceneRef.current.labelEls = [];
    sceneRef.current.connectorLines = [];
    sceneRef.current.nucleusRings = nucleusRings;
    sceneRef.current.plasmaShell = plasmaShell;
    sceneRef.current.bandMesh = bandMesh;
    sceneRef.current.layerGroups = [];
    sceneRef.current.layerGroupAxes = [];
    sceneRef.current.layerGroupSpeeds = [];

    const probePool = [];
    function spawnProbe(type) {
      const pal = { BULLISH: 0x00ff88, BEARISH: 0xff2244, NEUTRAL: 0xffcc00 };
      const col = pal[type] || 0xffcc00;
      const angle = Math.random() * Math.PI * 2,
        elev = 0.25 + Math.random() * 0.45,
        dist = 10 + Math.random() * 4;
      const sp = new THREE.Vector3(Math.cos(angle) * dist * Math.cos(elev), Math.sin(elev) * dist * 0.5 + 3.5, Math.sin(angle) * dist * Math.cos(elev));
      const probe = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.3, 6), new THREE.MeshBasicMaterial({ color: col }));
      probe.position.copy(sp);
      probe.add(new THREE.Mesh(new THREE.SphereGeometry(0.09, 6, 6), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.45, depthWrite: false })));
      const trail = new THREE.Line(new THREE.BufferGeometry().setFromPoints([sp.clone(), sp.clone()]), new THREE.LineBasicMaterial({ color: col, transparent: true, opacity: 0.28 }));
      scene.add(probe);
      scene.add(trail);
      probePool.push({
        mesh: probe,
        trail,
        dir: new THREE.Vector3().subVectors(new THREE.Vector3(), sp).normalize(),
        speed: 2.8 + Math.random() * 1.8,
        startPos: sp.clone(),
        type,
        hit: false,
        life: 1.0,
      });
    }

    const raycaster = new THREE.Raycaster(),
      mouseNDC = new THREE.Vector2();
    function onMouseClick(e) {
      const rect = mount.getBoundingClientRect();
      mouseNDC.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      mouseNDC.y = ((e.clientY - rect.top) / rect.height) * -2 + 1;
      raycaster.setFromCamera(mouseNDC, camera);
      if (raycaster.intersectObject(coreMesh, false).length > 0) {
        onOpenRadialMenu({ x: e.clientX, y: e.clientY });
        return;
      }
      const h = raycaster.intersectObjects(sceneRef.current.starMeshes, false);
      if (h.length > 0) {
        onSelectToken(h[0].object.userData.tokenId);
        onOpenRadialMenu(null);
        return;
      }
      onOpenRadialMenu(null);
    }
    mount.addEventListener("click", onMouseClick);

    let animId;
    const clk = new THREE.Clock();
    let time = 0;
    const baseCol = new THREE.Color(0x0077ff);

    function animate() {
      animId = requestAnimationFrame(animate);
      const delta = clk.getDelta();
      time += delta;

      nucleusGroup.rotation.y += delta * 0.38;
      nucleusGroup.rotation.x += delta * 0.09;
      nucleusRings.forEach((r) => {
        r.rotation.z += delta * r.userData.ringSpeed;
      });
      bandMesh.rotation.z += delta * 1.1;
      plasmaShell.material.emissiveIntensity = 0.6 + Math.sin(time * 2.3) * 0.35;
      plasmaShell.material.opacity = 0.12 + Math.sin(time * 1.7) * 0.06;
      nucleusInnerLight.intensity = 4 + Math.sin(time * 2.5) * 2;
      coreLight.intensity = 8 + Math.sin(time * 1.9) * 3;
      coreLight.color.lerp(baseCol, delta * 1.8);

      const { layerGroups, layerGroupAxes, layerGroupSpeeds, starMeshes, labelEls, connectorLines } = sceneRef.current;
      layerGroups.forEach((group, idx) => {
        if (layerGroupAxes[idx] && layerGroupSpeeds[idx]) {
          group.rotateOnWorldAxis(layerGroupAxes[idx], layerGroupSpeeds[idx] * delta);
        }
      });

      const rect = mount.getBoundingClientRect();
      starMeshes.forEach((star, i) => {
        const worldPos = star.getWorldPosition(new THREE.Vector3());
        if (labelEls[i]) {
          const sp = worldPos.clone().project(camera);
          const sx = ((sp.x + 1) / 2) * rect.width;
          const sy = (-(sp.y - 1) / 2) * rect.height;
          labelEls[i].style.left = sx + 14 + "px";
          labelEls[i].style.top = sy - 5 + "px";
          labelEls[i].style.display = sp.z < 1 ? "block" : "none";
        }
        if (connectorLines[i]) {
          const posAttr = connectorLines[i].geometry.attributes.position;
          posAttr.setXYZ(1, worldPos.x, worldPos.y, worldPos.z);
          posAttr.needsUpdate = true;
        }
      });

      for (let i = probePool.length - 1; i >= 0; i--) {
        const p = probePool[i];
        if (p.hit) {
          p.life -= delta * 1.6;
          p.mesh.material.opacity = Math.max(0, p.life);
          p.trail.material.opacity = Math.max(0, p.life * 0.28);
          if (p.life <= 0) {
            scene.remove(p.mesh);
            scene.remove(p.trail);
            probePool.splice(i, 1);
          }
          continue;
        }
        p.mesh.position.addScaledVector(p.dir, p.speed * delta);
        p.mesh.lookAt(0, 0, 0);
        p.mesh.rotateX(Math.PI / 2);
        p.trail.geometry.setFromPoints([p.startPos, p.mesh.position.clone()]);
        if (p.mesh.position.length() < 1.65) {
          p.hit = true;
          coreLight.color.setHex(p.type === "BULLISH" ? 0x00ff88 : p.type === "BEARISH" ? 0xff2244 : 0xffcc00);
          coreLight.intensity = 22;
        }
      }

      camera.position.x = Math.sin(time * 0.075) * 1.4;
      camera.position.y = 2.5 + Math.cos(time * 0.055) * 0.9;
      camera.lookAt(0, 0, 0);
      bgStars.rotation.y += delta * 0.016;
      renderer.render(scene, camera);
    }
    animate();

    function onResize() {
      const W = mount.clientWidth,
        H = mount.clientHeight;
      camera.aspect = W / H;
      camera.updateProjectionMatrix();
      renderer.setSize(W, H);
    }
    window.addEventListener("resize", onResize);
    sceneRef.current.coreLight = coreLight;
    sceneRef.current.spawnProbe = spawnProbe;
    sceneRef.current.animId = () => animId;

    return () => {
      cancelAnimationFrame(animId);
      mount.removeEventListener("click", onMouseClick);
      window.removeEventListener("resize", onResize);
      if (mount.contains(renderer.domElement)) mount.removeChild(renderer.domElement);
      renderer.dispose();
      sceneRef.current.labelEls?.forEach((el) => el.remove());
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ---------- REBUILD STARS ----------
  useEffect(() => {
    const { scene, labelsEl } = sceneRef.current;
    if (!scene || !labelsEl || tokens.length === 0) return;

    const disposeMesh = (m) => {
      if (m.material) {
        if (m.material.map) m.material.map.dispose();
        m.material.dispose();
      }
      if (m.geometry) m.geometry.dispose();
    };
    (sceneRef.current.starMeshes || []).forEach((m) => {
      m.parent?.remove(m);
      disposeMesh(m);
    });
    (sceneRef.current.starSprites || []).forEach((s) => {
      s.parent?.remove(s);
      if (s.material.map) s.material.map.dispose();
      s.material.dispose();
    });
    (sceneRef.current.starSpikes || []).forEach((s) => {
      s.parent?.remove(s);
      if (s.material.map) s.material.map.dispose();
      s.material.dispose();
    });
    (sceneRef.current.connectorLines || []).forEach((l) => {
      scene.remove(l);
      l.geometry.dispose();
      l.material.dispose();
    });
    (sceneRef.current.labelEls || []).forEach((el) => el.remove());
    (sceneRef.current.layerGroups || []).forEach((g) => scene.remove(g));

    const sharedGlowTex = makeSharedGlowTexture();
    const sharedSpikeTex = makeSharedSpikeTexture();

    const layerGroups = [new THREE.Group(), new THREE.Group(), new THREE.Group()];
    const layerGroupAxes = layerGroups.map(() => new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize());
    const layerGroupSpeeds = layerGroups.map(() => 0.02 + Math.random() * 0.04);
    layerGroups.forEach((g) => scene.add(g));

    const starMeshes = [],
      starSprites = [],
      starSpikes = [],
      labelEls = [],
      connectorLines = [];

    tokens.forEach((token, i) => {
      const platform = getTokenPlatform(token);
      const branchColor = getPlatformColor(platform);
      const layerIndex = i % 3;
      const r = 4.2 + layerIndex * 1.4 + Math.random() * 0.6;
      const pos = fibonacci3D(i, tokens.length, r);
      const group = layerGroups[layerIndex];

      const star = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 8), new THREE.MeshBasicMaterial({ color: 0x4488ff, transparent: true, opacity: 0.0 }));
      star.position.copy(pos);
      star.userData = { tokenId: token.id, tokenIdx: i, baseSpriteScale: 1, platformColor: branchColor };
      group.add(star);
      starMeshes.push(star);

      const glowMat = new THREE.SpriteMaterial({ map: sharedGlowTex, color: branchColor, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.85 });
      const glowSprite = new THREE.Sprite(glowMat);
      glowSprite.position.copy(pos);
      glowSprite.scale.setScalar(0.65);
      group.add(glowSprite);
      starSprites.push(glowSprite);

      const spikeMat = new THREE.SpriteMaterial({ map: sharedSpikeTex, color: branchColor, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.55 });
      const spikeSprite = new THREE.Sprite(spikeMat);
      spikeSprite.position.copy(pos);
      spikeSprite.scale.setScalar(0.5);
      group.add(spikeSprite);
      starSpikes.push(spikeSprite);

      const lineGeo = new THREE.BufferGeometry();
      lineGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array([0, 0, 0, pos.x, pos.y, pos.z]), 3));
      const darkened = new THREE.Color(branchColor).multiplyScalar(0.45);
      const line = new THREE.Line(lineGeo, new THREE.LineBasicMaterial({ color: darkened, transparent: true, opacity: 0.18 }));
      scene.add(line);
      connectorLines.push(line);

      const el = document.createElement("div");
      el.style.cssText = `position:absolute;font-size:9px;font-family:monospace;color:${branchColor};text-shadow:0 0 6px ${branchColor};pointer-events:none;user-select:none;white-space:nowrap;`;
      el.textContent = token.symbol;
      labelsEl.appendChild(el);
      labelEls.push(el);
    });

    sceneRef.current.starMeshes = starMeshes;
    sceneRef.current.starSprites = starSprites;
    sceneRef.current.starSpikes = starSpikes;
    sceneRef.current.labelEls = labelEls;
    sceneRef.current.connectorLines = connectorLines;
    sceneRef.current.layerGroups = layerGroups;
    sceneRef.current.layerGroupAxes = layerGroupAxes;
    sceneRef.current.layerGroupSpeeds = layerGroupSpeeds;
    sceneRef.current.sharedGlowTex = sharedGlowTex;
    sceneRef.current.sharedSpikeTex = sharedSpikeTex;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tokenSetKey]);

  // ---------- UPDATE STAR COLORS ----------
  useEffect(() => {
    const { starMeshes, starSprites, starSpikes, labelEls } = sceneRef.current;
    if (!starMeshes || starMeshes.length === 0) return;
    const ck = changeKeyFor(timeframe);
    tokens.forEach((token, i) => {
      const star = starMeshes[i];
      if (!star) return;
      const change = token[ck] ?? 0;
      const css = cssColor(change);
      const trendColor = new THREE.Color(css);
      const baseColor = star.userData.platformColor || "#4488ff";
      const mixedColor = change !== 0 ? new THREE.Color(baseColor).lerp(trendColor, Math.min(0.7, Math.abs(change) * 0.2)) : new THREE.Color(baseColor);
      const glowOpacity = Math.min(0.95, 0.5 + Math.abs(change) * 0.1);
      const spikeOpacity = Math.min(0.8, 0.3 + Math.abs(change) * 0.08);
      const capScale = marketCapToScale(token.marketCap, marketCapRange.min, marketCapRange.max);
      const moveBoost = 1 + Math.min(0.6, Math.abs(change) * 0.055);
      const finalScale = capScale * moveBoost;

      star.userData.baseSpriteScale = finalScale;
      star.scale.setScalar(finalScale);

      if (starSprites[i]) {
        starSprites[i].material.color.copy(mixedColor);
        starSprites[i].material.opacity = glowOpacity;
        starSprites[i].scale.setScalar(finalScale * 0.85);
      }
      if (starSpikes[i]) {
        starSpikes[i].material.color.copy(mixedColor);
        starSpikes[i].material.opacity = spikeOpacity;
        starSpikes[i].scale.setScalar(finalScale * 0.6);
      }
      if (labelEls?.[i]) {
        labelEls[i].style.color = css;
        labelEls[i].style.textShadow = `0 0 8px ${css}`;
        labelEls[i].textContent = favorites.has(token.id) ? `★ ${token.symbol}` : token.symbol;
      }
    });
  }, [tokens, marketCapRange, favorites, timeframe]);

  // ---------- PROBES (spawned from incoming news events) ----------
  useEffect(() => {
    if (events.length > prevEvLen.current && sceneRef.current.spawnProbe) {
      const newEvent = events[0];
      sceneRef.current.spawnProbe(newEvent?.type);
      onImpactFlash(newEvent?.type);
      setTimeout(() => onImpactFlash(null), 700);
    }
    prevEvLen.current = events.length;
  }, [events, onImpactFlash]);
}
