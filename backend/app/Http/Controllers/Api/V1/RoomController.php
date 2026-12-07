<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Room\RoomScheduleRequest;
use App\Http\Requests\Room\StoreRoomRequest;
use App\Http\Requests\Room\UpdateRoomRequest;
use App\Models\ActivityLog;
use App\Models\Room;
use App\Services\BookingPolicyService;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Throwable;

class RoomController extends Controller
{
    public function __construct(
        private readonly BookingPolicyService $policyService
    ) {}

    /**
     * GET /api/v1/rooms (Katalog publik: hanya menampilkan ruangan aktif)
     */
    public function index(Request $request): JsonResponse
    {
        $query = Room::with(['category:id,name,slug', 'facilities:id,name'])
            ->where('status', 'active');

        if ($request->filled('q')) {
            $term = trim((string) $request->input('q'));
            $query->where(function ($q) use ($term) {
                $q->where('name', 'like', "%{$term}%")
                    ->orWhere('code', 'like', "%{$term}%")
                    ->orWhere('building', 'like', "%{$term}%");
            });
        }

        if ($request->filled('building')) {
            $query->where('building', (string) $request->input('building'));
        }

        if ($request->filled('category_id')) {
            $query->where('category_id', (int) $request->input('category_id'));
        }

        if ($request->filled('min_capacity')) {
            $query->where('capacity', '>=', (int) $request->input('min_capacity'));
        }

        if ($request->filled('facility_ids')) {
            $facilityIds = array_filter(
                array_map('intval', is_array($request->input('facility_ids'))
                    ? $request->input('facility_ids')
                    : explode(',', (string) $request->input('facility_ids')))
            );

            foreach ($facilityIds as $facilityId) {
                $query->whereHas('facilities', fn ($q) => $q->where('facilities.id', $facilityId));
            }
        }

        $perPage = min(max((int) $request->input('per_page', 12), 1), 100);
        $paginator = $query->orderBy('building')->orderBy('name')->paginate($perPage);

        return response()->json([
            'data' => collect($paginator->items())->map(fn (Room $room) => $this->formatRoom($room))->values(),
            'meta' => [
                'current_page' => $paginator->currentPage(),
                'last_page' => $paginator->lastPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
            ],
        ]);
    }

    /**
     * GET /api/v1/admin/rooms (Inventaris lengkap seluruh status untuk Admin)
     */
    public function adminIndex(Request $request): JsonResponse
    {
        $query = Room::with(['category:id,name,slug', 'facilities:id,name']);

        if ($request->filled('q')) {
            $term = trim((string) $request->input('q'));
            $query->where(function ($q) use ($term) {
                $q->where('name', 'like', "%{$term}%")
                    ->orWhere('code', 'like', "%{$term}%")
                    ->orWhere('building', 'like', "%{$term}%")
                    ->orWhere('floor', 'like', "%{$term}%");
            });
        }

        $status = (string) $request->input('status', '');
        if ($status !== '' && $status !== 'all') {
            $query->where('status', $status);
        }

        if ($request->filled('category_id')) {
            $query->where('category_id', (int) $request->input('category_id'));
        }

        $perPage = min(max((int) $request->input('per_page', 10), 1), 100);
        $paginator = $query->orderByDesc('updated_at')->orderBy('name')->paginate($perPage);

        return response()->json([
            'data' => collect($paginator->items())->map(fn (Room $room) => $this->formatRoom($room))->values(),
            'meta' => [
                'current_page' => $paginator->currentPage(),
                'last_page' => $paginator->lastPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
            ],
        ]);
    }

