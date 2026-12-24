// Find Your Roast accounts: one interface for sign-in, profile, saved shops, lists and shop owners.
// Backend today: 'local' (this browser only, for building and testing). Swap to 'supabase' later
// by implementing the same methods against the Find Your Roast project; the pages call only FYRauth.
// Accounts are open to everyone (Marcio's go, Dec 20, 2026). ?accounts=0 in the address hides them.
(function(){
  window.FYR_AUTH_BACKEND = "local";
  const enabled = !/[?&]accounts=0\b/.test(location.search); // open since Dec 20, 2026; ?accounts=0 hides accounts
  const K = "fyr.local.v1";
  const RESERVED = ["cavalcanti", "admin", "findyourroast", "support", "owner", "owdiscovery"];
  const load = () => { try { return JSON.parse(localStorage.getItem(K)) || {}; } catch (e) { return {}; } };
  let db = Object.assign({users: {}, session: null, codes: {}}, load());
  const save = () => { try { localStorage.setItem(K, JSON.stringify(db)); } catch (e) {} fire(); };
  const subs = []; const fire = () => subs.forEach(f => { try { f(api.user()); } catch (e) {} });
  const id = () => Math.random().toString(36).slice(2, 10);
  const me = () => db.session && db.users[db.session] || null;
  const need = () => { const u = me(); if (!u) throw new Error("Sign in first."); return u; };
  const ok = v => Promise.resolve(v);
  const fail = m => Promise.reject(new Error(m));
  const cleanName = u => String(u || "").toLowerCase().replace(/^@/, "").trim();
  const validName = u => /^[a-z0-9_.]{3,24}$/.test(u);
  const taken = (u, self) => RESERVED.includes(u) || Object.values(db.users).some(x => x.username === u && x !== self);
  function newUser(email, name){
    const u = {id: id(), email: email || null, name: name || "", username: null, avatar: null, drinks: [], saved: [], lists: [], claims: {}, created: Date.now()};
    db.users[u.id] = u; return u;
  }
  const api = {
    backend: "local", enabled, ready: Promise.resolve(null),
    user: () => { const u = me(); return u ? JSON.parse(JSON.stringify(u)) : null; },
    getUser: () => ok(api.user()),
    onChange: f => { subs.push(f); return () => subs.splice(subs.indexOf(f), 1); },
    // Sign in with a one-time code by email. Local backend: the code is shown on screen (no email is sent).
    signInWithOtp: email => {
      email = String(email || "").trim().toLowerCase();
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return fail("Check the email address.");
      const code = String(Math.floor(100000 + Math.random() * 900000)); db.codes[email] = code; save();
      return ok({sent: true, testCode: code});
    },
    verifyOtp: (email, code) => {
      email = String(email || "").trim().toLowerCase();
      if (!db.codes[email] || db.codes[email] !== String(code || "").trim()) return fail("That code doesn't match. Check the latest email.");
      delete db.codes[email];
      const u = Object.values(db.users).find(x => x.email === email) || newUser(email);
      db.session = u.id; save(); return ok(api.user());
    },
    signInWithGoogle: () => {
      const u = Object.values(db.users).find(x => x.google) || Object.assign(newUser(null, "Google test user"), {google: true});
      db.session = u.id; save(); return ok(api.user());
    },
    signOut: () => { db.session = null; save(); return ok(true); },
    deleteAccount: () => { const u = need(); delete db.users[u.id]; db.session = null; save(); return ok(true); },
    usernameAvailable: name => { const u = cleanName(name); return ok(validName(u) && !taken(u, me())); },
    updateProfile: p => {
      const u = need();
      if (p.username !== undefined) { const n = cleanName(p.username); if (!validName(n)) return fail("Use 3 to 24 letters, numbers, dots or underscores."); if (taken(n, u)) return fail("That username is taken."); u.username = n; }
      if (p.name !== undefined) u.name = String(p.name).trim().slice(0, 40);
      if (p.avatar !== undefined) u.avatar = p.avatar;
      if (p.drinks !== undefined) u.drinks = p.drinks.slice(0, 10);
      save(); return ok(api.user());
    },
    // Saved shops (the heart) and lists.
    isSaved: shopId => { const u = me(); return !!u && u.saved.includes(shopId); },
    saveShop: shopId => { const u = need(); if (!u.saved.includes(shopId)) u.saved.unshift(shopId); save(); return ok(true); },
    unsaveShop: shopId => { const u = need(); u.saved = u.saved.filter(x => x !== shopId); save(); return ok(true); },
    getLists: () => ok((me() || {lists: []}).lists.map(l => ({...l, shops: l.shops.slice()}))),
    createList: name => { const u = need(); name = String(name || "").trim().slice(0, 40); if (!name) return fail("Name the list."); const l = {id: id(), name, shops: []}; u.lists.push(l); save(); return ok({...l}); },
    renameList: (listId, name) => { const l = need().lists.find(x => x.id === listId); if (l) { l.name = String(name).trim().slice(0, 40) || l.name; save(); } return ok(!!l); },
    deleteList: listId => { const u = need(); u.lists = u.lists.filter(x => x.id !== listId); save(); return ok(true); },
    addToList: (listId, shopId) => { const l = need().lists.find(x => x.id === listId); if (l && !l.shops.includes(shopId)) { l.shops.push(shopId); save(); } return ok(!!l); },
    removeFromList: (listId, shopId) => { const l = need().lists.find(x => x.id === listId); if (l) { l.shops = l.shops.filter(x => x !== shopId); save(); } return ok(!!l); },
    // Shop owners. Real backend: verified by a sign-in link to an address on the shop's own website domain,
    // or a short code in the bio of the Instagram listed on the shop's page, checked hourly. Local backend: marked verified for testing.
    claimShop: (shopId, how) => { const u = need(); u.claims[shopId] = {status: "verified", how: how || "test", at: Date.now(), edit: null}; save(); return ok(u.claims[shopId]); },
    igCheck: () => ok({status: "checking"}),
    getClaims: () => ok(Object.entries((me() || {claims: {}}).claims).map(([shop, c]) => ({shop, ...c}))),
    saveOwnerEdit: (shopId, edit) => { const c = need().claims[shopId]; if (!c || c.status !== "verified") return fail("Verify this shop first."); c.edit = {...edit, at: Date.now()}; save(); return ok(true); },
    ownerEdit: shopId => { for (const u of Object.values(db.users)) { const c = u.claims[shopId]; if (c && c.status === "verified" && c.edit) return c.edit; } return null; },
    ownerNote: shopId => (api.ownerEdit(shopId) || {}).note || ""
  };
  window.FYRauth = api;
})();

