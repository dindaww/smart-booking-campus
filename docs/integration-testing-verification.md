# Verifikasi Integrasi Pasca-Merge

## Cakupan dan cara membaca bukti

Dokumen ini mengonsolidasikan review dan verifikasi STEP 07 setelah integrasi lokal. Dokumen ini tidak menyatakan bahwa seluruh temuan sudah ditangani, aplikasi siap produksi, atau deployment telah diuji.

- **Tinjauan statis** berarti kontrak dan alur dibaca dari source/configuration; bukan bukti runtime.
- **Otomatis** berarti hasil PHPUnit yang disebutkan dengan atribusi dan environment-nya.
- **Dilaporkan pemilik** berarti pemilik menjalankan browser, build, lint, SMTP atau Mailtrap; Codex tidak mengulangnya.
- **Runtime terkontrol Codex** berarti pengujian HTTP/konkurensi spesifik yang dilakukan dengan data sintetik dan isolasi yang dijelaskan.
- `PASS`, `FAIL`, `HOLD`, dan `NOT TESTED` dipertahankan sebagai hasil terpisah. Hasil satu lapisan tidak mengubah hasil lapisan lain.

## Riwayat integrasi lokal

- Branch fitur sebelum merge: `feature/ai-security-part`, HEAD `9defd44`.
- Commit masuk dari `origin/main`: `2e8f507` (`feat(frontend): update booking integration and UI`).
- Backup branch: `backup/ai-security-pre-integration`.
- Merge lokal diselesaikan pada commit `3abe207757be2c4ea5c4361fd75d821bd735e270`.
- Konflik manual hanya pada `frontend/src/pages/AIRecommendation.jsx`. Resolusi mempertahankan struktur rekomendasi backend yang bersarang, pemetaan ID fasilitas, dan konversi waktu ke zona waktu kampus.
- Pada sesi ini tidak ada push, pull request, merge ke remote `main`, atau deployment yang dilakukan.

Sebelum membuat commit merge, pemilik melaporkan ESLint frontend dan production build lulus. Pemilik juga melaporkan PHPUnit backend 31 tes / 218 assertion pada PHP 8.4.27 setelah database efektif diverifikasi sebagai `smart_campus_booking_test`. Hasil dependency regression yang sebelumnya dijalankan Codex—31 tes / 218 assertion di PHP 8.4.27 dan 8.5.10—adalah bukti historis terpisah, bukan run baru pasca-merge; lihat [verifikasi dependency](dependency-audit-verification.md).

## STEP 07.3 — Autentikasi dan otorisasi

| Pemeriksaan | Hasil dan atribusi |
|---|---|
| Browser mahasiswa | **Dilaporkan pemilik: PASS, 8/8**; login, dashboard, sesi setelah refresh, logout, dan login kembali termasuk dalam smoke test yang dilaporkan. |
| Browser admin dan role | **Dilaporkan pemilik: PASS, 9/9**; akses halaman menurut role dan pembatasan halaman dilaporkan berhasil. |
| Endpoint terlindungi dengan `Accept: application/json` | **Runtime terkontrol: PASS**; request tanpa autentikasi mengembalikan 401. |
| Endpoint Sanctum CSRF cookie | **Runtime terkontrol: PASS**, HTTP 204. Atribut cookie lokal telah diperiksa sebelumnya; ini tidak membuktikan konfigurasi HTTPS produksi. |
| CSRF terautentikasi setelah merge | Pada saat STEP 07.3: **NOT TESTED**. Retest pasca-merge kemudian diselesaikan di STEP 08.5; lihat bagian berikut. |
| Logout dan replay sesi lama setelah merge | Pada saat STEP 07.3: **NOT TESTED**. Retest pasca-merge kemudian diselesaikan di STEP 08.5; lihat bagian berikut. |

