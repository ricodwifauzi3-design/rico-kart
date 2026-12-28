import * as THREE from "three";
import { MAPS, ROAD_HALF, SAMPLES } from "./config.js";

function makeDirtTexture(baseRgb) {
  const c = document.createElement("canvas");
  c.width = 256; c.height = 256;
  const ctx = c.getContext("2d");
  const [r, g, b] = baseRgb;
  ctx.fillStyle = `rgb(${r},${g},${b})`;
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4500; i++) {
    const d = (Math.random() - 0.5) * 44;
    ctx.fillStyle = `rgb(${Math.max(0, Math.min(255, r + d))},${Math.max(0, Math.min(255, g + d))},${Math.max(0, Math.min(255, b + d))})`;
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 2.5, 2.5);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 48);
  return tex;
}

export function buildSky(scene, pmrem, cfg) {
  const skyCanvas = document.createElement("canvas");
  skyCanvas.width = 512; skyCanvas.height = 256;
  const sctx = skyCanvas.getContext("2d");
  const grad = sctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0.0, cfg.sky[0]); grad.addColorStop(0.35, cfg.sky[1]);
  grad.addColorStop(0.65, cfg.sky[2]); grad.addColorStop(0.84, cfg.sky[3]);
  grad.addColorStop(1.0, cfg.sky[4]);
  sctx.fillStyle = grad;
  sctx.fillRect(0, 0, 512, 256);

  const tex = new THREE.CanvasTexture(skyCanvas);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  scene.background = tex;
  scene.fog = new THREE.FogExp2(cfg.fog, 0.00115);

  const oldEnv = scene.environment;
  scene.environment = pmrem.fromEquirectangular(tex).texture;
  scene.environmentIntensity = 0.78;
  if (oldEnv) oldEnv.dispose();
}

