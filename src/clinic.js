/* Clinic facts and small shared helpers. Every phone number, address and hour lives here. */
export const clinic = {
  name: "Advanced Homoeo Clinic",
  kannada: "ಅಡ್ವಾನ್ಸ್ಡ್ ಹೋಮಿಯೋ ಕ್ಲಿನಿಕ್",
  doctor: "Dr. Ramya B.M.",
  wa: "919900089007",
  placeId: "ChIJ9dTcPC4-rjsRZNGsSD7QMPI",
  maps: "https://www.google.com/maps/dir/?api=1&destination=12.9272546,77.5512296",
  email: "Ramya.bm@gmail.com",
  fee: "₹250",
  // Areas of consultation, from the clinic's website content document
  conditions: ["Thyroid disorders", "Obesity", "IBS", "Arthritis", "Gastritis", "Hair loss", "Respiratory allergies", "Menstrual disorders", "Migraine", "Vertigo", "Digestive disorders", "Skin conditions", "Kidney disorders"],
  // From the clinic signboard. 0 = Sunday. Each slot is [open, close] in minutes after midnight.
  hours: { 0: [], 1: [[570, 810], [960, 1200]], 2: [[570, 810], [960, 1200]], 3: [[570, 810], [960, 1200]], 4: [[570, 810], [960, 1200]], 5: [[570, 810], [960, 1200]], 6: [[570, 840]] }
};
clinic.reviewsUrl = `https://www.google.com/maps/place/?q=place_id:${clinic.placeId}`;
clinic.writeReviewUrl = `https://search.google.com/local/writereview?placeid=${clinic.placeId}`;

export const fmt = m => { const h = Math.floor(m / 60), mm = m % 60, ap = h >= 12 ? "pm" : "am", h12 = ((h + 11) % 12) + 1; return h12 + (mm ? ":" + String(mm).padStart(2, "0") : "") + " " + ap; };

export function status(now = new Date()) {
  // The clinic runs on IST whatever the visitor's timezone.
  const ist = new Date(now.getTime() + (now.getTimezoneOffset() + 330) * 60000);
  const d = ist.getDay(), m = ist.getHours() * 60 + ist.getMinutes();
  const slot = clinic.hours[d].find(([a, b]) => m >= a && m < b);
  if (slot) return { open: true, day: d, label: "Open now · until " + fmt(slot[1]) };
  const later = clinic.hours[d].find(([a]) => a > m);
  if (later) return { open: false, day: d, label: (m >= 810 && m < 960 && d !== 6 ? "Lunch break · back at " : "Closed · opens at ") + fmt(later[0]) };
  for (let k = 1; k <= 7; k++) { const nd = (d + k) % 7; if (clinic.hours[nd].length) return { open: false, day: d, label: "Closed · opens " + (k === 1 ? "tomorrow" : ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][nd]) + " " + fmt(clinic.hours[nd][0][0]) }; }
}

export const wa = msg => "https://wa.me/" + clinic.wa + "?text=" + encodeURIComponent(msg || "Hello Dr. Ramya, I'd like to book a consultation at Advanced Homoeo Clinic.");

export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = t => { t = clamp(t); return t * t * (3 - 2 * t); };
export const ease = t => { t = clamp(t); return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
export const range = (v, a, b) => clamp((v - a) / (b - a));
export const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

export function wire(root = document) {
  root.querySelectorAll("[data-wa]").forEach(a => { a.href = wa(a.dataset.wa); a.target = "_blank"; a.rel = "noopener noreferrer"; });
  root.querySelectorAll("[data-maps]").forEach(a => { a.href = clinic.maps; a.target = "_blank"; a.rel = "noopener noreferrer"; });
  const s = status();
  root.querySelectorAll("[data-status]").forEach(el => { el.textContent = s.label; el.classList.toggle("is-open", s.open); el.classList.toggle("is-closed", !s.open); });
  root.querySelectorAll("[data-year]").forEach(el => el.textContent = new Date().getFullYear());
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { threshold: .15, rootMargin: "0px 0px -6% 0px" });
  root.querySelectorAll("[data-reveal]").forEach(el => io.observe(el));
  root.querySelectorAll("form[data-composer]").forEach(composer);
}

// Booking composer: a form with [data-composer] builds a WhatsApp message from its fields.
function composer(form) {
  const preview = form.querySelector("[data-preview]");
  const build = () => {
    const f = new FormData(form), who = f.get("who") || "myself", c = f.getAll("concern").filter(Boolean), when = f.get("when"), name = (f.get("name") || "").trim(), date = f.get("date");
    let msg = "Hello Dr. Ramya, " + (name ? "this is " + name + ". " : "") + "I'd like to book a consultation" + (who !== "myself" ? " for my " + who : "") + ".";
    if (c.length) msg += " Concern: " + c.join(", ") + ".";
    if (date) msg += " Preferred date: " + new Date(date + "T12:00").toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" }) + ".";
    if (when) msg += " Preferred time: " + when + ".";
    return msg;
  };
  const upd = () => { if (preview) preview.textContent = build(); };
  form.addEventListener("input", upd); form.addEventListener("change", upd); upd();
  form.addEventListener("submit", e => { e.preventDefault(); open(wa(build()), "_blank", "noopener"); });
}

// lower-case a condition for a sentence, keeping abbreviations like IBS
export const lower = c => c.split(" ").map(w => /^[A-Z]{2,}$/.test(w) ? w : w.toLowerCase()).join(" ");
