/* ============================================
   FACTPRO — Logique applicative
   Facturation B2B simple avec suivi des paiements.
   ============================================ */

"use strict";

/* ————— État & stockage ————— */
const STORAGE_KEY = "facturepro-v1";
let state = {
  invoices: [],
  company: { name: "", address: "", phone: "", email: "", ncc: "" }
};
let currentInvoiceId = null;

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      state = { ...state, ...parsed };
      state.company = { ...state.company, ...(parsed.company || {}) };
    }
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
  const clientAddress = document.getElementById("f-client-address").value.trim();
  const issueDate = document.getElementById("f-issue-date").value;
  const dueDate = document.getElementById("f-due-date").value;
  const vatPct = Number(document.getElementById("f-vat").value) || 0;
  const total = Number(document.getElementById("f-total").value);
  const notes = document.getElementById("f-notes").value.trim();

  const items = [...document.querySelectorAll(".item-row")].map(row => ({
    label: row.querySelector(".item-label").value.trim(),
    qty: Number(row.querySelector(".item-qty").value) || 1,
    price: Number(row.querySelector(".item-price").value) || 0
  })).filter(it => it.label);

  if (!clientName || !items.length || !total || !issueDate) {
    alert("Remplissez le nom du client, la date d'émission, au moins un article et le total HT.");
    return;
  }

  const year = issueDate.slice(0, 4);
  const inv = {
    id: Date.now().toString(),
    number: "FAC-" + year + "-" + String(state.invoices.length + 1).padStart(4, "0"),
    clientName, clientPhone, clientAddress, items, total, vatPct,
    issueDate, dueDate, notes,
    status: "pending",
    createdAt: new Date().toISOString()
  };
  state.invoices.push(inv);
  saveState();

  e.target.reset();
  document.getElementById("items-container").innerHTML = "";
  addItemRow();
  document.getElementById("f-issue-date").value = new Date().toISOString().slice(0, 10);
  showView("home");
});

/* ————— Détail d'une facture : génération de la facture professionnelle ————— */
function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

function formatDate(iso) {
  if (!iso) return "—";
  return new Date(iso + "T00:00:00").toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit", year: "numeric" });
}

function formatMoney(n) {
  return Number(n || 0).toLocaleString("fr-FR") + " FCFA";
}

/* ————— Conversion du montant en lettres françaises ————— */
function numberToFrenchWords(num) {
  const units = ["zéro", "un", "deux", "trois", "quatre", "cinq", "six", "sept", "huit", "neuf", "dix",
    "onze", "douze", "treize", "quatorze", "quinze", "seize", "dix-sept", "dix-huit", "dix-neuf"];
  const tens = ["", "", "vingt", "trente", "quarante", "cinquante", "soixante", "soixante", "quatre-vingt", "quatre-vingt"];

  function below100(n) {
    if (n < 20) return units[n];
    const t = Math.floor(n / 10), u = n % 10;
    if (t === 7 || t === 9) {
      const base = tens[t] + "-et-";
      if (u === 1) return base + "onze";
      return base + units[u + 10];
    }
    if (t === 8 && u === 0) return "quatre-vingts";
    if (t === 8) return "quatre-vingt-" + units[u];
    if (t === 7) return "soixante-" + (u === 0 ? "dix" : units[10 + u]);
    if (u === 0) return tens[t];
    if (u === 1 && t !== 8) return tens[t] + " et un";
    return tens[t] + "-" + units[u];
  }

  function below1000(n) {
    if (n < 100) return below100(n);
    const h = Math.floor(n / 100), r = n % 100;
    let s = (h === 1 ? "cent" : units[h] + " cent");
    if (r === 0 && h > 1) s += "s";
    if (r > 0) s += " " + below100(r);
    return s;
  }

  if (num === 0) return "zéro";
  const millions = Math.floor(num / 1000000);
  const thousands = Math.floor((num % 1000000) / 1000);
  const rest = num % 1000;
  let parts = [];
  if (millions > 0) parts.push(below1000(millions) + " million" + (millions > 1 ? "s" : ""));
  if (thousands > 0) parts.push((thousands === 1 ? "mille" : below1000(thousands) + " mille"));
  if (rest > 0) parts.push(below1000(rest));
  return parts.join(" ");
}

