(function(){
  const D = window.FYR;
  const $ = s => document.querySelector(s);
  const esc = v => String(v||"").replace(/[&<>"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
  const G = {}, PH = {}; let gFail = false;
  const io = "IntersectionObserver" in window ? new IntersectionObserver(es => es.forEach(e => { if (!e.isIntersecting) return; io.unobserve(e.target); loadPhoto(e.target.dataset.photo); }), {rootMargin: "200px"}) : null;
  function loadPhoto(n) {
    if (!n || n in PH || !D.api) return; PH[n] = null;
    fetch(D.api, {method:"POST", headers:{"content-type":"application/json"}, body: JSON.stringify({mode:"photo", name:n})})
      .then(r => r.json()).then(d => { PH[n] = d.photo || ""; document.querySelectorAll(`[data-photo="${CSS.escape(n)}"]`).forEach(el => { if (PH[n]) { el.style.backgroundImage = `url("${PH[n]}")`; const st = el.querySelector(".stock"); if (st) st.textContent = el.dataset.by; } }); }).catch(() => {});
  }
  const MET = window.FYRmetros || [], LIVE = MET.filter(m => m.live);
  const state = {drink: "any", city: "all", metro: (LIVE[0] || {}).id || null, me: null, place: null, dist: 10, sort: "near", focus: null, own: false, notice: "", q: null};
  const plural = {"pour-over":"Pour-overs","espresso":"Espresso","cortado":"Cortados","cappuccino":"Cappuccinos","latte":"Lattes","flat-white":"Flat whites","cold-brew":"Cold brew","drip":"Drip coffee","decaf":"Decaf","any":"Coffee shops"};

  // Town centers (approximate) so a town search also shows shops nearby, not only that exact town.
  // Metro areas (metros.js). A town search also shows shops near the town center.
  const inBox = (m, p) => !!p && p.lat >= m.bbox[0] && p.lat <= m.bbox[2] && p.lng >= m.bbox[1] && p.lng <= m.bbox[3];
  const metroAt = p => LIVE.find(m => inBox(m, p)) || null, plannedAt = p => MET.find(m => !m.live && inBox(m, p)) || null;
  const metroById = id => MET.find(m => m.id === id) || null;
  const CENTER = {}, METRO_OF = {};
  const NEAR = () => (MET.find(m => m.id === state.metro) || {}).near || 10; // miles around a town or neighborhood center; dense metros set their own
  LIVE.forEach(m => Object.entries(m.cities).forEach(([c, ll]) => { CENTER[c] = ll; METRO_OF[c] = m.id; }));
  D.shops.forEach(s => { s.metro = s.metro || (s.lat && (metroAt(s) || {}).id) || METRO_OF[s.city] || state.metro; if (s.city && !METRO_OF[s.city]) METRO_OF[s.city] = s.metro; });
  D.cities = LIVE.flatMap(m => [...new Set([...Object.keys(m.cities), ...D.shops.filter(s => s.metro === m.id && s.city).map(s => s.city)])].sort((a, b) => (a !== m.main) - (b !== m.main) || a.localeCompare(b)));
  const mLabel = id => (metroById(id || state.metro) || {label: "our area"}).label;
  // "all:atl" = every shop in that metro; a town name = that town and what's near it.
  const setCity = v => { if (String(v).startsWith("all:")) { state.metro = v.slice(4); state.city = "all"; } else { state.city = v; state.metro = METRO_OF[v] || state.metro; } };
  const cityVal = () => state.city === "all" ? "all:" + state.metro : state.city;
  window.FYRcenter = () => { const m = metroById(state.metro) || LIVE[0]; const c = m && m.cities[m.main]; return c ? {lat: c[0], lng: c[1]} : {lat: 33.85, lng: -84.4}; };
  const origin = () => state.me || (state.city !== "all" && CENTER[state.city] ? {lat: CENTER[state.city][0], lng: CENTER[state.city][1]} : null);
  // Weighted rating: a 5.0 from 9 reviews should not beat a 4.7 from 600.
  const M = 60, C = 4.3;
  const miles = s => { const o = origin(); return o && s.lat ? hav(o, s) : null; };
  const inArea = s => (state.city === "all" && s.metro === state.metro) || s.city === state.city || (!state.me && CENTER[state.city] && miles(s) !== null && miles(s) <= NEAR());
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
  // exact: spelling must match (plural aside). Callers try exact first so "Portland" never lands on "Parkland".
  function seq(qt, used, ph, exact){ const eq = exact ? (q, w) => q === w || sing(q) === sing(w) : same;
    outer: for (let i = 0; i + ph.length <= qt.length; i++) { for (let k = 0; k < ph.length; k++) if (used[i+k] || !eq(qt[i+k], ph[k])) continue outer; return i; } return -1; }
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
  // The same neighborhoods per metro, even when the name is also a town elsewhere ("Lawrenceville" is a Pittsburgh neighborhood and a Georgia town).
  const HOODM = {};
  { const g = {}; D.shops.forEach(s => { if (s.neighborhood && s.lat && s.metro) ((g[s.metro] = g[s.metro] || {})[s.neighborhood] = g[s.metro][s.neighborhood] || []).push(s); });
    Object.entries(g).forEach(([m, hs]) => Object.entries(hs).forEach(([n, l]) => { const c = {lat: l.reduce((a, s) => a + s.lat, 0) / l.length, lng: l.reduce((a, s) => a + s.lng, 0) / l.length}; if (l.every(s => hav(c, s) <= 3)) (HOODM[m] = HOODM[m] || {})[n] = c; })); }
  // A name shared by metros ("Koreatown" in NYC and LA): on its own it means the metro with the most shops there; "Koreatown, New York" picks the other.
  { const best = {}; D.shops.forEach(s => { if (s.neighborhood && s.metro && HOODM[s.metro] && HOODM[s.metro][s.neighborhood] && !D.cities.includes(s.neighborhood)) { const k = s.neighborhood + "|" + s.metro; best[k] = (best[k] || 0) + 1; } });
    const top = {}; Object.entries(best).forEach(([k, n]) => { const [h, m] = k.split("|"); if (!top[h] || n > top[h].n) top[h] = {m, n}; });
    const nm = h => Object.keys(HOODM).filter(m => HOODM[m][h]).length; // "Downtown", in most metros, stays a word, not a place
    Object.entries(top).forEach(([h, t]) => { if (!HOOD[h] && nm(h) <= 3) HOOD[h] = HOODM[t.m][h]; }); }
  const PLACES = [...D.cities.map(c => ({ph: toks(c), city: c})), ...Object.keys(HOOD).map(n => ({ph: toks(n), hood: n}))];
  [["atl","Atlanta"],["hotlanta","Atlanta"],["l5p","Little Five Points"],["o4w","Old Fourth Ward"],["vahi","Virginia-Highland"],["va hi","Virginia-Highland"],["virginia highlands","Virginia-Highland"],["eav","East Atlanta Village"],["poncey highlands","Poncey-Highland"]]
    .forEach(([a, n]) => { if (D.cities.includes(n)) PLACES.push({ph: toks(a), city: n}); else if (HOOD[n]) PLACES.push({ph: toks(a), hood: n}); });
  MET.forEach(m => [m.name, ...(m.aliases || [])].forEach(a => PLACES.push(m.live ? {ph: toks(a), metro: m.id} : {ph: toks(a), soon: m})));
  PLACES.sort((a, b) => b.ph.length - a.ph.length);
  // Shop names: the distinctive words count; "coffee", "cafe", town and drink words don't.
  const GEN = new Set("the and co company coffee coffees cafe caffe roasters roaster roasting roastery roast roasts bar house shop espresso llc inc of at by on a n bakery".split(" "));
  const COMMON = new Set("blue read because therapy impact patience harbor stereo ash portrait provision circa fellows snobs bean beans brew brews grind grounds java joe mug cup yard".split(" "));
  const WEAKW = new Set([...PLACES.flatMap(p => p.ph), ...DRINKW.flatMap(d => d.ph), ...UNL.flatMap(u => u.ph)]);
  const weak = w => GEN.has(w) || FILL.has(w) || WEAKW.has(w) || WEAKW.has(sing(w)) || w.length < 3;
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
        if (got.length === e.strong.length) sc = e.t.length === 1 && qt[got[0]] === e.t[0] && e.t[0].length >= 6 ? 11 + extra * 0.1 : 5 + got.length + extra * 0.1; // "Bittersweet" typed exactly ties with "Bitter + Sweet"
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
  // A town's own name is the town, unless more of the roaster's name is typed ("San Francisco" is not Atlanta's "San Francisco Coffee Roasting Co.").
  const CITYW = new Set(D.cities.map(norm));
  function findRoaster(qt, used){
    const by = {};
    Object.entries(window.FYRpoured || {}).forEach(([id, r]) => { const name = r.replace(/ and others$/, "").replace(/\s*\(.*?\)/, "");
      const strong = toks(name).filter(w => !GEN.has(w) && !FILL.has(w) && !["others","own","lab","roasting"].includes(w)); if (!strong.length) return;
      const k = strong.join(" "); (by[k] = by[k] || {name, strong, ids: []}).ids.push(id); });
    let best = null;
    for (const r of Object.values(by)) { const pos = r.strong.map(w => qt.findIndex((q, j) => !used[j] && same(q, w))); if (pos.every(j => j >= 0) && !(CITYW.has(r.strong.join(" ")) && !qt.some(q => !FILL.has(q) && !r.strong.includes(q) && toks(r.name).includes(q))) && (!best || r.strong.length > best.strong.length)) best = {...r, pos}; }
    return best;
  }
  function understand(raw){
    const qt = toks(raw), used = qt.map(() => false), r = {};
    // A place of two or more words ("Upper West Side") wins over a shop that only looks like it ("...Westside" in Atlanta), unless a shop's own name holds that phrase.
    let early = null;
    for (const x of PLACES) { if (x.ph.length < 2) continue; const i = seq(qt, used, x.ph); if (i >= 0 && !SHOPI.some(s => seq(s.all, s.all.map(() => false), x.ph) >= 0)) { take(used, i, x.ph.length); early = x; break; } }
    const used0 = used.slice();
    r.shops = findShops(qt, used, false);
    r.roaster = findRoaster(qt, used0);
    if (r.roaster) r.roaster.pos.forEach(j => used[j] = true);
    const first = (list, key) => { for (const ex of [true, false]) for (const x of list) { const ph = x.ph || x, i = seq(qt, used, ph, ex); if (i >= 0) { take(used, i, ph.length); return x; } } return null; };
    r.chain = first(CHAINS);
    r.place = early || first(PLACES);
    // "Lawrenceville, Pittsburgh": a town or neighborhood named together with a metro means the one in that metro.
    if (r.place && !r.place.metro && !r.place.soon) {
      const m2 = first(PLACES.filter(x => x.metro));
      if (m2) {
        const nm = r.place.city || r.place.hood, own = r.place.city ? METRO_OF[nm] : (metroAt(HOOD[nm]) || {}).id;
        if (own !== m2.metro) { const c = (HOODM[m2.metro] || {})[nm]; r.place = c ? {hood: nm, c} : m2; }
      }
    }
    r.unl = first(UNL);
    r.drink = (first(DRINKW) || {}).id || null;
    r.own = !!first(OWNW);
    r.feats = []; for (let f; (f = first(FEAT)); ) if (!r.feats.includes(f.what)) r.feats.push(f.what);
    if (!r.shops.length && !r.roaster) r.shops = findShops(qt, used, true);
    r.left = qt.filter((w, j) => !used[j] && !FILL.has(w) && !/^\d+$/.test(w));
    return r;
  }
  window.FYRunderstand = understand;
  // Landmarks, addresses and towns anywhere: free OpenStreetMap lookup. Only the search words are sent.
  // Inside a metro we cover, any match counts (a market, a campus); outside, only a real town or city does.
  const TOWN = new Set(["city","town","village","municipality","suburb","borough","quarter","county","state","postcode","hamlet","city_district","neighbourhood"]);
  const nomi = (q, box) => fetch("https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&limit=1" + (box ? `&bounded=1&viewbox=${box[1]},${box[2]},${box[3]},${box[0]}` : "") + "&q=" + encodeURIComponent(q))
    .then(r => r.ok ? r.json() : []).then(a => { const x = a && a[0]; if (!x) return null; const ad = x.address || {};
      return {lat: +x.lat, lng: +x.lon, name: x.name || x.display_name.split(",")[0], type: x.addresstype, imp: x.importance || 0,
        town: TOWN.has(x.addresstype) && x.name ? x.name : ad.city || ad.town || ad.village || ad.suburb || ad.county || x.name, region: ad.state || ad.county || "", country: (ad.country_code || "").toUpperCase()}; }).catch(() => null);
  // "Kirkwood" stays the Atlanta neighborhood; "Boston" is the city, not an office named Boston in Atlanta.
  async function geocode(q){
    const [u, ...bs] = await Promise.all([nomi(q), ...LIVE.map(m => nomi(q, m.bbox))]), b = bs.find(Boolean);
    if (u && metroAt(u)) return u;
    if (b && TOWN.has(b.type)) return b;
    if (u && TOWN.has(u.type) && u.imp >= 0.45) return u;
    return b || null;
  }
  // A place we don't cover yet: say so, and count it (area level only) so we know where to go next.
  const MISS = D.api ? D.api.replace("fyr-places", "fyr-miss") : null, missed = new Set();
  function logMiss(kind, p){
    const area = String(p.area || "").slice(0, 80); if (!MISS || !area || missed.has(kind + area)) return; missed.add(kind + area);
    fetch(MISS, {method: "POST", headers: {"content-type": "application/json"}, body: JSON.stringify({kind, area, region: p.region || null, country: p.country || null, lat: p.lat, lng: p.lng})}).catch(() => {});
  }
  function comingSoon(area, kind, p){
    logMiss(kind, {area, ...p});
    const next = p && p.lat != null ? plannedAt(p) : p && p.planned;
    show(lastMain === "results" && $("#grid").innerHTML ? "results" : "home");
    openSheet(`<h3 class="sh" id="sheetTitle">Coming soon${area ? " to " + esc(area) : ""}</h3>
      <p class="soonp">Find Your Roast is in ${esc(LIVE.map(m => m.label).join(", ") || "one area")} for now${next ? `, and ${esc(next.label)} is next on our list` : ""}. We add new areas where people search, and we've counted yours.</p>
      <ul class="opts">${LIVE.map(m => `<li><button type="button" class="opt" data-metro="${esc(m.id)}"><span class="ot"><span class="ol">See ${esc(m.label)}</span></span></button></li>`).join("")}</ul>`);
    sbody.querySelector(".opts").addEventListener("click", e => { const b = e.target.closest("[data-metro]"); if (!b) return; closeSheet(); fresh(); setCity("all:" + b.dataset.metro); state.me = null; state.place = null; go(); });
  }

  // ---------- Interface: the order sentence, sheets, compact rows ----------
  const lab = id => (D.drinks.find(x => x.id === id) || {}).label || "";
  const DESC = {"any":"Every independent shop","pour-over":"Brewed by hand, one cup at a time","espresso":"A short, strong shot","cortado":"Espresso cut with a little warm milk","cappuccino":"Espresso, milk and thick foam","latte":"Espresso with lots of steamed milk","flat-white":"Velvety milk, stronger than a latte","cold-brew":"Steeped cold for hours","drip":"The house batch coffee","decaf":"All the taste, none of the buzz"};
  const ORDER = ["any", ...D.drinks.filter(d => d.id !== "any").map(d => d.id)];
  const word = id => id === "any" ? "coffee" : id === "drip" ? "drip coffee" : lab(id).toLowerCase();
  const CHECK = '<svg class="ck" width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="9" fill="currentColor"/><path d="M6 10.3 8.7 13 14 7.5" stroke="#F7F6F2" stroke-width="1.8" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const PIN = '<span class="pin" aria-hidden="true"></span>';
  const CHEV = '<svg width="10" height="16" viewBox="0 0 10 16" aria-hidden="true"><path d="M2 2l6 6-6 6" stroke="currentColor" stroke-width="1.8" fill="none" stroke-linecap="round"/></svg>';
  const MAG = '<svg class="mag" width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><circle cx="8" cy="8" r="5.5" stroke="currentColor" stroke-width="1.6" fill="none"/><path d="M12.2 12.2 16 16" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>';
  const HEART = on => `<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20s-7-4.4-9-8.6C1.6 8.3 3.6 5 7 5c2 0 3.3 1.1 5 3 1.7-1.9 3-3 5-3 3.4 0 5.4 3.3 4 6.4C19 15.6 12 20 12 20z" fill="${on ? "#C4462B" : "none"}" stroke="${on ? "#C4462B" : "currentColor"}" stroke-width="1.8"/></svg>`;
  window.FYRicons = {CHECK, CHEV, HEART, MAG};
  const keepUrl = () => location.pathname + location.search;

  // Sheets: bottom sheet on a phone, a centered panel on a computer.
  const sheet = $("#sheet"), sbody = $("#sheetBody"); let sheetClose = null, lastFocus = null;
  function openSheet(html, onClose, cls){
    if (!sheet.hidden) { const c = sheetClose; sheetClose = null; if (c) c(); }
    lastFocus = document.activeElement; sbody.innerHTML = html; sheet.className = "sheet" + (cls ? " " + cls : "");
    sheet.hidden = false; document.body.classList.add("noscroll"); sheetClose = onClose || null;
    sheet.querySelector(".panel").scrollTop = 0;
    requestAnimationFrame(() => requestAnimationFrame(() => sheet.classList.add("open")));
    sheet.querySelector(".panel").focus({preventScroll: true});
  }
  function closeSheet(){
    if (sheet.hidden) return;
    sheet.classList.remove("open"); sheet.hidden = true; document.body.classList.remove("noscroll"); sbody.innerHTML = "";
    const c = sheetClose; sheetClose = null; if (c) c();
    if (lastFocus && lastFocus.focus && document.contains(lastFocus)) lastFocus.focus({preventScroll: true});
  }
  sheet.addEventListener("click", e => { if (e.target.closest("[data-close]")) closeSheet(); });
  window.FYRsheet = {open: openSheet, close: closeSheet};
  // Phones: keep the sheet inside the visible area, above the keyboard, so typing never pushes it away.
  const vv = window.visualViewport;
  if (vv) { const fit = () => { if (sheet.hidden) { sheet.style.top = sheet.style.height = ""; return; }
      sheet.style.top = vv.offsetTop + "px"; sheet.style.height = vv.height + "px"; };
    vv.addEventListener("resize", fit); vv.addEventListener("scroll", fit);
    new MutationObserver(fit).observe(sheet, {attributes: true, attributeFilter: ["hidden"]}); }

  function optSheet(title, opts, cur, cb, foot){
    const li = c => opts.map(([v, l, d]) => `<li><button type="button" class="opt${String(v) === String(c) ? " on" : ""}" data-v="${esc(v)}"><span class="ot"><span class="ol">${esc(l)}</span>${d ? `<span class="od">${esc(d)}</span>` : ""}</span>${String(v) === String(c) ? CHECK : ""}</button></li>`).join("");
    openSheet(`<h3 class="sh" id="sheetTitle">${esc(title)}</h3><ul class="opts">${li(cur)}</ul>${foot ? foot.html() : ""}`);
    const ul = sbody.querySelector(".opts");
    ul.addEventListener("click", e => { const b = e.target.closest("[data-v]"); if (!b) return; const v = b.dataset.v;
      if (!foot) { closeSheet(); cb(v); return; }
      cb(v); ul.innerHTML = li(v); foot.refresh(); });
    if (foot) foot.bind();
  }
  const drinkSheet = (cur, cb, foot) => optSheet("What are you drinking?", ORDER.map(id => [id, id === "any" ? "Any coffee" : lab(id), DESC[id]]), cur, cb, foot);
  window.FYRdrinkSheet = drinkSheet;
  // Where: my location, a town from the list, or anything typed (ZIP, address, neighborhood, landmark).
  // Location state: "" (unknown or fine), "denied" (the browser or phone refuses), "failed" (no fix in time).
  let GEO = "";
  try { navigator.permissions && navigator.permissions.query({name: "geolocation"}).then(s => { const f = () => { GEO = s.state === "denied" ? "denied" : (GEO === "denied" ? "" : GEO); }; f(); s.onchange = f; }).catch(() => {}); } catch (e) {}
  const geoHelp = () => {
    const ua = navigator.userAgent, ios = /iPhone|iPad|iPod/.test(ua), inApp = /Instagram|FBAN|FBAV|TikTok|Line\//.test(ua), android = /Android/.test(ua);
    const steps = inApp ? "This app's browser can't share your location. Open the page in Safari or Chrome (tap ••• then Open in browser)."
      : ios ? "On iPhone, check both: 1. In Settings > Privacy & Security > Location Services, turn on Location Services, then tap Safari Websites and pick While Using the App. 2. Here, tap aA in the address bar > Website Settings > Location > Allow. Then reload this page."
      : android ? "On Android: tap the icon left of the address, then Permissions, then turn on Location."
      : "In your browser, click the icon left of the address and allow Location for this site.";
    return GEO === "denied"
      ? `<div class="geomsg" role="alert"><b>Your location is off for this browser.</b><span>${esc(steps)}</span><span>Or type a town or ZIP below and tap Search.</span></div>`
      : `<div class="geomsg" role="alert"><b>We couldn't find your location this time.</b><span>Tap Use my location to try again, or type a town or ZIP below and tap Search.</span></div>`;
  };
  function placeSheet(cur, cb, foot){
    const items = f => { const n = norm(f), curM = cur.type === "city" ? (String(cur.city).startsWith("all:") ? cur.city.slice(4) : METRO_OF[cur.city]) : state.metro;
      if (!n) return "";
      return LIVE.flatMap(m => [["all:" + m.id, "All " + m.label], ...D.cities.filter(c => METRO_OF[c] === m.id).map(c => [c, c])]).filter(([, l]) => { const t = norm(l); return t.startsWith(n) || t.includes(" " + n); }).slice(0, 8)
      .map(([v, l]) => `<li><button type="button" class="opt${cur.type === "city" && cur.city === v ? " on" : ""}" data-city="${esc(v)}"><span class="ot"><span class="ol">${esc(l)}</span></span>${cur.type === "city" && cur.city === v ? CHECK : ""}</button></li>`).join(""); };
    openSheet(`<h3 class="sh" id="sheetTitle">Where?</h3>${GEO ? geoHelp() : ""}
      <button type="button" class="opt mine${cur.type === "me" ? " on" : ""}" data-me>${PIN}<span class="ot"><span class="ol">Use my location</span></span>${cur.type === "me" ? CHECK : ""}</button>
      <form class="field sm" id="plForm" autocomplete="off">${MAG}<input id="plQ" type="search" enterkeyhint="go" aria-label="A town, a ZIP or an address" placeholder="A town, a ZIP or an address"><button type="submit" class="plgo" hidden>Search</button></form>
      <ul class="opts cities" id="plList"></ul>
      <p class="plnote">Live now in ${(l => l.length > 1 ? l.slice(0, -1).join(", ") + " and " + l[l.length - 1] : l.join(""))(LIVE.map(m => esc(m.short || m.label)))}. More cities coming.</p>${foot ? foot.html() : ""}`);
    const q = $("#plQ"), list = $("#plList");
    if (foot && cur.type !== "me") q.value = plLabel(cur);
    if (GEO) setTimeout(() => q.focus(), 350);
    const pick = p => { if (!foot) { closeSheet(); cb(p); return; }
      cb(p); cur = p; const me = sbody.querySelector("[data-me]"); me.classList.toggle("on", p.type === "me");
      me.innerHTML = `${PIN}<span class="ot"><span class="ol">Use my location</span></span>${p.type === "me" ? CHECK : ""}`;
      q.value = p.type === "me" ? "" : plLabel(p); list.innerHTML = ""; q.blur(); showGo(); foot.refresh(); };
    if (foot) foot.bind();
    const go1 = $("#plForm .plgo"), showGo = () => { go1.hidden = !q.value.trim(); };
    showGo();
    q.addEventListener("input", () => { list.innerHTML = items(q.value); showGo(); });
    $("#plForm").addEventListener("submit", e => { e.preventDefault(); const v = q.value.trim(); if (!v) return;
      const hit = [...list.querySelectorAll("[data-city]")]; const exact = hit.find(b => norm(b.dataset.city) === norm(v));
      const p = exact ? {type: "city", city: exact.dataset.city} : (hit.length === 1 && !/\d/.test(v) ? {type: "city", city: hit[0].dataset.city} : {type: "text", q: v});
      if (foot) { cb(p); closeSheet(); foot.find(); } else { closeSheet(); cb(p); } });
    sbody.addEventListener("click", e => {
      if (e.target.closest("[data-me]")) { pick({type: "me"}); return; }
      const b = e.target.closest("[data-city]"); if (b) pick({type: "city", city: b.dataset.city});
    });
  }

  function show(view){
    closeSheet(); closeMenu();
    document.querySelectorAll("[data-view]").forEach(el => el.hidden = el.dataset.view !== view);
    document.body.dataset.v = view;
    if (view === "home" || view === "results") lastMain = view;
    window.scrollTo(0, 0);
    if (view === "results" && window.FYRmap) window.FYRmap.update();
  }
  let lastMain = "home";
  window.FYRshow = show;
  function go(){
    if (location.hash) history.pushState("", "", keepUrl());
    show("results"); render(); $("#q2").value = state.q || "";
  }
  const fresh = () => { state.focus = null; state.q = null; state.notice = ""; };

  // ---------- Home: "I'd like a coffee near me." ----------
  const H = {drink: "any", place: {type: "me"}, set: {}};
  const plLabel = p => p.type === "me" ? "me" : p.type === "city" ? (String(p.city).startsWith("all:") ? mLabel(p.city.slice(4)) : p.city) : p.q;
  function homeWords(){
    const w = word(H.drink);
    $("#hDrink").textContent = w; $("#hArt").textContent = /^[aeiou]/.test(w) ? "an" : "a";
    $("#hPlace").textContent = plLabel(H.place); $("#hPrep").textContent = H.place.type === "city" && String(H.place.city).startsWith("all:") ? "in" : "near";
  }
  function applyPlace(p){
    if (p.type === "me") { locate(null); return; }
    if (p.type === "city") { setCity(p.city); state.me = null; state.place = null; state.dist = 10; go(); return; }
    submit([state.drink === "any" ? "" : lab(state.drink), state.own ? "roasts its own" : "", p.q].filter(Boolean).join(" "));
  }
  // Each choice sheet carries the search: Find it runs it from there, and the other choice is one tap away.
  const runFind = () => { fresh(); state.own = false; state.drink = H.drink; applyPlace(H.place); };
  const findText = () => { const w = word(H.drink); return `Find ${/^[aeiou]/.test(w) ? "an" : "a"} ${w} ${H.place.type === "city" && String(H.place.city).startsWith("all:") ? "in" : "near"} ${plLabel(H.place)}`; };
  const swapText = kind => kind === "drink" ? (H.set.place ? "Change the place" : "Choose the place") : (H.set.drink ? "Change the drink" : "Choose the drink");
  const homeFoot = kind => ({
    html: () => `<div class="sfoot"><button type="button" class="btn wide" data-find><span class="ell">${esc(findText())}</span></button><button type="button" class="swap" data-swap>${swapText(kind)}</button></div>`,
    refresh: () => { const s = sbody.querySelector("[data-find] .ell"); if (s) s.textContent = findText(); },
    bind: () => { sbody.querySelector("[data-find]").addEventListener("click", () => { closeSheet(); runFind(); });
      sbody.querySelector("[data-swap]").addEventListener("click", () => kind === "drink" ? openPlace() : openDrink()); },
    find: runFind});
  const openDrink = () => drinkSheet(H.drink, id => { H.drink = id; H.set.drink = true; homeWords(); }, homeFoot("drink"));
  const openPlace = () => placeSheet(H.place, p => { H.place = p; H.set.place = true; homeWords(); }, homeFoot("place"));
  $("#order").addEventListener("click", e => {
    const b = e.target.closest("[data-pick]"); if (!b) return;
    if (b.dataset.pick === "drink") openDrink(); else openPlace();
  });
  $("#findIt").addEventListener("click", runFind);
  const FAV = [
    {k: "own", t: "Roasts its own", img: "roaster-scoop", n: D.shops.filter(s => s.roastsOwn).length},
    {k: "pour-over", t: "Pour-over bars", img: "pourover-bar", n: D.shops.filter(s => s.drinks.includes("pour-over")).length},
    {k: "flat-white", t: "Flat whites", img: "barista-smile", n: D.shops.filter(s => s.drinks.includes("flat-white")).length}];
  $("#favs").innerHTML = FAV.map(f => `<button type="button" class="fav" data-fav="${f.k}"><span class="fimg" style="background-image:url('photos/${f.img}.jpg')"></span><span class="ft"><b>${esc(f.t)}</b><span>${f.n} shops</span></span></button>`).join("");
  $("#favs").addEventListener("click", e => { const b = e.target.closest("[data-fav]"); if (!b) return; const k = b.dataset.fav;
    fresh(); state.own = k === "own"; state.drink = k === "own" ? H.drink : k; applyPlace(H.place); });
  homeWords();
  window.FYRhome = {setDrink: id => { if (ORDER.includes(id)) { H.drink = id; homeWords(); } }};

  // ---------- Results ----------
  // Stock photos, spread so neighbors rarely repeat (shop photos from Google show on the full card, with their credit).
  const POOL = ["cafe-counter","espresso-machine","mug-sunlight","pourover-bar","espresso-pour","cafe-bright","portafilters","pour-mug","v60","roaster-scoop"];
  const hsh = v => [...String(v)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
  function photo(shop, drink, i){
    const pref = D.photoFor[drink] || [];
    if (pref.length && i === -1) return `photos/${pref[0]}.jpg`;
    return `photos/${POOL[(hsh(shop.id) + i) % POOL.length]}.jpg`;
  }
  const place = s => [s.neighborhood, s.city].filter(Boolean).filter((v, k, a) => a.indexOf(v) === k).join(", ");
  const want = list => {
    const need = list.map(s => s.place).filter(p => p && !(p in G));
    if (!D.api || !need.length || gFail) return;
    need.forEach(p => G[p] = G[p] || null);
    for (let k = 0; k < need.length; k += 24) {
      fetch(D.api, {method:"POST", headers:{"content-type":"application/json"}, body: JSON.stringify({mode:"details", ids: need.slice(k, k+24)})})
        .then(r => r.json()).then(d => { Object.assign(G, d.places || {}); if (!state.focus && state.sort === "rated" || !origin()) rerender(); }).catch(() => { if (!gFail) { gFail = true; rerender(); } });
    }
  };
  let rt0 = 0; const rerender = () => { clearTimeout(rt0); rt0 = setTimeout(() => { if (!$("#rview").hidden && sheet.hidden) render(); }, 120); };
  // Google Maps listing for a shop: a link. Drinks come from the shop's own menu or its Google Maps menu, and each listing names its source (Marcio, Dec 15).
  const gmaps = s => (G[s.place] && G[s.place].maps) || (s.place ? "https://www.google.com/maps/place/?q=place_id:" + encodeURIComponent(s.place.replace(/^places\//, "")) : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(s.name + " " + (s.city || ""))}`);
  // Menu age: the published date only when the menu itself shows one; otherwise say we can't tell.
  const MD = window.FYRmenuDates || {};
  const menuOld = s => { const d = MD[s.id]; if (!d) return false; const [y, m] = d.iso.split("-").map(Number), t = new Date(); return (t.getFullYear() - y) * 12 + (t.getMonth() + 1 - m) > 6; };
  const menuLink = s => `<a href="${esc(s.menu_url||s.website)}" target="_blank" rel="noopener">their own menu</a>`;
  const ownerSrc = s => `Source: the shop's owner${s.owner.updated ? ", updated " + esc(s.owner.updated) : ""}`;
  const srcLine = (s, sel) => s.owner && s.drinks.length ? ownerSrc(s) : !s.drinks.length ? `<a href="${esc(gmaps(s))}" target="_blank" rel="noopener">Check their menu on Google Maps</a>`
    : menuOld(s) ? `Source: ${menuLink(s)}, from ${esc(MD[s.id].label)}`
    : `Source: ${menuLink(s)}${MD[s.id] ? "" : " (undated)"} · checked ${esc(s.checkedLabel)}`;
  const SOC = window.FYRsocial || {};
  const socLinks = s => {
    const o = SOC[s.id] || {}, L = [];
    if (s.website) L.push([s.website, "Website"]);
    if (o.instagram) L.push([`https://www.instagram.com/${o.instagram}/`, "Instagram"]);
    if (o.facebook) L.push([`https://www.facebook.com/${o.facebook}`, "Facebook"]);
    if (o.tiktok) L.push([`https://www.tiktok.com/@${o.tiktok}`, "TikTok"]);
    return L.length ? `<p class="links">${L.map(([u, l]) => `<a href="${esc(u)}" target="_blank" rel="noopener">${l}</a>`).join("")}</p>` : "";
  };
  const srcFull = s => s.owner && s.drinks.length ? ownerSrc(s) : !s.drinks.length ? srcLine(s) : `Source: ${menuLink(s)}<br>Menu published: ${MD[s.id] ? esc(MD[s.id].label) : "no date on their menu, so we can't tell how current it is"}<br>We checked: ${esc(s.checkedLabel)}`;
  let ROWS = [];
  const SPV = (() => { try { if (/[?&]preview=sponsored\b/.test(location.search)) sessionStorage.fyrSpv = "1"; return !!sessionStorage.fyrSpv; } catch (e) { return /[?&]preview=sponsored\b/.test(location.search); } })();
  const selOf = o => o.mode === "any" ? (o.ask && state.drink !== "any" ? state.drink : null) : o.mode;
  function distOf(s, o){
    const m = o.from ? (s.lat ? hav(o.from, s) : null) : miles(s);
    if (m === null) return {t: "", long: false};
    if (o.from) return {t: m < 0.1 ? "Right here" : m.toFixed(1) + " mi from " + o.from.name, long: true};
    if (state.me) return {t: m < 0.1 ? "Right here" : m.toFixed(1) + " mi", long: false};
    return {t: state.city !== "all" && s.city === state.city && m < 3 ? "In " + state.city : m.toFixed(1) + " mi", long: false};
  }
  // One compact row. o.mode: a drink id or "any"; o.from: {lat,lng,name} for the distance; o.ask: say whether the searched drink is on the menu.
  function row(s, i, o){
    ROWS[i] = {s, o};
    if (o.spon) return `<article class="card spon" data-shop="${esc(s.id)}" data-name="${esc(s.name)}" data-drink="${esc(o.mode)}" data-i="${i}" tabindex="0" aria-label="Sponsored: ${esc(s.name)}: details">
      <span class="num nb" aria-hidden="true"></span>
      <div class="ph" style="background-image:url('${photo(s, "_", i)}')"></div>
      <div class="body">
        <div class="spb">Sponsored shop nearby</div>
        <div class="rt"><h3>${esc(s.name)}</h3>${miles(s) !== null ? `<span class="dist">${miles(s).toFixed(1)} mi</span>` : ""}</div>
        <div class="served">${s.drinks.length ? esc(s.drinks.slice(0, 5).map((x, k) => k ? lab(x).toLowerCase() : lab(x)).join(", ")) : esc(place(s))}</div>
        ${o.mode !== "any" && !s.drinks.includes(o.mode) ? `<div class="served ask">${esc(lab(o.mode))} not on their menu</div>` : ""}
      </div></article>`;
    const sel = selOf(o), d = distOf(s, o);
    const ds = s.drinks.slice().sort((a, b) => (b === sel) - (a === sel)).map((x, k) => k ? lab(x).toLowerCase() : lab(x));
    const ask = o.ask && state.drink !== "any" && s.drinks.length ? (s.drinks.includes(state.drink) ? `${lab(state.drink)} is on their menu` : `No ${lab(state.drink).toLowerCase()} on their menu`) : "";
    const right = !d.long ? (d.t || s.city || "") : "";
    return `<article class="card" data-shop="${esc(s.id)}" data-name="${esc(s.name)}" data-drink="${esc(o.mode)}" data-i="${i}" tabindex="0" aria-label="${esc(s.name)}: details">
      <span class="num" aria-hidden="true">${i + 1}</span>
      <div class="ph" style="background-image:url('${photo(s, sel || "_", i)}')"></div>
      <div class="body">
        <div class="rt"><h3>${esc(s.name)}</h3>${right ? `<span class="dist">${esc(right)}</span>` : ""}</div>
        ${d.long ? `<div class="dist far">${esc(d.t)}</div>` : ""}
        <div class="served">${ds.length ? esc(ds.slice(0, 5).join(", ")) : "Drinks not listed on their site yet"}</div>
        ${ask ? `<div class="served ask">${esc(ask)}</div>` : ""}
        ${s.roastsOwn ? `<div class="own">Roasts its own</div>` : ""}
        <div class="src">${srcLine(s, sel)}</div>
      </div></article>`;
  }
  const STOCK = "Stock photos, not the shops' own. "; // next to the number of shops, above every list with pictures (Valerie, Dec 24, 2026)
  const noteHTML = t => (state.notice ? `<b>${esc(state.notice)}</b> ` : "") + esc(t) + (state.own && !state.focus ? ` <a href="#" id="ownOff">Show all shops</a>` : "");
  const mapList = (list, o, label) => { window.FYRlist = {list, origin: o || null, label, drink: state.drink}; if (window.FYRmap) window.FYRmap.update(); };

  function renderFocus(){
    const F = state.focus, all = F.groups.flatMap(g => g.list);
    $("#rtitle").textContent = F.title; $("#rrow").classList.add("focus");
    $("#rcount").textContent = ""; $("#rnote").innerHTML = noteHTML(STOCK + (F.note || ""));
    want(all); ROWS = [];
    let n = 0;
    $("#grid").innerHTML = F.groups.filter(g => g.list.length || g.empty).map(g =>
      (g.h ? `<div class="ghead"><h3 class="serif">${esc(g.h)}</h3>${g.sub ? `<p class="meta">${esc(g.sub)}</p>` : ""}</div>` : "") +
      (g.list.length ? g.list.map(s => row(s, n++, g)).join("") : `<div class="empty"><p class="meta">${esc(g.empty)}</p></div>`)).join("");
    mapList(all, F.origin, plural[state.drink]);
  }

  function render(){
    if (state.focus) return renderFocus();
    $("#rrow").classList.remove("focus");
    const o = origin(), any = state.drink === "any";
    const dw = any ? "Coffee shops" : plural[state.drink];
    const pw = state.me ? (state.place ? state.place.split(" (")[0] : "you") : state.city === "all" ? mLabel() : state.city;
    $("#rtitle").innerHTML = `<button type="button" class="tw" data-pick="drink" aria-haspopup="dialog">${esc(dw)}</button> ${!state.me && state.city === "all" ? "in" : "near"} <button type="button" class="tw" data-pick="place" aria-haspopup="dialog">${esc(pw)}</button>`;
    const inR = s => { if (!o) return state.city === "all" ? s.metro === state.metro : s.city === state.city; if (!state.me && s.city === state.city) return true; const m = miles(s); return state.dist ? m !== null && m <= state.dist : true; };
    const byNear = (a, b) => (miles(a) ?? 1e9) - (miles(b) ?? 1e9), byRate = (a, b) => (score(b) - score(a)) || a.name.localeCompare(b.name);
    const sorter = o && state.sort === "near" ? byNear : byRate;
    const list = D.shops.filter(s => (any || s.drinks.includes(state.drink)) && (!state.own || s.roastsOwn) && inR(s)).sort(sorter);
    $("#distBtn").hidden = !o; $("#distLbl").textContent = state.dist ? `Within ${state.dist} mi` : "Any distance";
    $("#sortBtn").hidden = !o; $("#sortLbl").textContent = state.sort === "near" ? "Closest first" : "Best rated first";
    $("#ownChk").checked = state.own;
    $("#rcount").textContent = `${list.length} ${list.length === 1 ? "shop" : "shops"}`;
    $("#rnote").innerHTML = noteHTML(list.length ? STOCK + (any ? "" : "Source named on each shop. ") + (o ? "" : (gFail ? "Listed A to Z." : "Best rated first, weighted by number of Google reviews.")) : "");
    // Few shops list a flat white by name; show lattes nearby as a separate, labeled section (never counted as flat whites).
    const lattes = state.drink === "flat-white" ? D.shops.filter(s => s.drinks.includes("latte") && !s.drinks.includes("flat-white") && (!state.own || s.roastsOwn) && inR(s)).sort(o ? byNear : (a, b) => a.name.localeCompare(b.name)).slice(0, 12) : [];
    const mi = s => miles(s) !== null ? " · " + miles(s).toFixed(1) + " mi" : "";
    const latteSec = lattes.length ? `<div class="more"><h3 class="serif">Lattes nearby</h3><p class="meta">These menus list a latte but not a flat white by name. Ask the barista.</p><ul>${lattes.map(s => `<li><b>${esc(s.name)}</b> <span class="meta">${esc(place(s))}${mi(s)}</span> <a href="${esc(s.menu_url||s.website)}" target="_blank" rel="noopener">Menu</a></li>`).join("")}</ul></div>` : "";
    const unchecked = any ? [] : D.shops.filter(s => !s.drinks.length && (!state.own || s.roastsOwn) && inR(s)).sort(o ? byNear : (a, b) => a.name.localeCompare(b.name));
    const more = unchecked.length ? `<div class="more"><h3 class="serif">Might make it: check their menu</h3><p class="meta">These shops ${!state.me && state.city === "all" ? "in" : "near"} ${esc(pw)} don't list their drinks on their own site, so we can't confirm ${esc(plural[state.drink].toLowerCase())} yet.</p><ul>${unchecked.map(s => `<li><b>${esc(s.name)}</b> <span class="meta">${esc(place(s))}${mi(s)}</span> <a href="${esc(gmaps(s))}" target="_blank" rel="noopener">Menu on Google Maps</a></li>`).join("")}</ul></div>` : "";
    want(list); ROWS = [];
    // Sponsored: one shop on top of any drink search centered within its area. The list below is unchanged.
    const sp = o ? (window.FYRsponsors || []).filter(x => x.live || SPV).map(x => D.shops.find(s => s.id === x.id && miles(s) !== null && miles(s) <= x.miles)).filter(Boolean)[0] : null;
    const spHTML = sp ? row(sp, list.length, {mode: state.drink, spon: true}) : "";
    mapList(list, o, dw); if (sp) { window.FYRlist.sponsor = {s: sp, i: list.length}; if (window.FYRmap) window.FYRmap.update(); }
    if (!list.length) {
      $("#grid").innerHTML = spHTML + `<div class="empty"><h3 class="serif">No ${esc(dw.toLowerCase())} ${o ? (state.dist ? `within ${state.dist} miles of ${esc(pw)}` : `near ${esc(pw)}`) : `in ${esc(pw)}`} yet.</h3><p class="meta">Try a wider distance, another place, or another drink.</p>${o && state.dist && state.dist < 25 ? `<button type="button" class="tlink" data-widen>Show within 25 miles</button>` : ""}</div>` + latteSec + more;
      return;
    }
    $("#grid").innerHTML = spHTML + list.map((s, i) => row(s, i, {mode: state.drink})).join("") + latteSec + more;
  }

  // Full shop card, opened from a row or a map pin.
  function openShop(k){
    const R = ROWS[k]; if (!R) return; const {s, o} = R, sel = selOf(o), d = distOf(s, o);
    const g = G[s.place] || {}, n = g.photoName, by = g.photoBy ? "Photo: " + g.photoBy + " on Google" : "Photo on Google", ok = n && PH[n];
    const oph = s.owner && s.owner.photos && s.owner.photos[0];
    const items = s.drinks.slice().sort((a, b) => (b === sel) - (a === sel)).map(x => `<span class="nw">${x === sel ? `<b>${esc(lab(x))}</b>` : esc(lab(x))}</span>`).join(" · ");
    const poured = !s.roastsOwn && ((s.owner && s.roaster) || (window.FYRpoured || {})[s.id]);
    const A = window.FYRauth, saved = A && A.enabled && A.isSaved(s.id);
    const ownerNote = A && A.enabled && A.ownerNote ? A.ownerNote(s.id) : "";
    const dir = s.lat ? `https://www.google.com/maps/dir/?api=1&destination=${s.lat},${s.lng}` : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(s.name + " " + (s.city || ""))}`;
    openSheet(`${oph ? `<div class="shph" style="background-image:url('${esc(oph)}')"><span class="stock">Photo from the owner</span></div>` : `<div class="shph"${n ? ` data-photo="${esc(n)}" data-by="${esc(by)}"` : ""} style="background-image:url('${ok ? esc(PH[n]) : photo(s, sel || "_", k)}')"><span class="stock">${ok ? esc(by) : "Stock photo"}</span></div>`}
      <div class="shbody">
        ${o.spon ? `<div class="spb shsp">Sponsored</div>` : ""}<div class="shhead"><h3 id="sheetTitle">${esc(s.name)}</h3>${A && A.enabled ? `<button type="button" class="heart${saved ? " on" : ""}" data-save aria-pressed="${saved}" aria-label="${saved ? "Saved" : "Save"}">${HEART(saved)}</button>` : ""}</div>
        <div class="meta">${esc(place(s))}${d.t && !d.long && !d.t.startsWith("In ") ? " · " + esc(d.t) : ""}</div>
        ${d.long ? `<div class="meta">${esc(d.t)}</div>` : ""}
        ${s.roastsOwn ? `<div class="own">Roasts its own</div>` : poured ? `<div class="meta">Coffee: ${esc(poured)}</div>` : ""}
        ${rt(s) ? `<div class="rate"><b>${rt(s).toFixed(1)}</b> ★ · ${rc(s).toLocaleString()} reviews on <a href="${esc(G[s.place].maps)}" target="_blank" rel="noopener">Google</a></div>` : ""}
        <h4>On the menu</h4>
        <p class="onmenu">${items || "Their drinks aren't listed on their own site yet."}${(s.brew_methods || []).length && s.drinks.includes("pour-over") ? `<span class="meta">Pour-over on ${esc(s.brew_methods.join(", "))}</span>` : ""}</p>
        <p class="meta src">${srcFull(s)}</p>
        ${ownerNote ? `<p class="fromowner"><span>From the owner</span>${esc(ownerNote)}</p>` : ""}
        <div class="acts"><a class="btn" href="${dir}" target="_blank" rel="noopener">Directions</a>${s.menu_url || s.website ? `<a class="btn ghost" href="${esc(s.menu_url || s.website)}" target="_blank" rel="noopener">${s.menu_url ? "See their menu" : "Their website"}</a>` : ""}</div>
        ${socLinks(s)}
        <div class="fn" data-fn="${esc(s.id)}"></div>
        ${sel ? `<div class="still">Still serving ${esc(lab(sel).toLowerCase())}? <button type="button" data-v="yes">Yes</button><button type="button" data-v="no">No</button></div>` : ""}
        <a class="claim" href="#for-shops"><span><b>Own this shop?</b><span>Claim it free and keep your menu, photos and coffee up to date.</span></span>${CHEV}</a>
        <div class="report"><button type="button" class="rlink" data-report>Something wrong with this listing? Tell us</button>
          <form class="rform" hidden><label class="lbl" for="rmsg">What's wrong?</label><textarea id="rmsg" class="input" maxlength="600" rows="3" placeholder="For example: this isn't the shop's Instagram, or I own this shop and didn't make this change."></textarea><button class="btn" type="submit">Send</button><p class="meta rdone" aria-live="polite"></p></form></div>
      </div>`, null, "shop");
    if (n && PH[n] === undefined) loadPhoto(n);
    if (window.FYRnotes && window.FYRnotes.decorate) window.FYRnotes.decorate();
    sbody.querySelector(".rform").addEventListener("submit", async e => {
      e.preventDefault(); const f = e.target, m = f.querySelector("textarea").value.trim(), out = f.querySelector(".rdone"), b = f.querySelector("button");
      if (m.length < 5) { out.textContent = "Tell us what's wrong in a few words."; return; }
      b.disabled = true; out.textContent = "Sending...";
      try {
        const r = await fetch("https://jhuuvdzdtfbkyhvjrpmd.supabase.co/functions/v1/fyr-account", {method: "POST", headers: {"content-type": "application/json"}, body: JSON.stringify({mode: "report", shop: s.id, message: m})});
        const j = await r.json(); out.textContent = j.ok ? "Thanks. We'll look into it." : (j.error || "Something went wrong. Try again.");
        if (j.ok) f.querySelector("textarea").value = ""; else b.disabled = false;
      } catch { out.textContent = "Something went wrong. Try again."; b.disabled = false; }
    });
    sbody.querySelector(".shbody").addEventListener("click", e => {
      if (e.target.closest("[data-report]")) { const f = sbody.querySelector(".rform"); f.hidden = !f.hidden; if (!f.hidden) f.querySelector("textarea").focus(); return; }
      const v = e.target.closest(".still button");
      if (v) { v.parentElement.querySelectorAll("button").forEach(x => x.classList.remove("on")); v.classList.add("on"); v.parentElement.firstChild.textContent = "Thanks. ";
        if (window.FYRnotes) window.FYRnotes.vote(s.id, s.name, sel, v.dataset.v); return; }
      if (e.target.closest("[data-save]") && window.FYRaccounts) window.FYRaccounts.save(s, () => { const on = A.isSaved(s.id), b = sbody.querySelector("[data-save]"); if (b) { b.classList.toggle("on", on); b.innerHTML = HEART(on); b.setAttribute("aria-pressed", on); } });
    });
  }
  window.FYRopenShop = openShop;
  $("#grid").addEventListener("click", e => {
    if (e.target.closest("a")) return;
    if (e.target.closest("[data-widen]")) { state.dist = 25; render(); return; }
    const c = e.target.closest(".card"); if (c) openShop(+c.dataset.i);
  });
  $("#grid").addEventListener("keydown", e => { if (e.key !== "Enter" && e.key !== " ") return; const c = e.target.closest(".card"); if (c && e.target === c) { e.preventDefault(); openShop(+c.dataset.i); } });
  $("#rtitle").addEventListener("click", e => {
    const b = e.target.closest("[data-pick]"); if (!b) return;
    if (b.dataset.pick === "drink") drinkSheet(state.drink, id => { state.drink = id; state.focus = null; state.q = null; state.notice = ""; H.drink = id; homeWords(); go(); });
    else placeSheet(state.me ? {type: state.place ? "text" : "me"} : {type: "city", city: cityVal()}, p => { fresh(); H.place = p; homeWords(); applyPlace(p); });
  });
  $("#distBtn").addEventListener("click", () => optSheet("How far?", [[1, "Within 1 mile"], [3, "Within 3 miles"], [5, "Within 5 miles"], [10, "Within 10 miles"], [25, "Within 25 miles"], [0, "Any distance"]], state.dist, v => { state.dist = +v; render(); }));
  $("#sortBtn").addEventListener("click", () => optSheet("Sort", [["near", "Closest first"], ["rated", "Best rated first", "Google rating, weighted by number of reviews"]], state.sort, v => { state.sort = v; render(); }));
  $("#ownChk").addEventListener("change", e => { state.own = e.target.checked; render(); });

  // A shop name or a roaster: show that shop (every location), then what's nearby.
  function buildFocus(r, raw){
    const ctx = origin(), ctxName = state.place ? state.place.split(" (")[0] : (state.city !== "all" ? state.city : null);
    const byD = from => (a, b) => from ? ((a.lat ? hav(from, a) : 1e9) - (b.lat ? hav(from, b) : 1e9)) : a.name.localeCompare(b.name);
    let shops = r.shops.slice();
    if (ctx && shops.length > 1) { const near = shops.filter(s => s.lat && hav(ctx, s) <= NEAR()); if (near.length) shops = near; }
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
      const near = D.shops.filter(s => !inF.has(s) && s.lat && (state.drink === "any" || s.drinks.includes(state.drink)) && (!state.own || s.roastsOwn) && hav(base, s) <= NEAR()).sort(byD(bfrom)).slice(0, 9);
      groups.push({h: `${state.drink === "any" ? "More independent shops" : plural[state.drink]} near ${base.name}`, list: near, mode: state.drink, from: bfrom, empty: `Nothing else within ${NEAR()} miles yet.`});
    }
    const words = shops.map(s => s.name.replace(/\s*\(.*?\)/g, "").split(" "));
    let common = []; if (words.length) for (let k = 0; words.every(w => w[k] && w[k] === words[0][k]); k++) common.push(words[0][k]);
    const title = !shops.length ? `Where to drink ${r.roaster.name}${ctxName ? ", closest to " + ctxName : ""}`
      : shops.length === 1 ? shops[0].name : common.length ? `${common.join(" ")}, ${shops.length} locations` : `${shops.length} shops match "${raw}"`;
    const note = !shops.length ? `${groups[0].list.length} ${groups[0].list.length === 1 ? "shop names" : "shops name"} ${r.roaster.name} on their own site or menu.` : "";
    state.focus = {title, groups, note};
  }

  // Anything typed: drinks, towns, neighborhoods, ZIPs, addresses, landmarks, shop names, roasters.
  function submit(raw){
    raw = String(raw || "").trim(); if (!raw) { go(); return; }
    const low = raw.toLowerCase(), r = understand(raw);
    state.focus = null; state.own = r.own; state.q = raw;
    state.drink = r.drink || "any";
    const notes = [];
    if (r.unl) notes.push(r.drink ? `We don't list ${r.unl.p} by name, so these list ${plural[r.drink].toLowerCase()}.` : `We don't list ${r.unl.p} yet${r.unl.strict ? ", and we don't count it as a cortado or a latte" : ""}.`);
    if (r.chain) notes.push(`We only list independent shops, so no ${r.chain.n}.`);
    if (r.feats.length) notes.push(`We don't track ${r.feats.slice(0, -1).join(", ")}${r.feats.length > 1 ? " or " : ""}${r.feats[r.feats.length - 1]} yet.`);
    state.notice = (notes.join(" ") + (notes.length && !r.drink && !r.shops.length && !r.roaster ? " Here is every independent shop that matches the rest." : "")).trim();
    const near = (p, label) => { const m = metroAt(p); if (m) state.metro = m.id; state.me = {lat: p.lat, lng: p.lng}; state.place = label; state.city = "all"; state.dist = (m && m.near) || 10; };
    const finish = () => { if (r.shops.length || r.roaster) buildFocus(r, raw); go(); };
    const wait = () => { show("results"); $("#rtitle").textContent = "Searching..."; $("#rnote").textContent = ""; $("#rcount").textContent = ""; $("#grid").innerHTML = ""; };
    const covered = (p, label, kind) => { const m = metroAt(p); if (m) { near(p, label); state.metro = m.id; finish(); } else comingSoon(p.town || label, kind, p); };
    if (/\b\d{1,6}\s+[a-z0-9.' -]*\b(st|street|rd|road|ave|avenue|blvd|boulevard|dr|drive|pkwy|parkway|hwy|highway|ln|lane|way|ct|court|pl|place|cir|circle|trl|trail|pike|sq|square)\b/i.test(raw)) {
      // Street address: free OpenStreetMap lookup, then search around it.
      wait();
      const addr = raw.replace(/^.*?(?=\b\d{1,6}\s)/, "");
      geocode(addr).then(p => { if (p) covered(p, addr.split(",")[0].trim() || addr, "search"); else { state.notice = "We couldn't place that address. Try a town or ZIP."; state.me = null; finish(); } });
      return;
    }
    const zip = (raw.match(/\b(\d{5})\b/) || [])[1];
    if (zip) {
      // US ZIP code: free lookup (zippopotam.us), then search around it.
      wait();
      fetch("https://api.zippopotam.us/us/" + zip).then(x => x.ok ? x.json() : null).then(d => {
        const pl = d && d.places && d.places[0];
        if (!pl) { state.notice = "We couldn't find ZIP " + zip + ". Try a town name."; state.city = "all"; state.me = null; finish(); return; }
        const p = {lat: +pl.latitude, lng: +pl.longitude, town: pl["place name"], region: pl.state, country: "US"};
        if (metroAt(p)) covered(p, zip + " (" + pl["place name"] + ")", "zip"); else comingSoon(pl["place name"] + ", " + pl["state abbreviation"], "zip", {...p});
      }).catch(() => { state.notice = "ZIP lookup isn't available right now. Try a town name."; finish(); });
      return;
    }
    if (!r.place && /near me|nearby|close to me|around me|closest|nearest/.test(low) && !r.shops.length) { state.place = null; locate(null, () => { if (r.roaster) buildFocus(r, raw); }); return; }
    if (r.place && r.place.soon) { comingSoon(r.place.soon.name, "search", {planned: r.place.soon, region: r.place.soon.region, country: r.place.soon.country}); return; }
    if (r.place && r.place.metro) { setCity("all:" + r.place.metro); state.me = null; state.place = null; state.dist = 10; finish(); return; }
    if (r.place && r.place.city) { setCity(r.place.city); state.me = null; state.place = null; state.dist = 10; finish(); return; }
    if (r.place && r.place.hood) { const c = r.place.c || HOOD[r.place.hood]; r.shops = r.shops.filter(s => s.lat && hav(c, s) <= 10); near(c, r.place.hood); finish(); return; } // a shop named "Westside" elsewhere is not the Upper West Side
    if (r.shops.length || r.roaster) { state.city = "all"; state.me = null; state.place = null; finish(); return; }
    if (r.left.length) {
      // Something we don't know by name: try it as a landmark (a market, a campus, a park) on OpenStreetMap.
      wait();
      geocode(r.left.join(" ")).then(p => {
        if (p && !metroAt(p)) { comingSoon(p.town || p.name, "search", p); return; }
        if (p) { near(p, p.name); state.metro = metroAt(p).id; }
        else { state.notice = (state.notice ? state.notice + " " : "") + `We couldn't find "${r.left.join(" ")}" among our shops or on the map. Try a drink, a town, a ZIP or a shop name.`; state.city = "all"; state.me = null; state.place = null; }
        finish();
      });
      return;
    }
    if (!state.me) state.city = "all";
    go();
  }
  window.FYRsubmit = submit;
  $("#search").addEventListener("submit", e => { e.preventDefault(); $("#q").blur(); submit($("#q").value); });
  $("#search2").addEventListener("submit", e => { e.preventDefault(); $("#q2").blur(); $("#top").classList.remove("searching"); $("#sBtn").setAttribute("aria-expanded", "false"); submit($("#q2").value); });
  $("#rnote").addEventListener("click", e => { if (e.target.id !== "ownOff") return; e.preventDefault(); state.own = false; state.q = null; state.notice = ""; go(); });
  // Location: on refusal, Atlanta, and say so.
  function locate(btn, cb){
    const lbl = btn && btn.textContent, done = () => { if (btn) btn.textContent = lbl; };
    // One message, never stacked. A refusal from the phone needs the setting named; anything else, try typing.
    // No location: say so plainly in the place box, with the steps, and let them type instead. Never a silent fallback city.
    const no = denied => { done(); GEO = denied ? "denied" : "failed";
      placeSheet({type: "none"}, p => { fresh(); H.place = p; H.set.place = true; homeWords(); applyPlace(p); }); };
    if (!navigator.geolocation) return no(true);
    if (btn) btn.textContent = "Finding you...";
    $("#findIt").textContent = "Finding you...";
    let over = false; const t = setTimeout(() => { over = true; $("#findIt").textContent = "Find it"; no(); }, 12000);
    navigator.geolocation.getCurrentPosition(p => { if (over) return; clearTimeout(t); $("#findIt").textContent = "Find it"; done();
      const me = {lat: p.coords.latitude, lng: p.coords.longitude}, m = metroAt(me);
      if (!m) { // Outside every metro we cover: name the area (rounded to about 1 km for the lookup), then say coming soon.
        fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=10&lat=${me.lat.toFixed(2)}&lon=${me.lng.toFixed(2)}`).then(r => r.ok ? r.json() : null).catch(() => null).then(x => {
          const ad = (x && x.address) || {}; comingSoon(ad.city || ad.town || ad.village || ad.county || "your area", "location", {lat: me.lat, lng: me.lng, region: ad.state || "", country: (ad.country_code || "").toUpperCase()}); });
        return;
      }
      GEO = ""; state.me = me; state.metro = m.id; state.place = null; state.city = "all"; state.dist = 10; if (cb) cb(); go();
    }, err => { if (over) return; clearTimeout(t); $("#findIt").textContent = "Find it"; no(err && err.code === 1); }, {timeout: 10000, maximumAge: 600000});
  }

  // ---------- Header: search icon, menu ----------
  const menu = $("#menu");
  function closeMenu(){ if (menu.hidden) return; menu.hidden = true; $("#mBtn").setAttribute("aria-expanded", "false"); }
  $("#mBtn").addEventListener("click", e => { e.stopPropagation(); const open = menu.hidden; menu.hidden = !open; $("#mBtn").setAttribute("aria-expanded", String(open));
    if (open) { $("#top").classList.remove("searching"); $("#sBtn").setAttribute("aria-expanded", "false"); } });
  $("#sBtn").addEventListener("click", () => { const on = !$("#top").classList.contains("searching"); $("#top").classList.toggle("searching", on); $("#sBtn").setAttribute("aria-expanded", String(on)); closeMenu(); if (on) $("#q2").focus(); });
  document.addEventListener("click", e => { if (!menu.hidden && !e.target.closest("#menu,#mBtn")) closeMenu(); });
  menu.addEventListener("click", e => { if (e.target.closest("a")) closeMenu(); });
  document.addEventListener("keydown", e => { if (e.key === "Escape") { closeSheet(); closeMenu(); $("#top").classList.remove("searching"); } });
  $("#homeLink").addEventListener("click", e => { e.preventDefault(); if (location.hash) history.pushState("", "", keepUrl()); show("home"); });
  window.FYRrender = () => { if (!$("#rview").hidden) render(); };
  window.FYRsearch = (drink) => { if (drink) state.drink = drink; fresh(); state.own = false; state.city = "all"; state.me = null; state.place = null; go(); };
  // Routes app.js owns: home/results (no hash) and #for-shops.
  function route(){
    const h = location.hash.slice(1);
    closeSheet(); closeMenu();
    if (h === "for-shops") show("shops");
    else if (!h) show(lastMain === "results" && $("#grid").innerHTML ? "results" : "home");
  }
  window.addEventListener("hashchange", route);
  if (location.hash === "#for-shops") show("shops");
})();
