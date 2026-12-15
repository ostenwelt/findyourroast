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
  const plural = {"pour-over":"Pour-overs","espresso":"Espresso","cortado":"Cortados","cappuccino":"Cappuccinos","latte":"Lattes","flat-white":"Flat whites","cold-brew":"Cold brew","drip":"Drip coffee","decaf":"Decaf","any":"Coffee shops"};

  // Town centers (approximate) so a town search also shows shops nearby, not only that exact town.
  const CENTER = {"Atlanta":[33.749,-84.388],"Ball Ground":[34.338,-84.377],"Dawsonville":[34.421,-84.119],"Gainesville":[34.298,-83.824],"Hoschton":[34.096,-83.761],"Loganville":[33.839,-83.901],"Stonecrest":[33.708,-84.135],"Acworth":[34.066,-84.678],"Alpharetta":[34.075,-84.294],"Austell":[33.813,-84.634],"Avondale Estates":[33.771,-84.267],"Braselton":[34.109,-83.762],"Brookhaven":[33.866,-84.337],"Buford":[34.121,-84.004],"Canton":[34.237,-84.491],"Carrollton":[33.58,-85.077],"Cartersville":[34.165,-84.8],"Chamblee":[33.892,-84.299],"Clarkston":[33.81,-84.24],"College Park":[33.653,-84.449],"Conyers":[33.668,-84.018],"Covington":[33.597,-83.86],"Cumming":[34.207,-84.14],"Dacula":[33.989,-83.898],"Dallas":[33.924,-84.841],"Decatur":[33.775,-84.296],"Doraville":[33.898,-84.283],"Douglasville":[33.751,-84.747],"Duluth":[34.003,-84.145],"Dunwoody":[33.946,-84.334],"East Point":[33.68,-84.439],"Emerson":[34.127,-84.755],"Fairburn":[33.567,-84.581],"Fayetteville":[33.449,-84.455],"Grayson":[33.894,-83.956],"Hampton":[33.387,-84.283],"Hapeville":[33.66,-84.41],"Hiram":[33.876,-84.762],"Holly Springs":[34.174,-84.501],"Johns Creek":[34.029,-84.199],"Jonesboro":[33.522,-84.354],"Kennesaw":[34.023,-84.616],"Lawrenceville":[33.956,-83.988],"Lilburn":[33.89,-84.143],"Mableton":[33.819,-84.582],"Marietta":[33.953,-84.55],"McDonough":[33.447,-84.147],"Milton":[34.132,-84.301],"Morrow":[33.583,-84.339],"Newnan":[33.381,-84.8],"Norcross":[33.941,-84.214],"Peachtree City":[33.397,-84.596],"Peachtree Corners":[33.97,-84.221],"Powder Springs":[33.86,-84.684],"Roswell":[34.023,-84.362],"Sandy Springs":[33.924,-84.379],"Senoia":[33.302,-84.554],"Smyrna":[33.884,-84.514],"Snellville":[33.857,-84.02],"Stockbridge":[33.544,-84.234],"Stone Mountain":[33.808,-84.17],"Sugar Hill":[34.106,-84.034],"Suwanee":[34.051,-84.071],"Tucker":[33.855,-84.217],"Tyrone":[33.471,-84.597],"Union City":[33.587,-84.542],"Villa Rica":[33.732,-84.919],"Vinings":[33.865,-84.468],"Woodstock":[34.101,-84.519]};
  const NEAR = 10; // miles around a town center
  D.cities = [...new Set([...D.cities, ...Object.keys(CENTER)])].sort((a,b) => (a !== "Atlanta") - (b !== "Atlanta") || a.localeCompare(b));
  const origin = () => state.me || (state.city !== "all" && CENTER[state.city] ? {lat: CENTER[state.city][0], lng: CENTER[state.city][1]} : null);
  // Weighted rating: a 5.0 from 9 reviews should not beat a 4.7 from 600.
  const M = 60, C = 4.3;
  const miles = s => { const o = origin(); if (!o || !s.lat) return null; const R=3958.8, t=x=>x*Math.PI/180, dLa=t(s.lat-o.lat), dLo=t(s.lng-o.lng);
    const h=Math.sin(dLa/2)**2+Math.cos(t(o.lat))*Math.cos(t(s.lat))*Math.sin(dLo/2)**2; return 2*R*Math.asin(Math.sqrt(h)); };
  const inArea = s => state.city === "all" || s.city === state.city || (!state.me && CENTER[state.city] && miles(s) !== null && miles(s) <= NEAR);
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
    const html = (sel) => [...D.drinks.filter(d=>d.id==="any"), ...D.drinks.filter(d=>d.id!=="any")].map(d =>
      `<button type="button" class="chip${sel && d.id===state.drink?" on":""}" data-d="${d.id}">${d.label}</button>`).join("");
    $("#drinkChips").innerHTML = html(false);
    $("#drinkChips2").innerHTML = html(true);
  }
  function show(view){
    document.querySelectorAll("[data-view]").forEach(el => el.hidden = el.dataset.view !== view);
    window.scrollTo(0,0);
  }
  window.FYRshow = show;
  function go(){ render(); show("results"); const w = state.city==="all"?(state.place?` near ${state.place.split(" ")[0]}`:""):` in ${state.city}`; $("#q2").value = (state.drink==="any" ? "coffee" : D.drinks.find(d=>d.id===state.drink).label.toLowerCase())+w; }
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
    const where = state.me && state.city === "all" ? (state.place ? "near " + state.place : "near you") : (state.city === "all" ? "metro Atlanta" : state.city);
    $("#distWrap").hidden = !state.me; $("#nearMe2").classList.toggle("on", !!state.me && !state.place);
    const label = plural[state.drink];
    $("#rtitle").textContent = where.startsWith("near ") ? `${label} ${where}` : (state.city !== "all" && CENTER[state.city] ? `${label} in and near ${where}` : `${label} in ${where}`);
    const list = D.shops
      .filter(s => (state.drink === "any" || s.drinks.includes(state.drink)) && inArea(s))
      .filter(s => !state.me || (state.dist ? (miles(s) !== null && miles(s) <= state.dist) : (state.drink !== "any" || (miles(s) !== null && miles(s) <= NEAR))))
      .sort((a,b) => origin() ? ((miles(a) ?? 1e9) - (miles(b) ?? 1e9)) : ((score(b) - score(a)) || a.name.localeCompare(b.name)));
    $("#rnote").textContent = list.length
      ? (state.drink === "any" ? `${list.length} independent ${list.length===1?"shop":"shops"}. ` : `${list.length} ${list.length===1?"shop makes":"shops make"} it. Source named on each shop. `) + (state.me ? (state.drink === "any" && !state.dist ? `Within ${NEAR} miles, closest first.` : "Closest first.") : origin() ? `Within ${NEAR} miles of ${state.city}, closest first.` : (gFail ? "Ratings could not load here; listed A to Z." : "Best rated first, weighted by number of Google reviews."))
      : "";
    // Few shops list a flat white by name; show lattes nearby as a separate, labeled section (never counted as flat whites).
    const lattes = state.drink === "flat-white" ? D.shops.filter(s => s.drinks.includes("latte") && !s.drinks.includes("flat-white") && inArea(s))
      .sort((a,b) => origin() ? ((miles(a) ?? 1e9) - (miles(b) ?? 1e9)) : a.name.localeCompare(b.name)).slice(0, 12) : [];
    const latteSec = lattes.length ? `<div class="more"><h3 class="serif">Lattes nearby</h3><p class="meta">These menus list a latte but not a flat white by name. Ask the barista.</p><ul>${lattes.map(s=>`<li><b>${esc(s.name)}</b> <span class="meta">${esc([s.neighborhood,s.city].filter(Boolean).filter((v,k,a)=>a.indexOf(v)===k).join(", "))}${miles(s)!==null?" · "+miles(s).toFixed(1)+" mi":""}</span> <a href="${esc(s.menu_url||s.website)}" target="_blank" rel="noopener">Menu</a></li>`).join("")}</ul></div>` : "";
    const unchecked = state.drink === "any" ? [] : D.shops.filter(s => !s.drinks.length && inArea(s));
    const more = unchecked.length ? `<div class="more"><h3 class="serif">Also in ${where}, menu not online yet</h3><p class="meta">These shops don't post their drinks online, so we can't confirm ${label.toLowerCase()} yet.</p><ul>${unchecked.map(s=>`<li><b>${esc(s.name)}</b> <span class="meta">${esc([s.neighborhood,s.city].filter(Boolean).filter((v,k,a)=>a.indexOf(v)===k).join(", "))}</span> <a href="${esc(s.website)}" target="_blank" rel="noopener">Website</a></li>`).join("")}</ul></div>` : "";
    const need = list.map(s => s.place).filter(p => p && !(p in G));
    if (D.api && need.length && !gFail) {
      need.forEach(p => G[p] = G[p] || null);
      for (let k = 0; k < need.length; k += 24) {
        fetch(D.api, {method:"POST", headers:{"content-type":"application/json"}, body: JSON.stringify({mode:"details", ids: need.slice(k, k+24)})})
          .then(r => r.json()).then(d => { Object.assign(G, d.places || {}); render(); }).catch(() => { if (!gFail) { gFail = true; render(); } });
      }
    }
    window.FYRlist = {list, origin: origin(), label, near: state.me ? "you" : (state.city !== "all" ? state.city : null), drink: state.drink};
    if (window.FYRmap) window.FYRmap.update();
    if (!list.length){
      $("#grid").innerHTML = `<div class="empty"><h3 class="serif">No ${label.toLowerCase()} ${where.startsWith("near ")?"within "+state.dist+" miles"+(state.place?" of "+state.place:""):(CENTER[state.city]?"within "+NEAR+" miles of "+where:"in "+where)} yet.</h3><p class="meta">Try a wider distance, all of metro Atlanta, or another drink.</p></div>` + latteSec + more;
      return;
    }
    $("#grid").innerHTML = list.map((s,i) => {
      const r = s.roast ? D.roasts[s.roast] : null;
      const any = state.drink === "any";
      const others = s.drinks.filter(d => d !== state.drink).map(d => D.drinks.find(x=>x.id===d).label);
      const dl = D.drinks.find(x=>x.id===state.drink).label;
      return `<article class="card" data-shop="${esc(s.id)}" data-name="${esc(s.name)}" data-drink="${esc(state.drink)}">
        ${(() => { const g = G[s.place] || {}, n = g.photoName, by = g.photoBy ? "Photo: " + g.photoBy + " on Google" : "Photo on Google", ok = n && PH[n];
            return `<div class="ph"${n ? ` data-photo="${esc(n)}" data-by="${esc(by)}"` : ""} style="background-image:url(${ok ? `'${esc(PH[n])}'` : photo(s,state.drink,i)})"><span class="rank">${i+1}</span><span class="stock">${ok ? esc(by) : "Stock photo"}</span></div>`; })()}
        <div class="body">
          <h3>${esc(s.name)}</h3>
          ${miles(s)!==null ? `<div class="dist">${state.me ? (miles(s) < 0.1 ? "Right here" : miles(s).toFixed(1)+" mi away") : (s.city === state.city && miles(s) < 3 ? "In " + esc(state.city) : miles(s).toFixed(1)+" mi from " + esc(state.city))}</div>` : ""}
          <div class="meta">${[s.neighborhood,s.city].filter(Boolean).filter((v,k,a)=>a.indexOf(v)===k).join(", ")}</div>
          ${rt(s) ? `<div class="rate"><b>${rt(s).toFixed(1)}</b> ★ · ${rc(s).toLocaleString()} reviews on <a href="${esc(G[s.place].maps)}" target="_blank" rel="noopener">Google</a></div>` : (D.hasRatings && !gFail && G[s.place] === null ? `<div class="rate meta">Loading rating...</div>` : "")}
          ${r ? `<div class="roast"><span class="dot" style="background:${r.color}"></span>${r.label} roast</div>` : ""}
          ${s.roastsOwn ? `<div class="own">Roasts its own coffee</div>` : ""}
          ${any ? `<div class="served">${s.drinks.length ? others.slice(0,6).join(", ") : "Menu not online yet"}</div>` : `<div class="served"><em>${dl}</em>${(s.brew_methods||[]).length && state.drink==="pour-over" ? " ("+s.brew_methods.join(", ")+")" : ""}${others.length ? ", also "+others.slice(0,4).join(", ").toLowerCase() : ""}</div>`}
          ${!s.roastsOwn && (window.FYRpoured||{})[s.id] ? `<p class="meta" style="margin:2px 0 0">Coffee: ${esc(window.FYRpoured[s.id])}</p>` : ""}
          ${any ? (s.drinks.length ? `<p class="meta" style="margin:2px 0 0">Source: ${(s.srcMaps||[]).length === s.drinks.length ? "their Google Maps menu · checked " + (s.mapsChecked || s.checkedLabel) : `<a href="${esc(s.menu_url||s.website)}" target="_blank" rel="noopener">their own menu</a>${(s.srcMaps||[]).length ? " and Google Maps" : ""} · checked ${s.checkedLabel}`}</p>` : `<p class="meta" style="margin:2px 0 0"><a href="${esc(s.website)}" target="_blank" rel="noopener">Website</a></p>`) : `<p class="meta" style="margin:2px 0 0">${(s.srcMaps||[]).includes(state.drink) ? `Source: their Google Maps menu · checked ${s.mapsChecked || s.checkedLabel}` : `Source: <a href="${esc(s.menu_url||s.website)}" target="_blank" rel="noopener">their own menu</a> · checked ${s.checkedLabel}`}</p>`}
          <div class="fn" data-fn="${esc(s.id)}"></div>
          ${any ? "" : `<div class="still">Still serving ${dl.toLowerCase()}? <button type="button" data-v="yes">Yes</button><button type="button" data-v="no">No</button></div>`}
        </div></article>`;
    }).join("") + latteSec + more;
    document.querySelectorAll("#grid [data-photo]").forEach(el => { const n = el.dataset.photo; if (PH[n] === undefined) (io ? io.observe(el) : loadPhoto(n)); });
  }

  function submit(input){
    const p = parse(input.value);
    const un = (input.value.toLowerCase().match(/cortadito|cafecito|colada|cafe con leche|caf\u00e9 con leche/) || [])[0];
    if (un && !p.drink) {
      // Not tracked as its own drink yet, and never mapped to a cortado or latte.
      show("results"); chips(); $("#rtitle").textContent = "No " + un + " listings yet"; $("#rnote").textContent = "";
      $("#grid").hidden = false; $("#mapbox").hidden = true;
      $("#grid").innerHTML = `<div class="empty"><h3 class="serif">We don't list ${esc(un)}s yet.</h3><p class="meta">It's its own drink, so we don't count it as a cortado or a latte. Try espresso, cortado or latte, or tell us in Field notes which shop makes one.</p></div>`;
      return;
    }
    if (p.drink) state.drink = p.drink;
    else if (p.city || /\b3\d{4}\b|near me|nearby|close to me|coffee/.test(input.value.toLowerCase())) state.drink = "any";
    const zip = (input.value.match(/\b(3\d{4})\b/) || [])[1];
    if (zip) {
      // ZIP code: free lookup (zippopotam.us), then search around it.
      fetch("https://api.zippopotam.us/us/" + zip).then(r => r.ok ? r.json() : null).then(d => {
        const pl = d && d.places && d.places[0];
        if (!pl) { $("#rnote").textContent = "We couldn't find ZIP " + zip + ". Try a town name."; go(); return; }
        state.me = {lat: +pl.latitude, lng: +pl.longitude}; state.place = zip + " (" + pl["place name"] + ")"; state.city = "all"; state.dist = 0; $("#dist").value = "0"; go();
      }).catch(() => { $("#rnote").textContent = "ZIP lookup isn't available right now. Try a town name."; go(); });
      return;
    }
    if (/near me|nearby|close to me/.test(input.value.toLowerCase())) { locate(input.id === "q" ? $("#nearMe") : $("#nearMe2")); return; }
    if (p.city) { state.city = p.city; state.me = null; state.place = null; } else if (!state.me) state.city = "all";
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
      state.me = {lat: p.coords.latitude, lng: p.coords.longitude}; state.place = null; state.city = "all"; state.dist = 0; $("#dist").value = "0";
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
  $("#city").addEventListener("change", e => { state.city = e.target.value || "all"; if (state.city !== "all") { state.me = null; state.place = null; } render(); });
  $("#grid").addEventListener("click", e => {
    const b = e.target.closest(".still button"); if (!b) return;
    b.parentElement.querySelectorAll("button").forEach(x => x.classList.remove("on"));
    b.classList.add("on");
    b.parentElement.firstChild.textContent = "Thanks. ";
    const c = b.closest(".card"); if (c && window.FYRnotes) window.FYRnotes.vote(c.dataset.shop, c.dataset.name, c.dataset.drink, b.dataset.v);
  });
  chips();
})();
