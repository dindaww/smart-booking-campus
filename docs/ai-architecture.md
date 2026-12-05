# Arsitektur Rekomendasi Ruangan Berbasis Query

## Pendekatan dan alur

Fitur rekomendasi memakai filter dan penilaian deterministik melalui query Laravel/SQL. Sesuai keputusan dosen, fitur ini tidak memakai LLM maupun API AI pihak ketiga. Sistem tidak membutuhkan kunci API, tidak memasukkan teks pengguna ke prompt, dan hasilnya dapat diulang serta diuji.

```mermaid
sequenceDiagram
    actor Pengguna
    participant React
    participant Laravel
    participant Request as Validasi Request
    participant Policy as BookingPolicyService
    participant Service as RoomRecommendationService
    participant DB
    Pengguna->>React: Isi peserta, waktu, fasilitas
    React->>Laravel: POST /api/v1/ai/room-recommendations
    Laravel->>Laravel: Auth Sanctum dan throttle:ai-request
    Laravel->>Request: Validasi parameter
    Request-->>Laravel: Parameter tervalidasi
    opt Rentang waktu diberikan
      Laravel->>Policy: validateBookingInterval
      Policy-->>Laravel: Valid / 422
    end
    Laravel->>Service: Filter dan skor
    Service->>DB: Ruang aktif, kapasitas, fasilitas, overlap booking
    DB-->>Service: Kandidat
    Service-->>Laravel: Maksimum 5 rekomendasi
    Laravel-->>React: JSON data.recommendations
```

## Filter, overlap, dan skor

Filter wajib mencakup ruang berstatus aktif, kapasitas setidaknya jumlah peserta, semua fasilitas yang diminta, dan tidak adanya booking dengan status pemblokir yang bertumpang tindih. Aturan overlap memakai `start_lama < end_baru AND end_lama > start_baru`. Karena itu, booking lama 10:00–12:00 bertabrakan dengan permintaan 11:00–12:00, tetapi tidak dengan permintaan yang mulai tepat 12:00.

Skor maksimum 100 dihitung sebagai kecocokan kapasitas berbobot 70% dan fasilitas berbobot 30%. Fasilitas yang diminta adalah filter wajib: kandidat yang tidak punya semua fasilitas akan dikeluarkan. Akibatnya komponen fasilitas bernilai konstan 30 untuk semua kandidat yang lolos, sehingga perbedaan skor dan urutan rekomendasi pada praktiknya didorong komponen kapasitas. Implementasi menghitung `round(30 + 70 × min(1, peserta / kapasitas))`, lalu mengurutkan skor menurun, kapasitas menaik, dan nama. Maksimum lima ruangan dikembalikan.

Parameter `activity_type` diterima dan divalidasi oleh request, tetapi saat ini **tidak digunakan untuk filter atau ranking**. `building` dan fasilitas berfungsi sebagai filter. Frontend belum menampilkan `match_score`; badge jumlah fasilitas bukan representasi score. Jika score, kapasitas, dan nama persis sama, tidak ada tie-breaker ID tambahan.

## Kontrak API

`POST /api/v1/ai/room-recommendations` memerlukan sesi Sanctum dan dibatasi `throttle:ai-request`.

Contoh request: `{"attendees":20,"start_at":"2030-01-10T10:00:00+08:00","end_at":"2030-01-10T12:00:00+08:00","facilities":["Projector"]}`. Waktu boleh dihilangkan berpasangan. Parameter opsional lain: `building`, `activity_type`, `facility_ids`, dan `facilities`.

Respons memuat `data.availability_verified` dan `data.recommendations[]`. Tiap rekomendasi berisi `room` (id, code, name, building, floor, capacity, category, image_url), `available` (true atau null), `match_score`, `matched_facilities`, `all_facilities`, dan `reason`. Tanpa waktu, `available` bernilai null dan sistem tidak menyatakan bahwa slot telah diperiksa.

Kesalahan yang diharapkan: 401 tanpa sesi, 422 untuk validasi gagal (termasuk fasilitas tidak dikenal atau interval tidak sah), dan 429 saat batas permintaan tercapai.

## Hasil uji manual di browser

Hasil berikut **dilakukan pemilik proyek** menggunakan Safari dan aplikasi pengembangan lokal pada 2 Desember 2026. Ini adalah laporan pengujian manual pemilik, bukan pengujian yang saya jalankan ulang.

