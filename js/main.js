import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { RACERS_CFG, ROAD_HALF, SAMPLES, TOTAL_LAPS } from "./config.js";
import { SoundEngine } from "./audio.js";
import { buildTrack } from "./track.js";
import { buildKartMesh } from "./kart.js";

const canvas = document.getElementById("scene");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.18;

const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
const camera = new THREE.PerspectiveCamera(64, window.innerWidth / window.innerHeight, 0.4, 1800);

// Post-processing: Bloom untuk pendaran neon, boost flame, dan item box
const composer = new EffectComposer(renderer);
const renderPass = new RenderPass(scene, camera);
const bloomPass = new UnrealBloomPass(
  new THREE.Vector2(window.innerWidth, window.innerHeight),
  0.65, // strength
  0.45, // radius
  0.78  // threshold
);
composer.addPass(renderPass);
composer.addPass(bloomPass);

scene.add(new THREE.HemisphereLight("#fed7aa", "#0f172a", 1.1));
const sun = new THREE.DirectionalLight("#fff1d6", 2.2);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -360; sun.shadow.camera.right = 360;
sun.shadow.camera.top = 360; sun.shadow.camera.bottom = -360;
scene.add(sun);

// Dynamic PointLights di sekitar kart pemain (underglow + head/boost rim)
const kartUnderLight = new THREE.PointLight("#22d3ee", 14, 42, 1.6);
const kartBoostLight = new THREE.PointLight("#ec4899", 0, 55, 1.5);
scene.add(kartUnderLight, kartBoostLight);

const worldGroup = new THREE.Group();
scene.add(worldGroup);

const sfx = new SoundEngine();
let currentMapKey = "neon";
let trackData = null;
let racers = [], bananas = [], sparks = [];
let raceTime = 0, finished = false, countdownTimer = 0, lastCountShown = "";

const bananaGeo = new THREE.ConeGeometry(1.4, 2.6, 6);
const bananaMat = new THREE.MeshStandardMaterial({ color: "#facc15", roughness: 0.35 });
const sparkGeo = new THREE.SphereGeometry(0.55, 6, 6);

function applyMapLightingPreset(mapKey) {
  if (mapKey === "neon") {
    bloomPass.strength = 0.72;
    bloomPass.threshold = 0.72;
    bloomPass.radius = 0.5;
    kartUnderLight.color.set("#22d3ee");
    kartUnderLight.intensity = 16;
  } else if (mapKey === "canyon") {
    bloomPass.strength = 0.36;
    bloomPass.threshold = 0.86;
    bloomPass.radius = 0.35;
    kartUnderLight.color.set("#fb923c");
    kartUnderLight.intensity = 10;
  } else {
    bloomPass.strength = 0.25;
    bloomPass.threshold = 0.9;
    bloomPass.radius = 0.3;
    kartUnderLight.color.set("#7dd3fc");
    kartUnderLight.intensity = 8;
  }
}

function spawnSpark(x, y, z, color) {
  const m = new THREE.Mesh(sparkGeo, new THREE.MeshBasicMaterial({ color }));
  m.position.set(x, y, z);
  scene.add(m);
  sparks.push({ m, vx: (Math.random() - 0.5) * 14, vy: 4 + Math.random() * 6, vz: (Math.random() - 0.5) * 14, life: 0.28 });
}

function initRace(mapKey = currentMapKey) {
  currentMapKey = mapKey;
  trackData = buildTrack(mapKey, worldGroup, scene, pmrem, sun);
  applyMapLightingPreset(mapKey);

  racers.forEach((r) => scene.remove(r.view.group));
  bananas.forEach((b) => scene.remove(b.mesh));
  sparks.forEach((s) => scene.remove(s.m));
  bananas = []; sparks = []; raceTime = 0; finished = false;
  countdownTimer = 2.6; lastCountShown = "";
  document.getElementById("overlay").classList.remove("show");
  document.getElementById("itemSlot").textContent = "–";

  racers = RACERS_CFG.map((cfg) => {
    const t = (cfg.tOffset + 1) % 1;
    const pt = trackData.curve.getPointAt(t);
    const tan = trackData.curve.getTangentAt(t).setY(0).normalize();
    const right = new THREE.Vector3(-tan.z, 0, tan.x);
    const view = buildKartMesh(cfg.color, cfg.accent);
    scene.add(view.group);
    const pos = pt.clone().addScaledVector(right, cfg.lat);
    return {
      ...cfg, view, t, x: pos.x, y: pt.y, z: pos.z, heading: Math.atan2(-tan.x, -tan.z),
      speed: 0, lap: 1, prevT: t, progress: 0,
      item: null, boost: 0, star: 0, spin: 0, driftCharge: 0, drifting: false, done: false
    };
  });
}

