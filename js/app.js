/* ============================================
   FACTPRO — Logique applicative
   Facturation B2B simple avec suivi des paiements.
   ============================================ */

"use strict";

/* ————— État & stockage ————— */
const STORAGE_KEY = "facturepro-v1";
let state = { invoices: [] };
let currentInvoiceId = null;

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) state = { ...state, ...JSON.parse(raw) };
  } catch (e) { /* ignore */ }
}

function saveState() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (e) { /* ignore */ }
}

/* ————— Navigation ————— */
const views = {
  home: document.getElementById("view-home"),
  create: document.getElementById("view-create"),
  detail: document.getElementById("view-detail"),
  profile: document.getElementById("view-profile")
};

function showView(name) {
  Object.values(views).forEach(v => v.classList.remove("active"));
  if (views[name]) views[name].classList.add("active");
  document.querySelectorAll(".nav-btn[data-view]").forEach(b => {
    b.classList.toggle("active", b.dataset.view === name);
  });
  updatePremiumBadge();
  window.scrollTo(0, 0);
  if (name === "home") renderHome();
  if (name === "profile") renderProfile();
}

document.querySelectorAll(".nav-btn[data-view]").forEach(btn => {
  btn.addEventListener("click", () => showView(btn.dataset.view));
});

function updatePremiumBadge() {
  const badge = document.getElementById("premium-badge");
  if (badge) badge.style.display = License.isPremium() ? "flex" : "none";
}

/* ————— Décor SVG ————— */
function renderBgDecor() {
  const stars = [];
  for (let i = 0; i < 40; i++) {
    const x = Math.random() * 100, y = Math.random() * 70;
    const dur = (2 + Math.random() * 4).toFixed(1);
    const del = (Math.random() * 5).toFixed(1);
    stars.push(`<circle cx="${x}%" cy="${y}%" r="1.5" fill="#8fa3d4" opacity="0.4">
      <animate attributeName="opacity" values="0.1;0.8;0.1" dur="${dur}s" begin="${del}s" repeatCount="indefinite"/>
    </circle>`);
  }
  document.getElementById("bg-decor").innerHTML =
    `<svg xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid slice">${stars.join("")}</svg>`;
}

/* ————— Tableau de bord ————— */
function renderHome() {
  const invs = state.invoices;
  const paid = invs.filter(i => i.status === "paid");
  const revenue = paid.reduce((sum, i) => sum + Number(i.total || 0), 0);

  document.getElementById("stat-invoices").textContent = invs.length;
  document.getElementById("stat-paid").textContent = paid.length;
  document.getElementById("stat-revenue").textContent = revenue.toLocaleString("fr-FR");

  const list = document.getElementById("invoice-list");
  list.innerHTML = "";
  if (!invs.length) {
    list.innerHTML = '<p style="text-align:center;color:var(--text-dim);padding:20px">Aucune facture yet. Créez votre première facture !</p>';
    return;
  }
  [...invs].reverse().forEach(inv => {
    const card = document.createElement("button");
    card.className = "passage-card";
    const statusLabel = inv.status === "paid" ? "✅ Payée" : inv.status === "overdue" ? "⚠️ En retard" : "⏳ En attente";
    card.innerHTML = `
      <h3>${inv.number} — ${inv.clientName}</h3>
      <p>${inv.items.map(it => it.label).join(", ")}</p>
      <div class="passage-meta">${Number(inv.total).toLocaleString("fr-FR")} FCFA · ${statusLabel}</div>
    `;
    card.addEventListener("click", () => openDetail(inv.id));
    list.appendChild(card);
  });
}

/* ————— Formulaire de facture ————— */
function addItemRow(label = "", qty = 1, price = 0) {
  const row = document.createElement("div");
  row.className = "item-row";
  row.innerHTML = `
    <input class="item-label" type="text" placeholder="Article" value="${label}">
    <input class="item-qty" type="number" min="1" value="${qty}" style="width:60px">
    <input class="item-price" type="number" min="0" placeholder="Prix" value="${price}" style="width:100px">
    <button type="button" class="btn btn-icon item-remove">✕</button>
  `;
  row.querySelector(".item-remove").addEventListener("click", () => row.remove());
  document.getElementById("items-container").appendChild(row);
}