Review sebelumnya mempertahankan verdict Codex **HOLD**. Pemilik menyetujui penutupan bersyarat dengan dua retest pasca-merge tersebut ditangguhkan. PHPUnit tidak membuktikan enforcement CSRF. Masalah terpisah: request tanpa header `Accept: application/json` pernah menghasilkan HTTP 500; ini merupakan hardening/backend finding, bukan bukti bahwa request JSON terlindungi gagal. Rincian bukti historis ada di [perbedaan autentikasi](auth-differences.md) dan [daftar temuan](security/TEMUAN_SECURITY_AI.md).

### Retest tertunda — STEP 08.5

Retest lokal terisolasi oleh Codex kemudian menyelesaikan kedua pemeriksaan yang tertunda. Aplikasi HTTP memakai `APP_ENV=local` agar middleware CSRF berjalan, loopback MySQL dengan `DB_URL` kosong, dan konfigurasi serta hasil `SELECT DATABASE()` sama-sama menunjuk ke `smart_campus_booking_test`. Session driver database memakai koneksi test yang sama; cache dan mailer array, queue sync, serta log dan document storage sementara. Identitas aktif sepenuhnya sintetik. Hanya endpoint rekomendasi AI yang digunakan untuk kontrol POST CSRF.

| Kontrol | Hasil runtime |
|---|---|
| CSRF-01: token valid | HTTP 200 |
| CSRF-02: tanpa token, `Sec-Fetch-Site: same-origin` | HTTP 200; sesuai pemeriksaan origin Laravel 13.44.1 |
| CSRF-03: stateful, tanpa token dan tanpa `Sec-Fetch-Site` | HTTP 419 |
| CSRF-04: stateful, `Sec-Fetch-Site: cross-site`, tanpa token | HTTP 419 |

GET `/api/v1/auth/me` menghasilkan 200 sebelum dan sesudah kontrol CSRF, sehingga respons 419 tidak disebabkan sesi yang tidak terautentikasi. Untuk kontrol negatif, Origin yang terdaftar dipakai agar request tetap masuk ke middleware Sanctum stateful; kontrol cross-site memadukan Origin stateful tersebut dengan metadata fetch `cross-site` untuk menguji perilaku middleware, bukan untuk mensimulasikan seluruh serangan browser lintas origin.

Uji logout memakai sesi database yang sama: `/auth/me` sebelum logout 200; logout dengan token valid 200; `/auth/me` sesudah logout 401; replay cookie sesi persis yang disimpan sebelum logout 401. Server lokal dihentikan; akun sintetik dan sesi yang ditandai khusus dihapus, tanpa sisa record uji. Nilai cookie, token, dan kredensial tidak dicatat. Hasil ini menyelesaikan dua retest lokal yang ditangguhkan pada STEP 07.3; tidak membuktikan konfigurasi atau keamanan produksi.

## STEP 07.4 — Workflow booking

Hasil berikut berasal dari **review kontrak statis**, kecuali bila atribusi runtime ditulis eksplisit.

| Bagian | Hasil |
|---|---|
| Pembuatan booking: frontend/API dan validasi | **PASS statis**; alur memakai route terautentikasi dan kontrak request booking. Ini bukan retest browser setelah merge. |
| Approval admin | **PASS statis**; route admin dan payload status terhubung dengan controller. |
| Cancellation API | **PASS statis**; route/controller ditemukan. Uji langsung cancellation yang pernah dilaporkan pemilik sebelum merge mengembalikan 200; halaman Booking Details tetap terhambat S-17. |
| Booking Details dan Confirmation | **FAIL** akibat error relasi `changedBy` (S-17). |
| Rejection frontend | **FAIL**; frontend mengirim `reason`, backend memvalidasi `rejection_reason` (S-19). |
| Riwayat status | **FAIL** pada kontrak field/relasi yang tidak selaras: `actor_id` vs `changed_by`, `actor()` vs `changedBy()`, dan `status_histories` vs `status_history`. |
| Lima pemetaan trigger notifikasi | **PASS statis**; ini tidak membuktikan email terkirim. Bukti delivery Mailtrap sebelumnya dilaporkan pemilik dan dirangkum pada bagian Email/Queue. |

