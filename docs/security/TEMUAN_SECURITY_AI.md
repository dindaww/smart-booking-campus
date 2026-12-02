# Temuan Security + AI — Smart Campus Room Booking

Dasar: tinjauan kode pada branch `feature/ai-security-part`, hasil tes otomatis yang disebutkan secara eksplisit, dan hasil uji manual Safari yang dilaporkan pemilik proyek pada 2 Desember 2026. Hasil manual pemilik tidak dijalankan ulang oleh penulis laporan ini. Jangan menaruh kredensial atau isi `.env` di file ini.

Keputusan dosen: (1) AI berbasis query, tanpa LLM; (2) auth session cookie boleh berbeda dari modul asalkan bisa dijelaskan.

Level: **High** = memblokir fitur inti atau celah keamanan nyata. **Medium** = perlu diperbaiki sebelum pengumpulan. **Low** = kebersihan.
Pemilik: **AI/Sec** = bagian kita, **BE** = backend, **FE** = frontend.
Status: `Open`, `Patch siap`, `Dilaporkan`, `Selesai`, `Ditutup (false positive)`.

## 1. Temuan

| # | Temuan | File | Level | Pemilik | Saran perbaikan | Status |
|---|---|---|---|---|---|---|
| A-01 | Argumen `generateText($systemInstruction, $userPrompt)` tertukar di `search` dan `assistant`: teks user dikirim sebagai *system instruction*, instruksi asli sebagai *user*. Prompt injection jadi lebih mudah. | `backend/app/Http/Controllers/Api/V1/AiController.php` (sekitar baris 97–99 dan 210–212) | High | AI/Sec | Hapus route `search` dan `assistant` (AI berbasis query). Frontend tidak memakainya. | Selesai |
| A-02 | Key Gemini dikirim lewat query string URL dan pesan exception di-log, sehingga key bisa bocor lewat log. | `backend/app/Services/GeminiService.php` (baris 33 dan blok `catch`) | High | AI/Sec | Hapus `GeminiService`, config Gemini, dan baris `GEMINI_*` di `.env.example` bersama A-01. | Selesai |
| A-03 | Frontend sebelumnya membaca seluruh `response.data` sebagai daftar ruangan, sehingga pemanggilan `.map()` gagal karena backend mengirim objek yang memiliki `recommendations[]`. Kode frontend kini membaca `response.data?.recommendations ?? []`; build berhasil dan pemilik melaporkan crash tidak terjadi lagi di Safari. | `frontend/src/pages/AIRecommendation.jsx`; kontrak `backend/app/Http/Controllers/Api/V1/AiController.php` | High | FE | Selesai; integrasi frontend menggunakan array `recommendations`. | Selesai |
| A-04 | Filter fasilitas tidak bekerja: frontend mengirim `facilities` (nama), backend hanya membaca `facility_ids`. | `AiController.php::recommendations` | High | AI/Sec | Backend menerima `facilities` (nama) dan memetakannya ke ID. | Selesai |
| A-05 | Fallback `assistant` tidak pernah jalan: `generateText` menangkap semua exception dan mengembalikan `null`, jadi balasan `null`. | `AiController.php::assistant` | Medium | AI/Sec | Hilang kalau route dihapus (A-01). | Selesai |
| A-06 | `search` tidak memanggil `validateBookingInterval`, jadi jam di luar operasional atau masa lalu tidak ditolak. | `AiController.php::search` | Medium | AI/Sec | Hilang kalau route dihapus (A-01). | Selesai |
| F-07 | Tidak ada error boundary di aplikasi React. Satu error render membuat seluruh layar kosong. | `frontend/src/` | Medium | FE | Tambahkan `ErrorBoundary` di level route atau `App`. | Open |
| S-08 | Kredensial akun seeder tertulis di repo, padahal repo bisa diklon tanpa login. | `backend/database/seeders/DatabaseSeeder.php` | Medium | BE | Ambil password dari env, atau seed akun uji hanya di `APP_ENV=local`. Catat sebagai risiko di laporan. | Open |
| S-09 | `EnsureUserHasRole` hanya cek role `admin`; permission yang di-seed (`rooms.manage`, `bookings.approve`, ...) tidak ditegakkan. Semua admin punya semua hak. | `backend/app/Http/Middleware/EnsureUserHasRole.php`, `routes/api.php` | Medium | BE + AI/Sec | Putuskan: permission dekoratif (dokumentasikan) atau ditegakkan lewat policy/gate. | Open |
| S-10 | Email dan queue awalnya belum nyata (mail log dan queue sync). Pemilik kemudian memverifikasi Mailtrap Sandbox dan database queue lokal; pengiriman produksi belum diuji. | `backend/.env.example`; `backend/app/Notifications/` | Medium | AI/Sec | SMTP sandbox dan database queue dikonfigurasi lokal; uji retry otomatis dan inbox produksi masih diperlukan. | Selesai |
| S-11 | Konfigurasi bawaan untuk lokal: `APP_DEBUG=true`, `SESSION_SECURE_COOKIE` tidak diset, password DB kosong. Aman untuk lokal, tidak boleh dibawa ke produksi. | `backend/.env.example` | Medium | AI/Sec | Tulis checklist konfigurasi produksi di laporan: `APP_DEBUG=false`, cookie secure, HTTPS, password kuat. | Open |
| S-12 | README frontend berisi catatan internal (model permission, kode error, endpoint yang belum ada). Repo bisa diklon tanpa login. | `frontend/README.md` | Low | FE | Pindahkan ke dokumen privat atau ringkas. | Open |
| S-13 | `demoAuthService.js` tidak diimpor di mana pun. Hanya aktif di mode dev dan hanya menyimpan hash, tapi tetap kode mati. | `frontend/src/services/demoAuthService.js` | Low | FE | Hapus. | Open |
| S-14 | `.env` ikut masuk ke zip yang dibagikan antar anggota tim. Isi saat ini placeholder, tapi ini kebiasaan berisiko. | Proses tim | Low | Semua | Bagikan lewat GitHub dan `.env.example`; jangan zip `.env`. Jika pernah berisi key asli, rotasi. | Open |
| S-17 | Booking tersimpan dan muncul di My Bookings, tetapi Booking Confirmation dan Booking Details gagal dengan `Call to undefined relationship [changedBy] on model [App\Models\BookingStatusHistory]`. Error Booking Details juga menghalangi pembatalan melalui frontend; POST cancel langsung yang terautentikasi dilaporkan berhasil 200. Hasil ini manual oleh pemilik. | Model/resource riwayat status booking di backend (perlu ditinjau BE) | Medium | BE | Periksa relasi `changedBy` dan eager loading/serialisasi riwayat status yang dipakai halaman konfirmasi/detail serta alur cancel di halaman tersebut. | Open |
| S-18 | UI aplikasi pengembangan lokal menampilkan rincian exception internal saat error konfirmasi/detail terjadi. Ini isu hardening; dampak pada produksi belum diketahui dan tidak boleh diasumsikan. | UI/API error handling backend (lokasi perlu ditelusuri BE) | Medium | BE | Pastikan respons produksi tidak mengekspos stack trace atau rincian internal; verifikasi konfigurasi dan respons production-like. | Open |
| S-19 | Frontend rejection mengirim properti `reason`, sedangkan validasi backend mensyaratkan `rejection_reason`; PATCH penolakan melalui frontend mengembalikan 422. Request langsung dengan `rejection_reason` dilaporkan berhasil 200. | `frontend/src/pages/adminpages/AdminPages.jsx`; `backend/app/Http/Requests/Booking/UpdateBookingStatusRequest.php`; `frontend/src/services/adminService.js` | Medium | FE | Kirim properti `rejection_reason` sesuai kontrak API dan verifikasi alur frontend end-to-end. | Open |
| S-16 | Positif palsu dari tes sebelumnya: `UploadedFile::fake()->createWithContent()` menetapkan MIME berdasarkan ekstensi `.pdf`. Berkas nyata yang terdeteksi sebagai `text/x-php` ditolak dengan 422. | `backend/tests/Feature/SecurityAuthorizationTest.php`; Laravel `Illuminate\Http\Testing\File::getMimeType()` | N/A | AI/Sec | Tidak perlu perubahan produksi; gunakan berkas nyata dengan pemeriksaan MIME konten dalam tes. | Ditutup (false positive) |
| S-15 | Audit dependency menemukan advisori: 5 advisory pada `symfony/http-kernel` v8.1.11, `symfony/mailer` v8.1.10, `symfony/routing` v8.1.11; `cross-spawn` 7.0.6 berstatus Critical. | `backend/composer.lock`; `frontend/package-lock.json` | Critical | BE + FE | Perbarui dependency ke versi aman, lalu jalankan ulang audit. | Dilaporkan |

