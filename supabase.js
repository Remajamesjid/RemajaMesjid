const db = supabase.createClient(
  "https://csfmimjzncsphbwkbqtv.supabase.co",
  "sb_publishable_nEeZgjsQJlqep5XEm-dBaA_CYw35b9X"
);
const $ = id => document.getElementById(id);

// 0812..., 62812..., +62812... menjadi +62812...; selain itu null
function formatHp(nilai) {
  const n = nilai.replace(/[\s-]/g, "");
  return /^(\+62|62|0)8\d{7,11}$/.test(n) ? n.replace(/^(\+62|62|0)/, "+62") : null;
}

function pesanError(error) {
  const t = error.message.toLowerCase();
  if (t.includes("invalid login")) return "No. HP atau password salah.";
  if (t.includes("already registered")) return "No. HP sudah terdaftar. Silakan masuk.";
  if (t.includes("database error")) return "Username, email, atau no. HP sudah dipakai.";
  if (t.includes("expired") || t.includes("invalid")) return "Kode OTP salah atau kedaluwarsa.";
  if (t.includes("rate") || t.includes("seconds")) return "Terlalu sering mencoba. Tunggu sebentar.";
  return "Gagal: " + error.message;
}

// Kunci tombol selama menunggu server, supaya OTP tidak terkirim dobel
function saatKirim(formId, kerja) {
  $(formId).addEventListener("submit", async e => {
    e.preventDefault();
    const tombol = e.target.querySelector("[type=submit]");
    tombol.disabled = true;
    try { await kerja(); }
    catch { $("status").textContent = "Tidak bisa terhubung. Periksa internet."; }
    finally { tombol.disabled = false; }
  });
}

// Pindah halaman dengan jeda: kartu memburam dulu, tanpa ikon loading
let blur;
function pindah(url, tunggu = 0, ganti = false) {
  setTimeout(() => {
    blur = document.querySelector(".card, .page").animate(
      [{ filter: "blur(0)", opacity: 1 }, { filter: "blur(12px)", opacity: 0.35 }],
      { duration: 500, easing: "ease", fill: "forwards" }
    );
    setTimeout(() => ganti ? location.replace(url) : location.assign(url), 500);
  }, tunggu);
}
// Link antar halaman (daftar, lupa password, masuk) ikut memburam
document.addEventListener("click", e => {
  const a = e.target.closest('a[href$=".html"]');
  if (!a) return;
  e.preventDefault();
  pindah(a.getAttribute("href"));
});
// Saat tombol kembali ditekan, kartu jangan tetap buram
addEventListener("pageshow", () => blur && blur.cancel());

// Getar hanya kalau pesannya berupa kesalahan (login, daftar, lupa password).
// Halaman lain sudah diatur di app.js dan absen.js.
if ($("status") && !document.body.dataset.menu) {
  new MutationObserver(() => {
    if (/salah|gagal|tidak |terlalu|sudah terdaftar|sudah dipakai|belum tersedia/i.test($("status").textContent))
      navigator.vibrate && navigator.vibrate([200, 100, 200]);
  }).observe($("status"), { childList: true });
}

// Notif kesalahan hilang sendiri setelah 1,2 detik
if ($("status")) {
  let hilang;
  new MutationObserver(() => {
    const s = $("status");
    clearTimeout(hilang);
    if (s.classList.contains("salah") || /salah|gagal|tidak |terlalu|sudah terdaftar|sudah dipakai|belum tersedia|ditutup|wajib|di luar/i.test(s.textContent))
      hilang = setTimeout(() => { s.textContent = ""; s.classList.remove("salah"); }, 1200);
  }).observe($("status"), { childList: true });
}
