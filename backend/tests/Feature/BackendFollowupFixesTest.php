<?php

namespace Tests\Feature;

use App\Models\Booking;
use App\Models\BookingStatusHistory;
use App\Models\Facility;
use App\Models\Notification as UserNotification;
use App\Models\Room;
use App\Models\User;
use App\Notifications\BookingRejected;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Notification as NotificationFacade;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class BackendFollowupFixesTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        $this->seed(DatabaseSeeder::class);
    }

    public function test_booking_detail_loads_actor_relation_and_keeps_history_json_shape(): void
    {
        $student = User::where('email', 'mahasiswa@student.undiksha.ac.id')->firstOrFail();
        Sanctum::actingAs($student);
        $startAt = now('Asia/Makassar')->addDays(4)->setTime(10, 0);
        $created = $this->postJson('/api/v1/bookings', [
            'room_id' => Room::firstOrFail()->id,
            'start_at' => $startAt->toIso8601String(),
            'end_at' => $startAt->copy()->addHour()->toIso8601String(),
            'attendees' => 5,
            'purpose' => 'Pemesanan untuk uji relasi actor',
        ])->assertCreated();
        $booking = Booking::findOrFail($created->json('data.id'));
        $history = BookingStatusHistory::where('booking_id', $booking->id)->firstOrFail();

        $this->assertDatabaseHas('booking_status_history', [
            'booking_id' => $booking->id,
            'actor_id' => $student->id,
        ]);

        $response = $this->getJson("/api/v1/bookings/{$booking->id}")->assertOk();

        $this->assertSame($student->id, $history->actor->id);
        $this->assertSame(
            ['id', 'from_status', 'to_status', 'note', 'created_at'],
            array_keys($response->json('data.status_histories.0')),
        );
        $response->assertJsonPath('data.status_histories.0.to_status', 'pending');

        $this->postJson("/api/v1/bookings/{$booking->id}/cancel")->assertOk();
        $this->assertDatabaseHas('booking_status_history', [
            'booking_id' => $booking->id,
            'actor_id' => $student->id,
            'to_status' => 'cancelled',
        ]);
    }

    public function test_rejection_reason_is_saved_and_included_in_notification_email(): void
    {
        NotificationFacade::fake();
        $student = User::where('email', 'mahasiswa@student.undiksha.ac.id')->firstOrFail();
        $admin = User::where('email', 'admin@undiksha.ac.id')->firstOrFail();
        $booking = $this->createBooking($student, Room::firstOrFail());
        $reason = 'Jadwal tidak sesuai dengan kegiatan kampus.';

        Sanctum::actingAs($admin);

        $this->patchJson("/api/v1/admin/bookings/{$booking->id}/status", [
            'status' => 'rejected',
            'rejection_reason' => $reason,
        ])->assertOk()
            ->assertJsonPath('data.rejection_reason', $reason);

        $this->assertDatabaseHas('bookings', [
            'id' => $booking->id,
            'status' => 'rejected',
            'rejection_reason' => $reason,
        ]);
        $this->assertDatabaseHas('notifications', [
            'user_id' => $student->id,
            'type' => 'booking_rejected',
        ]);
        $this->assertSame(
            $reason,
            UserNotification::where('user_id', $student->id)
                ->where('type', 'booking_rejected')
                ->firstOrFail()
                ->data['rejection_reason'],
        );
        $this->assertDatabaseHas('booking_status_history', [
            'booking_id' => $booking->id,
            'actor_id' => $admin->id,
            'to_status' => 'rejected',
        ]);
        NotificationFacade::assertSentTo(
            $student,
            BookingRejected::class,
            fn (BookingRejected $notification): bool => in_array(
                'Alasan: '.$reason,
                $notification->toMail($student)->introLines,
                true,
            ),
        );
    }

    public function test_booking_approval_persists_admin_id_in_approved_by_column(): void
    {
        NotificationFacade::fake();
        $student = User::where('email', 'mahasiswa@student.undiksha.ac.id')->firstOrFail();
        $admin = User::where('email', 'admin@undiksha.ac.id')->firstOrFail();
        $booking = $this->createBooking($student, Room::firstOrFail());

        Sanctum::actingAs($admin);

        $this->patchJson("/api/v1/admin/bookings/{$booking->id}/status", [
            'status' => 'approved',
        ])->assertOk()
            ->assertJsonPath('data.status', 'approved')
            ->assertJsonPath('data.decided_by', $admin->id);

        $this->assertDatabaseHas('bookings', [
            'id' => $booking->id,
            'status' => 'approved',
            'approved_by' => $admin->id,
        ]);
    }

    public function test_room_analytics_uses_only_active_rooms_for_room_rows(): void
    {
        $admin = User::where('email', 'admin@undiksha.ac.id')->firstOrFail();
        $inactiveRoom = Room::firstOrFail();
        $inactiveRoom->status = 'inactive';
        $inactiveRoom->save();
        Sanctum::actingAs($admin);

        $summary = $this->getJson('/api/v1/admin/analytics/summary')->assertOk();
        $roomAnalytics = $this->getJson('/api/v1/admin/analytics/rooms')->assertOk();

        $this->assertSame(
            $summary->json('data.rooms.active'),
            count($roomAnalytics->json('data')),
        );
        $this->assertNotContains(
            $inactiveRoom->id,
            array_column($roomAnalytics->json('data'), 'room_id'),
        );
    }

    public function test_profile_photo_can_be_removed_and_upload_urls_use_public_disk_url(): void
    {
        Storage::fake('public');
        $student = User::where('email', 'mahasiswa@student.undiksha.ac.id')->firstOrFail();
        Storage::disk('public')->put('avatars/old.jpg', 'old photo');
        $student->update(['avatar_path' => 'avatars/old.jpg']);

        $this->deleteJson('/api/v1/profile/photo')->assertUnauthorized();
        Sanctum::actingAs($student);

        $uploadResponse = $this->post('/api/v1/profile/photo', [
            'photo' => UploadedFile::fake()->image('avatar.png', 100, 100),
        ], ['Accept' => 'application/json'])
            ->assertOk();

        $profile = $this->getJson('/api/v1/profile')->assertOk();
        $this->assertSame(
            $uploadResponse->json('data.photo_url'),
            $profile->json('data.avatar_url'),
        );
        $this->assertStringContainsString('/storage/avatars/', $profile->json('data.avatar_url'));
        $uploadedPath = $student->fresh()->avatar_path;
        Storage::disk('public')->assertExists($uploadedPath);

        $this->deleteJson('/api/v1/profile/photo')->assertOk();

        $this->assertDatabaseHas('users', ['id' => $student->id, 'avatar_path' => null]);
        Storage::disk('public')->assertMissing('avatars/old.jpg');
        Storage::disk('public')->assertMissing($uploadedPath);
    }

    public function test_profile_update_saves_unique_campus_id_and_rejects_an_existing_id(): void
    {
        $student = User::where('email', 'mahasiswa@student.undiksha.ac.id')->firstOrFail();
        $admin = User::where('email', 'admin@undiksha.ac.id')->firstOrFail();
        $updatedCampusId = 'PROFILE-EDIT-TEST';

        Sanctum::actingAs($student);

        $this->putJson('/api/v1/profile', [
            'name' => $student->name,
            'campus_id' => $updatedCampusId,
        ])->assertOk()
            ->assertJsonPath('data.name', $student->name)
            ->assertJsonPath('data.campus_id', $updatedCampusId);

        $this->assertDatabaseHas('users', [
            'id' => $student->id,
            'campus_id' => $updatedCampusId,
        ]);

        $this->getJson('/api/v1/profile')->assertOk()
            ->assertJsonPath('data.campus_id', $updatedCampusId);

        $this->putJson('/api/v1/profile', [
            'name' => $student->name,
            'campus_id' => $admin->campus_id,
        ])->assertUnprocessable()
            ->assertJsonValidationErrors('campus_id');

        $this->assertDatabaseHas('users', [
            'id' => $student->id,
            'campus_id' => $updatedCampusId,
        ]);

        $this->putJson('/api/v1/profile', [
            'name' => $student->name,
            'campus_id' => null,
        ])->assertOk()
            ->assertJsonPath('data.campus_id', null);

        $this->assertDatabaseHas('users', [
            'id' => $student->id,
            'campus_id' => null,
        ]);

        $this->getJson('/api/v1/profile')->assertOk()
            ->assertJsonPath('data.campus_id', null);
    }

    public function test_room_create_and_update_accept_facilities_and_legacy_facility_ids(): void
    {
        $admin = User::where('email', 'admin@undiksha.ac.id')->firstOrFail();
        $facilities = Facility::orderBy('id')->take(2)->get();
        $categoryId = Room::firstOrFail()->category_id;

        Sanctum::actingAs($admin);

        $created = $this->postJson('/api/v1/admin/rooms', [
            'code' => 'API-FACILITY-TEST',
            'name' => 'Ruang Uji Kontrak Fasilitas',
            'category_id' => $categoryId,
            'building' => 'Gedung Uji',
            'floor' => 'Lantai 1',
            'capacity' => 25,
            'facilities' => [$facilities[0]->id],
        ])->assertCreated();

        $roomId = $created->json('data.id');
        $this->assertDatabaseHas('facility_room', [
            'room_id' => $roomId,
            'facility_id' => $facilities[0]->id,
        ]);

        $this->putJson("/api/v1/admin/rooms/{$roomId}", [
            'facility_ids' => [$facilities[1]->id],
        ])->assertOk();

        $this->assertDatabaseMissing('facility_room', [
            'room_id' => $roomId,
            'facility_id' => $facilities[0]->id,
        ]);
        $this->assertDatabaseHas('facility_room', [
            'room_id' => $roomId,
            'facility_id' => $facilities[1]->id,
        ]);
    }

    public function test_room_with_only_historical_bookings_is_soft_deleted_and_history_keeps_room(): void
    {
        $admin = User::where('email', 'admin@undiksha.ac.id')->firstOrFail();
        $student = User::where('email', 'mahasiswa@student.undiksha.ac.id')->firstOrFail();
        $room = Room::firstOrFail();
        $booking = $this->createBooking($student, $room, 'rejected', now()->subDays(2));

        Sanctum::actingAs($admin);

        $this->deleteJson("/api/v1/admin/rooms/{$room->id}")->assertOk();

        $this->assertSoftDeleted('rooms', ['id' => $room->id]);
        $this->assertDatabaseHas('bookings', ['id' => $booking->id, 'room_id' => $room->id]);
        $this->assertSame($room->id, $booking->fresh()->room->id);

        Sanctum::actingAs($student);
        $this->getJson("/api/v1/bookings/{$booking->id}")
            ->assertOk()
            ->assertJsonPath('data.room.id', $room->id)
            ->assertJsonPath('data.room.name', $room->name);
    }

    public function test_room_with_pending_or_approved_future_booking_cannot_be_soft_deleted(): void
    {
        $admin = User::where('email', 'admin@undiksha.ac.id')->firstOrFail();
        $student = User::where('email', 'mahasiswa@student.undiksha.ac.id')->firstOrFail();
        $room = Room::firstOrFail();
        $booking = $this->createBooking($student, $room);

        Sanctum::actingAs($admin);

        $this->deleteJson("/api/v1/admin/rooms/{$room->id}")
            ->assertConflict()
            ->assertJsonPath('code', 'ROOM_HAS_ACTIVE_BOOKINGS');

        $booking->update(['status' => 'approved']);
        $this->deleteJson("/api/v1/admin/rooms/{$room->id}")
            ->assertConflict()
            ->assertJsonPath('code', 'ROOM_HAS_ACTIVE_BOOKINGS');

        $this->assertModelExists($room->fresh());
    }

    public function test_default_account_seeder_refuses_to_run_in_production(): void
    {
        $this->app->detectEnvironment(fn (): string => 'production');

        $this->expectException(\RuntimeException::class);
        $this->expectExceptionMessage('cannot run in production');

        $this->app->make(DatabaseSeeder::class)->run();
    }

    public function test_room_photo_requires_admin_and_rejects_unsafe_files_and_dimensions(): void
    {
        Storage::fake('public');
        $student = User::where('email', 'mahasiswa@student.undiksha.ac.id')->firstOrFail();
        $admin = User::where('email', 'admin@undiksha.ac.id')->firstOrFail();
        $room = Room::firstOrFail();
        $url = "/api/v1/admin/rooms/{$room->id}/photo";

        $this->post($url, [], [
            'Accept' => 'application/json',
        ])->assertUnauthorized();

        Sanctum::actingAs($student);
        $this->post($url, ['photo' => UploadedFile::fake()->image('room.png', 100, 100)], [
            'Accept' => 'application/json',
        ])->assertForbidden();

        Sanctum::actingAs($admin);
        $this->post($url, ['photo' => UploadedFile::fake()->createWithContent('unsafe.svg', '<svg xmlns="http://www.w3.org/2000/svg"></svg>')], [
            'Accept' => 'application/json',
        ])->assertUnprocessable()->assertJsonValidationErrors('photo');
        $this->post($url, ['photo' => UploadedFile::fake()->image('too-large.png', 100, 100)->size(5121)], [
            'Accept' => 'application/json',
        ])->assertUnprocessable()->assertJsonValidationErrors('photo');
        $this->post($url, ['photo' => UploadedFile::fake()->image('too-wide.png', 4001, 100)], [
            'Accept' => 'application/json',
        ])->assertUnprocessable()->assertJsonValidationErrors('photo');

        $response = $this->post($url, ['photo' => UploadedFile::fake()->image('room.png', 100, 100)], [
            'Accept' => 'application/json',
        ])->assertOk();

        $path = $room->fresh()->image_path;
        $this->assertStringStartsWith('rooms/', $path);
        $this->assertMatchesRegularExpression('/^rooms\/[A-Za-z0-9]{40}\.png$/', $path);
        Storage::disk('public')->assertExists($path);
        $this->assertStringContainsString('/storage/'.$path, $response->json('data.image_url'));
    }

    private function createBooking(User $student, Room $room, string $status = 'pending', ?Carbon $startAt = null): Booking
    {
        $startAt ??= now()->addDays(4)->setTime(10, 0);

        return Booking::create([
            'public_ref' => 'FOLLOWUP-'.Str::uuid(),
            'user_id' => $student->id,
            'room_id' => $room->id,
            'start_at' => $startAt,
            'end_at' => $startAt->copy()->addHour(),
            'attendees' => 5,
            'purpose' => 'Uji follow-up backend',
            'status' => $status,
        ]);
    }
}
