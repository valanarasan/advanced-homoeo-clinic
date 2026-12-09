/* Photoreal models for the scene: a studio light environment, a dual-head stethoscope,
   the remedy capsule and the instanced sugar globules. Units: the stethoscope is ~5.1 tall. */
import * as THREE from "three";
import { clamp, ease } from "../clinic.js";

const V = (x, y, z = 0) => new THREE.Vector3(x, y, z);
const mesh = (g, m) => { const o = new THREE.Mesh(g, m); o.castShadow = true; return o; };
const canvasTex = (w, h, draw, srgb = true) => {
  const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = 8; return t;
};
// Seeded noise so every load looks the same
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

/* --- Studio environment: softboxes and strip lights, so chrome shows real reflections --- */
export function studio(renderer) {
  const s = new THREE.Scene();
  const room = new THREE.Mesh(new THREE.BoxGeometry(24, 14, 24), new THREE.MeshBasicMaterial({ color: 0x6c6862, side: THREE.BackSide }));
  s.add(room);
  const panel = (w, h, k, pos, color = 0xffffff) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), side: THREE.DoubleSide }));
    m.position.copy(pos); m.lookAt(0, 0, 0); s.add(m);
  };
  panel(7, 4.5, 7, V(-5, 5.5, 6));            // key softbox, top left front
  panel(1.2, 9, 4.5, V(8.5, 0, 2.5));         // tall strip, right
  panel(1, 7, 3, V(-8.5, 1, -5), 0xdff6f0);   // cool rim strip, back left
  panel(9, 2, 2.6, V(0, 6.8, -1));            // overhead
  panel(16, 8, .55, V(0, -6.8, 2), 0xe8dcc6); // warm floor bounce, like the page wallpaper
  const pm = new THREE.PMREMGenerator(renderer);
  const env = pm.fromScene(s, .025).texture;
  pm.dispose(); s.traverse(o => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } });
  return env;
}