document.getElementById("btn-add-item").addEventListener("click", () => addItemRow());
addItemRow(); // ligne initiale

document.getElementById("invoice-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const clientName = document.getElementById("f-client-name").value.trim();
  const clientPhone = document.getElementById("f-client-phone").value.trim();
  const total = Number(document.getElementById("f-total").value);
  const notes = document.getElementById("f-notes").value.trim();

  const items = [...document.querySelectorAll(".item-row")].map(row => ({
    label: row.querySelector(".item-label").value.trim(),
    qty: Number(row.querySelector(".item-qty").value) || 1,
    price: Number(row.querySelector(".item-price").value) || 0
  })).filter(it => it.label);

  if (!clientName || !items.length || !total) {
    alert("Remplissez le nom du client, au moins un article et le total.");
    return;
  }

  const inv = {
    id: Date.now().toString(),
    number: "FAC-" + String(state.invoices.length + 1).padStart(4, "0"),
    clientName, clientPhone, items, total, notes,
    status: "pending",
    createdAt: new Date().toISOString()
  };
  state.invoices.push(inv);
  saveState();

  e.target.reset();
  document.getElementById("items-container").innerHTML = "";
  addItemRow();
  showView("home");
});

/* ————— Détail d'une facture ————— */
function openDetail(id) {
  currentInvoiceId = id;
  const inv = state.invoices.find(i => i.id === id);
  if (!inv) return;

  document.getElementById("detail-title").textContent = inv.number + " — " + inv.clientName;
  const statusLabel = inv.status === "paid" ? "✅ Payée" : inv.status === "overdue" ? "⚠️ En retard" : "⏳ En attente";
  document.getElementById("detail-status").textContent = statusLabel;

  const itemsHtml = inv.items.map(it =>
    `<div style="display:flex;justify-content:space-between;padding:6px 0;border-bottom:1px solid var(--border)">
      <span>${it.label} × ${it.qty}</span>
      <strong>${(it.qty * it.price).toLocaleString("fr-FR")} FCFA</strong>
    </div>`).join("");

  document.getElementById("detail-body").innerHTML = `
    <p><strong>Client :</strong> ${inv.clientName}${inv.clientPhone ? " (" + inv.clientPhone + ")" : ""}</p>
    <p><strong>Créée le :</strong> ${new Date(inv.createdAt).toLocaleDateString("fr-FR")}</p>
    <div style="margin:14px 0">${itemsHtml}</div>
    <p style="font-size:1.2rem"><strong>Total : ${Number(inv.total).toLocaleString("fr-FR")} FCFA</strong></p>
    ${inv.notes ? `<p style="color:var(--text-dim);font-style:italic">${inv.notes}</p>` : ""}
  `;

  document.getElementById("btn-mark-paid").style.display = inv.status === "paid" ? "none" : "block";
  showView("detail");
}

document.getElementById("btn-back-detail").addEventListener("click", () => showView("home"));
document.getElementById("btn-back-create").addEventListener("click", () => showView("home"));

document.getElementById("btn-mark-paid").addEventListener("click", () => {
  const inv = state.invoices.find(i => i.id === currentInvoiceId);
  if (inv) { inv.status = "paid"; saveState(); openDetail(currentInvoiceId); renderHome(); }
});

document.getElementById("btn-delete").addEventListener("click", () => {
  if (!confirm("Supprimer cette facture ?")) return;
  state.invoices = state.invoices.filter(i => i.id !== currentInvoiceId);
  saveState();
  showView("home");
});

/* ————— Envoi WhatsApp ————— */
document.getElementById("btn-whatsapp").addEventListener("click", () => {
  const inv = state.invoices.find(i => i.id === currentInvoiceId);
  if (!inv) return;
  const itemsText = inv.items.map(it => `• ${it.label} x${it.qty} : ${(it.qty * it.price).toLocaleString("fr-FR")} FCFA`).join("\n");
  const msg = `Facture ${inv.number}\nClient : ${inv.clientName}\n\n${itemsText}\n\nTotal : ${Number(inv.total).toLocaleString("fr-FR")} FCFA\n\n${inv.notes || ""}\n\nPaiement : MTN MoMo +229 01 96 62 20 47 ou Moov Money +229 01 94 77 61 14`;
  const phone = inv.clientPhone ? inv.clientPhone.replace(/\D/g, "") : "";
  const url = phone
    ? `https://wa.me/${phone}?text=${encodeURIComponent(msg)}`
    : `https://wa.me/?text=${encodeURIComponent(msg)}`;
  window.open(url, "_blank");
});

