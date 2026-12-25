/* ============================================
   FACTPRO — Système de licence
   Clés valides stockées en empreintes SHA-256.
   Pour ajouter des clés : tools/generer-cles.js
   ============================================ */

"use strict";

const LICENSE_KEY_HASHES = [
  "9a76b7db2a13eeb1926d8b531fc07cf0829e213026734e29f1aeaea215f25080",
  "a9b9990b5cf7c9a9bb29971df58a1f91007ec3a037834733a7016280414cb156",
  "94da9e2d278866638b0d870f458b7657238358546272b06968952ac26fcbbc8b",
  "b966ed13519d0f18c20c98f59a4628dd0c516b35d5477fdd9d7367953f8470ee",
  "2e6d0ebefc561493de6894a2f1b51f1f93b07cf50abd9f6faf1bc7801793a673",
  "b2bbe16c1ac73e7dbfc100e11e4a1ef0aa379609895ae65c240a41cb06e28e3d",
  "e2c5b3ae22b7ffe318b89f65d3b944c5ab8b03490364f1b7477ac0ac5706d057",
  "3304d8c29af3ae2daac97ec449838ebe192a078a5c765bfc51dd91971d9aef16",
  "f7c7da7efe63f3e117c940992d00782f9bd954786a7a2eecc5927b06790bfa5f",
  "bf26a86254264d3f6e09e1ad1f98f33da03cf4cd22c6f4390ecaccb360e48fcd"
];

const License = {
  STORAGE_KEY: "facturepro-license",

  isPremium() {
    try { return localStorage.getItem(this.STORAGE_KEY) === "active"; }
    catch (e) { return false; }
  },

  async checkKey(key) {
    const clean = (key || "").trim().toUpperCase();
    if (!/^FACT-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(clean)) return false;
    const hash = await this._sha256(clean);
    return LICENSE_KEY_HASHES.includes(hash);
  },

  async activate(key) {
    const ok = await this.checkKey(key);
    if (ok) {
      try { localStorage.setItem(this.STORAGE_KEY, "active"); } catch (e) { /* ignore */ }
    }
    return ok;
  },

  deactivate() {
    try { localStorage.removeItem(this.STORAGE_KEY); } catch (e) { /* ignore */ }
  },

  async _sha256(text) {
    const data = new TextEncoder().encode(text);
    const buf = await crypto.subtle.digest("SHA-256", data);
    return Array.from(new Uint8Array(buf))
      .map(b => b.toString(16).padStart(2, "0")).join("");
  }
};
