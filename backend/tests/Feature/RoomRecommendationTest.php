<?php

namespace Tests\Feature;

use App\Models\Booking;
use App\Models\Room;
use App\Models\User;
use Carbon\CarbonImmutable;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class RoomRecommendationTest extends TestCase
{
    use RefreshDatabase;

    private const URL = '/api/v1/ai/room-recommendations';

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(DatabaseSeeder::class);
    }

    private function loginAsStudent(): User
    {
        $student = User::where('email', 'mahasiswa@student.undiksha.ac.id')->firstOrFail();
        Sanctum::actingAs($student);

        return $student;
    }

    /** Waktu kampus (Asia/Makassar) pada hari ke-3 ke depan, jam $hour. */
    private function campusTime(int $hour): CarbonImmutable
    {
        return CarbonImmutable::now('Asia/Makassar')->addDays(3)->setTime($hour, 0, 0);
    }

    private function window(int $startHour, int $endHour): array
    {
        return [
            'start_at' => $this->campusTime($startHour)->toIso8601String(),
            'end_at' => $this->campusTime($endHour)->toIso8601String(),
        ];
    }

    private function book(Room $room, User $user, int $startHour, int $endHour, string $status = 'approved'): Booking
    {
        return Booking::create([
            'public_ref' => 'TEST-'.uniqid(),
            'user_id' => $user->id,
            'room_id' => $room->id,
            'start_at' => $this->campusTime($startHour)->utc(),
            'end_at' => $this->campusTime($endHour)->utc(),
            'attendees' => 10,
            'purpose' => 'Uji rekomendasi',
            'status' => $status,
        ]);
    }

    private function roomIds(array $response): array
    {
        return array_column(array_column($response['data']['recommendations'], 'room'), 'id');
    }

    public function test_requires_login(): void
    {
        $this->postJson(self::URL, ['attendees' => 10])->assertUnauthorized();
    }

    public function test_response_has_the_shape_the_frontend_expects(): void
    {
        $this->loginAsStudent();

        $this->postJson(self::URL, ['attendees' => 10] + $this->window(9, 10))
            ->assertOk()
            ->assertJsonPath('data.availability_verified', true)
            ->assertJsonStructure(['data' => ['recommendations' => [[
                'room' => ['id', 'code', 'name', 'building', 'floor', 'capacity', 'category'],
                'available', 'match_score', 'matched_facilities', 'all_facilities', 'reason',
            ]]]]);
    }

    public function test_room_booked_10_to_12_is_excluded_for_11_to_12_but_not_for_12_to_13(): void
    {
        $student = $this->loginAsStudent();
        $room = Room::where('status', 'active')->orderBy('capacity')->firstOrFail();
        $this->book($room, $student, 10, 12);

        $overlap = $this->postJson(self::URL, ['attendees' => 10] + $this->window(11, 12))->assertOk()->json();
        $this->assertNotContains($room->id, $this->roomIds($overlap));

        $adjacent = $this->postJson(self::URL, ['attendees' => 10] + $this->window(12, 13))->assertOk()->json();
        $this->assertContains($room->id, $this->roomIds($adjacent));
    }

    public function test_pending_booking_also_blocks_the_room(): void
    {
        $student = $this->loginAsStudent();
        $room = Room::where('status', 'active')->orderBy('capacity')->firstOrFail();
        $this->book($room, $student, 10, 12, 'pending');

        $response = $this->postJson(self::URL, ['attendees' => 10] + $this->window(10, 11))->assertOk()->json();
        $this->assertNotContains($room->id, $this->roomIds($response));
    }

    public function test_cancelled_and_rejected_bookings_do_not_block(): void
    {
        $student = $this->loginAsStudent();
        $room = Room::where('status', 'active')->orderBy('capacity')->firstOrFail();
        $this->book($room, $student, 10, 12, 'cancelled');
        $this->book($room, $student, 10, 12, 'rejected');

        $response = $this->postJson(self::URL, ['attendees' => 10] + $this->window(10, 11))->assertOk()->json();
        $this->assertContains($room->id, $this->roomIds($response));
    }

    public function test_room_too_small_or_in_maintenance_is_excluded(): void
    {
        $this->loginAsStudent();
        $small = Room::where('status', 'active')->orderBy('capacity')->firstOrFail();
        $maintenance = Room::where('status', 'active')->where('id', '!=', $small->id)->orderBy('capacity')->firstOrFail();
        $maintenance->update(['status' => 'maintenance']);

        $response = $this->postJson(self::URL, ['attendees' => $small->capacity + 1] + $this->window(9, 10))
            ->assertOk()->json();

        $ids = $this->roomIds($response);
        $this->assertNotContains($small->id, $ids);
        $this->assertNotContains($maintenance->id, $ids);
    }

    public function test_facility_names_are_applied_as_a_filter(): void
    {
        $this->loginAsStudent();

        $response = $this->postJson(self::URL, [
            'attendees' => 10,
            'facilities' => ['Projector'],
        ] + $this->window(9, 10))->assertOk()->json();

        $this->assertNotEmpty($response['data']['recommendations']);
        foreach ($response['data']['recommendations'] as $item) {
            $this->assertContains('Projector', $item['all_facilities']);
            $this->assertContains('Projector', $item['matched_facilities']);
        }
    }

    public function test_unknown_facility_is_rejected_instead_of_ignored(): void
    {
        $this->loginAsStudent();

        $this->postJson(self::URL, ['attendees' => 10, 'facilities' => ['Hologram']] + $this->window(9, 10))
            ->assertStatus(422)
            ->assertJsonValidationErrors('facilities');
    }

    public function test_half_a_time_window_is_rejected(): void
    {
        $this->loginAsStudent();

        $this->postJson(self::URL, ['attendees' => 10, 'start_at' => $this->campusTime(9)->toIso8601String()])
            ->assertStatus(422)
            ->assertJsonValidationErrors('end_at');
    }

    public function test_time_in_the_past_or_outside_operating_hours_is_rejected(): void
    {
        $this->loginAsStudent();

        $this->postJson(self::URL, ['attendees' => 10] + [
            'start_at' => CarbonImmutable::now('Asia/Makassar')->subDay()->setTime(9, 0)->toIso8601String(),
            'end_at' => CarbonImmutable::now('Asia/Makassar')->subDay()->setTime(10, 0)->toIso8601String(),
        ])->assertStatus(422);

        $this->postJson(self::URL, ['attendees' => 10] + $this->window(5, 6))->assertStatus(422);
    }

    public function test_without_time_window_availability_is_not_claimed(): void
    {
        $this->loginAsStudent();

        $response = $this->postJson(self::URL, ['attendees' => 10])->assertOk()->json();

        $this->assertFalse($response['data']['availability_verified']);
        foreach ($response['data']['recommendations'] as $item) {
            $this->assertNull($item['available']);
        }
    }

    public function test_tightest_capacity_is_ranked_first(): void
    {
        $this->loginAsStudent();
        $tightest = Room::where('status', 'active')->orderBy('capacity')->firstOrFail();

        $response = $this->postJson(self::URL, ['attendees' => $tightest->capacity] + $this->window(9, 10))
            ->assertOk()->json();

        $first = $response['data']['recommendations'][0];
        $this->assertSame($tightest->id, $first['room']['id']);
        $this->assertSame(100, $first['match_score']);
    }

    public function test_search_and_assistant_routes_no_longer_exist(): void
    {
        $this->loginAsStudent();

        $this->postJson('/api/v1/ai/search', ['query' => 'ruang rapat'])->assertNotFound();
        $this->postJson('/api/v1/ai/assistant', ['message' => 'halo'])->assertNotFound();
    }
}