/* ————— Boutons de création ————— */
document.getElementById("btn-new-invoice").addEventListener("click", () => showView("create"));
document.getElementById("nav-new-invoice").addEventListener("click", () => showView("create"));

/* ————— Profil & licence ————— */
function renderProfile() {
  const premium = License.isPremium();
  const status = document.getElementById("license-status");
  const activate = document.getElementById("license-activate");
  if (premium) {
    status.innerHTML = '<div class="license-badge">👑 FacturePro actif — merci !</div>';
    activate.style.display = "none";
    document.getElementById("btn-deactivate-license").style.display = "block";
  } else {
    status.innerHTML = '<div class="license-badge free">Version gratuite — factures limitées</div>';
    activate.style.display = "block";
    document.getElementById("btn-deactivate-license").style.display = "none";
  }
}

document.getElementById("license-btn").addEventListener("click", async () => {
  const input = document.getElementById("license-input");
  const msg = document.getElementById("license-msg");
  const key = input.value.trim();
  if (!key) { msg.textContent = "Entrez votre clé."; msg.className = "license-msg err"; return; }
  msg.textContent = "Vérification…";
  const ok = await License.activate(key);
  if (ok) {
    msg.textContent = "🎉 Licence activée ! FacturePro est débloqué.";
    msg.className = "license-msg ok";
    input.value = "";
    updatePremiumBadge();
    renderProfile();
  } else {
    msg.textContent = "Clé invalide. Vérifiez et réessayez.";
    msg.className = "license-msg err";
  }
});

document.getElementById("btn-deactivate-license").addEventListener("click", () => {
  if (!confirm("Désactiver FacturePro sur cet appareil ?")) return;
  License.deactivate();
  updatePremiumBadge();
  renderProfile();
});

document.getElementById("btn-reset").addEventListener("click", () => {
  if (confirm("Effacer toutes vos factures ?")) {
    state = { invoices: [] };
    saveState();
    renderHome();
    renderProfile();
  }
});

/* ————— Génération de note IA (gratuit via Pollinations.ai) ————— */
document.getElementById("btn-generate-note").addEventListener("click", async () => {
  const btn = document.getElementById("btn-generate-note");
  const preview = document.getElementById("ai-note-preview");
  const notesField = document.getElementById("f-notes");
  const clientName = document.getElementById("f-client-name").value.trim() || "votre client";
  const total = document.getElementById("f-total").value || "0";

  btn.disabled = true;
  btn.textContent = "⏳ Génération en cours...";
  preview.style.display = "none";

  const prompt = `Rédige une note de remerciement professionnelle courte en français pour une facture B2B. Client: ${clientName}. Montant: ${total} FCFA. Ton professionnel et chaleureux. Maximum 3 phrases.`;
  const url = "https://text.pollinations.ai/prompt/" + encodeURIComponent(prompt);

  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error("API indisponible");
    const text = (await res.text()).trim();
    preview.textContent = "\"" + text + "\"";
    preview.style.display = "block";
    notesField.value = text;
  } catch (e) {
    notesField.value = "Merci pour votre confiance. Nous restons à votre disposition pour toute collaboration future. Cordialement.";
    preview.textContent = "Note professionnelle par défaut (IA indisponible).";
    preview.style.display = "block";
  } finally {
    btn.disabled = false;
    btn.textContent = "✨ GÉNÉRER UNE NOTE PRO AVEC IA (gratuit)";
  }
});

/* ————— Impression PDF ————— */
document.getElementById("btn-print-pdf").addEventListener("click", () => window.print());

/* ————— Init ————— */
loadState();
renderBgDecor();
renderHome();
updatePremiumBadge();