## 2. Kontrol yang sudah baik (dari baca kode, belum diuji runtime)

- Rate limiter: `auth-attempt` (10/menit per email+IP, 30/menit per IP) dan `ai-request` (20/menit).
- Route admin dilindungi `auth:sanctum` + `active` + `role:admin`. Booking memakai policy (`view`, `cancel`, `viewDocuments`).
- Booking memakai transaksi dengan lock room terlebih dahulu (`BookingLockService`) dan retry saat deadlock.
- Dokumen persyaratan: disk privat, nama file UUID, validasi `mimes` + `mimetypes` + maks 5 MB, header `nosniff`, akses lewat policy.
- Administrator aktif terakhir tidak bisa dinonaktifkan atau dicabut rolenya.
- CORS dibatasi ke origin localhost dengan `supports_credentials`.
- Logika rekomendasi AI memakai aturan overlap yang benar: `start_at < end_baru AND end_at > start_baru`, dengan status pending dan approved sebagai pemblokir.

## 3. Tes yang harus dijalankan

Centang dan isi hasil aktual. Pisahkan hasil tes dari hasil baca kode.

| # | Tes | Hasil yang diharapkan | Hasil aktual | ✔ |
|---|---|---|---|---|
| T-01 | Setiap endpoint `/admin/*` tanpa login | 401 | Lulus, `SecurityAuthorizationTest::test_admin_routes_require_authentication_and_admin_role` | ☑ |
| T-02 | Setiap endpoint `/admin/*` dengan akun user biasa | 403 | Lulus, `SecurityAuthorizationTest::test_admin_routes_require_authentication_and_admin_role` | ☑ |
| T-03 | Setiap endpoint `/admin/*` dengan akun admin | 200 / sesuai fungsi | Lulus: tidak mendapat 401/403, `SecurityAuthorizationTest::test_admin_routes_require_authentication_and_admin_role` | ☑ |
| T-04 | IDOR: user A membuka, membatalkan, dan mengunduh dokumen booking user B | 403 atau 404, tanpa perubahan data | Lulus, `SecurityAuthorizationTest::test_user_cannot_view_cancel_or_read_documents_for_another_users_booking` | ☑ |
| T-05 | IDOR: user A membaca notifikasi milik user B | 403 atau 404 | Lulus, `SecurityAuthorizationTest::test_user_cannot_mark_another_users_notification_read` | ☑ |
| T-06 | Login salah berulang (>10x/menit) | 429 | Runtime terisolasi: 10 permintaan invalid berturut-turut 401, permintaan ke-11 429. `Retry-After` tidak ada. Limiter konfigurasi: 10/menit per email+IP serta 30/menit per IP. Tes otomatis `SecurityAuthorizationTest::test_failed_login_attempts_are_rate_limited_by_email_and_ip` juga lulus. | ☑ |
| T-07 | Upload dokumen: file besar (>5 MB), file palsu (ekstensi `.pdf` tapi isi lain), nama file berisi path (`../`) | Oversize, berkas PHP dengan nama `.pdf`, dan ekstensi salah ditolak; nama path dibersihkan menjadi `unsafe.pdf`. `SecurityAuthorizationTest::test_booking_uploads_reject_large_spoofed_and_wrong_extension_files`; `...::test_accepted_uploads_use_uuid_names_and_strip_path_from_original_name` | ☑ |
| T-08 | Dua request booking overlap bersamaan | Satu berhasil, satu 409 | | ☐ |
| T-09 | Rekomendasi: booking 10–12, cari 11–12 | Ruangan tidak muncul | Lulus, `RoomRecommendationTest::test_room_booked_10_to_12_is_excluded_for_11_to_12_but_not_for_12_to_13` | ☑ |
| T-10 | Rekomendasi: booking 10–12, cari 12–13 | Ruangan muncul | Lulus, `RoomRecommendationTest::test_room_booked_10_to_12_is_excluded_for_11_to_12_but_not_for_12_to_13` | ☑ |
| T-11 | Rekomendasi: ruangan status maintenance | Tidak muncul | Lulus, `RoomRecommendationTest::test_room_too_small_or_in_maintenance_is_excluded` | ☑ |
| T-12 | Rekomendasi tanpa token (belum login) | 401 | Lulus otomatis, `RoomRecommendationTest::test_requires_login`; uji runtime POST tanpa sesi juga mengembalikan 401 setelah same-origin CSRF middleware dilewati | ☑ |
| T-13 | Setelah logout, cookie lama dipakai lagi | 401 | Uji HTTP runtime: GET `/api/v1/auth/me` sebelum logout 200, logout 200, GET sesudah logout 401, replay cookie sesi persis dari sebelum logout 401. Driver sesi aktual `database`; sesi uji sementara dibersihkan. | ☑ |
| T-14 | CSRF untuk POST AI: origin sama, metadata hilang, metadata cross-site, kontrol token valid | Origin sama dengan `Sec-Fetch-Site: same-origin` dapat lolos tanpa token pada Laravel 13; selain itu token valid diperlukan. | Uji sebelumnya memakai sesi cookie sementara/cache array: same-origin tanpa token 200; stateful tanpa `Sec-Fetch-Site` 419; stateful `cross-site` tanpa token 419; token valid 200. | ☑ |
| T-15 | `npm audit` (frontend) dan `composer audit` (backend) | Catat temuan | Audit berjalan: Composer menemukan 5 advisory di 3 paket; npm menemukan 1 advisory Critical pada cross-spawn 7.0.6. | ☐ |
| T-16 | Email: booking dibuat, disetujui, ditolak, dibatalkan | Email diterima di Mailtrap; kegagalan email tidak membatalkan booking | Pemilik melaporkan manual 6 email diterima (SMTP test + lima jenis notifikasi); satu job admin gagal terkait teks rate limit lalu berhasil setelah retry manual pada UUID spesifik; booking tetap tersimpan; pending/failed jobs akhir 0. Retry otomatis dan inbox produksi belum diuji. Tidak dijalankan ulang oleh penulis. | ☑ |
| T-17 | Uji manual AI di Safari oleh pemilik (2 Desember 2026) | Rekomendasi, kapasitas, fasilitas, overlap tepat/parsial, batas bersebelahan, booking, hasil kosong, dan tidak crash | Pemilik melaporkan semua delapan skenario di `docs/ai-architecture.md` berhasil pada aplikasi pengembangan lokal. Termasuk GN3-LAB-302 dikecualikan pada overlap dan kedua lab kembali pada 12:00. Tidak dijalankan ulang secara independen. | ☑ |
| T-18 | Rate limit rekomendasi AI terautentikasi | Maksimum 20 permintaan/menit per pengguna; selanjutnya 429 | Runtime terisolasi: 20 POST ber-CSRF valid dengan `attendees: 20` menghasilkan 200; permintaan ke-21 menghasilkan 429. `Retry-After` tidak ada. | ☑ |

