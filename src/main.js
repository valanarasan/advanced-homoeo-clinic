import "@fontsource/gloock/latin-400.css";
import "@fontsource-variable/dm-sans/opsz.css";
import "@fontsource/noto-sans-kannada/kannada-500.css";
import "./styles.css";
import { clinic, status, wa, wire, clamp, range, reduced } from "./clinic.js";
import { mountReviews } from "./reviews.js";

const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const html = document.documentElement;
// Shared with the 3D layer: scroll progress of the remedy chapter and the last "beat".
const TH = { remedy: 0, rest: 0, beatAt: -1e9, chapter: 0, wake: null };
const beat = () => { TH.beatAt = performance.now(); TH.wake?.(2400); };

/* header "last seen" line from live hours */
const st = status(), hs = $("#hs");
const low = s => s.charAt(0).toLowerCase() + s.slice(1);
const narrow = innerWidth < 480;
const baseLine = st.open ? "online · " + low(st.label.replace("Open now · ", "open ")) : /^Lunch/.test(st.label) ? "away for lunch · " + low(st.label.replace("Lunch break · ", "")) : (narrow ? "closed · " : "replies in clinic hours · ") + low(st.label.replace("Closed · ", ""));
hs.textContent = baseLine;

/* ticks + timestamps */
const tick = `<svg viewBox="0 0 16 11" aria-hidden="true"><path fill="currentColor" d="M11.07.65 10.4.1a.5.5 0 0 0-.7.06L4.66 6.38 2.43 4.17a.5.5 0 0 0-.7 0l-.6.6a.5.5 0 0 0 0 .7l3.2 3.2a.5.5 0 0 0 .74-.04L11.13 1.35a.5.5 0 0 0-.06-.7Zm4 0L14.4.1a.5.5 0 0 0-.7.06L8.66 6.38l-.86-.86-.94 1.15 1.53 1.53a.5.5 0 0 0 .74-.04L15.13 1.35a.5.5 0 0 0-.06-.7Z"/></svg>`;
$$("[data-t]").forEach(el => { const you = el.closest("[data-from=you]"); el.insertAdjacentHTML("beforeend", `<span class="meta">${el.dataset.t}${you ? tick : ""}</span>`); });
$$("[data-t2]").forEach(el => { el.textContent = el.dataset.t2; el.style.cssText = "display:flex;justify-content:flex-end;float:none;margin:4px 0 0"; });
let prev = null;
$$("#list>li").forEach(li => { const f = li.classList.contains("msg") && !li.classList.contains("typing") ? li.dataset.from : null; if (f && f !== prev) li.classList.add("g"); prev = f; });
$("#typing").classList.add("g");

/* quick replies, composer concerns, timings */
const arrow = `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M5 19 19 5m0 0H8m11 0v11" stroke="currentColor" stroke-width="2.4" fill="none" stroke-linecap="round"/></svg>`;
clinic.conditions.forEach(c => {
  const a = document.createElement("a"); a.dataset.wa = `Hello Dr. Ramya, I'd like to ask about ${c.toLowerCase()} and book a consultation.`; a.innerHTML = `${c}${arrow}`; a.setAttribute("aria-label", `Ask about ${c} on WhatsApp`); $("#qr").appendChild(a);
  const l = document.createElement("label"); l.className = "opt"; l.innerHTML = `<input type="checkbox" name="concern" value="${c}"><span>${c}</span>`; $("#concerns").appendChild(l);
});
[["Mon – Fri", [1, 2, 3, 4, 5], "9:30 am – 1:30 pm<br>4 pm – 8 pm"], ["Saturday", [6], "9:30 am – 2 pm"], ["Sunday", [0], "Holiday"]].forEach(([d, set, t]) => { const li = document.createElement("li"); if (set.includes(st.day)) li.className = "today"; li.innerHTML = `<span>${d}</span><span>${t}</span>`; $("#hours").appendChild(li); });

