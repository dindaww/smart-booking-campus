# Verifikasi Email dan Queue Booking

## Status dan sumber hasil

Bagian hasil di dokumen ini berasal dari pengujian manual yang dilakukan pemilik proyek pada 2 Desember 2026 dengan Safari, Laravel CLI, database pengembangan lokal, dan Mailtrap Email Sandbox. Hasil tersebut tidak dijalankan ulang atau diverifikasi independen oleh penulis dokumen ini. Tidak ada hasil pengiriman ke kotak masuk email produksi.

## Arsitektur

Controller booking menyelesaikan transaksi database terlebih dahulu, lalu menjadwalkan notifikasi email. Kegagalan dispatch ditangkap dan tidak membatalkan booking. Kelas notifikasi mewarisi `BookingEmailNotification`, yang mengimplementasikan `ShouldQueue` dan menggunakan channel `mail`.

Kelas notifikasi yang diperiksa:

- `backend/app/Notifications/BookingSubmitted.php`: pengajuan diterima; dikirim ke mahasiswa pemilik booking.
- `backend/app/Notifications/NewBookingForAdmin.php`: pengajuan baru; dikirim ke administrator aktif.
- `backend/app/Notifications/BookingApproved.php`: booking disetujui; dikirim ke pemilik booking.
- `backend/app/Notifications/BookingRejected.php`: booking ditolak; dikirim ke pemilik booking.
- `backend/app/Notifications/BookingCancelled.php`: booking dibatalkan; dikirim ke pemilik booking.
- `backend/app/Notifications/BookingEmailNotification.php`: kelas dasar berisi nama pengguna, nama ruang, tanggal/waktu dengan zona waktu kampus, status, dan alasan penolakan bila tersedia pada `booking.rejection_reason`.

Dengan queue driver `database`, notifikasi tertunda disimpan pada tabel `jobs`. Kegagalan worker disimpan pada `failed_jobs`. Worker memproses job dan mengirim email melalui SMTP. Lima jenis email booking di atas diterima di sandbox menurut laporan pemilik.

## Setup lokal untuk pengulangan

Gunakan akun Mailtrap Email Sandbox milik tim. Simpan kredensial hanya pada konfigurasi lokal yang diabaikan Git; gunakan placeholder berikut sebagai panduan dan jangan commit nilai sebenarnya:

```dotenv
MAIL_MAILER=smtp
MAIL_SCHEME=smtp
MAIL_HOST=sandbox.smtp.mailtrap.io
MAIL_PORT=2525
MAIL_USERNAME=<MAILTRAP_SANDBOX_USERNAME>
MAIL_PASSWORD=<MAILTRAP_SANDBOX_PASSWORD>
MAIL_FROM_ADDRESS="noreply@smartcampus.test"
MAIL_FROM_NAME="Smart Campus Room Booking"
QUEUE_CONNECTION=database
```

Sebelum menjalankan alur, pastikan konfigurasi efektif memilih queue `database` dan tabel `jobs` serta `failed_jobs` telah tersedia. Pada pengujian manual pemilik, kedua tabel sudah ada; tidak ada migrasi atau reset yang dilakukan. Catat jumlah job tertunda dan gagal sebelum memulai. Untuk memproses job yang sudah dibuat, jalankan worker lokal, misalnya `php artisan queue:work --stop-when-empty`. Operasi worker terus-menerus belum diverifikasi.

Untuk uji SMTP mandiri, kirim satu pesan teks uji melalui mailer aplikasi dan pastikan pesan masuk ke sandbox. Pengujian manual berhasil dengan Mailtrap Email Sandbox pada `sandbox.smtp.mailtrap.io:2525`. Kredensial sandbox tidak dicatat dalam dokumen ini.

Urutan alur booking untuk pengulangan end-to-end:

1. Gunakan akun mahasiswa dan administrator lokal yang sudah tersedia, serta waktu booking mendatang yang mematuhi kebijakan kampus.
2. Catat jumlah `jobs` dan `failed_jobs`.
3. Buat booking mahasiswa, lalu periksa bahwa booking tersimpan berstatus `pending`. Pada setup akun uji saat verifikasi pemilik, dua job notifikasi submission teramati. Jumlah job administrator dapat bergantung pada jumlah administrator yang memenuhi syarat penerima.
4. Jalankan worker. Periksa subjek email di Mailtrap dan status job.
5. Uji approval, rejection, dan cancellation secara terpisah dengan booking yang sesuai statusnya. Untuk penolakan, API memerlukan properti `rejection_reason`; payload frontend saat ini mengirim `reason` dan menghasilkan 422 (temuan S-19).
6. Setelah setiap alur, periksa jumlah job tertunda dan gagal. Jika satu job gagal, catat UUID spesifik dari daftar job gagal, lakukan `php artisan queue:retry <UUID_JOB_GAGAL>`, lalu jalankan worker kembali. Jangan menjalankan retry massal untuk mereproduksi satu kegagalan.

