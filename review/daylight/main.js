import { $, $$, reduced, clamp, range, smooth, onScroll, boot, status, HOURS, DAYS, hoursText, fmt, ist, iso, slots } from "../shared.js";
document.documentElement.classList.add("js");
const now = ist();

/* two strands braided around the disc, like the snakes in the logo */
const braid = s => { let d = ""; for (let i = 0; i <= 360; i++) { const t = i * Math.PI / 180, r = 93.5 + s * 3.4 * Math.sin(t * 11); d += (i ? "L" : "M") + (r * Math.cos(t)).toFixed(2) + " " + (r * Math.sin(t)).toFixed(2); } return d; };
$("[data-ring]").innerHTML = `<path pathLength="1" d="${braid(1)}"/><path pathLength="1" d="${braid(-1)}"/>`;

/* areas of consultation */
const AREAS = ["Thyroid disorders", "Obesity", "Irritable Bowel Syndrome (IBS)", "Arthritis", "Gastritis", "Hair loss", "Respiratory allergies", "Menstrual disorders", "Migraine", "Vertigo", "Digestive disorders", "Skin conditions", "Kidney disorders"];
const list = $("[data-list]"), count = $("[data-count]");
list.insertAdjacentHTML("beforeend", AREAS.map(a => `<label class="tick"><input type="checkbox" value="${a}"><svg viewBox="0 0 32 32" aria-hidden="true"><rect x="1.5" y="1.5" width="29" height="29" rx="9"/><path pathLength="1" d="m10 16.5 4.5 4.5L23 12"/></svg>${a}</label>`).join(""));
list.addEventListener("change", () => {
  const on = $$(":checked", list).map(x => x.value);
  count.textContent = on.length ? `${on.length} selected. We’ll add ${on.length > 1 ? "them" : "it"} to your request.` : "";
  $("#f-reason").value = on.join(", ");
  if (on.length) $(".appt details").open = true;
});

/* timings: 8 AM to 9:30 PM along an arc, open hours drawn thick, the logo's gold globe as the sun */
const A = 480, B = 1290, CX = 500, CY = 470, R = 410;
const at = (m, r = R) => { const a = Math.PI * (1 - (m - A) / (B - A)); return [CX + r * Math.cos(a), CY - r * Math.sin(a)]; };
const arc = (a, b) => { const [x, y] = at(a), [u, v] = at(b); return `M${x.toFixed(1)} ${y.toFixed(1)}A${R} ${R} 0 0 1 ${u.toFixed(1)} ${v.toFixed(1)}`; };
const svg = $("[data-arc]"), tabs = $("[data-tabs]");
svg.innerHTML = `<defs><radialGradient id="sun" cx=".4" cy=".35"><stop offset="0" stop-color="#fff7d6"/><stop offset=".45" stop-color="#f6cf4e"/><stop offset="1" stop-color="#e4ad0c"/></radialGradient></defs><path class="base" d="${arc(A, B)}"/><g data-segs></g><g class="sun"><circle r="27" fill="url(#sun)"/></g>`;
tabs.innerHTML = [1, 2, 3, 4, 5, 6, 0].map(d => `<button type="button" data-d="${d}" aria-label="${DAYS[d].slice(0, 3)}, ${DAYS[d]}">${DAYS[d].slice(0, 3)}</button>`).join("");
let sunAt = A;
function sun(m) {                                                             // slide along the arc, not across it
  const el = $(".sun", svg), from = sunAt, t0 = performance.now(), dur = reduced ? 1 : 900; sunAt = m; clearTimeout(sun.t); cancelAnimationFrame(sun.f);
  const put = v => { const [x, y] = at(v); el.setAttribute("transform", `translate(${x} ${y})`); };
  const step = t => { const k = clamp((t - t0) / dur); put(from + (m - from) * (1 - (1 - k) ** 3)); if (k < 1) sun.f = requestAnimationFrame(step); }; sun.f = requestAnimationFrame(step);
}
function day(d) {
  $$("button", tabs).forEach(b => b.setAttribute("aria-pressed", +b.dataset.d === d));
  $("[data-segs]", svg).innerHTML = HOURS[d].map(([a, b], i) => {
    const lab = (m, end) => { const [x, y] = at(m, R + 30); return `<text x="${x.toFixed(0)}" y="${(y + 6).toFixed(0)}" text-anchor="${x < 470 ? "end" : x > 530 ? "start" : "middle"}">${fmt(m)}</text>`; };
    return `<path class="seg" pathLength="1" style="animation-delay:${i * .15}s" d="${arc(a, b)}"/>${lab(a)}${lab(b, 1)}`;
  }).join("");
  $("[data-dayname]").textContent = DAYS[d]; $("[data-dayhours]").textContent = hoursText(d).join("\n");
  const today = d === now.day; $("[data-daynote]").textContent = today ? status().text : "";
  sun(HOURS[d].length ? (today ? clamp(now.min, A, B) : HOURS[d][0][0]) : A); $(".sun", svg).style.opacity = HOURS[d].length ? 1 : .35;
}
tabs.addEventListener("click", e => e.target.dataset.d && day(+e.target.dataset.d)); day(now.day);

