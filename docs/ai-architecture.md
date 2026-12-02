# Arsitektur Rekomendasi Ruangan Berbasis Query

## Alur

Rekomendasi memakai aturan deterministik di database. Tidak ada LLM atau API AI pihak ketiga: sistem tidak memerlukan kunci API, tidak menerima prompt injection, dan hasilnya konsisten serta dapat diuji.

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

## Filter dan skor

Filter wajib mencakup ruang aktif, kapasitas sekurangnya jumlah peserta, seluruh fasilitas yang diminta, dan tidak adanya booking berstatus pemblokir yang tumpang tindih. Untuk booking lama `[10:00, 12:00)` dan permintaan `[11:00, 12:00)`, ruang dikeluarkan. Permintaan `[12:00, 13:00)` diperbolehkan karena batas akhir tidak termasuk.

Skor 0–100 menggabungkan kecocokan kapasitas (70%) dan fasilitas (30%). Kandidat diurutkan menurut skor menurun, kapasitas menaik, kemudian nama, dan dibatasi lima.

## Kontrak API

`POST /api/v1/ai/room-recommendations` memerlukan autentikasi session Sanctum dan throttle `ai-request`.

Contoh request: `{"attendees": 20, "start_at": "2030-01-10T10:00:00+08:00", "end_at": "2030-01-10T12:00:00+08:00", "facilities": ["Projector"]}`. Waktu boleh dihilangkan berpasangan. Parameter opsional lain: `building`, `activity_type`, `facility_ids`.

Respons sukses berisi `data.availability_verified` dan `data.recommendations[]`. Setiap item memuat objek `room` (id, code, name, building, floor, capacity, category, image_url), `available` (true atau null), `match_score`, `matched_facilities`, `all_facilities`, dan `reason`.

Kesalahan: 401 tanpa sesi, 422 bila validasi gagal (termasuk fasilitas tak dikenal atau interval tak sah), dan 429 saat batas permintaan tercapai. Tanpa waktu, `available` bernilai null dan sistem tidak mengklaim ketersediaan.

## Batasan

Pencarian bersifat terstruktur; sistem tidak menafsirkan kalimat bebas. `activity_type` belum mengubah ranking. Ketersediaan adalah hasil pemeriksaan saat permintaan, sehingga booking lain yang dibuat kemudian dapat mengubahnya; proses pembuatan booking tetap melakukan validasi ulang.
