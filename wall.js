// Shop wall: findyourroast.com/s/<site_id>. Visitor posts for this one shop, grouped by drink ("Most ordered here").
// No other shops, ads or "nearby" on this page (Marcio, Dec 21). Data: fyr-intel {mode:"wall"}.
(function () {
  const API = "https://jhuuvdzdtfbkyhvjrpmd.supabase.co/functions/v1/fyr-intel";
  const shop = document.body.dataset.shop, root = document.getElementById("wall");
  const tok = (() => { try { return localStorage.getItem("fyr.session.v1") || ""; } catch (e) { return ""; } })();
  const call = (body) => fetch(API, { method: "POST", headers: Object.assign({ "content-type": "application/json" }, tok ? { "x-fyr-session": tok } : {}), body: JSON.stringify(body) }).then((r) => r.json());
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const cap = (s) => s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
  const when = (t) => new Date(t).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  const REASONS = [["spam", "Spam"], ["offensive", "Offensive"], ["not_this_shop", "Not this shop"], ["private_info", "Private information"], ["in_photo", "I'm in this photo"], ["nudity", "Nude or sexual image"], ["other", "Something else"]];
  function media(p) {
    if (!p.media || !p.media.length) return "";
    const n = p.media.length;
    return `<div class="wl-car" aria-label="${n} photo${n > 1 ? "s" : ""}">${p.media.map((m, i) => m.type === "video"
      ? `<video src="${esc(m.url)}" ${m.poster ? `poster="${esc(m.poster)}"` : ""} controls playsinline preload="none" style="aspect-ratio:${m.w}/${m.h}"></video>`
      : `<img src="${esc(m.url)}" alt="Photo ${i + 1} of ${n}${p.drink ? ", " + esc(p.drink) : ""}" loading="lazy" style="aspect-ratio:${m.w}/${m.h}">`).join("")}</div>${n > 1 ? `<p class="wl-count">${n} photos, swipe</p>` : ""}`;
  }
  function post(p, reply) {
    const meta = [p.drink && !reply ? cap(p.drink) : "", p.place || "", when(p.at)].filter(Boolean).join(" · ");
    return `<article class="wl-post${reply ? " wl-reply" : ""}" id="p${p.id}">
      <p class="wl-who"><b>${esc(p.who)}</b>${p.owner ? " · Owner" : ""}${p.held ? " · Waiting for review, only you can see it" : ""}</p>
      ${media(p)}${p.caption ? `<p class="wl-cap">${esc(p.caption).replace(/\n/g, "<br>")}</p>` : ""}
      <p class="wl-meta">${esc(meta)}${p.shotOn ? ` · Shot on ${esc(p.shotOn)}` : ""}${p.mine ? "" : ` · <a href="#" class="wl-rep" data-id="${p.id}">Report</a>`}</p>
      ${(p.replies || []).map((r) => post(r, true)).join("")}</article>`;
  }
  function render(w) {
    const sections = [];
    if (w.pinned.length) sections.push(`<section><h2>Pinned by the shop</h2>${w.pinned.map((p) => post(p)).join("")}</section>`);
    if (w.drinks.length) sections.push(`<section><h2>Most ordered here</h2><p class="wl-sub">Ranked by how many visitors posted that they had it.</p>${w.drinks.map((d) => `<h3>${esc(cap(d.drink))} <span>· ${d.had} visitor${d.had > 1 ? "s" : ""}</span></h3>${d.posts.map((p) => post(p)).join("")}`).join("")}</section>`);
    if (w.other.length) sections.push(`<section><h2>${w.drinks.length ? "More from visitors" : "From visitors"}</h2>${w.other.map((p) => post(p)).join("")}</section>`);
    // Said publicly whenever the shop's owner has hidden posts from this page (Valerie, Dec 21).
    const n = w.ownerHiddenCount || 0;
    const hid = n ? `<p class="wl-hid">The shop has hidden ${n} visitor post${n > 1 ? "s" : ""} from this page.</p>` : "";
    root.innerHTML = hid + (sections.join("") || `<p class="wl-empty">No visitor posts yet. Had something good here? Post it from the Find Your Roast app.</p>`);
  }
  root.addEventListener("click", (e) => {
    const a = e.target.closest(".wl-rep"); if (!a) return; e.preventDefault();
    if (a.nextElementSibling && a.nextElementSibling.classList.contains("wl-why")) return;
    a.insertAdjacentHTML("afterend", ` <span class="wl-why">${REASONS.map(([k, t]) => `<a href="#" data-r="${k}">${t}</a>`).join(" · ")} · <a class="wl-int" href="/intimate-images/?post=${Number(a.dataset.id)}">Remove an intimate image</a></span>`);
  });
  root.addEventListener("click", (e) => {
    const r = e.target.closest(".wl-why a[data-r]"); if (!r) return; e.preventDefault();
    const span = r.parentElement, id = Number(span.previousElementSibling.dataset.id);
    call({ mode: "report", id, reason: r.dataset.r }).then(() => { span.previousElementSibling.remove(); span.textContent = "Thanks, a person will look at it."; });
  });
  call({ mode: "wall", shop }).then((w) => { if (w.error) root.innerHTML = `<p class="wl-empty">${esc(w.error)}</p>`; else render(w); })
    .catch(() => { root.innerHTML = `<p class="wl-empty">The posts didn't load. Refresh to try again.</p>`; });
})();
