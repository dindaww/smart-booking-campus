<?php

namespace Tests\Feature;

use App\Models\Booking;
use App\Models\Room;
use App\Models\User;
use App\Notifications\BookingCancelled;
use App\Notifications\BookingApproved;
use App\Notifications\BookingRejected;
use App\Notifications\BookingSubmitted;
use App\Notifications\NewBookingForAdmin;
use Illuminate\Contracts\Notifications\Dispatcher;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Notification;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class BookingEmailNotificationTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed();
    }

    private function createBooking(User $student, Room $room, string $purpose): Booking
    {
        Sanctum::actingAs($student);
        $start = now('Asia/Makassar')->addDays(4)->setTime(10, 0);
        $response = $this->postJson('/api/v1/bookings', [
            'room_id' => $room->id,
            'start_at' => $start->toIso8601String(),
            'end_at' => $start->copy()->addHour()->toIso8601String(),
            'attendees' => 5,
            'purpose' => $purpose,
        ])->assertCreated();

        return Booking::findOrFail($response->json('data.id'));
    }

    public function test_booking_submission_and_admin_rejection_notify_the_right_recipients(): void
    {
        Notification::fake();
        $student = User::where('email', 'mahasiswa@student.undiksha.ac.id')->firstOrFail();
        $admin = User::where('email', 'admin@undiksha.ac.id')->firstOrFail();
        $booking = $this->createBooking($student, Room::firstOrFail(), 'Notifikasi uji');

        Notification::assertSentTo($student, BookingSubmitted::class);
        Notification::assertSentTo($admin, NewBookingForAdmin::class);

        Sanctum::actingAs($admin);
        $this->patchJson("/api/v1/admin/bookings/{$booking->id}/status", [
            'status' => 'rejected', 'rejection_reason' => 'Jadwal tidak sesuai',
        ])->assertOk();
        Notification::assertSentTo($student, BookingRejected::class);

        $otherRoom = Room::where('id', '!=', $booking->room_id)->firstOrFail();
        $secondBooking = $this->createBooking($student, $otherRoom, 'Persetujuan uji');
        Sanctum::actingAs($admin);
        $this->patchJson("/api/v1/admin/bookings/{$secondBooking->id}/status", ['status' => 'approved'])->assertOk();
        Notification::assertSentTo($student, BookingApproved::class, 1);
    }

    public function test_booking_cancellation_sends_notification_once(): void
    {
        Notification::fake();
        $student = User::where('email', 'mahasiswa@student.undiksha.ac.id')->firstOrFail();
        $booking = $this->createBooking($student, Room::firstOrFail(), 'Pembatalan uji');

        $this->postJson("/api/v1/bookings/{$booking->id}/cancel")->assertOk();
        Notification::assertSentTo($student, BookingCancelled::class, 1);
    }

    public function test_notification_dispatch_failure_does_not_fail_booking_creation(): void
    {
        $dispatcher = \Mockery::mock(Dispatcher::class);
        $dispatcher->shouldReceive('send')->andThrow(new \RuntimeException('queue unavailable'));
        $this->app->instance(Dispatcher::class, $dispatcher);

        $student = User::where('email', 'mahasiswa@student.undiksha.ac.id')->firstOrFail();
        Sanctum::actingAs($student);
        $start = now('Asia/Makassar')->addDays(5)->setTime(10, 0);
        $this->postJson('/api/v1/bookings', [
            'room_id' => Room::firstOrFail()->id,
            'start_at' => $start->toIso8601String(),
            'end_at' => $start->copy()->addHour()->toIso8601String(),
            'attendees' => 5,
            'purpose' => 'Uji kegagalan antrean',
        ])->assertCreated();
        $this->assertDatabaseHas('bookings', ['purpose' => 'Uji kegagalan antrean', 'status' => 'pending']);
    }
}
