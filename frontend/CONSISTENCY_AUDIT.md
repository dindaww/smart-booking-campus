# Frontend–Backend Consistency Audit

Audit source dilakukan pada seluruh service, route, halaman, dan komponen dalam `frontend/src`, dengan `backend/routes/api.php`, controller, request validation, model, dan migration sebagai kontrak. Backend tidak diubah.

## Temuan berdasarkan prioritas

### HIGH — Detail booking gagal pada relasi riwayat status (backend)

- **Frontend:** `src/pages/BookingDetail.jsx`, `src/services/bookingService.js` memanggil `GET /api/v1/bookings/{booking}`.
- **Referensi backend:** `BookingController::show`, `BookingStatusHistory`, migration `create_booking_status_history_table`.
- **Ketidaksesuaian:** Controller eager-load `statusHistories.changedBy`, tetapi model hanya punya relasi `actor()`; migration/model menggunakan `actor_id`, sedangkan controller create/update riwayat mengisi `changed_by`. Bentuk respons formatter adalah `status_histories`, bukan `status_history`.
- **Dampak:** Backend dapat melempar exception saat membuka detail booking (sesuai error pengguna). Riwayat juga berisiko tidak menyimpan aktor. Perubahan frontend ke `status_histories` sudah dilakukan, tetapi endpoint detail tetap membutuhkan perbaikan backend.
- **Penanggung jawab:** Backend: tambahkan relasi `changedBy` yang konsisten atau ubah eager-load menjadi `actor`; gunakan satu nama kolom yang konsisten (`actor_id` atau `changed_by`) pada migration, model, dan seluruh controller. Frontend: selesai.

### HIGH — Hapus foto profil mengarah ke endpoint yang tidak ada (integrasi)

- **Frontend:** `src/services/profileService.js`, `src/components/ProfilePhotoPicker.jsx` mengirim `DELETE /api/v1/profile/photo`.
- **Referensi backend:** `routes/api.php`, `ProfileController`.
- **Ketidaksesuaian:** Route backend hanya mendefinisikan `POST /api/v1/profile/photo`; tidak ada route DELETE. Method controller `deletePhoto` tersedia tetapi tidak dipetakan ke route.
- **Dampak:** Aksi Remove Profile Photo akan mendapat 404/405.
- **Penanggung jawab:** Backend: daftarkan `DELETE /profile/photo` (authenticated) ke `deletePhoto`. Jangan menghapus tombol/fitur frontend.

### MEDIUM — Nilai status pengguna yang ditawarkan UI tidak sesuai validasi (frontend, diperbaiki)

- **Frontend:** `src/pages/adminpages/AdminUsers.jsx`.
- **Referensi backend:** `AdminUserController::updateStatus` menerima `active`, `inactive`, atau `suspended`.
- **Ketidaksesuaian:** UI menawarkan `pending`, yang ditolak backend, dan sebelumnya tidak menawarkan `inactive`.
- **Dampak:** Admin dapat mengirim pilihan yang selalu gagal validasi.
- **Penanggung jawab:** Frontend: selesai; opsi sekarang mengikuti nilai yang diterima backend.

### MEDIUM — Fallback kebijakan booking menyembunyikan kegagalan endpoint (frontend)

- **Frontend:** `src/hooks/useBookingPolicy.js`, `src/utils/bookingPolicy.js`.
- **Referensi backend:** `GET /api/v1/booking-policy` menyediakan timezone, jam operasional, durasi minimum/maksimum, dan aturan overnight.
- **Ketidaksesuaian:** Jika request gagal, hook menggunakan kebijakan statis default. Submit tetap divalidasi server, tetapi tampilan/filter dan batas yang dilihat pengguna bisa berbeda dari konfigurasi kampus.
- **Dampak:** Error API semula tidak terlihat. Sekarang peringatan ditampilkan pada halaman yang memakai policy; nilai default masih membantu render form/filter dan bisa berbeda dari konfigurasi server.
- **Penanggung jawab:** Frontend: peringatan kegagalan sudah ditampilkan; mengganti default memerlukan penanganan loading/error di tiap flow agar nilai kosong tidak dipakai untuk render/konversi waktu.

