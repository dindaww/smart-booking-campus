<?php

namespace Tests\Feature;

use App\Models\Booking;
use App\Models\Role;
use App\Models\Room;
use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class SmartCampusBackendTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(DatabaseSeeder::class);
    }

    public function test_public_can_browse_rooms_and_master_data(): void
    {
        $this->getJson('/api/v1/room-categories')->assertOk();
        $this->getJson('/api/v1/facilities')->assertOk();

        $this->getJson('/api/v1/rooms?min_capacity=30')
            ->assertOk()
            ->assertJsonStructure(['data', 'meta']);
    }

    public function test_rbac_blocks_regular_user_from_admin_endpoints(): void
    {
        $student = User::where('email', 'mahasiswa@student.undiksha.ac.id')->firstOrFail();
        $admin = User::where('email', 'admin@undiksha.ac.id')->firstOrFail();

        // Mahasiswa harus ditolak 403 saat akses endpoint admin
        Sanctum::actingAs($student);
        $this->getJson('/api/v1/admin/analytics/summary')
            ->assertForbidden()
            ->assertJsonPath('code', 'FORBIDDEN_ROLE');

        // Admin harus berhasil 200 OK
        Sanctum::actingAs($admin);
        $this->getJson('/api/v1/admin/analytics/summary')
            ->assertOk()
            ->assertJsonStructure(['data' => ['bookings', 'rooms', 'users'], 'meta']);
    }

    public function test_booking_lifecycle_overlap_prevention_idor_and_notifications(): void
    {
        $studentA = User::where('email', 'mahasiswa@student.undiksha.ac.id')->firstOrFail();
        $admin = User::where('email', 'admin@undiksha.ac.id')->firstOrFail();
        $room = Room::where('status', 'active')->firstOrFail();

        // Buat Mahasiswa B untuk uji serangan IDOR
        $studentB = User::create([
            'name' => 'Mahasiswa Kedua',
            'email' => 'mahasiswa2@student.undiksha.ac.id',
            'campus_id' => '2315051099',
            'password' => 'User123!',
        ]);
        $studentB->status = 'active';
        $studentB->save();
        $userRole = Role::where('name', 'user')->firstOrFail();
        $studentB->roles()->sync([$userRole->id]);

        $startAt = now()->addDays(3)->setTime(2, 0, 0)->utc()->toISOString();
        $endAt = now()->addDays(3)->setTime(4, 0, 0)->utc()->toISOString();

        // 1. Mahasiswa A membuat booking -> harus 201 Created
        Sanctum::actingAs($studentA);
        $createRes = $this->postJson('/api/v1/bookings', [
            'room_id' => $room->id,
            'start_at' => $startAt,
            'end_at' => $endAt,
            'attendees' => 25,
            'purpose' => 'Uji Coba Otomatis Praktikum Web',
        ]);

        $createRes->assertCreated()
            ->assertJsonPath('data.status', 'pending');

        $bookingId = $createRes->json('data.id');

        // 2. Mahasiswa B mencoba booking ruangan & jam beririsan -> harus 409 ROOM_UNAVAILABLE
        Sanctum::actingAs($studentB);
        $this->postJson('/api/v1/bookings', [
            'room_id' => $room->id,
            'start_at' => now()->addDays(3)->setTime(3, 0, 0)->utc()->toISOString(),
            'end_at' => now()->addDays(3)->setTime(5, 0, 0)->utc()->toISOString(),
            'attendees' => 15,
            'purpose' => 'Booking Bentrok',
        ])->assertStatus(409)
          ->assertJsonPath('code', 'ROOM_UNAVAILABLE');

        // 3. Uji IDOR: Mahasiswa B mencoba melihat atau membatalkan booking Mahasiswa A -> harus 403
        $this->getJson("/api/v1/bookings/{$bookingId}")->assertForbidden();
        $this->postJson("/api/v1/bookings/{$bookingId}/cancel")->assertForbidden();

        // 4. Admin menyetujui booking -> harus 200 OK & membuat notifikasi
        Sanctum::actingAs($admin);
        $this->patchJson("/api/v1/admin/bookings/{$bookingId}/status", [
            'status' => 'approved',
        ])->assertOk()
          ->assertJsonPath('data.status', 'approved');

        // 5. Mahasiswa A mengecek notifikasi -> unread_count = 1
        Sanctum::actingAs($studentA);
        $this->getJson('/api/v1/notifications')
            ->assertOk()
            ->assertJsonPath('meta.unread_count', 1);

        // 6. AI Recommendation tidak boleh merekomendasikan ruangan yang sudah dibooking
        $aiRes = $this->postJson('/api/v1/ai/room-recommendations', [
            'attendees' => 18,
            'facilities' => ['Smart TV', 'Wi-Fi'],
            'start_at' => $startAt,
            'end_at' => $endAt,
            'activity_type' => 'meeting',
        ])->assertOk();

        $recommendedRoomIds = collect($aiRes->json('data'))->pluck('room.id')->all();
        $this->assertNotContains($room->id, $recommendedRoomIds);
    }

    public function test_extended_endpoints_and_document_upload(): void
    {
        $admin = User::where('email', 'admin@undiksha.ac.id')->firstOrFail();
        $student = User::where('email', 'mahasiswa@student.undiksha.ac.id')->firstOrFail();
        $room = Room::where('status', 'active')->firstOrFail();

        // 1. Endpoint publik booking-policy & room availability
        $this->getJson('/api/v1/booking-policy')
            ->assertOk()
            ->assertJsonPath('data.timezone', 'Asia/Makassar');

        $date = now('Asia/Makassar')->addDays(5)->format('Y-m-d');
        $this->getJson("/api/v1/rooms/{$room->id}/availability?date={$date}")
            ->assertOk();

        // 2. Endpoint admin rooms & admin users
        Sanctum::actingAs($admin);
        $this->getJson('/api/v1/admin/rooms')
            ->assertOk()
            ->assertJsonStructure(['data', 'meta']);

        $this->getJson('/api/v1/admin/users')
            ->assertOk()
            ->assertJsonStructure(['data']);

        // 3. Mahasiswa buat booking dengan dokumen PDF & activity, lalu batalkan sendiri (200)
        Sanctum::actingAs($student);
        $pdf = \Illuminate\Http\UploadedFile::fake()->create('proposal_kegiatan.pdf', 120, 'application/pdf');

        $createRes = $this->post('/api/v1/bookings', [
            'room_id' => $room->id,
            'start_at' => "{$date}T09:00:00+08:00",
            'end_at' => "{$date}T11:00:00+08:00",
            'attendees' => 15,
            'purpose' => 'Rapat Koordinasi Himpunan',
            'activity' => 'Organisasi Kemahasiswaan',
            'requirement_file' => $pdf,
        ], ['Accept' => 'application/json']);

        $createRes->assertCreated()
            ->assertJsonPath('data.activity', 'Organisasi Kemahasiswaan');

        $bookingId = $createRes->json('data.id');

        $this->postJson("/api/v1/bookings/{$bookingId}/cancel")
            ->assertOk()
            ->assertJsonPath('data.status', 'cancelled');
    }
}