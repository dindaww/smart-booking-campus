# Changelog Laporan

Catatan perubahan backend dan kontrak API. Tambahkan entri baru pada bagian teratas setiap kali ada perubahan berikutnya.

## 2026-12-07 — Cloudflare Turnstile

- Menambahkan verifikasi server-side Cloudflare Siteverify wajib pada login, registrasi, dan forgot password; validasi memeriksa token, action yang diharapkan, dan hostname jika allowlist dikonfigurasi.
- Backend fail-closed saat secret tidak tersedia atau Siteverify gagal dihubungi. Error API: `CAPTCHA_FAILED` (HTTP 422) dan `CAPTCHA_UNAVAILABLE` (HTTP 503).
- Menambahkan konfigurasi `TURNSTILE_SECRET_KEY` dan opsional `TURNSTILE_EXPECTED_HOSTNAMES`; secret hanya dipasang pada `.env` lokal dan tidak masuk commit.
- Menambahkan test untuk token kosong/gagal, action, request Siteverify, secret yang hilang, dan gangguan koneksi; mendokumentasikan setup backend.

## 2026-12-07

- Cleanup: samakan kolom aktor pada log pembuatan booking dan gunakan tanda hubung biasa pada rentang waktu email.
- **S-17 — Relasi detail dan konfirmasi booking:** eager load riwayat booking menggunakan relasi `actor`; penulisan riwayat booking, pembatalan, dan keputusan admin kini memakai kolom `actor_id`. Bentuk JSON `status_histories` tetap sama agar tetap cocok dengan frontend.
- **S-20 — Alasan penolakan dan email:** kolom `bookings.rejection_reason` sudah tersedia di migration awal, sehingga tidak ditambahkan migration duplikat. Alasan yang divalidasi kini disimpan langsung, disertakan pada data notifikasi, response admin, dan email `BookingRejected`.
- **Hapus foto profil:** daftarkan `DELETE /api/v1/profile/photo` di grup autentikasi aktif.
- **Kontrak fasilitas ruang:** create/update menerima `facilities`; `facility_ids` tetap diterima sebagai alias lama. Jika keduanya dikirim, `facilities` menjadi pilihan utama.
- **Soft delete ruang:** tambah migration kondisional untuk `rooms.deleted_at`, aktifkan `SoftDeletes`, dan pertahankan relasi ruang pada booking lama. Penghapusan ditolak selama ada booking pending atau booking approved yang belum berakhir; data booking historis dan foto ruang tetap dipertahankan.
- **Foto profil dan storage:** URL `avatar_url` dan `photo_url` dibuat dari URL disk `public`. Link `backend/public/storage` dibuat dengan `php artisan storage:link`.
- **Seeder production:** `DatabaseSeeder` menolak berjalan di `APP_ENV=production` karena berisi akun demo dengan kredensial default.
- **Foto ruang admin:** validasi mensyaratkan gambar JPEG/PNG/WEBP, MIME file aktual yang diizinkan, ukuran maksimum 5 MB, dan dimensi 100–4000 px. Nama file dihasilkan Laravel melalui `hashName()`; route tetap berada dalam middleware admin.
- **Regresi:** tambah `BackendFollowupFixesTest` untuk relasi/status, alasan penolakan, penghapusan foto profil, alias fasilitas, soft delete, guard production, serta keamanan upload.
- **Dokumentasi snapshot:** perbarui `BACKEND_CODEBASE.txt` agar memuat kode backend dan changelog terbaru, tanpa file vendor, konfigurasi rahasia, cache, atau media.
- **Tooling pengembangan:** Laravel Boost ditambahkan sebagai dependensi dev dan konfigurasi agent lokal dibuat sesuai kewajiban `backend/AGENTS.md`.
- **Verifikasi:** `vendor/bin/pint` lulus; `php artisan test` lulus — 39 test, 278 assertions.
