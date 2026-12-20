// Find Your Roast: equipment builder, field notes, journal. Routes: #equipment (old #setup redirects), #notes, #journal, #journal/<slug>.
(function(){
  const D = window.FYR, $ = s => document.querySelector(s);
  const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const money = n => "$" + Math.round(n).toLocaleString("en-US");
  const NOTES_API = "https://jhuuvdzdtfbkyhvjrpmd.supabase.co/functions/v1/fyr-intel";
  const call = body => fetch(NOTES_API, {method:"POST", headers:{"content-type":"application/json"}, body: JSON.stringify(body)}).then(r => r.json());
  const today = (() => { const d = new Date(); return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0"); })();
  const fmtDate = iso => new Date(iso + (iso.length === 10 ? "T12:00:00" : "")).toLocaleDateString("en-US", {month:"short", day:"numeric", year:"numeric"});

  /* ---------- Setup builder ---------- */
  let GEAR = null;
  const SETUP_DRINKS = [["Espresso","espresso"],["Americano","espresso"],["Cortado","milk"],["Cappuccino","milk"],["Latte","milk"],["Flat white","milk"],["Pour-over","pourover"],["Cold brew","coldbrew"],["Drip","drip"]];
  const searchFor = {"Espresso":"espresso","Americano":"espresso","Cortado":"cortado","Cappuccino":"cappuccino","Latte":"latte","Flat white":"latte","Pour-over":"pour-over","Cold brew":"cold-brew","Drip":"drip"};
  let pick = "Cortado";
  function setupChips(){
    $("#setupDrinks").innerHTML = SETUP_DRINKS.map(([d]) => `<button type="button" class="chip${d===pick?" on":""}" data-sd="${esc(d)}">${esc(d)}</button>`).join("");
  }
  function tierHtml(key, label, t, budget){
    const fits = budget == null || t.total <= budget;
    const tag = budget == null ? "" : fits ? `<span class="fit">Within your budget</span>` : `<span class="over">${money(t.total - budget)} over</span>`;
    return `<article class="tier t-${key}${fits?"":" dim"}"><header><h3>${label}</h3><b class="total">${t.from?"from ":""}${money(t.total)}</b></header>${tag}
      <p class="why">${esc(t.why)}</p>
      <ul>${t.items.map(i => `<li><span class="role">${esc(i.role.charAt(0).toUpperCase()+i.role.slice(1).toLowerCase())}</span><a href="${esc(i.url)}" target="_blank" rel="noopener">${esc(i.name)}</a><span class="price">${i.from?"from ":""}${money(i.price)}${i.sale?`<small>sale price, Dec 14</small>`:""}</span></li>`).join("")}</ul></article>`;
  }
  function renderSetup(){
    setupChips();
    const out = $("#setupOut");
    if (!GEAR) { out.innerHTML = `<p class="small">Loading prices...</p>`; return; }
    const gid = (SETUP_DRINKS.find(x => x[0]===pick)||[])[1], g = GEAR.groups.find(x => x.id===gid);
    if (!g) { out.innerHTML = ""; return; }
    const raw = $("#budget").value.trim(), budget = raw === "" ? null : Math.max(0, +raw);
    const T = g.tiers, min = T.minimum.total;
    let head;
    if (budget == null) head = `<p class="verdict">A ${esc(pick.toLowerCase())} at home starts at <b>${money(min)}</b>. Add your budget to see what fits.</p>`;
    else if (budget < min) head = `<p class="verdict warn">You need at least <b>${money(min)}</b> to start making a good ${esc(pick.toLowerCase())} at home. That's ${money(min - budget)} more than your budget. Until then, here's <a href="#" data-find="${esc(searchFor[pick])}">who makes one near you</a>.</p>`;
    else { const best = T.top.total <= budget ? "top of the line" : T.value.total <= budget ? "the best value pick" : "the starter pick";
      head = `<p class="verdict ok">With ${money(budget)} you can get <b>${best}</b>.</p>`; }
    out.innerHTML = head + `<div class="tiers">${tierHtml("minimum","The least to start",T.minimum,budget)}${tierHtml("value","Best value",T.value,budget)}${tierHtml("top","Top of the line",T.top,budget)}</div>
      <p class="small">Prices from each retailer's page, checked ${fmtDate(GEAR.checked)}. Prices marked "sale" were sale prices that day. They change; check before you buy. We don't earn anything from these links.</p>`;
  }
  $("#setupDrinks").addEventListener("click", e => { const b = e.target.closest("[data-sd]"); if (!b) return; pick = b.dataset.sd; renderSetup(); });
  $("#setupForm").addEventListener("submit", e => { e.preventDefault(); renderSetup(); });
  $("#budget").addEventListener("input", renderSetup);
  $("#setupOut").addEventListener("click", e => { const a = e.target.closest("[data-find]"); if (!a) return; e.preventDefault(); window.FYRsearch(a.dataset.find); });
  fetch("gear.json").then(r => r.ok ? r.json() : null).then(d => { GEAR = d; renderSetup(); }).catch(() => { $("#setupOut").innerHTML = `<p class="small">Prices couldn't load. Try again in a moment.</p>`; });

  /* ---------- Field notes ---------- */
  let NOTES = [], COUNTS = {};
  const shops = (D.shops || []).slice().sort((a,b) => a.name.localeCompare(b.name));
  $("#nShop").innerHTML = `<option value="">Pick a shop</option>` + shops.map(s => `<option value="${esc(s.id)}">${esc(s.name)}${s.city?" ("+esc(s.city)+")":""}</option>`).join("");
  $("#nDrink").innerHTML = `<option value="">Any drink</option>` + D.drinks.filter(d => d.id !== "any").map(d => `<option value="${esc(d.id)}">${esc(d.label)}</option>`).join("");
  const drinkLabel = id => (D.drinks.find(d => d.id===id)||{}).label || id || "";
  const ago = iso => { const m = Math.round((Date.now() - new Date(iso))/60000); return m < 60 ? (m<=1?"just now":m+" min ago") : m < 1440 ? Math.round(m/60)+" h ago" : fmtDate(iso.slice(0,10)); };
  const noteHtml = n => `<li class="note"><p>${esc(n.body)}</p><div class="nmeta"><b>${esc(n.shopName)}</b>${n.drink?` · ${esc(drinkLabel(n.drink))}`:""} · ${esc(n.nickname || "A visitor")} · ${ago(n.at)} <button type="button" class="flag" data-flag="${n.id}">Flag</button></div></li>`;
  function renderNotes(){
    $("#noteList").innerHTML = NOTES.length ? `<h3 class="serif">Latest notes</h3><p class="small">From visitors, not checked by us.</p><ul>${NOTES.map(noteHtml).join("")}</ul>` : `<p class="small">No notes yet. Be the first.</p>`;
    decorate();
  }
  function decorate(){
    document.querySelectorAll("[data-fn]").forEach(el => {
      const id = el.dataset.fn, c = COUNTS[id] || {note:0,yes:0,no:0}, mine = NOTES.filter(n => n.shop===id).slice(0,2);
      const conf = c.yes ? `<span class="conf">${c.yes} ${c.yes===1?"visitor":"visitors"} confirmed recently</span>` : "";
      el.innerHTML = (mine.length ? mine.map(n => `<blockquote>"${esc(n.body)}"<cite>${esc(n.nickname||"A visitor")}${n.drink?", "+esc(drinkLabel(n.drink).toLowerCase()):""}</cite></blockquote>`).join("") : "") +
        (mine.length || c.yes ? `<p class="fromv">From visitors, not checked by us</p>` : "") + `<div class="fnrow">${conf}<a href="#notes" data-addnote="${esc(id)}">${c.note ? `Field notes (${c.note})` : "Add a field note"}</a></div>`;
    });
  }
  const load = () => call({mode:"list", limit:60}).then(d => { NOTES = d.notes || []; COUNTS = d.counts || {}; renderNotes(); }).catch(() => {});
  new MutationObserver(decorate).observe($("#grid"), {childList:true});
  document.addEventListener("click", e => {
    const a = e.target.closest("[data-addnote]"); if (!a) return;
    const card = a.closest(".card"), dr = card ? card.dataset.drink : ""; setTimeout(() => { $("#nShop").value = a.dataset.addnote; $("#nDrink").value = dr && dr !== "any" ? dr : ""; $("#nBody").focus(); }, 50);
  });
  $("#noteList").addEventListener("click", e => {
    const b = e.target.closest("[data-flag]"); if (!b) return;
    call({mode:"report", id:+b.dataset.flag}).then(() => { b.textContent = "Flagged, thanks"; b.disabled = true; });
  });
  $("#noteForm").addEventListener("submit", e => {
    e.preventDefault();
    const s = shops.find(x => x.id === $("#nShop").value), msg = $("#nMsg");
    if (!s) { msg.textContent = "Pick a shop."; return; }
    msg.textContent = "Posting...";
    call({mode:"post", shop:s.id, shopName:s.name, drink:$("#nDrink").value || null, kind:"note", body:$("#nBody").value, nickname:$("#nName").value})
      .then(d => { if (d.error) { msg.textContent = d.error; return; } msg.textContent = "Posted. Thanks for the intel."; $("#nBody").value = ""; NOTES.unshift(d.note); const c = COUNTS[s.id] ||= {note:0,yes:0,no:0}; c.note++; renderNotes(); })
      .catch(() => msg.textContent = "Couldn't post. Try again.");
  });
  $("#removeForm").addEventListener("submit", e => {
    e.preventDefault(); const m = $("#rMsg"); m.textContent = "Sending...";
    call({mode:"removal", what:$("#rWhat").value, reply:$("#rReply").value})
      .then(d => { if (d.error) { m.textContent = d.error; return; } m.textContent = "Sent. A person will look at it."; $("#rWhat").value = ""; $("#rReply").value = ""; })
      .catch(() => m.textContent = "Couldn't send. Try again.");
  });
  window.FYRnotes = { decorate: () => decorate(), vote: (shop, name, drink, v) => call({mode:"post", shop, shopName:name, drink, kind: v==="yes"?"yes":"no"}).then(d => { if (d.ok && !d.dup && v==="yes") { (COUNTS[shop] ||= {note:0,yes:0,no:0}).yes++; decorate(); } }).catch(() => {}) };
  load();

  /* ---------- Journal ---------- */
  let ARTS = null;
  function journal(slug){
    const m = $("#journalMain");
    if (!ARTS) { m.innerHTML = `<p class="small">Loading...</p>`; return; }
    const live = ARTS.filter(a => a.date <= today).sort((a,b) => b.date.localeCompare(a.date)), next = ARTS.filter(a => a.date > today).sort((a,b) => a.date.localeCompare(b.date));
    const a = slug && live.find(x => x.slug === slug);
    if (a) {
      document.title = a.title + " | Find Your Roast";
      m.innerHTML = `<article class="story"><a class="back" href="#journal">Journal</a><h1>${esc(a.title)}</h1><p class="dek">${esc(a.dek)}</p><p class="small">${fmtDate(a.date)} · ${a.minutes} min read</p>
        <figure><img src="${esc(a.image)}" alt="${esc(a.imageAlt)}"><figcaption>Photo: <a href="${esc(a.credit.url)}" target="_blank" rel="noopener">${esc(a.credit.name)} on ${esc(a.credit.site)}</a></figcaption></figure>
        <div class="prose">${a.body}</div>
        ${a.sources && a.sources.length ? `<details class="sources"><summary>Sources</summary><ul>${a.sources.map(s => `<li><a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.title)}</a></li>`).join("")}</ul></details>` : ""}</article>`;
      return;
    }
    document.title = "Journal | Find Your Roast";
    m.innerHTML = `<h2>Journal</h2><p class="lede">Coffee, explained without the snobbery. A new piece every 15 days.</p>
      <div class="arts">${live.map(a => `<a class="art" href="#journal/${esc(a.slug)}"><img src="${esc(a.image)}" alt="${esc(a.imageAlt)}" loading="lazy"><span class="small">${fmtDate(a.date)} · ${a.minutes} min</span><h3>${esc(a.title)}</h3><p>${esc(a.dek)}</p></a>`).join("")}</div>
      ${next.length ? `<div class="next"><h3 class="serif">Coming up</h3><ul>${next.map(a => `<li><span>${fmtDate(a.date)}</span>${esc(a.title)}</li>`).join("")}</ul></div>` : ""}`;
  }
  fetch("articles/articles.json").then(r => r.ok ? r.json() : []).then(d => { ARTS = d; route(); }).catch(() => { ARTS = []; route(); });

  /* ---------- Routing ---------- */
  function route(){
    const h = location.hash.slice(1);
    // "Setup" became "Equipment" (Marcio, Dec 20, 2026); old #setup links still open it.
    if (h === "setup") { history.replaceState("", "", location.pathname + location.search + "#equipment"); }
    if (h === "equipment" || h === "setup") { window.FYRshow("setup"); renderSetup(); document.title = "Equipment for home | Find Your Roast"; return; }
    else if (h === "notes") { window.FYRshow("notes"); }
    else if (h === "journal" || h.startsWith("journal/")) { window.FYRshow("journal"); journal(h.split("/")[1]); }
    else if (h === "" ) { /* app.js owns home and results */ }
    if (!h.startsWith("journal/")) document.title = "Find Your Roast: start with the cup";
  }
  window.addEventListener("hashchange", route);
  route();
})();
