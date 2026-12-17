/* Behaviour both review designs share: hours, booking form, lightbox, small dialogs, menu, reveals. */
export const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const range = (v, a, b) => clamp((v - a) / (b - a));
export const smooth = t => { t = clamp(t); return t * t * (3 - 2 * t); };

export const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const week = [[570, 810], [960, 1200]];
export const HOURS = [[], week, week, week, week, week, [[570, 840]]];       // minutes after midnight
export const fmt = m => `${((Math.floor(m / 60) + 11) % 12) + 1}:${String(m % 60).padStart(2, "0")} ${m >= 720 ? "PM" : "AM"}`;
export const hoursText = d => HOURS[d].length ? HOURS[d].map(([a, b]) => `${fmt(a)} – ${fmt(b)}`) : ["Holiday"];
export function ist() {                                                       // the clinic runs on Indian time
  const n = new Date(), t = new Date(n.getTime() + (n.getTimezoneOffset() + 330) * 60000);
  return { date: t, day: t.getDay(), min: t.getHours() * 60 + t.getMinutes() };
}
export function status() {
  const { day, min } = ist(), now = HOURS[day].find(([a, b]) => min >= a && min < b);
  if (now) return { open: true, text: `Open now until ${fmt(now[1])}` };
  const later = HOURS[day].find(([a]) => a > min);
  if (later) return { open: false, text: `Closed now, opens at ${fmt(later[0])}` };
  for (let k = 1; k < 8; k++) { const d = (day + k) % 7; if (HOURS[d].length) return { open: false, text: `Closed now, opens ${k === 1 ? "tomorrow" : DAYS[d]} at ${fmt(HOURS[d][0][0])}` }; }
}
export const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export const slots = day => HOURS[day].flatMap(([a, b]) => Array.from({ length: (b - a) / 30 }, (_, i) => fmt(a + i * 30)));

/* scroll: run fn every frame the page moves */
export function onScroll(fn) {
  let q = false; const run = () => { q = false; fn(); };
  const ask = () => { if (!q) { q = true; requestAnimationFrame(run); } };
  addEventListener("scroll", ask, { passive: true }); addEventListener("resize", ask); fn();
}

export function boot() {
  const s = status();
  $$("[data-status]").forEach(e => { e.textContent = s.text; e.classList.toggle("open", s.open); });
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { threshold: .18, rootMargin: "0px 0px -8% 0px" });
  $$("[data-in]").forEach(e => io.observe(e));

  // menu
  const btn = $("[data-menu]"), nav = $("#nav");
  const menu = on => { document.body.classList.toggle("menu", on); btn.setAttribute("aria-expanded", on); btn.setAttribute("aria-label", on ? "Close menu" : "Open menu"); };
  btn.addEventListener("click", () => menu(!document.body.classList.contains("menu")));
  nav.addEventListener("click", e => e.target.closest("a") && menu(false));
  addEventListener("keydown", e => { if (e.key === "Escape" && document.body.classList.contains("menu")) { menu(false); btn.focus(); } });

  // current section in the navigation
  const links = $$("#nav a[href^='#']"), secs = links.map(a => $(a.getAttribute("href")));
  onScroll(() => {
    let k = 0; secs.forEach((x, i) => { if (x.getBoundingClientRect().top < innerHeight * .4) k = i; });
    links.forEach((a, i) => i === k ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current"));
  });

  // dialogs (certificates, privacy, disclaimer)
  $$("[data-open]").forEach(b => b.addEventListener("click", () => $(b.dataset.open).showModal()));
  $$("[data-zoom]").forEach(b => b.addEventListener("click", () => {
    const d = $("#zoom"), p = $("picture", b).cloneNode(true); $$("source,img", p).forEach(x => x.sizes = "94vw"); $("img", p).loading = "eager";
    $("figure", d).replaceChildren(p); $("p", d).textContent = b.dataset.zoom; d.showModal();
  }));
  $$("dialog").forEach(d => d.addEventListener("click", e => { if (e.target === d || e.target.closest("[data-close]")) d.close(); }));
  form($("#book-form"));
}

/* appointment form: name + Indian mobile required, optional email, a date the clinic is open, a time on that day */
function form(f) {
  const err = (name, msg) => { const e = $(`#${name}-err`), i = f.elements[name]; e.textContent = msg || ""; (i instanceof RadioNodeList ? [...i] : [i]).forEach(x => x && (msg ? x.setAttribute("aria-invalid", "true") : x.removeAttribute("aria-invalid"))); return !msg; };
  const check = {
    name: v => v.trim().length < 2 ? "Please enter the patient's name." : "",
    phone: v => /^(?:\+?91|0)?[6-9]\d{9}$/.test(v.replace(/[\s-]/g, "")) ? "" : "Please enter a 10-digit mobile number.",
    email: v => !v || /^\S+@\S+\.\S+$/.test(v) ? "" : "Please check the email address, or leave it empty.",
    date: v => !v ? "Please choose a date." : v < iso(ist().date) ? "Please choose today or a later date." : !HOURS[new Date(v + "T12:00").getDay()].length ? "The clinic is closed on Sundays. Please choose another day." : "",
    time: v => v ? "" : "Please choose a time."
  };
  const val = n => new FormData(f).get(n) || "";
  Object.keys(check).forEach(n => f.addEventListener("change", e => e.target.name === n && err(n, check[n](val(n)))));
  f.addEventListener("submit", e => {
    e.preventDefault(); if (val("website")) return;
    const bad = Object.keys(check).filter(n => !err(n, check[n](val(n))));
    if (bad.length) { [...f.elements].find(x => bad.includes(x.name))?.focus(); return; }
    const d = new Date(val("date") + "T12:00").toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" });
    const ok = $("#book-done"); $("[data-when]", ok).textContent = `${d}, ${val("time")}`;
    const msg = `Hello, I'd like to request an appointment at Advanced Homoeo Clinic. Name: ${val("name").trim()}. Preferred: ${d}, ${val("time")}.` + (val("reason") ? ` Reason: ${val("reason")}.` : "");
    $("[data-wa]", ok).href = "https://wa.me/919900089007?text=" + encodeURIComponent(msg);
    f.hidden = true; ok.hidden = false; ok.focus();
  });
}