/* voice note (visual only) */
const wave = $("#wave"), hts = [30, 55, 40, 70, 90, 60, 35, 50, 80, 100, 70, 45, 30, 60, 85, 65, 40, 25, 45, 75, 95, 70, 50, 35, 55, 80, 60, 40, 30, 50, 70, 45, 30, 20, 35];
wave.innerHTML = hts.map((h, i) => `<i style="--h:${h};--i:${i}"></i>`).join("");
const voice = $("#voice"), play = voice.querySelector(".play"), bars = [...wave.children], vtime = $("#vtime");
let vt = 0, vi = 0;
const stopV = () => { clearInterval(vi); vi = 0; voice.classList.remove("playing"); play.setAttribute("aria-label", "Play voice note from Dr. Ramya"); };
play.addEventListener("click", () => {
  $("#vt").hidden = false; play.setAttribute("aria-expanded", "true");
  if (vi) return stopV();
  voice.classList.add("playing"); play.setAttribute("aria-label", "Pause voice note");
  if (vt >= 24) vt = 0;
  vi = setInterval(() => { vt += .25; const k = vt / 24; bars.forEach((b, i) => b.classList.toggle("p", i / bars.length < k)); vtime.textContent = "Dr. Ramya · 0:" + String(Math.floor(vt)).padStart(2, "0"); if (vt >= 24) { stopV(); vtime.textContent = "Dr. Ramya · 0:24"; } }, 250);
});

/* lightbox: reuses the photo's own <picture>, so the browser picks the 4K source on big/retina screens */
const lb = $("#lb"), lbPic = $("#lbPic"), lbCap = $("#lbCap");
$$(".ph").forEach(b => {
  const img = b.querySelector("img"); b.type = "button"; b.setAttribute("aria-label", "Open photo: " + (b.dataset.cap || img.alt));
  b.addEventListener("click", () => {
    const pic = b.querySelector("picture").cloneNode(true);
    pic.querySelectorAll("source").forEach(s => s.sizes = "100vw");
    const im = pic.querySelector("img"); im.removeAttribute("loading"); im.sizes = "100vw"; im.style.background = "none";
    lbPic.replaceChildren(pic); lbCap.textContent = b.dataset.cap || ""; lb.showModal();
  });
  // 3D tilt with a moving glare
  if (!reduced && matchMedia("(hover:hover) and (pointer:fine)").matches) {
    b.addEventListener("pointermove", e => { const r = b.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height; b.style.transform = `perspective(700px) rotateX(${(.5 - y) * 9}deg) rotateY(${(x - .5) * 11}deg) translateZ(6px)`; b.style.setProperty("--gx", x * 100 + "%"); b.style.setProperty("--gy", y * 100 + "%"); });
    b.addEventListener("pointerleave", () => { b.style.transform = ""; });
  }
});
$("#lbX").addEventListener("click", () => lb.close());
lb.addEventListener("click", e => { if (e.target === lb || e.target.tagName === "FIGURE") lb.close(); });

/* sticky input bar → WhatsApp */
$("#bar").addEventListener("submit", e => { e.preventDefault(); const v = $("#barIn").value.trim(); beat(); open(wa(v || "Hello Dr. Ramya, I'd like to book a consultation at Advanced Homoeo Clinic."), "_blank", "noopener"); });
$("form[data-composer]").addEventListener("submit", beat);

wire();

/* ---------------- scroll-driven conversation ---------------- */
const track = $("#thread"), list = $("#list"), colw = $("#colw"), typing = $("#typing"), mcap = $("#mcap");
const items = [...list.children].filter(li => !li.classList.contains("pre") && li !== typing);
const pres = [...list.querySelectorAll(".pre")];
const WEIGHT = { chap: .45, you: 1, clinic: 1.5, media: 1.7, voice: 1.8, attach: 5, sys: 1.2 };
let u = .7;
items.forEach(el => { const ty = el.dataset.from === "clinic" ? .6 : 0; el._s = u; el._at = u + ty; u += WEIGHT[el.dataset.k] || 1; });
const TOTAL = u + 1.2, attach = $("#attach"), RS = attach._at + .2, RE = RS + 3.8, last = items[items.length - 1];
const chaps = items.filter(el => el.dataset.k === "chap");
const capEls = $$(".caps .cp");
const titles = ["Prologue", "The first message", "The worry", "Meet your doctor", "Your remedy", "Finding us", "The booking", "Your turn"];
const nav = $("#chnav");
chaps.forEach((c, i) => { const b = document.createElement("button"); b.type = "button"; b.innerHTML = `<i></i>${String(i + 1).padStart(2, "0")} · ${titles[i + 1]}`; b.addEventListener("click", () => goTo(c)); nav.appendChild(b); });
const navBtns = [...nav.children];
const unit = () => innerHeight * (innerWidth < 1100 ? .42 : .34);
const isStatic = () => html.classList.contains("static");
function goTo(el) {
  if (isStatic()) return el.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
  scrollTo({ top: track.offsetTop + (el._at + 1.3) * unit(), behavior: reduced ? "auto" : "smooth" });
}
function size() { track.style.height = isStatic() ? "" : (TOTAL * unit() + innerHeight) + "px"; }
pres.forEach(li => li.classList.add("on"));

