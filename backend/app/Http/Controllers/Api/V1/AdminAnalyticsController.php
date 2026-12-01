<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Booking;
use App\Models\Room;
use App\Models\User;
use App\Services\BookingPolicyService;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Schema;

class AdminAnalyticsController extends Controller
{
    public function __construct(
        private readonly BookingPolicyService $policyService
    ) {}

    public function summary(Request $request): JsonResponse
    {
        $request->validate([
            'from' => ['nullable', 'date'],
            'to' => ['nullable', 'date'],
        ]);

        $policy = $this->policyService->getPolicy();
        $timezone = $policy['timezone'];

        $toLocal = $request->filled('to')
            ? CarbonImmutable::parse((string) $request->input('to'), $timezone)->endOfDay()
            : CarbonImmutable::now($timezone)->endOfDay();

        $fromLocal = $request->filled('from')
            ? CarbonImmutable::parse((string) $request->input('from'), $timezone)->startOfDay()
            : $toLocal->subDays(29)->startOfDay();

        $fromUtc = $fromLocal->utc();
        $toUtc = $toLocal->utc();

        $bookings = Booking::whereBetween('start_at', [$fromUtc, $toUtc])
            ->get(['id', 'status', 'start_at', 'end_at']);

        $totalBookings = $bookings->count();
        $pendingCount = $bookings->where('status', 'pending')->count();
        $approvedCount = $bookings->where('status', 'approved')->count();
        $rejectedCount = $bookings->where('status', 'rejected')->count();
        $cancelledCount = $bookings->where('status', 'cancelled')->count();

        $totalRooms = Room::count();
        $activeRooms = Room::where('status', 'active')->count();
        $totalUsers = User::count();
        $activeUsers = Schema::hasColumn('users', 'is_active')
            ? User::where('is_active', true)->count()
            : (Schema::hasColumn('users', 'status')
                ? User::where('status', 'active')->count()
                : $totalUsers);

        $daysCount = max(1, (int) $fromLocal->startOfDay()->diffInDays($toLocal->startOfDay()) + 1);
        $operatingHoursPerDay = $policy['operating_hours_per_day'];
        $totalCapacityHours = max(1.0, $activeRooms * $daysCount * $operatingHoursPerDay);

        $bookedMinutes = $bookings->where('status', 'approved')->sum(function (Booking $b): int {
            return max(0, $b->start_at->diffInMinutes($b->end_at));
        });

        $utilizationRate = round(min(100.0, (($bookedMinutes / 60) / $totalCapacityHours) * 100), 2);

        return response()->json([
            'data' => [
                'timezone' => $timezone,
                'operating_hours' => [
                    'open_time' => $policy['open_time'],
                    'close_time' => $policy['close_time'],
                    'hours_per_day' => $operatingHoursPerDay,
                ],
                'period' => [
                    'from' => $fromLocal->toDateString(),
                    'to' => $toLocal->toDateString(),
                    'days' => $daysCount,
                ],
                'bookings' => [
                    'total' => $totalBookings,
                    'pending' => $pendingCount,
                    'approved' => $approvedCount,
                    'rejected' => $rejectedCount,
                    'cancelled' => $cancelledCount,
                ],
                'rooms' => [
                    'total' => $totalRooms,
                    'active' => $activeRooms,
                    'utilization_rate' => $utilizationRate,
                ],
                'users' => [
                    'total' => $totalUsers,
                    'active' => $activeUsers,
                ],
                'totals' => [
                    'bookings' => $totalBookings,
                    'pending' => $pendingCount,
                    'approved' => $approvedCount,
                    'rejected' => $rejectedCount,
                    'cancelled' => $cancelledCount,
                    'total_rooms' => $totalRooms,
                    'active_rooms' => $activeRooms,
                ],
                'utilization_rate' => $utilizationRate,
            ],
            'meta' => [
                'timezone' => $timezone,
                'from' => $fromLocal->toDateString(),
                'to' => $toLocal->toDateString(),
                'operating_hours_per_day' => $operatingHoursPerDay,
            ],
        ]);
    }

    public function rooms(Request $request): JsonResponse
    {
        $request->validate([
            'from' => ['nullable', 'date'],
            'to' => ['nullable', 'date'],
        ]);

        $policy = $this->policyService->getPolicy();
        $timezone = $policy['timezone'];

        $toLocal = $request->filled('to')
            ? CarbonImmutable::parse((string) $request->input('to'), $timezone)->endOfDay()
            : CarbonImmutable::now($timezone)->endOfDay();

        $fromLocal = $request->filled('from')
            ? CarbonImmutable::parse((string) $request->input('from'), $timezone)->startOfDay()
            : $toLocal->subDays(29)->startOfDay();

        $fromUtc = $fromLocal->utc();
        $toUtc = $toLocal->utc();

        $daysCount = max(1, (int) $fromLocal->startOfDay()->diffInDays($toLocal->startOfDay()) + 1);
        $availableHoursPerRoom = max(1.0, $daysCount * $policy['operating_hours_per_day']);

        $rooms = Room::with([
            'bookings' => function ($query) use ($fromUtc, $toUtc) {
                $query->whereBetween('start_at', [$fromUtc, $toUtc]);
            },
        ])->orderBy('building')->orderBy('name')->get();

        $rows = $rooms->map(function (Room $room) use ($availableHoursPerRoom): array {
            $approvedBookings = $room->bookings->where('status', 'approved');
            $bookedMinutes = $approvedBookings->sum(fn (Booking $b) => max(0, $b->start_at->diffInMinutes($b->end_at)));
            $bookedHours = round($bookedMinutes / 60, 2);

            return [
                'room_id' => $room->id,
                'code' => $room->code,
                'name' => $room->name,
                'building' => $room->building,
                'status' => $room->status,
                'total_bookings' => $room->bookings->count(),
                'approved_bookings' => $approvedBookings->count(),
                'booked_hours' => $bookedHours,
                'available_hours' => $availableHoursPerRoom,
                'utilization_rate' => round(min(100.0, ($bookedHours / $availableHoursPerRoom) * 100), 2),
            ];
        })->values();

        return response()->json([
            'data' => $rows,
            'meta' => [
                'timezone' => $timezone,
                'from' => $fromLocal->toDateString(),
                'to' => $toLocal->toDateString(),
                'operating_hours_per_day' => $policy['operating_hours_per_day'],
            ],
        ]);
    }
}