/* --- Stethoscope: stainless binaurals, silicone ear tips, PVC tubing, dual-head chest piece --- */
// Clean, gently curved lines with satin black tubing.
export function stethoscope({ tubing = 0x0b0b0c, accent = 0xd3202f } = {}) {
  // micro texture for the tubing so it does not read as perfect CG plastic
  const grain = canvasTex(512, 64, (g, w, h) => { const id = g.createImageData(w, h); for (let i = 0; i < id.data.length; i += 4) { const v = 118 + rnd() * 20; id.data[i] = id.data[i + 1] = id.data[i + 2] = v; id.data[i + 3] = 255; } g.putImageData(id, 0, 0); }, false);
  grain.wrapS = grain.wrapT = THREE.RepeatWrapping; grain.repeat.set(60, 2);
  // brushed-steel direction (radial lathe lines) for the chest piece
  const brushed = canvasTex(1024, 64, (g, w, h) => { g.fillStyle = "#c8c8c8"; g.fillRect(0, 0, w, h); for (let x = 0; x < w; x++) { const v = 150 + rnd() * 90; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x, 0, 1, h); } }, false);
  brushed.wrapS = brushed.wrapT = THREE.RepeatWrapping;
  // diaphragm: satin black membrane with fine rings and printed lettering
  const dia = canvasTex(2048, 2048, (g, w) => {
    const c = w / 2; const gr = g.createRadialGradient(c * .8, c * .7, 0, c, c, c); gr.addColorStop(0, "#4a4f54"); gr.addColorStop(1, "#2c3034"); g.fillStyle = gr; g.fillRect(0, 0, w, w);
    for (let r = 4; r < c; r += 3) { g.strokeStyle = `rgba(255,255,255,${.02 + rnd() * .035})`; g.lineWidth = 1.2; g.beginPath(); g.arc(c, c, r, 0, 6.2832); g.stroke(); }
    g.strokeStyle = "rgba(200,206,212,.35)"; g.lineWidth = 6; g.beginPath(); g.arc(c, c, c * .9, 0, 6.2832); g.stroke();
    g.fillStyle = "rgba(225,229,233,.85)"; g.font = "700 84px Arial, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
    const txt = "ADVANCED HOMOEO CLINIC  ·  BENGALURU  ·  ", R = c * .76, chars = [...txt], step = 6.2832 / chars.length;
    chars.forEach((ch, i) => { const a = -Math.PI / 2 + i * step; g.save(); g.translate(c + Math.cos(a) * R, c + Math.sin(a) * R); g.rotate(a + Math.PI / 2); g.fillText(ch, 0, 0); g.restore(); });
  });

  const M = {
    tube: new THREE.MeshPhysicalMaterial({ color: tubing, roughness: .36, roughnessMap: grain, bumpMap: grain, bumpScale: .18, clearcoat: .55, clearcoatRoughness: .22, sheen: .35, sheenRoughness: .45, sheenColor: 0x6a6d70 }),
    tip: new THREE.MeshPhysicalMaterial({ color: 0x202224, roughness: .62, sheen: .6, sheenRoughness: .5, sheenColor: 0x707478 }),
    steel: new THREE.MeshPhysicalMaterial({ color: 0xdfe2e6, metalness: 1, roughness: .12, anisotropy: .5 }),
    chrome: new THREE.MeshPhysicalMaterial({ color: 0xf1f3f6, metalness: 1, roughness: .05, clearcoat: .5, clearcoatRoughness: .04 }),
    body: new THREE.MeshPhysicalMaterial({ color: 0xe9ebee, metalness: 1, roughness: .1, roughnessMap: brushed, anisotropy: .8, clearcoat: .3, clearcoatRoughness: .08, side: THREE.DoubleSide }),
    rubber: new THREE.MeshPhysicalMaterial({ color: 0x141516, roughness: .48, sheen: .35, sheenColor: 0x5a5e62 }),
    dia: new THREE.MeshPhysicalMaterial({ map: dia, roughness: .42, clearcoat: .6, clearcoatRoughness: .25 })
  };
  // centripetal splines never overshoot, so the curves stay clean and even
  const tube = (pts, r, mat, seg = 280, radial = 40) => mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, "centripetal"), seg, r, radial, false), mat);
  const lathe = (pts, seg = 200) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg);
  const smoothLathe = (pts, n = 120, seg = 160) => new THREE.LatheGeometry(new THREE.SplineCurve(pts.map(([x, y]) => new THREE.Vector2(x, y))).getPoints(n).map(p => new THREE.Vector2(Math.max(0, p.x), p.y)), seg);
  const UP = V(0, 1, 0);
  const model = new THREE.Group();

  // binaurals: steel ear tubes, silicone tips, chrome ferrules where they enter the tubing
  const tipGeo = smoothLathe([[0, 0], [.05, 0], [.056, .03], [.062, .06], [.088, .085], [.108, .13], [.116, .19], [.11, .245], [.09, .285], [.06, .31], [.03, .318], [0, .305]]);
  const ferruleGeo = new THREE.CylinderGeometry(.078, .078, .12, 64);
  [-1, 1].forEach(s => {
    const ear = new THREE.CatmullRomCurve3([V(.56 * s, 2.62, .3), V(.86 * s, 2.3, .12), V(.94 * s, 1.62, .02), V(.78 * s, .96), V(.5 * s, .56)], false, "centripetal");
    model.add(mesh(new THREE.TubeGeometry(ear, 220, .036, 40, false), M.steel));
    const start = ear.getPoint(0), out = ear.getTangent(0).negate();
    const tip = mesh(tipGeo, M.tip); tip.position.copy(start).addScaledVector(out, -.04); tip.quaternion.setFromUnitVectors(UP, out); model.add(tip);
    const fp = ear.getPoint(.61), ft = ear.getTangent(.61);
    const fer = mesh(ferruleGeo, M.chrome); fer.position.copy(fp); fer.quaternion.setFromUnitVectors(UP, ft); model.add(fer);
    const sl = [.62, .72, .84, .95, 1].map(t => ear.getPoint(t));
    model.add(tube([...sl, V(.27 * s, .12), V(.07 * s, -.3), V(0, -.6)], .068, M.tube, 200));
  });
  // Y-junction sleeve and the single lumen down to the chest piece
  const yj = mesh(new THREE.CylinderGeometry(.088, .082, .2, 64), M.tube); yj.position.set(0, -.45, 0); model.add(yj);
  model.add(tube([V(0, -.5), V(0, -1.2), V(.06, -1.9, .06), V(.36, -2.34, .18), V(.86, -2.4, .32), V(1.2, -2.08, .43), V(1.25, -1.62, .46)], .075, M.tube, 360));

  // chest piece stem and collar
  model.add(tube([V(1.25, -1.66, .46), V(1.25, -1.5, .475), V(1.25, -1.36, .49)], .046, M.chrome, 24, 32));
  const collar = mesh(smoothLathe([[.08, -.06], [.092, -.04], [.094, .03], [.084, .06], [.06, .07]], 40, 96), M.chrome); collar.position.set(1.25, -1.6, .46); model.add(collar);
  const ring = mesh(new THREE.TorusGeometry(.06, .012, 16, 64), M.steel); ring.position.set(1.25, -1.43, .48); ring.rotation.x = Math.PI / 2; model.add(ring);

  // dual-head chest piece: diaphragm faces the viewer, bell on the back
  const chest = new THREE.Group(); chest.position.set(1.25, -.9, .5); chest.rotation.set(-.14, -.4, 0);
  const axial = new THREE.Group(); axial.rotation.x = Math.PI / 2; chest.add(axial);   // lathe +Y becomes +Z (towards camera)
  axial.add(mesh(smoothLathe([[0, -.13], [.12, -.15], [.22, -.21], [.27, -.27], [.292, -.305], [.312, -.31], [.3, -.27], [.24, -.2], [.17, -.14], [.17, -.1], [.25, -.07], [.37, -.035], [.44, .01], [.462, .06], [.458, .1]], 160, 220), M.body));
  const bellRim = mesh(new THREE.TorusGeometry(.3, .03, 32, 200), M.rubber); bellRim.rotation.x = Math.PI / 2; bellRim.position.y = -.31; axial.add(bellRim);
  // polished bezel, then a thin non-chill rubber ring holding the membrane
  const bezel = mesh(new THREE.TorusGeometry(.44, .034, 40, 240), M.chrome); bezel.rotation.x = Math.PI / 2; bezel.position.y = .1; axial.add(bezel);
  const diaRim = mesh(new THREE.TorusGeometry(.41, .024, 32, 240), M.rubber); diaRim.rotation.x = Math.PI / 2; diaRim.position.y = .118; axial.add(diaRim);
  const diaGeo = new THREE.CircleGeometry(.398, 160, 0, Math.PI * 2);
  const p = diaGeo.attributes.position; for (let i = 0; i < p.count; i++) { const r = Math.hypot(p.getX(i), p.getY(i)) / .398; p.setZ(i, .016 * (1 - r * r)); }
  diaGeo.computeVertexNormals();
  const membrane = mesh(diaGeo, M.dia); membrane.position.z = .118; chest.add(membrane);
  const pulses = [0, 1].map(() => { const pm = new THREE.Mesh(new THREE.TorusGeometry(.15, .011, 12, 160), new THREE.MeshBasicMaterial({ color: accent, transparent: true, opacity: 0, depthWrite: false })); pm.position.z = .14; chest.add(pm); return pm; });
  model.add(chest);

  model.position.set(-.45, -.05, 0);   // centre the instrument on the group origin
  const g = new THREE.Group(); g.add(model);
  g.chest = chest;
  // heartbeat rings on the diaphragm: call each frame with elapsed seconds and a 0..1 strength
  g.beat = (time, k = 1) => pulses.forEach((pm, i) => { const ph = (time * 1.15 + i * .5) % 1; pm.scale.setScalar(1 + ph * 1.7); pm.material.opacity = (1 - ph) * .85 * k; });
  return g;
}

