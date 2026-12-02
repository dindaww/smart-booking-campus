# Checklist Keamanan Produksi

- [ ] Atur `APP_DEBUG=false`.
- [ ] Gunakan HTTPS dan aktifkan secure cookie sesi.
- [ ] Gunakan kata sandi database yang kuat dan rahasia.
- [ ] Pastikan tidak ada kata sandi default hasil seeder di produksi.
- [ ] Jalankan worker queue dengan process supervisor dan pantau kegagalannya.
- [ ] Pastikan log tidak memuat kredensial, token, isi dokumen, atau data pribadi.
