import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

const loader = new GLTFLoader();
let cachedGlbScene = null;
let glbChecked = false;
const USE_EXTERNAL_KART_GLB = false; // ubah ke true kalau assets/kart.glb sudah di-upload

export function tryLoadExternalKartGlb(onReady) {
  if (!USE_EXTERNAL_KART_GLB) return;
  if (glbChecked) {
    if (cachedGlbScene) onReady(cachedGlbScene);
    return;
  }
  glbChecked = true;
  loader.load(
    "./assets/kart.glb",
    (gltf) => {
      cachedGlbScene = gltf.scene;
      onReady(cachedGlbScene);
    },
    undefined,
    () => {} // fallback ke procedural kart jika file belum ada
  );
}

export function buildKartMesh(color, accent = "#ffffff") {
  const g = new THREE.Group();
  const paint = new THREE.MeshPhysicalMaterial({ color, roughness: 0.14, metalness: 0.7, clearcoat: 1.0 });
  const dark = new THREE.MeshStandardMaterial({ color: "#0f172a", roughness: 0.5, metalness: 0.5 });
  const chrome = new THREE.MeshStandardMaterial({ color: "#f1f5f9", roughness: 0.15, metalness: 0.95 });

  const procedural = new THREE.Group();
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(4.3, 0.85, 7.8), dark); chassis.position.y = 1.05; procedural.add(chassis);
  const rearBody = new THREE.Mesh(new THREE.BoxGeometry(3.8, 1.0, 3.4), paint); rearBody.position.set(0, 1.55, 0.5); procedural.add(rearBody);
  const frontBody = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.78, 3.2), paint); frontBody.position.set(0, 1.38, -2.5); procedural.add(frontBody);
  const splitter = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.25, 1.4), new THREE.MeshStandardMaterial({ color: accent, roughness: 0.3, metalness: 0.5 }));
  splitter.position.set(0, 0.95, -4.2); procedural.add(splitter);

  const sL = new THREE.Mesh(new THREE.BoxGeometry(0.32, 1.85, 0.9), dark); sL.position.set(-1.75, 2.35, 3.2);
  const sR = sL.clone(); sR.position.x = 1.75;
  const wing = new THREE.Mesh(new THREE.BoxGeometry(5.1, 0.26, 1.4), paint); wing.position.set(0, 3.22, 3.35);
  procedural.add(sL, sR, wing);

  const tailMat = new THREE.MeshBasicMaterial({ color: "#ff2d55" });
  const tL = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.32, 0.2), tailMat); tL.position.set(-1.25, 1.55, 3.9);
  const tR = tL.clone(); tR.position.x = 1.25; procedural.add(tL, tR);

  const torso = new THREE.Mesh(new THREE.BoxGeometry(1.85, 1.35, 1.45), paint); torso.position.set(0, 2.3, 0.6); procedural.add(torso);
  const helm = new THREE.Mesh(new THREE.SphereGeometry(1.04, 18, 18), new THREE.MeshPhysicalMaterial({ color: "#fde047", roughness: 0.14, clearcoat: 1 }));
  helm.position.set(0, 3.45, 0.6); procedural.add(helm);
  const visor = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.44, 0.8), new THREE.MeshPhysicalMaterial({ color: "#090d16", metalness: 0.95, roughness: 0.05 }));
  visor.position.set(0, 3.5, -0.15); procedural.add(visor);

  const tireGeo = new THREE.CylinderGeometry(1.26, 1.26, 1.3, 18); tireGeo.rotateZ(Math.PI / 2);
  const hubGeo = new THREE.CylinderGeometry(0.68, 0.68, 1.36, 12); hubGeo.rotateZ(Math.PI / 2);
  [[-2.58, 1.26, -2.5], [2.58, 1.26, -2.5], [-2.75, 1.32, 2.55], [2.75, 1.32, 2.55]].forEach(([x, y, z]) => {
    const w = new THREE.Mesh(tireGeo, dark); w.position.set(x, y, z);
    const h = new THREE.Mesh(hubGeo, chrome); h.position.set(x, y, z); procedural.add(w, h);
  });

  g.add(procedural);

  const flameMat = new THREE.MeshBasicMaterial({ color: "#38bdf8" });
  const fL = new THREE.Mesh(new THREE.ConeGeometry(0.55, 2.8, 8), flameMat); fL.rotation.x = Math.PI / 2; fL.position.set(-0.9, 1.45, 5.5);
  const fR = fL.clone(); fR.position.x = 0.9; fL.visible = fR.visible = false;
  g.add(fL, fR);

  const view = { group: g, fL, fR, flameMat };
  tryLoadExternalKartGlb((glbScene) => {
    const clone = glbScene.clone(true);
    clone.scale.set(2.4, 2.4, 2.4);
    g.remove(procedural);
    g.add(clone);
  });

  return view;
}