1. Rekomendasi dasar untuk 3 Desember 2026, 10:00–12:00 WITA, 10 peserta, tanpa fasilitas wajib menghasilkan lima rekomendasi.
2. Dengan 40 peserta, ruangan berkapasitas di bawah 40 tidak muncul. Skor kapasitas 40, 50, 60, dan 80 masing-masing 100%, 86%, 77%, dan 65%.
3. Dengan 20 peserta dan fasilitas wajib PC Workstation serta Projector, hasilnya GN3-LAB-302 (69%) dan GN3-LAB-201 (65%).
4. Pemilik membuat booking #1 untuk GN3-LAB-302 pada 3 Desember 2026, 10:00–12:00 WITA. Statusnya pending dan booking tampil di My Bookings.
5. Pencarian tepat 10:00–12:00 tidak menampilkan GN3-LAB-302.
6. Pencarian 11:00–12:00 hanya menampilkan GN3-LAB-201.
7. Pencarian 12:00–13:00 menampilkan kedua laboratorium kembali; slot bersebelahan tidak dianggap overlap.
8. Pencarian untuk 5000 peserta pada 12:00–13:00 tanpa fasilitas wajib menampilkan “No matching rooms” tanpa membuat halaman crash.

Pemilik juga melaporkan integrasi frontend tidak lagi crash setelah A-03 diperbaiki: `rooms` diisi dari `response.data?.recommendations ?? []`. Build frontend dijalankan terpisah dan hasilnya dicatat dalam laporan tugas.

Kondisi data lokal setelah alur email/queue pada 2 Desember 2026 menurut laporan pemilik: booking #1 `rejected` dan booking #2 `cancelled`. Keduanya tidak seharusnya memblokir rekomendasi jika daftar status pemblokir tetap `pending` dan `approved`. Status aktual database harus dicek kembali sebelum uji availability berikutnya; penulis tidak membaca atau mengubah database untuk memastikan keadaan ini.

## Pemisahan jenis verifikasi

- **Manual browser:** delapan hasil di atas dilaporkan oleh pemilik proyek dari Safari pada aplikasi lokal.
- **Tes otomatis:** `RoomRecommendationTest` sebelumnya lulus 13 tes dengan 62 assertion; tes tersebut memeriksa overlap, status booking, validasi waktu, fasilitas, dan bentuk respons. Hasil ini berasal dari eksekusi PHPUnit, bukan Safari.
- **Tinjauan kode:** implementasi menggunakan filter wajib fasilitas dan rumus skor kapasitas di atas; `activity_type` diterima tetapi tidak memengaruhi query ataupun skor.
- **Verifikasi terpisah:** pengujian manual pemilik tidak diulang secara independen. Pembuatan booking pending memang mengubah hasil rekomendasi slot yang sama: GN3-LAB-302 hilang saat slot bertumpang tindih, lalu kedua laboratorium muncul kembali untuk slot yang mulai pukul 12:00. Konkurensi telah diuji secara terkontrol setelah merge; hasil dan batasan lokal MySQL/InnoDB tercatat pada [`docs/integration-testing-verification.md`](integration-testing-verification.md). Status verifikasi CSRF dan logout dicatat pada [`docs/auth-differences.md`](auth-differences.md) serta laporan keamanan.

## Verifikasi AI setelah merge

Pemilik melaporkan empat skenario browser setelah integrasi lulus: kapasitas/ranking, fasilitas dan navigasi ke form booking, availability dan timezone kampus, serta hasil rekomendasi kosong. Ini laporan pemilik, bukan eksekusi browser Codex. Tinjauan statis menemukan pemetaan response `data.recommendations` kompatibel dan resolusi `AIRecommendation.jsx` mempertahankan struktur room bersarang, ID fasilitas, serta konversi timezone. Hasil dan atribusi tercatat pada [`docs/integration-testing-verification.md`](integration-testing-verification.md).

## Batasan

Pencarian ini terstruktur dan tidak menafsirkan kalimat bebas. Skor fasilitas tidak membedakan kandidat yang lolos karena semua fasilitas yang diminta diwajibkan. Ketersediaan menggambarkan hasil pemeriksaan ketika permintaan dilakukan; proses pembuatan booking harus memeriksa ulang karena booking lain dapat dibuat setelah pencarian.