## 4. Hasil manual pemilik proyek

Pemilik melaporkan pada 2 Desember 2026 bahwa delapan pemeriksaan Safari fitur AI berhasil pada aplikasi lokal; rincian tanggal, peserta, skor, fasilitas, overlap, booking pending, dan hasil kosong tercatat di `docs/ai-architecture.md`. Pada alur yang sama, Booking Confirmation dan Booking Details menampilkan error relasi `changedBy` (S-17), serta UI pengembangan menampilkan rincian exception (S-18). Laporan manual ini belum diverifikasi ulang oleh tes otomatis dan tidak membuktikan perilaku produksi.

A-03 telah diperbaiki dan frontend build telah berhasil dijalankan. T-13 dan T-14 diverifikasi melalui HTTP runtime terkontrol. T-16 diverifikasi manual oleh pemilik melalui Mailtrap Sandbox; ini bukan pengujian penulis dan bukan bukti pengiriman ke inbox produksi. T-08, retry otomatis, dan konkurensi booking masih belum diverifikasi. Temuan S-08/S-09/S-17/S-19 dan temuan lain yang belum ditutup tetap memerlukan tindak lanjut pemiliknya.

Pemilik melaporkan alasan penolakan tidak muncul pada isi email, meskipun email penolakan terkirim. Ini dicatat sebagai kemungkinan peningkatan/template-data, bukan kegagalan delivery; kelas notifikasi meneruskan `booking.rejection_reason` bila tersedia.