// Real backend: the fyr-account function on the Discovery Desk project. Visitors never get a Desk login;
// the function holds the only key. Saved shops are stored by Google place ID so they survive data rebuilds.
(function(){
  if (/[?&]backend=local\b/.test(location.search)) return; // keep the browser-only store for offline tests
  const L = window.FYRauth;
  const FN = "https://jhuuvdzdtfbkyhvjrpmd.supabase.co/functions/v1/fyr-account";
  const TK = "fyr.session.v1";
  const D = () => window.FYR || {shops: []};
  const key = id => { const s = D().shops.find(x => x.id === id); return (s && s.place) || id; };
  const unkey = k => { const s = D().shops.find(x => x.place === k || x.id === k); return s ? s.id : k; };
  let token = ""; try { token = localStorage.getItem(TK) || ""; } catch (e) {}
  let st = {user: null, saved: [], lists: [], claims: [], edits: {}, pub: {}};
  // Saved copy of the signed-in state (Dec 20): shown on the first frame, refreshed in the background.
  // A rejected session (401) signs out quietly; a network failure keeps the saved state.
  const MK = "fyr.me.v1";
  if (token) { try { const c = JSON.parse(localStorage.getItem(MK) || "null"); if (c && c.user) { st.user = c.user; st.saved = c.saved || []; st.lists = c.lists || []; st.claims = c.claims || []; } } catch (e) {} }
  const saveMe = () => { try { st.user ? localStorage.setItem(MK, JSON.stringify({user: st.user, saved: st.saved, lists: st.lists, claims: st.claims})) : localStorage.removeItem(MK); } catch (e) {} };
  const subs = []; const fire = () => { saveMe(); subs.forEach(f => { try { f(api.user()); } catch (e) {} }); };
  async function call(mode, body){
    const r = await fetch(FN, {method: "POST", headers: Object.assign({"content-type": "application/json"}, token ? {"x-fyr-session": token} : {}), body: JSON.stringify(Object.assign({mode}, body || {}))});
    let j = {}; try { j = await r.json(); } catch (e) {}
    if (r.status === 401 && token) { setToken(""); st.user = null; fire(); }
    if (!r.ok || j.error) throw Object.assign(new Error(j.error || "Something went wrong. Try again."), {field: j.field});
    return j;
  }
  const setToken = t => { token = t; try { t ? localStorage.setItem(TK, t) : (localStorage.removeItem(TK), localStorage.removeItem(MK)); } catch (e) {} };
  const userOut = u => u && {id: u.id, email: u.email, name: u.display_name || "", username: u.username, avatar: u.avatar, drinks: u.drinks || [], bio: u.bio || "", link: u.link || null, bioRemoved: !!u.bioRemoved, linkRemoved: !!u.linkRemoved, saved: st.saved.slice(), lists: st.lists.map(l => ({...l, shops: l.shops.slice()}))};
  async function refresh(){
    if (!token) { st.user = null; fire(); return null; }
    try {
      const [me, own] = await Promise.all([call("me"), call("owner")]);
      st.user = me.user; st.saved = me.saved.map(unkey);
      st.lists = me.lists.map(l => ({id: l.id, name: l.name, shops: l.shops.map(unkey)}));
      st.claims = own.claims || []; st.edits = {};
      for (const e of own.edits || []) st.edits[unkey(e.shop_id)] = e;
      saveMe();
    } catch (e) {}
    fire(); return api.user();
  }
  async function loadPublic(){
    try { const j = await call("public"); st.pub = {}; for (const e of j.edits || []) st.pub[unkey(e.shop_id)] = e; applyOwners(); fire(); } catch (e) {}
  }
  // Owner changes replace what we found on the shop's site, everywhere: search, cards, map and the shop page.
  const MON = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
  const day = t => { const d = new Date(t); return isNaN(d) ? "" : MON[d.getMonth()] + " " + d.getDate() + ", " + d.getFullYear(); };
  function applyOwners(){
    const SOC = window.FYRsocial = window.FYRsocial || {};
    for (const s of D().shops) {
      if (s._o) { Object.assign(s, s._o); delete s.owner; }
      const e = st.pub[s.id]; if (!e) continue;
      if (!s._o) s._o = {drinks: s.drinks, roastsOwn: s.roastsOwn, roaster: s.roaster, menu_url: s.menu_url, website: s.website};
      if (e.drinks && e.drinks.length) s.drinks = e.drinks.slice();
      if (typeof e.roasts_own === "boolean") s.roastsOwn = e.roasts_own;
      if (e.roaster) s.roaster = e.roaster;
      if (e.menu_url) s.menu_url = e.menu_url;
      if (e.website) s.website = e.website;
      const so = {}; for (const k of ["instagram", "facebook", "tiktok"]) if (e[k]) so[k] = e[k];
      if (Object.keys(so).length) SOC[s.id] = Object.assign({}, SOC[s.id], so);
      s.owner = {updated: day(e.updated_at), photos: (e.photos || []).map(p => p.url || p)};
    }
    if (window.FYRrender) window.FYRrender();
  }
  const need = () => { if (!st.user) throw new Error("Sign in first."); };
  const editOut = e => e && {drinks: e.drinks || undefined, roastsOwn: e.roasts_own ?? undefined, roaster: e.roaster || "", note: e.note || "",
    menu: e.menu_url || "", website: e.website || "", instagram: e.instagram || "", facebook: e.facebook || "", tiktok: e.tiktok || "",
    pending: e.links_pending || null, photos: (e.photos || []).map(p => p.url || p)};
  const api = {
    backend: "supabase", enabled: L.enabled,
    session: () => token, // field notes (fyr-intel) use it to post as @username, reply as owner, or delete your own
    user: () => st.user ? userOut(st.user) : null,
    getUser: () => Promise.resolve(api.user()),
    onChange: f => { subs.push(f); return () => subs.splice(subs.indexOf(f), 1); },
    signInWithOtp: async email => { await call("code", {email: String(email || "").trim()}); return {sent: true}; },
    verifyOtp: async (email, code) => { let country = ""; try { country = new Intl.Locale(navigator.language).maximize().region || ""; } catch (e) {} const j = await call("verify", {email: String(email || "").trim(), code: String(code || "").trim(), country}); setToken(j.token); return refresh(); },
    signInWithGoogle: () => Promise.reject(new Error("Google sign-in is coming soon. Use your email for now.")),
    deleteAccount: async () => { need(); await call("delete_me"); setToken(""); st = {user: null, saved: [], lists: [], claims: [], edits: {}, pub: st.pub}; fire(); return true; },
    signOut: async () => { try { await call("signout"); } catch (e) {} setToken(""); st = {user: null, saved: [], lists: [], claims: [], edits: {}, pub: st.pub}; fire(); return true; },
    usernameAvailable: () => Promise.resolve(true),
    updateProfile: async p => {
      need(); const b = {};
      if (p.username !== undefined) b.username = p.username;
      if (p.name !== undefined) b.display_name = p.name;
      if (p.drinks !== undefined) b.drinks = p.drinks;
      if (p.bio !== undefined) b.bio = p.bio;
      if (p.link !== undefined) b.link = p.link;
      if (p.avatar !== undefined) b.avatar = p.avatar;
      const j = await call("profile", b); st.user = j.user; fire(); return api.user();
    },
    // Passport on the profile: the one-time question after a first logged shop. Nothing shows until it's answered; either answer counts as seen, in the app too.
    passportOn: () => !!(st.user && st.user.passportPublic),
    passportAsk: async () => { if (!st.user || !(await call("visits")).count) return false; return st.user.passportPublic && !st.user.passportNoticeSeen ? true : "answered"; },
    passportSet: async on => { need(); const j = await call("profile", {passportPublic: !!on}); st.user = j.user; return !!j.user.passportPublic === !!on; },
    isSaved: id => st.saved.includes(id),
    saveShop: async id => { need(); await call("save", {shop: key(id), on: true}); if (!st.saved.includes(id)) st.saved.unshift(id); fire(); return true; },
    unsaveShop: async id => { need(); await call("save", {shop: key(id), on: false}); st.saved = st.saved.filter(x => x !== id); fire(); return true; },
    getLists: () => Promise.resolve(st.lists.map(l => ({...l, shops: l.shops.slice()}))),
    createList: async name => { need(); const j = await call("list_new", {name}); const l = {id: j.list.id, name: j.list.name, shops: []}; st.lists.push(l); fire(); return {...l}; },
    renameList: async (id, name) => { await call("list_rename", {id, name}); const l = st.lists.find(x => x.id === id); if (l) l.name = name; fire(); return true; },
    deleteList: async id => { await call("list_del", {id}); st.lists = st.lists.filter(x => x.id !== id); fire(); return true; },
    addToList: async (id, shopId) => { await call("list_item", {id, shop: key(shopId), on: true}); const l = st.lists.find(x => x.id === id); if (l && !l.shops.includes(shopId)) l.shops.push(shopId); fire(); return true; },
    removeFromList: async (id, shopId) => { await call("list_item", {id, shop: key(shopId), on: false}); const l = st.lists.find(x => x.id === id); if (l) l.shops = l.shops.filter(x => x !== shopId); fire(); return true; },
    claimShop: async (id) => { need(); const s = D().shops.find(x => x.id === id) || {}; const j = await call("claim", {shop: key(id), shopName: s.name}); await refresh(); return j; },
    igCheck: async (id) => { need(); const j = await call("ig_check", {shop: key(id)}); await refresh(); return j; },
    getClaims: () => Promise.resolve(st.claims.map(c => ({shop: unkey(c.shop_id), status: c.status, how: c.method, code: c.code || null, handle: c.ig_handle || null,
      expires: c.code_expires_at || null, requested: c.check_requested_at || null, checked: c.checked_at || null, result: c.check_result || null, edit: editOut(st.edits[unkey(c.shop_id)])}))),
    saveOwnerEdit: async (id, e) => {
      need(); const shop = key(id), cur = st.edits[id] || {photos: []};
      const s = D().shops.find(x => x.id === id) || {}, o = s._o || s, soc = (window.FYRsocial || {})[id] || {};
      const b = {shop, drinks: e.drinks, roasts_own: !!e.roastsOwn, roaster: e.roaster || "", note: e.note || ""};
      // Send a link only when the owner changed it, so an untouched field never waits for review.
      const was = {menu_url: cur.menu_url || o.menu_url || "", website: cur.website || o.website || "", instagram: cur.instagram || soc.instagram || "", facebook: cur.facebook || soc.facebook || "", tiktok: cur.tiktok || soc.tiktok || ""};
      const now = {menu_url: e.menu || "", website: e.website || "", instagram: (e.instagram || "").replace(/^@/, ""), facebook: e.facebook || "", tiktok: (e.tiktok || "").replace(/^@/, "")};
      for (const k in now) if (now[k] !== was[k]) b[k] = now[k];
      let j = await call("owner_edit", b); const notice = j.notice || "";
      const keep = new Set(e.photos || []);
      for (const p of (cur.photos || [])) if (!keep.has(p.url)) j = await call("owner_edit", {shop, photo_del: p.path});
      for (const p of (e.photos || [])) if (/^data:/.test(p)) j = await call("owner_edit", {shop, photo: p});
      st.edits[id] = j.edit; st.pub[id] = Object.assign({}, j.edit, {photos: (j.edit.photos || []).map(p => p.url)}); applyOwners(); fire(); return notice;
    },
    ownerEdit: id => editOut(st.pub[id]) || null,
    ownerNote: id => (st.pub[id] || {}).note || ""
  };
  window.FYRauth = api; window.FYR_AUTH_BACKEND = "supabase";
  api.ready = api.enabled ? refresh() : Promise.resolve(null);
  if (api.enabled) loadPublic();
})();
