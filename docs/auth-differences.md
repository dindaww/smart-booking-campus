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

Uji logout/session invalidation dilakukan menggunakan akun mahasiswa seed melalui aplikasi lokal, tanpa mengubah driver sesi aktual `database`. Hasil: login 200; GET `/api/v1/auth/me` sebelum logout 200; POST logout dengan token CSRF valid 200; GET `/api/v1/auth/me` sesudah logout 401; replay cookie sesi persis yang disalin sebelum logout juga 401. POST AI tanpa sesi ditolak 401.

Pemeriksaan CSRF terkontrol sebelumnya memakai server terpisah dengan session cookie sementara dan cache in-memory. Pada sesi terautentikasi yang sama: POST same-origin tanpa token tetapi dengan `Sec-Fetch-Site: same-origin` menghasilkan 200; stateful POST tanpa token dan tanpa `Sec-Fetch-Site` menghasilkan 419; stateful POST dengan `Sec-Fetch-Site: cross-site` tanpa token menghasilkan 419; POST dengan token CSRF valid menghasilkan 200. Dengan demikian, hasil Safari same-origin tanpa token sesuai perilaku origin verification Laravel 13, sementara request tanpa bukti same-origin tetap memerlukan token.

Konfigurasi runtime lokal memakai cookie sesi `HttpOnly`, `SameSite=Lax`, dan `Secure=false` pada HTTP lokal. `XSRF-TOKEN` tersedia agar frontend dapat menyalin nilainya ke header CSRF; cookie tersebut tidak semestinya dianggap sebagai cookie autentikasi. Secure cookie perlu diaktifkan pada deployment HTTPS.

Pemisahan bukti: perilaku middleware dan daftar domain berasal dari tinjauan kode serta konfigurasi terpasang; status HTTP berasal dari dua uji runtime terkontrol yang disebutkan terpisah di atas. Cookie sesi, cache, dan nilai token tidak dicatat. Sesi sementara uji logout dibersihkan dari penyimpanan berdasarkan cookie uji yang dibuat selama proses.

## Catatan kode contoh

Dari pembacaan kode modul contoh: `CheckRole` menggunakan `$request->user` tanpa pemanggilan `()`, `login()` tidak mengembalikan nilai pada sukses, dan akses `error.response` dapat gagal pada error jaringan. Ini temuan pembacaan kode; tidak ada runtime test modul kursus yang dijalankan.

Perbandingan implementasi modul kursus berasal dari pembacaan kode, bukan uji runtime modul tersebut. Uji runtime proyek yang benar-benar dilakukan terbatas pada skenario sesi/CSRF yang dicatat di atas; hasil ini tidak membuktikan pengiriman email, keamanan produksi, atau konkurensi booking.
