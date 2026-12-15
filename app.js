(function(){
  const D = window.FYR;
  const $ = s => document.querySelector(s);
  const esc = v => String(v||"").replace(/[&<>"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
  const G = {}, PH = {}; let gFail = false;
  const io = "IntersectionObserver" in window ? new IntersectionObserver(es => es.forEach(e => { if (!e.isIntersecting) return; io.unobserve(e.target); loadPhoto(e.target.dataset.photo); }), {rootMargin: "200px"}) : null;
  function loadPhoto(n) {
    if (!n || n in PH || !D.api) return; PH[n] = null;
    fetch(D.api, {method:"POST", headers:{"content-type":"application/json"}, body: JSON.stringify({mode:"photo", name:n})})
      .then(r => r.json()).then(d => { PH[n] = d.photo || ""; document.querySelectorAll(`[data-photo="${CSS.escape(n)}"]`).forEach(el => { if (PH[n]) { el.style.backgroundImage = `url("${PH[n]}")`; el.querySelector(".stock").textContent = el.dataset.by; } }); }).catch(() => {});
  }
  const state = {drink: "pour-over", city: "all", me: null, dist: 0};
  const plural = {"pour-over":"Pour-overs","espresso":"Espresso","cortado":"Cortados","cappuccino":"Cappuccinos","latte":"Lattes","cold-brew":"Cold brew","drip":"Drip coffee","decaf":"Decaf"};

  // Weighted rating: a 5.0 from 9 reviews should not beat a 4.7 from 600.
  const M = 60, C = 4.3;
  const miles = s => (state.me && s.lat) ? (() => { const R=3958.8, t=x=>x*Math.PI/180, dLa=t(s.lat-state.me.lat), dLo=t(s.lng-state.me.lng);
    const h=Math.sin(dLa/2)**2+Math.cos(t(state.me.lat))*Math.cos(t(s.lat))*Math.sin(dLo/2)**2; return 2*R*Math.asin(Math.sqrt(h)); })() : null;
  const rt = s => (G[s.place]||{}).rating, rc = s => (G[s.place]||{}).reviews;
  const score = s => rt(s) ? (rc(s)/(rc(s)+M))*rt(s) + (M/(rc(s)+M))*C : 0;

  function parse(text){
    const t = text.toLowerCase();
    let drink = null, city = null;
    for (const d of D.drinks) if (d.words.some(w => t.includes(w))) { drink = d.id; break; }
    for (const c of D.cities) if (t.includes(c.toLowerCase())) { city = c; break; }
    if (!city) { const s = D.shops.find(s => s.neighborhood && t.includes(s.neighborhood.toLowerCase())); if (s) city = s.city; }
    if (/anywhere|metro|atlanta area/.test(t)) city = "all";
    return {drink, city};
  }

  function chips(){
    const html = (sel) => D.drinks.map(d =>
      `<button type="button" class="chip${sel && d.id===state.drink?" on":""}" data-d="${d.id}">${d.label}</button>`).join("");
    $("#drinkChips").innerHTML = html(false);
    $("#drinkChips2").innerHTML = html(true);
  }
  function show(view){
    document.querySelectorAll("[data-view]").forEach(el => el.hidden = el.dataset.view !== view);
    window.scrollTo(0,0);
  }
  window.FYRshow = show;
  function go(){ render(); show("results"); const w = state.city==="all"?"":` in ${state.city}`; $("#q2").value = D.drinks.find(d=>d.id===state.drink).label.toLowerCase()+w; }
  function citySelect(){
    $("#city").innerHTML = `<option value="all">All metro Atlanta</option>` + D.cities.map(c =>
      `<option${c===state.city?" selected":""}>${c}</option>`).join("");
    if (state.city === "all") $("#city").value = "all";
  }

  function photo(shop, drink, i){
    const list = D.photoFor[drink] || D.photoFor._;
    return `photos/${list[(i + shop.id.length) % list.length]}.jpg`;
  }

  function render(){
    chips(); citySelect();
    const where = state.me && state.city === "all" ? "near you" : (state.city === "all" ? "metro Atlanta" : state.city);
    $("#distWrap").hidden = !state.me; $("#nearMe2").classList.toggle("on", !!state.me);
    const label = plural[state.drink];
    $("#rtitle").textContent = where === "near you" ? `${label} near you` : `${label} in ${where}`;
    const list = D.shops
      .filter(s => s.drinks.includes(state.drink) && (state.city === "all" || s.city === state.city))
      .filter(s => !state.me || !state.dist || (miles(s) !== null && miles(s) <= state.dist))
      .sort((a,b) => state.me ? ((miles(a) ?? 1e9) - (miles(b) ?? 1e9)) : ((score(b) - score(a)) || a.name.localeCompare(b.name)));
    $("#rnote").textContent = list.length
      ? `${list.length} ${list.length===1?"shop makes":"shops make"} it, checked on each shop's own menu. ` + (state.me ? "Closest first." : (gFail ? "Ratings could not load here; listed A to Z." : "Best rated first, weighted by number of Google reviews."))
      : "";
    const unchecked = D.shops.filter(s => !s.drinks.length && (state.city === "all" || s.city === state.city));
    const more = unchecked.length ? `<div class="more"><h3 class="serif">Also in ${where}, menu not online yet</h3><p class="meta">These shops don't post their drinks online, so we can't confirm ${label.toLowerCase()} yet.</p><ul>${unchecked.map(s=>`<li><b>${esc(s.name)}</b> <span class="meta">${esc([s.neighborhood,s.city].filter(Boolean).filter((v,k,a)=>a.indexOf(v)===k).join(", "))}</span> <a href="${esc(s.website)}" target="_blank" rel="noopener">Website</a></li>`).join("")}</ul></div>` : "";
    const need = list.map(s => s.place).filter(p => p && !(p in G));
    if (D.api && need.length && !gFail) {
      need.forEach(p => G[p] = G[p] || null);
      for (let k = 0; k < need.length; k += 24) {
        fetch(D.api, {method:"POST", headers:{"content-type":"application/json"}, body: JSON.stringify({mode:"details", ids: need.slice(k, k+24)})})
          .then(r => r.json()).then(d => { Object.assign(G, d.places || {}); render(); }).catch(() => { if (!gFail) { gFail = true; render(); } });
      }
    }
    if (!list.length){
      $("#grid").innerHTML = `<div class="empty"><h3 class="serif">No ${label.toLowerCase()} ${where==="near you"?"within "+state.dist+" miles":"in "+where} yet.</h3><p class="meta">Try a wider distance, all of metro Atlanta, or another drink.</p></div>` + more;
      return;
    }
    $("#grid").innerHTML = list.map((s,i) => {
      const r = s.roast ? D.roasts[s.roast] : null;
      const others = s.drinks.filter(d => d !== state.drink).map(d => D.drinks.find(x=>x.id===d).label);
      const dl = D.drinks.find(x=>x.id===state.drink).label;
      return `<article class="card" data-shop="${esc(s.id)}" data-name="${esc(s.name)}" data-drink="${esc(state.drink)}">
        ${(() => { const g = G[s.place] || {}, n = g.photoName, by = g.photoBy ? "Photo: " + g.photoBy + " on Google" : "Photo on Google", ok = n && PH[n];
            return `<div class="ph"${n ? ` data-photo="${esc(n)}" data-by="${esc(by)}"` : ""} style="background-image:url(${ok ? `'${esc(PH[n])}'` : photo(s,state.drink,i)})"><span class="rank">${i+1}</span><span class="stock">${ok ? esc(by) : "Stock photo"}</span></div>`; })()}
        <div class="body">
          <h3>${esc(s.name)}</h3>
          ${miles(s)!==null ? `<div class="dist">${miles(s) < 0.1 ? "Right here" : miles(s).toFixed(1)+" mi away"}</div>` : ""}
          <div class="meta">${[s.neighborhood,s.city].filter(Boolean).filter((v,k,a)=>a.indexOf(v)===k).join(", ")}</div>
          ${rt(s) ? `<div class="rate"><b>${rt(s).toFixed(1)}</b> ★ · ${rc(s).toLocaleString()} reviews on <a href="${esc(G[s.place].maps)}" target="_blank" rel="noopener">Google</a></div>` : (D.hasRatings && !gFail && G[s.place] === null ? `<div class="rate meta">Loading rating...</div>` : "")}
          ${r ? `<div class="roast"><span class="dot" style="background:${r.color}"></span>${r.label} roast</div>` : ""}
          <div class="served"><em>${dl}</em>${(s.brew_methods||[]).length && state.drink==="pour-over" ? " ("+s.brew_methods.join(", ")+")" : ""}${others.length ? ", also "+others.slice(0,4).join(", ").toLowerCase() : ""}</div>
          ${(window.FYRpoured||{})[s.id] ? `<p class="meta" style="margin:2px 0 0">Coffee: ${esc(window.FYRpoured[s.id])}</p>` : ""}
          <p class="meta" style="margin:2px 0 0">${(s.fromMaps||[]).includes(state.drink) ? `<a href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(s.name)}&query_place_id=${esc((s.place||"").replace("places/",""))}" target="_blank" rel="noopener">See their menu on Google Maps</a> · checked ${s.checkedLabel}` : `<a href="${esc(s.menu_url||s.website)}" target="_blank" rel="noopener">See their menu</a> · checked ${s.checkedLabel}`}</p>
          <div class="fn" data-fn="${esc(s.id)}"></div>
          <div class="still">Still serving ${dl.toLowerCase()}? <button type="button" data-v="yes">Yes</button><button type="button" data-v="no">No</button></div>
        </div></article>`;
    }).join("") + more;
    document.querySelectorAll("#grid [data-photo]").forEach(el => { const n = el.dataset.photo; if (PH[n] === undefined) (io ? io.observe(el) : loadPhoto(n)); });
  }

  function submit(input){
    const p = parse(input.value);
    if (p.drink) state.drink = p.drink;
    if (/near me|nearby|close to me/.test(input.value.toLowerCase())) { locate(input.id === "q" ? $("#nearMe") : $("#nearMe2")); return; }
    if (p.city) { state.city = p.city; state.me = null; } else if (!state.me) state.city = "all";
    go();
  }
  $("#search").addEventListener("submit", e => { e.preventDefault(); submit($("#q")); });
  $("#search2").addEventListener("submit", e => { e.preventDefault(); submit($("#q2")); });
  const pick = e => { const b = e.target.closest("[data-d]"); if (!b) return; state.drink = b.dataset.d; go(); };
  $("#drinkChips").addEventListener("click", pick);
  $("#drinkChips2").addEventListener("click", pick);
  document.querySelectorAll('a.logo').forEach(l => l.addEventListener("click", e => { e.preventDefault(); if (location.hash) history.pushState("", "", location.pathname); show("home"); }));
  window.FYRrender = () => { if (!$("#rview").hidden) render(); };
  window.FYRsearch = (drink) => { if (drink) state.drink = drink; state.city = "all"; state.me = null; if (location.hash) history.pushState("", "", location.pathname); go(); };
  $("#shopsLink").addEventListener("click", e => { e.preventDefault(); show("shops"); });
  function locate(btn){
    const msg = t => { const m = document.getElementById(btn.id === "nearMe" ? "locmsg" : "rnote"); if (m) m.textContent = t; };
    if (!navigator.geolocation) { msg("Your browser can't share location. Type a city instead."); return; }
    btn.textContent = "Finding you...";
    navigator.geolocation.getCurrentPosition(p => {
      state.me = {lat: p.coords.latitude, lng: p.coords.longitude}; state.city = "all"; state.dist = 0; $("#dist").value = "0";
      btn.innerHTML = '<span class="pin"></span>' + (btn.id === "nearMe" ? "Use my location" : "Near me");
      go();
    }, () => {
      btn.innerHTML = '<span class="pin"></span>' + (btn.id === "nearMe" ? "Use my location" : "Near me");
      msg("We couldn't get your location here. Type a city instead, like \"a cortado in Roswell\".");
    }, {timeout: 10000, maximumAge: 600000});
  }
  $("#nearMe").addEventListener("click", e => locate(e.currentTarget));
  $("#nearMe2").addEventListener("click", e => { if (state.me) { state.me = null; render(); } else locate(e.currentTarget); });
  $("#dist").addEventListener("change", e => { state.dist = +e.target.value; render(); });
  $("#city").addEventListener("change", e => { state.city = e.target.value || "all"; if (state.city !== "all") state.me = null; render(); });
  $("#grid").addEventListener("click", e => {
    const b = e.target.closest(".still button"); if (!b) return;
    b.parentElement.querySelectorAll("button").forEach(x => x.classList.remove("on"));
    b.classList.add("on");
    b.parentElement.firstChild.textContent = "Thanks. ";
    const c = b.closest(".card"); if (c && window.FYRnotes) window.FYRnotes.vote(c.dataset.shop, c.dataset.name, c.dataset.drink, b.dataset.v);
  });
  chips();
})();