export function buildTrack(mapKey, worldGroup, scene, pmrem, sun) {
  const cfg = MAPS[mapKey];
  buildSky(scene, pmrem, cfg);
  sun.color.set(cfg.sunColor);
  sun.position.set(...cfg.sunPos);

  while (worldGroup.children.length) worldGroup.remove(worldGroup.children[0]);

  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(2400, 2400),
    new THREE.MeshStandardMaterial({ color: cfg.groundColor, roughness: 0.96 })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -18;
  floor.receiveShadow = true;
  worldGroup.add(floor);

  const pts3d = cfg.points.map(([x, y, z]) => new THREE.Vector3(x, y, z));
  const curve = new THREE.CatmullRomCurve3(pts3d, true, "catmullrom", 0.5);
  const centerPts = curve.getSpacedPoints(SAMPLES);

  const roadCanvas = document.createElement("canvas");
  roadCanvas.width = 512; roadCanvas.height = 512;
  const rctx = roadCanvas.getContext("2d");
  rctx.fillStyle = cfg.roadTint; rctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 6500; i++) {
    const c = 20 + Math.floor(Math.random() * 24);
    rctx.fillStyle = `rgb(${c},${c + 3},${c + 8})`;
    rctx.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
  }
  rctx.fillStyle = cfg.neonCity ? "#22d3ee" : "#e2e8f0";
  rctx.fillRect(14, 0, 10, 512); rctx.fillRect(488, 0, 10, 512);
  rctx.setLineDash([36, 48]);
  rctx.strokeStyle = cfg.neonCity ? "rgba(236,72,153,0.75)" : "rgba(255,255,255,0.55)";
  rctx.lineWidth = 6;
  rctx.beginPath(); rctx.moveTo(256, 0); rctx.lineTo(256, 512); rctx.stroke();

  const roadTex = new THREE.CanvasTexture(roadCanvas);
  roadTex.wrapS = roadTex.wrapT = THREE.RepeatWrapping; roadTex.repeat.set(1, 46);

  const roadPos = [], roadUVs = [], roadIdx = [], kerbPos = [], kerbIdx = [], underPos = [], underIdx = [];
  for (let i = 0; i < SAMPLES; i++) {
    const p = centerPts[i];
    const next = centerPts[(i + 1) % SAMPLES];
    const tan = new THREE.Vector3().subVectors(next, p).setY(0).normalize();
    const right = new THREE.Vector3(-tan.z, 0, tan.x);

    const l = p.clone().addScaledVector(right, -ROAD_HALF);
    const r = p.clone().addScaledVector(right, ROAD_HALF);
    roadPos.push(l.x, p.y, l.z, r.x, p.y, r.z);
    roadUVs.push(0, i / 7.5, 1, i / 7.5);

    const kl = p.clone().addScaledVector(right, -(ROAD_HALF + 3));
    const kr = p.clone().addScaledVector(right, ROAD_HALF + 3);
    kerbPos.push(kl.x, p.y + 0.12, kl.z, l.x, p.y + 0.12, l.z, r.x, p.y + 0.12, r.z, kr.x, p.y + 0.12, kr.z);

    const ul = p.clone().addScaledVector(right, -(ROAD_HALF + 6));
    const ur = p.clone().addScaledVector(right, ROAD_HALF + 6);
    underPos.push(ul.x, p.y - 0.12, ul.z, ur.x, p.y - 0.12, ur.z);

    const a = i * 2, b = ((i + 1) % SAMPLES) * 2;
    roadIdx.push(a, b, a + 1, a + 1, b, b + 1);
    underIdx.push(a, b, a + 1, a + 1, b, b + 1);
    const ka = i * 4, kb = ((i + 1) % SAMPLES) * 4;
    kerbIdx.push(ka, kb, ka + 1, ka + 1, kb, kb + 1, ka + 2, kb + 2, ka + 3, ka + 3, kb + 2, kb + 3);
  }

  const underGeo = new THREE.BufferGeometry();
  underGeo.setAttribute("position", new THREE.Float32BufferAttribute(underPos, 3));
  underGeo.setIndex(underIdx); underGeo.computeVertexNormals();
  worldGroup.add(new THREE.Mesh(underGeo, new THREE.MeshStandardMaterial({ map: makeDirtTexture(cfg.runoffBase), roughness: 0.92 })));

  const roadGeo = new THREE.BufferGeometry();
  roadGeo.setAttribute("position", new THREE.Float32BufferAttribute(roadPos, 3));
  roadGeo.setAttribute("uv", new THREE.Float32BufferAttribute(roadUVs, 2));
  roadGeo.setIndex(roadIdx); roadGeo.computeVertexNormals();
  const roadMesh = new THREE.Mesh(roadGeo, new THREE.MeshStandardMaterial({ map: roadTex, roughness: 0.45, metalness: 0.18 }));
  roadMesh.receiveShadow = true;
  worldGroup.add(roadMesh);

  const kerbGeo = new THREE.BufferGeometry();
  kerbGeo.setAttribute("position", new THREE.Float32BufferAttribute(kerbPos, 3));
  kerbGeo.setIndex(kerbIdx); kerbGeo.computeVertexNormals();
  const kerbColors = [];
  for (let i = 0; i < SAMPLES; i++) {
    const c = i % 2 === 0 ? cfg.kerbA : cfg.kerbB;
    for (let v = 0; v < 4; v++) kerbColors.push(...c);
  }
  kerbGeo.setAttribute("color", new THREE.Float32BufferAttribute(kerbColors, 3));
  worldGroup.add(new THREE.Mesh(kerbGeo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, side: THREE.DoubleSide })));

  const pillarMat = new THREE.MeshStandardMaterial({ color: "#334155", roughness: 0.7, metalness: 0.4 });
  const glowColors = ["#22d3ee", "#ec4899", "#facc15", "#a855f7"];
  for (let i = 0; i < SAMPLES; i += 10) {
    const p = centerPts[i];
    const next = centerPts[(i + 1) % SAMPLES];
    const tan = new THREE.Vector3().subVectors(next, p).setY(0).normalize();
    const right = new THREE.Vector3(-tan.z, 0, tan.x);

    if (p.y > 4 && i % 20 === 0) {
      const h = p.y + 18;
      const pil = new THREE.Mesh(new THREE.BoxGeometry(5.5, h, 5.5), pillarMat);
      pil.position.set(p.x, p.y - h / 2, p.z);
      worldGroup.add(pil);
    }

    const lp = p.clone().addScaledVector(right, ROAD_HALF + 5.2);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.45, 16, 6), pillarMat);
    pole.position.set(lp.x, p.y + 8, lp.z);
    worldGroup.add(pole);
    const bulb = new THREE.Mesh(
      new THREE.BoxGeometry(3.8, 0.9, 1.2),
      new THREE.MeshBasicMaterial({ color: cfg.neonCity ? glowColors[(i / 10) % glowColors.length] : "#fef9c3" })
    );
    bulb.position.set(lp.x, p.y + 16, lp.z);
    bulb.lookAt(p.x, p.y, p.z);
    worldGroup.add(bulb);
  }

  if (cfg.neonCity) {
    for (let i = 0; i < 48; i++) {
      const a = (i / 48) * Math.PI * 2;
      const dist = 335 + (i % 3) * 65;
      const h = 75 + (i % 6) * 32;
      const w = 28 + (i % 3) * 14;
      const bld = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), new THREE.MeshStandardMaterial({ color: "#0f172a", roughness: 0.4, metalness: 0.6 }));
      bld.position.set(Math.cos(a) * dist, h / 2 - 18, Math.sin(a) * dist);
      worldGroup.add(bld);
      const strip = new THREE.Mesh(new THREE.BoxGeometry(w + 0.8, 2.6, w + 0.8), new THREE.MeshBasicMaterial({ color: glowColors[i % glowColors.length] }));
      strip.position.set(bld.position.x, h - 24, bld.position.z);
      worldGroup.add(strip);
    }
  }

  const startPt = curve.getPointAt(0);
  const startTan = curve.getTangentAt(0).setY(0).normalize();
  const arch = new THREE.Group();
  const pL = new THREE.Mesh(new THREE.BoxGeometry(3, 20, 3), pillarMat); pL.position.set(-ROAD_HALF - 2.5, 10, 0);
  const pR = pL.clone(); pR.position.x = ROAD_HALF + 2.5;
  const beam = new THREE.Mesh(new THREE.BoxGeometry(ROAD_HALF * 2 + 9, 4, 3), new THREE.MeshStandardMaterial({ color: "#ec4899", emissive: "#be185d", emissiveIntensity: 0.85 }));
  beam.position.set(0, 19, 0);
  arch.add(pL, pR, beam);
  arch.position.set(startPt.x, startPt.y, startPt.z);
  arch.rotation.y = Math.atan2(startTan.x, startTan.z);
  worldGroup.add(arch);

  const checkerCanvas = document.createElement("canvas");
  checkerCanvas.width = 256; checkerCanvas.height = 64;
  const cctx = checkerCanvas.getContext("2d");
  for (let y = 0; y < 2; y++) for (let x = 0; x < 16; x++) {
    cctx.fillStyle = (x + y) % 2 === 0 ? "#ffffff" : "#0f172a";
    cctx.fillRect(x * 16, y * 32, 16, 32);
  }
  const finishLine = new THREE.Mesh(
    new THREE.PlaneGeometry(ROAD_HALF * 2, 6.5),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(checkerCanvas), side: THREE.DoubleSide })
  );
  finishLine.rotation.x = -Math.PI / 2;
  finishLine.position.set(startPt.x, startPt.y + 0.14, startPt.z);
  finishLine.rotation.z = Math.atan2(startTan.x, startTan.z);
  worldGroup.add(finishLine);

  const boostPads = [0.14, 0.36, 0.58, 0.82].map((t) => {
    const pt = curve.getPointAt(t);
    const tan = curve.getTangentAt(t).setY(0).normalize();
    const pad = new THREE.Mesh(new THREE.BoxGeometry(11, 0.4, 15), new THREE.MeshBasicMaterial({ color: "#00f5a0" }));
    pad.position.set(pt.x, pt.y + 0.25, pt.z);
    pad.rotation.y = Math.atan2(tan.x, tan.z);
    worldGroup.add(pad);
    return { pt, radius: 10 };
  });

  const itemBoxes = [0.08, 0.24, 0.44, 0.66, 0.88].map((t) => {
    const pt = curve.getPointAt(t);
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(4.4, 4.4, 4.4),
      new THREE.MeshStandardMaterial({ color: "#facc15", emissive: "#ea580c", emissiveIntensity: 0.85, metalness: 0.75, roughness: 0.15 })
    );
    mesh.position.set(pt.x, pt.y + 3.2, pt.z);
    worldGroup.add(mesh);
    return { mesh, active: true, respawn: 0 };
  });

  return { curve, centerPts, boostPads, itemBoxes };
}
