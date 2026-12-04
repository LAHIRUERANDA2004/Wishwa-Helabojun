import { auth, db } from "./firebase-config.js";
import { GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { collection, doc, updateDoc, deleteDoc, onSnapshot } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const ADMIN = "lahirueranda082@gmail.com";
const MODS = { bojun: "හෙළ බොජුන්", shop: "සාප්පු විකුණුම්", rice: "රයිස් / කොත්තු" };
const $ = s => document.querySelector(s), app = $("#app");
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const toast = m => { const t = $("#toast"); t.textContent = m; t.classList.add("on"); setTimeout(() => t.classList.remove("on"), 2800); };
let unsub;

onAuthStateChanged(auth, u => {
  unsub?.();
  if (!u) return (app.innerHTML = `<div class="login"><h2>Admin sign in</h2><button class="y big" style="justify-content:center" id="in">Sign in with Google</button></div>`, $("#in").onclick = () => signInWithPopup(auth, new GoogleAuthProvider()).catch(e => toast(e.message)));
  if (u.email !== ADMIN) return (app.innerHTML = `<div class="card">Access denied. This panel is only for the super admin.<div class="gap"><button id="out">Sign out</button></div></div>`, $("#out").onclick = () => signOut(auth));
  unsub = onSnapshot(collection(db, "users"), s => {
    const users = s.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => (a.email || "").localeCompare(b.email || ""));
    app.innerHTML = `<h2>Users (${users.length})</h2>` + (users.map(x => `<div class="card"><b>${esc(x.name || "-")}</b><div class="muted">${esc(x.email)}</div>
      <div class="ur">${Object.entries(MODS).map(([k, t]) => `<label><input type="checkbox" data-uid="${x.id}" data-k="${k}" ${x.perms?.[k] ? "checked" : ""}>${t}</label>`).join("")}</div>${x.id !== u.uid ? `<div class="gap"><button class="r sm" data-rm="${x.id}" data-email="${esc(x.email)}">Remove user</button></div>` : ""}</div>`).join("") || `<div class="card muted">No users yet.</div>`)
      + `<p class="muted">As admin you can edit or delete any item, price, stock or daily entry in the main app at any time. <a href="index.html">Open the main app</a>.</p><div class="gap"><button class="alt" id="out">Sign out</button></div>`;
    $("#out").onclick = () => signOut(auth);
  }, e => toast(e.message));
});
document.addEventListener("change", e => {
  const t = e.target; if (!t.dataset.uid) return;
  updateDoc(doc(db, "users", t.dataset.uid), { ["perms." + t.dataset.k]: t.checked }).then(() => toast("Saved")).catch(er => { toast(er.message); t.checked = !t.checked; });
});
document.addEventListener("click", e => {
  const b = e.target.closest("[data-rm]"); if (!b) return;
  if (confirm(`Remove ${b.dataset.email}? They will lose all access until you enable them again.`))
    deleteDoc(doc(db, "users", b.dataset.rm)).then(() => toast("User removed")).catch(er => toast(er.message));
});