/* day and time chips: the next six days the clinic is open */
const days = []; for (let k = 0; days.length < 6; k++) { const d = new Date(now.date.getFullYear(), now.date.getMonth(), now.date.getDate() + k); const h = HOURS[d.getDay()]; if (h.length && (k || now.min < h.at(-1)[1] - 30)) days.push([d, k]); }
$("[data-days]").innerHTML = days.map(([d, k]) => `<label><input type="radio" name="date" value="${iso(d)}" aria-describedby="date-err"><span>${k === 0 ? "Today" : k === 1 ? "Tomorrow" : DAYS[d.getDay()].slice(0, 3)}<b>${d.getDate()}</b>${d.toLocaleDateString("en-IN", { month: "short" })}</span></label>`).join("");
const times = $("[data-times]");
const fill = v => { const d = new Date(v + "T12:00"), keep = $(":checked", times)?.value, past = v === iso(now.date) ? now.min : 0; const all = HOURS[d.getDay()].flatMap(([a, b]) => Array.from({ length: (b - a) / 30 }, (_, i) => a + i * 30)).filter(m => m > past); times.innerHTML = all.map(m => `<label><input type="radio" name="time" value="${fmt(m)}" aria-describedby="time-err"${fmt(m) === keep ? " checked" : ""}><span>${fmt(m)}</span></label>`).join(""); };
fill(iso(days[0][1] ? days[0][0] : days[1][0]));
$("[data-days]").addEventListener("change", e => fill(e.target.value));

boot();

/* walking in: zoom towards the door, the next room opens through it */
const walk = $("[data-walk]"), sc = $$(".sc", walk), caps = $$(".caps>div", walk), img = $(".cut img"), top = $("#top");
onScroll(() => {
  top.classList.toggle("on", scrollY > 8); if (reduced) return;
  img.style.setProperty("--s", range(scrollY, 0, innerHeight).toFixed(3));
  const r = walk.getBoundingClientRect(), p = range(-r.top, 0, r.height - innerHeight) * 3;   // 0..3: one unit a room
  const t1 = smooth(range(p, .55, 1.2)), t2 = smooth(range(p, 1.6, 2.25));
  sc[0].style.setProperty("--z", 1 + smooth(range(p, 0, 1.2)) * .7); sc[1].style.setProperty("--z", 1.25 - t1 * .25 + smooth(range(p, 1.3, 2.25)) * .8); sc[2].style.setProperty("--z", 1.22 - t2 * .22);
  sc[1].style.setProperty("--r", t1 * 112 + "%"); sc[2].style.setProperty("--r", t2 * 78 + "%");
  [[-1, .5], [1.05, 1.6], [2.1, 9]].forEach(([a, b], i) => { const o = Math.min(i ? range(p, a, a + .16) : 1, 1 - range(p, b, b + .14)); caps[i].style.setProperty("--o", o.toFixed(2)); caps[i].style.setProperty("--v", o > 0 ? "visible" : "hidden"); });
});
