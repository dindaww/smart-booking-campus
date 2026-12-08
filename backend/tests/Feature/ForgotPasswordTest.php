<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Auth\Notifications\ResetPassword;
use Illuminate\Contracts\Notifications\Dispatcher;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Password;
use Illuminate\Testing\TestResponse;
use Mockery;
use RuntimeException;
use Tests\TestCase;

class ForgotPasswordTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        config([
            'app.frontend_url' => 'https://campus.example.test/',
            'services.turnstile.secret' => 'test-secret',
            'services.turnstile.hostnames' => [],
        ]);
    }

    public function test_reset_notification_uses_frontend_url_and_account_email(): void
    {
        $user = User::factory()->create(['email' => 'reset+student@example.test']);
        Notification::fake();
        $this->fakeSuccessfulTurnstile();

        $this->requestReset($user->email)
            ->assertOk()
            ->assertExactJson([
                'message' => 'If your email is registered, a password reset link has been sent.',
            ]);

        Notification::assertSentToTimes($user, ResetPassword::class, 1);
        $notification = Notification::sent($user, ResetPassword::class)->sole();
        $resetUrl = $notification->toMail($user)->actionUrl;
        $urlParts = parse_url($resetUrl);
        parse_str($urlParts['query'] ?? '', $query);

        $this->assertSame('https', $urlParts['scheme']);
        $this->assertSame('campus.example.test', $urlParts['host']);
        $this->assertSame('/reset-password', $urlParts['path']);
        $this->assertTrue(hash_equals($notification->token, $query['token'] ?? ''));
        $this->assertSame($user->email, $query['email'] ?? null);
        $this->assertStringContainsString('email=reset%2Bstudent%40example.test', $resetUrl);
    }

    public function test_registered_and_unregistered_emails_receive_the_same_response(): void
    {
        $user = User::factory()->create();
        Notification::fake();
        $this->fakeSuccessfulTurnstile();

        $registeredResponse = $this->requestReset($user->email);
        $unregisteredResponse = $this->requestReset('not-registered@example.test');

        $expectedResponse = [
            'message' => 'If your email is registered, a password reset link has been sent.',
        ];

        $registeredResponse->assertOk()->assertExactJson($expectedResponse);
        $unregisteredResponse->assertOk()->assertExactJson($expectedResponse);
        Notification::assertSentToTimes($user, ResetPassword::class, 1);
        Notification::assertCount(1);
    }

    public function test_notification_failure_keeps_the_generic_response_and_logs_safe_exception_context(): void
    {
        $user = User::factory()->create();
        $dispatcher = Mockery::mock(Dispatcher::class);
        $dispatcher->shouldReceive('send')
            ->once()
            ->andThrow(new RuntimeException('Sensitive mail transport details'));
        $this->app->instance(Dispatcher::class, $dispatcher);
        Log::spy();
        $this->fakeSuccessfulTurnstile();

        $this->requestReset($user->email)
            ->assertOk()
            ->assertExactJson([
                'message' => 'If your email is registered, a password reset link has been sent.',
            ]);

        Log::shouldHaveReceived('warning')
            ->once()
            ->withArgs(static fn (string $message, array $context): bool =>
                $message === 'Password reset request processing failed.'
                && $context['exception_class'] === RuntimeException::class
                && $context['exception_file'] === 'ForgotPasswordTest.php'
                && is_int($context['exception_line'])
                && array_keys($context) === ['exception_class', 'exception_file', 'exception_line']
            );
    }

    public function test_valid_token_resets_password(): void
    {
        $user = User::factory()->create();
        $token = Password::broker()->createToken($user);

        $this->postJson('/api/v1/auth/reset-password', [
            'token' => $token,
            'email' => $user->email,
            'password' => 'CampusPassword2026',
            'password_confirmation' => 'CampusPassword2026',
        ])->assertOk()
            ->assertJsonPath('message', 'Password has been reset successfully.');

        $this->assertTrue(Hash::check('CampusPassword2026', $user->fresh()->password));
        $this->assertDatabaseMissing('password_reset_tokens', ['email' => $user->email]);
    }

    public function test_invalid_and_expired_tokens_are_rejected(): void
    {
        $user = User::factory()->create();
        $this->submitPasswordReset($user, 'invalid-token')
            ->assertUnprocessable()
            ->assertJsonPath('code', 'INVALID_RESET_TOKEN');

        $expiredUser = User::factory()->create();
        $expiredToken = Password::broker()->createToken($expiredUser);
        DB::table('password_reset_tokens')
            ->where('email', $expiredUser->email)
            ->update(['created_at' => now()->subMinutes(config('auth.passwords.users.expire') + 1)]);

        $this->submitPasswordReset($expiredUser, $expiredToken)
            ->assertUnprocessable()
            ->assertJsonPath('code', 'INVALID_RESET_TOKEN');
    }

    public function test_password_confirmation_mismatch_is_rejected(): void
    {
        $user = User::factory()->create();
        $token = Password::broker()->createToken($user);

        $this->postJson('/api/v1/auth/reset-password', [
            'token' => $token,
            'email' => $user->email,
            'password' => 'CampusPassword2026',
            'password_confirmation' => 'DifferentPassword2026',
        ])->assertUnprocessable()
            ->assertJsonValidationErrors('password');

        $this->assertDatabaseHas('password_reset_tokens', ['email' => $user->email]);
    }

    private function fakeSuccessfulTurnstile(): void
    {
        Http::preventStrayRequests();
        Http::fake([
            'challenges.cloudflare.com/turnstile/v0/siteverify' => Http::response([
                'success' => true,
                'action' => 'forgot_password',
                'hostname' => 'localhost',
            ]),
        ]);
    }

    private function requestReset(string $email): TestResponse
    {
        return $this->postJson('/api/v1/auth/forgot-password', [
            'email' => $email,
            'captcha_token' => 'test-captcha-token',
        ]);
    }

    private function submitPasswordReset(User $user, string $token): TestResponse
    {
        return $this->postJson('/api/v1/auth/reset-password', [
            'token' => $token,
            'email' => $user->email,
            'password' => 'CampusPassword2026',
            'password_confirmation' => 'CampusPassword2026',
        ]);
    }
}
