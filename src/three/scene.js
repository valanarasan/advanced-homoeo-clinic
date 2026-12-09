/* The 3D layer: a stethoscope hanging on a thread beside the chat, a capsule that flies in as an
   "attachment" and releases globules that form a heart, then both vanish and a red heart takes over and keeps beating.
   Performance: the scene is built across several frames (no long tasks), shaders compile off the main thread
   where supported, and frames are drawn only while something moves (scroll, pointer, a heartbeat, the intro sway).
   When nothing changes the loop stops completely. */
import * as THREE from "three";
import { studio, stethoscope, capsule, globules, shapes, heart } from "./models.js";
import { lerp, range, smooth, ease, reduced } from "../clinic.js";

const nextFrame = () => new Promise(r => requestAnimationFrame(() => r()));

export async function start(canvas, TH) {
  const mobile = innerWidth < 1100;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
  // Retina and 4K screens render at 2x CSS pixels: a 1920px-wide canvas draws 3840px.
  let dpr = Math.min(devicePixelRatio || 1, mobile ? 1.5 : 2);
  renderer.setPixelRatio(dpr);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = !mobile;   // phones: no shadow pass, half the GPU work per frame
  renderer.shadowMap.type = THREE.VSMShadowMap;

  const scene = new THREE.Scene();
  await nextFrame();
  scene.environment = studio(renderer); scene.environmentIntensity = 1;
  await nextFrame();
  const camera = new THREE.PerspectiveCamera(30, 1, .1, 100); camera.position.set(0, 0, 16);

  // key light casts a soft shadow onto the page wallpaper through a transparent shadow catcher
  const key = new THREE.DirectionalLight(0xfff3e4, 2.2); key.position.set(-5, 7, 9); key.castShadow = true;
  const sm = mobile ? 1024 : 2048;
  Object.assign(key.shadow.camera, { left: -15, right: 15, top: 9, bottom: -9, near: 1, far: 40 });
  key.shadow.mapSize.set(sm, sm); key.shadow.radius = mobile ? 8 : 10; key.shadow.blurSamples = mobile ? 12 : 20; key.shadow.bias = -.0004;
  scene.add(key);
  const fill = new THREE.DirectionalLight(0xcfeee6, .7); fill.position.set(6, -2, 5); scene.add(fill);
  const rimR = new THREE.PointLight(0xff4a5a, 14, 30); rimR.position.set(8, 4, -3); scene.add(rimR);
  const catcher = new THREE.Mesh(new THREE.PlaneGeometry(80, 50), new THREE.ShadowMaterial({ opacity: .16, color: 0x3b2f20 }));
  catcher.position.z = -.9; catcher.receiveShadow = true; scene.add(catcher);

  // stethoscope on a thread from the top of the screen
  const hang = new THREE.Group(); scene.add(hang);
  await nextFrame();
  const steth = stethoscope({ accent: 0xd3202f });
  steth.position.set(.45, .35, 0); hang.add(steth);
  const threadCol = 0x2b2b2d;
  const thread = new THREE.Mesh(new THREE.CylinderGeometry(.012, .012, 1, 12), new THREE.MeshStandardMaterial({ color: threadCol, roughness: .7 }));
  thread.castShadow = true; hang.add(thread);
  const knot = new THREE.Mesh(new THREE.SphereGeometry(.06, 24, 16), new THREE.MeshPhysicalMaterial({ color: threadCol, roughness: .4, clearcoat: .6 })); hang.add(knot);

  await nextFrame();
  const cap = capsule(); cap.rotation.order = "XZY"; scene.add(cap);
  const N = mobile ? 220 : 450;
  const glob = globules(N, { radius: .055 }); scene.add(glob);
  glob.layouts.in = shapes.insideCapsule(N, cap);
  glob.layouts.heart = shapes.heart(N, 1);
  await nextFrame();
  const red = heart(); red.visible = false; scene.add(red);

  const fit = () => { const w = canvas.clientWidth, h = canvas.clientHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); };
  fit();
  await nextFrame();
  // compile shaders one material per frame (scene lights included), so no single task blocks input
  const seen = new Set();
  const pending = []; scene.traverse(o => { if (o.isMesh && !seen.has(o.material)) { seen.add(o.material); pending.push(o); } });
  for (const o of pending) { renderer.compile(o, camera, scene); await nextFrame(); }
  // upload textures one per frame so the first real frame has nothing heavy left to do
  const texes = new Set(); scene.traverse(o => { const m = o.material; if (m) for (const k of ["map", "roughnessMap", "bumpMap", "normalMap"]) if (m[k]) texes.add(m[k]); });
  for (const tx of texes) { renderer.initTexture(tx); await nextFrame(); }

  let mx = 0, my = 0, rem = 0, rest = 0;

  // layout in CSS pixels, so the 3D sits in the gutters and never on the chat column
  function lay(w, h) {
    if (w >= 1100) {
      const col = 560, g0 = (w + col) / 2, gw = w - g0, gx = g0 + gw * .48;
      return {
        steth: { x: gx, y: h * .12, H: Math.min(h * .6, gw * 1.2) },
        stethR: { x: gx + gw * .22, y: h * .07, H: Math.min(h * .34, gw * .7) },
        from: { x: w + gw * .5, y: h * .2 },
        cap: { x: gx, y: h * .56, L: Math.min(gw * .4, h * .25) },
        heart: { x: gx, y: h * .62, S: Math.min(gw * .58, h * .34) },
        rest: { x: gx - gw * .16, y: h * .78, S: Math.min(gw * .34, h * .2) }
      };
    }
    const hdr = 58, bh = h * .3, cy = hdr + bh * .52;
    return {
      steth: { x: w * .8, y: hdr + bh * .04, H: bh * .92 },
      stethR: { x: w * .9, y: hdr - bh * .05, H: bh * .55 },
      from: { x: w + 120, y: hdr },
      cap: { x: w * .45, y: cy + bh * .06, L: Math.min(w * .3, bh * .42) },
      heart: { x: w * .45, y: cy + bh * .06, S: Math.min(w * .42, bh * .72) },
      rest: { x: w * .42, y: cy + bh * .1, S: Math.min(w * .34, bh * .6) }
    };
  }
  const pop = x => 1 + 2.4 * (x - 1) ** 3 + 1.4 * (x - 1) ** 2;   // ease-out with a small overshoot
  const mixP = (a, b, t) => { const o = {}; for (const k in a) o[k] = lerp(a[k], b[k], t); return o; };
  const capM = new THREE.Matrix4(), heartM = new THREE.Matrix4(), q = new THREE.Quaternion(), pos = new THREE.Vector3(), scl = new THREE.Vector3(), eul = new THREE.Euler();

  // adaptive quality: if the device can't hold ~50 fps, drop resolution, then shadows
  let frames = 0, acc = 0, lastNow = 0, tier = 0;
  function adapt(now) {
    if (lastNow) { acc += now - lastNow; frames++; }
    lastNow = now;
    if (frames < 90) return;
    const avg = acc / frames; frames = 0; acc = 0;
    if (avg > 21 && tier < 2) {
      tier++;
      if (tier === 1) { dpr = Math.max(1, dpr * .7); renderer.setPixelRatio(dpr); fit(); }
      if (tier === 2) { renderer.shadowMap.enabled = false; catcher.visible = false; scene.traverse(o => { if (o.material) o.material.needsUpdate = true; }); }
    }
  }

  /* render on demand: wake(ms) keeps frames coming for that long; the scene clock only advances while awake,
     so motion resumes smoothly instead of jumping */
  let raf = 0, awakeUntil = 0, t = 0, prevNow = 0, lastBeat = TH.beatAt;
  const wake = (ms = 1200) => {
    awakeUntil = Math.max(awakeUntil, performance.now() + ms);
    if (!raf && !document.hidden) { prevNow = 0; lastNow = 0; raf = requestAnimationFrame(frame); }
  };
  TH.wake = wake;
  addEventListener("resize", () => { fit(); wake(600); });
  addEventListener("pointermove", e => { mx = e.clientX / innerWidth - .5; my = e.clientY / innerHeight - .5; wake(900); }, { passive: true });
  document.addEventListener("visibilitychange", () => { if (!document.hidden) wake(600); });

  function frame(now) {
    raf = 0;
    if (document.hidden) return;
    t += prevNow ? Math.min(now - prevNow, 50) / 1000 : 0; prevNow = now;
    if (TH.beatAt !== lastBeat) { lastBeat = TH.beatAt; awakeUntil = Math.max(awakeUntil, now + 2400); }
    // phones: once the chat is over the 3D band is faded out, so stop drawing it
    if (innerWidth < 1100 && document.documentElement.classList.contains("past") && canvas.classList.contains("ready")) return;
    adapt(now);
    const w = innerWidth, h = innerHeight, L = lay(w, h);
    const wpp = 2 * Math.tan(camera.fov * Math.PI / 360) * camera.position.z / h;
    const X = px => (px - w / 2) * wpp, Y = py => (h / 2 - py) * wpp;
    const k = reduced ? 1 : .1;
    rem = lerp(rem, TH.remedy, k); rest = lerp(rest, TH.rest, k);
    const settling = Math.abs(rem - TH.remedy) > .0005 || Math.abs(rest - TH.rest) > .0005;
    const dt = (performance.now() - TH.beatAt) / 1000, env = dt < 2 ? 1 - dt / 2 : 0;

    // stethoscope steps aside while the capsule has the stage
    const away = smooth(range(rem, 0, .2)) * (1 - smooth(range(rem, .88, 1)));
    const S = mixP(L.steth, L.stethR, away), sc = S.H * wpp / 5.1;
    hang.scale.setScalar(sc);
    hang.position.set(X(S.x) - .36 * sc, Y(S.y + S.H * .57), 0);
    const sway = reduced ? 0 : .16 * Math.exp(-t * .5) * Math.sin(t * 2.1) + .025 * Math.sin(t * .8) + mx * .04;
    hang.rotation.set(0, -.28 + mx * .3, sway);
    const up = (Y(-40) - hang.position.y) / sc;
    thread.scale.y = up; thread.position.y = up / 2;
    steth.beat(dt, Math.max(env, .12));
    steth.chest.scale.setScalar(1 + .1 * Math.exp(-dt * 6) * (dt >= 0 ? 1 : 0));

    // capsule flies in as an attachment, turns slowly, then leaves
    const fly = ease(range(rem, 0, .26)), op = range(rem, .3, .62), out = smooth(range(rem, .84, 1));
    cap.visible = rem > .001 && out < .999;
    const cx = lerp(L.from.x, L.cap.x, fly) + out * w * .25, cy = lerp(L.from.y, L.cap.y, fly) - out * h * .35;
    cap.position.set(X(cx), Y(cy) + Math.sin(t * 1.1) * .06, .5);
    cap.scale.setScalar(L.cap.L * wpp / 2.3 * (1 - out * .9));
    cap.rotation.set(.35 + my * .15, (1 - fly) * 5 + t * .3 + op * 1.2, lerp(-.4, -1.15, fly));
    cap.updateMatrixWorld(true);
    capM.copy(cap.halves.bot.matrixWorld);

    // globules leave the capsule and form a heart; as the capsule leaves they draw in and vanish with it
    // the heart starts moving to its resting spot as it appears, so it clears the stethoscope swinging back
    const H = mixP(L.heart, L.rest, smooth(Math.min(1, rest + .85 * range(rem, .88, 1))));
    const hs = H.S * wpp / 2;
    pos.set(X(H.x), Y(H.y), .3); eul.set(0, Math.sin(t * .5) * .25, 0); q.setFromEuler(eul); scl.setScalar(hs * (1 - .45 * out));
    heartM.compose(pos, q, scl);
    const kk = range(rem, .36, .82);
    glob.visible = rem > .25 && out < .999;
    if (glob.visible) glob.pose("in", "heart", kk, t, { visible: kk * (1 - out), space: { A: capM, B: heartM }, float: kk > .02 ? .05 : 0, arc: 1.2, stagger: .6 });

    // the red heart grows where the globules were, then settles lower and keeps beating (harder when the clinic replies)
    const hk = range(rem, .88, 1);
    red.visible = hk > .001;
    if (red.visible) {
      red.position.set(X(H.x), Y(H.y) - .05 * hs, .3);
      red.scale.setScalar(hs * .6 * (reduced ? hk : pop(hk)));
      red.rotation.set(.12 + my * .2, Math.sin(t * .5) * .3 + mx * .5, -.06);
      red.pulse(reduced ? 0 : t, env);
    }

    camera.position.x = lerp(camera.position.x, mx * .25, .05); camera.position.y = lerp(camera.position.y, -my * .18, .05); camera.lookAt(camera.position.x * .5, camera.position.y * .5, 0);
    // while only the heartbeat moves, reuse the last shadow map: the beat is small and the shadow pass is the costly part
    const beating = red.visible && !reduced, busy = settling || now < awakeUntil;
    renderer.shadowMap.autoUpdate = busy || !beating;
    renderer.render(scene, camera);
    if (!canvas.classList.contains("ready")) canvas.classList.add("ready");
    if (busy || beating) raf = requestAnimationFrame(frame);
  }
  wake(reduced ? 300 : 7000);   // the intro sway settles in about 7 s, then the loop sleeps
}