let lastP = -1, lastClinic = -1, lastCh = -1, first = true;
function setChapter(ch) {
  if (ch === lastCh) return; lastCh = ch; TH.chapter = ch;
  capEls.forEach((c, i) => { c.classList.toggle("on", i === ch); c.classList.toggle("past", i < ch); });
  navBtns.forEach((b, i) => { b.classList.toggle("on", i + 1 === ch); b.toggleAttribute("aria-current", i + 1 === ch); });
  mcap.innerHTML = ch ? `Chapter ${String(ch).padStart(2, "0")}<b>${titles[ch]}</b>` : `Prologue<b>Your first consultation</b>`;
}
let hdr = 58, listH = 0;
new ResizeObserver(([e]) => { const h = e.borderBoxSize?.[0]?.blockSize ?? e.target.offsetHeight; if (h !== listH) { listH = h; req(); } }).observe(list);
const readHdr = () => { hdr = parseFloat(getComputedStyle(html).getPropertyValue("--hdr")) || 58; };
function update() {
  const h = innerHeight, mob = innerWidth < 1100;
  TH.wake?.(1200);
  if (isStatic()) {
    const r = attach.getBoundingClientRect();
    TH.remedy = clamp((h * .8 - r.top) / (h * .6)); TH.rest = clamp((h * .2 - r.top) / (h * .6));
    // the message bar appears when the last message comes into view, and leaves with the chat like in story mode
    html.classList.toggle("at-end", last.getBoundingClientRect().top < h - 90);
    html.classList.toggle("past", track.getBoundingClientRect().bottom < h * (mob ? .995 : .7));
    items.forEach(el => el.dataset.from === "you" && el.classList.add("read"));
    let ch = 0; chaps.forEach((c, i) => { if (c.getBoundingClientRect().top < h * .5) ch = i + 1; }); setChapter(ch);
    return;
  }
  const tr = track.getBoundingClientRect();
  const p = clamp(-tr.top / unit(), 0, TOTAL);
  const fwd = p > lastP; lastP = p;
  const trBottom = tr.bottom;
  html.classList.toggle("moved", p > .25);
  html.classList.toggle("past", trBottom < h * (mob ? .995 : .7));   // phones: as soon as the pinned chat starts to scroll away
  let clinicShown = 0, typingFor = null, ch = 0;
  items.forEach(el => {
    const on = p >= el._at;
    if (on && !el.classList.contains("on")) { el.classList.add("on"); if (fwd && !first && !reduced) { el.classList.add("pop"); el.addEventListener("animationend", () => el.classList.remove("pop"), { once: true }); } }
    else if (!on && el.classList.contains("on")) el.classList.remove("on", "pop");
    if (on && el.dataset.from === "clinic") clinicShown++;
    if (!on && p >= el._s && el.dataset.from === "clinic") typingFor = el;
    if (on && el.dataset.k === "chap") ch = +el.dataset.ch;
  });
  let seenClinic = false;
  for (let i = items.length - 1; i >= 0; i--) { const el = items[i]; if (!el.classList.contains("on")) continue; if (el.dataset.from === "clinic") seenClinic = true; if (el.dataset.from === "you") el.classList.toggle("read", seenClinic); }
  if (typingFor) { list.insertBefore(typing, typingFor); typing.classList.add("on"); typing.classList.toggle("rec", !!typingFor.dataset.rec); hs.textContent = typingFor.dataset.rec ? "recording audio…" : "typing…"; hs.classList.add("typing"); }
  else { typing.classList.remove("on"); hs.textContent = baseLine; hs.classList.remove("typing"); }
  if (clinicShown > lastClinic && !first) { beat(); const a = $("#hava"); a.classList.remove("thump"); requestAnimationFrame(() => a.classList.add("thump")); }
  lastClinic = clinicShown; first = false;
  setChapter(ch);
  TH.remedy = range(p, RS, RE); TH.rest = range(p, RE, RE + 2);
  html.classList.toggle("at-end", p >= last._at - .05);
  // fill from the top like a new chat, then keep the latest message above the composer
  const bottom = h - (mob || html.classList.contains("at-end") ? 84 : 24);
  const topMin = mob ? hdr + h * .3 + 10 : 84;
  const y = Math.min(topMin, bottom - listH);
  colw.classList.toggle("full", y < topMin - 2);
  list.style.transform = `translate3d(0,${y}px,0)`;
}
// (the ResizeObserver above calls req() asynchronously, after this line has run)
let raf = 0; const req = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; update(); }); };
addEventListener("scroll", req, { passive: true });
addEventListener("resize", () => { readHdr(); size(); req(); });
list.querySelectorAll("img").forEach(i => i.addEventListener("load", req));
const fullBtn = $("#fullBtn");
const setFullLabel = () => fullBtn.textContent = isStatic() ? "Play it as a story instead" : "Prefer to read it all at once? Show the whole chat";
fullBtn.addEventListener("click", () => {
  html.classList.toggle("static"); size(); setFullLabel(); first = true; lastClinic = -1;
  list.style.transform = ""; scrollTo(0, 0); update(); fullBtn.focus();
});
readHdr(); setFullLabel(); size(); update();

