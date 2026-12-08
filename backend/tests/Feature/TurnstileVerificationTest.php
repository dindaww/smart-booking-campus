<?php

namespace Tests\Feature;

use App\Services\TurnstileVerificationService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class TurnstileVerificationTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        config(['services.turnstile.secret' => 'test-secret']);
        config(['services.turnstile.hostnames' => []]);
    }

    public function test_auth_endpoints_reject_missing_captcha_tokens(): void
    {
        Http::preventStrayRequests();

        $this->postJson('/api/v1/auth/login', [
            'email' => 'person@example.test',
            'password' => 'password123',
        ])->assertUnprocessable()->assertJsonPath('code', 'CAPTCHA_FAILED');

        $this->postJson('/api/v1/auth/register', [
            'name' => 'Test Person',
            'email' => 'new-person@example.test',
            'password' => 'Password123',
            'password_confirmation' => 'Password123',
        ])->assertUnprocessable()->assertJsonPath('code', 'CAPTCHA_FAILED');

        $this->postJson('/api/v1/auth/forgot-password', [
            'email' => 'person@example.test',
        ])->assertUnprocessable()->assertJsonPath('code', 'CAPTCHA_FAILED');
    }

    public function test_siteverify_success_requires_the_expected_action(): void
    {
        Http::preventStrayRequests();
        Http::fake([
            'challenges.cloudflare.com/turnstile/v0/siteverify' => Http::response([
                'success' => true,
                'action' => 'login',
                'hostname' => 'localhost',
            ]),
        ]);

        $result = app(TurnstileVerificationService::class)->verify('valid-token', 'login', '127.0.0.1');

        $this->assertNull($result);
        Http::assertSent(fn (Request $request): bool => $request->url() === 'https://challenges.cloudflare.com/turnstile/v0/siteverify'
            && $request['secret'] === 'test-secret'
            && $request['response'] === 'valid-token'
            && $request['remoteip'] === '127.0.0.1'
        );
    }

    public function test_siteverify_rejects_failed_or_wrong_action_tokens(): void
    {
        Http::preventStrayRequests();
        Http::fake([
            'challenges.cloudflare.com/turnstile/v0/siteverify' => Http::sequence()
                ->push(['success' => false, 'error-codes' => ['invalid-input-response']])
                ->push(['success' => true, 'action' => 'register', 'hostname' => 'localhost']),
        ]);

        $service = app(TurnstileVerificationService::class);

        $this->assertSame('CAPTCHA_FAILED', $service->verify('invalid-token', 'login'));
        $this->assertSame('CAPTCHA_FAILED', $service->verify('wrong-action-token', 'login'));
    }

    public function test_siteverify_rejects_hostname_outside_the_configured_allowlist(): void
    {
        config(['services.turnstile.hostnames' => ['booking.example.edu']]);
        Http::preventStrayRequests();
        Http::fake([
            'challenges.cloudflare.com/turnstile/v0/siteverify' => Http::response([
                'success' => true,
                'action' => 'login',
                'hostname' => 'attacker.example.test',
            ]),
        ]);

        $this->assertSame(
            'CAPTCHA_FAILED',
            app(TurnstileVerificationService::class)->verify('valid-token', 'login')
        );
    }

    public function test_invalid_secret_is_reported_as_unavailable(): void
    {
        Http::preventStrayRequests();
        Http::fake([
            'challenges.cloudflare.com/turnstile/v0/siteverify' => Http::response([
                'success' => false,
                'error-codes' => ['invalid-input-secret'],
            ]),
        ]);

        $this->assertSame(
            'CAPTCHA_UNAVAILABLE',
            app(TurnstileVerificationService::class)->verify('token', 'login')
        );
    }

    public function test_siteverify_connection_failure_returns_unavailable(): void
    {
        Http::preventStrayRequests();
        Http::fake([
            'challenges.cloudflare.com/turnstile/v0/siteverify' => Http::failedConnection(),
        ]);

        $this->assertSame(
            'CAPTCHA_UNAVAILABLE',
            app(TurnstileVerificationService::class)->verify('token', 'login')
        );
    }

    public function test_missing_secret_fails_closed_without_contacting_cloudflare(): void
    {
        config(['services.turnstile.secret' => null]);
        Http::preventStrayRequests();

        $this->assertSame(
            'CAPTCHA_UNAVAILABLE',
            app(TurnstileVerificationService::class)->verify('token', 'login')
        );
    }
}
