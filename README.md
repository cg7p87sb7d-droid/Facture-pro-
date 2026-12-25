# 💼 FacturePro

SaaS B2B de **facturation électronique simple** pour les entreprises, freelances et commerçants.
Créez des factures professionnelles en 30 secondes, envoyez-les par WhatsApp et suivez les paiements via **Mobile Money**.

## ✨ Fonctionnalités

- **📄 Création de facture en 30 secondes** — client, articles, total automatiquement calculé
- **📲 Envoi par WhatsApp** — message formaté avec détails de la facture et numéros de paiement
- **✅ Suivi des paiements** — statuts : en attente, payée, en retard
- **📊 Tableau de bord** — nombre de factures, factures payées, revenus totaux
- **💚 Paiement Mobile Money** — MTN MoMo et Moov Money intégrés
- **📱 Installable** sur l'écran d'accueil (PWA)
- **🌍 Multi-pays ready** — architecture extensible (UEMOA, Afrique de l'Est...)

## 👑 Modèle freemium

| Version | Contenu |
|---|---|
| **Gratuit** | Création de factures de base |
| **Pro** | Envoi illimité, tableau de bord complet, suivi avancée |

### Activer FacturePro

1. Payez sur **MTN MoMo : +229 01 96 62 20 47** ou **Moov Money : +229 01 94 77 61 14**
2. Recevez votre clé d'activation (format `FACT-XXXX-XXXX`)
3. Dans l'app : **Profil → collez votre clé → Activer ma licence**

## 🚀 Utilisation

Ouvrez `index.html` dans un navigateur moderne, ou hébergez ce dossier sur
GitHub Pages, Netlify, Vercel... Sur iPhone : Safari → Partager →
**Sur l'écran d'accueil**.

## 📁 Structure

```
├── index.html              Page principale (4 vues)
├── css/styles.css          Styles & animations
├── js/license.js           Système de licence (SHA-256)
├── js/app.js               Logique (factures, WhatsApp, progression)
├── assets/logo.svg         Icône
├── manifest.webmanifest    Configuration PWA
├── tools/generer-cles.js   Générateur de clés (vendeur)
└── README.md
```

## 🔧 Pour le vendeur : générer de nouvelles clés

```bash
node tools/generer-cles.js 5
```

## 🗺️ Feuille de route multi-pays

- **Phase 1** : Bénin, Togo, Burkina, Niger, Mali (Moov Money / MTN MoMo, XOF)
- **Phase 2** : Sénégal, Côte d'Ivoire (Orange Money / Wave, XOF)
- **Phase 3** : Kenya, Tanzanie, Ouganda (M-Pesa, devises locales)
- **Phase 4** :Europe/Amérique (carte bancaire via Stripe, EUR/USD)
