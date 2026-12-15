// Find Your Roast: map view of the current results (Leaflet + OpenStreetMap tiles, loaded only when the map is opened).
(function(){
  const $ = s => document.querySelector(s);
  const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  let map = null, layer = null, loading = null, on = false;
  function lib(){
    if (window.L) return Promise.resolve();
    if (loading) return loading;
    loading = new Promise((ok, no) => {
      const c = document.createElement("link"); c.rel = "stylesheet"; c.href = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css";
      c.integrity = "sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY="; c.crossOrigin = ""; document.head.appendChild(c);
      const s = document.createElement("script"); s.src = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js";
      s.integrity = "sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo="; s.crossOrigin = ""; s.onload = ok; s.onerror = no; document.head.appendChild(s);
    });
    return loading;
  }
  function pin(n, cls){ return L.divIcon({className: "fpin" + (cls ? " " + cls : ""), html: `<span>${n}</span>`, iconSize: [30, 30], iconAnchor: [15, 15], popupAnchor: [0, -14]}); }
  function draw(){
    const R = window.FYRlist; if (!map || !R) return;
    layer.clearLayers();
    const pts = [];
    if (R.origin) { const m = L.marker([R.origin.lat, R.origin.lng], {icon: pin("", "me"), interactive: false}); layer.addLayer(m); pts.push([R.origin.lat, R.origin.lng]); }
    R.list.forEach((s, i) => {
      if (!s.lat) return;
      const m = L.marker([s.lat, s.lng], {icon: pin(i + 1)});
      m.bindPopup(`<b>${esc(s.name)}</b><br><span>${esc([s.neighborhood, s.city].filter(Boolean).filter((v,k,a)=>a.indexOf(v)===k).join(", "))}</span><br>` +
        `<a href="${esc(s.menu_url || s.website)}" target="_blank" rel="noopener">See their menu</a> · <a href="https://www.google.com/maps/dir/?api=1&destination=${s.lat},${s.lng}" target="_blank" rel="noopener">Directions</a>`);
      layer.addLayer(m); pts.push([s.lat, s.lng]);
    });
    // With a center (town, ZIP or your location), frame the center and the closest 8 shops.
    const fit = R.origin ? pts.slice(0, 9) : pts;
    if (fit.length > 1) map.fitBounds(fit, {padding: [30, 30], maxZoom: 14});
    else if (pts.length) map.setView(pts[0], 13);
    else map.setView([33.85, -84.4], 9);
  }
  function setView(m){
    on = m;
    $("#vMap").classList.toggle("on", on); $("#vList").classList.toggle("on", !on);
    $("#vMap").setAttribute("aria-pressed", on); $("#vList").setAttribute("aria-pressed", !on);
    $("#mapbox").hidden = !on; $("#grid").hidden = on;
    if (!on) return;
    lib().then(() => {
      if (!map) {
        map = L.map("map", {scrollWheelZoom: false});
        L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'}).addTo(map);
        layer = L.layerGroup().addTo(map);
      }
      setTimeout(() => { map.invalidateSize(); draw(); }, 30);
    }).catch(() => { $("#map").innerHTML = '<p class="meta" style="padding:20px">The map could not load. Try again in a moment.</p>'; });
  }
  $("#vList").addEventListener("click", () => setView(false));
  $("#vMap").addEventListener("click", () => setView(true));
  window.FYRmap = { update(){ if (on) draw(); } };
})();
