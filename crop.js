// Find Your Roast: photo crop step (Dec 20, 2026, Marcio: "we need to be able to crop the profile pic").
// No library. Drag to move, pinch / slider / mouse wheel to zoom. Crops on the device and returns a JPEG data URL,
// or null when the person cancels.
//   FYRcrop(file, {ratio: 1, round: true, out: [512, 512], title: "Move and zoom"})
(function () {
  const ZMAX = 4;
  window.FYRcrop = function (file, o) {
    o = Object.assign({ratio: 1, round: false, out: [512, 512], title: "Move and zoom your photo"}, o || {});
    return new Promise(resolve => {
      if (!file || !/^image\//.test(file.type || "image/")) return resolve(null);
      const url = URL.createObjectURL(file), img = new Image();
      img.onerror = () => { URL.revokeObjectURL(url); alert("We couldn't open that photo. Try a JPEG or PNG."); resolve(null); };
      img.onload = () => open();
      img.src = url;

      function open() {
        const iw = img.naturalWidth, ih = img.naturalHeight;
        const box = document.createElement("div");
        box.className = "crop"; box.setAttribute("role", "dialog"); box.setAttribute("aria-modal", "true"); box.setAttribute("aria-label", o.title);
        box.innerHTML = `<div class="crop-in">
            <h2 class="crop-h">${o.title}</h2>
            <div class="crop-stage${o.round ? " round" : ""}"><img alt="" draggable="false"><span class="crop-mask"></span></div>
            <label class="crop-zoom"><span class="vh">Zoom</span><span aria-hidden="true" class="crop-mi">−</span><input type="range" min="1" max="${ZMAX}" step="0.01" value="1"><span aria-hidden="true" class="crop-mi">+</span></label>
            <p class="crop-tip">Drag to move. Pinch or use the slider to zoom.</p>
            <div class="crop-act"><button type="button" class="tlink" data-x>Cancel</button><button type="button" class="btn" data-ok>Save</button></div>
          </div>`;
        document.body.appendChild(box);
        document.documentElement.classList.add("crop-open");
        const stage = box.querySelector(".crop-stage"), pic = stage.querySelector("img"), range = box.querySelector("input");
        pic.src = url;
        let W, H, base, z = 1, x = 0, y = 0;
        const size = () => {
          const maxW = Math.min(window.innerWidth - 48, 440), maxH = window.innerHeight - 260;
          W = Math.round(Math.min(maxW, maxH * o.ratio)); H = Math.round(W / o.ratio);
          stage.style.width = W + "px"; stage.style.height = H + "px";
          base = Math.max(W / iw, H / ih);
        };
        const clamp = () => { const s = base * z; x = Math.min(0, Math.max(W - iw * s, x)); y = Math.min(0, Math.max(H - ih * s, y)); };
        const draw = () => { clamp(); const s = base * z; pic.style.width = iw * s + "px"; pic.style.height = ih * s + "px"; pic.style.transform = `translate(${x}px,${y}px)`; range.value = z; };
        // Zoom around a point (stage coordinates), so what's under the fingers stays put.
        const zoomTo = (nz, cx = W / 2, cy = H / 2) => { nz = Math.min(ZMAX, Math.max(1, nz)); const k = nz / z; x = cx - (cx - x) * k; y = cy - (cy - y) * k; z = nz; draw(); };
        size(); x = (W - iw * base) / 2; y = (H - ih * base) / 2; draw();

        const pts = new Map(); let last = null;
        const local = e => { const r = stage.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
        const gesture = () => { const p = [...pts.values()];
          if (p.length === 1) return {cx: p[0][0], cy: p[0][1], d: 0};
          return {cx: (p[0][0] + p[1][0]) / 2, cy: (p[0][1] + p[1][1]) / 2, d: Math.hypot(p[0][0] - p[1][0], p[0][1] - p[1][1])}; };
        stage.addEventListener("pointerdown", e => { stage.setPointerCapture(e.pointerId); pts.set(e.pointerId, local(e)); last = gesture(); e.preventDefault(); });
        stage.addEventListener("pointermove", e => { if (!pts.has(e.pointerId)) return; pts.set(e.pointerId, local(e)); const g = gesture();
          x += g.cx - last.cx; y += g.cy - last.cy;
          if (g.d && last.d) zoomTo(z * g.d / last.d, g.cx, g.cy); else draw();
          last = g; });
        const up = e => { pts.delete(e.pointerId); last = pts.size ? gesture() : null; };
        stage.addEventListener("pointerup", up); stage.addEventListener("pointercancel", up);
        stage.addEventListener("wheel", e => { e.preventDefault(); const [cx, cy] = local(e); zoomTo(z * Math.exp(-e.deltaY / 400), cx, cy); }, {passive: false});
        range.addEventListener("input", () => zoomTo(+range.value));
        const onResize = () => { const fx = (W / 2 - x) / (base * z), fy = (H / 2 - y) / (base * z); size(); x = W / 2 - fx * base * z; y = H / 2 - fy * base * z; draw(); };
        window.addEventListener("resize", onResize);

        const finish = val => { window.removeEventListener("resize", onResize); document.removeEventListener("keydown", key);
          box.remove(); document.documentElement.classList.remove("crop-open"); URL.revokeObjectURL(url); resolve(val); };
        const key = e => { if (e.key === "Escape") finish(null); };
        document.addEventListener("keydown", key);
        box.querySelector("[data-x]").addEventListener("click", () => finish(null));
        box.querySelector("[data-ok]").addEventListener("click", () => {
          const s = base * z, c = document.createElement("canvas"); [c.width, c.height] = o.out;
          const g = c.getContext("2d"); g.imageSmoothingQuality = "high";
          g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height);
          g.drawImage(img, -x / s, -y / s, W / s, H / s, 0, 0, c.width, c.height);
          finish(c.toDataURL("image/jpeg", .86));
        });
        box.querySelector("[data-ok]").focus();
      }
    });
  };
})();