### MEDIUM — Error inisialisasi sesi selain 401 disamakan dengan pengguna anonim (frontend)

- **Frontend:** `src/services/authService.js`, `src/contexts/AuthProvider.jsx`, protected routes di `src/App.jsx`.
- **Referensi backend:** `GET /api/v1/auth/me` dilindungi `auth:sanctum`.
- **Ketidaksesuaian:** `getCurrentUser()` sebelumnya menelan semua error dan mengembalikan `{user: null}`. 401 tanpa sesi memang normal, tetapi 500/network error membuat UI terlihat seperti sesi anonim tanpa pesan.
- **Dampak:** Gangguan backend atau cookie Sanctum dapat membingungkan pengguna sebagai logout biasa. Sekarang 401 tetap diperlakukan normal, sedangkan status lain/network error ditampilkan sebagai pesan sesi.
- **Penanggung jawab:** Frontend: selesai.

### MEDIUM — `activity_type` diterima tetapi tidak memengaruhi rekomendasi (backend)

- **Frontend:** `src/pages/AIRecommendation.jsx`, `src/services/aiService.js` mengirim `activity_type` bersama `attendees`, `facility_ids`, dan rentang waktu.
- **Referensi backend:** `AiController::recommendations` memvalidasi `activity_type`, tetapi query rekomendasi hanya menggunakan kapasitas, gedung, fasilitas, dan ketersediaan.
- **Dampak:** Pilihan Activity type tampak menjadi kriteria rekomendasi padahal tidak mengubah hasil.
- **Penanggung jawab:** Backend: implementasikan pengaruh field tersebut atau sepakati untuk tidak mengklaimnya sebagai kriteria. Payload lain dan mapping `data.recommendations` sesuai.

### LOW — Pengelolaan role admin tidak tersedia di UI (cakupan frontend)

- **Frontend:** `src/pages/adminpages/AdminUsers.jsx`, `src/services/adminService.js`.
- **Referensi backend:** `PATCH /api/v1/admin/users/{user}/roles` pada `AdminUserController::updateRoles`.
- **Ketidaksesuaian:** Backend menyediakan pengubahan roles, tetapi frontend hanya menampilkan roles dan mengubah status akun; tidak ada pemanggilan service untuk route roles.
- **Dampak:** Role user/admin tidak dapat dikelola dari aplikasi meskipun endpoint backend tersedia.
- **Penanggung jawab:** Frontend jika fitur role editor memang diminta untuk panel saat ini; tidak ditambahkan dalam audit ini karena UI/flow perubahan role tidak ada saat ini dan backend melindungi admin terakhir/self demotion.

### LOW — Label riwayat status mengasumsikan nama field respons lama (frontend, diperbaiki)

- **Frontend:** `src/pages/BookingDetail.jsx`.
- **Referensi backend:** `BookingController::formatBooking` menghasilkan `status_histories` dengan `id`, `from_status`, `to_status`, `note`, `created_at`; tidak mengirim `actor`.
- **Ketidaksesuaian:** Komponen sebelumnya membaca `status_history` dan menampilkan `actor`.
- **Dampak:** Riwayat tidak tampil meskipun endpoint berhasil. Komponen sekarang membaca `status_histories` dan tidak mengasumsikan field `actor` tersedia.
- **Penanggung jawab:** Frontend: selesai.

## Pemeriksaan masalah yang pernah dilaporkan

- **`/api/v1/auth/me` 401:** Sesuai middleware jika belum ada sesi Sanctum yang valid. Source frontend memakai endpoint dan response `data.user` dengan benar. Belum bisa menguji sesi live.
- **`/sanctum/csrf-cookie` dan kategori 500 / `MissingAppKeyException`:** Source Laravel sebelumnya mencatat `APP_KEY` belum disetel. Pengguna menyatakan `APP_KEY` sudah diperbaiki; status live setelah perubahan itu belum dapat diverifikasi dari lingkungan audit.
- **Konfirmasi/detail booking:** Source masih memiliki ketidaksesuaian relasi backend yang disebut di temuan HIGH. Route detail yang gagal akan membuat refresh halaman konfirmasi gagal mengambil booking; navigasi pertama dapat tetap memakai booking dari `location.state`.
- **Show Password ganda:** Hanya satu toggle custom per field di `AuthModal`. CSS frontend menyembunyikan reveal control bawaan Edge. Tidak ada dua komponen custom yang dirender.