Instruksi ini menjelaskan cara mengulang pengujian; tidak ada perintah di atas yang dijalankan sebagai bagian dokumentasi ini.

## Hasil manual pemilik proyek

### SMTP dan konektivitas

- Uji SMTP awal di Wi-Fi gagal tersambung pada port 2525, 587, dan 465.
- Berpindah ke hotspot seluler memungkinkan koneksi pada port 2525.
- `Mail::raw` berhasil; email **“Smart Campus - SMTP Test”** diterima di Mailtrap.
- Penyebab pasti kegagalan Wi-Fi tidak diketahui.

### Queue dan booking

Tabel `jobs` dan `failed_jobs` sudah tersedia. Pemilik mengubah konfigurasi queue lokal dari `sync` menjadi `database`, memeriksa `queue.default=database`, dan mencatat kondisi awal `pending_jobs=0`, `failed_jobs=0`.

| Alur | Hasil manual yang dilaporkan |
|---|---|
| Pengajuan booking #2 | Booking untuk Ruang Transit & Rapat VIP Auditorium, 3 Desember 2026 pukul 14:00–15:00 Asia/Makassar, tujuan “UAS Email Queue Testing”, berhasil dibuat dengan status `pending`. Dua job masuk queue. `BookingSubmitted` berhasil dan email “Pengajuan pemesanan diterima” masuk ke Mailtrap. |
| Pemberitahuan administrator | Job `NewBookingForAdmin` pertama gagal dengan `UnexpectedResponseException` dan teks terkait rate limit. Booking tetap tersimpan. Pemilik menjalankan retry manual untuk UUID job gagal tersebut; percobaan ulang berhasil dan email “Pengajuan pemesanan baru” diterima. Setelahnya job pending dan failed kembali nol. Penyebab eksternal persis dan retry/backoff otomatis belum diverifikasi. |
| Approval booking #2 | Admin menyetujui booking melalui frontend. Satu job diproses; `BookingApproved` berhasil dan email “Pemesanan disetujui” diterima. Jumlah pending dan failed kembali nol. |
| Rejection booking #1 | Frontend PATCH mengembalikan 422 karena payload memakai `reason`, sedangkan backend meminta `rejection_reason`. Request admin langsung dengan nama field yang diwajibkan mengembalikan 200; booking #1 (UAS AI) menjadi `rejected`. Satu job `BookingRejected` berhasil; email “Pemesanan ditolak” diterima. Email tidak menampilkan alasan penolakan. Pada saat itu penyebabnya belum diketahui; investigasi terkontrol setelah merge menemukan bahwa alasan memang tidak tersimpan sebelum notifikasi dibangun (S-20), terpisah dari mismatch frontend S-19. Jumlah pending dan failed kembali nol. |
| Cancellation booking #2 | Halaman Booking Details terhambat error relasi `changedBy` (S-17). Pemilik tetap memverifikasi endpoint langsung: POST mahasiswa terautentikasi ke `/api/v1/bookings/2/cancel` mengembalikan 200. Satu job `BookingCancelled` berhasil; email “Pemesanan dibatalkan” diterima dengan rincian booking yang benar. Jumlah pending dan failed kembali nol. |

Secara keseluruhan, pemilik melaporkan **enam email** diterima: satu uji SMTP dan lima jenis notifikasi booking. Booking #1 kini `rejected`, sedangkan booking #2 kini `cancelled`. Karena status tersebut tidak memegang slot menurut kebijakan rekomendasi saat ini, pertimbangkan kondisi data lokal itu saat merencanakan uji ketersediaan berikutnya; status database ini belum diperiksa ulang oleh penulis dokumen.

## Kegagalan, batasan, dan tindak lanjut

- Kegagalan pengiriman `NewBookingForAdmin` terkait teks rate limit dipulihkan dengan retry manual pada UUID job tertentu. Ketahanan retry/backoff otomatis dan operasi worker terus-menerus belum dibuktikan.
- Booking tetap berhasil tersimpan walau job email administrator gagal.
- Email penolakan historis diterima di Mailtrap tanpa alasan. Verifikasi runtime terarah setelah merge mereproduksi kondisi ini dan memastikan `booking.rejection_reason` sudah `NULL` sebelum queue/email; jadi ini bukan sekadar enhancement template atau bukti kegagalan delivery. Rincian dan atribusi ada di bawah serta pada S-20 di [`docs/security/TEMUAN_SECURITY_AI.md`](security/TEMUAN_SECURITY_AI.md).
- Rejection frontend masih menghasilkan 422 karena mismatch `reason`/`rejection_reason` (S-19). Cancellation frontend masih terhambat S-17; direct API cancellation berhasil menurut pengujian pemilik.
- Email ke alamat produksi tidak diuji. Hasil Mailtrap membuktikan pengiriman ke sandbox pada konfigurasi lokal saja.
- Kegagalan koneksi Wi-Fi ke SMTP tidak memiliki penyebab yang terkonfirmasi.