Verdict integrasi STEP 07.4 tetap **HOLD**. Pemilik menyetujui penutupan review dengan temuan ini tetap terbuka. Hasil workflow yang relevan dibedakan dari laporan manual historis di [verifikasi email dan queue](email-queue-verification.md).

## STEP 07.5 — Rekomendasi AI

### Kontrak dan implementasi

Tinjauan statis menemukan implementasi deterministik berbasis query, tanpa LLM atau API AI eksternal. API mengembalikan `data.recommendations`; frontend membaca `response.data?.recommendations ?? []` dan mempertahankan struktur `recommendation.room`.

Algoritme saat ini:

1. Hanya ruang aktif dengan kapasitas setidaknya jumlah peserta yang dimasukkan sebagai kandidat.
2. Semua fasilitas yang diminta merupakan filter wajib.
3. `building` dapat membatasi hasil; booking yang overlap dikeluarkan bila rentang waktu lengkap diberikan.
4. Skor adalah `round(30 + 70 × min(1, attendees / capacity))`.
5. Urutan: skor menurun, kapasitas menaik, lalu nama ruang menaik; maksimum lima rekomendasi.

Karena fasilitas merupakan filter wajib, komponen fasilitas 30 poin konstan untuk kandidat yang lolos. `activity_type` divalidasi, tetapi tidak memengaruhi ranking atau filter. Keterbatasan presentasi/kontrak: frontend belum menampilkan `match_score`; badge jumlah fasilitas bukan skor ranking; tie persis setelah score, kapasitas, dan nama tidak memiliki tie-breaker ID tambahan. Ini keterbatasan yang didokumentasikan, bukan blocker runtime yang dibuktikan.

### Bukti

- **Otomatis historis:** `RoomRecommendationTest` 13 tes / 62 assertion; hasil ini tercatat sebelum integrasi dan tidak dijalankan ulang pada tahap dokumentasi ini.
- **Dilaporkan pemilik setelah integrasi:** empat skenario browser lulus: (1) kapasitas dan ranking, (2) fasilitas dan navigasi ke form booking, (3) availability dan zona waktu kampus, (4) hasil rekomendasi kosong. Codex tidak menjalankan ulang browser dan tidak mengklaim detail payload atau screenshot.
- **Review statis:** pemetaan response frontend/backend kompatibel setelah resolusi konflik. Build dan ESLint yang dilaporkan pemilik adalah bukti build/lint, bukan bukti browser.

Dokumentasi algoritme dan hasil manual terdahulu ada di [arsitektur rekomendasi AI](ai-architecture.md).

## STEP 07.6 — Email dan queue

### Bukti historis dan review statis

Pemilik sebelumnya melaporkan lima jenis email booking diterima di Mailtrap Sandbox, ditambah satu email tes SMTP—enam email total. Worker database queue memproses notifikasi; satu job admin gagal dengan teks terkait rate limit lalu berhasil setelah retry manual untuk job spesifik. Pengiriman SMTP produksi, worker kontinu, retry/backoff otomatis, dan penanganan enqueue failure tetap belum diverifikasi. STEP 07 tidak mengirim email Mailtrap/SMTP tambahan selain uji rejection terisolasi yang memakai array mailer.

Review statis setelah merge menemukan kelas notifikasi dan titik dispatch tidak berubah. Lima tipe notifikasi mengimplementasikan queued mail; dispatch dilakukan setelah transaksi booking kembali, dan kegagalan enqueue ditangkap serta dicatat. Tidak terlihat mekanisme outbox khusus yang menjamin pemulihan jika enqueue gagal. Percobaan worker, timeout, backoff, `retry_after`, supervisor, dan topologi produksi perlu diverifikasi eksplisit.

### Verifikasi runtime terarah rejection reason — FAIL