/* --- Capsule: red cap over a blue body, local axis Y, ~2.3 long --- */
export function capsule({ capColor = 0xd3202f, bodyColor = 0x1546a8, band = 0xd9a740, label = "ADVANCED HOMOEO" } = {}) {
  const R = .46, T = .035, CYL = .72, overlap = .28;
  const shell = (r, h) => {
    const pts = [], n = 28;
    for (let i = n; i >= 0; i--) { const a = (i / n) * Math.PI / 2; pts.push(new THREE.Vector2(Math.cos(a) * (r - T), h + Math.sin(a) * (r - T))); }
    pts.push(new THREE.Vector2(r - T, 0), new THREE.Vector2(r - T * .5, -T * .2), new THREE.Vector2(r, 0));
    for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI / 2; pts.push(new THREE.Vector2(Math.cos(a) * r, h + Math.sin(a) * r)); }
    return new THREE.LatheGeometry(pts, 160);
  };
  const gel = c => new THREE.MeshPhysicalMaterial({ color: c, roughness: .16, clearcoat: 1, clearcoatRoughness: .04, sheen: .35, sheenColor: 0xffffff, side: THREE.DoubleSide });
  const g = new THREE.Group(), top = new THREE.Group(), bot = new THREE.Group();
  top.add(mesh(shell(R + .012, CYL * .62), gel(capColor)));
  const botM = mesh(shell(R, CYL), gel(bodyColor)); botM.rotation.x = Math.PI; bot.add(botM);
  const printTex = canvasTex(2048, 160, (c, w, h) => { c.fillStyle = "rgba(255,255,255,.95)"; c.font = "700 84px Arial, sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; for (let k = 0; k < 3; k++) c.fillText(label, w * (k + .5) / 3, h / 2 + 4); });
  const print = new THREE.Mesh(new THREE.CylinderGeometry(R + .003, R + .003, .16, 160, 1, true), new THREE.MeshPhysicalMaterial({ map: printTex, transparent: true, roughness: .3, clearcoat: 1, depthWrite: false }));
  print.position.y = -CYL * .55; bot.add(print);
  const ring = mesh(new THREE.TorusGeometry(R + .016, .012, 16, 160), new THREE.MeshPhysicalMaterial({ color: band, metalness: 1, roughness: .2 }));
  ring.rotation.x = Math.PI / 2; ring.position.y = .02; top.add(ring);
  top.position.y = -overlap;
  g.add(top, bot);
  g.userData = { inner: { radius: R - T - .02, top: CYL * .62 + R * .6 - overlap, bottom: -CYL - R * .6 } };
  g.halves = { top, bot };
  return g;
}

/* --- Globule layouts --- */
export const shapes = {
  insideCapsule(n, cap) { const { radius, top, bottom } = cap.userData.inner, out = []; for (let i = 0; i < n; i++) { const a = rnd() * 6.283, r = Math.sqrt(rnd()) * radius * .82; out.push(V(Math.cos(a) * r, bottom * .6 + rnd() * (top - bottom * .6), Math.sin(a) * r)); } return out; },
  heart(n, s = 1.6) { const out = []; for (let i = 0; i < n; i++) { const t = rnd() * 6.283, k = Math.sqrt(rnd()); const x = 16 * Math.pow(Math.sin(t), 3), y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t); out.push(V(x / 16 * s * k, y / 16 * s * k + .2, (rnd() - .5) * .5)); } return out; }
};

