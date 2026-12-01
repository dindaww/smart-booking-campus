<?php

namespace App\Services;

use App\Models\SystemSetting;
use Carbon\CarbonImmutable;
use Carbon\CarbonInterface;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Schema;
use Illuminate\Validation\ValidationException;

class BookingPolicyService
{
    public const CACHE_KEY = 'system_setting:booking_policy';

    public function getPolicy(): array
    {
        $raw = Cache::remember(self::CACHE_KEY, 60, function () {
            $setting = SystemSetting::where('key', 'booking_policy')->first();

            if (! $setting) {
                return [];
            }

            $value = $setting->value;

            if (is_string($value)) {
                $decoded = json_decode($value, true);

                return is_array($decoded) ? $decoded : [];
            }

            return is_array($value) ? $value : [];
        });

        $timezone = $this->resolveValidTimezone($raw['timezone'] ?? 'Asia/Makassar');
        $openTime = $this->normalizeTimeString($raw['open_time'] ?? '07:00', '07:00');
        $closeTime = $this->normalizeTimeString($raw['close_time'] ?? '21:00', '21:00');

        return [
            'timezone' => $timezone,
            'open_time' => $openTime,
            'close_time' => $closeTime,
            'operating_hours_per_day' => $this->computeOperatingHoursPerDay($openTime, $closeTime),
            'pending_holds_slot' => (bool) ($raw['pending_holds_slot'] ?? true),
            'allow_overnight' => (bool) ($raw['allow_overnight'] ?? false),
            'min_duration_minutes' => max(15, (int) ($raw['min_duration_minutes'] ?? 30)),
            'max_duration_minutes' => max(30, (int) ($raw['max_duration_minutes'] ?? 480)),
        ];
    }

    public function updatePolicy(array $attributes, ?int $updatedBy = null): array
    {
        $current = $this->getPolicy();
        $merged = array_merge($current, array_intersect_key($attributes, $current));
        $merged['timezone'] = $this->resolveValidTimezone($merged['timezone']);
        $merged['open_time'] = $this->normalizeTimeString($merged['open_time'], '07:00');
        $merged['close_time'] = $this->normalizeTimeString($merged['close_time'], '21:00');
        $merged['operating_hours_per_day'] = $this->computeOperatingHoursPerDay(
            $merged['open_time'],
            $merged['close_time']
        );

        $payload = ['value' => $merged];
        if (Schema::hasColumn('system_settings', 'updated_by')) {
            $payload['updated_by'] = $updatedBy;
        }

        SystemSetting::updateOrCreate(
            ['key' => 'booking_policy'],
            $payload
        );

        Cache::forget(self::CACHE_KEY);

        return $this->getPolicy();
    }

    public function getTimezone(): string
    {
        return $this->getPolicy()['timezone'];
    }

    public function getOperatingHours(): array
    {
        $policy = $this->getPolicy();

        return [
            'open_time' => $policy['open_time'],
            'close_time' => $policy['close_time'],
        ];
    }

    public function getOperatingHoursPerDay(): float
    {
        return (float) $this->getPolicy()['operating_hours_per_day'];
    }

    public function getBlockingStatuses(): array
    {
        return $this->getPolicy()['pending_holds_slot']
            ? ['pending', 'approved']
            : ['approved'];
    }

    /**
     * Konversi batas tanggal kalender kampus (YYYY-MM-DD) inklusif ke UTC secara presisi:
     * from 00:00:00 waktu kampus -> UTC, to 23:59:59 waktu kampus -> UTC.
     *
     * @return array{0: CarbonImmutable, 1: CarbonImmutable}
     */
    public function campusDateRangeToUtc(string $fromDate, string $toDate): array
    {
        $timezone = $this->getTimezone();

        $startUtc = CarbonImmutable::createFromFormat('Y-m-d H:i:s', "{$fromDate} 00:00:00", $timezone)->utc();
        $endUtc = CarbonImmutable::createFromFormat('Y-m-d H:i:s', "{$toDate} 23:59:59", $timezone)
            ->endOfSecond()
            ->utc();

        return [$startUtc, $endUtc];
    }

