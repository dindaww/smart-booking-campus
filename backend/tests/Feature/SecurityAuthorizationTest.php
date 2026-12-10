<?php

namespace Tests\Feature;

use App\Models\Notification as UserNotification;
use App\Models\Role;
use App\Models\User;
use App\Models\Room;
use App\Models\Booking;
use App\Models\BookingDocument;
use Illuminate\Support\Facades\DB;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Route;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class SecurityAuthorizationTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed();
    }

    public function test_admin_routes_require_authentication_and_admin_role(): void
    {
        $user = User::where('email', 'mahasiswa@student.undiksha.ac.id')->firstOrFail();
        $admin = User::whereHas('roles', fn ($query) => $query->where('name', 'admin'))->firstOrFail();
        $room = Room::firstOrFail();
        $booking = Booking::firstOrCreate(['public_ref' => 'SECURITY-MATRIX'], [
            'user_id' => $user->id, 'room_id' => $room->id,
            'start_at' => now()->addDays(5), 'end_at' => now()->addDays(5)->addHour(),
            'attendees' => 5, 'purpose' => 'Matrix', 'status' => 'pending',
        ]);
        $document = BookingDocument::firstOrCreate(['booking_id' => $booking->id, 'original_name' => 'matrix.pdf'], [
            'uploaded_by' => $user->id, 'disk' => 'local', 'storage_path' => 'missing/matrix.pdf',
            'mime_type' => 'application/pdf', 'size_bytes' => 1,
        ]);
        $routes = collect(Route::getRoutes())->filter(fn ($route) => str_contains('/'.$route->uri(), '/api/v1/admin/'));
        $this->assertNotEmpty($routes);

        foreach ($routes as $route) {
            $uri = '/'.preg_replace_callback('/\{([^}]+)\}/', function (array $match) use ($user, $room, $booking, $document) {
                return match ($match[1]) {
                    'room' => $room->id,
                    'booking' => $booking->id,
                    'document' => $document->id,
                    'user' => $user->id,
                    'facility' => DB::table('facilities')->value('id') ?? 1,
                    default => 1,
                };
            }, $route->uri());
            $method = collect($route->methods())->first(fn ($method) => ! in_array($method, ['HEAD', 'OPTIONS'], true));
            $this->call($method, $uri, [], [], [], ['HTTP_ACCEPT' => 'application/json'])->assertUnauthorized();

            Sanctum::actingAs($user);
            $response = $this->call($method, $uri);
            $this->assertSame(403, $response->getStatusCode(), "Regular user response for {$method} {$uri}");
            Auth::forgetGuards();

            Sanctum::actingAs($admin);
            $response = $this->call($method, $uri);
            $this->assertNotContains($response->getStatusCode(), [401, 403], "{$method} {$uri} rejected an admin");
            Auth::forgetGuards();
        }
    }

    public function test_user_cannot_mark_another_users_notification_read(): void
    {
        $users = User::where('email', '!=', 'mahasiswa@student.undiksha.ac.id')->limit(1)->get();
        $owner = $users->first() ?? User::factory()->create();
        $intruder = User::where('email', 'mahasiswa@student.undiksha.ac.id')->firstOrFail();
        $notification = UserNotification::create([
            'user_id' => $owner->id,
            'type' => 'booking_submitted',
            'title' => 'Test',
            'body' => 'Test',
            'data' => [],
        ]);

        Sanctum::actingAs($intruder);
        $this->postJson("/api/v1/notifications/{$notification->id}/read")->assertNotFound();
        $this->assertNull($notification->fresh()->read_at);
    }

    public function test_user_cannot_view_cancel_or_read_documents_for_another_users_booking(): void
    {
        $owner = User::where('email', 'admin@undiksha.ac.id')->firstOrFail();
        $intruder = User::where('email', 'mahasiswa@student.undiksha.ac.id')->firstOrFail();
        $room = Room::firstOrFail();
        $booking = Booking::create([
            'public_ref' => 'IDOR-'.uniqid(), 'user_id' => $owner->id, 'room_id' => $room->id,
            'start_at' => now()->addDays(5), 'end_at' => now()->addDays(5)->addHour(),
            'attendees' => 5, 'purpose' => 'IDOR', 'status' => 'pending',
        ]);
        $document = BookingDocument::create([
            'booking_id' => $booking->id, 'uploaded_by' => $owner->id, 'disk' => 'local',
            'storage_path' => 'private/missing.pdf', 'original_name' => 'proof.pdf',
            'mime_type' => 'application/pdf', 'size_bytes' => 1,
        ]);

        Sanctum::actingAs($intruder);
        $this->getJson("/api/v1/bookings/{$booking->id}")->assertForbidden();
        $this->postJson("/api/v1/bookings/{$booking->id}/cancel")->assertForbidden();
        $this->get("/api/v1/bookings/{$booking->id}/documents/{$document->id}/preview")->assertForbidden();
        $this->get("/api/v1/bookings/{$booking->id}/documents/{$document->id}/download")->assertForbidden();
        $this->assertSame('pending', $booking->fresh()->status);
    }

    public function test_last_active_admin_cannot_be_deactivated_or_demoted(): void
    {
        $admin = User::where('email', 'admin@undiksha.ac.id')->firstOrFail();
        Sanctum::actingAs($admin);

        $this->patchJson("/api/v1/admin/users/{$admin->id}/status", ['status' => 'suspended'])
            ->assertStatus(422)->assertJsonPath('code', 'SELF_DEACTIVATION_FORBIDDEN');
        $this->patchJson("/api/v1/admin/users/{$admin->id}/roles", ['roles' => ['user']])
            ->assertStatus(422)->assertJsonPath('code', 'SELF_DEMOTION_FORBIDDEN');
        $this->assertTrue($admin->fresh()->hasRole('admin'));
        $this->assertSame('active', $admin->fresh()->status);
    }

    public function test_admin_can_suspend_users_and_filter_with_search_and_pagination(): void
    {
        $admin = User::where('email', 'admin@undiksha.ac.id')->firstOrFail();
        $target = User::factory()->create([
            'name' => 'Status Filter Candidate One',
            'email' => 'status-candidate-one@example.test',
        ]);
        $target->forceFill(['status' => 'active'])->save();
        $secondCandidate = User::factory()->create([
            'name' => 'Status Filter Candidate Two',
            'email' => 'status-candidate-two@example.test',
        ]);
        $secondCandidate->forceFill(['status' => 'suspended'])->save();
        $thirdCandidate = User::factory()->create([
            'name' => 'Status Filter Candidate Three',
            'email' => 'status-candidate-three@example.test',
        ]);
        $thirdCandidate->forceFill(['status' => 'suspended'])->save();

        Sanctum::actingAs($admin);

        $this->patchJson("/api/v1/admin/users/{$target->id}/status", ['status' => 'suspended'])
            ->assertOk()
            ->assertJsonPath('data.status', 'suspended')
            ->assertJsonPath('data.is_active', false);

        $this->assertDatabaseHas('users', [
            'id' => $target->id,
            'status' => 'suspended',
        ]);

        $this->getJson('/api/v1/admin/users?q=Status%20Filter%20Candidate&status=suspended&per_page=1&page=2')
            ->assertOk()
            ->assertJsonPath('meta.total', 3)
            ->assertJsonPath('meta.per_page', 1)
            ->assertJsonPath('meta.current_page', 2)
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.status', 'suspended');

        $this->getJson('/api/v1/admin/users?status=active')
            ->assertOk()
            ->assertJsonPath('meta.total', User::where('status', 'active')->count());

        $this->getJson('/api/v1/admin/users?status=inactive')
            ->assertUnprocessable()
            ->assertJsonValidationErrors('status');
    }

    public function test_suspended_account_login_returns_account_inactive_code(): void
    {
        config([
            'services.turnstile.secret' => 'test-secret',
            'services.turnstile.hostnames' => [],
        ]);
        Http::fake([
            'challenges.cloudflare.com/turnstile/v0/siteverify' => Http::response([
                'success' => true,
                'action' => 'login',
                'hostname' => 'localhost',
            ]),
        ]);

        $suspendedUser = User::factory()->create([
            'email' => 'suspended-login@example.test',
            'password' => 'TestPassword123',
        ]);
        $suspendedUser->forceFill(['status' => 'suspended'])->save();

        $this->postJson('/api/v1/auth/login', [
            'email' => $suspendedUser->email,
            'password' => 'TestPassword123',
            'captcha_token' => 'valid-test-token',
        ])->assertForbidden()
            ->assertJsonPath('code', 'ACCOUNT_INACTIVE')
            ->assertJsonPath('message', 'Your account has been suspended. Please contact the administrator.');
    }

    public function test_failed_login_attempts_are_rate_limited_by_email_and_ip(): void
    {
        $email = 'throttle-test@example.test';
        RateLimiter::clear(strtolower($email).'|127.0.0.1');
        RateLimiter::clear('127.0.0.1');
        Http::fake([
            'challenges.cloudflare.com/turnstile/v0/siteverify' => Http::response([
                'success' => true,
                'action' => 'login',
                'hostname' => 'localhost',
            ]),
        ]);

        for ($attempt = 1; $attempt <= 10; $attempt++) {
            $this->postJson('/api/v1/auth/login', [
                'email' => $email,
                'password' => 'incorrect',
                'captcha_token' => 'valid-test-token',
            ])->assertUnauthorized();
        }
        $this->postJson('/api/v1/auth/login', [
            'email' => $email,
            'password' => 'incorrect',
            'captcha_token' => 'valid-test-token',
        ])->assertTooManyRequests();
    }

    public function test_booking_uploads_reject_large_spoofed_and_wrong_extension_files(): void
    {
        $student = User::where('email', 'mahasiswa@student.undiksha.ac.id')->firstOrFail();
        $room = Room::firstOrFail();
        Sanctum::actingAs($student);
        $start = now('Asia/Makassar')->addDays(6)->setTime(10, 0);
        $base = [
            'room_id' => $room->id, 'start_at' => $start->toIso8601String(),
            'end_at' => $start->copy()->addHour()->toIso8601String(), 'attendees' => 5, 'purpose' => 'Upload test',
        ];

        $this->post('/api/v1/bookings', $base + ['requirement_file' => UploadedFile::fake()->create('large.pdf', 6000, 'application/pdf')])
            ->assertStatus(422)->assertJsonValidationErrors('requirement_file');

        Storage::fake('local');
        $temporaryPath = tempnam(sys_get_temp_dir(), 'security-upload-');
        try {
            file_put_contents($temporaryPath, '<?php echo 1;');
            $spoofedPdf = new UploadedFile(
                $temporaryPath,
                'spoof.pdf',
                'application/pdf',
                UPLOAD_ERR_OK,
                true
            );

            $this->assertSame('text/x-php', $spoofedPdf->getMimeType());
            $this->post('/api/v1/bookings', $base + ['requirement_file' => $spoofedPdf])
                ->assertStatus(422)->assertJsonValidationErrors('requirement_file');
        } finally {
            if (is_file($temporaryPath)) {
                unlink($temporaryPath);
            }
        }

        $this->post('/api/v1/bookings', $base + ['requirement_file' => UploadedFile::fake()->create('wrong.exe', 20, 'application/octet-stream')])
            ->assertStatus(422)->assertJsonValidationErrors('requirement_file');
    }

    public function test_accepted_uploads_use_uuid_names_and_strip_path_from_original_name(): void
    {
        Storage::fake('local');
        $student = User::where('email', 'mahasiswa@student.undiksha.ac.id')->firstOrFail();
        Sanctum::actingAs($student);
        $start = now('Asia/Makassar')->addDays(7)->setTime(10, 0);
        $file = UploadedFile::fake()->createWithContent('../unsafe.pdf', "%PDF-1.4\nvalid test document\n%%EOF");
        $response = $this->post('/api/v1/bookings', [
            'room_id' => Room::firstOrFail()->id, 'start_at' => $start->toIso8601String(),
            'end_at' => $start->copy()->addHour()->toIso8601String(), 'attendees' => 5,
            'purpose' => 'Path traversal name', 'requirement_file' => $file,
        ])->assertCreated();

        $document = \App\Models\BookingDocument::where('booking_id', $response->json('data.id'))->firstOrFail();
        $this->assertMatchesRegularExpression('/^booking-documents\/\d+\/[0-9a-f-]{36}\.pdf$/', $document->storage_path);
        $this->assertSame('unsafe.pdf', $document->original_name);
    }

    public function test_inactive_user_receives_account_inactive_response(): void
    {
        $user = User::where('email', 'mahasiswa@student.undiksha.ac.id')->firstOrFail();
        $user->forceFill(['status' => 'suspended'])->save();
        Sanctum::actingAs($user);

        $this->getJson('/api/v1/auth/me')
            ->assertForbidden()
            ->assertJsonPath('code', 'ACCOUNT_INACTIVE')
            ->assertJsonPath('message', 'Your account has been suspended. Please contact the administrator.');
    }

    public function test_public_catalog_and_policy_do_not_expose_internal_fields(): void
    {
        $policy = $this->getJson('/api/v1/booking-policy')->assertOk()->json();
        $rooms = $this->getJson('/api/v1/rooms')->assertOk()->json();
        $json = json_encode([$policy, $rooms]);

        foreach (['password', 'remember_token', 'api_key', 'secret', 'storage_path'] as $forbidden) {
            $this->assertStringNotContainsString($forbidden, strtolower($json));
        }
    }
}
