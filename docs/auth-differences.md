# Perbedaan Autentikasi dari Modul Kursus

| Aspek | Modul kursus | Proyek ini |
|---|---|---|
| Kredensial | Bearer token disimpan di localStorage | Cookie sesi Sanctum; token CSRF pada alur SPA |
| Identitas | `/api/user` | `/api/v1/auth/me` |
| Otorisasi | `CheckRole`, `AuthContext` | Middleware `EnsureUserHasRole`, tabel role dan permission |
| Keluar | Halaman `/logout`; pada contoh token tetap berlaku di server | Endpoint logout mengakhiri sesi server |

Penyimpanan token di localStorage membuat token dapat dibaca oleh JavaScript yang berjalan di origin bila terjadi XSS. Cookie `HttpOnly` mengurangi akses JavaScript terhadap cookie sesi, sedangkan request berbasis cookie memerlukan perlindungan CSRF. HTTPS, cookie secure, dan validasi CSRF tetap diperlukan.

Untuk SPA satu situs, cookie sesi menghindari penyimpanan bearer token di browser. Konfigurasi lintas origin memerlukan CORS dengan credentials dan daftar stateful domains yang tepat.

## Catatan kode contoh

Dari pembacaan kode modul contoh: `CheckRole` menggunakan `$request->user` tanpa pemanggilan `()`, `login()` tidak mengembalikan nilai pada sukses, dan akses `error.response` dapat gagal pada error jaringan. Ini temuan pembacaan kode; tidak ada runtime test modul kursus yang dijalankan.

Perbandingan endpoint, penyimpanan, middleware, dan semantik logout di atas berasal dari pembacaan kode. Proyek ini tidak diklaim telah menjalani uji runtime autentikasi kecuali hasilnya dicatat pada laporan tes terpisah.