    /**
     * GET /api/v1/rooms/schedule?from=YYYY-MM-DD&to=YYYY-MM-DD
     * Kalender bulanan & jadwal harian berbasis timezone kampus dengan privasi ketat (tanpa PII).
     */
    public function schedule(RoomScheduleRequest $request): JsonResponse
    {
        $from = (string) $request->validated('from');
        $to = (string) $request->validated('to');

        $policy = $this->policyService->getPolicy();
        [$rangeStartUtc, $rangeEndUtc] = $this->policyService->campusDateRangeToUtc($from, $to);

        $rooms = Room::query()
            ->select(['id', 'name', 'building', 'floor', 'capacity', 'status'])
            ->where('status', 'active')
            ->with([
                'bookings' => function ($query) use ($rangeStartUtc, $rangeEndUtc) {
                    $query->select(['id', 'room_id', 'start_at', 'end_at', 'status'])
                        ->whereIn('status', ['pending', 'approved'])
                        ->where('start_at', '<=', $rangeEndUtc)
                        ->where('end_at', '>', $rangeStartUtc)
                        ->orderBy('start_at');
                },
            ])
            ->orderBy('building')
            ->orderBy('floor')
            ->orderBy('name')
            ->get();

        $formattedRooms = $rooms->map(function (Room $room): array {
            return [
                'id' => $room->id,
                'name' => $room->name,
                'building' => $room->building,
                'floor' => (string) $room->floor,
                'capacity' => (int) $room->capacity,
                'status' => $room->status,
                'bookings' => $room->bookings->map(function ($booking): array {
                    return [
                        'start_at' => $booking->start_at->utc()->toISOString(),
                        'end_at' => $booking->end_at->utc()->toISOString(),
                        'status' => $booking->status,
                    ];
                })->values()->all(),
            ];
        })->values()->all();

        return response()->json([
            'data' => [
                'timezone' => $policy['timezone'],
                'range' => [
                    'from' => $from,
                    'to' => $to,
                ],
                'operating_hours' => [
                    'open_time' => $policy['open_time'],
                    'close_time' => $policy['close_time'],
                ],
                'rooms' => $formattedRooms,
            ],
        ]);
    }

    public function show(Room $room): JsonResponse
    {
        $room->load(['category:id,name,slug', 'facilities:id,name']);

        return response()->json([
            'data' => $this->formatRoom($room),
        ]);
    }

    /**
     * GET /api/v1/rooms/{room}/availability
     */
    public function availability(Request $request, Room $room): JsonResponse
    {
        $policy = $this->policyService->getPolicy();
        $timezone = $policy['timezone'];

        if ($request->filled('date')) {
            $request->validate(['date' => ['date_format:Y-m-d']]);
            [$startUtc, $endUtc] = $this->policyService->campusDateRangeToUtc(
                (string) $request->input('date'),
                (string) $request->input('date')
            );
        } else {
            $request->validate([
                'start_at' => ['required', 'date'],
                'end_at' => ['required', 'date', 'after:start_at'],
            ]);
            $startUtc = CarbonImmutable::parse((string) $request->input('start_at'))->utc();
            $endUtc = CarbonImmutable::parse((string) $request->input('end_at'))->utc();
        }

        $blockingStatuses = $this->policyService->getBlockingStatuses();

        $bookedSlots = $room->bookings()
            ->select(['id', 'room_id', 'start_at', 'end_at', 'status'])
            ->whereIn('status', $blockingStatuses)
            ->where('start_at', '<', $endUtc)
            ->where('end_at', '>', $startUtc)
            ->orderBy('start_at')
            ->get()
            ->map(fn ($b) => [
                'start_at' => $b->start_at->utc()->toISOString(),
                'end_at' => $b->end_at->utc()->toISOString(),
                'status' => $b->status,
            ])
            ->values();

        return response()->json([
            'data' => [
                'room_id' => $room->id,
                'room_status' => $room->status,
                'available' => $room->status === 'active' && $bookedSlots->isEmpty(),
                'timezone' => $timezone,
                'operating_hours' => [
                    'open_time' => $policy['open_time'],
                    'close_time' => $policy['close_time'],
                ],
                'policy' => $policy,
                'checked_range' => [
                    'start_at' => $startUtc->toISOString(),
                    'end_at' => $endUtc->toISOString(),
                ],
                'booked_slots' => $bookedSlots,
            ],
        ]);
    }

    public function store(StoreRoomRequest $request): JsonResponse
    {
        $validated = $request->validated();
        $facilityIds = $validated['facilities'] ?? $validated['facility_ids'] ?? [];
        unset($validated['facilities'], $validated['facility_ids']);

        $room = DB::transaction(function () use ($validated, $facilityIds, $request) {
            $room = Room::create($validated);

            if (! empty($facilityIds)) {
                $room->facilities()->sync($facilityIds);
            }

            ActivityLog::create([
                'actor_user_id' => $request->user()->id,
                'action' => 'room.created',
                'subject_type' => Room::class,
                'subject_id' => $room->id,
                'metadata' => ['code' => $room->code, 'name' => $room->name],
            ]);

            return $room->load(['category:id,name,slug', 'facilities:id,name']);
        });

        return response()->json([
            'data' => $this->formatRoom($room),
            'meta' => ['message' => 'Ruangan berhasil ditambahkan.'],
        ], 201);
    }