## Endpoint dan kontrak yang cocok menurut source

| Area | Endpoint | Hasil pemeriksaan source |
|---|---|---|
| Auth | `POST /api/v1/auth/login`, `register`, `logout`; `GET /api/v1/auth/me`; CSRF `/sanctum/csrf-cookie` | Payload `email/password`, `password_confirmation`; response pengguna `data.user`; credentials/XSRF aktif; route dan prefix cocok. Status live belum diuji. |
| Katalog | `GET /api/v1/room-categories`, `/facilities`, `/rooms`, `/rooms/{room}` | Path dan pembacaan `data` cocok; filter memakai `q`, `building`, `category_id`, `min_capacity`, `facility_ids`; backend paginate rooms. |
| Jadwal | `GET /api/v1/rooms/schedule?from&to`, `/rooms/{room}/availability?date` | Parameter dan nested response `data.rooms` / `data.booked_slots` cocok dengan pembaca kalender dan detail ruangan. |
| Booking pengguna | `POST /api/v1/bookings`, `GET /api/v1/bookings`, `GET /api/v1/bookings/{id}`, `POST /api/v1/bookings/{id}/cancel` | Multipart booking memakai nama field yang divalidasi backend; listing metadata pagination dibaca; detail diblokir oleh relasi backend; cancel method diterima dan tidak memerlukan alasan. |
| Dokumen | `GET .../documents/{document}/preview|download` | URL response dokumen dipakai langsung oleh anchor; akses dibatasi backend melalui autentikasi/otorisasi. |
| Profil | `GET/PUT /api/v1/profile`, `PUT /profile/password`, `POST /profile/photo` | Payload dan response cocok; batas foto 2 MB frontend dan backend cocok. Hapus foto belum punya route backend. |
| Notifikasi | `GET /api/v1/notifications?per_page=10`, `PATCH /notifications/{id}/read`, `POST /notifications/read-all` | Response `data` dan `meta.unread_count` serta method cocok dengan route. |
| AI rekomendasi | `POST /api/v1/ai/room-recommendations` | Payload `attendees`, `facility_ids`, `start_at`, `end_at`, `activity_type` dan response `data.recommendations` cocok; `activity_type` tidak digunakan untuk ranking/filter oleh backend. |
| Admin | `/api/v1/admin/analytics/*`, `/bookings`, `/rooms`, `/facilities`, `/users` | Prefix/method/payload dan response pagination cocok menurut source; status pengguna UI sudah diselaraskan. Route admin dilindungi middleware role. |
| Admin roles | `PATCH /api/v1/admin/users/{user}/roles` | Route tersedia, tetapi tidak dipanggil frontend; panel saat ini hanya membaca role dan mengelola status. |

## Validasi

- Build Vite dan ESLint dijalankan setelah perubahan frontend.
- Request GET langsung ke `127.0.0.1:8000` untuk `/up`, CSRF, kategori, fasilitas, rooms, dan booking policy tidak dapat dilakukan karena koneksi lokal ditolak oleh lingkungan sandbox. Login/booking live tidak diuji.
- Tidak menggunakan data autentikasi tiruan. `demoAuthService.js` ada di source, tetapi tidak ditemukan pemakaian/import aktif dari alur aplikasi.

## Urutan tindak lanjut

1. Backend: selaraskan relasi dan kolom riwayat status; pulihkan `GET /bookings/{id}`.
2. Backend: daftarkan route DELETE foto profil menuju `ProfileController::deletePhoto`.
3. Backend: klarifikasi/implementasikan penggunaan `activity_type` untuk rekomendasi.
4. Evaluasi penghapusan default kebijakan frontend setelah memutuskan perilaku loading/error untuk form waktu.
5. Setelah perubahan server, ulangi pengujian endpoint langsung dan browser dengan sesi valid.
