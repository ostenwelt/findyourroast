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
  const state = {drink: "pour-over", city: "all", me: null, dist: 0, focus: null, own: false, notice: "", q: null};
  const plural = {"pour-over":"Pour-overs","espresso":"Espresso","cortado":"Cortados","cappuccino":"Cappuccinos","latte":"Lattes","flat-white":"Flat whites","cold-brew":"Cold brew","drip":"Drip coffee","decaf":"Decaf","any":"Coffee shops"};

  // Town centers (approximate) so a town search also shows shops nearby, not only that exact town.
  const CENTER = {"Atlanta":[33.749,-84.388],"Ball Ground":[34.338,-84.377],"Dawsonville":[34.421,-84.119],"Gainesville":[34.298,-83.824],"Hoschton":[34.096,-83.761],"Loganville":[33.839,-83.901],"Stonecrest":[33.708,-84.135],"Acworth":[34.066,-84.678],"Alpharetta":[34.075,-84.294],"Austell":[33.813,-84.634],"Avondale Estates":[33.771,-84.267],"Braselton":[34.109,-83.762],"Brookhaven":[33.866,-84.337],"Buford":[34.121,-84.004],"Canton":[34.237,-84.491],"Carrollton":[33.58,-85.077],"Cartersville":[34.165,-84.8],"Chamblee":[33.892,-84.299],"Clarkston":[33.81,-84.24],"College Park":[33.653,-84.449],"Conyers":[33.668,-84.018],"Covington":[33.597,-83.86],"Cumming":[34.207,-84.14],"Dacula":[33.989,-83.898],"Dallas":[33.924,-84.841],"Decatur":[33.775,-84.296],"Doraville":[33.898,-84.283],"Douglasville":[33.751,-84.747],"Duluth":[34.003,-84.145],"Dunwoody":[33.946,-84.334],"East Point":[33.68,-84.439],"Emerson":[34.127,-84.755],"Fairburn":[33.567,-84.581],"Fayetteville":[33.449,-84.455],"Grayson":[33.894,-83.956],"Hampton":[33.387,-84.283],"Hapeville":[33.66,-84.41],"Hiram":[33.876,-84.762],"Holly Springs":[34.174,-84.501],"Johns Creek":[34.029,-84.199],"Jonesboro":[33.522,-84.354],"Kennesaw":[34.023,-84.616],"Lawrenceville":[33.956,-83.988],"Lilburn":[33.89,-84.143],"Mableton":[33.819,-84.582],"Marietta":[33.953,-84.55],"McDonough":[33.447,-84.147],"Milton":[34.132,-84.301],"Morrow":[33.583,-84.339],"Newnan":[33.381,-84.8],"Norcross":[33.941,-84.214],"Peachtree City":[33.397,-84.596],"Peachtree Corners":[33.97,-84.221],"Powder Springs":[33.86,-84.684],"Roswell":[34.023,-84.362],"Sandy Springs":[33.924,-84.379],"Senoia":[33.302,-84.554],"Smyrna":[33.884,-84.514],"Snellville":[33.857,-84.02],"Stockbridge":[33.544,-84.234],"Stone Mountain":[33.808,-84.17],"Sugar Hill":[34.106,-84.034],"Suwanee":[34.051,-84.071],"Tucker":[33.855,-84.217],"Tyrone":[33.471,-84.597],"Union City":[33.587,-84.542],"Villa Rica":[33.732,-84.919],"Vinings":[33.865,-84.468],"Woodstock":[34.101,-84.519]};
  const NEAR = 10; // miles around a town center
  D.cities = [...new Set([...D.cities, ...Object.keys(CENTER)])].sort((a,b) => (a !== "Atlanta") - (b !== "Atlanta") || a.localeCompare(b));
  const origin = () => state.me || (state.city !== "all" && CENTER[state.city] ? {lat: CENTER[state.city][0], lng: CENTER[state.city][1]} : null);
  // Weighted rating: a 5.0 from 9 reviews should not beat a 4.7 from 600.
  const M = 60, C = 4.3;
  const miles = s => { const o = origin(); return o && s.lat ? hav(o, s) : null; };
  const inArea = s => state.city === "all" || s.city === state.city || (!state.me && CENTER[state.city] && miles(s) !== null && miles(s) <= NEAR);
  const rt = s => (G[s.place]||{}).rating, rc = s => (G[s.place]||{}).reviews;
  const score = s => rt(s) ? (rc(s)/(rc(s)+M))*rt(s) + (M/(rc(s)+M))*C : 0;

  // ---------- Search: drinks, towns, neighborhoods, ZIPs, addresses, landmarks, shop names, roasters, typos ----------
  const norm = v => String(v||"").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/['’`]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
  const toks = v => norm(v).split(" ").filter(Boolean);
  function lev(a, b){ if (Math.abs(a.length - b.length) > 2) return 9; const d = [...Array(b.length + 1).keys()];
    for (let i = 1; i <= a.length; i++) { let p = d[0]; d[0] = i; for (let j = 1; j <= b.length; j++) { const t = d[j]; d[j] = Math.min(d[j] + 1, d[j-1] + 1, p + (a[i-1] === b[j-1] ? 0 : 1)); p = t; } }
    return d[b.length]; }
  const sing = w => w.length > 4 && /[^s]s$/.test(w) ? w.slice(0, -1) : w;
  // Same word, allowing plurals and small typos on longer words ("woodstok", "capuccino", "expresso").
  const same = (q, w) => { if (q === w || sing(q) === sing(w)) return true; const n = Math.min(q.length, w.length); return n >= 5 && q[0] === w[0] && lev(q, w) <= (n >= 8 ? 2 : 1); };
  function seq(qt, used, ph){ outer: for (let i = 0; i + ph.length <= qt.length; i++) { for (let k = 0; k < ph.length; k++) if (used[i+k] || !same(qt[i+k], ph[k])) continue outer; return i; } return -1; }
  const take = (used, i, n) => { for (let k = 0; k < n; k++) used[i+k] = true; };
  const FILL = new Set("a an the in at on near by around for to of from me my i im id want need looking look find get good best great top nice some any coffee coffees cup cups shop shops place places spot spots cafe cafes caffe where wheres whats what is are with and or please specialty local independent indie third wave area ga georgia today tonight closest nearest close nearby hot iced there here who which that makes make serves serve serving can should get bean beans".split(" "));
  const EXTRA = {"espresso": ["expresso"], "cold-brew": ["coldbrew"], "pour-over": ["hand poured", "brewed by hand"]};
  const DRINKW = D.drinks.filter(d => d.id !== "any").flatMap(d => [...d.words, ...(EXTRA[d.id] || [])].map(w => ({id: d.id, ph: toks(w)}))).sort((a, b) => b.ph.length - a.ph.length);
  // Drinks we don't list by name. Never mapped to a cortado or a latte.
  const STRICT = ["cafe con leche", "cortadito", "cafecito", "colada"];
  const UNL = [["cafe con leche","cafe con leche"],["cortadito","cortaditos"],["cafecito","cafecitos"],["colada","coladas"],["dirty chai","dirty chai"],["chai latte","chai lattes"],["matcha latte","matcha lattes"],["london fog","London fogs"],["americano","americanos"],["macchiato","macchiatos"],["mocha","mochas"],["hot chocolate","hot chocolate"],["affogato","affogatos"],["red eye","red eyes"],["breve","breves"],["nitro","nitro cold brew"],["chai","chai"],["matcha","matcha"],["tea","tea"]]
    .map(([w, p]) => ({ph: toks(w), p, strict: STRICT.includes(w)})).sort((a, b) => b.ph.length - a.ph.length);
  const FEAT = [["wi fi","wifi"],["wifi","wifi"],["internet","wifi"],["laptop","laptop space"],["study","study space"],["work from","work space"],["remote work","work space"],["outlets","outlets"],["open now","opening hours"],["open late","opening hours"],["open early","opening hours"],["hours","opening hours"],["open","opening hours"],["patio","patios"],["outdoor","outdoor seating"],["dog friendly","dog-friendly spots"],["dogs","dog-friendly spots"],["dog","dog-friendly spots"],["parking","parking"],["oat milk","milk options"],["almond milk","milk options"],["oat","milk options"],["dairy free","milk options"],["vegan","food menus"],["gluten free","food menus"],["breakfast","food menus"],["brunch","food menus"],["food","food menus"],["pastries","food menus"],["pastry","food menus"],["drive thru","drive-thrus"],["drive through","drive-thrus"],["kid friendly","kid-friendly spots"],["quiet","noise levels"],["cheap","prices"],["price","prices"]]
    .map(([w, what]) => ({ph: toks(w), what})).sort((a, b) => b.ph.length - a.ph.length);
  const OWNW = ["roasts its own","roast their own","roasts their own","roasts own","roast own","roasted in house","in house roasted","house roasted","roasted on site","roasts on site","roast on site","own roast","roastery","roasteries","roaster","roasters","micro roaster","local roaster"].map(toks).sort((a, b) => b.length - a.length);
  const CHAINS = [["starbucks","Starbucks"],["dunkin","Dunkin'"],["dunkin donuts","Dunkin'"],["caribou","Caribou"],["dutch bros","Dutch Bros"],["7 brew","7 Brew"],["seven brew","7 Brew"],["scooters","Scooter's"],["tim hortons","Tim Hortons"],["peets","Peet's"],["mcdonalds","McDonald's"],["mccafe","McDonald's"],["panera","Panera"],["biggby","Biggby"],["ziggis","Ziggi's"],["black rifle","Black Rifle"],["costa","Costa"],["krispy kreme","Krispy Kreme"],["jittery joes","Jittery Joe's"],["jittery joe","Jittery Joe's"]]
    .map(([w, n]) => ({ph: toks(w), n})).sort((a, b) => b.ph.length - a.ph.length);
  const hav = (a, b) => { const R=3958.8, t=x=>x*Math.PI/180, dLa=t(b.lat-a.lat), dLo=t(b.lng-a.lng); const h=Math.sin(dLa/2)**2+Math.cos(t(a.lat))*Math.cos(t(b.lat))*Math.sin(dLo/2)**2; return 2*R*Math.asin(Math.sqrt(h)); };
  // Neighborhood centers from the shops in them (only tight ones, so "Downtown" in two towns never confuses).
  const HOOD = {};
  { const g = {}; D.shops.forEach(s => { if (s.neighborhood && s.lat && !D.cities.includes(s.neighborhood)) (g[s.neighborhood] = g[s.neighborhood] || []).push(s); });
    Object.entries(g).forEach(([n, l]) => { const c = {lat: l.reduce((a, s) => a + s.lat, 0) / l.length, lng: l.reduce((a, s) => a + s.lng, 0) / l.length}; if (l.every(s => hav(c, s) <= 3)) HOOD[n] = c; }); }
  const PLACES = [...D.cities.map(c => ({ph: toks(c), city: c})), ...Object.keys(HOOD).map(n => ({ph: toks(n), hood: n}))];
  [["atl","Atlanta"],["hotlanta","Atlanta"],["l5p","Little Five Points"],["o4w","Old Fourth Ward"],["vahi","Virginia-Highland"],["va hi","Virginia-Highland"],["virginia highlands","Virginia-Highland"],["eav","East Atlanta Village"],["poncey highlands","Poncey-Highland"]]
    .forEach(([a, n]) => { if (D.cities.includes(n)) PLACES.push({ph: toks(a), city: n}); else if (HOOD[n]) PLACES.push({ph: toks(a), hood: n}); });
  PLACES.sort((a, b) => b.ph.length - a.ph.length);
  // Shop names: the distinctive words count; "coffee", "cafe", town and drink words don't.
  const GEN = new Set("the and co company coffee coffees cafe caffe roasters roaster roasting roastery roast roasts bar house shop espresso llc inc of at by on a n bakery".split(" "));
  const COMMON = new Set("blue read because therapy impact patience harbor stereo ash portrait provision circa fellows snobs bean beans brew brews grind grounds java joe mug cup".split(" "));
  const WEAKW = new Set([...PLACES.flatMap(p => p.ph), ...DRINKW.flatMap(d => d.ph), ...UNL.flatMap(u => u.ph)]);
  const weak = w => GEN.has(w) || FILL.has(w) || WEAKW.has(w) || w.length < 3;
  const PLW = [...new Set(PLACES.flatMap(p => p.ph))];
  const weakQ = q => weak(q) || PLW.some(w => same(q, w)); // a town typo is a town, not a shop
  const sameShop = (q, w) => same(q, w) || (Math.min(q.length, w.length) >= 7 && q[0] === w[0] && lev(q, w) <= 2);
  const SHOPI = D.shops.map(s => { const t = toks(s.name.replace(/\(.*?\)/g, " ")); const strong = [...new Set(t.filter(w => !weak(w)))];
    return {s, t, all: toks(s.name), strong: strong.length === 1 && COMMON.has(strong[0]) ? [] : strong, full: t.filter(w => !["the","co","company","llc","inc"].includes(w))}; });
    function findShops(qt, used, partial){
    let best = 0, hits = [];
    for (const e of SHOPI) {
      let sc = 0, pos = [];
      const fi = e.full.length >= 2 && e.full.some(w => !GEN.has(w)) ? seq(qt, used, e.full) : -1;
      // written as one word or split ("parkgrounds", "park grounds")
      let ji = -1, jn = 0; for (let i = 0; i < qt.length && ji < 0; i++) for (let n = 1; n <= 3 && i + n <= qt.length; n++) { if (qt.slice(i, i + n).some((_, k) => used[i + k])) break; const j = qt.slice(i, i + n).join(""); if (j.length >= 6 && (n > 1 || e.t.length > 1) && (j === e.t.join("") || (n > 1 && e.t.includes(j)))) { ji = i; jn = n; break; } }
      if (fi >= 0) { sc = 10 + e.full.length; pos = e.full.map((_, k) => fi + k); }
      else if (ji >= 0) { sc = 10 + jn; pos = [...Array(jn).keys()].map(k => ji + k); }
      else if (e.strong.length) {
        const got = [];
        for (const w of e.strong) { const j = qt.findIndex((q, j) => !used[j] && !got.includes(j) && (q === w || sing(q) === sing(w) || (!weakQ(q) && (sameShop(q, w) || (q.length >= 4 && j === qt.length - 1 && w.startsWith(q)))))); if (j >= 0) got.push(j); }
        // more of the shop's full name typed = better ("inman perk" over "Marietta Perks", "summit roswell" over other Summits)
        const extra = qt.filter((q, j) => !used[j] && !got.includes(j) && e.all.some(w => q === w || sing(q) === sing(w))).length;
        if (got.length === e.strong.length) sc = 5 + got.length + extra * 0.1;
        else if (partial && got.some(j => qt[j].length >= 5)) sc = got.length / e.strong.length;
        pos = got;
      }
      if (!sc) continue;
      if (sc > best + 1e-9) { best = sc; hits = [{e, pos}]; } else if (Math.abs(sc - best) < 1e-9) hits.push({e, pos});
    }
    hits.forEach(h => { h.pos.forEach(j => used[j] = true); for (let grow = true; grow; ) { grow = false; for (let j = 0; j < qt.length; j++) if (!used[j] && (used[j-1] || used[j+1]) && h.e.t.some(w => same(qt[j], w))) { used[j] = true; grow = true; } } });
    return hits.map(h => h.e.s);
  }
  // Roasters, only as confirmed on each shop's own site or menu (poured.json).
  function findRoaster(qt, used){
    const by = {};
    Object.entries(window.FYRpoured || {}).forEach(([id, r]) => { const name = r.replace(/ and others$/, "").replace(/\s*\(.*?\)/, "");
      const strong = toks(name).filter(w => !GEN.has(w) && !FILL.has(w) && !["others","own","lab","roasting"].includes(w)); if (!strong.length) return;
      const k = strong.join(" "); (by[k] = by[k] || {name, strong, ids: []}).ids.push(id); });
    let best = null;
    for (const r of Object.values(by)) { const pos = r.strong.map(w => qt.findIndex((q, j) => !used[j] && same(q, w))); if (pos.every(j => j >= 0) && (!best || r.strong.length > best.strong.length)) best = {...r, pos}; }
    return best;
  }
  function understand(raw){
    const qt = toks(raw), used = qt.map(() => false), r = {};
    const used0 = used.slice();
    r.shops = findShops(qt, used, false);
    r.roaster = findRoaster(qt, used0);
    if (r.roaster) r.roaster.pos.forEach(j => used[j] = true);
    const first = (list, key) => { for (const x of list) { const ph = x.ph || x, i = seq(qt, used, ph); if (i >= 0) { take(used, i, ph.length); return x; } } return null; };
    r.chain = first(CHAINS);
    r.place = first(PLACES);
    r.unl = first(UNL);
    r.drink = (first(DRINKW) || {}).id || null;
    r.own = !!first(OWNW);
    r.feats = []; for (let f; (f = first(FEAT)); ) if (!r.feats.includes(f.what)) r.feats.push(f.what);
    if (!r.shops.length && !r.roaster) r.shops = findShops(qt, used, true);
    r.left = qt.filter((w, j) => !used[j] && !FILL.has(w) && !/^\d+$/.test(w));
    return r;
  }
  window.FYRunderstand = understand;
  // Landmarks and street addresses: free OpenStreetMap lookup, metro Atlanta only. Only the search words are sent.
  const geocode = q => fetch("https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=us&bounded=1&viewbox=-85.3,34.7,-83.5,33.1&q=" + encodeURIComponent(q))
    .then(r => r.ok ? r.json() : []).then(a => a && a[0] ? {lat: +a[0].lat, lng: +a[0].lon, name: a[0].name || a[0].display_name.split(",")[0]} : null).catch(() => null);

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
  function go(){ render(); show("results"); const w = state.city==="all"?(state.place?` near ${state.place.split(" (")[0]}`:""):` in ${state.city}`; $("#q2").value = state.q || (state.drink==="any" ? "coffee" : D.drinks.find(d=>d.id===state.drink).label.toLowerCase())+w; }
  const fresh = () => { state.focus = null; state.q = null; state.notice = ""; };
  function citySelect(){
    $("#city").innerHTML = `<option value="all">All metro Atlanta</option>` + D.cities.map(c =>
      `<option${c===state.city?" selected":""}>${c}</option>`).join("");
    if (state.city === "all") $("#city").value = "all";
  }

  function photo(shop, drink, i){
    const list = D.photoFor[drink] || D.photoFor._;
    return `photos/${list[(i + shop.id.length) % list.length]}.jpg`;
  }

  const place = s => [s.neighborhood, s.city].filter(Boolean).filter((v, k, a) => a.indexOf(v) === k).join(", ");
  const want = list => {
    const need = list.map(s => s.place).filter(p => p && !(p in G));
    if (!D.api || !need.length || gFail) return;
    need.forEach(p => G[p] = G[p] || null);
    for (let k = 0; k < need.length; k += 24) {
      fetch(D.api, {method:"POST", headers:{"content-type":"application/json"}, body: JSON.stringify({mode:"details", ids: need.slice(k, k+24)})})
        .then(r => r.json()).then(d => { Object.assign(G, d.places || {}); render(); }).catch(() => { if (!gFail) { gFail = true; render(); } });
    }
  };
  // One shop card. o.mode: a drink id or "any"; o.from: {lat,lng,name} for the distance line; o.ask: say whether the searched drink is on the menu.
  function card(s, i, o){
    const r = s.roast ? D.roasts[s.roast] : null, any = o.mode === "any";
    const lab = id => D.drinks.find(x => x.id === id).label;
    const others = s.drinks.filter(d => any || d !== o.mode).map(lab);
    const dl = any ? "" : lab(o.mode), ask = o.ask && state.drink !== "any" ? lab(state.drink) : null;
    const m = o.from ? (s.lat ? hav(o.from, s) : null) : miles(s);
    const dist = m === null ? "" : o.from ? (m < 0.1 ? "Right here" : m.toFixed(1) + " mi from " + esc(o.from.name)) : state.me ? (m < 0.1 ? "Right here" : m.toFixed(1)+" mi away") : (s.city === state.city && m < 3 ? "In " + esc(state.city) : m.toFixed(1)+" mi from " + esc(state.city));
    const g = G[s.place] || {}, n = g.photoName, by = g.photoBy ? "Photo: " + g.photoBy + " on Google" : "Photo on Google", ok = n && PH[n];
    return `<article class="card" data-shop="${esc(s.id)}" data-name="${esc(s.name)}" data-drink="${esc(o.mode)}">
      <div class="ph"${n ? ` data-photo="${esc(n)}" data-by="${esc(by)}"` : ""} style="background-image:url(${ok ? `'${esc(PH[n])}'` : photo(s, any ? (ask ? state.drink : "_") : o.mode, i)})"><span class="rank">${i+1}</span><span class="stock">${ok ? esc(by) : "Stock photo"}</span></div>
      <div class="body">
        <h3>${esc(s.name)}</h3>
        ${dist ? `<div class="dist">${dist}</div>` : ""}
        <div class="meta">${esc(place(s))}</div>
        ${rt(s) ? `<div class="rate"><b>${rt(s).toFixed(1)}</b> ★ · ${rc(s).toLocaleString()} reviews on <a href="${esc(G[s.place].maps)}" target="_blank" rel="noopener">Google</a></div>` : (D.hasRatings && !gFail && G[s.place] === null ? `<div class="rate meta">Loading rating...</div>` : "")}
        ${r ? `<div class="roast"><span class="dot" style="background:${r.color}"></span>${r.label} roast</div>` : ""}
        ${s.roastsOwn ? `<div class="own">Roasts its own coffee</div>` : ""}
        ${ask ? `<div class="served">${s.drinks.length ? (s.drinks.includes(state.drink) ? `<em>${ask}</em> is on their menu` : `No ${ask.toLowerCase()} on their menu`) : "Menu not online yet"}</div>` : ""}
        ${any ? `<div class="served">${s.drinks.length ? (ask ? "Menu: " : "") + others.slice(0,6).join(", ") : (ask ? "" : "Menu not online yet")}</div>` : `<div class="served"><em>${dl}</em>${(s.brew_methods||[]).length && o.mode==="pour-over" ? " ("+s.brew_methods.join(", ")+")" : ""}${others.length ? ", also "+others.slice(0,4).join(", ").toLowerCase() : ""}</div>`}
        ${!s.roastsOwn && (window.FYRpoured||{})[s.id] ? `<p class="meta" style="margin:2px 0 0">Coffee: ${esc(window.FYRpoured[s.id])}</p>` : ""}
        ${any ? (s.drinks.length ? `<p class="meta" style="margin:2px 0 0">Source: ${(s.srcMaps||[]).length === s.drinks.length ? "their Google Maps menu · checked " + (s.mapsChecked || s.checkedLabel) : `<a href="${esc(s.menu_url||s.website)}" target="_blank" rel="noopener">their own menu</a>${(s.srcMaps||[]).length ? " and Google Maps" : ""} · checked ${s.checkedLabel}`}</p>` : `<p class="meta" style="margin:2px 0 0"><a href="${esc(s.website)}" target="_blank" rel="noopener">Website</a></p>`) : `<p class="meta" style="margin:2px 0 0">${(s.srcMaps||[]).includes(o.mode) ? `Source: their Google Maps menu · checked ${s.mapsChecked || s.checkedLabel}` : `Source: <a href="${esc(s.menu_url||s.website)}" target="_blank" rel="noopener">their own menu</a> · checked ${s.checkedLabel}`}</p>`}
        <div class="fn" data-fn="${esc(s.id)}"></div>
        ${any ? "" : `<div class="still">Still serving ${dl.toLowerCase()}? <button type="button" data-v="yes">Yes</button><button type="button" data-v="no">No</button></div>`}
      </div></article>`;
  }
  const photosIn = () => document.querySelectorAll("#grid [data-photo]").forEach(el => { const n = el.dataset.photo; if (PH[n] === undefined) (io ? io.observe(el) : loadPhoto(n)); });
  const noteHTML = t => (state.notice ? `<b>${esc(state.notice)}</b> ` : "") + esc(t) + (state.own && !state.focus ? ` <a href="#" id="ownOff">Show all shops</a>` : "");

  function renderFocus(){
    const F = state.focus, all = F.groups.flatMap(g => g.list);
    $("#rtitle").textContent = F.title;
    $("#rnote").innerHTML = noteHTML(F.note || "");
    want(all);
    window.FYRlist = {list: all, origin: F.origin || null, label: plural[state.drink], near: null, drink: state.drink};
    if (window.FYRmap) window.FYRmap.update();
    let n = 0;
    $("#grid").innerHTML = F.groups.filter(g => g.list.length || g.empty).map(g =>
      (g.h ? `<div class="more ghead"><h3 class="serif">${esc(g.h)}</h3>${g.sub ? `<p class="meta">${esc(g.sub)}</p>` : ""}</div>` : "") +
      (g.list.length ? g.list.map(s => card(s, n++, g)).join("") : `<div class="empty"><p class="meta">${esc(g.empty)}</p></div>`)).join("");
    photosIn();
  }

  function render(){
    chips(); citySelect();
    $("#distWrap").hidden = !state.me; $("#nearMe2").classList.toggle("on", !!state.me && !state.place);
    if (state.focus) return renderFocus();
    const where = state.me && state.city === "all" ? (state.place ? "near " + state.place : "near you") : (state.city === "all" ? "metro Atlanta" : state.city);
    const label = state.own ? (state.drink === "any" ? "Shops that roast their own" : plural[state.drink] + " at shops that roast their own") : plural[state.drink];
    $("#rtitle").textContent = where.startsWith("near ") ? `${label} ${where}` : (state.city !== "all" && CENTER[state.city] ? `${label} in and near ${where}` : `${label} in ${where}`);
    const list = D.shops
      .filter(s => (state.drink === "any" || s.drinks.includes(state.drink)) && (!state.own || s.roastsOwn) && inArea(s))
      .filter(s => !state.me || (state.dist ? (miles(s) !== null && miles(s) <= state.dist) : (state.drink !== "any" || (miles(s) !== null && miles(s) <= NEAR))))
      .sort((a,b) => origin() ? ((miles(a) ?? 1e9) - (miles(b) ?? 1e9)) : ((score(b) - score(a)) || a.name.localeCompare(b.name)));
    $("#rnote").innerHTML = noteHTML(list.length
      ? (state.drink === "any" ? `${list.length} independent ${list.length===1?"shop":"shops"}. ` : `${list.length} ${list.length===1?"shop makes":"shops make"} it. Source named on each shop. `) + (state.me ? (state.drink === "any" && !state.dist ? `Within ${NEAR} miles, closest first.` : "Closest first.") : origin() ? `Within ${NEAR} miles of ${state.city}, closest first.` : (gFail ? "Ratings could not load here; listed A to Z." : "Best rated first, weighted by number of Google reviews."))
      : "");
    // Few shops list a flat white by name; show lattes nearby as a separate, labeled section (never counted as flat whites).
    const lattes = state.drink === "flat-white" ? D.shops.filter(s => s.drinks.includes("latte") && !s.drinks.includes("flat-white") && (!state.own || s.roastsOwn) && inArea(s))
      .sort((a,b) => origin() ? ((miles(a) ?? 1e9) - (miles(b) ?? 1e9)) : a.name.localeCompare(b.name)).slice(0, 12) : [];
    const latteSec = lattes.length ? `<div class="more"><h3 class="serif">Lattes nearby</h3><p class="meta">These menus list a latte but not a flat white by name. Ask the barista.</p><ul>${lattes.map(s=>`<li><b>${esc(s.name)}</b> <span class="meta">${esc(place(s))}${miles(s)!==null?" · "+miles(s).toFixed(1)+" mi":""}</span> <a href="${esc(s.menu_url||s.website)}" target="_blank" rel="noopener">Menu</a></li>`).join("")}</ul></div>` : "";
    const unchecked = state.drink === "any" ? [] : D.shops.filter(s => !s.drinks.length && (!state.own || s.roastsOwn) && inArea(s));
    const more = unchecked.length ? `<div class="more"><h3 class="serif">Also in ${esc(where)}, menu not online yet</h3><p class="meta">These shops don't post their drinks online, so we can't confirm ${plural[state.drink].toLowerCase()} yet.</p><ul>${unchecked.map(s=>`<li><b>${esc(s.name)}</b> <span class="meta">${esc(place(s))}</span> <a href="${esc(s.website)}" target="_blank" rel="noopener">Website</a></li>`).join("")}</ul></div>` : "";
    want(list);
    window.FYRlist = {list, origin: origin(), label, near: state.me ? "you" : (state.city !== "all" ? state.city : null), drink: state.drink};
    if (window.FYRmap) window.FYRmap.update();
    if (!list.length){
      $("#grid").innerHTML = `<div class="empty"><h3 class="serif">No ${esc(label.toLowerCase())} ${where.startsWith("near ")?(state.dist?"within "+state.dist+" miles":"")+(state.place?" near "+esc(state.place):" near you"):(CENTER[state.city]?"within "+NEAR+" miles of "+esc(where):"in "+esc(where))} yet.</h3><p class="meta">Try a wider distance, all of metro Atlanta, or another drink.</p></div>` + latteSec + more;
      return;
    }
    $("#grid").innerHTML = list.map((s, i) => card(s, i, {mode: state.drink})).join("") + latteSec + more;
    photosIn();
  }

  // A shop name or a roaster: show that shop (every location), then what's nearby.
  function buildFocus(r, raw){
    const ctx = origin(), ctxName = state.place ? state.place.split(" (")[0] : (state.city !== "all" ? state.city : null);
    const byD = from => (a, b) => from ? ((a.lat ? hav(from, a) : 1e9) - (b.lat ? hav(from, b) : 1e9)) : a.name.localeCompare(b.name);
    let shops = r.shops.slice();
    if (ctx && shops.length > 1) { const near = shops.filter(s => s.lat && hav(ctx, s) <= NEAR); if (near.length) shops = near; }
    shops.sort(byD(ctx));
    const from = ctx ? {...ctx, name: ctxName} : null, groups = [];
    if (shops.length) groups.push({list: shops, mode: "any", ask: true, from});
    if (r.roaster) {
      const poured = D.shops.filter(s => r.roaster.ids.includes(s.id) && !shops.includes(s)).sort(byD(ctx));
      groups.push({h: shops.length ? `Also pouring ${r.roaster.name}` : null, sub: shops.length ? "The roaster is named on each shop's own site or menu." : null, list: poured, mode: "any", ask: true, from});
    }
    const base = shops.find(s => s.lat);
    if (base) {
      const inF = new Set(groups.flatMap(g => g.list)), bfrom = {lat: base.lat, lng: base.lng, name: base.name};
      const near = D.shops.filter(s => !inF.has(s) && s.lat && (state.drink === "any" || s.drinks.includes(state.drink)) && (!state.own || s.roastsOwn) && hav(base, s) <= NEAR).sort(byD(bfrom)).slice(0, 9);
      groups.push({h: `${state.drink === "any" ? "More independent shops" : plural[state.drink]} near ${base.name}`, list: near, mode: state.drink, from: bfrom, empty: `Nothing else within ${NEAR} miles yet.`});
    }
    const words = shops.map(s => s.name.replace(/\s*\(.*?\)/g, "").split(" "));
    let common = []; if (words.length) for (let k = 0; words.every(w => w[k] && w[k] === words[0][k]); k++) common.push(words[0][k]);
    const title = !shops.length ? `Where to drink ${r.roaster.name}${ctxName ? ", closest to " + ctxName : ""}`
      : shops.length === 1 ? shops[0].name : common.length ? `${common.join(" ")}, ${shops.length} locations` : `${shops.length} shops match "${raw}"`;
    const note = !shops.length ? `${groups[0].list.length} ${groups[0].list.length === 1 ? "shop names" : "shops name"} ${r.roaster.name} on their own site or menu.` : "";
    state.focus = {title, groups, note};
  }

  function submit(input){
    const raw = input.value.trim(); if (!raw) { go(); return; }
    const low = raw.toLowerCase(), r = understand(raw);
    state.focus = null; state.own = r.own; state.q = raw;
    state.drink = r.drink || "any";
    const notes = [];
    if (r.unl) notes.push(r.drink ? `We don't list ${r.unl.p} by name, so these list ${plural[r.drink].toLowerCase()}.` : `We don't list ${r.unl.p} yet${r.unl.strict ? ", and we don't count it as a cortado or a latte" : ""}.`);
    if (r.chain) notes.push(`We only list independent shops, so no ${r.chain.n}.`);
    if (r.feats.length) notes.push(`We don't track ${r.feats.slice(0, -1).join(", ")}${r.feats.length > 1 ? " or " : ""}${r.feats[r.feats.length - 1]} yet.`);
    state.notice = notes.join(" ") + (notes.length && !r.drink && !r.shops.length && !r.roaster ? " Here is every independent shop that matches the rest." : notes.length ? " " : "");
    state.notice = state.notice.trim();
    const near = (p, label) => { state.me = {lat: p.lat, lng: p.lng}; state.place = label; state.city = "all"; state.dist = 0; $("#dist").value = "0"; };
    const finish = () => { if (r.shops.length || r.roaster) buildFocus(r, raw); go(); };
    const wait = () => { show("results"); $("#rtitle").textContent = "Searching..."; $("#rnote").textContent = ""; $("#grid").innerHTML = ""; };
    const zip = (raw.match(/\b(3\d{4})\b/) || [])[1];
    if (zip) {
      // ZIP code: free lookup (zippopotam.us), then search around it.
      wait();
      fetch("https://api.zippopotam.us/us/" + zip).then(x => x.ok ? x.json() : null).then(d => {
        const pl = d && d.places && d.places[0];
        if (!pl) { state.notice = "We couldn't find ZIP " + zip + ". Try a town name."; state.city = "all"; state.me = null; finish(); return; }
        near({lat: +pl.latitude, lng: +pl.longitude}, zip + " (" + pl["place name"] + ")"); finish();
      }).catch(() => { state.notice = "ZIP lookup isn't available right now. Try a town name."; finish(); });
      return;
    }
    if (/\b\d{1,6}\s+[a-z0-9.' -]*\b(st|street|rd|road|ave|avenue|blvd|boulevard|dr|drive|pkwy|parkway|hwy|highway|ln|lane|way|ct|court|pl|place|cir|circle|trl|trail|pike|sq|square)\b/i.test(raw)) {
      // Street address: free OpenStreetMap lookup, then search around it.
      wait();
      const addr = raw.replace(/^.*?(?=\b\d{1,6}\s)/, "");
      geocode(addr).then(p => { if (p) near(p, addr.replace(/,?\s*(atlanta|georgia|ga)\b.*$/i, "").trim() || addr); else { state.notice = "We couldn't place that address. Try a town or ZIP."; state.me = null; state.city = r.place && r.place.city || "all"; } finish(); });
      return;
    }
    if (!r.place && /near me|nearby|close to me|around me|closest|nearest/.test(low) && !r.shops.length) { state.place = null; locate(input.id === "q" ? $("#nearMe") : $("#nearMe2"), () => { if (r.roaster) buildFocus(r, raw); }); return; }
    if (r.place && r.place.city) { state.city = r.place.city; state.me = null; state.place = null; finish(); return; }
    if (r.place && r.place.hood) { near(HOOD[r.place.hood], r.place.hood); finish(); return; }
    if (r.shops.length || r.roaster) { state.city = "all"; state.me = null; state.place = null; finish(); return; }
    if (r.left.length) {
      // Something we don't know by name: try it as a landmark (a market, a campus, a park) on OpenStreetMap.
      wait();
      geocode(r.left.join(" ")).then(p => {
        if (p) near(p, p.name);
        else { state.notice = (state.notice ? state.notice + " " : "") + `We couldn't find "${r.left.join(" ")}" among our shops or on the map. Try a drink, a town, a ZIP or a shop name.`; state.city = "all"; state.me = null; state.place = null; }
        finish();
      });
      return;
    }
    if (!state.me) state.city = "all";
    go();
  }
  $("#search").addEventListener("submit", e => { e.preventDefault(); submit($("#q")); });
  $("#search2").addEventListener("submit", e => { e.preventDefault(); submit($("#q2")); });
  const pick = e => { const b = e.target.closest("[data-d]"); if (!b) return; state.drink = b.dataset.d; fresh(); go(); };
  $("#rnote").addEventListener("click", e => { if (e.target.id !== "ownOff") return; e.preventDefault(); state.own = false; state.q = null; state.notice = ""; go(); });
  $("#drinkChips").addEventListener("click", pick);
  $("#drinkChips2").addEventListener("click", pick);
  document.querySelectorAll('a.logo').forEach(l => l.addEventListener("click", e => { e.preventDefault(); if (location.hash) history.pushState("", "", location.pathname); show("home"); }));
  window.FYRrender = () => { if (!$("#rview").hidden) render(); };
  window.FYRsearch = (drink) => { if (drink) state.drink = drink; fresh(); state.own = false; state.city = "all"; state.me = null; if (location.hash) history.pushState("", "", location.pathname); go(); };
  $("#shopsLink").addEventListener("click", e => { e.preventDefault(); show("shops"); });
  function locate(btn, cb){
    const msg = t => { const m = document.getElementById(btn.id === "nearMe" ? "locmsg" : "rnote"); if (m) m.textContent = t; };
    if (!navigator.geolocation) { msg("Your browser can't share location. Type a city instead."); return; }
    btn.textContent = "Finding you...";
    navigator.geolocation.getCurrentPosition(p => {
      state.me = {lat: p.coords.latitude, lng: p.coords.longitude}; state.place = null; state.city = "all"; state.dist = 0; $("#dist").value = "0";
      btn.innerHTML = '<span class="pin"></span>' + (btn.id === "nearMe" ? "Use my location" : "Near me");
      if (cb) cb(); go();
    }, () => {
      btn.innerHTML = '<span class="pin"></span>' + (btn.id === "nearMe" ? "Use my location" : "Near me");
      msg("We couldn't get your location here. Type a city instead, like \"a cortado in Roswell\".");
    }, {timeout: 10000, maximumAge: 600000});
  }
  $("#nearMe").addEventListener("click", e => { fresh(); locate(e.currentTarget); });
  $("#nearMe2").addEventListener("click", e => { fresh(); if (state.me) { state.me = null; render(); } else locate(e.currentTarget); });
  $("#dist").addEventListener("change", e => { state.dist = +e.target.value; render(); });
  $("#city").addEventListener("change", e => { fresh(); state.city = e.target.value || "all"; if (state.city !== "all") { state.me = null; state.place = null; } go(); });
  $("#grid").addEventListener("click", e => {
    const b = e.target.closest(".still button"); if (!b) return;
    b.parentElement.querySelectorAll("button").forEach(x => x.classList.remove("on"));
    b.classList.add("on");
    b.parentElement.firstChild.textContent = "Thanks. ";
    const c = b.closest(".card"); if (c && window.FYRnotes) window.FYRnotes.vote(c.dataset.shop, c.dataset.name, c.dataset.drink, b.dataset.v);
  });
  chips();
})();