/* --- Globules: instanced sugar pills that morph between layouts --- */
export function globules(n = 400, { radius = .055, color = 0xfbfaf6 } = {}) {
  const mat = new THREE.MeshPhysicalMaterial({ color, roughness: .45, sheen: .7, sheenRoughness: .6, sheenColor: 0xffffff, clearcoat: .3, clearcoatRoughness: .4 });
  const im = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 28, 18), mat, n);
  im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.frustumCulled = false; im.castShadow = true;
  const size = [], phase = [], order = [];
  for (let i = 0; i < n; i++) { size.push(radius * (.8 + rnd() * .4)); phase.push(rnd() * 6.283); order.push(rnd()); }
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3();
  im.layouts = {};
  im.pose = (A, B, k, time = 0, { float = .06, visible = 1, stagger = .55, space = null, arc = .6 } = {}) => {
    const LA = im.layouts[A], LB = im.layouts[B || A];
    for (let i = 0; i < n; i++) {
      const ki = ease(clamp(k * (1 + stagger) - order[i] * stagger));
      a.copy(LA[i]); if (space && space.A) a.applyMatrix4(space.A);
      b.copy(LB[i]); if (space && space.B) b.applyMatrix4(space.B);
      p.lerpVectors(a, b, ki);
      const bend = Math.sin(ki * Math.PI) * arc * (order[i] - .5); p.x += bend; p.z += bend * .6;
      const f = float * Math.sin(time * .9 + phase[i]); p.y += f; p.x += f * .4 * Math.cos(phase[i]);
      s.setScalar(size[i] * ease(clamp(visible * (1 + stagger) - order[i] * stagger)));
      m.compose(p, q, s); im.setMatrixAt(i, m);
    }
    im.instanceMatrix.needsUpdate = true;
  };
  return im;
}

