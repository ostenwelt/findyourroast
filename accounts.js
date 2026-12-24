// Find Your Roast accounts pages: #signin, #me (profile, saved shops, lists), #owner (edit your listing), and the Save sheet.
// Talks only to window.FYRauth. Accounts are on for everyone; ?accounts=0 hides them.
(function(){
  const A = window.FYRauth, D = window.FYR, $ = s => document.querySelector(s);
  const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const I = window.FYRicons, S = window.FYRsheet;
  const shop = id => D.shops.find(s => s.id === id);
  const lab = id => (D.drinks.find(d => d.id === id) || {}).label || id;
  const DR = D.drinks.filter(d => d.id !== "any").map(d => d.id);
  const BOX = on => on ? I.CHECK : '<svg class="ck" width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="8.5" fill="none" stroke="#B5B0A4" stroke-width="1.5"/></svg>';
  const msg = (el, t) => { if (el) el.textContent = t; };

  if (!A || !A.enabled) {
    // Keep the pages unreachable while accounts are off.
    const off = () => { if (/^#(signin|me|owner)$/.test(location.hash)) { history.replaceState("", "", location.pathname + location.search); window.FYRshow("home"); } };
    window.addEventListener("hashchange", off); off();
    return;
  }
  document.querySelectorAll("[data-acct]").forEach(el => el.hidden = false);
  $("#claimSoon").hidden = true;
  // Signed in = a saved session exists (checked in the background; a rejected one signs out quietly).
  const links = () => { const u = A.user() || (A.session && A.session()); document.documentElement.setAttribute("data-acct", u ? "in" : "out"); document.querySelectorAll("[data-acctlink]").forEach(a => a.setAttribute("href", u ? "#me" : "#signin")); };
  const usual = () => { const u = A.user(); if (u && u.drinks.length && window.FYRhome) window.FYRhome.setDrink(u.drinks[0]); };
  A.onChange(() => { links(); usual(); }); links(); usual();
  let next = null; // where to go after signing in
  window.FYRsigninNext = h => { next = h; }; // field notes: come back to the note after signing in

  /* ---------- Sign in ---------- */
  function signin(){
    const m = $("#signinMain"), local = A.backend === "local";
    m.innerHTML = `<h2 class="acth">Keep your coffee places in one spot.</h2>
      <p class="lede">Save shops, make lists for a trip or a work day, and set your usual drink so every search starts with it.</p>
      ${local ? `<button type="button" class="btn line wide" id="gBtn"><span class="g" aria-hidden="true">G</span>Continue with Google</button>
      <div class="or"><span>or</span></div>` : ""}
      <form id="otpForm" class="stack" autocomplete="on">
        <label class="vh" for="otpEmail">Your email</label>
        <input class="input" id="otpEmail" type="email" inputmode="email" autocomplete="email" placeholder="Your email" required>
        <button class="btn wide" type="submit">Email me a sign-in code</button>
      </form>
      <form id="codeForm" class="stack" hidden autocomplete="off">
        <p class="meta" id="codeFor"></p>
        <label class="vh" for="otpCode">Six-digit code</label>
        <input class="input code" id="otpCode" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="6-digit code" required>
        <button class="btn wide" type="submit">Sign in</button>
        <button type="button" class="tlink" id="otpBack">Use a different email</button>
      </form>
      <p class="formmsg" id="otpMsg" role="status"></p>
      <p class="small">No password to remember. We never post or share anything for you.</p>
      <p class="consent">By continuing you agree to the <a href="terms/" target="_blank" rel="noopener">Terms</a> and <a href="privacy/" target="_blank" rel="noopener">Privacy Policy</a>.</p>
      ${local ? `<p class="small testnote">Test mode: accounts are saved in this browser only, and no email is sent.</p>` : ""}`;
    const done = () => { const to = next || "#me"; next = null; location.hash = to; };
    if ($("#gBtn")) $("#gBtn").addEventListener("click", () => A.signInWithGoogle().then(done).catch(e => msg($("#otpMsg"), e.message)));
    $("#otpForm").addEventListener("submit", e => { e.preventDefault(); const em = $("#otpEmail").value;
      A.signInWithOtp(em).then(r => { $("#otpForm").hidden = true; $("#codeForm").hidden = false; $("#codeFor").textContent = `We sent a code to ${em.trim()}.` + (r.testCode ? ` Test code: ${r.testCode}` : ""); msg($("#otpMsg"), ""); $("#otpCode").focus(); })
        .catch(err => msg($("#otpMsg"), err.message)); });
    $("#codeForm").addEventListener("submit", e => { e.preventDefault(); A.verifyOtp($("#otpEmail").value, $("#otpCode").value).then(done).catch(err => msg($("#otpMsg"), err.message)); });
    $("#otpBack").addEventListener("click", () => { $("#codeForm").hidden = true; $("#otpForm").hidden = false; msg($("#otpMsg"), ""); });
  }

  /* ---------- Save sheet ---------- */
  function saveSheet(s, after){
    const u = A.user(); if (!u) { next = location.hash || ""; S.close(); location.hash = "#signin"; return; }
    const draw = () => A.getLists().then(lists => {
      const saved = A.isSaved(s.id);
      S.open(`<h3 class="sh" id="sheetTitle">Save ${esc(s.name)}</h3>
        <ul class="opts">
          <li><button type="button" class="opt" data-saved>${I.HEART(true)}<span class="ot"><span class="ol">Saved shops</span></span>${BOX(saved)}</button></li>
          ${lists.map(l => `<li><button type="button" class="opt" data-list="${esc(l.id)}"><span class="sp"></span><span class="ot"><span class="ol">${esc(l.name)}</span><span class="od">${l.shops.length} ${l.shops.length === 1 ? "shop" : "shops"}</span></span>${BOX(l.shops.includes(s.id))}</button></li>`).join("")}
        </ul>
        <form class="field sm newlist" id="nlForm" autocomplete="off"><span class="plus" aria-hidden="true">+</span><input id="nlName" maxlength="40" aria-label="New list name" placeholder="New list"><button type="submit" class="tlink">Add</button></form>
        <button type="button" class="btn wide" data-close>Done</button>`, after);
      const body = $("#sheetBody");
      body.querySelector(".opts").addEventListener("click", e => {
        if (e.target.closest("[data-saved]")) { (A.isSaved(s.id) ? A.unsaveShop(s.id) : A.saveShop(s.id)).then(draw); return; }
        const b = e.target.closest("[data-list]"); if (!b) return;
        A.getLists().then(ls => { const l = ls.find(x => x.id === b.dataset.list); return (l.shops.includes(s.id) ? A.removeFromList(l.id, s.id) : A.addToList(l.id, s.id)); }).then(draw);
      });
      $("#nlForm").addEventListener("submit", e => { e.preventDefault(); const n = $("#nlName").value.trim(); if (!n) return; A.createList(n).then(l => A.addToList(l.id, s.id)).then(draw); });
    });
    if (!A.isSaved(s.id)) A.saveShop(s.id).then(draw); else draw();
  }
  window.FYRaccounts = {save: saveSheet};

  /* ---------- Profile ---------- */
  const avatar = (u, size) => u.avatar ? `<img class="ava" src="${esc(u.avatar)}" alt="" width="${size}" height="${size}">` : `<span class="ava" style="width:${size}px;height:${size}px;font-size:${Math.round(size * .42)}px" aria-hidden="true">${esc((u.name || u.username || u.email || "?").trim()[0].toUpperCase())}</span>`;
  const shopRow = (s, extra) => `<li class="srow"><button type="button" class="srow-b" data-open="${esc(s.id)}"><span class="th" style="background-image:url('photos/${(D.photoFor._)[s.id.length % 2]}.jpg')"></span><span class="ot"><span class="ol">${esc(s.name)}</span><span class="od">${esc(s.city || "")}${s.roastsOwn ? " · Roasts its own" : ""}</span></span></button>${extra}</li>`;
  function me(){
    const u = A.user(), m = $("#meMain");
    if (!u) { next = "#me"; location.hash = "#signin"; return; }
    A.getLists().then(lists => A.getClaims().then(claims => {
      const saved = u.saved.map(shop).filter(Boolean);
      m.innerHTML = `<div class="prof">${avatar(u, 72)}<div><h2 class="acth sm">${esc(u.name || "Your profile")}</h2><div class="meta">${u.username ? "@" + esc(u.username) : `<button type="button" class="tlink" data-edit>Pick a username</button>`}</div></div><button type="button" class="tlink edit" data-edit>Edit</button></div>${aboutOf(u)}
        <section class="blk"><div class="bh"><h3>My drinks</h3><button type="button" class="tlink" data-drinks>${u.drinks.length ? "Change" : "Add"}</button></div>
          <p class="plain">${u.drinks.length ? esc(u.drinks.map(lab).join(" · ")) : "Pick your usual drinks and every search starts with the first one."}</p></section>
        <section class="blk"><div class="bh"><h3>Saved shops</h3><span class="meta">${saved.length}</span></div>
          ${saved.length ? `<ul class="slist">${saved.map(s => shopRow(s, `<button type="button" class="heart on" data-unsave="${esc(s.id)}" aria-label="Remove ${esc(s.name)} from saved">${I.HEART(true)}</button>`)).join("")}</ul>` : `<p class="plain meta">Tap the heart on any shop to save it here.</p>`}</section>
        <section class="blk"><div class="bh"><h3>My lists</h3><button type="button" class="tlink" data-newlist>New list +</button></div>
          ${lists.length ? `<ul class="lists">${lists.map(l => `<li><details><summary><span>${esc(l.name)}</span><span class="meta">${l.shops.length} ${l.shops.length === 1 ? "shop" : "shops"}</span></summary>
            ${l.shops.length ? `<ul class="slist">${l.shops.map(shop).filter(Boolean).map(s => shopRow(s, `<button type="button" class="tlink" data-rm="${esc(l.id)}|${esc(s.id)}">Remove</button>`)).join("")}</ul>` : `<p class="meta plain">Empty. Save a shop to this list from its card.</p>`}
            <button type="button" class="tlink danger" data-dellist="${esc(l.id)}">Delete list</button></details></li>`).join("")}</ul>` : `<p class="plain meta">Make a list for a road trip, a work day, or shops to try.</p>`}</section>
        ${claims.length ? `<section class="blk"><div class="bh"><h3>Your shops</h3></div><ul class="slist">${claims.map(c => shop(c.shop)).filter(Boolean).map(s => shopRow(s, `<a class="tlink" href="#owner" data-own="${esc(s.id)}">Edit listing</a>`)).join("")}</ul></section>` : ""}
        ${saved.length || claims.length || lists.some(l => l.shops.length) ? `<p class="meta plain">Stock photos, not the shops' own.</p>` : ""}
        <div class="soon"><span>Recipes</span><span>Coming soon</span></div>
        <button type="button" class="tlink out" data-out>Sign out</button>
        <p class="delacct"><button type="button" class="tlink danger" data-delme>Delete my account</button><span class="meta" id="delMsg" role="status"></span></p>`;
      notices(m); findMe(m); passport(m);
    }));
  }
  // What happened to my own posts and photos after a request about an intimate image. The words come from the server (Valerie's).
  function notices(m){
    const call = b => fetch("https://jhuuvdzdtfbkyhvjrpmd.supabase.co/functions/v1/fyr-intel", {method: "POST", headers: {"content-type": "application/json", "x-fyr-session": A.session()}, body: JSON.stringify(b)}).then(r => r.json());
    call({mode: "intimate_notices"}).then(r => {
      if (!r.notices || !r.notices.length || !m.querySelector(".prof")) return;
      const box = document.createElement("section"); box.className = "blk"; box.setAttribute("aria-label", "About your posts");
      box.innerHTML = r.notices.map(n => `<div class="plain" style="margin:0 0 14px"><p style="margin:0 0 6px">${esc(n.text)}</p>${n.post ? `<p class="meta" style="margin:0 0 6px">Post ${Number(n.post)}</p>` : ""}${n.canAsk ? `<button type="button" class="tlink" data-ask="${Number(n.id)}">Ask a person to check</button>` : n.asked ? `<p class="meta" style="margin:0">A person will check it.</p>` : ""}</div>`).join("");
      m.querySelector(".prof").after(box);
      box.addEventListener("click", e => { const b = e.target.closest("[data-ask]"); if (!b) return; e.stopPropagation(); b.disabled = true;
        call({mode: "intimate_ask", id: Number(b.dataset.ask)}).then(x => { if (x.ok) { const p = document.createElement("p"); p.className = "meta"; p.setAttribute("role", "status"); p.textContent = "A person will check it."; b.replaceWith(p); } else b.disabled = false; }, () => { b.disabled = false; }); });
    }).catch(() => {});
  }
  // "Let people find me in search", and the one-time notice about follows and search. Shows once the server says so (words: Valerie, Dec 24, 2026).
  function findMe(m){
    const call = b => fetch("https://jhuuvdzdtfbkyhvjrpmd.supabase.co/functions/v1/fyr-intel", {method: "POST", headers: {"content-type": "application/json", "x-fyr-session": A.session()}, body: JSON.stringify(b)}).then(r => r.json());
    call({mode: "config"}).then(k => {
      if ((!k.search && !k.followNotice) || typeof k.searchShow !== "boolean" || !m.querySelector(".prof") || m.querySelector("#findMe")) return;
      const box = document.createElement("section"); box.className = "blk";
      box.innerHTML = `<div class="bh"><h3>Settings</h3></div>${k.followNotice ? `<div id="fnote" style="margin:6px 0 18px"><p class="plain" style="margin:0 0 8px">New: people can follow you, and find you by your username or display name. You can turn off being found in Settings.</p><button type="button" class="tlink" id="fnOk">OK</button></div>` : ""}
        <label class="tog" style="margin-top:10px"><span>Let people find me in search</span><input type="checkbox" id="findMe" ${k.searchShow ? "checked" : ""}><span class="sw" aria-hidden="true"></span></label>
        <p class="meta">When this is off, you don't show up when people search names. Anyone who knows your @username can still open your profile.</p><p class="formmsg" id="fmMsg" role="status"></p>`;
      if (k.followNotice) m.querySelector(".prof").after(box); else m.querySelector(".soon").before(box);
      const f = box.querySelector("#findMe"), ok = box.querySelector("#fnOk");
      f.addEventListener("change", () => { f.disabled = true; const on = f.checked; const bad = () => { f.checked = !on; msg(box.querySelector("#fmMsg"), "Could not save. Try again."); };
        call({mode: "search_setting", show: on}).then(r => { if (r.show !== on) bad(); else msg(box.querySelector("#fmMsg"), ""); }, bad).then(() => { f.disabled = false; }); });
      if (ok) ok.addEventListener("click", e => { e.stopPropagation(); ok.disabled = true; call({mode: "follow_notice_seen"}).then(r => { if (r.ok) box.querySelector("#fnote").remove(); else ok.disabled = false; }, () => { ok.disabled = false; }); });
    }).catch(() => {});
  }
  // The Passport question (words: Valerie, Dec 24, 2026). Asked once, here or in the app, after someone's first logged shop. Leaving without an answer keeps the Passport hidden.
  function passport(m){
    if (!A.passportAsk) return;
    Promise.all([A.passportAsk(), fetch("https://jhuuvdzdtfbkyhvjrpmd.supabase.co/functions/v1/fyr-intel", {method: "POST", headers: {"content-type": "application/json", "x-fyr-session": A.session()}, body: JSON.stringify({mode: "config"})}).then(r => r.json())]).then(([ask, k]) => {
      if (!k.profilesPublic || !m.querySelector(".prof") || m.querySelector("#passAsk")) return;
      if (ask !== true) { if (ask === "answered") passSwitch(m); return; }
      const box = document.createElement("section"); box.className = "blk"; box.id = "passAsk"; box.setAttribute("aria-labelledby", "passT");
      box.innerHTML = `<div class="bh"><h3 id="passT">Your Passport shows on your profile</h3></div><p class="plain">Others can see the shops you log and your badges. Never your dates, ratings, notes or anything else you add.</p>
        <div class="two"><button type="button" class="btn" data-pass="1">Keep it on</button><button type="button" class="btn" data-pass="0">Turn it off</button></div>
        <p class="meta">You can change this in Settings at any time.</p><p class="formmsg" role="status"></p>`;
      m.querySelector(".prof").after(box);
      box.addEventListener("click", e => { const b = e.target.closest("[data-pass]"); if (!b) return; e.stopPropagation(); const all = box.querySelectorAll("button"), bad = () => { all.forEach(x => { x.disabled = false; }); msg(box.querySelector(".formmsg"), "Could not save. Try again."); };
        all.forEach(x => { x.disabled = true; }); A.passportSet(b.dataset.pass === "1").then(ok => { if (ok) { box.remove(); passport(m); } else bad(); }, bad); });
    }).catch(() => {});
  }
  // The same switch as in the app's Settings, for people who have logged a shop and answered the question.
  function passSwitch(m){
    if (m.querySelector("#passSw") || !m.querySelector(".prof")) return;
    const box = document.createElement("section"); box.className = "blk";
    box.innerHTML = `<div class="bh"><h3>Passport</h3></div><label class="tog" style="margin-top:10px"><span>Show my Passport on my profile</span><input type="checkbox" id="passSw" ${A.passportOn() ? "checked" : ""}><span class="sw" aria-hidden="true"></span></label>
      <p class="meta">Others see the shops you've logged and your badges. Never your dates, ratings, notes or anything else you add.</p><p class="formmsg" role="status"></p>`;
    m.querySelector(".soon").before(box);
    const f = box.querySelector("#passSw");
    f.addEventListener("change", () => { f.disabled = true; const on = f.checked, bad = () => { f.checked = !on; msg(box.querySelector(".formmsg"), "Could not save. Try again."); };
      A.passportSet(on).then(ok => { if (!ok) bad(); else msg(box.querySelector(".formmsg"), ""); }, bad).then(() => { f.disabled = false; }); });
  }
  // Bio and one link. The fields show once the server says so. The link's text comes from the server: the domain only.
  const aboutOf = u => (u.bio ? `<p class="plain bio">${esc(u.bio)}</p>` : "") + (u.link ? `<p class="plain bio"><a href="${esc(u.link.url)}" target="_blank" rel="nofollow ugc noopener noreferrer" aria-label="Link added by @${esc(u.username || "you")}, opens ${esc(u.link.text)}">${esc(u.link.text)}</a></p>` : "");
  const bioOpen = () => fetch("https://jhuuvdzdtfbkyhvjrpmd.supabase.co/functions/v1/fyr-intel", {method: "POST", headers: {"content-type": "application/json", "x-fyr-session": A.session()}, body: JSON.stringify({mode: "config"})}).then(r => r.json()).then(k => !!k.profileBio, () => false);
  function editProfile(){
    const u = A.user();
    S.open(`<h3 class="sh" id="sheetTitle">Edit profile</h3>
      <form id="pf" class="stack" autocomplete="off">
        <div class="pfa">${avatar(u, 64)}<label class="tlink file">Change photo<input type="file" id="pfPhoto" accept="image/*" class="vh"></label></div>
        <label class="lbl">Name<input class="input" id="pfName" maxlength="40" value="${esc(u.name)}"></label>
        <label class="lbl">Username<span class="at"><span>@</span><input class="input" id="pfUser" maxlength="24" value="${esc(u.username || "")}" autocapitalize="off" spellcheck="false"></span></label>
        <div id="pfAbout" class="stack" hidden></div>
        <p class="formmsg" id="pfMsg" role="status"></p>
        <button class="btn wide" type="submit">Save</button>
      </form>`);
    let photo;
    bioOpen().then(on => { const box = $("#pfAbout"); if (!box || !(on || u.bio || u.link)) return;
      box.innerHTML = `<label class="lbl">Bio<textarea class="input" id="pfBio" rows="3" aria-describedby="pfBioH pfBioMsg">${esc(u.bio)}</textarea></label><p class="meta" id="pfBioH">Public. Don't share your phone number, address, school or workplace. <span id="pfBioN"></span></p>${u.bioRemoved ? `<p class="plain">We removed your bio because it breaks our rules. You can write a new one.</p>` : ""}<p class="formmsg" id="pfBioMsg" role="status"></p>
        <label class="lbl">Link<input class="input" id="pfLink" inputmode="url" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="https://" value="${esc(u.link ? u.link.url : "")}" aria-describedby="pfLinkH pfLinkMsg"></label><p class="meta" id="pfLinkH">Public. One link that starts with https://</p>${u.linkRemoved ? `<p class="plain">We removed your link because it breaks our rules. You can add a different one.</p>` : ""}<p class="formmsg" id="pfLinkMsg" role="status"></p>`;
      const n = () => { $("#pfBioN").textContent = `${[...$("#pfBio").value.replace(/\s+/g, " ").trim()].length} of 150`; }; $("#pfBio").addEventListener("input", n); n(); box.hidden = false; });
    $("#pfPhoto").addEventListener("change", e => { const f = e.target.files[0]; e.target.value = ""; if (!f) return;
      // Crop step: a circle, like the avatar shows; only the cropped 512 x 512 square is uploaded.
      FYRcrop(f, {ratio: 1, round: true, out: [512, 512], title: "Move and zoom your photo"}).then(d => { if (!d) return; photo = d;
        const a = $(".pfa .ava"); a.outerHTML = `<img class="ava" src="${photo}" alt="" width="64" height="64">`; }); });
    $("#pf").addEventListener("submit", e => { e.preventDefault();
      const p = {name: $("#pfName").value}; const un = $("#pfUser").value.trim(); if (un) p.username = un; if (photo) p.avatar = photo;
      if ($("#pfBio")) { p.bio = $("#pfBio").value; p.link = $("#pfLink").value.trim(); }
      ["#pfMsg", "#pfBioMsg", "#pfLinkMsg"].forEach(x => msg($(x), ""));
      A.updateProfile(p).then(() => { S.close(); me(); }).catch(err => { const f = {bio: "#pfBio", link: "#pfLink"}[err.field]; msg($(f ? f + "Msg" : "#pfMsg"), err.message); if (f) $(f).focus(); }); });
  }
  function drinksSheet(){
    const u = A.user(); let pick = u.drinks.slice();
    const draw = () => { $("#dlist").innerHTML = DR.map(id => `<li><button type="button" class="opt" data-d="${id}"><span class="ot"><span class="ol">${esc(lab(id))}</span></span>${BOX(pick.includes(id))}</button></li>`).join(""); };
    S.open(`<h3 class="sh" id="sheetTitle">Your usual drinks</h3><p class="meta">The first one you pick starts every search.</p><ul class="opts" id="dlist"></ul><button type="button" class="btn wide" id="dSave">Save</button>`);
    draw();
    $("#dlist").addEventListener("click", e => { const b = e.target.closest("[data-d]"); if (!b) return; const id = b.dataset.d; pick = pick.includes(id) ? pick.filter(x => x !== id) : [...pick, id]; draw(); });
    $("#dSave").addEventListener("click", () => A.updateProfile({drinks: pick}).then(() => { S.close(); me(); }));
  }
  $("#meMain").addEventListener("click", e => {
    const t = e.target.closest("button,a"); if (!t) return;
    if (t.matches("[data-edit]")) editProfile();
    else if (t.matches("[data-drinks]")) drinksSheet();
    else if (t.matches("[data-unsave]")) A.unsaveShop(t.dataset.unsave).then(me);
    else if (t.matches("[data-rm]")) { const [l, s] = t.dataset.rm.split("|"); A.removeFromList(l, s).then(me); }
    else if (t.matches("[data-dellist]")) A.deleteList(t.dataset.dellist).then(me);
    else if (t.matches("[data-newlist]")) {
      S.open(`<h3 class="sh" id="sheetTitle">New list</h3><form id="nl2" class="stack" autocomplete="off"><input class="input" id="nl2Name" maxlength="40" placeholder="Saturday road trip" aria-label="List name" required><button class="btn wide" type="submit">Create list</button></form>`);
      $("#nl2").addEventListener("submit", ev => { ev.preventDefault(); A.createList($("#nl2Name").value).then(() => { S.close(); me(); }); });
    }
    else if (t.matches("[data-out]")) A.signOut().then(() => { location.hash = ""; });
    else if (t.matches("[data-delme]")) {
      // Two taps, no pop-up: the first explains, the second deletes.
      if (!t.dataset.sure) { t.dataset.sure = "1"; t.textContent = "Tap again to delete everything"; msg($("#delMsg"), "This removes your profile, saved shops and lists for good."); return; }
      A.deleteAccount().then(() => { location.hash = ""; }).catch(err => msg($("#delMsg"), err.message));
    }
    else if (t.matches("[data-own]")) ownerShop = t.dataset.own;
    else if (t.matches("[data-open]")) { const s = shop(t.dataset.open); if (s && window.FYRsubmit) { location.hash = ""; window.FYRsubmit(s.name); } }
  });

  /* ---------- Owner: claim and edit a listing ---------- */
  let ownerShop = null;
  function owner(){
    const u = A.user(), m = $("#ownerMain");
    if (!u) { next = "#owner"; location.hash = "#signin"; return; }
    A.getClaims().then(all => {
      const claims = all.filter(x => shop(x.shop)); // a shop no longer on the site can't be edited here
      const c = claims.find(x => x.shop === ownerShop) || claims[0];
      if (!c) return claim(m);
      ownerShop = c.shop;
      if (c.status !== "verified") return pending(m, shop(c.shop), c);
      edit(m, shop(c.shop), c);
    });
  }
  function claim(m){
    const local = A.backend === "local";
    m.innerHTML = `<h2 class="acth">Claim your shop</h2>
      <p class="lede">Find your shop, then confirm it's yours. If you signed in with an email on your shop's own website, you're verified right away. If not, we'll give you a short code to add to your shop's Instagram bio.</p>
      <form id="clForm" class="stack" autocomplete="off">
        <label class="lbl">Your shop<input class="input" id="clQ" list="clShops" placeholder="Start typing your shop's name" required></label>
        <datalist id="clShops">${D.shops.slice().sort((a, b) => a.name.localeCompare(b.name)).map(s => `<option value="${esc(s.name)}${s.city ? " (" + esc(s.city) + ")" : ""}"></option>`).join("")}</datalist>
        <p class="formmsg" id="clMsg" role="status"></p>
        <button class="btn wide" type="submit">Claim this shop</button>
        <p class="consent">By continuing you agree to the <a href="terms/" target="_blank" rel="noopener">Terms</a> and <a href="privacy/" target="_blank" rel="noopener">Privacy Policy</a>.</p>
      </form>
      ${local ? `<p class="small testnote">Test mode: the shop is marked verified right away, and nothing is sent.</p>` : ""}`;
    $("#clForm").addEventListener("submit", e => { e.preventDefault(); const v = $("#clQ").value.trim().toLowerCase();
      const s = D.shops.find(x => (x.name + (x.city ? " (" + x.city + ")" : "")).toLowerCase() === v) || D.shops.find(x => x.name.toLowerCase() === v);
      if (!s) { msg($("#clMsg"), "Pick your shop from the list."); return; }
      A.claimShop(s.id).then(() => { ownerShop = s.id; owner(); }).catch(err => msg($("#clMsg"), err.message)); });
  }
  function pending(m, s, c){
    const name = esc(s ? s.name : "Your shop");
    if (c && c.status === "expired") {
      m.innerHTML = `<h2 class="acth">${name}</h2><p class="lede">Your code expired after 7 days. Claim the shop again for a new one.</p>
        <button class="btn wide" type="button" id="reClaim">Get a new code</button><p class="formmsg" id="igMsg" role="status"></p>`;
      $("#reClaim").addEventListener("click", () => A.claimShop(s.id).then(() => owner()).catch(err => msg($("#igMsg"), err.message)));
      return;
    }
    if (!c || !c.code) {
      m.innerHTML = `<h2 class="acth">${name}</h2><p class="lede">Thanks. We're checking that this shop is yours.</p>
        <p class="plain">Your shop's page doesn't list an Instagram, so a person on our team will check and email you.</p>
        <p class="meta">Once you're verified, this page turns into your listing editor.</p>`;
      return;
    }
    const h = esc(c.handle), until = c.expires ? new Date(c.expires).toLocaleString([], {weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit"}) : "";
    const status = c.result === "not_found" && c.checked && (!c.requested || c.checked >= c.requested)
      ? `We couldn't see the code. Check that it's in the bio, and that the account is public. Then tap "I added it" again.`
      : c.requested ? `Thanks. A person on our team looks for the code in that public bio. Leave it there until we answer. If you don't hear from us within 7 days, write to us.` : "";
    m.innerHTML = `<h2 class="acth">${name}</h2>
      <p class="lede">Add this code anywhere in <a href="https://www.instagram.com/${h}/" target="_blank" rel="noopener">@${h}</a>'s Instagram bio, then tap "I added it". You can remove it once you're verified.</p>
      <p class="claimcode">${esc(c.code)}</p>
      <button class="btn wide" type="button" id="igDone">I added it</button>
      <p class="formmsg" id="igMsg" role="alert"></p>
      ${status ? `<p class="plain" role="status">${status}</p>` : ""}
      <p class="meta">The code works until ${esc(until)}. Once you're verified, this page turns into your listing editor.</p>`;
    $("#igDone").addEventListener("click", () => A.igCheck(s.id).then(() => owner()).catch(err => msg($("#igMsg"), err.message)));
  }
  function edit(m, s, c){
    const soc = (window.FYRsocial || {})[s.id] || {};
    const e0 = c.edit || {}, drinks = e0.drinks || s.drinks.slice(), roasts = e0.roastsOwn ?? !!s.roastsOwn, photos = (e0.photos || []).slice();
    m.innerHTML = `<div class="ver">${I.CHECK}Verified owner</div>
      <h2 class="acth">${esc(s.name)}</h2>
      <p class="meta">Changes show on your listing as "From the owner".</p>
      <form id="ow" class="stack" autocomplete="off">
        <h3 class="oh">Drinks on your menu</h3>
        <ul class="checks" id="owDrinks">${DR.map(id => `<li><button type="button" class="chk" data-d="${id}" aria-pressed="${drinks.includes(id)}">${BOX(drinks.includes(id))}<span>${esc(lab(id))}</span></button></li>`).join("")}</ul>
        <h3 class="oh">Your coffee</h3>
        <label class="tog"><span>We roast our own</span><input type="checkbox" id="owRoast" ${roasts ? "checked" : ""}><span class="sw" aria-hidden="true"></span></label>
        <label class="lbl">Or the roaster you pour<input class="input" id="owRoaster" maxlength="60" value="${esc(e0.roaster || "")}" placeholder="Roaster name"></label>
        <h3 class="oh">Photos</h3>
        <div class="phs" id="owPhotos"></div>
        <h3 class="oh">A note to coffee lovers</h3>
        <textarea class="input" id="owNote" rows="3" maxlength="200" placeholder="Ask about this week's single origin.">${esc(e0.note || "")}</textarea>
        <h3 class="oh">Links</h3>
        <label class="lbl">Menu link<input class="input" id="owMenu" type="url" value="${esc(e0.menu || s.menu_url || "")}" placeholder="https://"></label>
        <label class="lbl">Website<input class="input" id="owSite" type="url" value="${esc(e0.website || s.website || "")}" placeholder="https://"></label>
        <label class="lbl">Instagram<input class="input" id="owIg" maxlength="60" value="${esc(e0.instagram || soc.instagram || "")}" placeholder="@yourshop" autocomplete="off"></label>
        <label class="lbl">Facebook<input class="input" id="owFb" maxlength="60" value="${esc(e0.facebook || soc.facebook || "")}" placeholder="Your page name" autocomplete="off"></label>
        <label class="lbl">TikTok<input class="input" id="owTt" maxlength="60" value="${esc(e0.tiktok || soc.tiktok || "")}" placeholder="@yourshop" autocomplete="off"></label>
        ${e0.pending ? `<p class="small">Link changes waiting for our check: ${esc(Object.keys(e0.pending).map(k => ({menu_url: "menu", website: "website"})[k] || k).join(", "))}.</p>` : ""}
        <p class="small">Your shop's name, address and Google rating stay matched to Google. Visitors' field notes stay theirs.</p>
        <p class="formmsg" id="owMsg" role="status"></p>
        <button class="btn wide" type="submit">Publish changes</button>
      </form>`;
    let pick = drinks.slice();
    const drawPh = () => { $("#owPhotos").innerHTML = photos.map((p, k) => `<span class="ph"><img src="${esc(p)}" alt=""><button type="button" data-rmph="${k}" aria-label="Remove photo">×</button></span>`).join("") + (photos.length < 6 ? `<label class="ph add">Add photo<input type="file" accept="image/*" id="owAdd" class="vh"></label>` : ""); };
    drawPh();
    $("#owDrinks").addEventListener("click", e => { const b = e.target.closest("[data-d]"); if (!b) return; const id = b.dataset.d; pick = pick.includes(id) ? pick.filter(x => x !== id) : [...pick, id];
      b.setAttribute("aria-pressed", pick.includes(id)); b.firstElementChild.outerHTML = BOX(pick.includes(id)); });
    $("#owPhotos").addEventListener("click", e => { const b = e.target.closest("[data-rmph]"); if (b) { photos.splice(+b.dataset.rmph, 1); drawPh(); } });
    $("#owPhotos").addEventListener("change", e => { const f = e.target.files && e.target.files[0]; e.target.value = ""; if (!f) return;
      // Crop step at the shop page's photo shape (16:9); only the cropped 1280 x 720 picture is uploaded.
      FYRcrop(f, {ratio: 16 / 9, out: [1280, 720], title: "Move and zoom your shop photo"}).then(d => { if (d) { photos.push(d); drawPh(); } }); });
    $("#ow").addEventListener("submit", e => { e.preventDefault();
      A.saveOwnerEdit(s.id, {drinks: pick, roastsOwn: $("#owRoast").checked, roaster: $("#owRoaster").value.trim(), note: $("#owNote").value.trim(), photos, menu: $("#owMenu").value.trim(), website: $("#owSite").value.trim(), instagram: $("#owIg").value.trim(), facebook: $("#owFb").value.trim(), tiktok: $("#owTt").value.trim()})
        .then(n => msg($("#owMsg"), "Published. Your listing shows it as From the owner." + (typeof n === "string" && n ? " " + n : ""))).catch(err => msg($("#owMsg"), err.message)); });
  }

  /* ---------- Routing ---------- */
  function route(){
    const h = location.hash;
    if (h === "#signin") { if (A.user()) { location.hash = "#me"; return; } window.FYRshow("signin"); signin(); }
    else if (h === "#me") { window.FYRshow("me"); me(); }
    else if (h === "#owner") { window.FYRshow("owner"); owner(); }
  }
  window.addEventListener("hashchange", route);
  // Render at once from the saved copy; after the background check, render again only if something changed.
  const snap = () => JSON.stringify(A.user());
  const before = snap(); route();
  Promise.resolve(A.ready).then(() => { if (snap() !== before) route(); }, () => {});
})();