Dalam kontrol runtime Codex, database efektif diverifikasi sebagai `smart_campus_booking_test`; identitas dan booking sintetik digunakan, dengan array mailer/session/cache dan queue uji unik. Skema development dan test sama-sama memuat `rejection_reason`; tidak ada record booking nyata yang dibaca. Request penolakan valid mengembalikan HTTP 200 dan status berubah menjadi `rejected`, tetapi nilai alasan yang diberikan tidak tersimpan: kolom DB dan fresh `Booking` model sama-sama `NULL`. `BookingRejected` menerima model tanpa alasan; job pada queue uji diproses, dan email array menunjukkan status ditolak tanpa teks alasan.

Root cause yang terkonfirmasi berada **sebelum queue**: closure transaksi pada `AdminBookingController::updateStatus` memakai `$validated['rejection_reason']` tanpa menangkap `$validated`. Closure sudah menangkap nilai `$rejectionReason` yang dihitung sebelumnya. Karena model sudah `NULL`, queue serialization bukan penyebab yang dibuktikan dan template SMTP bukan lapisan yang kehilangan nilai. Fix BE yang direkomendasikan adalah menggunakan `$rejectionReason` yang sudah tertangkap pada payload persistensi, lalu menambah regresi terarah. Fix belum diterapkan; uji pasca-fix belum dilakukan.

Defek ini dicatat sebagai temuan baru **S-20**, terpisah dari S-19: S-19 menjelaskan mismatch payload rejection frontend, sedangkan S-20 membuktikan hilangnya nilai pada request langsung yang memakai field backend dengan benar. Detail konfigurasi, hasil historis Mailtrap, dan batasan queue ada di [verifikasi email dan queue](email-queue-verification.md).

## STEP 07.7 — Concurrent booking

### Isolasi dan metode

Runtime terkontrol Codex memakai PHP application processes independen dan koneksi database berbeda. Barrier melepas pasangan request bersama; interval eksekusi request tumpang tindih. Setiap proses memverifikasi `SELECT DATABASE() = smart_campus_booking_test` sebelum operasi. Tabel rooms/bookings memakai InnoDB. Session/cache/mail/queue dan temporary document storage diisolasi; mailer array dan queue sync mencegah SMTP serta pemrosesan job lama. Database locking sendiri dibagikan lewat row locks pada database yang sama. Fixture seluruhnya sintetik dan dibersihkan.

### Hasil

| ID | Operasi dan hasil |
|---|---|
| CB-01 | Interval identik pada room yang sama, tiga run dengan slot kosong baru: setiap run menghasilkan satu HTTP 201 dan satu HTTP 409 `ROOM_UNAVAILABLE`. |
| CB-02 | Interval 10:00–11:00 dan 10:30–11:30 pada room sama, tiga run: setiap run satu HTTP 201 dan satu HTTP 409 `ROOM_UNAVAILABLE`. |
| CB-03 | Interval bersebelahan 10:00–11:00 dan 11:00–12:00 pada room sama: keduanya HTTP 201. |
| CB-04 | Waktu sama pada room berbeda: kedua request HTTP 201. |
| CB-05 | Dua approval konkuren pada satu booking pending sintetik: HTTP 200 dan HTTP 409 `INVALID_STATUS_TRANSITION`; status akhir `approved`. |
| CB-06 | Sebelum cleanup terdapat 11 booking sintetik (10 pending, 1 approved); tidak ditemukan pasangan overlap di antara status pemblokir. |

Total sembilan pasangan request konkuren mencakup enam scenario group yang lulus. Outcome dan request interval yang tumpang tindih mendukung hasil ini, tetapi telemetry database untuk lock-wait tidak dikumpulkan. Ini bukan load test atau bukti untuk semua topologi deployment. Permanenkan regression coverage konkurensi dengan MySQL/InnoDB sebagai peningkatan milik BE. Ringkasan ini mengisi T-08 pada [daftar temuan dan tes](security/TEMUAN_SECURITY_AI.md); harness sementara bukan tes otomatis permanen.

