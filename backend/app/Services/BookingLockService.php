<?php

namespace App\Services;

use App\Models\Booking;
use App\Models\Room;
use Carbon\CarbonInterface;
use Illuminate\Database\QueryException;
use Illuminate\Support\Facades\DB;
use Throwable;

class BookingLockService
{
    /**
     * Eksekusi mutasi okupansi ruangan dengan urutan lock standar:
     * 1. Lock baris Room terlebih dahulu (rooms)
     * 2. Lock baris Booking terkait (bookings)
     * Dilengkapi bounded retry untuk deadlock/lock-wait timeout.
     */
    public function executeRoomScopedMutation(int $roomId, callable $callback, int $maxAttempts = 3): mixed
    {
        $attempt = 0;

        while (true) {
            $attempt++;

            try {
                return DB::transaction(function () use ($roomId, $callback) {
                    $room = Room::whereKey($roomId)
                        ->lockForUpdate()
                        ->firstOrFail();

                    return $callback($room);
                }, 1);
            } catch (QueryException $e) {
                if ($attempt < $maxAttempts && $this->isTransientLockConflict($e)) {
                    usleep(random_int(15_000, 60_000) * $attempt);
                    continue;
                }

                throw $e;
            }
        }
    }

    /**
     * Periksa bentrok jadwal secara atomik (dipanggil setelah baris Room dikunci).
     */
    public function hasOverlappingBooking(
        int $roomId,
        CarbonInterface $startUtc,
        CarbonInterface $endUtc,
        array $statuses,
        ?int $excludeBookingId = null
    ): bool {
        $query = Booking::where('room_id', $roomId)
            ->whereIn('status', $statuses)
            ->where('start_at', '<', $endUtc)
            ->where('end_at', '>', $startUtc)
            ->orderBy('id')
            ->lockForUpdate();

        if ($excludeBookingId !== null) {
            $query->where('id', '!=', $excludeBookingId);
        }

        return $query->exists();
    }

    private function isTransientLockConflict(Throwable $e): bool
    {
        if (! $e instanceof QueryException) {
            return false;
        }

        $sqlState = (string) ($e->errorInfo[0] ?? '');
        $driverCode = (int) ($e->errorInfo[1] ?? 0);
        $message = strtolower($e->getMessage());

        // MySQL deadlock (1213) / lock wait timeout (1205), PostgreSQL serialization/deadlock (40001 / 40P01)
        return in_array($sqlState, ['40001', '40P01'], true)
            || in_array($driverCode, [1205, 1213], true)
            || str_contains($message, 'deadlock')
            || str_contains($message, 'database is locked')
            || str_contains($message, 'lock wait timeout');
    }
}