    public function update(UpdateRoomRequest $request, Room $room): JsonResponse
    {
        $validated = $request->validated();
        $hasFacilities = array_key_exists('facilities', $validated) || array_key_exists('facility_ids', $validated);
        $facilityIds = $validated['facilities'] ?? $validated['facility_ids'] ?? [];
        unset($validated['facilities'], $validated['facility_ids']);

        $room = DB::transaction(function () use ($room, $validated, $hasFacilities, $facilityIds, $request) {
            $room->update($validated);

            if ($hasFacilities) {
                $room->facilities()->sync($facilityIds);
            }

            ActivityLog::create([
                'actor_user_id' => $request->user()->id,
                'action' => 'room.updated',
                'subject_type' => Room::class,
                'subject_id' => $room->id,
                'metadata' => ['code' => $room->code, 'status' => $room->status],
            ]);

            return $room->fresh(['category:id,name,slug', 'facilities:id,name']);
        });

        return response()->json([
            'data' => $this->formatRoom($room),
            'meta' => ['message' => 'Data ruangan berhasil diperbarui.'],
        ]);
    }

    public function destroy(Request $request, Room $room): JsonResponse
    {
        $hasActiveBookings = $room->bookings()
            ->where(function ($query) {
                $query->where('status', 'pending')
                    ->orWhere(function ($approvedBookings) {
                        $approvedBookings->where('status', 'approved')
                            ->where('end_at', '>', now());
                    });
            })
            ->exists();

        if ($hasActiveBookings) {
            return response()->json([
                'message' => 'Ruangan masih memiliki pemesanan aktif atau menunggu persetujuan.',
                'code' => 'ROOM_HAS_ACTIVE_BOOKINGS',
            ], 409);
        }

        DB::transaction(function () use ($room, $request) {
            ActivityLog::create([
                'actor_user_id' => $request->user()->id,
                'action' => 'room.deleted',
                'subject_type' => Room::class,
                'subject_id' => $room->id,
                'metadata' => ['code' => $room->code, 'name' => $room->name],
            ]);

            $room->delete();
        });

        return response()->json([
            'meta' => ['message' => 'Ruangan berhasil dihapus.'],
        ]);
    }

    public function uploadPhoto(Request $request, Room $room): JsonResponse
    {
        $request->validate([
            'photo' => [
                'required',
                'file',
                'image',
                'mimes:jpeg,jpg,png,webp',
                'mimetypes:image/jpeg,image/png,image/webp',
                'dimensions:min_width=100,min_height=100,max_width=4000,max_height=4000',
                'max:5120',
            ],
        ]);

        $file = $request->file('photo');
        $newPath = $file->storePublicly('rooms', 'public');
        if (! is_string($newPath)) {
            abort(500, 'Foto ruangan gagal disimpan.');
        }

        $oldPath = $room->image_path;

        try {
            $room->update(['image_path' => $newPath]);
        } catch (Throwable $e) {
            if ($newPath && Storage::disk('public')->exists($newPath)) {
                Storage::disk('public')->delete($newPath);
            }
            throw $e;
        }

        if ($oldPath && $oldPath !== $newPath && Storage::disk('public')->exists($oldPath)) {
            Storage::disk('public')->delete($oldPath);
        }

        $room->load(['category:id,name,slug', 'facilities:id,name']);

        return response()->json([
            'data' => $this->formatRoom($room),
            'meta' => ['message' => 'Foto ruangan berhasil diperbarui.'],
        ]);
    }

    private function formatRoom(Room $room): array
    {
        return [
            'id' => $room->id,
            'category_id' => $room->category_id,
            'code' => $room->code,
            'name' => $room->name,
            'building' => $room->building,
            'floor' => (string) $room->floor,
            'capacity' => (int) $room->capacity,
            'description' => $room->description,
            'status' => $room->status,
            'image_url' => $room->image_url,
            'category' => $room->relationLoaded('category') ? $room->category : null,
            'facilities' => $room->relationLoaded('facilities') ? $room->facilities : [],
            'created_at' => $room->created_at?->utc()->toISOString(),
            'updated_at' => $room->updated_at?->utc()->toISOString(),
        ];
    }
}
