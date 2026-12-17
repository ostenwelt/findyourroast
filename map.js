// Find Your Roast: map view of the current results. Google Maps (browser key locked to findyourroast.com, Maps JavaScript API only,
// capped at 300 map loads a day so it stays inside Google's free monthly allowance). Falls back to OpenStreetMap if Google can't load.
(function(){
  const $ = s => document.querySelector(s);
  const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const KEY = "AIzaSyAOhmrnIXmBrteA3R0NM1vV4E9u-upQkVQ";
  // Warm, muted map that matches the site: cream land, soft roads, no business pins (only ours).
  const STYLE = [
    {elementType: "geometry", stylers: [{color: "#efe8dc"}]},
    {elementType: "labels.text.fill", stylers: [{color: "#5b4f45"}]},
    {elementType: "labels.text.stroke", stylers: [{color: "#f6f1e8"}]},
    {featureType: "poi", stylers: [{visibility: "off"}]},
    {featureType: "poi.park", elementType: "geometry", stylers: [{visibility: "on"}, {color: "#dfe3cf"}]},
    {featureType: "transit", stylers: [{visibility: "off"}]},
    {featureType: "road", elementType: "geometry", stylers: [{color: "#fbf8f2"}]},
    {featureType: "road", elementType: "labels.icon", stylers: [{visibility: "off"}]},
    {featureType: "road.highway", elementType: "geometry", stylers: [{color: "#e6d3b8"}]},
    {featureType: "road.highway", elementType: "geometry.stroke", stylers: [{color: "#d6c0a0"}]},
    {featureType: "water", elementType: "geometry", stylers: [{color: "#cfdcdc"}]},
    {featureType: "administrative", elementType: "geometry.stroke", stylers: [{color: "#cbbba5"}]}
  ];
  let mode = null, map = null, marks = [], info = null, loading = null, on = false;
  let lmap = null, llayer = null;
  const popup = s => `<div class="gpop"><b>${esc(s.name)}</b><br><span>${esc([s.neighborhood, s.city].filter(Boolean).filter((v,k,a)=>a.indexOf(v)===k).join(", "))}</span><br>` +
    `<a href="${esc(s.menu_url || s.website)}" target="_blank" rel="noopener">See their menu</a> · <a href="https://www.google.com/maps/dir/?api=1&destination=${s.lat},${s.lng}" target="_blank" rel="noopener">Directions</a></div>`;
  function loadGoogle(){
    if (window.google && google.maps && google.maps.Map) return Promise.resolve();
    return new Promise((ok, no) => {
      window.FYRgmOK = ok;
      window.gm_authFailure = () => { mode = "osm"; map = null; build(); };
      const s = document.createElement("script");
      s.src = "https://maps.googleapis.com/maps/api/js?key=" + KEY + "&v=weekly&callback=FYRgmOK";
      s.async = true; s.onerror = no; document.head.appendChild(s);
      setTimeout(() => no(new Error("timeout")), 12000);
    });
  }
  function leaflet(){
    if (window.L) return Promise.resolve();
    return new Promise((ok, no) => {
      const c = document.createElement("link"); c.rel = "stylesheet"; c.href = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css";
      c.integrity = "sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY="; c.crossOrigin = ""; document.head.appendChild(c);
      const s = document.createElement("script"); s.src = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js";
      s.integrity = "sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo="; s.crossOrigin = ""; s.onload = ok; s.onerror = no; document.head.appendChild(s);
    });
  }
  const dot = (n, me) => ({
    url: "data:image/svg+xml;charset=UTF-8," + encodeURIComponent(me
      ? '<svg xmlns="http://www.w3.org/2000/svg" width="22" height="22"><circle cx="11" cy="11" r="7" fill="#C4462B" stroke="#fff" stroke-width="3"/></svg>'
      : '<svg xmlns="http://www.w3.org/2000/svg" width="30" height="30"><circle cx="15" cy="15" r="13" fill="#221E1B" stroke="#F6F1E8" stroke-width="2"/></svg>'),
    scaledSize: new google.maps.Size(me ? 22 : 30, me ? 22 : 30), anchor: new google.maps.Point(me ? 11 : 15, me ? 11 : 15)
  });
  function drawGoogle(R){
    marks.forEach(m => m.setMap(null)); marks = [];
    const b = new google.maps.LatLngBounds(); let n = 0;
    if (R.origin) { marks.push(new google.maps.Marker({map, position: R.origin, icon: dot(0, true), clickable: false, zIndex: 999})); b.extend(R.origin); n++; }
    R.list.forEach((s, i) => {
      if (!s.lat) return;
      const m = new google.maps.Marker({map, position: {lat: s.lat, lng: s.lng}, icon: dot(i + 1), title: s.name, zIndex: 500 - i,
        label: {text: String(i + 1), color: "#F6F1E8", fontSize: "12px", fontWeight: "600", fontFamily: "Schibsted Grotesk, Arial, sans-serif"}});
      m.addListener("click", () => { if (window.FYRopenShop) window.FYRopenShop(i); else { info.setContent(popup(s)); info.open({map, anchor: m}); } });
      marks.push(m);
      if (!R.origin || n < 9) { b.extend(m.getPosition()); n++; }
    });
    if (R.sponsor && R.sponsor.s.lat) { const s = R.sponsor.s;
      const sm = new google.maps.Marker({map, position: {lat: s.lat, lng: s.lng}, title: "Sponsored: " + s.name, zIndex: 1000,
        icon: {url: "data:image/svg+xml;charset=UTF-8," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="36" height="36"><circle cx="18" cy="18" r="16" fill="#B58E62" stroke="#F6F1E8" stroke-width="2"/><path d="M18 9l2.6 5.6 6 .6-4.5 4 1.3 6-5.4-3.1-5.4 3.1 1.3-6-4.5-4 6-.6z" fill="#F6F1E8"/></svg>'), scaledSize: new google.maps.Size(36, 36), anchor: new google.maps.Point(18, 18)}});
      sm.addListener("click", () => window.FYRopenShop && window.FYRopenShop(R.sponsor.i)); marks.push(sm); b.extend(sm.getPosition()); n++; }
    if (n > 1) { map.fitBounds(b, 30); google.maps.event.addListenerOnce(map, "idle", () => { if (map.getZoom() > 15) map.setZoom(15); }); }
    else if (n === 1) { map.setCenter(b.getCenter()); map.setZoom(14); }
    else { map.setCenter(window.FYRcenter()); map.setZoom(9); }
  }
  function drawOsm(R){
    llayer.clearLayers(); const pts = [];
    const pin = (n, cls) => L.divIcon({className: "fpin" + (cls ? " " + cls : ""), html: `<span>${n}</span>`, iconSize: [30, 30], iconAnchor: [15, 15], popupAnchor: [0, -14]});
    if (R.origin) { llayer.addLayer(L.marker([R.origin.lat, R.origin.lng], {icon: pin("", "me"), interactive: false})); pts.push([R.origin.lat, R.origin.lng]); }
    R.list.forEach((s, i) => { if (!s.lat) return; const mk = L.marker([s.lat, s.lng], {icon: pin(i + 1)}); if (window.FYRopenShop) mk.on("click", () => window.FYRopenShop(i)); else mk.bindPopup(popup(s)); llayer.addLayer(mk); pts.push([s.lat, s.lng]); });
    if (R.sponsor && R.sponsor.s.lat) { const s = R.sponsor.s, mk = L.marker([s.lat, s.lng], {icon: pin("★", "spon"), zIndexOffset: 1000, title: "Sponsored: " + s.name}); if (window.FYRopenShop) mk.on("click", () => window.FYRopenShop(R.sponsor.i)); llayer.addLayer(mk); }
    const fit = (R.origin ? pts.slice(0, 9) : pts).concat(R.sponsor && R.sponsor.s.lat ? [[R.sponsor.s.lat, R.sponsor.s.lng]] : []);
    if (fit.length > 1) lmap.fitBounds(fit, {padding: [30, 30], maxZoom: 14}); else if (pts.length) lmap.setView(pts[0], 13); else { const c = window.FYRcenter(); lmap.setView([c.lat, c.lng], 9); }
  }
  function draw(){ const R = window.FYRlist; if (!R) return; if (mode === "google" && map) drawGoogle(R); else if (mode === "osm" && lmap) drawOsm(R); }
  function build(){
    if (mode !== "osm") {
      return loadGoogle().then(() => {
        if (mode === "osm") return;
        mode = "google";
        if (!map) { map = new google.maps.Map($("#map"), {center: window.FYRcenter(), zoom: 9, styles: STYLE, mapTypeControl: false, streetViewControl: false, fullscreenControl: false, clickableIcons: false, gestureHandling: desk.matches ? "greedy" : "cooperative"}); info = new google.maps.InfoWindow(); }
        draw();
      }).catch(() => { mode = "osm"; build(); });
    }
    return leaflet().then(() => {
      if (!lmap) { $("#map").innerHTML = ""; lmap = L.map("map", {scrollWheelZoom: false});
        L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'}).addTo(lmap);
        llayer = L.layerGroup().addTo(lmap); }
      setTimeout(() => { lmap.invalidateSize(); draw(); }, 30);
    }).catch(() => { $("#map").innerHTML = '<p class="meta" style="padding:20px">The map could not load. Try again in a moment.</p>'; });
  }
  // The map stays closed until the Map button is pressed. Phone: it swaps the list for the map. Computer: it opens beside the list.
  const desk = window.matchMedia("(min-width: 1024px)");
  const visible = () => !$("#rview").hidden && document.body.classList.contains("mapon");
  let built = false;
  function update(){
    if (!visible()) return;
    if (!built) { built = true; build(); }
    else if (mode === "google" && map) { google.maps.event.trigger(map, "resize"); draw(); }
    else if (mode === "osm" && lmap) { lmap.invalidateSize(); draw(); }
  }
  function setPhoneMap(m){
    document.body.classList.toggle("mapon", m);
    label(); $("#vMap").setAttribute("aria-pressed", String(m));
    if (!desk.matches) window.scrollTo(0, 0);
    update();
  }
  $("#vMap").addEventListener("click", () => setPhoneMap(!document.body.classList.contains("mapon")));
  function label(){ const on = document.body.classList.contains("mapon"); $("#vMapLbl").textContent = on ? (desk.matches ? "Hide map" : "List") : "Map"; }
  desk.addEventListener("change", () => { label(); update(); });
  window.addEventListener("hashchange", () => { if (document.body.classList.contains("mapon")) setPhoneMap(false); });
  window.FYRmap = { update, list: () => setPhoneMap(false) };
})();