/* --- Heart: a smooth, glossy red heart from Taubin's implicit surface
   (x² + 9/4·d² + y² − 1)³ − x²·y³ − 9/80·d²·y³ = 0  (y up, d depth), ~2.1 tall, centred on the origin.
   Each vertex of a dense sphere is pushed out along its ray to the surface; normals come from the field's gradient. */
export function heart({ color = 0xc4122f } = {}) {
  const F = (x, y, z) => { const a = x * x + 2.25 * z * z + y * y - 1; return a * a * a - x * x * y * y * y - .1125 * z * z * y * y * y; };
  const geo = new THREE.SphereGeometry(1, 144, 108);
  const p = geo.attributes.position, nr = geo.attributes.normal, d = new THREE.Vector3(), e = 1e-4;
  for (let i = 0; i < p.count; i++) {
    d.fromBufferAttribute(p, i).normalize();
    let lo = 0, hi = 2;
    for (let r = .03; r < 2; r += .03) { if (F(d.x * r, d.y * r, d.z * r) > 0) { hi = r; break; } lo = r; }
    for (let k = 0; k < 20; k++) { const m = (lo + hi) / 2; if (F(d.x * m, d.y * m, d.z * m) > 0) hi = m; else lo = m; }
    const r = (lo + hi) / 2, x = d.x * r, y = d.y * r, z = d.z * r;
    p.setXYZ(i, x, y, z);
    const gx = F(x + e, y, z) - F(x - e, y, z), gy = F(x, y + e, z) - F(x, y - e, z), gz = F(x, y, z + e) - F(x, y, z - e), gl = Math.hypot(gx, gy, gz);
    if (gl > 1e-12) nr.setXYZ(i, gx / gl, gy / gl, gz / gl); else nr.setXYZ(i, d.x, d.y, d.z);
  }
  geo.computeBoundingBox();
  const bb = geo.boundingBox, c = bb.getCenter(new THREE.Vector3()), s = 2.1 / (bb.max.y - bb.min.y);
  geo.translate(-c.x, -c.y, -c.z); geo.scale(s, s, s);

  // fine surface grain so the gloss breaks up like a real lacquered object, not plastic
  const grain = canvasTex(512, 512, (g, w, h) => { const im = g.createImageData(w, h); for (let i = 0; i < im.data.length; i += 4) { const v = 120 + rnd() * 30; im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = 255; } g.putImageData(im, 0, 0); }, false);
  grain.wrapS = grain.wrapT = THREE.RepeatWrapping; grain.repeat.set(6, 4);
  const mat = new THREE.MeshPhysicalMaterial({
    color, roughness: .3, roughnessMap: grain, bumpMap: grain, bumpScale: .15,
    clearcoat: 1, clearcoatRoughness: .08, sheen: .5, sheenRoughness: .45, sheenColor: 0xff7a7a,
    emissive: 0x7a0414, emissiveIntensity: .06
  });
  const body = mesh(geo, mat);
  const g = new THREE.Group(); g.add(body);
  // lub-dub: a strong beat then a softer one, ~72 bpm. boost (0..1) adds a stronger thump when the clinic replies.
  const wave = ph => Math.exp(-(((ph - .07) / .05) ** 2)) + .6 * Math.exp(-(((ph - .27) / .055) ** 2));
  g.pulse = (time, boost = 0) => {
    const b = wave((time * 1.2) % 1), k = .05 + .07 * boost;
    body.scale.set(1 + k * b * 1.1, 1 + k * b * .8, 1 + k * b * 1.15);
    mat.emissiveIntensity = .06 + b * (.22 + .35 * boost);
    return b;
  };
  g.pulse(0);
  return g;
}
