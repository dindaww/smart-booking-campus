# Perbedaan Autentikasi dari Modul Kursus

| Aspek | Modul kursus | Proyek ini |
|---|---|---|
| Kredensial | Bearer token disimpan di localStorage | Cookie sesi Sanctum; token CSRF pada alur SPA |
| Identitas | `/api/user` | `/api/v1/auth/me` |
| Otorisasi | `CheckRole`, `AuthContext` | Middleware `EnsureUserHasRole`, tabel role dan permission |
| Keluar | Halaman `/logout`; pada contoh token tetap berlaku di server | Endpoint logout mengakhiri sesi server |

Penyimpanan token di localStorage membuat token dapat dibaca oleh JavaScript yang berjalan di origin bila terjadi XSS. Cookie `HttpOnly` mengurangi akses JavaScript terhadap cookie sesi, sedangkan request berbasis cookie memerlukan perlindungan CSRF. HTTPS, cookie secure, dan validasi CSRF tetap diperlukan.

Untuk SPA satu situs, cookie sesi menghindari penyimpanan bearer token di browser. Konfigurasi lintas origin memerlukan CORS dengan credentials dan daftar stateful domains yang tepat.

## Verifikasi sesi dan CSRF

Tinjauan konfigurasi pada Laravel 13.44.1 dan Sanctum 4.5.0: `bootstrap/app.php` mengaktifkan `statefulApi()`, domain frontend lokal `localhost:5173` dan `127.0.0.1:5173` tercantum dalam daftar Sanctum stateful, dan konfigurasi middleware Sanctum menunjuk ke `ValidateCsrfToken`. Tidak ditemukan pengecualian CSRF aplikasi. Middleware terpasang memeriksa `Sec-Fetch-Site`: nilai `same-origin` diterima sebagai verifikasi origin; jika header tidak ada atau bernilai `cross-site`, token CSRF tetap harus cocok.

Uji logout/session invalidation **sebelum merge** dilakukan menggunakan akun mahasiswa seed melalui aplikasi lokal, tanpa mengubah driver sesi aktual `database`. Hasil historis: login 200; GET `/api/v1/auth/me` sebelum logout 200; POST logout dengan token CSRF valid 200; GET `/api/v1/auth/me` sesudah logout 401; replay cookie sesi persis yang disalin sebelum logout juga 401. POST AI tanpa sesi ditolak 401. Nilai cookie/token tidak dicatat.

Pemeriksaan CSRF terkontrol **sebelum merge** memakai server terpisah dengan session cookie sementara dan cache in-memory. Pada sesi terautentikasi yang sama: POST same-origin tanpa token tetapi dengan `Sec-Fetch-Site: same-origin` menghasilkan 200; stateful POST tanpa token dan tanpa `Sec-Fetch-Site` menghasilkan 419; stateful POST dengan `Sec-Fetch-Site: cross-site` tanpa token menghasilkan 419; POST dengan token CSRF valid menghasilkan 200. Dengan demikian, hasil Safari same-origin tanpa token sesuai perilaku origin verification Laravel 13, sementara request tanpa bukti same-origin tetap memerlukan token.

Konfigurasi runtime lokal memakai cookie sesi `HttpOnly`, `SameSite=Lax`, dan `Secure=false` pada HTTP lokal. `XSRF-TOKEN` tersedia agar frontend dapat menyalin nilainya ke header CSRF; cookie tersebut tidak semestinya dianggap sebagai cookie autentikasi. Secure cookie perlu diaktifkan pada deployment HTTPS.

Pemisahan bukti: perilaku middleware dan daftar domain berasal dari tinjauan kode serta konfigurasi terpasang; status HTTP berasal dari dua uji runtime terkontrol yang disebutkan terpisah di atas. Cookie sesi, cache, dan nilai token tidak dicatat. Sesi sementara uji logout dibersihkan dari penyimpanan berdasarkan cookie uji yang dibuat selama proses.

## Integrasi setelah merge — STEP 07.3

- Pemilik melaporkan browser smoke test mahasiswa 8/8 dan admin/role 9/9 lulus, mencakup login, dashboard, session persistence setelah refresh, logout, dan pembatasan halaman menurut role. Ini laporan pemilik, bukan pengujian browser Codex.
- Request tanpa autentikasi ke protected API dengan `Accept: application/json` memberi HTTP 401; endpoint Sanctum CSRF-cookie memberi HTTP 204. Atribut cookie lokal sebelumnya diperiksa, tetapi konfigurasi produksi HTTPS belum diuji.
- Pada saat STEP 07.3, pemeriksaan authenticated CSRF dan replay sesi lama **belum diuji ulang setelah merge** karena harness terisolasi belum tersedia. Verdict Codex STEP 07.3 **HOLD** dan persetujuan pemilik untuk menunda kedua retest adalah hasil historis pada tahap itu.
- Kedua retest tersebut kemudian diselesaikan pada STEP 08.5 menggunakan HTTP middleware nyata, `APP_ENV=local`, sesi database pada `smart_campus_booking_test`, cache/mail array, queue sync, dan identitas sintetik. PHPUnit tetap bukan bukti enforcement CSRF. Hasil detail ada di [laporan verifikasi final](final-testing-verification.md) dan [laporan integrasi](integration-testing-verification.md).
- HTTP 500 saat request tidak menyertakan `Accept: application/json` adalah temuan hardening BE terpisah; jangan gabungkan dengan hasil 401 untuk request JSON yang benar.

Rincian STEP 07 dan verifikasi tertunda tercatat di [`docs/integration-testing-verification.md`](integration-testing-verification.md) dan [`docs/security/TEMUAN_SECURITY_AI.md`](security/TEMUAN_SECURITY_AI.md).

## Catatan kode contoh

Dari pembacaan kode modul contoh: `CheckRole` menggunakan `$request->user` tanpa pemanggilan `()`, `login()` tidak mengembalikan nilai pada sukses, dan akses `error.response` dapat gagal pada error jaringan. Ini temuan pembacaan kode; tidak ada runtime test modul kursus yang dijalankan.

Perbandingan implementasi modul kursus berasal dari pembacaan kode, bukan uji runtime modul tersebut. Uji runtime autentikasi proyek dicatat pada bagian terpisah di atas; konkurensi booking diuji setelah merge dan dicatat pada [`laporan integrasi`](integration-testing-verification.md). Hasil lokal tersebut tidak membuktikan pengiriman SMTP produksi atau keamanan deployment. Konsolidasi atribusi dan pemeriksaan yang masih terbuka ada di [laporan verifikasi final](final-testing-verification.md).