### Mekanisme statis dan batas deployment

`BookingLockService::executeRoomScopedMutation` menjalankan callback dalam transaksi, mengunci row room menggunakan `lockForUpdate()`, lalu melepas lock saat transaksi selesai. Pembuatan dan approval memakai pola room-lock dan pemeriksaan overlap yang sama; approval juga mengunci row booking dan memeriksa ulang approved bookings. Konflik deadlock/lock-wait yang dikenali dicoba ulang secara terbatas, maksimal tiga upaya. Ini bergantung pada engine/connection yang memberi semantik row lock dan transaksi (terverifikasi lokal pada MySQL/InnoDB); deployment database/topologi produksi belum diverifikasi.

## STEP 07.8 — Kepemilikan dan prioritas fungsional

Prioritas berikut adalah **usulan prioritas fungsi**, bukan rating formal severity keamanan.

| Prioritas usulan | Temuan/pekerjaan | Pemilik |
|---|---|---|
| Tinggi | S-17 relasi `changedBy`; S-19 payload `reason`/`rejection_reason`; S-20 alasan rejection hilang saat persistensi | BE untuk S-17/S-20; FE untuk S-19 |
| Sedang | Mismatch riwayat status; ketahanan enqueue notifikasi | BE; pemetaan response riwayat status juga FE |
| Rendah | HTTP 500 tanpa header `Accept: application/json` (belum memiliki ID terpisah pada daftar temuan) | BE |
| Rendah | Penyajian match score dan wording `activity_type` | AI/FE |
| Rendah | Tie ranking tanpa tie-breaker ID | AI |
| Peningkatan | Coverage konkurensi MySQL/InnoDB permanen | BE |

Pemilik menyetujui review dan rencana ownership ini. Pesan koordinasi disiapkan, tetapi pengiriman, acknowledgment anggota tim, dan remediation tidak diverifikasi.

## Pemeriksaan yang masih diperlukan

### Lokal

- Perbaiki dan retest S-17, S-19, S-20 serta mismatch field/response riwayat status; gunakan data sintetik.
- Authenticated CSRF dan logout/session replay lokal telah diuji pada STEP 08.5. Ulangi setelah perubahan kode auth/session/middleware, lalu verifikasi konfigurasi deployment secara terpisah sebelum release.
- Setelah fix S-20, verifikasi persistence, nilai model, serialisasi queue, dan body email dengan non-delivering mailer; jangan tandai lulus sebelum runtime.
- Jalankan regression suite final setelah perubahan BE/FE disetujui; verifikasi test DB dan mail/queue isolation sebelum test yang memodifikasi database.
- Pertimbangkan tes konkurensi permanen dengan dua koneksi MySQL/InnoDB.

### Produksi

Belum ada pengujian produksi. Sebelum release, verifikasi HTTPS dan secure cookie; Sanctum stateful domains/CORS; SMTP produksi; worker kontinu dan supervisor; attempts, backoff, timeout di bawah `retry_after`; failed-job monitoring dan prosedur retry; duplicate delivery dan pemulihan enqueue failure; engine/topologi locking database; serta audit dependency terbaru. Checklist lengkap ada di [checklist keamanan produksi](security/production-checklist.md).

## Dokumen terkait

- [Temuan Security + AI dan tabel tes](security/TEMUAN_SECURITY_AI.md)
- [Arsitektur rekomendasi AI](ai-architecture.md)
- [Verifikasi email dan queue](email-queue-verification.md)
- [Perbedaan autentikasi dan verifikasi sesi/CSRF](auth-differences.md)
- [Checklist keamanan produksi](security/production-checklist.md)
- [Audit dan remediation dependency](dependency-audit-verification.md)
- [Konsolidasi verifikasi final dan kesiapan PR](final-testing-verification.md)
