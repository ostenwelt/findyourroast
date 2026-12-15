// Find Your Roast: bean finder. Matches what a visitor types against each roaster's own tasting notes and tags (beans.json).
(function(){
  const $ = s => document.querySelector(s), D = window.FYR;
  const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  let BEANS = null;
  // words people type -> catalog tags
  const SYN = {
    "fruity":["fruity"],"fruit":["fruity"],"berry":["berry","fruity"],"berries":["berry","fruity"],"blueberry":["berry","fruity"],"strawberry":["berry","fruity"],"raspberry":["berry","fruity"],"cherry":["berry","fruity","stone fruit"],
    "citrus":["citrus","bright"],"lemon":["citrus","bright"],"orange":["citrus"],"lime":["citrus","bright"],"grapefruit":["citrus","bright"],"bergamot":["citrus","floral","tea-like"],
    "peach":["stone fruit"],"apricot":["stone fruit"],"plum":["stone fruit"],"stone":["stone fruit"],"tropical":["tropical"],"mango":["tropical"],"pineapple":["tropical"],"passion":["tropical"],
    "floral":["floral"],"flowers":["floral"],"jasmine":["floral","tea-like"],"rose":["floral"],"tea":["tea-like"],"delicate":["tea-like","light body"],
    "chocolate":["chocolate"],"chocolatey":["chocolate"],"cocoa":["chocolate"],"mocha":["chocolate"],"caramel":["caramel","sweet"],"toffee":["caramel","sweet"],"brown sugar":["caramel","sweet"],"honey":["sweet"],"molasses":["caramel"],
    "nutty":["nutty"],"nuts":["nutty"],"almond":["nutty"],"hazelnut":["nutty"],"peanut":["nutty"],"pecan":["nutty"],"spice":["spice"],"spicy":["spice"],"cinnamon":["spice"],"clove":["spice"],
    "wine":["winey"],"winey":["winey"],"boozy":["winey"],"funky":["winey","fruity"],"natural":["fruity"],
    "bright":["bright"],"acidic":["bright"],"juicy":["bright","fruity"],"balanced":["balanced"],"classic":["balanced"],"smooth":["smooth","low acid"],"mellow":["smooth","low acid"],"low acid":["low acid"],"not acidic":["low acid"],"no acid":["low acid"],"sweet":["sweet"],
    "bold":["bold","heavy body"],"strong":["bold"],"rich":["heavy body","bold"],"dark":["bold"],"heavy":["heavy body"],"full":["heavy body"],"creamy":["heavy body","smooth"],"syrupy":["heavy body","sweet"],"light body":["light body"],"clean":["tea-like","bright"],
    "espresso":["espresso"],"cortado":["espresso"],"latte":["espresso"],"cappuccino":["espresso"],"flat white":["espresso"],"decaf":["decaf"],"blend":["blend"],"single origin":["single origin"]
  };
  const ROAST = [["medium light","medium-light"],["medium-light","medium-light"],["medium dark","medium-dark"],["medium-dark","medium-dark"],["light","light"],["medium","medium"],["dark","dark"]];
  const CHIPS = ["Fruity and bright","Chocolate and nutty","Floral, like tea","Low acid, smooth","Bold and dark","For espresso","Decaf"];

  function parse(q){
    const t = " " + q.toLowerCase().replace(/[^a-z\s-]/g, " ") + " ";
    const tags = new Set(), words = new Set();
    for (const [k, v] of Object.entries(SYN)) if (t.includes(" " + k + " ") || t.includes(" " + k + "s ")) v.forEach(x => tags.add(x));
    let roast = null; for (const [k, v] of ROAST) if (t.includes(" " + k + " ")) { roast = v; break; }
    t.split(/\s+/).filter(w => w.length > 3 && !["like","with","something","coffee","roast","that","want","love","really","taste","tastes"].includes(w)).forEach(w => words.add(w));
    return {tags, words, roast, decaf: tags.has("decaf")};
  }
  const order = ["light","medium-light","medium","medium-dark","dark"];
  function score(b, p){
    let s = 0; const why = [];
    for (const g of p.tags) if (b.tags.includes(g)) { s += 2; why.push(g); }
    const notes = b.notes.join(" ").toLowerCase();
    for (const w of p.words) if (notes.includes(w)) { s += 3; why.push(w); }
    for (const w of p.words) if ((b.origin || "").toLowerCase().includes(w) || b.roaster.toLowerCase().includes(w)) { s += 2; why.push(w); }
    if (p.roast && b.roast) { const d = Math.abs(order.indexOf(p.roast) - order.indexOf(b.roast)); s += d === 0 ? 3 : d === 1 ? 1 : -2; if (d === 0) why.push(b.roast.replace("-", " ") + " roast"); }
    if (!p.decaf && b.tags.includes("decaf")) s -= 6;
    if (p.decaf && !b.tags.includes("decaf")) s -= 6;
    return {s, why: [...new Set(why)]};
  }
  // "Poured at" only from poured.json: each pairing checked on the shop's own website, menu or Instagram, with source and date.
  let POURED = [];
  const norm = v => String(v || "").toLowerCase().replace(/\(.*?\)/g, " ").replace(/&/g, " and ").replace(/[^a-z0-9 ]/g, " ")
    .split(/\s+/).filter(w => w && !["coffee","roasters","roasting","roastery","co","company","lab","trading"].includes(w)).join(" ");
  const pouredAt = r => { const n = norm(r); const ids = POURED.filter(p => norm(p.roaster) === n).map(p => p.shop);
    return (D.shops || []).filter(s => ids.includes(s.id)).slice(0, 3); };
  function run(){
    const q = $("#beanQ").value.trim(), out = $("#beanOut"), note = $("#beanNote");
    if (!BEANS) { note.textContent = "Loading beans..."; return; }
    if (!q) { out.innerHTML = ""; note.textContent = `${BEANS.beans.length} coffees from ${new Set(BEANS.beans.map(b => b.roaster)).size} roasters. Tell us what you like.`; return; }
    const p = parse(q);
    const list = BEANS.beans.map(b => ({b, ...score(b, p)})).filter(x => x.s >= 3).sort((a, b) => (b.s - a.s) || (b.b.local - a.b.local)).slice(0, 6);
    if (!list.length) { out.innerHTML = ""; note.textContent = "No match yet. Try flavors (berry, chocolate, citrus), a roast (light, dark) or how you brew (espresso)."; return; }
    note.textContent = `Best matches for "${q}", from each roaster's own tasting notes.`;
    out.innerHTML = list.map(({b, why}) => {
      const shops = pouredAt(b.roaster);
      return `<article class="bean">
        <div class="bhead"><h3>${esc(b.name)}</h3><span class="broaster">${esc(b.roaster)}</span></div>
        <p class="meta">${[b.origin, b.process, b.roast ? b.roast.replace("-", " ") + " roast" : ""].filter(Boolean).map(esc).join(" · ")}</p>
        <p class="bnotes"><span>Roaster's notes</span>${b.notes.map(esc).join(", ")}</p>
        ${why.length ? `<p class="bwhy">Matches: ${why.slice(0, 4).map(esc).join(", ")}</p>` : ""}
        ${shops.length ? `<p class="small">${esc(b.roaster.replace(/\s*\(.*?\)/, "").replace(/ Coffee( Roasters| Lab| Roasting Co\.?)?$/, ""))} coffee is poured at ${shops.map(s => esc(s.name)).join(", ")}</p>` : ""}
        <div class="bbuy"><a class="btn" href="${esc(b.url)}" target="_blank" rel="noopener">Buy from ${esc(b.roaster)}</a><span>${b.from ? "from " : ""}$${Number(b.price).toFixed(2)}${b.size ? " · " + esc(b.size) : ""}${b.sale ? " · sale price, Dec 14" : ""}</span></div>
      </article>`;
    }).join("") + `<p class="small bfoot">Tasting notes and prices from each roaster's page, checked Dec 14, 2026. Coffees rotate with the seasons. We don't earn anything from these links.</p>`;
  }
  $("#beanChips").innerHTML = CHIPS.map(c => `<button type="button" class="chip" data-bq="${esc(c)}">${esc(c)}</button>`).join("");
  $("#beanChips").addEventListener("click", e => { const b = e.target.closest("[data-bq]"); if (!b) return; $("#beanQ").value = b.dataset.bq; run(); });
  $("#beanForm").addEventListener("submit", e => { e.preventDefault(); run(); });
  fetch("poured.json").then(r => r.ok ? r.json() : null).then(d => { POURED = (d && d.pairs) || [];
    // shop cards show a roaster only when confirmed here (own roastery included)
    window.FYRpoured = Object.fromEntries(POURED.map(p => [p.shop, p.roaster + (p.others ? " and others" : "")]));
    if (window.FYRrender) window.FYRrender(); }).catch(() => {});
  fetch("beans.json").then(r => r.ok ? r.json() : null).then(d => { BEANS = d; run(); }).catch(() => { $("#beanNote").textContent = "Beans couldn't load. Try again in a moment."; });
  window.addEventListener("hashchange", () => { if (location.hash === "#roast") { window.FYRshow("roast"); run(); } });
  if (location.hash === "#roast") window.FYRshow("roast");
})();