## Catatan verifikasi

- `php artisan test --filter=RoomRecommendationTest`: lulus, 13 tes / 62 assertion.
- `php artisan test --filter=test_booking_uploads_reject_large_spoofed_and_wrong_extension_files`: lulus, 1 tes / 10 assertion; berkas nyata terdeteksi `text/x-php` dan ditolak HTTP 422.
- `php artisan test --filter=SecurityAuthorizationTest`: lulus, 9 tes / 104 assertion.
- `php artisan test`: lulus, 31 tes / 218 assertion.
- `composer audit`: 5 advisory pada 3 paket; `npm audit`: 1 advisory Critical pada cross-spawn 7.0.6. Rincian dicatat pada S-15.
- S-16 ditutup sebagai positif palsu setelah tes dengan MIME konten nyata (`text/x-php`) ditolak HTTP 422. Sebelum menjalankan tes upload, database PHPUnit diverifikasi sebagai `smart_campus_booking_test`.
- Pemeriksaan CSRF sebelumnya memakai server/session cookie sementara dan cache array: POST AI same-origin tanpa token dengan `Sec-Fetch-Site: same-origin` 200; stateful tanpa `Sec-Fetch-Site` 419; stateful `cross-site` tanpa token 419; token valid 200.
- Uji logout terbaru memakai driver sesi aktual `database`, satu sesi mahasiswa terpisah, dan tidak mengubah driver aplikasi. Hasil: login 200; GET `/auth/me` sebelum logout 200; logout 200; GET sesudah logout 401; replay cookie persis pre-logout 401; POST AI tanpa sesi 401. Tujuh baris sesi sementara yang dibuat selama uji dibersihkan menggunakan hanya cookie sesi yang dihasilkan oleh uji. Cache driver aktual adalah database; rate-limit hit login bersifat sementara dan telah kedaluwarsa sebelum pembersihan (tidak ada counter login uji yang tersisa).
- Hasil queue dan Mailtrap rinci (termasuk konektivitas Wi-Fi/hotspot, dua job submission, retry manual job admin, approval, rejection, cancellation, jumlah job, keterbatasan auto-retry dan inbox produksi) didokumentasikan pada `docs/email-queue-verification.md`; hasil tersebut seluruhnya dilaporkan manual oleh pemilik proyek.
- Rate limiter dari tinjauan kode: `/api/v1/auth/login` memakai `auth-attempt` dengan batas 10/menit untuk kunci email lowercase + IP dan batas tambahan 30/menit untuk IP. Route lain yang memakai `throttle:auth-attempt` berbagi definisi itu. `/api/v1/ai/room-recommendations` memakai `ai-request`, 20/menit per ID pengguna terautentikasi (fallback IP jika tanpa pengguna); middleware auth berada sebelum limiter AI, sehingga request anonim ditolak 401 sebelum mengonsumsi kuota AI. Middleware Laravel meng-hash kunci sebagai `md5(nama_limiter . kunci)` secara default.
- Hasil runtime rate limit: pada `/api/v1/auth/login`, 10 invalid login untuk email dummy yang unik menghasilkan 401 dan percobaan ke-11 menghasilkan 429. Pada sesi siswa seed terpisah, 20 POST AI dengan CSRF valid dan `attendees: 20` menghasilkan 200, lalu percobaan ke-21 429. Tidak ada request tambahan ke endpoint tersebut setelah 429 pertama. Header `Retry-After` tidak dikirim pada kedua respons 429; renderer exception aplikasi membentuk ulang respons JSON tanpa meneruskan header throttle.
- Runtime dijalankan pada server lokal sementara. Override hanya `CACHE_STORE=file` dan `LARAVEL_STORAGE_PATH` ke direktori sementara; cache limiter sepenuhnya terisolasi dan definisi limiter tidak diubah. Driver sesi tetap `database`; empat baris sesi sementara dari run ini dibersihkan berdasarkan cookie sesi uji. Direktori cache sementara dihapus. Batas global 30/menit per IP pada auth limiter tidak diuji secara terpisah karena limit email+IP tercapai lebih dahulu. Nilai cache produksi/shared dan masa tunggu setelah 429 tidak diuji.
- Temuan lintas pemilik yang masih terbuka: S-08/S-09/S-17/S-18 (BE), S-19/F-07/S-12/S-13 (FE), dan S-14 (proses tim). A-03 sudah selesai.