const keys = {};
const touch = { left: false, right: false, gas: false, drift: false };
window.addEventListener("keydown", (e) => {
  sfx.unlock();
  keys[e.code] = true;
  if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.code)) e.preventDefault();
  if (e.code === "KeyR") initRace();
  if ((e.code === "Space" || e.code === "KeyX") && !e.repeat) useItem(racers[0]);
});
window.addEventListener("keyup", (e) => { keys[e.code] = false; });

function bindBtn(id, prop) {
  const el = document.getElementById(id);
  const set = (v) => { if (v) sfx.unlock(); touch[prop] = v; el.classList.toggle("active", v); };
  el.addEventListener("pointerdown", (e) => { e.preventDefault(); set(true); });
  el.addEventListener("pointerup", (e) => { e.preventDefault(); set(false); });
  el.addEventListener("pointercancel", () => set(false));
  el.addEventListener("pointerleave", () => set(false));
  el.addEventListener("touchstart", (e) => { e.preventDefault(); set(true); }, { passive: false });
  el.addEventListener("touchend", (e) => { e.preventDefault(); set(false); }, { passive: false });
}
bindBtn("tGas", "gas"); bindBtn("tDrift", "drift"); bindBtn("tLeft", "left"); bindBtn("tRight", "right");
document.getElementById("tItem").addEventListener("pointerdown", (e) => { e.preventDefault(); sfx.unlock(); useItem(racers[0]); });

function giveItem(r) {
  const pool = ["🍄", "🍌", "⭐"];
  r.item = pool[Math.floor(Math.random() * pool.length)];
  if (r.isPlayer) { document.getElementById("itemSlot").textContent = r.item; sfx.beep(740, 0.14); }
}

function useItem(r) {
  if (!r || !r.item || finished || countdownTimer > 0) return;
  const it = r.item; r.item = null;
  if (r.isPlayer) document.getElementById("itemSlot").textContent = "–";
  if (it === "🍄") { r.boost = 1.6; if (r.isPlayer) sfx.beep(520, 0.25, 0.1, "sawtooth"); }
  else if (it === "⭐") { r.star = 4.4; r.boost = 4.4; if (r.isPlayer) sfx.beep(880, 0.35, 0.12); }
  else if (it === "🍌") {
    const mesh = new THREE.Mesh(bananaGeo, bananaMat);
    mesh.position.set(r.x + Math.sin(r.heading) * 7.5, r.y + 1.3, r.z + Math.cos(r.heading) * 7.5);
    scene.add(mesh);
    bananas.push({ mesh, x: mesh.position.x, z: mesh.position.z, life: 14 });
    if (r.isPlayer) sfx.beep(310, 0.12);
  }
}

function nearestTrackT(x, z, hintT) {
  let bestT = hintT, bestD = Infinity;
  for (let k = -22; k <= 22; k++) {
    const tt = (hintT + k / SAMPLES + 1) % 1;
    const pt = trackData.curve.getPointAt(tt);
    const d = (pt.x - x) ** 2 + (pt.z - z) ** 2;
    if (d < bestD) { bestD = d; bestT = tt; }
  }
  return { t: bestT, dist: Math.sqrt(bestD) };
}

function getRank(target) {
  return [...racers].sort((a, b) => b.progress - a.progress).indexOf(target) + 1;
}

const clock = new THREE.Clock();
const cdEl = document.getElementById("countdown");
const mm = document.getElementById("minimap");
const mctx = mm.getContext("2d");

