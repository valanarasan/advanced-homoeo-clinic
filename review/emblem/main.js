import { $, $$, reduced, range, smooth, onScroll, boot, HOURS, DAYS, hoursText, ist, iso, slots } from "../shared.js";
document.documentElement.classList.add("js");

/* areas of consultation: a tap draws the two snake lines under the words and adds them to the form */
const AREAS = ["Thyroid disorders", "Obesity", "Irritable Bowel Syndrome (IBS)", "Arthritis", "Gastritis", "Hair loss", "Respiratory allergies", "Menstrual disorders", "Migraine", "Vertigo", "Digestive disorders", "Skin conditions", "Kidney disorders"];
const wave = s => "M0 5" + Array.from({ length: 12 }, (_, i) => `q${100 / 24} ${(i % 2 ? -1 : 1) * s * 8} ${100 / 12} 0`).join("");
const flow = $("[data-flow]"), text = $("[data-picked-text]"), reason = $("#f-reason");
flow.innerHTML = AREAS.map(a => `<button type="button" aria-pressed="false">${a}<svg viewBox="0 0 100 10" preserveAspectRatio="none" aria-hidden="true"><path pathLength="1" d="${wave(1)}"/><path pathLength="1" d="${wave(-1)}"/></svg></button>`).join("");
const say = () => {
  const on = $$("[aria-pressed=true]", flow).map(b => b.textContent.trim());
  text.textContent = on.length ? `You’d like to discuss: ${on.join(", ")}.` : "Not sure, or not on the list? You can still book and tell Dr. Ramya in person.";
  reason.value = on.join(", ");
};
flow.addEventListener("click", e => { const b = e.target.closest("button"); if (b) { b.setAttribute("aria-pressed", b.getAttribute("aria-pressed") !== "true"); say(); } });
say();

/* the week: opening hours as bars from 9 AM to 8:30 PM, with a gold marker at the time now */
const A = 540, B = 1230, pc = m => ((m - A) / (B - A) * 100).toFixed(2) + "%", now = ist();
$("[data-week]").innerHTML = [1, 2, 3, 4, 5, 6, 0].map((d, i) => `<div class="day${d === now.day ? " today" : ""}" style="--i:${i}"><b>${DAYS[d]}</b><div class="trk">${HOURS[d].map(([a, b]) => `<i style="--x:${pc(a)};--w:${((b - a) / (B - A) * 100).toFixed(2)}%"></i>`).join("")}${d === now.day && now.min > A && now.min < B ? `<u style="--x:${pc(now.min)}"></u>` : ""}</div><small>${hoursText(d).map(t => `<span>${t}</span>`).join(" ")}</small></div>`).join("");

/* date and time */
const date = $("#f-date"), time = $("#f-time");
date.min = iso(now.date);
date.addEventListener("change", () => {
  const keep = time.value, d = date.value ? new Date(date.value + "T12:00").getDay() : 1;
  time.innerHTML = `<option value="">Choose a time</option>` + slots(d).map(s => `<option${s === keep ? " selected" : ""}>${s}</option>`).join("");
});
time.innerHTML += slots(1).map(s => `<option>${s}</option>`).join("");

/* the statement reads itself in, word by word */
const st = $("[data-words]");
st.innerHTML = st.textContent.split(" ").map(w => `<i>${w}</i>`).join(" ");
const words = $$("i", st), iris = $("[data-iris]"), emblem = $(".emblem"), top = $("#top");
boot();
onScroll(() => {
  const vh = innerHeight; top.classList.toggle("on", scrollY > vh - 90);
  if (reduced) return;
  emblem.style.setProperty("--fold", smooth(range(scrollY, 0, vh * .9)).toFixed(3));          // wings close as you leave
  const r = st.getBoundingClientRect(), p = range(vh * .86 - r.top, 0, r.height + vh * .28) * (words.length + 4);
  words.forEach((w, i) => w.style.setProperty("--o", range(p - i, 0, 4).toFixed(2)));
  const q = iris.getBoundingClientRect(), t = smooth(range(vh - q.top, 0, vh * .72));    // the photo opens as a disc
  iris.style.setProperty("--r", (24 + t * 54).toFixed(1) + "%"); iris.style.setProperty("--z", (1.18 - t * .18).toFixed(3));
});
