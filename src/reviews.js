/* Google reviews, rendered as forwarded messages. Data comes from reviews.json, which CI refreshes
   from the Places API; only reviews rated 3 stars or more are shown. */
import { clinic } from "./clinic.js";

const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const safeUrl = u => { try { const x = new URL(u); return x.protocol === "https:" ? x.href : null; } catch { return null; } };
const starSvg = `<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 1.6l2.6 5.3 5.8.8-4.2 4.1 1 5.8L10 14.9l-5.2 2.7 1-5.8L1.6 7.7l5.8-.8z"/></svg>`;
export const stars = (n, cls = "") => `<span class="stars ${cls}" style="--r:${(Math.max(0, Math.min(5, n)) / 5) * 100}%" role="img" aria-label="${n} out of 5 stars"><span class="s0">${starSvg.repeat(5)}</span><span class="s1">${starSvg.repeat(5)}</span></span>`;
const initials = n => n.split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join("").toUpperCase();
const HUES = [168, 200, 12, 280, 32, 140];

function card(r, i) {
  const photo = safeUrl(r.photo), profile = safeUrl(r.profile), link = safeUrl(r.link) || clinic.reviewsUrl;
  const ava = photo
    ? `<img src="${esc(photo)}" alt="" width="40" height="40" loading="lazy" referrerpolicy="no-referrer" decoding="async">`
    : `<span class="ini" style="--h:${HUES[i % HUES.length]}">${esc(initials(r.author) || "G")}</span>`;
  const who = profile ? `<a href="${esc(profile)}" target="_blank" rel="noopener noreferrer">${esc(r.author)}</a>` : esc(r.author);
  const long = r.text.length > 260;
  return `<li class="rv" data-reveal style="--d:${Math.min(i, 6) * 70}ms">
    <article class="b rvb">
      <p class="fwd"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 5l7 7-7 7v-4.1C9 14.9 5.6 16.5 3 20c1-5 4-10 11-11z"/></svg>Forwarded from Google</p>
      <header class="rvh">${ava}<div><strong>${who}</strong><span>${stars(r.rating)}<time ${r.time ? `datetime="${esc(r.time)}"` : ""}>${esc(r.relative)}</time></span></div></header>
      ${r.text ? `<p class="rvt${long ? " clamp" : ""}">${esc(r.text)}</p>${long ? `<button class="more" type="button" aria-expanded="false">Read more</button>` : ""}` : `<p class="rvt muted">Rated ${r.rating} stars, no written review.</p>`}
      <a class="rvl" href="${esc(link)}" target="_blank" rel="noopener noreferrer">View on Google ↗</a>
    </article></li>`;
}

export async function mountReviews(root, onRating) {
  const list = root.querySelector("[data-rv-list]"), sum = root.querySelector("[data-rv-summary]");
  let data;
  try {
    const res = await fetch("reviews.json", { cache: "no-cache" });
    if (!res.ok) throw new Error(res.status);
    data = await res.json();
  } catch { data = { rating: null, count: null, reviews: [] }; }
  const reviews = (data.reviews || []).filter(r => r && r.rating >= 3 && r.author);
  const rating = typeof data.rating === "number" ? data.rating : null, count = data.count;
  const mapsUrl = safeUrl(data.mapsUrl) || clinic.reviewsUrl;

  if (rating) onRating?.(rating, count);
  sum.innerHTML = `
    <div class="rvs-num">${rating ? rating.toFixed(1) : "–"}</div>
    <div class="rvs-meta">${rating ? stars(rating, "lg") : ""}<p>${count ? `${count} reviews on Google` : "Reviews on Google"}</p></div>
    <div class="rvs-act"><a class="btn-g" href="${esc(mapsUrl)}" target="_blank" rel="noopener noreferrer">See all on Google\u00a0↗</a><a class="btn-o" href="${esc(clinic.writeReviewUrl)}" target="_blank" rel="noopener noreferrer">Write a review</a></div>`;

  if (!reviews.length) {
    list.innerHTML = `<li class="rv in"><div class="b rvb"><p class="rvt">Patients' reviews are on the clinic's Google listing. Read them there, or add your own after your visit 🙏</p><a class="rvl" href="${esc(mapsUrl)}" target="_blank" rel="noopener noreferrer">Read reviews on Google ↗</a></div></li>`;
    return;
  }
  list.innerHTML = reviews.map(card).join("");
  list.addEventListener("click", e => {
    const b = e.target.closest(".more"); if (!b) return;
    const t = b.previousElementSibling, open = t.classList.toggle("clamp") === false;
    b.setAttribute("aria-expanded", open); b.textContent = open ? "Show less" : "Read more";
  });
  const io = new IntersectionObserver(es => es.forEach(en => { if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); } }), { threshold: .12 });
  list.querySelectorAll("[data-reveal]").forEach(el => io.observe(el));
  root.querySelector("[data-rv-updated]")?.replaceChildren(data.updated ? `Updated ${new Date(data.updated).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}` : "");
}