function drawMinimap() {
  mctx.clearRect(0, 0, mm.width, mm.height);
  const scale = 0.155, ox = mm.width / 2, oy = mm.height / 2 + 4;
  mctx.beginPath();
  trackData.centerPts.forEach((pt, i) => {
    const mx = ox + pt.x * scale, my = oy + pt.z * scale;
    i === 0 ? mctx.moveTo(mx, my) : mctx.lineTo(mx, my);
  });
  mctx.closePath();
  mctx.strokeStyle = "rgba(56,189,248,0.7)"; mctx.lineWidth = 4.5; mctx.stroke();
  racers.forEach((r) => {
    mctx.fillStyle = r.color;
    mctx.beginPath(); mctx.arc(ox + r.x * scale, oy + r.z * scale, r.isPlayer ? 4.2 : 2.8, 0, Math.PI * 2); mctx.fill();
  });
}

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);

  if (countdownTimer > 0) {
    countdownTimer = Math.max(0, countdownTimer - dt);
    const label = countdownTimer > 1.7 ? "3" : countdownTimer > 0.9 ? "2" : countdownTimer > 0.1 ? "1" : "GO!";
    if (label !== lastCountShown) {
      lastCountShown = label;
      cdEl.textContent = label;
      cdEl.classList.add("show");
      sfx.beep(label === "GO!" ? 880 : 440, label === "GO!" ? 0.35 : 0.15, 0.1);
    }
    if (countdownTimer <= 0) setTimeout(() => cdEl.classList.remove("show"), 450);
  } else if (!finished) {
    raceTime += dt;
  }

  for (const box of trackData.itemBoxes) {
    box.mesh.rotation.y += dt * 2.4; box.mesh.rotation.x += dt * 1.2;
    box.mesh.visible = box.active;
    if (!box.active && (box.respawn -= dt) <= 0) box.active = true;
  }

  for (const r of racers) {
    const near = nearestTrackT(r.x, r.z, r.t);
    const roadPt = trackData.curve.getPointAt(near.t);
    r.y += (roadPt.y - r.y) * 0.25;

    if (countdownTimer <= 0) {
      if (r.spin > 0) {
        r.spin -= dt; r.heading += dt * 11; r.speed *= 0.92;
      } else {
        if (r.boost > 0) r.boost = Math.max(0, r.boost - dt);
        if (r.star > 0) r.star = Math.max(0, r.star - dt);

        const offRoad = near.dist > ROAD_HALF + 5 && r.star <= 0;
        const topSpeed = (r.isPlayer ? 98 : 84) * (r.boost > 0 ? 1.42 : 1) * (offRoad ? 0.65 : 1);

        if (r.isPlayer) {
          const gas = keys["KeyW"] || keys["ArrowUp"] || touch.gas;
          const left = keys["KeyA"] || keys["ArrowLeft"] || touch.left;
          const right = keys["KeyD"] || keys["ArrowRight"] || touch.right;
          const drift = keys["ShiftLeft"] || keys["ShiftRight"] || touch.drift;

          if (gas) r.speed = Math.min(topSpeed, r.speed + dt * 62);
          else r.speed *= 0.965;

          const steer = (left ? 1 : 0) - (right ? 1 : 0);
          if (Math.abs(r.speed) > 2) {
            const rate = drift && steer !== 0 ? 2.65 : 2.02;
            r.heading += steer * rate * dt * Math.min(1, Math.abs(r.speed) / 45);
          }
          if (drift && steer !== 0 && r.speed > 38) {
            r.driftCharge = Math.min(3.0, r.driftCharge + dt); r.drifting = true;
            if (Math.random() < 0.45) spawnSpark(r.x + Math.sin(r.heading) * 3.5, r.y + 0.8, r.z + Math.cos(r.heading) * 3.5, r.driftCharge >= 2.0 ? "#f97316" : "#38bdf8");
          } else {
            if (r.drifting && r.driftCharge >= 1.0) {
              r.boost = Math.max(r.boost, r.driftCharge >= 2.0 ? 1.7 : 0.95);
              sfx.beep(620, 0.2, 0.1, "sawtooth");
            }
            r.driftCharge = 0; r.drifting = false;
          }
        } else {
          const target = trackData.curve.getPointAt((near.t + 0.03) % 1);
          const desired = Math.atan2(-(target.x - r.x), -(target.z - r.z));
          let diff = desired - r.heading;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          r.heading += Math.max(-2.5 * dt, Math.min(2.5 * dt, diff));
          r.speed = Math.min(topSpeed, r.speed + dt * 52);
          if (r.item && Math.random() < 0.008) useItem(r);
        }

        r.x -= Math.sin(r.heading) * r.speed * dt;
        r.z -= Math.cos(r.heading) * r.speed * dt;

        const after = nearestTrackT(r.x, r.z, r.t);
        if (r.prevT > 0.85 && after.t < 0.15 && !r.done) {
          r.lap++;
          if (r.isPlayer && r.lap <= TOTAL_LAPS) sfx.beep(660, 0.28);
          if (r.lap > TOTAL_LAPS) {
            r.done = true;
            if (r.isPlayer && !finished) {
              finished = true;
              const rk = getRank(r);
              document.getElementById("ovTitle").textContent = rk === 1 ? "🏆 JUARA 1!" : `FINISH #${rk}`;
              document.getElementById("ovDesc").textContent = `Waktu: ${raceTime.toFixed(1)}s • ${document.getElementById("mapSelect").selectedOptions[0].text}`;
              document.getElementById("overlay").classList.add("show");
            }
          }
        }
        r.prevT = after.t; r.t = after.t; r.progress = (r.lap - 1) + r.t;

        for (const pad of trackData.boostPads) {
          if (Math.hypot(r.x - pad.pt.x, r.z - pad.pt.z) < pad.radius) {
            if (r.isPlayer && r.boost < 0.3) sfx.beep(580, 0.22, 0.1, "sawtooth");
            r.boost = Math.max(r.boost, 1.3);
          }
        }
        for (const box of trackData.itemBoxes) {
          if (box.active && !r.item && Math.hypot(r.x - box.mesh.position.x, r.z - box.mesh.position.z) < 6.5) {
            box.active = false; box.respawn = 5; giveItem(r);
          }
        }
      }
    }

    r.view.group.position.set(r.x, r.y + 0.15, r.z);
    r.view.group.rotation.y = r.heading;
    const boostOn = r.boost > 0;
    r.view.fL.visible = r.view.fR.visible = boostOn;
    r.view.flameMat.color.set(r.star > 0 ? "#fde047" : "#38bdf8");
  }

  for (let i = sparks.length - 1; i >= 0; i--) {
    const s = sparks[i];
    s.life -= dt;
    s.m.position.x += s.vx * dt; s.m.position.y += s.vy * dt; s.m.position.z += s.vz * dt;
    s.m.scale.setScalar(Math.max(0.01, s.life * 3.5));
    if (s.life <= 0) { scene.remove(s.m); sparks.splice(i, 1); }
  }

  for (let i = bananas.length - 1; i >= 0; i--) {
    const b = bananas[i];
    b.life -= dt; b.mesh.rotation.y += dt * 3;
    let hit = false;
    for (const r of racers) {
      if (Math.hypot(r.x - b.x, r.z - b.z) < 4.5 && r.star <= 0) { r.spin = 0.9; hit = true; break; }
    }
    if (hit || b.life <= 0) { scene.remove(b.mesh); bananas.splice(i, 1); }
  }

  const p = racers[0];
  sfx.setEngineSpeed(p.speed, p.boost > 0);

  // Update dynamic point lights around player kart
  kartUnderLight.position.set(p.x, p.y + 2.4, p.z);
  if (p.star > 0) {
    kartBoostLight.color.setHSL((raceTime * 1.4) % 1, 1, 0.58);
    kartBoostLight.intensity = 28;
  } else if (p.boost > 0) {
    kartBoostLight.color.set("#38bdf8");
    kartBoostLight.intensity = 24;
  } else if (p.drifting) {
    kartBoostLight.color.set(p.driftCharge >= 2.0 ? "#f97316" : "#ec4899");
    kartBoostLight.intensity = 15;
  } else {
    kartBoostLight.intensity = 0;
  }
  kartBoostLight.position.set(
    p.x + Math.sin(p.heading) * 5.2,
    p.y + 2.2,
    p.z + Math.cos(p.heading) * 5.2
  );

  const shake = p.boost > 0 ? (Math.random() - 0.5) * 0.45 : 0;
  const camDist = 16.5 + (p.boost > 0 ? 2.6 : 0);
  const desiredCam = new THREE.Vector3(p.x + Math.sin(p.heading) * camDist + shake, p.y + 7.6 + shake, p.z + Math.cos(p.heading) * camDist);
  camera.position.lerp(desiredCam, 0.16);
  camera.lookAt(p.x - Math.sin(p.heading) * 18, p.y + 2.4, p.z - Math.cos(p.heading) * 18);
  camera.fov += ((p.boost > 0 ? 82 : 64) - camera.fov) * 0.12;
  camera.updateProjectionMatrix();

  document.getElementById("speedLines").style.opacity = p.boost > 0 ? "1" : "0";
  document.getElementById("posNum").textContent = getRank(p);
  document.getElementById("lapVal").textContent = `${Math.min(TOTAL_LAPS, p.lap)}/${TOTAL_LAPS}`;
  document.getElementById("timeVal").textContent = `${raceTime.toFixed(1)}s`;
  document.getElementById("kmhVal").textContent = Math.round(p.speed * 2.35);
  document.getElementById("driftState").textContent = p.driftCharge >= 2.0 ? "ULTRA!" : (p.drifting ? "DRIFT" : "");
  document.getElementById("boostFill").style.width = `${Math.min(100, (p.driftCharge / 2.2) * 100 || (p.boost > 0 ? 100 : 0))}%`;

  drawMinimap();
  composer.render();
}

window.addEventListener("resize", () => {
  const w = window.innerWidth;
  const h = window.innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
  composer.setSize(w, h);
  bloomPass.setSize(w, h);
});
document.getElementById("soundBtn").addEventListener("click", (e) => {
  e.target.textContent = sfx.toggle() ? "🔊 SFX" : "🔇 Mute";
});
document.getElementById("mapSelect").addEventListener("change", (e) => initRace(e.target.value));
document.getElementById("restartBtn").addEventListener("click", () => initRace());
document.getElementById("ovBtn").addEventListener("click", () => initRace());

initRace("neon");
animate();
