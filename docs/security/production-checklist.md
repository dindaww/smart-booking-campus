# Checklist Keamanan Produksi

- [ ] Atur `APP_DEBUG=false`.
- [ ] Gunakan HTTPS dan aktifkan secure cookie sesi.
- [ ] Gunakan kata sandi database yang kuat dan rahasia.
- [ ] Pastikan tidak ada kata sandi default hasil seeder di produksi.
- [ ] Jalankan worker queue dengan process supervisor dan pantau kegagalannya.
- [ ] Pastikan log tidak memuat kredensial, token, isi dokumen, atau data pribadi.
- [ ] Verifikasi konfigurasi Sanctum stateful domains, CORS credentials, session domain, dan HTTPS/cookie secure pada environment deployment.
- [ ] Verifikasi authenticated CSRF positif/negatif dan logout-session replay pada environment aman yang menyerupai deployment.
- [ ] Verifikasi SMTP produksi terpisah dari sandbox, tanpa mencatat kredensial atau mengirim ke penerima yang tidak disetujui.
- [ ] Pastikan queue worker berjalan di bawah supervisor; verifikasi attempts, backoff, timeout di bawah `retry_after`, monitoring `failed_jobs`, dan prosedur retry.
- [ ] Uji pemulihan enqueue failure dan potensi duplicate delivery; jangan mengandalkan pengiriman Mailtrap sandbox sebagai bukti produksi.
- [ ] Verifikasi database engine dan topologi deployment mendukung row-level locking transaksional; semua instance booking harus memakai sumber database yang konsisten.
- [ ] Jalankan audit dependency terkini dan regression test final sebelum release; konfirmasi test menggunakan database terisolasi.
- [ ] Selesaikan dan retest temuan integrasi terbuka S-17, S-19, S-20, serta mismatch riwayat status. Lihat [laporan integrasi](../integration-testing-verification.md).
- [ ] Pastikan tidak ada temuan lokal yang dianggap selesai hanya berdasarkan review statis atau laporan owner; production runtime belum diverifikasi.
