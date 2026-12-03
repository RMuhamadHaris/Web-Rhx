/**
 * RHX STORE — Konfigurasi Firebase Firestore (Web SDK v9+ Modular)
 *
 * PANDUAN INTEGRASI REAL-TIME DATABASE:
 * 1. Buka Firebase Console (https://console.firebase.google.com/) -> Buat / pilih project Anda.
 * 2. Tambahkan Web App (</>) lalu salin object `firebaseConfig`.
 * 3. Tempelkan nilai `apiKey`, `projectId`, `appId`, dll. ke objek di bawah ini.
 * 4. Aktifkan Cloud Firestore dan atur Rules agar koleksi `rhx_reviews` bisa dibaca & ditambah.
 *
 * CATATAN FALLBACK MODE:
 * Selama `apiKey`, `projectId`, dan `appId` masih kosong (""), website otomatis berjalan
 * menggunakan `localStorage` + ulasan awal (seed reviews) sehingga bisa langsung diuji di localhost.
 */
window.RHX_FIREBASE_CONFIG = {
  apiKey: "",
  authDomain: "",
  projectId: "",
  storageBucket: "",
  messagingSenderId: "",
  appId: "",
  collectionName: "rhx_reviews"
};
