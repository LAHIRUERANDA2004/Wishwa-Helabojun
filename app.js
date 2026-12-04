import { auth, db, configMissing } from "./firebase-config.js";
import { GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { collection, doc, getDoc, getDocs, setDoc, addDoc, updateDoc, deleteDoc, onSnapshot, query, where, orderBy, writeBatch, increment } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const ADMIN = "lahirueranda082@gmail.com", WINDOW = 5 * 60 * 1000, CLEANER = 600, RATE = 0.15;
const MODS = { bojun: "හෙළ බොජුන්", shop: "සාප්පු විකුණුම්", rice: "රයිස් / කොත්තු" };
const $ = s => document.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const lkr = n => "LKR " + (Math.round((+n || 0) * 100) / 100).toLocaleString("en-LK", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const today = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
const toast = m => { const t = $("#toast"); t.textContent = m; t.classList.add("on"); setTimeout(() => t.classList.remove("on"), 2800); };

const S = { user: null, ready: false, perms: {}, view: "home", date: today(), items: [], rice: [], bojun: null, logs: [], rsales: [], sal: [], users: [] };
const unsubs = {}; let charts = [], submitFn = null, bill = {}, raf = 0;
const bg = p => p.catch(e => toast(e.message));
const logs = () => S.logs.filter(l => S.items.some(i => i.id === l.itemId));
const rsales = () => S.rsales.filter(r => S.rice.some(i => i.id === r.itemId));
const isAdmin = () => S.user?.email === ADMIN;
const allowed = k => isAdmin() || !!S.perms[k];
const can = r => isAdmin() || (r.by === S.user.uid && Date.now() - r.ms < WINDOW);
const left = r => isAdmin() ? "" : `<span class="muted">${Math.max(0, Math.ceil((WINDOW - (Date.now() - r.ms)) / 1000))}s left</span>`;
const sub = (k, ref, cb) => { unsubs[k]?.(); unsubs[k] = onSnapshot(ref, s => { cb(s); render(); }, e => { toast(e.message); if (k === "me") { S.ready = true; render(); } }); };
const list = s => s.docs.map(d => ({ id: d.id, ...d.data() }));
const byMs = (a, b) => (a.ms || 0) - (b.ms || 0);

/* ---------- auth ---------- */
onAuthStateChanged(auth, u => {
  Object.values(unsubs).forEach(f => f?.()); S.user = null; S.ready = false;
  if (!u) return render();
  const ref = doc(db, "users", u.uid);
  S.user = u; S.date = today(); S.view = "home";
  sub("me", ref, s => { S.perms = s.data()?.perms || {}; S.ready = s.exists() || !s.metadata.fromCache; });
  sub("items", query(collection(db, "shopItems"), orderBy("name")), s => S.items = list(s));
  sub("rice", query(collection(db, "riceItems"), orderBy("name")), s => S.rice = list(s));
  dateSubs();
  getDoc(ref).then(s => s.exists() || setDoc(ref, { email: u.email, name: u.displayName || "", perms: { bojun: false, shop: false, rice: false }, ms: Date.now() })).catch(e => toast(e.message));
});
function dateSubs() {
  const d = S.date, w = c => query(collection(db, c), where("date", "==", d));
  sub("bojun", doc(db, "bojun", d), s => S.bojun = s.exists() ? { id: s.id, ...s.data() } : null);
  sub("logs", w("shopLogs"), s => S.logs = list(s).sort(byMs));
  sub("rsales", w("riceSales"), s => S.rsales = list(s));
  sub("sal", w("riceSalary"), s => S.sal = list(s).sort(byMs));
}

/* ---------- calculations ---------- */
function calc() {
  const b = S.bojun, m = +b?.mallika || 0, d = +b?.darshani || 0, ex = +b?.expenses || 0;
  const cm = m * RATE, cd = d * RATE, shopIncome = cm + cd, remaining = b ? shopIncome - CLEANER - ex : 0;
  const shopSales = logs().filter(l => l.type === "sale").reduce((a, l) => a + l.qty * l.price, 0);
  const riceSales = rsales().reduce((a, r) => a + (r.count || 0) * r.price, 0);
  const salary = S.sal.reduce((a, r) => a + r.amount, 0);
  return { m, d, ex, cm, cd, shopIncome, remaining, shopSales, riceSales, salary,
    income: remaining + shopSales + (riceSales - salary), expense: (b ? ex : 0) + salary };
}

/* ---------- views ---------- */
function render() { if (!raf) raf = requestAnimationFrame(() => { raf = 0; doRender(); }); }
function doRender() { try { draw(); } catch (e) { console.error(e); $("#app").innerHTML = `<div class="card" style="color:#c8372d"><b>Error</b><br>${esc(e.message)}</div>`; } }
function draw() {
  charts.forEach(c => c.destroy()); charts = [];
  const app = $("#app"), hb = $("#hbtn");
  if (!S.user) { hb.innerHTML = ""; app.innerHTML = `<div class="login"><h2>සාදරයෙන් පිළිගනිමු</h2><p>Continue with your Google account to open the shop app.</p>${configMissing ? `<div class="card" style="color:#c8372d;text-align:left">Firebase is not set up yet. Open <b>firebase-config.js</b> and paste your Firebase web app config.</div>` : ""}<button class="y big" style="justify-content:center" data-a="login">Sign in with Google</button></div>`; return; }
  hb.innerHTML = (S.view !== "home" ? `<button data-a="home">මුල් පිටුව</button>` : "") + `<button data-a="logout">Logout</button>`;
  if (!S.ready) { app.innerHTML = '<p class="muted">Loading…</p>'; return; }
  const v = { home, bojun, shop, rice }[S.view];
  app.innerHTML = (S.view !== "home" && S.view !== "admin" && !allowed(S.view)) ? `<div class="card">You do not have access to this section.</div>` : v();
  if (S.view === "shop" && allowed("shop")) shopChart();
  if (S.view === "rice" && allowed("rice")) riceChart();
}
const dateBar = () => `<div class="card"><label>දිනය (Date)</label><input type="date" id="dt" value="${S.date}"></div>`;
const row = (a, b) => `<div class="row"><span>${a}</span><b>${b}</b></div>`;

function home() {
  const c = calc(), btns = Object.entries(MODS).filter(([k]) => allowed(k)).map(([k, t]) => `<button class="big" data-a="go" data-v="${k}">${t}<span>›</span></button>`).join("");
  return `${btns || `<div class="card">ඔබට තවම කිසිදු අංශයකට ප්‍රවේශය නැත. Ask the admin to enable access for ${esc(S.user.email)}.</div>`}
  ${isAdmin() ? `<a class="big y" href="admin.html">Admin Panel<span>›</span></a>` : ""}
  <div class="card sum"><h3>දවසේ සාරාංශය <span class="date">${S.date}</span></h3>
  ${row("දවසේ ආදායම", `<b class="big2">${lkr(c.income)}</b>`)}
  <div class="muted" style="color:#cfe3d7">ඉතිරි මුදල ${lkr(c.remaining)} + සාප්පු විකුණුම් ${lkr(c.shopSales)} + රයිස්/කොත්තු ${lkr(c.riceSales - c.salary)}</div>
  ${row("දවසේ වියදම්", `<b class="big2">${lkr(c.expense)}</b>`)}
  <div class="muted" style="color:#cfe3d7">වෙනත් වියදම් ${lkr(S.bojun ? c.ex : 0)} + පඩි වියදම් ${lkr(c.salary)}</div></div>
  ${dateBar()}`;
}

function bojun() {
  const b = S.bojun, c = calc();
  return `${dateBar()}<button class="big y" data-a="bForm">දවසේ ආදායම් එකතු කරන්න<span>＋</span></button>
  ${b ? `<div class="card"><h3>${S.date}</h3>
  ${row("මල්ලිකා මිස්ගේ කෑම විකුණුම්", lkr(c.m))}${row("දර්ශනී මිස්ගේ කෑම විකුණුම්", lkr(c.d))}
  ${row("මල්ලිකා මිස්ගේ Shop Commission (15%)", lkr(c.cm))}${row("දර්ශනී මිස්ගේ Shop Commission (15%)", lkr(c.cd))}
  ${row("කඩේට ලැබෙන ආදායම", lkr(c.shopIncome))}${row("වෙනත් වියදම්", lkr(c.ex))}
  ${row("Cleaner ගේ පඩිය", lkr(CLEANER))}${row("ඉතිරි මුදල", lkr(c.remaining))}
  ${can(b) ? `<div class="gap"><button class="alt sm" data-a="bForm">Edit</button><button class="r sm" data-a="bDel">Delete</button></div>${left(b)}` : ""}</div>`
  : `<div class="card muted">මෙම දිනට වාර්තා නැත. No record for this date.</div>`}`;
}

function shop() {
  const sold = logs().filter(l => l.type === "sale"), total = sold.reduce((a, l) => a + l.qty * l.price, 0);
  return `${dateBar()}<div class="gap"><button class="y" data-a="stockMenu">Add Stock</button><button data-a="soldForm">විකිණුනු Items</button></div>
  <h2>Items</h2>${S.items.length ? S.items.map(i => `<div class="card ${i.stock < 5 ? "low" : ""}"><div class="row"><span>${esc(i.name)}${i.stock < 5 ? `<span class="badge">Low Stock</span>` : ""}</span><b>${lkr(i.price)}</b></div>
  <div class="row"><span>Stock</span><b>${i.stock}</b></div>${can(i) ? `<div class="gap"><button class="alt sm" data-a="itemEdit" data-id="${i.id}">Edit</button><button class="r sm" data-a="itemDel" data-id="${i.id}">Delete</button></div>${left(i)}` : ""}</div>`).join("") : `<div class="card muted">No items yet. Tap Add Stock › Add Items.</div>`}
  <h2>${S.date} - Activity</h2>${logs().length ? logs().map(l => `<div class="card"><div class="row"><span>${l.type === "sale" ? "විකුණුම" : "Stock added"}: ${esc(l.name)} × ${l.qty}</span><b>${l.type === "sale" ? lkr(l.qty * l.price) : ""}</b></div>
  ${can(l) ? `<div class="gap"><button class="alt sm" data-a="logEdit" data-id="${l.id}">Edit</button><button class="r sm" data-a="logDel" data-id="${l.id}">Delete</button></div>${left(l)}` : ""}</div>`).join("") : `<div class="card muted">No activity on this date.</div>`}
  <div class="card"><h3>Total daily sales: ${lkr(total)}</h3><canvas id="ch"></canvas></div>`;
}
function shopChart() {
  const names = [...new Set(logs().map(l => l.name))], sum = t => names.map(n => logs().filter(l => l.name === n && l.type === t).reduce((a, l) => a + l.qty, 0));
  charts.push(new Chart($("#ch"), { type: "bar", data: { labels: names, datasets: [{ label: "Sold", data: sum("sale"), backgroundColor: "#1f4d3a" }, { label: "Stock added", data: sum("stock"), backgroundColor: "#f2b632" }] }, options: { responsive: true, animation: false, scales: { y: { beginAtZero: true, ticks: { precision: 0 } } } } }));
}

function rice() {
  const cnt = id => S.rsales.find(r => r.itemId === id)?.count || 0, c = calc();
  return `${dateBar()}<button class="big y" style="justify-content:center" data-a="newBill">New Bill</button><div class="gap"><button class="alt" data-a="rNew">Add New Item</button><button data-a="salForm">දවසේ පඩි වියදම් එකතු කරන්න</button></div>
  <div class="grid">${S.rice.map(i => `<div class="item"><button class="tap" data-a="rinc" data-id="${i.id}"><div class="n">${esc(i.name)}</div><div class="p">${lkr(i.price)}</div><div class="cnt">${cnt(i.id)}</div></button>
  <div class="ctl"><button class="alt sm" data-a="rdec" data-id="${i.id}">−</button><button class="sm" data-a="rinc" data-id="${i.id}">+</button></div>
  ${isAdmin() ? `<div class="ctl"><button class="alt sm" data-a="rEdit" data-id="${i.id}">✎</button><button class="r sm" data-a="rDel" data-id="${i.id}">✕</button></div>` : ""}</div>`).join("") || `<div class="card muted" style="grid-column:1/-1">Tap Add New Item to begin.</div>`}</div>
  <div class="card" style="margin-top:12px">${row("මුළු විකුණුම්", lkr(c.riceSales))}${row("දවසේ පඩි වියදම්", lkr(c.salary))}${row("ශුද්ධ ලාභය", lkr(c.riceSales - c.salary))}
  ${S.sal.map(s => `<div class="row"><span class="muted">පඩිය ${lkr(s.amount)}</span>${can(s) ? `<button class="r sm" data-a="salDel" data-id="${s.id}">Delete</button>` : ""}</div>`).join("")}</div>
  <div class="card"><h3>Daily sold items</h3><canvas id="ch"></canvas></div>`;
}
function riceChart() {
  const rows = rsales().filter(r => r.count > 0);
  charts.push(new Chart($("#ch"), { type: "bar", data: { labels: rows.map(r => r.name), datasets: [{ label: "Sold", data: rows.map(r => r.count), backgroundColor: "#2d6a50" }] }, options: { responsive: true, animation: false, scales: { y: { beginAtZero: true, ticks: { precision: 0 } } } } }));
}


/* ---------- modal ---------- */
function modal(title, html, fn) { $("#mt").textContent = title; $("#mb").innerHTML = html; submitFn = fn; $("#modal").hidden = false; }
const close = () => { $("#modal").hidden = true; submitFn = null; };
const field = (n, l, v = "", t = "number") => `<label>${l}</label><input name="${n}" type="${t}" ${t === "number" ? 'step="any" min="0" inputmode="decimal"' : ""} value="${esc(v)}" required>`;
const form = (inner, btn = "Save") => `<form id="mf">${inner}<div class="gap"><button type="submit">${btn}</button></div></form>`;
document.addEventListener("submit", async e => {
  e.preventDefault(); if (!submitFn) return;
  const f = Object.fromEntries(new FormData(e.target)); try { const p = Promise.resolve(submitFn(f)); await Promise.race([p, new Promise(r => setTimeout(r, 30))]); close(); p.catch(er => toast(er.message)); } catch (er) { toast(er.message); }
});

/* ---------- actions ---------- */
const stamp = () => ({ by: S.user.uid, ms: Date.now() });
const find = (arr, id) => arr.find(x => x.id === id);
const A = {
  login: () => signInWithPopup(auth, new GoogleAuthProvider()).catch(e => toast(e.message)),
  logout: () => signOut(auth),
  close, home: () => { S.view = "home"; S.date = today(); dateSubs(); },
  go: el => { S.view = el.dataset.v; render(); },
  bForm: () => { const b = S.bojun; if (b && !can(b)) return toast("Edit time (5 min) is over");
    modal("දවසේ ආදායම් එකතු කරන්න", form(field("mallika", "මල්ලිකා මිස්ගේ කෑම වල එකතුව", b?.mallika) + field("darshani", "දර්ශනී මිස්ගේ කෑම වල එකතුව", b?.darshani) + field("expenses", "දවසේ වියදම්", b?.expenses)),
      f => setDoc(doc(db, "bojun", S.date), { date: S.date, mallika: +f.mallika, darshani: +f.darshani, expenses: +f.expenses, ...(b ? { by: b.by, ms: b.ms } : stamp()) })); },
  bDel: async () => { if (confirm("Delete this record?")) await deleteDoc(doc(db, "bojun", S.date)); },
  stockMenu: () => modal("Add Stock", `<button class="big" data-a="itemNew">Add Items</button>` + (S.items.length ? form(`<label>Add stock to existing item</label><select name="id">${S.items.map(i => `<option value="${i.id}">${esc(i.name)} (${i.stock})</option>`).join("")}</select>` + field("qty", "Quantity"), "Add to stock") : ""),
    async f => { const i = find(S.items, f.id), q = +f.qty, b = writeBatch(db);
      b.update(doc(db, "shopItems", i.id), { stock: increment(q) });
      b.set(doc(collection(db, "shopLogs")), { type: "stock", itemId: i.id, name: i.name, qty: q, price: i.price, date: S.date, ...stamp() }); await b.commit(); }),
  itemNew: () => modal("Add Items", form(field("name", "Name", "", "text") + field("price", "Price (LKR)") + field("stock", "Stock Quantity")), async f => {
    const ref = doc(collection(db, "shopItems")), b = writeBatch(db);
    b.set(ref, { name: f.name.trim(), price: +f.price, stock: +f.stock, ...stamp() });
    if (+f.stock > 0) b.set(doc(collection(db, "shopLogs")), { type: "stock", itemId: ref.id, name: f.name.trim(), qty: +f.stock, price: +f.price, date: S.date, ...stamp() });
    await b.commit(); }),
  itemEdit: el => { const i = find(S.items, el.dataset.id); modal("Edit item", form(field("name", "Name", i.name, "text") + field("price", "Price (LKR)", i.price) + field("stock", "Stock Quantity", i.stock)),
    f => updateDoc(doc(db, "shopItems", i.id), { name: f.name.trim(), price: +f.price, stock: +f.stock })); },
  itemDel: el => { if (confirm("Delete this item and its sales records?")) { bg(deleteDoc(doc(db, "shopItems", el.dataset.id))); bg(purge("shopLogs", el.dataset.id)); } },
  soldForm: () => S.items.length ? modal("විකිණුනු Items", form(S.items.map(i => `<label>${esc(i.name)} - ${lkr(i.price)} (stock ${i.stock})</label><input name="q_${i.id}" type="number" min="0" max="${i.stock}" inputmode="numeric" value="0">`).join(""), "Record sale"), async f => {
    const b = writeBatch(db); let n = 0;
    for (const i of S.items) { const q = +f["q_" + i.id] || 0; if (q <= 0) continue; if (q > i.stock) throw new Error(`Not enough stock: ${i.name}`); n++;
      b.update(doc(db, "shopItems", i.id), { stock: increment(-q) });
      b.set(doc(collection(db, "shopLogs")), { type: "sale", itemId: i.id, name: i.name, qty: q, price: i.price, date: S.date, ...stamp() }); }
    if (!n) throw new Error("Enter at least one quantity"); await b.commit(); }) : toast("Add items first"),
  logEdit: el => { const l = find(S.logs, el.dataset.id); modal("Edit quantity", form(field("qty", l.name + " quantity", l.qty)), async f => {
    const q = +f.qty, d = q - l.qty, delta = l.type === "sale" ? -d : d, it = find(S.items, l.itemId);
    if (it && it.stock + delta < 0) throw new Error("Not enough stock for this change");
    const b = writeBatch(db); b.update(doc(db, "shopLogs", l.id), { qty: q }); if (it) b.update(doc(db, "shopItems", it.id), { stock: increment(delta) }); await b.commit(); }); },
  logDel: async el => { const l = find(S.logs, el.dataset.id); if (!confirm("Delete this entry? Stock will be adjusted.")) return;
    const b = writeBatch(db); b.delete(doc(db, "shopLogs", l.id)); if (find(S.items, l.itemId)) b.update(doc(db, "shopItems", l.itemId), { stock: increment(l.type === "sale" ? l.qty : -l.qty) }); await b.commit(); },
  rNew: () => modal("Add New Item", form(field("name", "Item name", "", "text") + field("price", "Price (LKR)")), f => addDoc(collection(db, "riceItems"), { name: f.name.trim(), price: +f.price, ...stamp() })),
  rEdit: el => { const i = find(S.rice, el.dataset.id); modal("Edit item", form(field("name", "Item name", i.name, "text") + field("price", "Price (LKR)", i.price)), f => updateDoc(doc(db, "riceItems", i.id), { name: f.name.trim(), price: +f.price })); },
  rDel: el => { if (confirm("Delete this item and its sales records?")) { bg(deleteDoc(doc(db, "riceItems", el.dataset.id))); bg(purge("riceSales", el.dataset.id)); } },
  newBill: () => { if (!S.rice.length) return toast("Add items first"); bill = {};
    modal("New Bill · " + S.date, `<form id="mf">${S.rice.map(i => `<div class="row" style="align-items:center"><span>${esc(i.name)}<br><span class="muted">${lkr(i.price)}</span></span><span class="ctl" style="margin:0;align-items:center;gap:10px"><button type="button" class="alt sm" data-a="bq" data-id="${i.id}" data-d="-1">−</button><b id="q_${i.id}" style="min-width:26px;text-align:center">0</b><button type="button" class="sm" data-a="bq" data-id="${i.id}" data-d="1">+</button></span></div>`).join("")}
    <div class="row"><span><b>Total bill</b></span><b id="bt" style="font-size:22px">${lkr(0)}</b></div><div class="gap"><button type="submit">Save bill</button></div></form>`,
      () => { const t = S.rice.filter(i => bill[i.id] > 0); if (!t.length) throw new Error("Add at least one item"); const b = writeBatch(db);
        t.forEach(i => b.set(doc(db, "riceSales", `${S.date}_${i.id}`), { date: S.date, itemId: i.id, name: i.name, price: i.price, count: increment(bill[i.id]) }, { merge: true }));
        bg(b.commit()); toast("Bill saved: " + lkr(t.reduce((a, i) => a + bill[i.id] * i.price, 0))); }); },
  bq: el => { const id = el.dataset.id; bill[id] = Math.max(0, (bill[id] || 0) + +el.dataset.d); $("#q_" + id).textContent = bill[id]; $("#bt").textContent = lkr(S.rice.reduce((a, i) => a + (bill[i.id] || 0) * i.price, 0)); },
  rinc: el => rcount(el.dataset.id, 1), rdec: el => rcount(el.dataset.id, -1),
  salForm: () => modal("දවසේ පඩි වියදම් එකතු කරන්න", form(field("amount", "පඩි මුදල (LKR)")), f => addDoc(collection(db, "riceSalary"), { date: S.date, amount: +f.amount, ...stamp() })),
  salDel: async el => { if (confirm("Delete?")) await deleteDoc(doc(db, "riceSalary", el.dataset.id)); }
};
async function rcount(id, d) {
  const i = find(S.rice, id), cur = S.rsales.find(r => r.itemId === id)?.count || 0; if (d < 0 && cur <= 0) return;
  await setDoc(doc(db, "riceSales", `${S.date}_${id}`), { date: S.date, itemId: id, name: i.name, price: i.price, count: increment(d) }, { merge: true });
}
async function purge(col, itemId) { const s = await getDocs(query(collection(db, col), where("itemId", "==", itemId))); const b = writeBatch(db); s.docs.forEach(d => b.delete(d.ref)); return b.commit(); }
document.addEventListener("click", e => { const el = e.target.closest("[data-a]"); if (el) A[el.dataset.a]?.(el)?.catch?.(er => toast(er.message)); });
document.addEventListener("change", e => {
  if (e.target.id === "dt" && e.target.value) { S.date = e.target.value; dateSubs(); }
  if (e.target.dataset.uid && isAdmin()) updateDoc(doc(db, "users", e.target.dataset.uid), { ["perms." + e.target.dataset.k]: e.target.checked }).catch(er => toast(er.message));
});
setInterval(() => { if (S.user && $("#modal").hidden) render(); }, 30000);
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
render();