## Review integrasi pasca-merge dan uji rejection reason terarah

Review statis STEP 07 menemukan kelas notifikasi dan titik dispatch tidak berubah akibat merge. Kelima notifikasi booking menggunakan queued mail; dispatch dilakukan setelah transaksi booking kembali, dan exception enqueue ditangkap serta dicatat. Tidak ditemukan outbox khusus yang menjamin pemulihan jika enqueue gagal. Operasi worker terus-menerus, konfigurasi `attempts`/timeout/backoff/`retry_after`, supervisor, dan topologi produksi masih perlu diverifikasi.

Pada uji runtime terkontrol Codex, database efektif diverifikasi dengan `SELECT DATABASE()` sebagai `smart_campus_booking_test` sebelum operasi tulis. Uji menggunakan identitas dan booking sintetik, mailer `array`, storage session/cache terisolasi, serta queue unik; tidak ada SMTP atau Mailtrap email yang dikirim. Metadata skema development dan test menunjukkan `bookings.rejection_reason` tersedia. Tidak ada booking nyata yang dibaca.

- PATCH rejection langsung dengan `rejection_reason="TEST ONLY - Room maintenance verification"` berhasil HTTP 200 dan status booking berubah menjadi `rejected`.
- Kolom database dan fresh `Booking` model sama-sama memiliki alasan `NULL`.
- `BookingRejected` menerima model tanpa alasan. Job pada queue unik benar-benar diserialisasi dan diproses; alasan sudah hilang sebelum serialisasi, sehingga bukti ini tidak menunjukkan defect queue serialization.
- Email yang dirender oleh array mailer menyertakan status ditolak, tetapi tidak memuat alasan sintetik tersebut.

Root cause terkonfirmasi berada pada persistensi sebelum queue: closure transaksi `AdminBookingController::updateStatus` membaca `$validated['rejection_reason']` tanpa menangkap `$validated`. Nilai `$rejectionReason` yang sudah dihitung tersedia dalam closure dan merupakan perbaikan yang direkomendasikan untuk BE. Fix belum diterapkan; verification pasca-fix belum dilakukan. S-19 tetap isu FE terpisah: request frontend memakai `reason`. Karena request langsung dengan field backend yang benar juga gagal menyimpan nilainya, S-19 tidak menjelaskan hasil uji terarah ini.

Hasil STEP 07 lainnya—termasuk runtime detail, status temuan, dan verifikasi yang ditunda—ada di [`docs/integration-testing-verification.md`](integration-testing-verification.md). Tidak ada SMTP/Mailtrap delivery baru pada STEP 07.

## Smoke test email setelah pembaruan dependency

Pemilik melaporkan smoke test lokal tambahan pada 2 Desember 2026 setelah dependency security update. Backend dan frontend berhasil direstart. Konfigurasi efektif tetap Mailtrap Email Sandbox pada port 2525 dan queue `database`.

- Email SMTP langsung **“Smart Campus - Post Update SMTP Test”** diterima di Mailtrap.
- Satu Mailable terisolasi dikirim ke queue bernama `smoke-post-update`; tidak ada booking baru yang dibuat.
- ID job: `7`. Kondisi awal: pending/failed `0/0`. Sesudah dispatch: jumlah job smoke `1`, pending `1`, failed `0`. Sesudah pemrosesan: jumlah job smoke, pending, dan failed semuanya `0`.
- Screenshot Mailtrap dilaporkan mengonfirmasi email **“Smart Campus - Post Update Queue Test”** diterima. Output worker `DONE` tidak diberikan, sehingga tidak dicatat sebagai observasi.
- Smoke Mailable tunggal ini memeriksa alur SMTP/queue dasar, tetapi bukan pengganti uji integrasi lengkap semua notifikasi booking. Pengiriman ke SMTP produksi, operasi worker terus-menerus, dan retry/backoff otomatis tetap belum diverifikasi.

Rincian dependency remediation, automated regression results, dan keterbatasan PHP platform tercatat di `docs/dependency-audit-verification.md`.

Konsolidasi kesiapan email/queue, status S-20 yang tetap terbuka, audit dependency owner-reported, dan gerbang produksi ada di [laporan verifikasi final](final-testing-verification.md). Retest authenticated CSRF/logout lokal pada STEP 08.5 tidak mengubah hasil S-20 dan tidak menguji ulang delivery email.
