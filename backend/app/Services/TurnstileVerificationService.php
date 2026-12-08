<?php

namespace App\Services;

use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\Http;

class TurnstileVerificationService
{
    public function verify(string $token, string $expectedAction, ?string $remoteIp = null): ?string
    {
        $secret = config('services.turnstile.secret');

        if (! is_string($secret) || trim($secret) === '') {
            return 'CAPTCHA_UNAVAILABLE';
        }

        try {
            $response = Http::asForm()
                ->connectTimeout(5)
                ->timeout(10)
                ->post('https://challenges.cloudflare.com/turnstile/v0/siteverify', array_filter([
                    'secret' => $secret,
                    'response' => $token,
                    'remoteip' => $remoteIp,
                ], fn (?string $value): bool => $value !== null && $value !== ''));
        } catch (ConnectionException) {
            return 'CAPTCHA_UNAVAILABLE';
        }

        if (! $response->successful()) {
            return 'CAPTCHA_UNAVAILABLE';
        }

        $result = $response->json();

        if (! is_array($result)) {
            return 'CAPTCHA_UNAVAILABLE';
        }

        if (($result['success'] ?? false) !== true) {
            $errorCodes = $result['error-codes'] ?? [];

            if (! is_array($errorCodes)) {
                return 'CAPTCHA_UNAVAILABLE';
            }

            if (array_intersect(['invalid-input-secret', 'missing-input-secret', 'internal-error'], $errorCodes) !== []) {
                return 'CAPTCHA_UNAVAILABLE';
            }

            return 'CAPTCHA_FAILED';
        }

        if (($result['action'] ?? null) !== $expectedAction) {
            return 'CAPTCHA_FAILED';
        }

        $expectedHostnames = config('services.turnstile.hostnames', []);
        if ($expectedHostnames !== [] && ! in_array($result['hostname'] ?? null, $expectedHostnames, true)) {
            return 'CAPTCHA_FAILED';
        }

        return null;
    }
}