/* ---------------- Google reviews (fetched when the section gets close) ---------------- */
const rvRoot = $("[data-reviews]");
const setRating = (r, n) => { $$("[data-rating]").forEach(el => el.textContent = r.toFixed(1)); if (n) $$("[data-count]").forEach(el => el.textContent = n); };
const book = $("form.book");
if (book) new IntersectionObserver(([e]) => html.classList.toggle("composing", e.isIntersecting), { rootMargin: "0px 0px -60px 0px" }).observe(book);
const rvIO = new IntersectionObserver(([e]) => { if (e.isIntersecting) { rvIO.disconnect(); mountReviews(rvRoot, setRating); } }, { rootMargin: "1200px 0px" });
rvIO.observe(rvRoot);

/* ---------------- 3D layer ----------------
   Never competes with the first paint: three.js loads after the page is idle, or at the first scroll/touch/
   pointer move if that comes sooner. Devices without a hardware GPU (software WebGL renders every frame on the CPU
   and would make scrolling lag) get the illustrated fallback instead. */
function gpu() {
  try {
    const c = document.createElement("canvas"), gl = c.getContext("webgl2") || c.getContext("webgl");
    if (!gl) return "none";
    const ext = gl.getExtension("WEBGL_debug_renderer_info");
    const name = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return /swiftshader|llvmpipe|softpipe|software|basic render/i.test(String(name)) ? "software" : "hardware";
  } catch { return "none"; }
}
let booted = false;
function boot3D() {
  if (booted) return; booted = true;
  TRIGGERS.forEach(t => removeEventListener(t, boot3D));
  if (gpu() !== "hardware") return html.classList.add("no3d");
  import("./three/scene.js").then(m => m.start($("#stage"), TH)).catch(e => { console.warn("3D unavailable, showing the illustrated fallback", e); html.classList.add("no3d"); });
}
const TRIGGERS = ["scroll", "pointermove", "pointerdown", "touchstart", "keydown", "wheel"];
TRIGGERS.forEach(t => addEventListener(t, boot3D, { passive: true, once: true }));
const idle = window.requestIdleCallback || (f => setTimeout(f, 1)), afterLoad = () => setTimeout(() => idle(boot3D, { timeout: 2500 }), 1200);
if (document.readyState === "complete") afterLoad(); else addEventListener("load", afterLoad, { once: true });