function amountInWords(amount) {
  const n = Math.round(Number(amount) || 0);
  const words = numberToFrenchWords(n);
  return words.charAt(0).toUpperCase() + words.slice(1) + " (" + n.toLocaleString("fr-FR") + ") FCFA";
}

function openDetail(id) {
  currentInvoiceId = id;
  const inv = state.invoices.find(i => i.id === id);
  if (!inv) return;
  const co = state.company;

  document.getElementById("detail-title").textContent = inv.number + " — " + inv.clientName;
  const statusLabel = inv.status === "paid" ? "✅ Payée" : inv.status === "overdue" ? "⚠️ En retard" : "⏳ En attente";
  document.getElementById("detail-status").textContent = statusLabel;

  const vat = inv.vatPct ? Math.round(inv.total * inv.vatPct) / 100 : 0;
  const totalTTC = inv.total + vat;
  const qrData = `FACTURE ${inv.number} | ${inv.clientName} | ${formatMoney(totalTTC)} | ${formatDate(inv.issueDate)}`;
  const qrUrl = "https://api.qrserver.com/v1/create-qr-code/?size=110x110&data=" + encodeURIComponent(qrData);

  const itemsRows = inv.items.map(it => `
    <tr>
      <td>${esc(it.label)}</td>
      <td style="text-align:center">${it.qty}</td>
      <td style="text-align:right">${formatMoney(it.price)}</td>
      <td style="text-align:right"><strong>${formatMoney(it.qty * it.price)}</strong></td>
    </tr>`).join("");

  const companyBlock = co.name ? `
    <div class="ip-party">
      <div class="ip-company-name">${esc(co.name)}</div>
      ${co.address ? esc(co.address) + "<br>" : ""}
      ${co.phone ? "Tél : " + esc(co.phone) + "<br>" : ""}
      ${co.email ? esc(co.email) + "<br>" : ""}
      ${co.ncc ? "NCC/RCCM : " + esc(co.ncc) : ""}
    </div>` : `<div class="ip-party ip-warn">⚠️ Complétez votre profil entreprise dans le Profil pour une facture complète.</div>`;

  document.getElementById("invoice-paper").innerHTML = `
    <div class="ip-header">
      <div>
        <div class="ip-doc-title">FACTURE</div>
        <div class="ip-doc-number">N° ${esc(inv.number)}</div>
      </div>
      ${co.name ? `<img src="assets/logo.svg" alt="Logo" class="ip-logo">` : ""}
    </div>

    <div class="ip-parties">
      ${companyBlock}
      <div class="ip-party">
        <strong>Facturé à :</strong><br>
        <strong>${esc(inv.clientName)}</strong><br>
        ${inv.clientAddress ? esc(inv.clientAddress) + "<br>" : ""}
        ${inv.clientPhone ? "Tél : " + esc(inv.clientPhone) : ""}
      </div>
    </div>

    <div class="ip-dates">
      <span>Date d'émission : <strong>${formatDate(inv.issueDate)}</strong></span>
      <span>Échéance : <strong>${inv.dueDate ? formatDate(inv.dueDate) : "À réception"}</strong></span>
      <span class="ip-status">${statusLabel}</span>
    </div>

    <table class="ip-table">
      <thead>
        <tr><th>Article / Service</th><th style="text-align:center">Qté</th><th style="text-align:right">P.U.</th><th style="text-align:right">Total</th></tr>
      </thead>
      <tbody>${itemsRows}</tbody>
    </table>

    <div class="ip-totals">
      <div><span>Sous-total HT :</span><strong>${formatMoney(inv.total)}</strong></div>
      ${inv.vatPct ? `<div><span>TVA (${inv.vatPct}%) :</span><strong>${formatMoney(vat)}</strong></div>` : ""}
      <div class="ip-grand-total"><span>Total TTC :</span><strong>${formatMoney(totalTTC)}</strong></div>
    </div>

    <div class="ip-amount-words">Arrêtée la présente facture à la somme de : <strong>${esc(amountInWords(totalTTC))}</strong></div>

    ${inv.notes ? `<div class="ip-notes">${esc(inv.notes)}</div>` : ""}

    <div class="ip-footer">
      <div class="ip-legal">
        <p><strong>Conditions de paiement :</strong> Mobile Money — MTN MoMo +229 01 96 62 20 47 ou Moov Money +229 01 94 77 61 14.</p>
        <p>Merci de votre confiance. Toute réclamation doit être faite dans les 7 jours suivant la réception de cette facture.</p>
        ${co.ncc ? `<p>NCC/RCCM : ${esc(co.ncc)}</p>` : ""}
      </div>
      <div class="ip-sign-qr">
        <div class="ip-signature">
          <span>Signature et cachet</span>
          <div class="ip-sign-line"></div>
          <small>${esc(co.name || "L'entreprise")}</small>
        </div>
        <img src="${qrUrl}" alt="QR code facture" class="ip-qr" width="110" height="110">
      </div>
    </div>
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
  const co = state.company;
  const vat = inv.vatPct ? Math.round(inv.total * inv.vatPct) / 100 : 0;
  const totalTTC = inv.total + vat;
  const itemsText = inv.items.map(it => `• ${it.label} x${it.qty} : ${formatMoney(it.qty * it.price)}`).join("\n");
  const sender = co.name ? `\nDe : ${co.name}${co.phone ? " (" + co.phone + ")" : ""}` : "";
  const msg = `FACTURE ${inv.number}${sender}\nClient : ${inv.clientName}\nDate : ${formatDate(inv.issueDate)}\n\n${itemsText}\n\nSous-total HT : ${formatMoney(inv.total)}${inv.vatPct ? `\nTVA (${inv.vatPct}%) : ${formatMoney(vat)}` : ""}\nTotal TTC : ${formatMoney(totalTTC)}\n\n${inv.notes || ""}\n\nPaiement : MTN MoMo +229 01 96 62 20 47 ou Moov Money +229 01 94 77 61 14`;
  const phone = inv.clientPhone ? inv.clientPhone.replace(/\D/g, "") : "";
  const url = phone
    ? `https://wa.me/${phone}?text=${encodeURIComponent(msg)}`
    : `https://wa.me/?text=${encodeURIComponent(msg)}`;
  window.open(url, "_blank");
});