    /**
     * Parse input filter tanggal (date-only YYYY-MM-DD dalam timezone kampus atau ISO-8601 penuh) ke UTC.
     */
    public function parseFilterBoundaryToUtc(string $value, bool $isEndOfDay = false): CarbonImmutable
    {
        $timezone = $this->getTimezone();

        if (preg_match('/^\d{4}-\d{2}-\d{2}$/', trim($value)) === 1) {
            $local = CarbonImmutable::createFromFormat('Y-m-d', trim($value), $timezone);
            $bounded = $isEndOfDay ? $local->endOfDay() : $local->startOfDay();

            return $bounded->utc();
        }

        return CarbonImmutable::parse($value)->utc();
    }

    /**
     * Validasi interval pemesanan terhadap jam operasional, aturan overnight, dan durasi kebijakan kampus.
     *
     * @throws ValidationException
     */
    public function validateBookingInterval(CarbonInterface $startUtc, CarbonInterface $endUtc): void
    {
        $policy = $this->getPolicy();
        $tz = $policy['timezone'];

        $startLocal = CarbonImmutable::instance($startUtc)->setTimezone($tz);
        $endLocal = CarbonImmutable::instance($endUtc)->setTimezone($tz);
        $nowLocal = CarbonImmutable::now($tz);

        $errors = [];

        if ($startLocal->lte($nowLocal)) {
            $errors['start_at'][] = 'Waktu mulai pemesanan harus berada di masa mendatang.';
        }

        if ($endLocal->lte($startLocal)) {
            $errors['end_at'][] = 'Waktu selesai harus lebih akhir dari waktu mulai.';
        }

        $durationMinutes = $startLocal->diffInMinutes($endLocal);
        if ($durationMinutes < $policy['min_duration_minutes']) {
            $errors['end_at'][] = "Durasi pemesanan minimal {$policy['min_duration_minutes']} menit.";
        }

        if ($durationMinutes > $policy['max_duration_minutes']) {
            $errors['end_at'][] = "Durasi pemesanan maksimal {$policy['max_duration_minutes']} menit.";
        }

        if (! $policy['allow_overnight'] && $startLocal->toDateString() !== $endLocal->toDateString()) {
            $errors['end_at'][] = "Pemesanan lintas hari (overnight) tidak diizinkan oleh kebijakan kampus ({$tz}).";
        }

        $openBoundary = CarbonImmutable::parse($startLocal->toDateString() . ' ' . $policy['open_time'] . ':00', $tz);
        $closeDate = $policy['allow_overnight'] ? $endLocal->toDateString() : $startLocal->toDateString();
        $closeBoundary = CarbonImmutable::parse($closeDate . ' ' . $policy['close_time'] . ':00', $tz);

        if ($startLocal->lt($openBoundary)) {
            $errors['start_at'][] = "Waktu mulai tidak boleh lebih awal dari jam buka kampus ({$policy['open_time']} {$tz}).";
        }

        if ($endLocal->gt($closeBoundary)) {
            $errors['end_at'][] = "Waktu selesai tidak boleh melewati jam tutup kampus ({$policy['close_time']} {$tz}).";
        }

        if ($errors !== []) {
            throw ValidationException::withMessages($errors);
        }
    }

    private function resolveValidTimezone(mixed $timezone): string
    {
        if (is_string($timezone) && in_array($timezone, timezone_identifiers_list(), true)) {
            return $timezone;
        }

        return 'Asia/Makassar';
    }

    private function normalizeTimeString(mixed $time, string $fallback): string
    {
        if (is_string($time) && preg_match('/^([01]\d|2[0-3]):([0-5]\d)$/', trim($time)) === 1) {
            return trim($time);
        }

        return $fallback;
    }

    private function computeOperatingHoursPerDay(string $openTime, string $closeTime): float
    {
        [$openH, $openM] = array_map('intval', explode(':', $openTime));
        [$closeH, $closeM] = array_map('intval', explode(':', $closeTime));

        $minutes = (($closeH * 60) + $closeM) - (($openH * 60) + $openM);

        return $minutes > 0 ? round($minutes / 60, 2) : 14.0;
    }
}