/* ————— Boutons de création ————— */
document.getElementById("btn-new-invoice").addEventListener("click", () => showView("create"));
document.getElementById("nav-new-invoice").addEventListener("click", () => showView("create"));

/* ————— Profil entreprise ————— */
function renderCompanyForm() {
  const c = state.company;
  document.getElementById("co-name").value = c.name || "";
  document.getElementById("co-address").value = c.address || "";
  document.getElementById("co-phone").value = c.phone || "";
  document.getElementById("co-email").value = c.email || "";
  document.getElementById("co-ncc").value = c.ncc || "";
}

document.getElementById("btn-save-company").addEventListener("click", () => {
  state.company = {
    name: document.getElementById("co-name").value.trim(),
    address: document.getElementById("co-address").value.trim(),
    phone: document.getElementById("co-phone").value.trim(),
    email: document.getElementById("co-email").value.trim(),
    ncc: document.getElementById("co-ncc").value.trim()
  };
  saveState();
  const msg = document.getElementById("company-msg");
  msg.textContent = state.company.name
    ? "✅ Entreprise sauvegardée ! Elle apparaîtra sur vos factures."
    : "⚠️ Entrez au moins le nom de votre entreprise.";
  msg.className = state.company.name ? "license-msg ok" : "license-msg err";
});

/* ————— Profil & licence ————— */
function renderProfile() {
  renderCompanyForm();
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
document.getElementById("f-issue-date").value = new Date().toISOString().slice(0, 10);
